from __future__ import annotations

import secrets

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import IS_VERCEL, get_settings
from app.core.security import decode_access_token, hash_password
from app.database.session import get_db
from app.models.models import User, UserProfile

bearer_scheme = HTTPBearer(auto_error=False)
settings = get_settings()


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    payload = decode_access_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
        )
    user_id = str(payload.get("sub"))
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()

    # On Vercel serverless with ephemeral /tmp SQLite, a cold-started container does not share
    # another container's SQLite file. Re-hydrate the minimal account record strictly from the
    # server-signed, unexpired HS256 JWT so authenticated users aren't dropped mid-session.
    # Real persistent databases (MySQL/PostgreSQL) always enforce strict DB existence.
    if not user and IS_VERCEL and settings.DATABASE_URL.startswith("sqlite"):
        email = str(payload.get("email") or "").lower().strip()
        full_name = str(payload.get("name") or "").strip() or "Member"
        if email:
            existing_by_email = db.query(User).filter(User.email == email).first()
            if existing_by_email:
                return existing_by_email
            rehydrated = User(
                id=user_id,
                full_name=full_name,
                email=email,
                password_hash=hash_password(secrets.token_urlsafe(32)),
                is_active=True,
            )
            rehydrated.profile = UserProfile(
                display_name=full_name.split(" ")[0],
                preferred_currency="INR",
                onboarding_completed=True,
            )
            db.add(rehydrated)
            db.commit()
            db.refresh(rehydrated)
            return rehydrated

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive",
        )
    return user
