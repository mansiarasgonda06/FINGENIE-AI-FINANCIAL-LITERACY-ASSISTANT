from __future__ import annotations

from collections import defaultdict
from datetime import date
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.ai.gemini_service import gemini_service
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import ai_rate_limiter
from app.database.session import get_db
from app.document_processing.parser import parse_statement_bytes
from app.models.models import Transaction, UploadedDocument, User
from app.schemas.schemas import TransactionCreate, TransactionOut, TransactionUpdate
from app.utils.currency import to_float

router = APIRouter(prefix="/expenses", tags=["Expenses & Statement Analyzer"])
settings = get_settings()

ALLOWED_EXTENSIONS = (".pdf", ".csv", ".xlsx")


def _tx_to_out(t: Transaction) -> TransactionOut:
    return TransactionOut(
        id=t.id,
        document_id=t.document_id,
        transaction_date=t.transaction_date,
        description=t.description,
        amount=to_float(t.amount),
        transaction_type=t.transaction_type,
        category=t.category,
        source=t.source,
        notes=t.notes,
        created_at=t.created_at,
    )


def _compute_analysis(txs: list[Transaction]) -> dict:
    total_spent = sum((t.amount for t in txs if t.transaction_type == "expense"), Decimal("0.00"))
    total_received = sum((t.amount for t in txs if t.transaction_type == "income"), Decimal("0.00"))
    expense_txs = [t for t in txs if t.transaction_type == "expense"]
    avg_tx = (total_spent / len(expense_txs)) if expense_txs else Decimal("0.00")

    cat_map: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    cat_count: dict[str, int] = defaultdict(int)
    for t in expense_txs:
        cat_map[t.category] += t.amount
        cat_count[t.category] += 1

    sorted_cats = sorted(cat_map.items(), key=lambda x: x[1], reverse=True)
    highest_category = (
        {"category": sorted_cats[0][0], "amount": to_float(sorted_cats[0][1])}
        if sorted_cats
        else None
    )

    category_breakdown = [
        {
            "category": cat,
            "amount": to_float(amt),
            "count": cat_count[cat],
            "percentage": round(float(amt / total_spent * 100), 1) if total_spent > 0 else 0.0,
        }
        for cat, amt in sorted_cats
    ]

    month_map: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    for t in expense_txs:
        month_map[t.transaction_date.strftime("%Y-%m")] += t.amount
    monthly_trend = [
        {"month": m, "spent": to_float(amt)}
        for m, amt in sorted(month_map.items())
    ]

    largest_txs = [
        {
            "id": t.id,
            "transaction_date": t.transaction_date.isoformat(),
            "description": t.description,
            "amount": to_float(t.amount),
            "category": t.category,
        }
        for t in sorted(expense_txs, key=lambda x: x.amount, reverse=True)[:5]
    ]

    return {
        "total_spent": to_float(total_spent),
        "total_received": to_float(total_received),
        "transaction_count": len(txs),
        "expense_count": len(expense_txs),
        "average_transaction_value": to_float(avg_tx),
        "highest_spending_category": highest_category,
        "category_breakdown": category_breakdown,
        "monthly_trend": monthly_trend,
        "largest_transactions": largest_txs,
    }


@router.post("/upload")
async def upload_statement(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    filename = (file.filename or "").strip()
    if not filename or not filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Please upload a PDF, CSV, or XLSX statement.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(content) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    try:
        parsed_rows = parse_statement_bytes(filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    finally:
        # Never keep raw bank statement bytes in memory or on disk longer than needed
        del content

    ext = filename.rsplit(".", 1)[-1].lower()
    doc = UploadedDocument(
        user_id=current_user.id,
        original_filename=filename[:255],
        file_type=ext,
        file_size_bytes=file.size or 0,
        status="processed",
        transaction_count=len(parsed_rows),
    )
    db.add(doc)
    db.flush()

    created_txs: list[Transaction] = []
    total_spent = Decimal("0.00")
    total_received = Decimal("0.00")
    for row in parsed_rows:
        tx = Transaction(
            user_id=current_user.id,
            document_id=doc.id,
            transaction_date=row["transaction_date"],
            description=row["description"],
            amount=row["amount"],
            transaction_type=row["transaction_type"],
            category=row["category"],
            source="upload",
        )
        if tx.transaction_type == "expense":
            total_spent += tx.amount
        else:
            total_received += tx.amount
        db.add(tx)
        created_txs.append(tx)

    doc.total_spent = total_spent
    doc.total_received = total_received
    if not doc.file_size_bytes:
        doc.file_size_bytes = len(parsed_rows) * 64

    analysis = _compute_analysis(created_txs)
    doc.summary_metadata = {
        "highest_spending_category": analysis["highest_spending_category"],
        "average_transaction_value": analysis["average_transaction_value"],
    }

    # LLM + RAG spending insights on strictly aggregated, redacted data
    ai_insights: list[dict] = []
    rag_sources: list[dict] = []
    llm_status: Optional[str] = "not_configured"
    ai_configured = gemini_service.is_configured
    ai_message: Optional[str] = None
    ai_rate_limiter.check(f"ai_expense:{current_user.id}", settings.AI_RATE_LIMIT_PER_MINUTE) if ai_configured else None
    ai_resp = gemini_service.generate_expense_insights(
        {
            "currency": current_user.profile.preferred_currency if current_user.profile else "INR",
            "total_spent": analysis["total_spent"],
            "total_received": analysis["total_received"],
            "transaction_count": analysis["transaction_count"],
            "average_expense": analysis["average_transaction_value"],
            "category_breakdown": analysis["category_breakdown"],
            "monthly_trend": analysis["monthly_trend"],
        },
        user_id=current_user.id,
    )
    ai_insights = ai_resp.get("insights", [])
    rag_sources = ai_resp.get("rag_sources", [])
    llm_status = ai_resp.get("llm_status")
    ai_message = ai_resp.get("message")
    doc.ai_insights = ai_insights
    doc.summary_metadata = {
        **(doc.summary_metadata or {}),
        "rag_sources": rag_sources,
        "llm_status": llm_status,
        "ai_message": ai_message,
    }

    db.commit()
    db.refresh(doc)

    return {
        "document": {
            "id": doc.id,
            "original_filename": doc.original_filename,
            "file_type": doc.file_type,
            "transaction_count": doc.transaction_count,
            "total_spent": to_float(doc.total_spent),
            "total_received": to_float(doc.total_received),
            "ai_insights": ai_insights,
            "rag_sources": rag_sources,
            "created_at": doc.created_at.isoformat(),
        },
        "analysis": analysis,
        "ai_configured": ai_configured,
        "llm_status": llm_status,
        "rag_sources": rag_sources,
        "ai_message": ai_message,
    }


@router.get("", response_model=list[TransactionOut])
def list_expenses(
    category: Optional[str] = None,
    transaction_type: Optional[str] = Query(default=None, pattern=r"^(expense|income)$"),
    document_id: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TransactionOut]:
    query = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    if category:
        query = query.filter(Transaction.category == category)
    if transaction_type:
        query = query.filter(Transaction.transaction_type == transaction_type)
    if document_id:
        query = query.filter(Transaction.document_id == document_id)
    if start_date:
        query = query.filter(Transaction.transaction_date >= start_date)
    if end_date:
        query = query.filter(Transaction.transaction_date <= end_date)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(Transaction.description.ilike(pattern))

    txs = query.order_by(desc(Transaction.transaction_date), desc(Transaction.created_at)).limit(500).all()
    return [_tx_to_out(t) for t in txs]


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    tx = Transaction(
        user_id=current_user.id,
        transaction_date=payload.transaction_date,
        description=payload.description.strip(),
        amount=payload.amount,
        transaction_type=payload.transaction_type,
        category=payload.category.strip() or ("Income" if payload.transaction_type == "income" else "Other"),
        source="manual",
        notes=payload.notes,
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return _tx_to_out(tx)


@router.get("/analysis")
def get_expense_analysis(
    document_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    if document_id:
        query = query.filter(Transaction.document_id == document_id)
    txs = query.all()

    docs = (
        db.query(UploadedDocument)
        .filter(UploadedDocument.user_id == current_user.id)
        .order_by(desc(UploadedDocument.created_at))
        .all()
    )

    latest_insights: list[dict] = []
    latest_rag_sources: list[dict] = []
    latest_llm_status: Optional[str] = None
    latest_ai_message: Optional[str] = None
    target_doc = next((d for d in docs if d.id == document_id), None) if document_id else (docs[0] if docs else None)
    if target_doc:
        if target_doc.ai_insights:
            latest_insights = target_doc.ai_insights
        if target_doc.summary_metadata:
            latest_rag_sources = target_doc.summary_metadata.get("rag_sources", [])
            latest_llm_status = target_doc.summary_metadata.get("llm_status")
            latest_ai_message = target_doc.summary_metadata.get("ai_message")

    return {
        "analysis": _compute_analysis(txs),
        "ai_insights": latest_insights,
        "rag_sources": latest_rag_sources,
        "llm_status": latest_llm_status,
        "ai_message": latest_ai_message,
        "ai_configured": gemini_service.is_configured,
        "documents": [
            {
                "id": d.id,
                "original_filename": d.original_filename,
                "file_type": d.file_type,
                "file_size_bytes": d.file_size_bytes,
                "status": d.status,
                "transaction_count": d.transaction_count,
                "total_spent": to_float(d.total_spent),
                "total_received": to_float(d.total_received),
                "ai_insights": d.ai_insights or [],
                "created_at": d.created_at.isoformat(),
            }
            for d in docs
        ],
    }


@router.put("/{transaction_id}", response_model=TransactionOut)
def update_expense(
    transaction_id: str,
    payload: TransactionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")

    if payload.transaction_date is not None:
        tx.transaction_date = payload.transaction_date
    if payload.description is not None:
        tx.description = payload.description.strip()
    if payload.amount is not None:
        tx.amount = payload.amount
    if payload.transaction_type is not None:
        tx.transaction_type = payload.transaction_type
    if payload.category is not None:
        tx.category = payload.category.strip()
    if payload.notes is not None:
        tx.notes = payload.notes

    db.commit()
    db.refresh(tx)
    return _tx_to_out(tx)


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(
    transaction_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")
    db.delete(tx)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_uploaded_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    doc = (
        db.query(UploadedDocument)
        .filter(UploadedDocument.id == document_id, UploadedDocument.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Uploaded document not found.")
    # SQLAlchemy cascade deletes all associated extracted transactions
    db.delete(doc)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
