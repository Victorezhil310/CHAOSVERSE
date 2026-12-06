import type { HeroCharacter, HistoryRow, MeResponse, MissionRow, UpgradeDef } from '../types';

const LOCAL_ME_KEY = 'cv_local_me_v1';
const LOCAL_HISTORY_KEY = 'cv_local_history_v1';

export const FALLBACK_CHARACTERS: HeroCharacter[] = [
  { id: 'king', name: 'Shadow King', title: 'Cyber Sovereign', perk: '+10% Score Boost', price: 0, price_gems: 0, is_premium: false, color: '#2563eb', cloak: '#dc2626', trim: '#fbbf24' },
  { id: 'panda', name: 'Bamboo Dash', title: 'Zen Cyber-Monk', perk: '+1.5s Magnet', price: 1500, price_gems: 0, is_premium: false, color: '#f8fafc', cloak: '#22c55e', trim: '#fde047' },
  { id: 'knight', name: 'Aegis Vanguard', title: 'Titan Defender', perk: '+1.5s Shield', price: 1500, price_gems: 0, is_premium: false, color: '#64748b', cloak: '#2563eb', trim: '#f59e0b' },
  { id: 'astronaut', name: 'Nova Pilot', title: 'Orbital Striker', perk: '+2s Sky Jet', price: 2000, price_gems: 0, is_premium: false, color: '#e2e8f0', cloak: '#f97316', trim: '#38bdf8' },
  { id: 'cat', name: 'Neon Lynx', title: 'Pulse Raider', perk: '+15% Coins', price: 2500, price_gems: 0, is_premium: false, color: '#c084fc', cloak: '#7c3aed', trim: '#f472b6' },
  { id: 'bunny', name: 'Quantum Hopper', title: 'Aero Acrobat', perk: 'High Jump Impulse', price: 2500, price_gems: 0, is_premium: false, color: '#fde68a', cloak: '#ec4899', trim: '#fda4af' },
  { id: 'dragon', name: 'Blaze Drake', title: 'Apex Overlord', perk: '+2x Combo Surge', price: 4000, price_gems: 120, is_premium: true, color: '#ef4444', cloak: '#991b1b', trim: '#facc15' }
];

export const FALLBACK_UPGRADES: UpgradeDef[] = [
  { id: 'magnet', name: 'Coin Magnet', desc: 'Pulls nearby cyber-credits automatically', baseCost: 400, maxLevel: 6 },
  { id: 'shield', name: 'Quantum Shield', desc: 'Absorbs one collision impact mid-run', baseCost: 450, maxLevel: 6 },
  { id: 'multiplier', name: '2x Credit Surge', desc: 'Doubles collected coins while active', baseCost: 550, maxLevel: 6 },
  { id: 'jet', name: 'Sky Jet Thruster', desc: 'Soars above obstacles through coin arcs', baseCost: 650, maxLevel: 6 }
];

export function defaultLocalMe(): MeResponse {
  return {
    id: 0,
    username: 'local_pilot',
    email: 'offline@local.device',
    email_verified: false,
    role: 'player',
    profile: {
      display_name: 'Cyber Pilot',
      player_code: 'LOCAL-01',
      avatar_id: 'king',
      level: 1,
      xp: 0,
      coins: 500,
      gems: 20,
      high_score: 0,
      best_distance: 0,
      total_distance: 0,
      total_runs: 0,
      selected_runner: 'king',
      selected_world: 'aicity',
      ads_removed: false
    },
    settings: {
      music: true,
      sfx: true,
      voice: true,
      quality: 'High',
      language: 'English',
      notifications_enabled: true,
      privacy_public_profile: true,
      privacy_show_online: true,
      control_scheme: 'swipe_and_buttons'
    },
    unlocked_runners: ['king'],
    upgrades: { magnet: 1, shield: 1, multiplier: 1, jet: 1 },
    daily_claimed_day: 0,
    unread_notifications: 0
  };
}

export function loadLocalMe(): MeResponse {
  try {
    const raw = localStorage.getItem(LOCAL_ME_KEY);
    if (!raw) return defaultLocalMe();
    const parsed = JSON.parse(raw) as MeResponse;
    return {
      ...defaultLocalMe(),
      ...parsed,
      profile: { ...defaultLocalMe().profile, ...(parsed.profile || {}) },
      settings: { ...defaultLocalMe().settings, ...(parsed.settings || {}) },
      upgrades: { ...defaultLocalMe().upgrades, ...(parsed.upgrades || {}) },
      unlocked_runners: Array.isArray(parsed.unlocked_runners) && parsed.unlocked_runners.length > 0 ? parsed.unlocked_runners : ['king']
    };
  } catch {
    return defaultLocalMe();
  }
}

export function saveLocalMe(next: MeResponse): MeResponse {
  try {
    localStorage.setItem(LOCAL_ME_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function loadLocalHistory(): HistoryRow[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function recordLocalRun(
  cur: MeResponse,
  run: { worldId: string; runnerId: string; score: number; distance: number; coins: number; diamonds: number; durationSec: number }
): { me: MeResponse; xpGained: number; isNewRecord: boolean } {
  const xpGained = Math.max(25, Math.round(run.distance / 5));
  const totalXp = cur.profile.xp + xpGained;
  const level = Math.max(1, 1 + Math.floor(totalXp / 400));
  const isNewRecord = run.score > cur.profile.high_score;

  const updated: MeResponse = {
    ...cur,
    profile: {
      ...cur.profile,
      xp: totalXp,
      level,
      coins: cur.profile.coins + run.coins,
      gems: cur.profile.gems + run.diamonds,
      high_score: Math.max(cur.profile.high_score, run.score),
      best_distance: Math.max(cur.profile.best_distance, run.distance),
      total_distance: cur.profile.total_distance + run.distance,
      total_runs: cur.profile.total_runs + 1
    }
  };
  saveLocalMe(updated);

  const hist = loadLocalHistory();
  const row: HistoryRow = {
    id: Date.now(),
    world_id: run.worldId,
    runner_id: run.runnerId,
    score: run.score,
    distance: run.distance,
    coins_earned: run.coins,
    gems_earned: run.diamonds,
    duration_sec: Math.round(run.durationSec),
    revives_used: 0,
    created_at: new Date().toISOString()
  };
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify([row, ...hist].slice(0, 30)));
  } catch {
    // ignore
  }

  return { me: updated, xpGained, isNewRecord };
}

export function buildLocalMissions(me: MeResponse): MissionRow[] {
  return [
    {
      id: 1,
      code: 'local_dist',
      category: 'Distance',
      title: 'Run 600m Total',
      progress: Math.min(600, me.profile.total_distance),
      target: 600,
      reward_coins: 500,
      reward_gems: 5,
      claimed: false
    },
    {
      id: 2,
      code: 'local_runs',
      category: 'Endurance',
      title: 'Complete 5 Cyber Runs',
      progress: Math.min(5, me.profile.total_runs),
      target: 5,
      reward_coins: 800,
      reward_gems: 10,
      claimed: false
    },
    {
      id: 3,
      code: 'local_score',
      category: 'High Score',
      title: 'Reach 5,000 PTS in a Run',
      progress: Math.min(5000, me.profile.high_score),
      target: 5000,
      reward_coins: 1200,
      reward_gems: 15,
      claimed: false
    }
  ];
}
