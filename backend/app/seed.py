from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models import (
    AchievementDef,
    CharacterCatalog,
    CharacterUpgrade,
    InventoryItem,
    LevelConfig,
    MissionDef,
    Notification,
    User,
    UserCharacter,
    UserMission,
    UserProfile,
    UserSettings,
)
from app.security import hash_password


CHARACTERS_SEED = [
    {"id": "king", "name": "Shadow King", "title": "Cyber Sovereign", "perk": "+10% Score Boost", "price_coins": 0, "price_gems": 0, "is_premium": False, "color": "#2563eb", "cloak": "#dc2626", "trim": "#fbbf24"},
    {"id": "panda", "name": "Bamboo Dash", "title": "Zen Cyber-Monk", "perk": "+1.5s Magnet", "price_coins": 1500, "price_gems": 0, "is_premium": False, "color": "#f8fafc", "cloak": "#22c55e", "trim": "#fde047"},
    {"id": "knight", "name": "Aegis Vanguard", "title": "Titan Defender", "perk": "+1.5s Shield", "price_coins": 1500, "price_gems": 0, "is_premium": False, "color": "#64748b", "cloak": "#2563eb", "trim": "#f59e0b"},
    {"id": "astronaut", "name": "Nova Pilot", "title": "Orbital Striker", "perk": "+2s Sky Jet", "price_coins": 2000, "price_gems": 0, "is_premium": False, "color": "#e2e8f0", "cloak": "#f97316", "trim": "#38bdf8"},
    {"id": "cat", "name": "Neon Lynx", "title": "Pulse Raider", "perk": "+15% Coins", "price_coins": 2500, "price_gems": 0, "is_premium": False, "color": "#c084fc", "cloak": "#7c3aed", "trim": "#f472b6"},
    {"id": "bunny", "name": "Quantum Hopper", "title": "Aero Acrobat", "perk": "High Jump Impulse", "price_coins": 2500, "price_gems": 0, "is_premium": False, "color": "#fde68a", "cloak": "#ec4899", "trim": "#fda4af"},
    {"id": "dragon", "name": "Blaze Drake", "title": "Apex Overlord", "perk": "+2x Combo Surge", "price_coins": 4000, "price_gems": 120, "is_premium": True, "color": "#ef4444", "cloak": "#991b1b", "trim": "#facc15"},
]

LEVELS_SEED = [
    {"id": "aicity", "name": "AI Cyber City", "biome": "aicity", "difficulty": "Normal", "speed_multiplier": 1.08, "unlock_distance": 0, "sky_hex": "#070b22", "fog_hex": "#2e1065", "ground_hex": "#0f172a", "track_hex": "#16143d", "rail_hex": "#22d3ee", "accent_hex": "#ec4899"},
    {"id": "city", "name": "Metro Skyway", "biome": "city", "difficulty": "Normal", "speed_multiplier": 1.0, "unlock_distance": 0, "sky_hex": "#0369a1", "fog_hex": "#93c5fd", "ground_hex": "#1e293b", "track_hex": "#334155", "rail_hex": "#facc15", "accent_hex": "#fbbf24"},
    {"id": "mountains", "name": "Alpine Peaks", "biome": "mountains", "difficulty": "Hard", "speed_multiplier": 1.15, "unlock_distance": 0, "sky_hex": "#1d4ed8", "fog_hex": "#bae6fd", "ground_hex": "#334155", "track_hex": "#cbd5e1", "rail_hex": "#f8fafc", "accent_hex": "#38bdf8"},
    {"id": "forest", "name": "Emerald Canals", "biome": "forest", "difficulty": "Easy", "speed_multiplier": 0.96, "unlock_distance": 0, "sky_hex": "#0f4c81", "fog_hex": "#34d399", "ground_hex": "#1b4332", "track_hex": "#b08968", "rail_hex": "#fbbf24", "accent_hex": "#22c55e"},
]

ITEMS_SEED = [
    {"slug": "skin_cyber_gold", "name": "Cyber Gold Exo-Armor", "category": "skin", "description": "Reflective obsidian-gold plating for active runner.", "price_coins": 1200, "price_gems": 0},
    {"slug": "booster_revive_core", "name": "Pulse Revive Core", "category": "booster", "description": "Restores 1 heart mid-run via inventory stock.", "price_coins": 800, "price_gems": 15},
    {"slug": "booster_hyper_jet", "name": "Hyper Jet Fuel", "category": "booster", "description": "Extends Sky Jet aerial surge duration.", "price_coins": 1000, "price_gems": 20},
    {"slug": "trail_plasma_wing", "name": "Plasma Trail Emitter", "category": "skin", "description": "Luminous neon particle wake behind runner boots.", "price_coins": 1800, "price_gems": 40},
]

MISSIONS_SEED = [
    {"code": "daily_dist_600", "category": "Daily Sprint", "title": "Run 600m Total", "metric": "distance", "target": 600, "reward_coins": 500, "reward_gems": 5},
    {"code": "weekly_coins_300", "category": "Treasury", "title": "Collect 300 Coins", "metric": "coins", "target": 300, "reward_coins": 1000, "reward_gems": 10},
    {"code": "drone_hunter_8", "category": "Cyber Combat", "title": "Destroy 8 Patrol Drones", "metric": "drones", "target": 8, "reward_coins": 1400, "reward_gems": 20},
    {"code": "power_surge_6", "category": "Tech Surge", "title": "Grab 6 Power-Ups", "metric": "powerups", "target": 6, "reward_coins": 900, "reward_gems": 15},
]

ACHIEVEMENTS_SEED = [
    {"code": "first_run", "title": "City Runner", "description": "Complete your first run in CHAOS VERSE.", "metric": "runs", "threshold": 1, "reward_gems": 10},
    {"code": "km_runner", "title": "Skyway Sprinter", "description": "Accumulate 1,000m total distance.", "metric": "total_distance", "threshold": 1000, "reward_gems": 25},
    {"code": "high_roller", "title": "Score Commander", "description": "Reach a best run score of 10,000 PTS.", "metric": "high_score", "threshold": 10000, "reward_gems": 35},
]


async def seed_database(db: AsyncSession) -> None:
    for row in CHARACTERS_SEED:
        if not await db.get(CharacterCatalog, row["id"]):
            db.add(CharacterCatalog(**row))

    for row in LEVELS_SEED:
        if not await db.get(LevelConfig, row["id"]):
            db.add(LevelConfig(**row))

    for row in ITEMS_SEED:
        existing = await db.execute(select(InventoryItem).where(InventoryItem.slug == row["slug"]))
        if not existing.scalar_one_or_none():
            db.add(InventoryItem(**row))

    for row in MISSIONS_SEED:
        existing = await db.execute(select(MissionDef).where(MissionDef.code == row["code"]))
        if not existing.scalar_one_or_none():
            db.add(MissionDef(**row))

    for row in ACHIEVEMENTS_SEED:
        existing = await db.execute(select(AchievementDef).where(AchievementDef.code == row["code"]))
        if not existing.scalar_one_or_none():
            db.add(AchievementDef(**row))

    await db.flush()

    settings = get_settings()
    if settings.ADMIN_BOOTSTRAP_EMAIL and settings.ADMIN_BOOTSTRAP_PASSWORD:
        admin_res = await db.execute(select(User).where(User.role == "admin"))
        if not admin_res.scalar_one_or_none():
            admin_user = User(
                username=settings.ADMIN_BOOTSTRAP_USERNAME or "owner_admin",
                email=settings.ADMIN_BOOTSTRAP_EMAIL.lower(),
                password_hash=hash_password(settings.ADMIN_BOOTSTRAP_PASSWORD),
                role="admin",
                email_verified=True,
            )
            db.add(admin_user)
            await db.flush()
            await init_player_records(db, admin_user, "OwnerAdmin")

    await db.commit()


async def init_player_records(db: AsyncSession, user: User, display_name: str) -> None:
    code = f"CV-{100000 + user.id}"
    db.add(UserProfile(user_id=user.id, display_name=display_name, player_code=code))
    db.add(UserSettings(user_id=user.id))
    db.add(UserCharacter(user_id=user.id, character_id="king"))
    for up_id in ("magnet", "shield", "multiplier", "jet"):
        db.add(CharacterUpgrade(user_id=user.id, upgrade_id=up_id, level=1))
    missions = (await db.execute(select(MissionDef).where(MissionDef.is_active == True))).scalars().all()
    for m in missions:
        db.add(UserMission(user_id=user.id, mission_id=m.id, progress=0, claimed=False))
    db.add(
        Notification(
            user_id=user.id,
            title="Welcome to CHAOS VERSE",
            body="Select a Cyber World, clear Missions, and climb the live Global Ranking.",
            kind="welcome",
        )
    )
