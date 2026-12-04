from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    AuditLog,
    GameHistory,
    GameSession,
    LevelConfig,
    MissionDef,
    Purchase,
    Transaction,
    User,
    UserProfile,
)
from app.schemas import AdminLevelUpdateRequest, AdminMissionCreateRequest, BanRequest
from app.security import require_admin, write_audit

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/analytics")
async def admin_analytics(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    active_users = (await db.execute(select(func.count(User.id)).where(User.is_active == True, User.is_banned == False))).scalar_one()
    total_sessions = (await db.execute(select(func.count(GameSession.id)))).scalar_one()
    total_runs = (await db.execute(select(func.count(GameHistory.id)))).scalar_one()
    revenue_cents = (
        await db.execute(select(func.coalesce(func.sum(Purchase.amount_cents), 0)).where(Purchase.status == "verified"))
    ).scalar_one()
    return {
        "total_users": total_users,
        "active_users": active_users,
        "total_sessions": total_sessions,
        "completed_runs": total_runs,
        "verified_revenue_usd": round((revenue_cents or 0) / 100.0, 2),
    }


@router.get("/users")
async def search_users(
    q: str = Query(default="", max_length=64),
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(User, UserProfile).join(UserProfile, UserProfile.user_id == User.id)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(User.username.ilike(like), User.email.ilike(like), UserProfile.display_name.ilike(like)))
    rows = (await db.execute(stmt.order_by(desc(User.created_at)).limit(50))).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "role": u.role,
            "is_banned": u.is_banned,
            "ban_reason": u.ban_reason,
            "display_name": p.display_name,
            "level": p.level,
            "coins": p.coins,
            "gems": p.gems,
            "high_score": p.high_score,
            "created_at": u.created_at.isoformat(),
        }
        for u, p in rows
    ]


@router.post("/users/{user_id}/ban")
async def ban_user(
    user_id: int,
    body: BanRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot ban active administrator")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_banned = True
    user.ban_reason = body.reason
    await write_audit(
        db,
        actor_user_id=admin.id,
        action="ADMIN_BAN_USER",
        target_type="user",
        target_id=str(user_id),
        request=request,
        details=body.reason,
    )
    await db.commit()
    return {"banned": True, "user_id": user_id}


@router.post("/users/{user_id}/unban")
async def unban_user(
    user_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_banned = False
    user.ban_reason = None
    await write_audit(
        db,
        actor_user_id=admin.id,
        action="ADMIN_UNBAN_USER",
        target_type="user",
        target_id=str(user_id),
        request=request,
    )
    await db.commit()
    return {"banned": False, "user_id": user_id}


@router.patch("/levels/{level_id}")
async def update_level(
    level_id: str,
    body: AdminLevelUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    lvl = await db.get(LevelConfig, level_id)
    if not lvl:
        raise HTTPException(status_code=404, detail="Level not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(lvl, k, v)
    await write_audit(db, actor_user_id=admin.id, action="ADMIN_UPDATE_LEVEL", target_type="level", target_id=level_id, request=request)
    await db.commit()
    return {"updated": level_id}


@router.post("/missions")
async def create_mission(
    body: AdminMissionCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    dup = (await db.execute(select(MissionDef).where(MissionDef.code == body.code))).scalar_one_or_none()
    if dup:
        raise HTTPException(status_code=409, detail="Mission code exists")
    m = MissionDef(**body.model_dump())
    db.add(m)
    await write_audit(db, actor_user_id=admin.id, action="ADMIN_CREATE_MISSION", target_type="mission", target_id=body.code, request=request)
    await db.commit()
    return {"id": m.id, "code": m.code}


@router.get("/transactions")
async def admin_transactions(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(Transaction).order_by(desc(Transaction.created_at)).limit(50))).scalars().all()
    return [
        {
            "id": t.id,
            "user_id": t.user_id,
            "tx_type": t.tx_type,
            "coins_delta": t.coins_delta,
            "gems_delta": t.gems_delta,
            "reference": t.reference,
            "created_at": t.created_at.isoformat(),
        }
        for t in rows
    ]


@router.get("/audit-logs")
async def admin_audit_logs(admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(60))).scalars().all()
    return [
        {
            "id": a.id,
            "actor_user_id": a.actor_user_id,
            "action": a.action,
            "target_type": a.target_type,
            "target_id": a.target_id,
            "ip_address": a.ip_address,
            "details": a.details,
            "created_at": a.created_at.isoformat(),
        }
        for a in rows
    ]
