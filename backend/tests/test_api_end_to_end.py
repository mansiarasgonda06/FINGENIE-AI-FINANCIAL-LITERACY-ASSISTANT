from __future__ import annotations

import io
import os
import sys
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

# Configure isolated SQLite test DB BEFORE importing app
TEST_DB_PATH = Path(__file__).resolve().parent / "test_fingenie.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["APP_ENV"] = "development"
os.environ["AI_PROVIDER"] = "auto"
os.environ["OPENAI_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.session import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


def test_full_user_journey(client: TestClient):
    # 1. Health
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.json()["ai_configured"] is False

    # 2. Register
    reg = client.post("/api/auth/register", json={
        "full_name": "Ananya Verma",
        "email": "ananya@example.com",
        "password": "StrongPassword123!",
        "confirm_password": "StrongPassword123!",
    })
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Duplicate email rejected
    dup = client.post("/api/auth/register", json={
        "full_name": "Ananya Dup",
        "email": "ananya@example.com",
        "password": "StrongPassword123!",
        "confirm_password": "StrongPassword123!",
    })
    assert dup.status_code == 409

    # 4. Onboarding
    ob = client.post("/api/auth/onboarding", headers=headers, json={
        "display_name": "Ananya",
        "occupation": "College Student",
        "preferred_currency": "INR",
        "onboarding_completed": True,
    })
    assert ob.status_code == 200
    assert ob.json()["profile"]["onboarding_completed"] is True

    # 5. Empty dashboard initially (no fake numbers)
    dash_empty = client.get("/api/dashboard/summary", headers=headers)
    assert dash_empty.status_code == 200
    assert dash_empty.json()["has_data"] is False
    assert dash_empty.json()["monthly_income"] == 0.0

    # 6. Budget generation & save
    gen = client.post("/api/budgets/generate", headers=headers, json={
        "month": "2026-12",
        "monthly_income": 20000,
        "fixed_rent": 6000,
        "food": 3000,
        "transportation": 1000,
        "education": 1000,
        "shopping": 1500,
        "entertainment": 1000,
        "bills": 500,
        "other": 0,
        "desired_savings": 6000,
    })
    assert gen.status_code == 200
    assert gen.json()["remaining_budget"] == 0.0
    assert gen.json()["ai_configured"] is False
    assert len(gen.json()["rag_sources"]) > 0

    saved_b = client.post("/api/budgets", headers=headers, json={
        "month": "2026-12",
        "monthly_income": 20000,
        "desired_savings": 6000,
        "categories": gen.json()["categories"],
    })
    assert saved_b.status_code == 201

    # 7. Upload CSV expense statement (with PII redaction test)
    csv_bytes = (
        "Date,Description,Debit,Credit\n"
        "2026-12-01,Monthly Stipend Credit,,20000\n"
        "2026-12-03,Swiggy Order 987654321012,450.50,\n"
        "2026-12-05,Uber Airport Cab,620.00,\n"
        "2026-12-07,Netflix Subscription,199.00,\n"
    ).encode("utf-8")
    up = client.post(
        "/api/expenses/upload",
        headers=headers,
        files={"file": ("statement.csv", csv_bytes, "text/csv")},
    )
    assert up.status_code == 200
    assert up.json()["document"]["transaction_count"] == 4
    doc_id = up.json()["document"]["id"]

    # Confirm long digit sequence was redacted
    txs = client.get("/api/expenses", headers=headers).json()
    swiggy_tx = next(t for t in txs if "Swiggy" in t["description"])
    assert "987654321012" not in swiggy_tx["description"]
    assert "[REDACTED_NUMBER]" in swiggy_tx["description"]
    assert swiggy_tx["category"] == "Food"

    # Manual recategorization
    recat = client.put(f"/api/expenses/{swiggy_tx['id']}", headers=headers, json={"category": "Entertainment"})
    assert recat.status_code == 200
    assert recat.json()["category"] == "Entertainment"

    # 8. Upload XLSX statement
    xlsx_buf = io.BytesIO()
    pd.DataFrame([
        {"Txn Date": "2026-12-10", "Narration": "Amazon Books", "Amount": -850},
        {"Txn Date": "2026-12-12", "Narration": "Apollo Pharmacy", "Amount": -320},
    ]).to_excel(xlsx_buf, index=False, engine="openpyxl")
    up_xlsx = client.post(
        "/api/expenses/upload",
        headers=headers,
        files={"file": ("december.xlsx", xlsx_buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert up_xlsx.status_code == 200
    assert up_xlsx.json()["document"]["transaction_count"] == 2

    # 9. Savings goal
    goal = client.post("/api/savings/goals", headers=headers, json={
        "name": "New Laptop",
        "target_amount": 30000,
        "current_saved": 5000,
        "target_date": "2027-05-24",
        "monthly_contribution": 5000,
    })
    assert goal.status_code == 201
    assert goal.json()["remaining_amount"] == 25000.0
    assert goal.json()["required_monthly_contribution"] > 0

    # 10. Dashboard reflects REAL data
    dash = client.get("/api/dashboard/summary", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["has_data"] is True
    assert dash.json()["monthly_income"] == 20000.0
    assert dash.json()["total_expenses"] == pytest.approx(2439.50, rel=1e-2)

    # 11. AI Chat honest unconfigured state + RAG sources persisted
    chat = client.post("/api/ai/chat", headers=headers, json={"message": "Explain compound interest"})
    assert chat.status_code == 200
    assert chat.json()["ai_configured"] is False
    assert "OPENAI_API_KEY" in chat.json()["assistant_message"]["content"] or "GEMINI_API_KEY" in chat.json()["assistant_message"]["content"]
    sources = chat.json()["assistant_message"]["metadata_json"]["sources"]
    assert any("Compound Interest" in s["title"] for s in sources)

    # 12. Learning center (14 topics) & progress
    topics = client.get("/api/learning/topics", headers=headers).json()
    assert topics["total_topics"] == 14
    prog = client.post("/api/learning/progress", headers=headers, json={
        "topic_slug": "compound-interest",
        "completed": True,
        "quiz_score": 100,
    })
    assert prog.status_code == 200

    # 13. AI Quiz honest unconfigured response + RAG grounding sources
    quiz = client.post("/api/learning/quiz", headers=headers, json={
        "topic": "SIP",
        "difficulty": "beginner",
        "num_questions": 5,
    })
    assert quiz.status_code == 200
    assert quiz.json()["ai_configured"] is False
    assert len(quiz.json()["rag_sources"]) > 0

    # 13b. RAG Knowledge Base status, search, custom doc upload & delete
    rag_status = client.get("/api/rag/status", headers=headers)
    assert rag_status.status_code == 200
    assert rag_status.json()["builtin_documents"] >= 24
    assert rag_status.json()["total_chunks"] >= 24

    rag_search = client.post("/api/rag/search", headers=headers, json={"query": "emergency fund liquid", "top_k": 3})
    assert rag_search.status_code == 200
    assert any("Emergency Fund" in r["title"] for r in rag_search.json()["results"])
    assert all(r["similarity_pct"] > 0 for r in rag_search.json()["results"])

    custom_bytes = b"PPF (Public Provident Fund) in India has a 15-year lock-in period and is a government-backed long-term savings scheme."
    kb_up = client.post(
        "/api/rag/documents",
        headers=headers,
        files={"file": ("ppf_notes.txt", custom_bytes, "text/plain")},
        data={"title": "PPF Study Notes", "category": "Tax Notes"},
    )
    assert kb_up.status_code == 201
    custom_doc_id = kb_up.json()["document"]["doc_id"]

    ppf_search = client.post("/api/rag/search", headers=headers, json={"query": "PPF 15-year lock-in", "top_k": 2})
    assert ppf_search.status_code == 200
    assert any(r["doc_id"] == custom_doc_id for r in ppf_search.json()["results"])

    # Clean up custom doc so test leaves index clean
    assert client.delete(f"/api/rag/documents/{custom_doc_id}", headers=headers).status_code == 204

    # 14. Cascade delete uploaded CSV document removes its 4 transactions
    del_doc = client.delete(f"/api/expenses/documents/{doc_id}", headers=headers)
    assert del_doc.status_code == 204
    remaining_txs = client.get("/api/expenses", headers=headers).json()
    assert len(remaining_txs) == 2

    # 15. User isolation check
    other = client.post("/api/auth/register", json={
        "full_name": "Other User",
        "email": "other@example.com",
        "password": "OtherPassword123!",
        "confirm_password": "OtherPassword123!",
    }).json()
    other_headers = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get("/api/expenses", headers=other_headers).json() == []
    assert client.get("/api/savings/goals", headers=other_headers).json() == []
    assert client.get("/api/rag/status", headers=other_headers).json()["custom_documents_count"] == 0

    # 16. Password reset flow
    forgot = client.post("/api/auth/forgot-password", json={"email": "ananya@example.com"})
    assert forgot.status_code == 200
    reset_tok = forgot.json()["dev_reset_token"]
    reset = client.post("/api/auth/reset-password", json={
        "token": reset_tok,
        "new_password": "BrandNewPassword123!",
        "confirm_password": "BrandNewPassword123!",
    })
    assert reset.status_code == 200
    login_new = client.post("/api/auth/login", json={
        "email": "ananya@example.com",
        "password": "BrandNewPassword123!",
    })
    assert login_new.status_code == 200

    # 17. Export & Delete Account
    export = client.get("/api/auth/export-data", headers=headers)
    assert export.status_code == 200
    assert export.json()["user"]["email"] == "ananya@example.com"

    del_acc = client.delete("/api/auth/account", headers=headers)
    assert del_acc.status_code == 204
    assert client.get("/api/auth/me", headers=headers).status_code == 401
