from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.ai.gemini_service import gemini_service
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import ai_rate_limiter
from app.database.session import get_db
from app.models.models import LearningProgress, QuizResult, User
from app.schemas.schemas import LearningProgressUpdate, QuizGenerateRequest, QuizSubmitRequest
from app.services.learning_content import LEARNING_TOPICS, TOPIC_MAP
from app.utils.currency import to_float

router = APIRouter(prefix="/learning", tags=["Financial Learning & Quizzes"])
settings = get_settings()


@router.get("/topics")
def list_topics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    progress_rows = db.query(LearningProgress).filter(LearningProgress.user_id == current_user.id).all()
    progress_map = {p.topic_slug: p for p in progress_rows}

    enriched = []
    completed_count = 0
    for topic in LEARNING_TOPICS:
        p = progress_map.get(topic["slug"])
        is_completed = bool(p and p.completed)
        if is_completed:
            completed_count += 1
        enriched.append({
            **topic,
            "completed": is_completed,
            "quiz_score": p.quiz_score if p else None,
        })

    return {
        "total_topics": len(LEARNING_TOPICS),
        "completed_topics": completed_count,
        "progress_percentage": round(completed_count / len(LEARNING_TOPICS) * 100, 1),
        "topics": enriched,
    }


@router.get("/progress")
def get_learning_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.query(LearningProgress).filter(LearningProgress.user_id == current_user.id).all()
    quizzes = (
        db.query(QuizResult)
        .filter(QuizResult.user_id == current_user.id)
        .order_by(desc(QuizResult.created_at))
        .limit(20)
        .all()
    )
    completed = sum(1 for r in rows if r.completed)
    return {
        "total_topics": len(LEARNING_TOPICS),
        "completed_topics": completed,
        "progress_percentage": round(completed / len(LEARNING_TOPICS) * 100, 1),
        "topics": [
            {
                "topic_slug": r.topic_slug,
                "completed": r.completed,
                "quiz_score": r.quiz_score,
                "completed_at": r.completed_at.isoformat() if r.completed_at else None,
            }
            for r in rows
        ],
        "quiz_history": [
            {
                "id": q.id,
                "topic": q.topic,
                "difficulty": q.difficulty,
                "total_questions": q.total_questions,
                "correct_answers": q.correct_answers,
                "score_percentage": to_float(q.score_percentage),
                "created_at": q.created_at.isoformat(),
            }
            for q in quizzes
        ],
    }


@router.post("/progress")
def update_learning_progress(
    payload: LearningProgressUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if payload.topic_slug not in TOPIC_MAP:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Learning topic not found.")

    record = (
        db.query(LearningProgress)
        .filter(
            LearningProgress.user_id == current_user.id,
            LearningProgress.topic_slug == payload.topic_slug,
        )
        .first()
    )
    if not record:
        record = LearningProgress(
            user_id=current_user.id,
            topic_slug=payload.topic_slug,
            completed=payload.completed,
            quiz_score=payload.quiz_score,
            completed_at=datetime.now(timezone.utc) if payload.completed else None,
        )
        db.add(record)
    else:
        record.completed = payload.completed
        if payload.quiz_score is not None:
            record.quiz_score = payload.quiz_score
        if payload.completed and not record.completed_at:
            record.completed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(record)
    return {
        "topic_slug": record.topic_slug,
        "completed": record.completed,
        "quiz_score": record.quiz_score,
    }


@router.post("/quiz")
def generate_quiz(
    payload: QuizGenerateRequest,
    current_user: User = Depends(get_current_user),
) -> dict:
    ai_rate_limiter.check(f"ai_quiz:{current_user.id}", settings.AI_RATE_LIMIT_PER_MINUTE)
    result = gemini_service.generate_quiz(
        payload.topic, payload.difficulty, payload.num_questions, user_id=current_user.id
    )
    return {
        "topic": payload.topic,
        "difficulty": payload.difficulty,
        "ai_configured": result.get("ai_configured", False),
        "llm_status": result.get("llm_status"),
        "questions": result.get("questions", []),
        "rag_sources": result.get("rag_sources", []),
        "message": result.get("message"),
        "model": result.get("model"),
    }


@router.post("/quiz/submit")
def submit_quiz(
    payload: QuizSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if len(payload.questions) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz contains no questions.")
    if len(payload.answers) != len(payload.questions):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Answer count must match question count.")

    correct = 0
    results_detail = []
    for q, user_ans in zip(payload.questions, payload.answers):
        is_correct = user_ans == q.correct_index
        if is_correct:
            correct += 1
        results_detail.append({
            "id": q.id,
            "question": q.question,
            "options": q.options,
            "selected_index": user_ans,
            "correct_index": q.correct_index,
            "is_correct": is_correct,
            "explanation": q.explanation,
        })

    pct = (Decimal(correct) / Decimal(len(payload.questions)) * Decimal("100")).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    quiz_row = QuizResult(
        user_id=current_user.id,
        topic=payload.topic,
        difficulty=payload.difficulty,
        total_questions=len(payload.questions),
        correct_answers=correct,
        score_percentage=pct,
        questions_json=results_detail,
    )
    db.add(quiz_row)
    db.commit()
    db.refresh(quiz_row)

    return {
        "id": quiz_row.id,
        "topic": quiz_row.topic,
        "difficulty": quiz_row.difficulty,
        "total_questions": quiz_row.total_questions,
        "correct_answers": quiz_row.correct_answers,
        "score_percentage": to_float(quiz_row.score_percentage),
        "results": results_detail,
        "created_at": quiz_row.created_at.isoformat(),
    }
