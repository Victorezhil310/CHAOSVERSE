export interface HeroCharacter {
  id: string;
  name: string;
  title: string;
  perk: string;
  price: number;
  price_gems: number;
  is_premium: boolean;
  color: string;
  cloak: string;
  trim: string;
}

export interface PlayerProfileData {
  display_name: string;
  player_code: string;
  avatar_id: string;
  level: number;
  xp: number;
  coins: number;
  gems: number;
  high_score: number;
  best_distance: number;
  total_distance: number;
  total_runs: number;
  selected_runner: string;
  selected_world: string;
  ads_removed: boolean;
}

export interface PlayerSettingsData {
  music: boolean;
  sfx: boolean;
  voice: boolean;
  quality: 'Low' | 'Medium' | 'High';
  language: string;
  notifications_enabled: boolean;
  privacy_public_profile: boolean;
  privacy_show_online: boolean;
  control_scheme: string;
}

export interface MeResponse {
  id: number;
  username: string;
  email: string;
  email_verified: boolean;
  role: 'player' | 'admin';
  profile: PlayerProfileData;
  settings: PlayerSettingsData;
  unlocked_runners: string[];
  upgrades: Record<string, number>;
  daily_claimed_day: number;
  unread_notifications: number;
}

export interface LeaderboardRow {
  rank: number;
  display_name: string;
  avatar_id: string;
  level: number;
  high_score: number;
  best_distance: number;
}

export interface MissionRow {
  id: number;
  code: string;
  category: string;
  title: string;
  progress: number;
  target: number;
  reward_coins: number;
  reward_gems: number;
  claimed: boolean;
}

export interface AchievementRow {
  code: string;
  title: string;
  description: string;
  reward_gems: number;
  unlocked: boolean;
}

export interface NotificationRow {
  id: number;
  title: string;
  body: string;
  kind: string;
  is_read: boolean;
  created_at: string;
}

export interface HistoryRow {
  id: number;
  world_id: string;
  runner_id: string;
  score: number;
  distance: number;
  coins_earned: number;
  gems_earned: number;
  duration_sec: number;
  revives_used: number;
  created_at: string;
}

export interface InventoryItemRow {
  slug: string;
  name: string;
  category: string;
  description: string;
  price_coins: number;
  price_gems: number;
  owned_qty: number;
  equipped: boolean;
}

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  baseCost: number;
  maxLevel: number;
}

export type AppRoute =
  | 'menu'
  | 'run'
  | 'worlds'
  | 'heroes'
  | 'shop'
  | 'inventory'
  | 'missions'
  | 'rewards'
  | 'rankings'
  | 'history'
  | 'profile'
  | 'settings'
  | 'notifications'
  | 'admin';
