from __future__ import annotations

import re
from typing import Any

# Curated educational corpus for RAG grounding in FinGenie's AI assistant.
# Every entry contains verified foundational personal finance principles and official Indian references.
KNOWLEDGE_BASE: list[dict[str, Any]] = [
    {
        "id": "compound-interest",
        "title": "Compound Interest",
        "tags": ["compound", "interest", "compounding", "snowball", "exponential", "time", "formula"],
        "content": (
            "Compound interest earns interest on both the original principal and previously accumulated interest. "
            "Formula: A = P * (1 + r/n)^(n*t), where P is principal, r is annual interest rate (decimal), "
            "n is compounding frequency per year, and t is years. Starting early matters significantly because "
            "later years produce larger growth increments. For example, ₹10,000 at an illustrative 8% annual "
            "rate compounded yearly grows to ~₹21,589 in 10 years, versus ~₹18,000 with simple interest."
        ),
        "source": "FinGenie Foundational Curriculum",
    },
    {
        "id": "emergency-fund",
        "title": "Emergency Fund Basics",
        "tags": ["emergency", "fund", "buffer", "safety", "liquid", "savings", "months", "job", "medical"],
        "content": (
            "An emergency fund is money set aside strictly for unexpected essential expenses such as medical "
            "emergencies, sudden job loss, or urgent repairs. A common educational guideline is 3 to 6 months "
            "of essential living expenses (rent, groceries, utilities, minimum EMIs). Store it in a liquid, "
            "low-volatility place like a savings account, sweep-in FD, or liquid mutual fund—never in volatile "
            "stocks meant for long-term goals."
        ),
        "source": "FinGenie Foundational Curriculum",
    },
    {
        "id": "budgeting-50-30-20",
        "title": "Budgeting & the 50/30/20 Framework",
        "tags": ["budget", "budgeting", "50/30/20", "needs", "wants", "savings", "monthly", "expenses", "allocate"],
        "content": (
            "The 50/30/20 framework is a beginner starting point: roughly 50% of take-home income toward Needs "
            "(rent, groceries, utilities, transport, basic education), 30% toward Wants (dining out, shopping, "
            "entertainment), and 20% toward Savings & Debt repayment. Students living with family or lower rent "
            "can often shift more toward savings and skill-building; high-rent metro earners may need 60/25/15."
        ),
        "source": "FinGenie Foundational Curriculum",
    },
    {
        "id": "sip-mutual-funds",
        "title": "SIP & Mutual Funds Explained",
        "tags": ["sip", "systematic", "investment", "plan", "mutual", "fund", "nav", "equity", "debt", "rupee cost averaging"],
        "content": (
            "A mutual fund pools money from many investors to invest in stocks, bonds, or a mix, managed by "
            "SEBI-registered asset management companies (AMCs). A Systematic Investment Plan (SIP) lets you "
            "invest a fixed amount regularly (e.g., ₹500 or ₹1,000 monthly) into a mutual fund. SIPs encourage "
            "discipline and rupee-cost averaging, though mutual fund returns are market-linked and never guaranteed. "
            "Verify fund disclosures and riskometers via official AMC factsheets or AMFI (amfiindia.com) and SEBI (sebi.gov.in)."
        ),
        "source": "FinGenie Foundational Curriculum (ref: AMFI / SEBI)",
    },
    {
        "id": "fd-vs-mutual-funds",
        "title": "Fixed Deposits (FD) vs Mutual Funds",
        "tags": ["fd", "fixed deposit", "mutual fund", "comparison", "difference", "risk", "return", "dicgc", "safe"],
        "content": (
            "Fixed Deposits (FDs) offered by banks provide a predetermined interest rate for a chosen tenure, "
            "with lower volatility; eligible bank deposits in India are insured up to ₹5 lakh per depositor per "
            "bank under DICGC rules. Mutual funds invest in market securities: equity funds carry higher short-term "
            "volatility and higher long-term return potential (not guaranteed), while debt funds generally have "
            "lower volatility than equity funds. FDs suit short-term certainty; diversified funds are often studied "
            "for longer-term goals depending on risk tolerance. Check RBI/DICGC and tax rules on incometaxindia.gov.in."
        ),
        "source": "FinGenie Foundational Curriculum (ref: RBI / DICGC)",
    },
    {
        "id": "inflation-purchasing-power",
        "title": "Inflation & Purchasing Power",
        "tags": ["inflation", "purchasing power", "real return", "prices", "cpi", "value"],
        "content": (
            "Inflation is the general rise in prices over time, which reduces what the same ₹100 can buy. "
            "If an account earns 4% interest while inflation averages 6%, your real purchasing power declines by "
            "roughly 2% per year. Educational real return approximation: (1 + nominal) / (1 + inflation) - 1. "
            "Understanding inflation helps explain why long-term savings goals require thoughtful planning."
        ),
        "source": "FinGenie Foundational Curriculum",
    },
    {
        "id": "diversification-risk",
        "title": "Diversification, Risk & Return",
        "tags": ["diversification", "risk", "return", "volatility", "asset allocation", "stocks", "bonds", "gold"],
        "content": (
            "Higher potential return generally comes with higher risk of loss or volatility. Diversification means "
            "spreading investments across different asset classes (such as cash/FDs, debt, diversified equity funds) "
            "and sectors so a single setback does not derail your entire plan. Diversification reduces unsystematic "
            "risk but cannot eliminate overall market risk."
        ),
        "source": "FinGenie Foundational Curriculum",
    },
    {
        "id": "saving-strategies",
        "title": "Practical Saving Habits for Beginners",
        "tags": ["save", "saving", "habit", "pay yourself first", "5000", "student", "automate", "expense"],
        "content": (
            "Popular beginner habits include: (1) Pay Yourself First—move a fixed amount to savings on income day; "
            "(2) Track small recurring leaks like food delivery and unused subscriptions; (3) Use a 24-hour pause "
            "before non-essential shopping; (4) Break big targets (e.g., saving ₹5,000/month = ~₹167/day) into "
            "manageable weekly checkpoints; (5) Separate spending and savings bank accounts."
        ),
        "source": "FinGenie Foundational Curriculum",
    },
    {
        "id": "loans-credit-score",
        "title": "Loans, EMI & Credit Basics",
        "tags": ["loan", "emi", "credit", "card", "cibil", "score", "debt", "interest rate", "minimum due"],
        "content": (
            "An EMI (Equated Monthly Installment) combines principal and interest over a loan tenure. Credit card "
            "interest rates in India can exceed 30–40% APR if you only pay the 'minimum amount due'—always aim to "
            "pay the full statement balance on time. Paying on time and keeping credit utilization low (often under 30%) "
            "supports a healthy credit score."
        ),
        "source": "FinGenie Foundational Curriculum",
    },
    {
        "id": "tax-regulatory-disclaimer",
        "title": "Tax & Regulatory Verification",
        "tags": ["tax", "itr", "80c", "regime", "gst", "regulation", "sebi", "rbi", "capital gains"],
        "content": (
            "Tax slabs, deductions, and capital gains rules change through annual Union Budgets and official "
            "notifications. Always verify current Indian tax rules at incometaxindia.gov.in, banking regulations "
            "at rbi.org.in, and securities regulations at sebi.gov.in, or consult a qualified Chartered Accountant."
        ),
        "source": "Official Reference Guide",
    },
]


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def retrieve_relevant_context(query: str, top_k: int = 3, user_id: str | None = None) -> list[dict[str, Any]]:
    """Delegate retrieval to the unified persistent RAG vector engine."""
    from app.ai.rag_engine import rag_engine

    return rag_engine.retrieve(query, top_k=top_k, user_id=user_id)
