from __future__ import annotations

from collections import defaultdict
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.ai.gemini_service import gemini_service
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import ai_rate_limiter
from app.database.session import get_db
from app.models.models import Budget, ChatConversation, ChatMessage, SavingsGoal, Transaction, User
from app.schemas.schemas import ChatConversationDetailOut, ChatConversationOut, ChatRequest
from app.utils.currency import to_float

router = APIRouter(prefix="/ai", tags=["AI Financial Assistant"])
settings = get_settings()


def _build_anonymized_user_context(db: Session, user: User) -> dict | None:
    profile = user.profile
    if profile and profile.privacy_settings and not profile.privacy_settings.get("share_anonymized_summary_with_ai", True):
        return None

    context: dict = {
        "preferred_currency": profile.preferred_currency if profile else "INR",
        "experience_level": profile.experience_level if profile else None,
        "primary_goal": profile.primary_goal if profile else None,
        "occupation_category": profile.occupation if profile else None,
    }

    today = date.today()
    month_start = today.replace(day=1)
    txs = (
        db.query(Transaction)
        .filter(Transaction.user_id == user.id, Transaction.transaction_date >= month_start)
        .all()
    )
    if txs:
        total_exp = sum((t.amount for t in txs if t.transaction_type == "expense"), Decimal("0.00"))
        total_inc = sum((t.amount for t in txs if t.transaction_type == "income"), Decimal("0.00"))
        cat_totals: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
        for t in txs:
            if t.transaction_type == "expense":
                cat_totals[t.category] += t.amount
        context["current_month_summary"] = {
            "total_income": to_float(total_inc),
            "total_expenses": to_float(total_exp),
            "top_expense_categories": {
                k: to_float(v) for k, v in sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)[:5]
            },
        }

    latest_budget = (
        db.query(Budget).filter(Budget.user_id == user.id).order_by(desc(Budget.month)).first()
    )
    if latest_budget:
        context["active_budget"] = {
            "month": latest_budget.month,
            "monthly_income": to_float(latest_budget.monthly_income),
            "desired_savings": to_float(latest_budget.desired_savings),
        }

    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == user.id).all()
    if goals:
        context["savings_goal_count"] = len(goals)
        context["total_goal_target"] = to_float(sum((g.target_amount for g in goals), Decimal("0.00")))
        context["total_goal_saved"] = to_float(sum((g.current_saved for g in goals), Decimal("0.00")))

    return context


@router.get("/status")
def ai_status(current_user: User = Depends(get_current_user)) -> dict:
    return {
        "ai_configured": gemini_service.is_configured,
        "provider": gemini_service.provider,
        "model": gemini_service.model_name if gemini_service.is_configured else None,
        "message": (
            f"Connected to {gemini_service.provider.upper()} ({gemini_service.model_name})."
            if gemini_service.is_configured and gemini_service.provider
            else "Set OPENAI_API_KEY or GEMINI_API_KEY in .env to enable live AI responses."
        ),
    }


@router.post("/chat")
def chat_with_assistant(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    ai_rate_limiter.check(f"ai_chat:{current_user.id}", settings.AI_RATE_LIMIT_PER_MINUTE)

    convo: ChatConversation | None = None
    if payload.conversation_id:
        convo = (
            db.query(ChatConversation)
            .filter(ChatConversation.id == payload.conversation_id, ChatConversation.user_id == current_user.id)
            .first()
        )
        if not convo:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    else:
        title = payload.message.strip()[:72]
        if len(payload.message.strip()) > 72:
            title += "..."
        convo = ChatConversation(user_id=current_user.id, title=title or "New Conversation")
        db.add(convo)
        db.flush()

    history = [{"role": m.role, "content": m.content} for m in convo.messages[-12:]]
    user_context = _build_anonymized_user_context(db, current_user)

    user_msg = ChatMessage(
        conversation_id=convo.id,
        role="user",
        content=payload.message.strip(),
    )
    db.add(user_msg)
    db.flush()

    result = gemini_service.chat(
        payload.message.strip(),
        history,
        user_context=user_context,
        user_id=current_user.id,
    )

    assistant_msg = ChatMessage(
        conversation_id=convo.id,
        role="assistant",
        content=result["content"],
        metadata_json={
            "ai_configured": result.get("ai_configured", False),
            "llm_status": result.get("llm_status"),
            "provider": result.get("provider"),
            "model": result.get("model"),
            "sources": result.get("sources", []),
            "error": result.get("error"),
        },
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(convo)
    db.refresh(assistant_msg)

    return {
        "conversation_id": convo.id,
        "conversation_title": convo.title,
        "ai_configured": result.get("ai_configured", False),
        "user_message": {
            "id": user_msg.id,
            "role": user_msg.role,
            "content": user_msg.content,
            "created_at": user_msg.created_at.isoformat(),
        },
        "assistant_message": {
            "id": assistant_msg.id,
            "role": assistant_msg.role,
            "content": assistant_msg.content,
            "metadata_json": assistant_msg.metadata_json,
            "created_at": assistant_msg.created_at.isoformat(),
        },
    }


@router.get("/conversations", response_model=list[ChatConversationOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ChatConversationOut]:
    convos = (
        db.query(ChatConversation)
        .filter(ChatConversation.user_id == current_user.id)
        .order_by(desc(ChatConversation.updated_at))
        .all()
    )
    return [ChatConversationOut.model_validate(c) for c in convos]


@router.get("/conversations/{conversation_id}", response_model=ChatConversationDetailOut)
def get_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatConversationDetailOut:
    convo = (
        db.query(ChatConversation)
        .filter(ChatConversation.id == conversation_id, ChatConversation.user_id == current_user.id)
        .first()
    )
    if not convo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return ChatConversationDetailOut.model_validate(convo)


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    convo = (
        db.query(ChatConversation)
        .filter(ChatConversation.id == conversation_id, ChatConversation.user_id == current_user.id)
        .first()
    )
    if not convo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    db.delete(convo)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
