const SAVE_KEY = 'chaosverse_web_profile_v2';

export const CHARACTERS = [
  {
    id: 'king',
    name: 'Shadow King',
    role: 'Sky Guardian',
    lore: 'Ruler of the floating citadel who wields the Cyan Rune Blade.',
    price: 0,
    color: '#3b82f6',
    accent: '#fbbf24',
    cloak: '#dc2626',
    glow: '#38bdf8',
    petColor: '#38bdf8'
  },
  {
    id: 'panda',
    name: 'Bamboo Master',
    role: 'Zen Brawler',
    lore: 'Protects the Emerald Meadows with lightning-fast dashes.',
    price: 1500,
    color: '#f8fafc',
    accent: '#1e293b',
    cloak: '#22c55e',
    glow: '#a3e635',
    petColor: '#4ade80'
  },
  {
    id: 'knight',
    name: 'Aegis Knight',
    role: 'Iron Vanguard',
    lore: 'Forged in golden armor to shatter castle puzzle locks.',
    price: 1500,
    color: '#2563eb',
    accent: '#f59e0b',
    cloak: '#f59e0b',
    glow: '#60a5fa',
    petColor: '#fbbf24'
  },
  {
    id: 'astronaut',
    name: 'Nova Pilot',
    role: 'Star Explorer',
    lore: 'Drifted through the Chaos Rift carrying plasma thrusters.',
    price: 1500,
    color: '#e2e8f0',
    accent: '#0ea5e9',
    cloak: '#f97316',
    glow: '#38bdf8',
    petColor: '#7dd3fc'
  },
  {
    id: 'cat',
    name: 'Mystic Kitty',
    role: 'Rune Trickster',
    lore: 'Senses hidden treasure chests and secret switches.',
    price: 2000,
    color: '#c084fc',
    accent: '#f472b6',
    cloak: '#7c3aed',
    glow: '#e879f9',
    petColor: '#f472b6'
  },
  {
    id: 'bunny',
    name: 'Sky Hopper',
    role: 'Gravity Dasher',
    lore: 'Leaps across shattered sky bridges with zero effort.',
    price: 2000,
    color: '#fde68a',
    accent: '#fb7185',
    cloak: '#ec4899',
    glow: '#fda4af',
    petColor: '#fda4af'
  },
  {
    id: 'dragon',
    name: 'Blaze Drake',
    role: 'Inferno Champion',
    lore: 'Breathes golden embers that melt monster shields.',
    price: 2500,
    color: '#ef4444',
    accent: '#facc15',
    cloak: '#991b1b',
    glow: '#fb923c',
    petColor: '#fb923c'
  }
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

export const WORLD_THEMES = [
  {
    id: 'royal',
    name: 'Royal Sky',
    badge: '🏰',
    sky: '#1d4ed8',
    fog: '#38bdf8',
    grass: '#4ade80',
    sea: '#0ea5e9',
    road: '#d6b88d',
    uiBg: 'radial-gradient(circle at 50% 18%, #1e50c4 0%, #0d2675 48%, #071444 100%)'
  },
  {
    id: 'cosmic',
    name: 'Cosmic Rift',
    badge: '🌌',
    sky: '#3b0764',
    fog: '#7e22ce',
    grass: '#6d28d9',
    sea: '#1e1b4b',
    road: '#a78bfa',
    uiBg: 'radial-gradient(circle at 50% 20%, #6d28d9 0%, #2e1065 52%, #0b0624 100%)'
  },
  {
    id: 'volcano',
    name: 'Inferno Peak',
    badge: '🌋',
    sky: '#7f1d1d',
    fog: '#dc2626',
    grass: '#78350f',
    sea: '#ea580c',
    road: '#fbbf24',
    uiBg: 'radial-gradient(circle at 50% 20%, #b91c1c 0%, #450a0a 55%, #1c0505 100%)'
  },
  {
    id: 'cyber',
    name: 'Cyber Neon',
    badge: '⚡',
    sky: '#0f172a',
    fog: '#0284c7',
    grass: '#1e293b',
    sea: '#0369a1',
    road: '#22d3ee',
    uiBg: 'radial-gradient(circle at 50% 20%, #0284c7 0%, #0f172a 55%, #020617 100%)'
  },
  {
    id: 'aurora',
    name: 'Frost Aurora',
    badge: '❄️',
    sky: '#0f766e',
    fog: '#2dd4bf',
    grass: '#bae6fd',
    sea: '#0284c7',
    road: '#e0f2fe',
    uiBg: 'radial-gradient(circle at 50% 20%, #0d9488 0%, #115e59 50%, #042f2e 100%)'
  }
];

export const GAME_MODES = [
  {
    id: 'chaos_island',
    title: 'CHAOS ISLAND',
    desc: 'Run, Solve Rune Gates & Defeat Boss',
    gradient: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
    badge: '🏝️'
  },
  {
    id: 'masked',
    title: 'MASKED',
    desc: 'Solve Tasks & Find the Impostor',
    gradient: 'linear-gradient(135deg, #7e22ce 0%, #db2777 100%)',
    badge: '🕵️'
  },
  {
    id: 'wormverse',
    title: 'WORMVERSE',
    desc: 'Dash, Collect Orbs & Grow',
    gradient: 'linear-gradient(135deg, #d97706 0%, #16a34a 100%)',
    badge: '🐛'
  },
  {
    id: 'glitch_race',
    title: 'GLITCH RACE',
    desc: 'Parkour Obstacles & Speed Pads',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #7c3aed 100%)',
    badge: '🏁'
  },
  {
    id: 'monster_arena',
    title: 'MONSTER ARENA',
    desc: 'Combo Slash & Boss Waves',
    gradient: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
    badge: '👾'
  },
  {
    id: 'treasure_hunt',
    title: 'TREASURE HUNT',
    desc: 'Unlock Vault Puzzles & Loot',
    gradient: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)',
    badge: '💎'
  }
];

export const DAILY_REWARDS = [
  { day: 1, label: '500 Coins', coins: 500, gems: 0, icon: '🪙' },
  { day: 2, label: '25 Gems', coins: 0, gems: 25, icon: '💎' },
  { day: 3, label: '1,000 Coins', coins: 1000, gems: 0, icon: '💰' },
  { day: 4, label: '50 Gems', coins: 0, gems: 50, icon: '💎' },
  { day: 5, label: '1,500 Coins', coins: 1500, gems: 0, icon: '🪙' },
  { day: 6, label: '100 Gems', coins: 0, gems: 100, icon: '✨' },
  { day: 7, label: 'Royal Chest', coins: 3000, gems: 150, icon: '👑' }
];

export const BATTLE_PASS_TIERS = [
  { tier: 1, xpNeed: 0, reward: '300 Coins', coins: 300, gems: 0 },
  { tier: 2, xpNeed: 150, reward: '30 Gems', coins: 0, gems: 30 },
  { tier: 3, xpNeed: 350, reward: '800 Coins', coins: 800, gems: 0 },
  { tier: 4, xpNeed: 600, reward: '75 Gems', coins: 0, gems: 75 },
  { tier: 5, xpNeed: 900, reward: '2,000 Coins + Crown', coins: 2000, gems: 50 }
];

const DEFAULT_MISSIONS = [
  { id: 'daily', category: 'Daily Mission', title: 'Play 3 Matches', progress: 1, target: 3, rewardCoins: 500, claimed: false, icon: '📋' },
  { id: 'weekly', category: 'Weekly Mission', title: 'Collect 200 Coins', progress: 120, target: 200, rewardCoins: 1000, claimed: false, icon: '🪙' },
  { id: 'event', category: 'Event Mission', title: 'Solve 3 Gate Puzzles', progress: 1, target: 3, rewardCoins: 2000, claimed: false, icon: '🧩' }
];

export const DEFAULT_LEADERBOARD = [
  { rank: 1, name: 'ShadowPro', trophies: 125000, avatar: 'king' },
  { rank: 2, name: 'GamerX', trophies: 118000, avatar: 'astronaut' },
  { rank: 3, name: 'ChaosKing', trophies: 112000, avatar: 'dragon' },
  { rank: 4, name: 'NinjaRex', trophies: 98000, avatar: 'knight' },
  { rank: 5, name: 'Dreamer', trophies: 92000, avatar: 'cat' }
];

function createDefaultState() {
  return {
    displayName: 'TAJ KING',
    level: 12,
    xp: 220,
    passXp: 240,
    claimedPassTiers: [],
    coins: 12450,
    gems: 250,
    trophies: 45000,
    currentStage: 1,
    currentTheme: 'royal',
    currentCharacter: 'king',
    currentSkin: 'default',
    currentHat: 'crown',
    currentEffect: 'spark',
    unlockedCharacters: ['king'],
    unlockedSkins: ['default'],
    introSeen: false,
    dailyClaimedDay: 0,
    lastSpinTime: 0,
    puzzlesSolved: 0,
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
    // ignore
  }
}

export function addReward(state, { coins = 0, gems = 0, xp = 0, trophies = 0, puzzles = 0 }) {
  state.coins += coins;
  state.gems += gems;
  state.xp += xp;
  state.passXp += xp;
  state.trophies += trophies;
  state.puzzlesSolved += puzzles;

  while (state.xp >= 100 + state.level * 40) {
    state.xp -= 100 + state.level * 40;
    state.level += 1;
  }
  const coinMission = state.missions.find((m) => m.id === 'weekly');
  if (coinMission && coins > 0) {
    coinMission.progress = Math.min(coinMission.target, coinMission.progress + coins);
  }
  if (puzzles > 0) {
    const puzMission = state.missions.find((m) => m.id === 'event');
    if (puzMission) puzMission.progress = Math.min(puzMission.target, puzMission.progress + puzzles);
  }
  saveState(state);
}

export function recordMatchProgress(state) {
  const daily = state.missions.find((m) => m.id === 'daily');
  if (daily) daily.progress = Math.min(daily.target, daily.progress + 1);
  saveState(state);
}
