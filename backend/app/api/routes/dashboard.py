from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import Budget, SavingsGoal, Transaction, User
from app.utils.currency import to_float

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def _resolve_date_range(
    period: str, start_date: Optional[date], end_date: Optional[date]
) -> tuple[date, date]:
    today = date.today()
    if period == "custom" and start_date and end_date:
        return (start_date, end_date) if start_date <= end_date else (end_date, start_date)
    if period == "last_month":
        first_this = today.replace(day=1)
        last_prev = first_this - timedelta(days=1)
        first_prev = last_prev.replace(day=1)
        return first_prev, last_prev
    if period == "last_3_months":
        start = (today.replace(day=1) - timedelta(days=62)).replace(day=1)
        return start, today
    # Default: this_month
    return today.replace(day=1), today


@router.get("/summary")
def dashboard_summary(
    period: str = Query(default="this_month", pattern=r"^(this_month|last_month|last_3_months|custom)$"),
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    range_start, range_end = _resolve_date_range(period, start_date, end_date)

    txs = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == current_user.id,
            Transaction.transaction_date >= range_start,
            Transaction.transaction_date <= range_end,
        )
        .all()
    )

    tx_income = sum((t.amount for t in txs if t.transaction_type == "income"), Decimal("0.00"))
    tx_expenses = sum((t.amount for t in txs if t.transaction_type == "expense"), Decimal("0.00"))

    current_month = range_end.strftime("%Y-%m")
    active_budget = (
        db.query(Budget)
        .filter(Budget.user_id == current_user.id, Budget.month == current_month)
        .first()
    )
    if not active_budget:
        active_budget = (
            db.query(Budget)
            .filter(Budget.user_id == current_user.id)
            .order_by(desc(Budget.month))
            .first()
        )

    monthly_income = tx_income
    if monthly_income == 0 and active_budget:
        monthly_income = active_budget.monthly_income

    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == current_user.id).all()
    total_goal_savings = sum((g.current_saved for g in goals), Decimal("0.00"))
    net_savings = monthly_income - tx_expenses

    budget_target = active_budget.monthly_income - active_budget.desired_savings if active_budget else monthly_income
    remaining_budget = budget_target - tx_expenses

    has_data = bool(txs or active_budget or goals)

    return {
        "period": period,
        "start_date": range_start.isoformat(),
        "end_date": range_end.isoformat(),
        "has_data": has_data,
        "currency": current_user.profile.preferred_currency if current_user.profile else "INR",
        "monthly_income": to_float(monthly_income),
        "total_expenses": to_float(tx_expenses),
        "total_savings": to_float(max(net_savings, Decimal("0.00")) if (tx_income > 0 or active_budget) else total_goal_savings),
        "net_cash_flow": to_float(net_savings),
        "total_goal_savings": to_float(total_goal_savings),
        "remaining_budget": to_float(remaining_budget),
        "budget_month": active_budget.month if active_budget else None,
        "budget_total": to_float(active_budget.total_allocated) if active_budget else 0.0,
        "transaction_count": len(txs),
    }


@router.get("/analytics")
def dashboard_analytics(
    period: str = Query(default="this_month", pattern=r"^(this_month|last_month|last_3_months|custom)$"),
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    range_start, range_end = _resolve_date_range(period, start_date, end_date)

    txs = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == current_user.id,
            Transaction.transaction_date >= range_start,
            Transaction.transaction_date <= range_end,
        )
        .order_by(desc(Transaction.transaction_date), desc(Transaction.created_at))
        .all()
    )

    # Multi-month history for income vs expense and savings trend
    all_txs = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.transaction_date)
        .all()
    )
    monthly_map: dict[str, dict[str, Decimal]] = defaultdict(
        lambda: {"income": Decimal("0.00"), "expense": Decimal("0.00")}
    )
    for t in all_txs:
        key = t.transaction_date.strftime("%Y-%m")
        monthly_map[key][t.transaction_type] += t.amount

    monthly_series = []
    for month_key in sorted(monthly_map.keys())[-6:]:
        inc = monthly_map[month_key]["income"]
        exp = monthly_map[month_key]["expense"]
        monthly_series.append({
            "month": month_key,
            "income": to_float(inc),
            "expenses": to_float(exp),
            "savings": to_float(inc - exp),
        })

    # Category breakdown for selected range
    cat_map: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    for t in txs:
        if t.transaction_type == "expense":
            cat_map[t.category] += t.amount
    total_exp = sum(cat_map.values(), Decimal("0.00"))
    category_breakdown = [
        {
            "category": cat,
            "amount": to_float(amt),
            "percentage": round(float(amt / total_exp * 100), 1) if total_exp > 0 else 0.0,
        }
        for cat, amt in sorted(cat_map.items(), key=lambda x: x[1], reverse=True)
    ]

    # Budget utilization
    current_month = range_end.strftime("%Y-%m")
    active_budget = (
        db.query(Budget)
        .filter(Budget.user_id == current_user.id, Budget.month == current_month)
        .first()
    )
    budget_utilization = []
    if active_budget:
        for bc in active_budget.categories:
            if bc.category_group in ("savings", "emergency"):
                continue
            spent = cat_map.get(bc.category_name, Decimal("0.00"))
            allocated = bc.allocated_amount
            budget_utilization.append({
                "category": bc.category_name,
                "allocated": to_float(allocated),
                "spent": to_float(spent),
                "utilization_pct": round(float(spent / allocated * 100), 1) if allocated > 0 else 0.0,
            })

    # Recent transactions
    recent = [
        {
            "id": t.id,
            "transaction_date": t.transaction_date.isoformat(),
            "description": t.description,
            "amount": to_float(t.amount),
            "transaction_type": t.transaction_type,
            "category": t.category,
            "source": t.source,
        }
        for t in txs[:8]
    ]

    # Savings goals progress
    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == current_user.id).all()
    savings_progress = [
        {
            "id": g.id,
            "name": g.name,
            "target_amount": to_float(g.target_amount),
            "current_saved": to_float(g.current_saved),
            "completion_percentage": min(
                100.0,
                round(float(g.current_saved / g.target_amount * 100), 1) if g.target_amount > 0 else 0.0,
            ),
            "status": g.status,
            "target_date": g.target_date.isoformat(),
        }
        for g in goals
    ]

    return {
        "period": period,
        "start_date": range_start.isoformat(),
        "end_date": range_end.isoformat(),
        "monthly_series": monthly_series,
        "category_breakdown": category_breakdown,
        "budget_utilization": budget_utilization,
        "recent_transactions": recent,
        "savings_goals": savings_progress,
    }
