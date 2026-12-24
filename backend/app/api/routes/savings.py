from __future__ import annotations

from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.ai.gemini_service import gemini_service
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import ai_rate_limiter
from app.database.session import get_db
from app.models.models import SavingsGoal, User
from app.schemas.schemas import SavingsGoalCreate, SavingsGoalOut, SavingsGoalUpdate
from app.utils.currency import to_float

router = APIRouter(prefix="/savings", tags=["AI Savings Coach"])
settings = get_settings()


def _months_until(target_date: date) -> int:
    today = date.today()
    if target_date <= today:
        return 0
    diff = (target_date.year - today.year) * 12 + (target_date.month - today.month)
    if target_date.day > today.day:
        diff += 0
    return max(1, diff)


def _compute_status(goal: SavingsGoal, required_monthly: Decimal) -> str:
    if goal.current_saved >= goal.target_amount:
        return "completed"
    if goal.target_date <= date.today():
        return "needs_attention"
    if goal.monthly_contribution >= required_monthly and required_monthly > 0:
        return "on_track"
    if required_monthly > 0 and goal.monthly_contribution > 0:
        return "needs_attention"
    return "on_track" if goal.current_saved > 0 else "needs_attention"


def _goal_metrics(goal: SavingsGoal) -> dict:
    remaining = max(goal.target_amount - goal.current_saved, Decimal("0.00"))
    pct = min(
        100.0,
        round(float(goal.current_saved / goal.target_amount * 100), 1) if goal.target_amount > 0 else 0.0,
    )
    months_rem = _months_until(goal.target_date)
    if remaining == 0:
        req_monthly = Decimal("0.00")
    elif months_rem == 0:
        req_monthly = remaining
    else:
        req_monthly = (remaining / Decimal(months_rem)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    return {
        "remaining_amount": to_float(remaining),
        "completion_percentage": pct,
        "months_remaining": months_rem,
        "required_monthly_contribution": to_float(req_monthly),
        "monthly_contribution": to_float(goal.monthly_contribution),
        "status": _compute_status(goal, req_monthly),
    }


def _serialize_goal(goal: SavingsGoal) -> SavingsGoalOut:
    metrics = _goal_metrics(goal)
    return SavingsGoalOut(
        id=goal.id,
        name=goal.name,
        target_amount=to_float(goal.target_amount),
        current_saved=to_float(goal.current_saved),
        remaining_amount=metrics["remaining_amount"],
        completion_percentage=metrics["completion_percentage"],
        months_remaining=metrics["months_remaining"],
        required_monthly_contribution=metrics["required_monthly_contribution"],
        monthly_contribution=metrics["monthly_contribution"],
        target_date=goal.target_date,
        status=metrics["status"],
        ai_suggestion=goal.ai_suggestion,
        created_at=goal.created_at,
        updated_at=goal.updated_at,
    )


@router.get("/goals", response_model=list[SavingsGoalOut])
def list_goals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SavingsGoalOut]:
    goals = (
        db.query(SavingsGoal)
        .filter(SavingsGoal.user_id == current_user.id)
        .order_by(SavingsGoal.target_date)
        .all()
    )
    return [_serialize_goal(g) for g in goals]


@router.post("/goals", response_model=SavingsGoalOut, status_code=status.HTTP_201_CREATED)
def create_goal(
    payload: SavingsGoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsGoalOut:
    goal = SavingsGoal(
        user_id=current_user.id,
        name=payload.name.strip(),
        target_amount=payload.target_amount,
        current_saved=payload.current_saved,
        target_date=payload.target_date,
        monthly_contribution=payload.monthly_contribution,
    )
    preview = _goal_metrics(goal)
    goal.status = preview["status"]

    if gemini_service.is_configured:
        ai_rate_limiter.check(f"ai_savings:{current_user.id}", settings.AI_RATE_LIMIT_PER_MINUTE)
        ai_res = gemini_service.generate_savings_suggestion(
            {
                "name": goal.name,
                "currency": current_user.profile.preferred_currency if current_user.profile else "INR",
                "target_amount": to_float(goal.target_amount),
                "current_saved": to_float(goal.current_saved),
                "remaining_amount": preview["remaining_amount"],
                "months_remaining": preview["months_remaining"],
                "required_monthly": preview["required_monthly_contribution"],
                "planned_monthly": preview["monthly_contribution"],
            },
            user_id=current_user.id,
        )
        if ai_res.get("suggestion"):
            goal.ai_suggestion = ai_res["suggestion"]
        elif ai_res.get("rag_sources"):
            top = ai_res["rag_sources"][0]
            goal.ai_suggestion = f"RAG Reference ({top['title']}, {top['similarity_pct']}% match): {top['snippet']}"

    db.add(goal)
    db.commit()
    db.refresh(goal)
    return _serialize_goal(goal)


@router.put("/goals/{goal_id}", response_model=SavingsGoalOut)
def update_goal(
    goal_id: str,
    payload: SavingsGoalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsGoalOut:
    goal = (
        db.query(SavingsGoal)
        .filter(SavingsGoal.id == goal_id, SavingsGoal.user_id == current_user.id)
        .first()
    )
    if not goal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savings goal not found.")

    if payload.name is not None:
        goal.name = payload.name.strip()
    if payload.target_amount is not None:
        goal.target_amount = payload.target_amount
    if payload.current_saved is not None:
        goal.current_saved = payload.current_saved
    if payload.target_date is not None:
        goal.target_date = payload.target_date
    if payload.monthly_contribution is not None:
        goal.monthly_contribution = payload.monthly_contribution

    goal.status = _serialize_goal(goal).status
    db.commit()
    db.refresh(goal)
    return _serialize_goal(goal)


@router.delete("/goals/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    goal = (
        db.query(SavingsGoal)
        .filter(SavingsGoal.id == goal_id, SavingsGoal.user_id == current_user.id)
        .first()
    )
    if not goal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Savings goal not found.")
    db.delete(goal)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
