const SAVE_KEY = 'chaosverse_web_profile_v1';

export const CHARACTERS = [
  { id: 'king', name: 'Shadow King', price: 0, color: '#3b82f6', accent: '#fbbf24', cloak: '#dc2626', glow: '#38bdf8' },
  { id: 'panda', name: 'Panda', price: 1500, color: '#f8fafc', accent: '#1e293b', cloak: '#22c55e', glow: '#a3e635' },
  { id: 'knight', name: 'Knight', price: 1500, color: '#64748b', accent: '#f59e0b', cloak: '#2563eb', glow: '#60a5fa' },
  { id: 'astronaut', name: 'Astronaut', price: 1500, color: '#e2e8f0', accent: '#0ea5e9', cloak: '#f97316', glow: '#38bdf8' },
  { id: 'cat', name: 'Cat', price: 2000, color: '#c084fc', accent: '#f472b6', cloak: '#7c3aed', glow: '#e879f9' },
  { id: 'bunny', name: 'Bunny', price: 2000, color: '#fde68a', accent: '#fb7185', cloak: '#ec4899', glow: '#fda4af' },
  { id: 'dragon', name: 'Dragon', price: 2500, color: '#ef4444', accent: '#facc15', cloak: '#991b1b', glow: '#fb923c' }
];

export const SKINS = [
  { id: 'default', name: 'Royal Azure', price: 0, armor: '#2563eb', trim: '#fbbf24' },
  { id: 'crimson', name: 'Crimson Fury', price: 50, armor: '#dc2626', trim: '#fde047' },
  { id: 'emerald', name: 'Emerald Guardian', price: 75, armor: '#10b981', trim: '#fef08a' },
  { id: 'void', name: 'Void Phantom', price: 100, armor: '#6d28d9', trim: '#38bdf8' }
];

export const HATS = [
  { id: 'crown', name: 'Royal Crown', color: '#fbbf24' },
  { id: 'visor', name: 'Cyber Visor', color: '#38bdf8' },
  { id: 'horns', name: 'Dragon Horns', color: '#ef4444' }
];

export const EFFECTS = [
  { id: 'spark', name: 'Starlight Aura', color: '#38bdf8' },
  { id: 'flame', name: 'Inferno Trail', color: '#fb923c' },
  { id: 'frost', name: 'Frost Nova', color: '#a5f3fc' }
];

export const GAME_MODES = [
  {
    id: 'chaos_island',
    title: 'CHAOS ISLAND',
    desc: 'Survive & Explore',
    gradient: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
    badge: '🏝️'
  },
  {
    id: 'masked',
    title: 'MASKED',
    desc: 'Find the Impostor',
    gradient: 'linear-gradient(135deg, #7e22ce 0%, #db2777 100%)',
    badge: '🕵️'
  },
  {
    id: 'wormverse',
    title: 'WORMVERSE',
    desc: 'Grow & Compete',
    gradient: 'linear-gradient(135deg, #d97706 0%, #16a34a 100%)',
    badge: '🐛'
  },
  {
    id: 'glitch_race',
    title: 'GLITCH RACE',
    desc: 'Beat the Obstacles',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #7c3aed 100%)',
    badge: '🏁'
  },
  {
    id: 'monster_arena',
    title: 'MONSTER ARENA',
    desc: 'Battle & Evolve',
    gradient: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
    badge: '👾'
  },
  {
    id: 'treasure_hunt',
    title: 'TREASURE HUNT',
    desc: 'Find Hidden Treasures',
    gradient: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)',
    badge: '💎'
  }
];

const DEFAULT_MISSIONS = [
  { id: 'daily', category: 'Daily Mission', title: 'Play 3 Matches', progress: 1, target: 3, rewardCoins: 500, claimed: false, icon: '📋' },
  { id: 'weekly', category: 'Weekly Mission', title: 'Collect 200 Coins', progress: 120, target: 200, rewardCoins: 1000, claimed: false, icon: '🪙' },
  { id: 'event', category: 'Event Mission', title: 'Win 5 Matches', progress: 2, target: 5, rewardCoins: 2000, claimed: false, icon: '🏆' }
];

export const DEFAULT_LEADERBOARD = [
  { rank: 1, name: 'ShadowPro', trophies: 125000, avatar: 'king', color: '#ef4444' },
  { rank: 2, name: 'GamerX', trophies: 118000, avatar: 'astronaut', color: '#3b82f6' },
  { rank: 3, name: 'ChaosKing', trophies: 112000, avatar: 'dragon', color: '#f59e0b' },
  { rank: 4, name: 'NinjaRex', trophies: 98000, avatar: 'knight', color: '#8b5cf6' },
  { rank: 5, name: 'Dreamer', trophies: 92000, avatar: 'cat', color: '#06b6d4' }
];

function createDefaultState() {
  return {
    displayName: 'TAJ KING',
    level: 12,
    xp: 220,
    coins: 12450,
    gems: 250,
    trophies: 45000,
    currentCharacter: 'king',
    currentSkin: 'default',
    currentHat: 'crown',
    currentEffect: 'spark',
    unlockedCharacters: ['king'],
    unlockedSkins: ['default'],
    missions: JSON.parse(JSON.stringify(DEFAULT_MISSIONS)),
    settings: {
      music: true,
      sfx: true,
      quality: 'High',
      language: 'English'
    }
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    return {
      ...createDefaultState(),
      ...parsed,
      settings: { ...createDefaultState().settings, ...(parsed.settings || {}) }
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function addReward(state, { coins = 0, gems = 0, xp = 0, trophies = 0 }) {
  state.coins += coins;
  state.gems += gems;
  state.xp += xp;
  state.trophies += trophies;
  while (state.xp >= 100 + state.level * 40) {
    state.xp -= 100 + state.level * 40;
    state.level += 1;
  }
  const coinMission = state.missions.find((m) => m.id === 'weekly');
  if (coinMission && coins > 0) {
    coinMission.progress = Math.min(coinMission.target, coinMission.progress + coins);
  }
  saveState(state);
}

export function recordMatchProgress(state, won) {
  const daily = state.missions.find((m) => m.id === 'daily');
  if (daily) daily.progress = Math.min(daily.target, daily.progress + 1);
  if (won) {
    const ev = state.missions.find((m) => m.id === 'event');
    if (ev) ev.progress = Math.min(ev.target, ev.progress + 1);
  }
  saveState(state);
}
