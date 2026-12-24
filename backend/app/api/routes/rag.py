from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from pydantic import BaseModel, Field

from app.ai.rag_engine import extract_document_text, rag_engine
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.models.models import User

router = APIRouter(prefix="/rag", tags=["RAG Knowledge Base"])
settings = get_settings()

ALLOWED_KB_EXTENSIONS = (".pdf", ".txt", ".md")


class RagSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=500)
    top_k: int = Field(default=4, ge=1, le=10)


class RagRebuildRequest(BaseModel):
    attempt_neural_embeddings: bool = False


@router.get("/status")
def get_rag_status(current_user: User = Depends(get_current_user)) -> dict:
    info = rag_engine.get_status(user_id=current_user.id)
    info["ai_configured"] = settings.is_ai_configured
    info["ai_provider"] = settings.active_ai_provider
    info["ai_model"] = settings.active_ai_model
    return info


@router.post("/search")
def search_knowledge_base(
    payload: RagSearchRequest,
    current_user: User = Depends(get_current_user),
) -> dict:
    results = rag_engine.retrieve(payload.query, top_k=payload.top_k, user_id=current_user.id, min_score=0.02)
    return {
        "query": payload.query,
        "count": len(results),
        "embedding_backend": rag_engine.get_status(user_id=current_user.id)["embedding_backend"],
        "results": results,
    }


@router.post("/documents", status_code=status.HTTP_201_CREATED)
async def upload_kb_document(
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
    category: Optional[str] = Form(default="Custom Upload"),
    current_user: User = Depends(get_current_user),
) -> dict:
    filename = (file.filename or "").strip()
    if not filename or not filename.lower().endswith(ALLOWED_KB_EXTENSIONS):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, TXT, and MD files can be indexed into the Knowledge Base.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(content) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds max size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    try:
        extracted_text = extract_document_text(filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    finally:
        del content

    doc_title = (title or filename.rsplit(".", 1)[0]).strip()
    created = rag_engine.add_custom_document(
        user_id=current_user.id,
        title=doc_title,
        content=extracted_text,
        source_filename=filename,
        category=category or "Custom Upload",
    )
    return {
        "document": created,
        "index_status": rag_engine.get_status(user_id=current_user.id),
    }


@router.delete("/documents/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_kb_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
) -> Response:
    deleted = rag_engine.delete_custom_document(user_id=current_user.id, doc_id=doc_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Custom Knowledge Base document not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/rebuild")
def rebuild_rag_index(
    payload: RagRebuildRequest,
    current_user: User = Depends(get_current_user),
) -> dict:
    rag_engine.rebuild_index(attempt_neural_embeddings=payload.attempt_neural_embeddings)
    return rag_engine.get_status(user_id=current_user.id)
