from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import (
    EmailVerificationToken,
    PasswordResetToken,
    RefreshToken,
    User,
)
from app.schemas import (
    LoginRequest,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    RefreshRequest,
    RegisterRequest,
    VerifyEmailRequest,
)
from app.security import (
    create_access_token,
    generate_secure_token,
    get_current_user,
    hash_password,
    hash_token,
    limiter,
    verify_password,
    write_audit,
)
from app.seed import init_player_records

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def register(request: Request, body: RegisterRequest, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    email_norm = body.email.lower().strip()
    existing = await db.execute(
        select(User).where(or_(User.username == body.username, User.email == email_norm))
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Username or email already registered")

    user = User(
        username=body.username,
        email=email_norm,
        password_hash=hash_password(body.password),
        role="player",
        email_verified=False,
    )
    db.add(user)
    await db.flush()
    await init_player_records(db, user, body.display_name or body.username)

    raw_verify = generate_secure_token()
    db.add(
        EmailVerificationToken(
            user_id=user.id,
            token_hash=hash_token(raw_verify),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        )
    )

    raw_refresh = generate_secure_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS),
        )
    )
    await write_audit(db, actor_user_id=user.id, action="USER_REGISTER", target_type="user", target_id=str(user.id), request=request)
    await db.commit()

    access = create_access_token(user.id, user.role)
    resp = {
        "access_token": access,
        "refresh_token": raw_refresh,
        "token_type": "bearer",
        "email_verified": user.email_verified,
        "role": user.role,
        "verification_status": "SMTP delivery required in production" if not settings.SMTP_HOST else "Verification email queued",
    }
    if settings.APP_ENV == "development" and not settings.SMTP_HOST:
        resp["dev_verification_token"] = raw_verify
    return resp


@router.post("/login")
@limiter.limit("15/minute")
async def login(request: Request, body: LoginRequest, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    ident = body.identifier.strip()
    user = (
        await db.execute(select(User).where(or_(User.username == ident, User.email == ident.lower())))
    ).scalar_one_or_none()

    if not user or not verify_password(body.password, user.password_hash):
        await write_audit(db, actor_user_id=None, action="LOGIN_FAILED", target_type="user", target_id=ident, request=request)
        await db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    if user.is_banned:
        raise HTTPException(status_code=403, detail=f"Account suspended: {user.ban_reason or 'Policy violation'}")

    user.last_login_at = datetime.now(timezone.utc)
    raw_refresh = generate_secure_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS),
        )
    )
    await write_audit(db, actor_user_id=user.id, action="LOGIN_SUCCESS", target_type="user", target_id=str(user.id), request=request)
    await db.commit()

    return {
        "access_token": create_access_token(user.id, user.role),
        "refresh_token": raw_refresh,
        "token_type": "bearer",
        "email_verified": user.email_verified,
        "role": user.role,
    }


@router.post("/refresh")
async def refresh_tokens(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    t_hash = hash_token(body.refresh_token)
    row = (await db.execute(select(RefreshToken).where(RefreshToken.token_hash == t_hash))).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    exp = row.expires_at.replace(tzinfo=timezone.utc) if row and row.expires_at.tzinfo is None else (row.expires_at if row else None)
    if not row or row.revoked or (exp and exp < now):
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    user = await db.get(User, row.user_id)
    if not user or not user.is_active or user.is_banned:
        raise HTTPException(status_code=403, detail="Account unavailable")

    row.revoked = True
    new_refresh = generate_secure_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(new_refresh),
            expires_at=now + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS),
        )
    )
    await db.commit()
    return {
        "access_token": create_access_token(user.id, user.role),
        "refresh_token": new_refresh,
        "token_type": "bearer",
    }


@router.post("/logout")
async def logout(
    body: RefreshRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = (
        await db.execute(
            select(RefreshToken).where(
                RefreshToken.user_id == current_user.id,
                RefreshToken.token_hash == hash_token(body.refresh_token),
            )
        )
    ).scalar_one_or_none()
    if row:
        row.revoked = True
        await db.commit()
    return {"status": "logged_out"}


@router.post("/verify-email")
async def verify_email(body: VerifyEmailRequest, db: AsyncSession = Depends(get_db)):
    t_hash = hash_token(body.token)
    row = (await db.execute(select(EmailVerificationToken).where(EmailVerificationToken.token_hash == t_hash))).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    exp = row.expires_at.replace(tzinfo=timezone.utc) if row and row.expires_at.tzinfo is None else (row.expires_at if row else None)
    if not row or row.used or (exp and exp < now):
        raise HTTPException(status_code=400, detail="Verification token invalid or expired")

    user = await db.get(User, row.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    row.used = True
    user.email_verified = True
    await db.commit()
    return {"email_verified": True}


@router.post("/request-reset")
@limiter.limit("5/minute")
async def request_password_reset(request: Request, body: PasswordResetRequest, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    user = (await db.execute(select(User).where(User.email == body.email.lower()))).scalar_one_or_none()
    resp = {"status": "If that account exists, reset instructions have been processed."}
    if user:
        raw_reset = generate_secure_token()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(raw_reset),
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
            )
        )
        await write_audit(db, actor_user_id=user.id, action="PASSWORD_RESET_REQUEST", target_type="user", target_id=str(user.id), request=request)
        await db.commit()
        if settings.APP_ENV == "development" and not settings.SMTP_HOST:
            resp["dev_reset_token"] = raw_reset
    return resp


@router.post("/confirm-reset")
async def confirm_password_reset(body: PasswordResetConfirmRequest, db: AsyncSession = Depends(get_db)):
    row = (
        await db.execute(select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(body.token)))
    ).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    exp = row.expires_at.replace(tzinfo=timezone.utc) if row and row.expires_at.tzinfo is None else (row.expires_at if row else None)
    if not row or row.used or (exp and exp < now):
        raise HTTPException(status_code=400, detail="Reset token invalid or expired")

    user = await db.get(User, row.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    row.used = True
    user.password_hash = hash_password(body.new_password)
    await db.commit()
    return {"password_reset": True}
