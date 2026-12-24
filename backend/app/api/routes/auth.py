from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    verify_password,
)
from app.database.session import get_db
from app.models.models import (
    Budget,
    ChatConversation,
    LearningProgress,
    PasswordResetToken,
    QuizResult,
    SavingsGoal,
    Transaction,
    UploadedDocument,
    User,
    UserProfile,
)
from app.schemas.schemas import (
    AuthResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    OnboardingRequest,
    RegisterRequest,
    ResetPasswordRequest,
    SettingsUpdateRequest,
    UserOut,
)
from app.utils.currency import to_float

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
    )
    profile = UserProfile(
        display_name=payload.full_name.strip().split(" ")[0],
        preferred_currency="INR",
        onboarding_completed=False,
    )
    user.profile = profile
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, extra_claims={"name": user.full_name, "email": user.email})
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email, User.is_active.is_(True)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token = create_access_token(user.id, extra_claims={"name": user.full_name, "email": user.email})
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/logout")
def logout() -> dict[str, str]:
    # Stateless JWT logout; client clears token from storage.
    return {"message": "Logged out successfully."}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> dict:
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email, User.is_active.is_(True)).first()
    response: dict = {
        "message": (
            "If an account exists for this email, a password reset link has been prepared."
        )
    }
    if user:
        raw_token, token_hash = generate_reset_token()
        expires = datetime.now(timezone.utc) + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES)
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=expires,
                used=False,
            )
        )
        db.commit()
        if settings.APP_ENV == "development":
            response["dev_reset_token"] = raw_token
            response["dev_reset_url"] = f"{settings.FRONTEND_URL}/reset-password?token={raw_token}"
    return response


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> dict[str, str]:
    token_hash = hash_reset_token(payload.token.strip())
    record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash, PasswordResetToken.used.is_(False))
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or already used reset token.")

    exp = record.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired.")

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")

    user.password_hash = hash_password(payload.new_password)
    record.used = True
    db.commit()
    return {"message": "Password reset successfully. You can now log in with your new password."}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.post("/onboarding", response_model=UserOut)
def complete_onboarding(
    payload: OnboardingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    profile = current_user.profile
    if not profile:
        profile = UserProfile(user_id=current_user.id)
        db.add(profile)

    if payload.display_name is not None:
        profile.display_name = payload.display_name.strip() or current_user.full_name.split(" ")[0]
    if payload.age_range is not None:
        profile.age_range = payload.age_range
    if payload.occupation is not None:
        profile.occupation = payload.occupation
    if payload.monthly_income_range is not None:
        profile.monthly_income_range = payload.monthly_income_range
    if payload.experience_level is not None:
        profile.experience_level = payload.experience_level
    if payload.primary_goal is not None:
        profile.primary_goal = payload.primary_goal
    if payload.preferred_currency:
        profile.preferred_currency = payload.preferred_currency.upper()
    profile.onboarding_completed = payload.onboarding_completed

    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.put("/settings", response_model=UserOut)
def update_settings(
    payload: SettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    profile = current_user.profile
    if not profile:
        profile = UserProfile(user_id=current_user.id)
        db.add(profile)

    for field in (
        "display_name",
        "age_range",
        "occupation",
        "monthly_income_range",
        "experience_level",
        "primary_goal",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(profile, field, val)
    if payload.preferred_currency:
        profile.preferred_currency = payload.preferred_currency.upper()
    if payload.notification_preferences is not None:
        current_prefs = dict(profile.notification_preferences or {})
        current_prefs.update(payload.notification_preferences)
        profile.notification_preferences = current_prefs
    if payload.privacy_settings is not None:
        current_priv = dict(profile.privacy_settings or {})
        current_priv.update(payload.privacy_settings)
        profile.privacy_settings = current_priv

    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}


@router.get("/export-data")
def export_user_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    transactions = db.query(Transaction).filter(Transaction.user_id == current_user.id).all()
    budgets = db.query(Budget).filter(Budget.user_id == current_user.id).all()
    goals = db.query(SavingsGoal).filter(SavingsGoal.user_id == current_user.id).all()
    docs = db.query(UploadedDocument).filter(UploadedDocument.user_id == current_user.id).all()
    convos = db.query(ChatConversation).filter(ChatConversation.user_id == current_user.id).all()
    progress = db.query(LearningProgress).filter(LearningProgress.user_id == current_user.id).all()
    quizzes = db.query(QuizResult).filter(QuizResult.user_id == current_user.id).all()

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "email": current_user.email,
            "profile": {
                "display_name": current_user.profile.display_name if current_user.profile else None,
                "age_range": current_user.profile.age_range if current_user.profile else None,
                "occupation": current_user.profile.occupation if current_user.profile else None,
                "monthly_income_range": current_user.profile.monthly_income_range if current_user.profile else None,
                "experience_level": current_user.profile.experience_level if current_user.profile else None,
                "primary_goal": current_user.profile.primary_goal if current_user.profile else None,
                "preferred_currency": current_user.profile.preferred_currency if current_user.profile else "INR",
            },
        },
        "transactions": [
            {
                "date": t.transaction_date.isoformat(),
                "description": t.description,
                "amount": to_float(t.amount),
                "type": t.transaction_type,
                "category": t.category,
                "source": t.source,
            }
            for t in transactions
        ],
        "budgets": [
            {
                "month": b.month,
                "monthly_income": to_float(b.monthly_income),
                "desired_savings": to_float(b.desired_savings),
                "categories": [
                    {
                        "name": c.category_name,
                        "allocated_amount": to_float(c.allocated_amount),
                        "group": c.category_group,
                    }
                    for c in b.categories
                ],
            }
            for b in budgets
        ],
        "savings_goals": [
            {
                "name": g.name,
                "target_amount": to_float(g.target_amount),
                "current_saved": to_float(g.current_saved),
                "target_date": g.target_date.isoformat(),
                "status": g.status,
            }
            for g in goals
        ],
        "uploaded_documents": [
            {
                "filename": d.original_filename,
                "file_type": d.file_type,
                "transaction_count": d.transaction_count,
                "created_at": d.created_at.isoformat(),
            }
            for d in docs
        ],
        "conversations": [
            {
                "title": c.title,
                "messages": [{"role": m.role, "content": m.content} for m in c.messages],
            }
            for c in convos
        ],
        "learning_progress": [
            {"topic_slug": p.topic_slug, "completed": p.completed, "quiz_score": p.quiz_score}
            for p in progress
        ],
        "quiz_results": [
            {
                "topic": q.topic,
                "difficulty": q.difficulty,
                "score_percentage": to_float(q.score_percentage),
                "created_at": q.created_at.isoformat(),
            }
            for q in quizzes
        ],
    }


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    db.delete(current_user)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
