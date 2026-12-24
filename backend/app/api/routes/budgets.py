from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.ai.gemini_service import gemini_service
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import ai_rate_limiter
from app.database.session import get_db
from app.models.models import Budget, BudgetCategory, User
from app.schemas.schemas import BudgetCreate, BudgetGenerateRequest, BudgetOut, BudgetUpdate
from app.utils.currency import to_float

router = APIRouter(prefix="/budgets", tags=["Smart Budget Planner"])
settings = get_settings()


def _serialize_budget(budget: Budget) -> BudgetOut:
    return BudgetOut(
        id=budget.id,
        month=budget.month,
        monthly_income=to_float(budget.monthly_income),
        desired_savings=to_float(budget.desired_savings),
        total_allocated=to_float(budget.total_allocated),
        remaining_budget=to_float(budget.remaining_budget),
        ai_suggestions=budget.ai_suggestions or [],
        notes=budget.notes,
        categories=[
            {
                "id": c.id,
                "category_name": c.category_name,
                "allocated_amount": to_float(c.allocated_amount),
                "category_group": c.category_group,
            }
            for c in budget.categories
        ],
        created_at=budget.created_at,
        updated_at=budget.updated_at,
    )


@router.get("", response_model=list[BudgetOut])
def list_budgets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BudgetOut]:
    budgets = (
        db.query(Budget)
        .filter(Budget.user_id == current_user.id)
        .order_by(desc(Budget.month))
        .all()
    )
    return [_serialize_budget(b) for b in budgets]


@router.post("", response_model=BudgetOut, status_code=status.HTTP_201_CREATED)
def create_budget(
    payload: BudgetCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BudgetOut:
    existing = (
        db.query(Budget)
        .filter(Budget.user_id == current_user.id, Budget.month == payload.month)
        .first()
    )
    if existing:
        # Upsert-friendly clear error or replace? Return 409 so client updates cleanly via PUT.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A budget for {payload.month} already exists. Please edit the existing budget.",
        )

    total_allocated = sum((c.allocated_amount for c in payload.categories), Decimal("0.00"))
    remaining = payload.monthly_income - total_allocated

    budget = Budget(
        user_id=current_user.id,
        month=payload.month,
        monthly_income=payload.monthly_income,
        desired_savings=payload.desired_savings,
        total_allocated=total_allocated,
        remaining_budget=remaining,
        ai_suggestions=payload.ai_suggestions or [],
        notes=payload.notes,
    )
    for cat in payload.categories:
        budget.categories.append(
            BudgetCategory(
                category_name=cat.category_name.strip(),
                allocated_amount=cat.allocated_amount,
                category_group=cat.category_group,
            )
        )
    db.add(budget)
    db.commit()
    db.refresh(budget)
    return _serialize_budget(budget)


@router.put("/{budget_id}", response_model=BudgetOut)
def update_budget(
    budget_id: str,
    payload: BudgetUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BudgetOut:
    budget = db.query(Budget).filter(Budget.id == budget_id, Budget.user_id == current_user.id).first()
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found.")

    if payload.monthly_income is not None:
        budget.monthly_income = payload.monthly_income
    if payload.desired_savings is not None:
        budget.desired_savings = payload.desired_savings
    if payload.notes is not None:
        budget.notes = payload.notes
    if payload.ai_suggestions is not None:
        budget.ai_suggestions = payload.ai_suggestions

    if payload.categories is not None:
        budget.categories.clear()
        db.flush()
        for cat in payload.categories:
            budget.categories.append(
                BudgetCategory(
                    category_name=cat.category_name.strip(),
                    allocated_amount=cat.allocated_amount,
                    category_group=cat.category_group,
                )
            )
        total_allocated = sum((c.allocated_amount for c in payload.categories), Decimal("0.00"))
    else:
        total_allocated = sum((c.allocated_amount for c in budget.categories), Decimal("0.00"))

    budget.total_allocated = total_allocated
    budget.remaining_budget = budget.monthly_income - total_allocated
    db.commit()
    db.refresh(budget)
    return _serialize_budget(budget)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(
    budget_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    budget = db.query(Budget).filter(Budget.id == budget_id, Budget.user_id == current_user.id).first()
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found.")
    db.delete(budget)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/generate")
def generate_smart_budget(
    payload: BudgetGenerateRequest,
    current_user: User = Depends(get_current_user),
) -> dict:
    ai_rate_limiter.check(f"ai_budget:{current_user.id}", settings.AI_RATE_LIMIT_PER_MINUTE)

    income = payload.monthly_income
    essentials_total = (
        payload.fixed_rent + payload.food + payload.transportation + payload.education + payload.bills
    )
    lifestyle_total = payload.shopping + payload.entertainment + payload.other
    current_expenses = essentials_total + lifestyle_total

    target_savings = payload.desired_savings
    if target_savings == 0:
        # Default educational suggestion: 20% savings split (or available surplus if tighter)
        surplus = max(income - current_expenses, Decimal("0.00"))
        twenty_pct = (income * Decimal("0.20")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        target_savings = min(surplus, twenty_pct) if surplus > 0 else Decimal("0.00")

    emergency_slice = (target_savings * Decimal("0.33")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    goal_savings = target_savings - emergency_slice

    categories = [
        {"category_name": "Rent", "allocated_amount": to_float(payload.fixed_rent), "category_group": "essential"},
        {"category_name": "Food", "allocated_amount": to_float(payload.food), "category_group": "essential"},
        {"category_name": "Transportation", "allocated_amount": to_float(payload.transportation), "category_group": "essential"},
        {"category_name": "Education", "allocated_amount": to_float(payload.education), "category_group": "essential"},
        {"category_name": "Bills", "allocated_amount": to_float(payload.bills), "category_group": "essential"},
        {"category_name": "Shopping", "allocated_amount": to_float(payload.shopping), "category_group": "lifestyle"},
        {"category_name": "Entertainment", "allocated_amount": to_float(payload.entertainment), "category_group": "lifestyle"},
        {"category_name": "Other", "allocated_amount": to_float(payload.other), "category_group": "lifestyle"},
        {"category_name": "Savings", "allocated_amount": to_float(goal_savings), "category_group": "savings"},
        {"category_name": "Emergency Fund", "allocated_amount": to_float(emergency_slice), "category_group": "emergency"},
    ]

    total_allocated = current_expenses + target_savings
    remaining = income - total_allocated
    savings_rate_pct = round(float(target_savings / income * 100), 1) if income > 0 else 0.0

    group_summary = {
        "essential": to_float(essentials_total),
        "lifestyle": to_float(lifestyle_total),
        "savings": to_float(goal_savings),
        "emergency": to_float(emergency_slice),
    }

    ai_result = gemini_service.generate_budget_suggestions(
        {
            "currency": current_user.profile.preferred_currency if current_user.profile else "INR",
            "monthly_income": to_float(income),
            "group_summary": group_summary,
            "categories": categories,
            "remaining_unallocated": to_float(remaining),
            "savings_rate_pct": savings_rate_pct,
        },
        user_id=current_user.id,
    )

    return {
        "month": payload.month,
        "monthly_income": to_float(income),
        "desired_savings": to_float(target_savings),
        "total_allocated": to_float(total_allocated),
        "remaining_budget": to_float(remaining),
        "savings_rate_pct": savings_rate_pct,
        "group_summary": group_summary,
        "categories": categories,
        "ai_configured": ai_result.get("ai_configured", False),
        "llm_status": ai_result.get("llm_status"),
        "ai_suggestions": ai_result.get("suggestions", []),
        "rag_sources": ai_result.get("rag_sources", []),
        "ai_message": ai_result.get("message"),
    }
