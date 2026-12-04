from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=24, pattern=r"^[a-zA-Z0-9_]+$")
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=24)


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=16)


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=16)


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirmRequest(BaseModel):
    token: str = Field(min_length=16)
    new_password: str = Field(min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ProfileUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=24)
    avatar_id: Optional[str] = Field(default=None, max_length=32)
    selected_runner: Optional[str] = Field(default=None, max_length=32)
    selected_world: Optional[str] = Field(default=None, max_length=32)


class SettingsUpdateRequest(BaseModel):
    music: Optional[bool] = None
    sfx: Optional[bool] = None
    voice: Optional[bool] = None
    quality: Optional[str] = Field(default=None, pattern=r"^(Low|Medium|High)$")
    language: Optional[str] = Field(default=None, max_length=24)
    notifications_enabled: Optional[bool] = None
    privacy_public_profile: Optional[bool] = None
    privacy_show_online: Optional[bool] = None
    control_scheme: Optional[str] = Field(default=None, max_length=24)


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class StartSessionRequest(BaseModel):
    world_id: str = Field(min_length=2, max_length=32)
    runner_id: str = Field(min_length=2, max_length=32)


class FinishSessionRequest(BaseModel):
    distance: int = Field(ge=0, le=200000)
    score: int = Field(ge=0, le=5000000)
    coins_collected: int = Field(ge=0, le=50000)
    diamonds_collected: int = Field(ge=0, le=500)
    duration_sec: float = Field(gt=0.2, le=7200)
    powerups_picked: int = Field(ge=0, le=500)
    drones_destroyed: int = Field(ge=0, le=500)


class BuyRequest(BaseModel):
    item_slug: Optional[str] = None
    character_id: Optional[str] = None
    upgrade_id: Optional[str] = None


class PlayBillingVerifyRequest(BaseModel):
    product_id: str = Field(min_length=3, max_length=64)
    purchase_token: str = Field(min_length=8, max_length=512)


class AdMobSSVRequest(BaseModel):
    transaction_id: str = Field(min_length=6, max_length=128)
    ad_unit_id: str = Field(min_length=6, max_length=128)
    signature: str = Field(min_length=8, max_length=512)


class BanRequest(BaseModel):
    reason: str = Field(default="Suspended by owner administrator", max_length=200)


class AdminLevelUpdateRequest(BaseModel):
    difficulty: Optional[str] = Field(default=None, pattern=r"^(Easy|Normal|Hard|Extreme)$")
    speed_multiplier: Optional[float] = Field(default=None, ge=0.5, le=3.0)
    unlock_distance: Optional[int] = Field(default=None, ge=0, le=100000)
    is_active: Optional[bool] = None


class AdminMissionCreateRequest(BaseModel):
    code: str = Field(min_length=3, max_length=48)
    category: str = Field(min_length=2, max_length=32)
    title: str = Field(min_length=4, max_length=96)
    metric: str = Field(pattern=r"^(distance|coins|powerups|drones|runs)$")
    target: int = Field(ge=1, le=1000000)
    reward_coins: int = Field(ge=0, le=100000)
    reward_gems: int = Field(ge=0, le=5000)


class PublicLeaderboardRow(BaseModel):
    rank: int
    display_name: str
    avatar_id: str
    level: int
    high_score: int
    best_distance: int


class TimestampSchema(BaseModel):
    created_at: datetime
