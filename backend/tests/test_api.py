import os
import sys
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import update

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test_chaosverse.db"
os.environ["APP_ENV"] = "development"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-at-least-32-chars-long-12345"

from app.main import app  # noqa: E402
from app.database import AsyncSessionLocal, Base, engine  # noqa: E402
from app.models import User  # noqa: E402
from app.seed import seed_database  # noqa: E402


@pytest_asyncio.fixture(scope="module", autouse=True)
async def setup_test_db():
    if os.path.exists("test_chaosverse.db"):
        os.remove("test_chaosverse.db")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_database(db)
    yield
    await engine.dispose()
    if os.path.exists("test_chaosverse.db"):
        os.remove("test_chaosverse.db")


@pytest.mark.asyncio
async def test_full_game_backend_flow():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        # 1. Health + Catalogs
        r = await ac.get("/api/health")
        assert r.status_code == 200
        assert (await ac.get("/api/game/worlds")).status_code == 200
        assert (await ac.get("/api/game/characters")).status_code == 200

        # 2. Register Player
        reg = await ac.post(
            "/api/auth/register",
            json={"username": "cyber_ace", "email": "ace@example.com", "password": "StrongPass123!", "display_name": "Cyber Ace"},
        )
        assert reg.status_code == 201
        tokens = reg.json()
        headers = {"Authorization": f"Bearer {tokens['access_token']}"}
        assert "dev_verification_token" in tokens

        # Verify email
        ve = await ac.post("/api/auth/verify-email", json={"token": tokens["dev_verification_token"]})
        assert ve.status_code == 200 and ve.json()["email_verified"] is True

        # 3. Profile & Settings Persistence
        me = await ac.get("/api/player/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["profile"]["display_name"] == "Cyber Ace"
        up = await ac.patch("/api/player/settings", json={"quality": "Medium", "voice": False}, headers=headers)
        assert up.status_code == 200

        # 4. Game Session Start -> Anti-Cheat Rejection -> Valid Finish -> Revive
        s_bad = await ac.post("/api/game/sessions/start", json={"world_id": "aicity", "runner_id": "king"}, headers=headers)
        sid_bad = s_bad.json()["session_id"]
        bad_fin = await ac.post(
            f"/api/game/sessions/{sid_bad}/finish",
            json={"distance": 99999, "score": 999999, "coins_collected": 50, "diamonds_collected": 0, "duration_sec": 2.0, "powerups_picked": 0, "drones_destroyed": 0},
            headers=headers,
        )
        assert bad_fin.status_code == 422

        s_ok = await ac.post("/api/game/sessions/start", json={"world_id": "aicity", "runner_id": "king"}, headers=headers)
        sid = s_ok.json()["session_id"]
        rev = await ac.post(f"/api/game/sessions/{sid}/revive", headers=headers)
        assert rev.status_code == 200 and rev.json()["revives_used"] == 1

        fin = await ac.post(
            f"/api/game/sessions/{sid}/finish",
            json={"distance": 450, "score": 4850, "coins_collected": 95, "diamonds_collected": 3, "duration_sec": 30.0, "powerups_picked": 2, "drones_destroyed": 3},
            headers=headers,
        )
        assert fin.status_code == 200 and fin.json()["saved"] is True
        assert fin.json()["high_score"] == 4850

        # 5. Public Leaderboard privacy check (NO email or private fields leaked!)
        lb = await ac.get("/api/game/leaderboard")
        assert lb.status_code == 200
        rows = lb.json()
        assert len(rows) >= 1 and "email" not in rows[0]

        # 6. Shop, Upgrade, Daily Bonus
        up_buy = await ac.post("/api/player/upgrades/buy", json={"upgrade_id": "magnet"}, headers=headers)
        assert up_buy.status_code == 200 and up_buy.json()["level"] == 2
        dbonus = await ac.post("/api/player/daily-bonus/claim", headers=headers)
        assert dbonus.status_code == 200 and dbonus.json()["day"] == 1

        # 7. Real Monetization Guard (never fake reward without SSV/Play credentials)
        ad_res = await ac.post(
            "/api/monetization/admob/verify-ssv",
            json={"transaction_id": "tx_test_1234", "ad_unit_id": "ca-app-test-123", "signature": "deadbeef1234"},
            headers=headers,
        )
        assert ad_res.status_code == 503

        # 8. Admin RBAC enforcement (403 for player, 200 after promoting admin user in DB)
        assert (await ac.get("/api/admin/analytics", headers=headers)).status_code == 403

        # Register admin & elevate role in DB (simulating owner account)
        await ac.post("/api/auth/register", json={"username": "studio_owner", "email": "owner@example.com", "password": "OwnerPass123!"})
        async with AsyncSessionLocal() as db:
            await db.execute(update(User).where(User.username == "studio_owner").values(role="admin"))
            await db.commit()
        admin_login = await ac.post("/api/auth/login", json={"identifier": "studio_owner", "password": "OwnerPass123!"})
        admin_hdrs = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

        ana = await ac.get("/api/admin/analytics", headers=admin_hdrs)
        assert ana.status_code == 200 and ana.json()["total_users"] >= 2

        ban = await ac.post("/api/admin/users/1/ban", json={"reason": "Test suspension"}, headers=admin_hdrs)
        assert ban.status_code == 200
        banned_login = await ac.post("/api/auth/login", json={"identifier": "cyber_ace", "password": "StrongPass123!"})
        assert banned_login.status_code == 403
