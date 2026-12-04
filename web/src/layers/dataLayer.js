const USER_STORAGE_KEY = 'chaosverse_king_runner_user_v1';

export const RUNNERS = [
  { id: 'king', name: 'Shadow King', title: 'Royal Sprinter', price: 0, color: '#3b82f6', cloak: '#dc2626', trim: '#fbbf24', perk: '+10% Score' },
  { id: 'panda', name: 'Bamboo Dash', title: 'Zen Runner', price: 1500, color: '#f8fafc', cloak: '#22c55e', trim: '#fde047', perk: '+1s Magnet' },
  { id: 'knight', name: 'Aegis Knight', title: 'Iron Charger', price: 1500, color: '#64748b', cloak: '#2563eb', trim: '#f59e0b', perk: '+1s Shield' },
  { id: 'astronaut', name: 'Nova Pilot', title: 'Sky Glider', price: 1500, color: '#e2e8f0', cloak: '#f97316', trim: '#38bdf8', perk: '+2s Sky Jet' },
  { id: 'cat', name: 'Mystic Kitty', title: 'Coin Seeker', price: 2000, color: '#c084fc', cloak: '#7c3aed', trim: '#f472b6', perk: '+15% Coins' },
  { id: 'bunny', name: 'Sky Hopper', title: 'Spring Jumper', price: 2000, color: '#fde68a', cloak: '#ec4899', trim: '#fda4af', perk: 'High Jump' },
  { id: 'dragon', name: 'Blaze Drake', title: 'Turbo Champion', price: 2500, color: '#ef4444', cloak: '#991b1b', trim: '#facc15', perk: '+2x Combo' }
];

export const TRACK_WORLDS = [
  { id: 'royal', name: 'Royal Bridge', sky: '#1d4ed8', fog: '#60a5fa', ground: '#4ade80', track: '#94a3b8', rail: '#fbbf24', accent: '#38bdf8', unlockDist: 0 },
  { id: 'jungle', name: 'Emerald Jungle', sky: '#0f766e', fog: '#34d399', ground: '#15803d', track: '#d6b88d', rail: '#86efac', accent: '#4ade80', unlockDist: 0 },
  { id: 'canyon', name: 'Sunset Canyon', sky: '#7c2d12', fog: '#fb923c', ground: '#b45309', track: '#fcd34d', rail: '#ef4444', accent: '#f97316', unlockDist: 300 },
  { id: 'cyber', name: 'Cyber Skyway', sky: '#0f172a', fog: '#38bdf8', ground: '#1e1b4b', track: '#334155', rail: '#22d3ee', accent: '#a855f7', unlockDist: 600 }
];

export const UPGRADE_DEFS = [
  { id: 'magnet', name: 'Coin Magnet', desc: 'Pulls nearby coins across all 3 lanes', baseCost: 400, maxLevel: 5 },
  { id: 'shield', name: 'Royal Shield', desc: 'Absorbs one obstacle impact', baseCost: 500, maxLevel: 5 },
  { id: 'multiplier', name: '2x Gold Boost', desc: 'Doubles every coin collected', baseCost: 600, maxLevel: 5 },
  { id: 'jet', name: 'Sky Jet', desc: 'Fly above obstacles for aerial coins', baseCost: 700, maxLevel: 5 }
];

export const DAILY_REWARDS = [
  { day: 1, label: '500 Coins', coins: 500, gems: 0 },
  { day: 2, label: '25 Gems', coins: 0, gems: 25 },
  { day: 3, label: '1,000 Coins', coins: 1000, gems: 0 },
  { day: 4, label: '50 Gems', coins: 0, gems: 50 },
  { day: 5, label: '1,500 Coins', coins: 1500, gems: 0 },
  { day: 6, label: '100 Gems', coins: 0, gems: 100 },
  { day: 7, label: '3,000 Coins', coins: 3000, gems: 120 }
];

const DEFAULT_MISSIONS = [
  { id: 'run_dist', category: 'Daily Run', title: 'Run 600m Total', progress: 150, target: 600, rewardCoins: 500, claimed: false },
  { id: 'collect_coins', category: 'Weekly Gold', title: 'Collect 250 Coins', progress: 110, target: 250, rewardCoins: 1000, claimed: false },
  { id: 'powerups', category: 'Power Runner', title: 'Grab 5 Power-Ups', progress: 2, target: 5, rewardCoins: 1500, claimed: false }
];

export const INITIAL_RANKING = [
  { name: 'ShadowPro', score: 125000, avatar: 'king' },
  { name: 'GamerX', score: 118000, avatar: 'astronaut' },
  { name: 'ChaosKing', score: 112000, avatar: 'dragon' },
  { name: 'NinjaRex', score: 98000, avatar: 'knight' },
  { name: 'Dreamer', score: 92000, avatar: 'cat' }
];

function createFreshUser() {
  return {
    displayName: 'TAJ KING',
    level: 12,
    xp: 180,
    coins: 12450,
    gems: 250,
    highScore: 45000,
    bestDistance: 420,
    totalRuns: 0,
    selectedRunner: 'king',
    selectedWorld: 'royal',
    unlockedRunners: ['king'],
    upgrades: { magnet: 1, shield: 1, multiplier: 1, jet: 1 },
    dailyClaimedDay: 0,
    missions: JSON.parse(JSON.stringify(DEFAULT_MISSIONS)),
    settings: {
      music: true,
      sfx: true,
      quality: 'High',
      language: 'English'
    }
  };
}

export function loadUserData() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return createFreshUser();
    const parsed = JSON.parse(raw);
    return {
      ...createFreshUser(),
      ...parsed,
      upgrades: { ...createFreshUser().upgrades, ...(parsed.upgrades || {}) },
      settings: { ...createFreshUser().settings, ...(parsed.settings || {}) }
    };
  } catch {
    return createFreshUser();
  }
}

export function saveUserData(user) {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // ignore storage errors
  }
}

export function resetUserData() {
  localStorage.removeItem(USER_STORAGE_KEY);
  return createFreshUser();
}

export function recordRunResult(user, { distance, coins, score, powerupsPicked }) {
  user.totalRuns += 1;
  user.coins += coins;
  user.xp += Math.max(20, Math.round(distance / 8));
  if (score > user.highScore) user.highScore = score;
  if (distance > user.bestDistance) user.bestDistance = distance;

  while (user.xp >= 120 + user.level * 40) {
    user.xp -= 120 + user.level * 40;
    user.level += 1;
  }

  const mDist = user.missions.find((m) => m.id === 'run_dist');
  if (mDist) mDist.progress = Math.min(mDist.target, mDist.progress + distance);

  const mCoins = user.missions.find((m) => m.id === 'collect_coins');
  if (mCoins) mCoins.progress = Math.min(mCoins.target, mCoins.progress + coins);

  const mPu = user.missions.find((m) => m.id === 'powerups');
  if (mPu) mPu.progress = Math.min(mPu.target, mPu.progress + powerupsPicked);

  saveUserData(user);
}
