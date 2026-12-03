from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models.identity import AuthSession, Role, User, UserRole
from app.db.session import get_session

router = APIRouter(prefix="/api/v1/auth", tags=["identity"])


class RegisterRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=2, max_length=120)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: uuid.UUID
    display_name: str
    roles: list[str]


def hash_password(password: str, salt: str | None = None) -> str:
    salt_value = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode(), salt_value.encode(), 120_000)
    return f"pbkdf2_sha256$120000${salt_value}${derived.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iterations, salt, digest = stored.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), int(iterations)).hex()
        return hmac.compare_digest(candidate, digest)
    except (ValueError, OverflowError):
        return False


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _roles(db: Session, user_id: uuid.UUID) -> list[str]:
    rows = db.execute(
        select(Role.code)
        .join(UserRole, UserRole.role_id == Role.id)
        .where(UserRole.user_id == user_id)
        .order_by(Role.code)
    ).scalars().all()
    return list(rows)


def create_session(db: Session, user: User) -> str:
    raw_token = secrets.token_urlsafe(48)
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    db.add(AuthSession(
        user_id=user.id,
        refresh_token_hash=token_hash,
        expires_at=utc_now() + timedelta(days=7),
    ))
    db.commit()
    return raw_token


def normalize_email(email: str) -> str:
    normalized = email.strip().lower()
    if "@" not in normalized or normalized.startswith("@") or normalized.endswith("@"):
        raise HTTPException(status_code=422, detail="Valid email is required")
    return normalized


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_session)):
    email = normalize_email(payload.email)
    existing = db.execute(select(User).where(User.email_normalized == email)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    user = User(
        email_normalized=email,
        email_display=payload.email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name.strip(),
        account_status="active",
    )
    db.add(user)
    db.flush()
    token = create_session(db, user)
    return TokenResponse(access_token=token, user_id=user.id, display_name=user.display_name, roles=_roles(db, user.id))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_session)):
    email = normalize_email(payload.email)
    user = db.execute(select(User).where(User.email_normalized == email)).scalar_one_or_none()
    if user is None or user.password_hash is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.account_status != "active":
        raise HTTPException(status_code=403, detail="Account is not active")
    token = create_session(db, user)
    return TokenResponse(access_token=token, user_id=user.id, display_name=user.display_name, roles=_roles(db, user.id))


class CurrentUser:
    def __init__(self, user: User, roles: list[str]):
        self.user = user
        self.roles = roles


def get_current_user(authorization: str | None = Header(default=None), db: Session = Depends(get_session)) -> CurrentUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Bearer access token required")
    raw_token = authorization.split(None, 1)[1].strip()
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    session = db.execute(
        select(AuthSession).where(
            AuthSession.refresh_token_hash == token_hash,
            AuthSession.revoked_at.is_(None),
        )
    ).scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=401, detail="Invalid or revoked access token")
    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= utc_now():
        raise HTTPException(status_code=401, detail="Access token expired")
    user = db.get(User, session.user_id)
    if user is None or user.account_status != "active":
        raise HTTPException(status_code=401, detail="Inactive account")
    return CurrentUser(user, _roles(db, user.id))


def get_optional_user(authorization: str | None = Header(default=None), db: Session = Depends(get_session)):
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    try:
        return get_current_user(authorization=authorization, db=db)
    except HTTPException:
        return None


def require_role(*allowed_roles: str):
    def dependency(current: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not set(allowed_roles).intersection(current.roles):
            raise HTTPException(status_code=403, detail="Insufficient role")
        return current
    return dependency


@router.get("/me")
def me(current=Depends(get_current_user)):
    return {
        "user_id": str(current.user.id),
        "display_name": current.user.display_name,
        "email": current.user.email_normalized,
        "roles": current.roles,
    }


@router.post("/logout", status_code=204)
def logout(authorization: str | None = Header(default=None), db: Session = Depends(get_session)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Bearer access token required")
    raw_token = authorization.split(None, 1)[1].strip()
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    session = db.execute(select(AuthSession).where(AuthSession.refresh_token_hash == token_hash)).scalar_one_or_none()
    if session:
        session.revoked_at = utc_now()
        db.commit()
    return None
