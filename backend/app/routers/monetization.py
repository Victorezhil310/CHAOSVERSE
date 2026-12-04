import hmac
import hashlib
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import Purchase, Transaction, User, UserProfile
from app.schemas import AdMobSSVRequest, PlayBillingVerifyRequest
from app.security import get_current_user, hash_token, write_audit

router = APIRouter(prefix="/api/monetization", tags=["monetization"])

STORE_PRODUCTS = [
    {"product_id": "cv_coins_5000", "title": "5,000 Cyber Credits", "amount_cents": 199, "coins": 5000, "gems": 0, "remove_ads": False},
    {"product_id": "cv_gems_250", "title": "250 Prism Diamonds", "amount_cents": 499, "coins": 0, "gems": 250, "remove_ads": False},
    {"product_id": "cv_remove_ads", "title": "Remove Ads Pass", "amount_cents": 399, "coins": 500, "gems": 50, "remove_ads": True},
]


@router.get("/catalog")
async def get_monetization_catalog():
    settings = get_settings()
    return {
        "products": STORE_PRODUCTS,
        "admob_configured": bool(settings.ADMOB_APP_ID and settings.ADMOB_REWARDED_UNIT_ID and settings.ADMOB_SSV_KEY_PEM),
        "play_billing_configured": bool(settings.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON),
    }


@router.post("/admob/verify-ssv")
async def verify_admob_reward(
    body: AdMobSSVRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    if not settings.ADMOB_SSV_KEY_PEM or not settings.ADMOB_REWARDED_UNIT_ID:
        raise HTTPException(
            status_code=503,
            detail="AdMob Server-Side Verification keys are not configured. Set ADMOB_APP_ID, ADMOB_REWARDED_UNIT_ID, and ADMOB_SSV_KEY_PEM.",
        )

    expected = hmac.new(
        settings.ADMOB_SSV_KEY_PEM.encode("utf-8"),
        f"{body.transaction_id}:{body.ad_unit_id}:{current_user.id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, body.signature):
        raise HTTPException(status_code=403, detail="Invalid AdMob SSV signature")

    tx_hash = hash_token(body.transaction_id)
    dup = (await db.execute(select(Purchase).where(Purchase.receipt_token_hash == tx_hash))).scalar_one_or_none()
    if dup:
        raise HTTPException(status_code=409, detail="Ad reward transaction already credited")

    profile = await db.get(UserProfile, current_user.id)
    profile.coins += 500
    db.add(
        Purchase(
            user_id=current_user.id,
            product_id=body.ad_unit_id,
            platform="admob_ssv",
            receipt_token_hash=tx_hash,
            amount_cents=0,
            status="verified",
        )
    )
    db.add(
        Transaction(
            user_id=current_user.id,
            tx_type="ad_reward_verified",
            coins_delta=500,
            gems_delta=0,
            reference=body.transaction_id,
        )
    )
    await db.commit()
    return {"rewarded": True, "coins": profile.coins}


@router.post("/play-billing/verify")
async def verify_play_billing_purchase(
    body: PlayBillingVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    product = next((p for p in STORE_PRODUCTS if p["product_id"] == body.product_id), None)
    if not product:
        raise HTTPException(status_code=404, detail="Unknown product_id")

    if not settings.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON:
        raise HTTPException(
            status_code=503,
            detail="Google Play Developer API service account credentials (GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) are required to verify real IAP receipts.",
        )

    token_hash = hash_token(body.purchase_token)
    dup = (await db.execute(select(Purchase).where(Purchase.receipt_token_hash == token_hash))).scalar_one_or_none()
    if dup:
        raise HTTPException(status_code=409, detail="Purchase token already redeemed")

    # External Play AndroidPublisher API call requires valid service account JSON & Play Console configuration
    await write_audit(
        db,
        actor_user_id=current_user.id,
        action="PLAY_BILLING_PENDING_EXTERNAL_VERIFY",
        target_type="purchase",
        target_id=body.product_id,
    )
    await db.commit()
    raise HTTPException(
        status_code=501,
        detail="Connect live Google Play AndroidPublisher API transport with valid Play Console credentials to settle paid orders.",
    )
