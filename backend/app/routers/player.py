from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    AchievementDef,
    CharacterCatalog,
    CharacterUpgrade,
    DailyBonusLog,
    GameHistory,
    InventoryItem,
    MissionDef,
    Notification,
    RefreshToken,
    Transaction,
    User,
    UserAchievement,
    UserCharacter,
    UserInventory,
    UserMission,
    UserProfile,
    UserSettings,
)
from app.schemas import (
    BuyRequest,
    ChangePasswordRequest,
    DeleteAccountRequest,
    ProfileUpdateRequest,
    SettingsUpdateRequest,
)
from app.security import get_current_user, hash_password, verify_password, write_audit

router = APIRouter(prefix="/api/player", tags=["player"])

UPGRADE_CATALOG = [
    {"id": "magnet", "name": "Coin Magnet", "desc": "Pulls nearby coins across all 3 lanes", "baseCost": 400, "maxLevel": 5},
    {"id": "shield", "name": "Quantum Shield", "desc": "Absorbs obstacle impacts cleanly", "baseCost": 500, "maxLevel": 5},
    {"id": "multiplier", "name": "2x Credit Surge", "desc": "Doubles all coin pickups during boost", "baseCost": 600, "maxLevel": 5},
    {"id": "jet", "name": "Sky Jet Thruster", "desc": "Flight above cyber traffic with aerial coins", "baseCost": 700, "maxLevel": 5},
]

DAILY_TABLE = [
    {"day": 1, "label": "500 Coins", "coins": 500, "gems": 0},
    {"day": 2, "label": "25 Diamonds", "coins": 0, "gems": 25},
    {"day": 3, "label": "1,000 Coins", "coins": 1000, "gems": 0},
    {"day": 4, "label": "50 Diamonds", "coins": 0, "gems": 50},
    {"day": 5, "label": "1,500 Coins", "coins": 1500, "gems": 0},
    {"day": 6, "label": "100 Diamonds", "coins": 0, "gems": 100},
    {"day": 7, "label": "3,000 Coins + 120 Diamonds", "coins": 3000, "gems": 120},
]


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    profile = await db.get(UserProfile, current_user.id)
    settings = await db.get(UserSettings, current_user.id)
    chars = (await db.execute(select(UserCharacter.character_id).where(UserCharacter.user_id == current_user.id))).scalars().all()
    upgs = (await db.execute(select(CharacterUpgrade).where(CharacterUpgrade.user_id == current_user.id))).scalars().all()
    daily_count = len(
        (await db.execute(select(DailyBonusLog).where(DailyBonusLog.user_id == current_user.id))).scalars().all()
    )
    unread_notifs = len(
        (
            await db.execute(
                select(Notification).where(Notification.user_id == current_user.id, Notification.is_read == False)
            )
        )
        .scalars()
        .all()
    )
    return {
        "id": current_user.id,
        "username": current_user.username,
        "email": current_user.email,
        "email_verified": current_user.email_verified,
        "role": current_user.role,
        "profile": {
            "display_name": profile.display_name,
            "player_code": profile.player_code,
            "avatar_id": profile.avatar_id,
            "level": profile.level,
            "xp": profile.xp,
            "coins": profile.coins,
            "gems": profile.gems,
            "high_score": profile.high_score,
            "best_distance": profile.best_distance,
            "total_distance": profile.total_distance,
            "total_runs": profile.total_runs,
            "selected_runner": profile.selected_runner,
            "selected_world": profile.selected_world,
            "ads_removed": profile.ads_removed,
        },
        "settings": {
            "music": settings.music,
            "sfx": settings.sfx,
            "voice": settings.voice,
            "quality": settings.quality,
            "language": settings.language,
            "notifications_enabled": settings.notifications_enabled,
            "privacy_public_profile": settings.privacy_public_profile,
            "privacy_show_online": settings.privacy_show_online,
            "control_scheme": settings.control_scheme,
        },
        "unlocked_runners": list(chars),
        "upgrades": {u.upgrade_id: u.level for u in upgs},
        "daily_claimed_day": min(7, daily_count),
        "unread_notifications": unread_notifs,
    }


@router.patch("/profile")
async def update_profile(
    body: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = await db.get(UserProfile, current_user.id)
    if body.display_name is not None:
        profile.display_name = body.display_name.strip()
    if body.avatar_id is not None:
        profile.avatar_id = body.avatar_id
    if body.selected_runner is not None:
        owned = (
            await db.execute(
                select(UserCharacter).where(
                    UserCharacter.user_id == current_user.id, UserCharacter.character_id == body.selected_runner
                )
            )
        ).scalar_one_or_none()
        if not owned:
            raise HTTPException(status_code=403, detail="Runner not unlocked")
        profile.selected_runner = body.selected_runner
    if body.selected_world is not None:
        profile.selected_world = body.selected_world
    await db.commit()
    return {"updated": True}


@router.patch("/settings")
async def update_settings(
    body: SettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = await db.get(UserSettings, current_user.id)
    for field, val in body.model_dump(exclude_none=True).items():
        setattr(settings, field, val)
    await db.commit()
    return {"updated": True}


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(body.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password incorrect")
    current_user.password_hash = hash_password(body.new_password)
    tokens = (await db.execute(select(RefreshToken).where(RefreshToken.user_id == current_user.id))).scalars().all()
    for t in tokens:
        t.revoked = True
    await write_audit(db, actor_user_id=current_user.id, action="CHANGE_PASSWORD", target_type="user", target_id=str(current_user.id))
    await db.commit()
    return {"changed": True}


@router.post("/delete-account")
async def delete_account(
    body: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(body.password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Password verification failed")
    await write_audit(db, actor_user_id=current_user.id, action="DELETE_ACCOUNT", target_type="user", target_id=str(current_user.id))
    await db.delete(current_user)
    await db.commit()
    return {"deleted": True}


@router.get("/history")
async def game_history(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = (
        await db.execute(
            select(GameHistory).where(GameHistory.user_id == current_user.id).order_by(desc(GameHistory.created_at)).limit(40)
        )
    ).scalars().all()
    return [
        {
            "id": h.id,
            "world_id": h.world_id,
            "runner_id": h.runner_id,
            "score": h.score,
            "distance": h.distance,
            "coins_earned": h.coins_earned,
            "gems_earned": h.gems_earned,
            "duration_sec": round(h.duration_sec, 1),
            "revives_used": h.revives_used,
            "created_at": h.created_at.isoformat(),
        }
        for h in rows
    ]


@router.get("/inventory")
async def get_inventory(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    items = (await db.execute(select(InventoryItem).where(InventoryItem.is_active == True))).scalars().all()
    owned = (
        await db.execute(select(UserInventory).where(UserInventory.user_id == current_user.id))
    ).scalars().all()
    owned_map = {o.item_id: o for o in owned}
    return {
        "catalog": [
            {
                "slug": it.slug,
                "name": it.name,
                "category": it.category,
                "description": it.description,
                "price_coins": it.price_coins,
                "price_gems": it.price_gems,
                "owned_qty": owned_map[it.id].quantity if it.id in owned_map else 0,
                "equipped": owned_map[it.id].equipped if it.id in owned_map else False,
            }
            for it in items
        ],
        "upgrade_catalog": UPGRADE_CATALOG,
    }


@router.post("/shop/buy-character")
async def buy_character(
    body: BuyRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not body.character_id:
        raise HTTPException(status_code=400, detail="character_id required")
    char = await db.get(CharacterCatalog, body.character_id)
    if not char or not char.is_active:
        raise HTTPException(status_code=404, detail="Character not found")
    existing = (
        await db.execute(
            select(UserCharacter).where(
                UserCharacter.user_id == current_user.id, UserCharacter.character_id == char.id
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Already owned")

    profile = await db.get(UserProfile, current_user.id)
    if profile.coins < char.price_coins or profile.gems < char.price_gems:
        raise HTTPException(status_code=400, detail="Insufficient funds")

    profile.coins -= char.price_coins
    profile.gems -= char.price_gems
    profile.selected_runner = char.id
    db.add(UserCharacter(user_id=current_user.id, character_id=char.id))
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="buy_character",
            coins_delta=-char.price_coins,
            gems_delta=-char.price_gems,
            reference=char.id,
        )
    )
    await db.commit()
    return {"unlocked": char.id, "coins": profile.coins, "gems": profile.gems}


@router.post("/shop/buy-item")
async def buy_item(
    body: BuyRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not body.item_slug:
        raise HTTPException(status_code=400, detail="item_slug required")
    item = (await db.execute(select(InventoryItem).where(InventoryItem.slug == body.item_slug))).scalar_one_or_none()
    if not item or not item.is_active:
        raise HTTPException(status_code=404, detail="Item unavailable")

    profile = await db.get(UserProfile, current_user.id)
    if profile.coins < item.price_coins or profile.gems < item.price_gems:
        raise HTTPException(status_code=400, detail="Insufficient funds")

    profile.coins -= item.price_coins
    profile.gems -= item.price_gems
    inv = (
        await db.execute(
            select(UserInventory).where(UserInventory.user_id == current_user.id, UserInventory.item_id == item.id)
        )
    ).scalar_one_or_none()
    if inv:
        inv.quantity += 1
    else:
        db.add(UserInventory(user_id=current_user.id, item_id=item.id, quantity=1, equipped=item.category == "skin"))

    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="buy_item",
            coins_delta=-item.price_coins,
            gems_delta=-item.price_gems,
            reference=item.slug,
        )
    )
    await db.commit()
    return {"purchased": item.slug, "coins": profile.coins, "gems": profile.gems}


@router.post("/upgrades/buy")
async def buy_upgrade(
    body: BuyRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    up_def = next((u for u in UPGRADE_CATALOG if u["id"] == body.upgrade_id), None)
    if not up_def:
        raise HTTPException(status_code=404, detail="Upgrade not found")

    row = (
        await db.execute(
            select(CharacterUpgrade).where(
                CharacterUpgrade.user_id == current_user.id, CharacterUpgrade.upgrade_id == up_def["id"]
            )
        )
    ).scalar_one_or_none()
    if not row:
        row = CharacterUpgrade(user_id=current_user.id, upgrade_id=up_def["id"], level=1)
        db.add(row)
        await db.flush()

    if row.level >= up_def["maxLevel"]:
        raise HTTPException(status_code=400, detail="Maximum upgrade level reached")

    cost = up_def["baseCost"] * row.level
    profile = await db.get(UserProfile, current_user.id)
    if profile.coins < cost:
        raise HTTPException(status_code=400, detail="Insufficient coins")

    profile.coins -= cost
    row.level += 1
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="upgrade",
            coins_delta=-cost,
            gems_delta=0,
            reference=f"{up_def['id']}:lv{row.level}",
        )
    )
    await db.commit()
    return {"upgrade_id": row.upgrade_id, "level": row.level, "coins": profile.coins}


@router.get("/missions")
async def get_missions(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = (
        await db.execute(
            select(UserMission, MissionDef)
            .join(MissionDef, MissionDef.id == UserMission.mission_id)
            .where(UserMission.user_id == current_user.id)
        )
    ).all()
    ach_all = (await db.execute(select(AchievementDef))).scalars().all()
    unlocked = set(
        (await db.execute(select(UserAchievement.achievement_id).where(UserAchievement.user_id == current_user.id))).scalars().all()
    )
    return {
        "missions": [
            {
                "id": md.id,
                "code": md.code,
                "category": md.category,
                "title": md.title,
                "progress": um.progress,
                "target": md.target,
                "reward_coins": md.reward_coins,
                "reward_gems": md.reward_gems,
                "claimed": um.claimed,
            }
            for um, md in rows
        ],
        "achievements": [
            {
                "code": a.code,
                "title": a.title,
                "description": a.description,
                "reward_gems": a.reward_gems,
                "unlocked": a.id in unlocked,
            }
            for a in ach_all
        ],
    }


@router.post("/missions/{mission_id}/claim")
async def claim_mission(
    mission_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    um = (
        await db.execute(
            select(UserMission).where(UserMission.user_id == current_user.id, UserMission.mission_id == mission_id)
        )
    ).scalar_one_or_none()
    md = await db.get(MissionDef, mission_id)
    if not um or not md:
        raise HTTPException(status_code=404, detail="Mission not found")
    if um.claimed:
        raise HTTPException(status_code=409, detail="Already claimed")
    if um.progress < md.target:
        raise HTTPException(status_code=400, detail="Mission target not completed yet")

    um.claimed = True
    profile = await db.get(UserProfile, current_user.id)
    profile.coins += md.reward_coins
    profile.gems += md.reward_gems
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="mission_reward",
            coins_delta=md.reward_coins,
            gems_delta=md.reward_gems,
            reference=md.code,
        )
    )
    await db.commit()
    return {"claimed": True, "coins": profile.coins, "gems": profile.gems}


@router.get("/rewards")
async def get_rewards_overview(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    logs = (
        await db.execute(
            select(DailyBonusLog).where(DailyBonusLog.user_id == current_user.id).order_by(DailyBonusLog.day_number)
        )
    ).scalars().all()
    txs = (
        await db.execute(
            select(Transaction).where(Transaction.user_id == current_user.id).order_by(desc(Transaction.created_at)).limit(20)
        )
    ).scalars().all()
    return {
        "daily_schedule": DAILY_TABLE,
        "claimed_days": [l.day_number for l in logs],
        "recent_transactions": [
            {
                "id": t.id,
                "tx_type": t.tx_type,
                "coins_delta": t.coins_delta,
                "gems_delta": t.gems_delta,
                "reference": t.reference,
                "created_at": t.created_at.isoformat(),
            }
            for t in txs
        ],
    }


@router.post("/daily-bonus/claim")
async def claim_daily_bonus(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    logs = (
        await db.execute(select(DailyBonusLog).where(DailyBonusLog.user_id == current_user.id))
    ).scalars().all()
    if len(logs) >= 7:
        raise HTTPException(status_code=409, detail="All 7 daily rewards already claimed")

    today = datetime.now(timezone.utc).date()
    if logs:
        last_dt = max(l.claimed_at for l in logs)
        if last_dt.date() == today:
            raise HTTPException(status_code=429, detail="Today's daily bonus already claimed — come back tomorrow")

    next_day = len(logs) + 1
    rw = DAILY_TABLE[next_day - 1]
    profile = await db.get(UserProfile, current_user.id)
    profile.coins += rw["coins"]
    profile.gems += rw["gems"]
    db.add(DailyBonusLog(user_id=current_user.id, day_number=next_day, reward_coins=rw["coins"], reward_gems=rw["gems"]))
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="daily_bonus",
            coins_delta=rw["coins"],
            gems_delta=rw["gems"],
            reference=f"day:{next_day}",
        )
    )
    await db.commit()
    return {"day": next_day, "label": rw["label"], "coins": profile.coins, "gems": profile.gems}


@router.get("/notifications")
async def list_notifications(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = (
        await db.execute(
            select(Notification).where(Notification.user_id == current_user.id).order_by(desc(Notification.created_at)).limit(30)
        )
    ).scalars().all()
    return [
        {
            "id": n.id,
            "title": n.title,
            "body": n.body,
            "kind": n.kind,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


@router.post("/notifications/{notif_id}/read")
async def mark_notification_read(
    notif_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    n = await db.get(Notification, notif_id)
    if not n or n.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    await db.commit()
    return {"read": True}
