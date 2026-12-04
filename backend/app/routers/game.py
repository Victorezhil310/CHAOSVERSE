from datetime import datetime, timezone
import secrets
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    AchievementDef,
    CharacterCatalog,
    GameHistory,
    GameSession,
    LevelConfig,
    MissionDef,
    ScoreRecord,
    Transaction,
    User,
    UserAchievement,
    UserMission,
    UserProfile,
    UserSettings,
)
from app.schemas import FinishSessionRequest, StartSessionRequest
from app.security import get_current_user

router = APIRouter(prefix="/api/game", tags=["game"])


@router.get("/worlds")
async def list_worlds(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(LevelConfig).where(LevelConfig.is_active == True))).scalars().all()
    return [
        {
            "id": w.id,
            "name": w.name,
            "biome": w.biome,
            "difficulty": w.difficulty,
            "speed_multiplier": w.speed_multiplier,
            "unlockDist": w.unlock_distance,
            "sky": w.sky_hex,
            "fog": w.fog_hex,
            "ground": w.ground_hex,
            "track": w.track_hex,
            "rail": w.rail_hex,
            "accent": w.accent_hex,
        }
        for w in rows
    ]


@router.get("/characters")
async def list_characters(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(CharacterCatalog).where(CharacterCatalog.is_active == True))).scalars().all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "title": c.title,
            "perk": c.perk,
            "price": c.price_coins,
            "price_gems": c.price_gems,
            "is_premium": c.is_premium,
            "color": c.color,
            "cloak": c.cloak,
            "trim": c.trim,
        }
        for c in rows
    ]


@router.get("/leaderboard")
async def public_leaderboard(limit: int = 20, db: AsyncSession = Depends(get_db)):
    safe_limit = max(1, min(limit, 50))
    stmt = (
        select(UserProfile, UserSettings)
        .join(User, User.id == UserProfile.user_id)
        .join(UserSettings, UserSettings.user_id == UserProfile.user_id)
        .where(User.is_active == True, User.is_banned == False, UserSettings.privacy_public_profile == True)
        .order_by(desc(UserProfile.high_score), desc(UserProfile.best_distance))
        .limit(safe_limit)
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "rank": idx + 1,
            "display_name": p.display_name,
            "avatar_id": p.avatar_id,
            "level": p.level,
            "high_score": p.high_score,
            "best_distance": p.best_distance,
        }
        for idx, (p, _) in enumerate(rows)
    ]


@router.post("/sessions/start")
async def start_session(
    body: StartSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    world = await db.get(LevelConfig, body.world_id)
    if not world or not world.is_active:
        raise HTTPException(status_code=404, detail="World unavailable")

    session_id = uuid.uuid4().hex
    sess = GameSession(
        id=session_id,
        user_id=current_user.id,
        world_id=body.world_id,
        runner_id=body.runner_id,
        status="active",
        server_seed=secrets.token_hex(16),
    )
    db.add(sess)
    await db.commit()
    return {"session_id": session_id, "server_seed": sess.server_seed}


@router.post("/sessions/{session_id}/revive")
async def revive_in_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    sess = await db.get(GameSession, session_id)
    if not sess or sess.user_id != current_user.id or sess.status != "active":
        raise HTTPException(status_code=404, detail="Active session not found")
    if sess.revives_used >= 2:
        raise HTTPException(status_code=400, detail="Maximum revives per run reached")

    profile = await db.get(UserProfile, current_user.id)
    revive_cost = 10 * (sess.revives_used + 1)
    if profile.gems < revive_cost:
        raise HTTPException(status_code=400, detail="Insufficient Diamonds to revive")

    profile.gems -= revive_cost
    sess.revives_used += 1
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="revive",
            coins_delta=0,
            gems_delta=-revive_cost,
            reference=f"session:{session_id}",
        )
    )
    await db.commit()
    return {"revived": True, "revives_used": sess.revives_used, "gems_remaining": profile.gems}


@router.post("/sessions/{session_id}/finish")
async def finish_session(
    session_id: str,
    body: FinishSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    sess = await db.get(GameSession, session_id)
    if not sess or sess.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Game session not found")
    if sess.status != "active":
        raise HTTPException(status_code=409, detail="Session already finalized")

    # Anti-cheat server plausibility check
    max_possible_distance = body.duration_sec * 35 + 150
    max_possible_coins = body.duration_sec * 25 + 80
    if body.distance > max_possible_distance or body.coins_collected > max_possible_coins:
        sess.status = "rejected"
        sess.ended_at = datetime.now(timezone.utc)
        await db.commit()
        raise HTTPException(status_code=422, detail="Run telemetry failed server validation")

    sess.status = "completed"
    sess.ended_at = datetime.now(timezone.utc)

    profile = await db.get(UserProfile, current_user.id)
    is_new_record = body.score > profile.high_score
    profile.coins += body.coins_collected
    profile.gems += body.diamonds_collected
    profile.total_runs += 1
    profile.total_distance += body.distance
    if body.distance > profile.best_distance:
        profile.best_distance = body.distance
    if body.score > profile.high_score:
        profile.high_score = body.score

    xp_gain = max(25, body.distance // 6 + body.drones_destroyed * 20)
    profile.xp += xp_gain
    while profile.xp >= 120 + profile.level * 40:
        profile.xp -= 120 + profile.level * 40
        profile.level += 1

    db.add(
        GameHistory(
            user_id=current_user.id,
            session_id=session_id,
            world_id=sess.world_id,
            runner_id=sess.runner_id,
            score=body.score,
            distance=body.distance,
            coins_earned=body.coins_collected,
            gems_earned=body.diamonds_collected,
            duration_sec=body.duration_sec,
            revives_used=sess.revives_used,
        )
    )
    db.add(ScoreRecord(user_id=current_user.id, world_id=sess.world_id, score=body.score, distance=body.distance))
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="run_reward",
            coins_delta=body.coins_collected,
            gems_delta=body.diamonds_collected,
            reference=f"session:{session_id}",
        )
    )

    # Update missions dynamically
    um_rows = (
        await db.execute(
            select(UserMission, MissionDef)
            .join(MissionDef, MissionDef.id == UserMission.mission_id)
            .where(UserMission.user_id == current_user.id)
        )
    ).all()
    for um, md in um_rows:
        if md.metric == "distance":
            um.progress = min(md.target, um.progress + body.distance)
        elif md.metric == "coins":
            um.progress = min(md.target, um.progress + body.coins_collected)
        elif md.metric == "powerups":
            um.progress = min(md.target, um.progress + body.powerups_picked)
        elif md.metric == "drones":
            um.progress = min(md.target, um.progress + body.drones_destroyed)

    # Unlock eligible achievements
    ach_defs = (await db.execute(select(AchievementDef))).scalars().all()
    owned_ach_ids = set(
        (await db.execute(select(UserAchievement.achievement_id).where(UserAchievement.user_id == current_user.id))).scalars().all()
    )
    unlocked_now = []
    for ad in ach_defs:
        if ad.id in owned_ach_ids:
            continue
        val = (
            profile.total_runs
            if ad.metric == "runs"
            else profile.total_distance
            if ad.metric == "total_distance"
            else profile.high_score
        )
        if val >= ad.threshold:
            db.add(UserAchievement(user_id=current_user.id, achievement_id=ad.id))
            profile.gems += ad.reward_gems
            unlocked_now.append(ad.title)

    await db.commit()
    return {
        "saved": True,
        "is_new_record": is_new_record,
        "xp_gained": xp_gain,
        "level": profile.level,
        "coins": profile.coins,
        "gems": profile.gems,
        "high_score": profile.high_score,
        "best_distance": profile.best_distance,
        "unlocked_achievements": unlocked_now,
    }
