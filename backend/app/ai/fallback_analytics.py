from __future__ import annotations

from typing import Any


def _curr_sym(code: str) -> str:
    return {
        "INR": "₹",
        "USD": "$",
        "EUR": "€",
        "GBP": "£",
        "AED": "AED ",
        "SGD": "S$",
    }.get((code or "INR").upper(), "₹")


def _fmt(amount: float, currency: str) -> str:
    sym = _curr_sym(currency)
    return f"{sym}{amount:,.0f}" if abs(amount) >= 1 else f"{sym}{amount:,.2f}"


def build_budget_fallback_suggestions(
    payload: dict[str, Any], rag_sources: list[dict[str, Any]]
) -> list[str]:
    """Generate honest, math-accurate budget suggestions from user inputs + retrieved RAG references."""
    currency = str(payload.get("currency", "INR"))
    income = float(payload.get("monthly_income") or 0)
    groups = payload.get("group_summary") or {}
    essentials = float(groups.get("essential") or 0)
    lifestyle = float(groups.get("lifestyle") or 0)
    savings = float(groups.get("savings") or 0)
    emergency = float(groups.get("emergency") or 0)
    remaining = float(payload.get("remaining_unallocated") or 0)
    savings_rate = float(payload.get("savings_rate_pct") or 0)
    categories = payload.get("categories") or []

    suggestions: list[str] = []
    if income <= 0:
        return ["Enter a monthly income greater than zero to compute personalized budget guidance."]

    # 1. Compare against 50/30/20 RAG guideline
    ess_pct = round(essentials / income * 100, 1)
    life_pct = round(lifestyle / income * 100, 1)
    ref_title = rag_sources[0]["title"] if rag_sources else "50/30/20 Framework"
    if ess_pct > 55:
        suggestions.append(
            f"Essential costs are {_fmt(essentials, currency)} ({ess_pct}% of income), above the ~50% guideline "
            f"in {ref_title}. Review fixed commitments (rent, transport, bills) or adjust to a realistic 60/20/20 split."
        )
    elif life_pct > 30:
        suggestions.append(
            f"Lifestyle spending is {_fmt(lifestyle, currency)} ({life_pct}% of income), above the ~30% benchmark "
            f"in {ref_title}. Trimming even 5–10% here can meaningfully boost your savings buffer."
        )
    else:
        suggestions.append(
            f"Your split sits comfortably within the {ref_title}: essentials {ess_pct}% ({_fmt(essentials, currency)}) "
            f"and lifestyle {life_pct}% ({_fmt(lifestyle, currency)})."
        )

    # 2. Largest single expense category callout
    expense_cats = [
        c for c in categories
        if c.get("category_group") in ("essential", "lifestyle") and float(c.get("allocated_amount") or 0) > 0
    ]
    if expense_cats:
        top_cat = max(expense_cats, key=lambda c: float(c.get("allocated_amount") or 0))
        top_amt = float(top_cat["allocated_amount"])
        top_pct = round(top_amt / income * 100, 1)
        suggestions.append(
            f"{top_cat['category_name']} is your largest spending line at {_fmt(top_amt, currency)} "
            f"({top_pct}% of income). Track actual receipts against this cap during the month."
        )

    # 3. Savings rate & emergency fund pace
    total_saved = savings + emergency
    if savings_rate >= 20:
        suggestions.append(
            f"Target savings of {_fmt(total_saved, currency)} ({savings_rate}%) meets or exceeds the 20% beginner "
            f"guideline—automate this transfer on income day ('pay yourself first')."
        )
    else:
        gap = max(0.0, income * 0.20 - total_saved)
        suggestions.append(
            f"Your savings rate is {savings_rate}% ({_fmt(total_saved, currency)}). Shifting roughly "
            f"{_fmt(gap, currency)}/month from non-essentials would bring you to the 20% guideline."
        )

    # 4. Unallocated buffer / deficit check
    if remaining < 0:
        suggestions.append(
            f"Warning: allocations exceed income by {_fmt(abs(remaining), currency)}. Reduce lifestyle or savings "
            f"targets by at least {_fmt(abs(remaining), currency)} to avoid relying on credit."
        )
    elif remaining > 0:
        suggestions.append(
            f"You have {_fmt(remaining, currency)} unallocated. Consider assigning part of it to your "
            f"emergency fund (aiming for 3–6 months of essentials, currently ~{_fmt(essentials * 3, currency)} for 3 months)."
        )
    else:
        suggestions.append(
            f"Every unit of your {_fmt(income, currency)} income is allocated. Keep an emergency fund goal of "
            f"3–6 months of essentials (~{_fmt(essentials * 3, currency)}–{_fmt(essentials * 6, currency)}) in a liquid account."
        )

    return suggestions[:4]


def build_expense_fallback_insights(
    summary_payload: dict[str, Any], rag_sources: list[dict[str, Any]]
) -> list[dict[str, str]]:
    """Generate honest, data-driven expense insights directly from aggregated statement figures."""
    currency = str(summary_payload.get("currency", "INR"))
    spent = float(summary_payload.get("total_spent") or 0)
    received = float(summary_payload.get("total_received") or 0)
    count = int(summary_payload.get("transaction_count") or 0)
    avg_exp = float(summary_payload.get("average_expense") or 0)
    cats = summary_payload.get("category_breakdown") or []
    trend = summary_payload.get("monthly_trend") or []

    insights: list[dict[str, str]] = []
    if count == 0:
        return insights

    # 1. Cash flow ratio
    if received > 0:
        net = received - spent
        rate = round(net / received * 100, 1)
        insights.append({
            "title": "Net Cash Flow Snapshot",
            "detail": (
                f"You received {_fmt(received, currency)} and spent {_fmt(spent, currency)} "
                f"(net {_fmt(net, currency)}, {rate}% retained)."
            ),
            "severity": "positive" if rate >= 20 else ("warning" if net < 0 else "info"),
        })
    else:
        insights.append({
            "title": "Total Statement Outflow",
            "detail": f"Recorded {_fmt(spent, currency)} spent across {count} transactions (average expense {_fmt(avg_exp, currency)}).",
            "severity": "info",
        })

    # 2. Top spending category
    if cats:
        top = cats[0]
        top_pct = float(top.get("percentage") or 0)
        insights.append({
            "title": f"Highest Category: {top['category']}",
            "detail": (
                f"{top['category']} represents {top_pct}% of total spending ({_fmt(float(top['amount']), currency)}). "
                "Consider setting a dedicated monthly cap for this category."
            ),
            "severity": "warning" if top_pct >= 35 else "info",
        })

    # 3. Second category or average spend note
    if len(cats) >= 2:
        second = cats[1]
        insights.append({
            "title": f"Secondary Driver: {second['category']}",
            "detail": (
                f"{second['category']} accounts for {second['percentage']}% ({_fmt(float(second['amount']), currency)}). "
                "Together, your top two categories drive most of your outflows."
            ),
            "severity": "info",
        })
    elif avg_exp > 0:
        insights.append({
            "title": "Average Transaction Size",
            "detail": f"Your average expense transaction is {_fmt(avg_exp, currency)}. Watch for frequent small recurring charges.",
            "severity": "info",
        })

    # 4. Month-over-month trend or RAG reference
    if len(trend) >= 2:
        prev_m, curr_m = trend[-2], trend[-1]
        prev_v, curr_v = float(prev_m["spent"]), float(curr_m["spent"])
        if prev_v > 0:
            delta_pct = round((curr_v - prev_v) / prev_v * 100, 1)
            direction = "increased" if delta_pct > 0 else "decreased"
            insights.append({
                "title": "Monthly Spending Trend",
                "detail": (
                    f"Spending {direction} by {abs(delta_pct)}% from {prev_m['month']} ({_fmt(prev_v, currency)}) "
                    f"to {curr_m['month']} ({_fmt(curr_v, currency)})."
                ),
                "severity": "warning" if delta_pct > 15 else ("positive" if delta_pct < 0 else "info"),
            })
    elif rag_sources:
        insights.append({
            "title": f"Reference: {rag_sources[0]['title']}",
            "detail": rag_sources[0].get("snippet", "")[:220],
            "severity": "info",
        })

    return insights[:4]


def build_savings_fallback_suggestion(goal_payload: dict[str, Any]) -> str:
    currency = str(goal_payload.get("currency", "INR"))
    target = float(goal_payload.get("target_amount") or 0)
    saved = float(goal_payload.get("current_saved") or 0)
    remaining = max(0.0, float(goal_payload.get("remaining_amount") or (target - saved)))
    months = int(goal_payload.get("months_remaining") or 0)
    req_mo = float(goal_payload.get("required_monthly") or 0)
    planned = float(goal_payload.get("planned_monthly") or 0)

    if remaining <= 0:
        return f"Congratulations—you have reached your {_fmt(target, currency)} goal! Consider keeping funds liquid until needed."
    gap_text = ""
    if planned >= req_mo and req_mo > 0:
        gap_text = f"Your planned {_fmt(planned, currency)}/mo keeps you on schedule."
    elif req_mo > 0:
        diff = req_mo - planned
        gap_text = f"Increasing your monthly deposit by {_fmt(diff, currency)}/mo would close the gap."
    return (
        f"You need {_fmt(remaining, currency)} more across {max(1, months)} month(s) "
        f"(~{_fmt(req_mo, currency)}/month). {gap_text}"
    )


def build_curriculum_fallback_quiz(topic: str, num_questions: int) -> list[dict[str, Any]]:
    """Build a validated MCQ quiz strictly from the built-in 14-topic curriculum when LLM is unavailable."""
    from app.services.learning_content import LEARNING_TOPICS

    lower = (topic or "").lower()
    prioritized = sorted(
        LEARNING_TOPICS,
        key=lambda t: (
            1
            if lower in t["title"].lower()
            or t["title"].lower() in lower
            or lower in t["category"].lower()
            else 0
        ),
        reverse=True,
    )
    questions: list[dict[str, Any]] = []
    for idx, t in enumerate(prioritized[:num_questions], start=1):
        q = t.get("quiz")
        if q and len(q.get("options", [])) == 4:
            questions.append({
                "id": idx,
                "question": f"[{t['title']}] {q['question']}",
                "options": list(q["options"]),
                "correct_index": int(q["correct_index"]),
                "explanation": q["explanation"],
            })
    return questions
