import './styles.css';
import {
  CHARACTERS,
  SKINS,
  HATS,
  EFFECTS,
  WORLD_THEMES,
  GAME_MODES,
  DAILY_REWARDS,
  BATTLE_PASS_TIERS,
  DEFAULT_LEADERBOARD,
  loadState,
  saveState,
  addReward,
  recordMatchProgress
} from './state.js';
import { characterPortraitImg, crownLogoSvg } from './avatars.js';
import { GAME_ICONS } from './icons.js';
import { Chaosverse3D } from './scene3d.js';
import { sound } from './audio.js';
import {
  initFirebaseServices,
  trackEvent,
  syncPlayerScore,
  fetchRemoteLeaderboard,
  firebaseStatus,
  ADMOB_CONFIG
} from './firebase.js';

const uiRoot = document.getElementById('ui-root');
const modalRoot = document.getElementById('modal-root');
const fxLayer = document.getElementById('fx-layer');
const canvas3d = document.getElementById('bg-3d');

const state = loadState();
const engine = new Chaosverse3D(canvas3d);
engine.setQuality(state.settings.quality);
sound.setSettings(state.settings.music, state.settings.sfx);
engine.start();

let activeShopTab = 'Characters';
let activeCharTab = 'Skins';
let activeLbTab = 'Global';
let showMoreLb = false;
let live3DCharacter = false;
let remoteLb = null;

function activeTheme() {
  return WORLD_THEMES.find((t) => t.id === state.currentTheme) || WORLD_THEMES[0];
}

function spawnFloatText(x, y, text, color = '#fde047') {
  if (!fxLayer) return;
  const el = document.createElement('div');
  el.className = 'fx-float';
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y)}px`;
  el.style.color = color;
  el.textContent = text;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 860);
}

function showModal(title, bodyHtml, btnLabel = 'OK', onClose = null) {
  modalRoot.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card">
        <h2 style="margin:0 0 8px;font-family:Fredoka,sans-serif;color:#fde047">${title}</h2>
        <div style="font-size:14px;line-height:1.5;color:#e2e8f0;margin-bottom:14px">${bodyHtml}</div>
        <button class="btn-candy btn-yellow" id="modal-ok" style="font-size:18px;padding:10px">${btnLabel}</button>
      </div>
    </div>`;
  document.getElementById('modal-ok').onclick = () => {
    sound.click();
    modalRoot.innerHTML = '';
    onClose?.();
  };
}

function showToast(text) {
  const existing = document.getElementById('live-toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.id = 'live-toast';
  el.className = 'toast-banner';
  el.textContent = text;
  document.getElementById('app').appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

function topBarHtml() {
  return `
    <div class="top-bar z-top">
      <div class="user-chip">
        <div class="avatar-sq">${characterPortraitImg(state.currentCharacter)}</div>
        <div>
          <div style="font-weight:900;font-size:14px;line-height:1.1">${state.displayName}</div>
          <div style="font-size:11px;color:#fde047;font-weight:900">Lv.${state.level}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:7px">
        <div class="currency-pill">${GAME_ICONS.coin} ${state.coins.toLocaleString()}</div>
        <div class="currency-pill">${GAME_ICONS.gem} ${state.gems.toLocaleString()}</div>
        <button class="btn-circle-blue" id="btn-gear" title="Settings">${GAME_ICONS.gear}</button>
      </div>
    </div>`;
}

// 1. SPLASH SCREEN
function renderSplash() {
  engine.setIdle();
  let pct = 20;
  uiRoot.innerHTML = `
    <div class="screen" style="background:#07133f">
      <img class="art-cover" src="/assets/splash_art.jpg" alt="Chaosverse Splash" />
      <div class="z-top anim-bob" style="text-align:center;margin-top:16px">
        ${crownLogoSvg('splash')}
        <div style="margin-top:-4px;font-size:13px;font-weight:900;letter-spacing:2.4px;color:#fff;text-shadow:0 2px 6px #000">PLAY • EXPLORE • SURVIVE</div>
      </div>
      <div class="z-top" style="margin-top:auto;padding-bottom:24px;text-align:center">
        <div id="load-label" style="font-weight:900;font-size:16px;text-shadow:0 2px 6px #000">Loading... ${pct}%</div>
        <div class="progress-track"><div class="progress-fill" id="load-fill" style="width:${pct}%"></div></div>
      </div>
    </div>`;

  const timer = setInterval(() => {
    pct = Math.min(100, pct + 20);
    const lbl = document.getElementById('load-label');
    const fill = document.getElementById('load-fill');
    if (lbl) lbl.textContent = `Loading... ${pct}%`;
    if (fill) fill.style.width = `${pct}%`;
    if (pct >= 100) {
      clearInterval(timer);
      if (!state.introSeen) renderIntroStory();
      else renderMainMenu();
    }
  }, 120);
}

// 1B. CHARACTER INTRO STORY
function renderIntroStory(step = 0) {
  engine.showMenuScene(state);
  const slides = [
    {
      char: 'king',
      speaker: 'Shadow King',
      role: 'Sky Guardian',
      line: 'The Chaos Rift shattered the Royal Bridges! Gather the Rune Crystals, unlock the Bridge Gate, and reclaim the Citadel!'
    },
    {
      char: 'cat',
      speaker: 'Mystic Kitty',
      role: 'Rune Trickster',
      line: 'Step on the 3 glowing Rune Pads or solve the Vault Lock to drop the barrier and defeat the Citadel Guardian!'
    },
    {
      char: 'dragon',
      speaker: 'Blaze Drake',
      role: 'Inferno Champion',
      line: 'Chain 3-hit sword combos, spin the Lucky Wheel, unlock Season Pass tiers, and switch World Themes anytime!'
    }
  ];
  const s = slides[step];
  uiRoot.innerHTML = `
    <div class="screen screen-backdrop-dim anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <span class="currency-pill">${GAME_ICONS.missions} Story ${step + 1}/${slides.length}</span>
          <button class="trend-chip" id="btn-skip">Skip ›</button>
        </div>
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
          <div class="anim-bob" style="width:175px;height:175px;border-radius:26px;overflow:hidden;border:3px solid #fbbf24;box-shadow:0 12px 30px rgba(0,0,0,0.6);margin-bottom:14px">
            ${characterPortraitImg(s.char)}
          </div>
          <div style="font-family:Fredoka,sans-serif;font-size:30px;color:#fde047;text-shadow:0 3px 0 #451a03">${s.speaker}</div>
          <div style="font-size:13px;font-weight:900;color:#7dd3fc;margin-bottom:12px">${s.role}</div>
          <div style="background:rgba(10,24,72,0.92);border:2px solid #60a5fa;border-radius:18px;padding:14px 16px;font-size:14px;font-weight:700;line-height:1.5">
            "${s.line}"
          </div>
        </div>
        <button class="btn-candy btn-yellow" id="btn-next-intro">
          ${step < slides.length - 1 ? 'Next Hero' : 'Enter Chaosverse'}
        </button>
      </div>
    </div>`;

  const finish = () => {
    state.introSeen = true;
    saveState(state);
    renderMainMenu();
  };
  document.getElementById('btn-skip').onclick = () => { sound.click(); finish(); };
  document.getElementById('btn-next-intro').onclick = () => {
    sound.click();
    if (step < slides.length - 1) renderIntroStory(step + 1);
    else finish();
  };
}

// 2. MAIN MENU (Full-Screen Live 3D Castle & Hero Diorama + Crisp Vector UI)
function renderMainMenu() {
  engine.showMenuScene(state);
  const theme = activeTheme();
  uiRoot.innerHTML = `
    <div class="screen screen-backdrop-dim anim-pop">
      ${topBarHtml()}
      <div class="trend-strip z-top">
        <button class="trend-chip" id="tr-daily">${GAME_ICONS.gift} Daily</button>
        <button class="trend-chip" id="tr-spin">${GAME_ICONS.wheel} Spin</button>
        <button class="trend-chip" id="tr-pass">${GAME_ICONS.star} Pass</button>
        <button class="trend-chip" id="tr-theme">${theme.name}</button>
        <button class="trend-chip" id="tr-story">Intro</button>
      </div>

      <div class="menu-center z-top">
        <div class="anim-bob" style="margin-bottom:auto;margin-top:8px">
          ${crownLogoSvg('menu')}
        </div>
        <button class="btn-candy btn-yellow" id="btn-play">${GAME_ICONS.play} PLAY</button>
        <button class="btn-candy btn-blue" id="btn-multi">${GAME_ICONS.multi} MULTIPLAYER</button>
        <button class="btn-candy btn-green" id="btn-offline">${GAME_ICONS.offline} OFFLINE MODE</button>
      </div>

      <div class="bottom-nav z-top">
        <button class="nav-btn" data-nav="shop">${GAME_ICONS.shop}<span>Shop</span></button>
        <button class="nav-btn" data-nav="char">${GAME_ICONS.heroes}<span>Heroes</span></button>
        <button class="nav-btn" data-nav="missions">${GAME_ICONS.missions}<span>Missions</span></button>
        <button class="nav-btn" data-nav="lb">${GAME_ICONS.ranking}<span>Ranking</span></button>
        <button class="nav-btn" data-nav="settings">${GAME_ICONS.more}<span>More</span></button>
      </div>
    </div>`;

  document.getElementById('btn-gear').onclick = () => { sound.click(); renderSettings(); };
  document.getElementById('tr-daily').onclick = () => { sound.click(); openDailyRewardsModal(); };
  document.getElementById('tr-spin').onclick = () => { sound.click(); openSpinWheelModal(); };
  document.getElementById('tr-pass').onclick = () => { sound.click(); openBattlePassModal(); };
  document.getElementById('tr-theme').onclick = () => { sound.click(); openThemeSelectorModal(); };
  document.getElementById('tr-story').onclick = () => { sound.click(); renderIntroStory(0); };

  document.getElementById('btn-play').onclick = () => { sound.click(); sound.startMusic(); renderModes(); };
  document.getElementById('btn-multi').onclick = () => {
    sound.click();
    showModal(
      'MULTIPLAYER',
      `Firebase Project: <b>${firebaseStatus.projectId}</b><br/>Theme: <b>${theme.name}</b> • Stage <b>${state.currentStage}</b><br/><br/>Ready to launch Run + Puzzle + Boss Arena!`,
      'Play Now',
      () => startPlayMode('chaos_island', state.currentStage)
    );
  };
  document.getElementById('btn-offline').onclick = () => {
    sound.click();
    sound.startMusic();
    startPlayMode('chaos_island', state.currentStage);
  };
  uiRoot.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.onclick = () => {
      sound.click();
      const t = btn.dataset.nav;
      if (t === 'shop') renderShop();
      else if (t === 'char') renderCharacter();
      else if (t === 'missions') renderMissions();
      else if (t === 'lb') renderLeaderboard();
      else renderSettings();
    };
  });
}

function openDailyRewardsModal() {
  const nextDay = Math.min(7, (state.dailyClaimedDay || 0) + 1);
  const canClaim = state.dailyClaimedDay < 7;
  modalRoot.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card">
        <h2 style="margin:0 0 6px;font-family:Fredoka,sans-serif;color:#fde047">7-DAY DAILY REWARDS</h2>
        <div class="daily-grid">
          ${DAILY_REWARDS.map((d) => {
            const claimed = d.day <= state.dailyClaimedDay;
            const cur = d.day === nextDay && canClaim;
            return `
              <div class="daily-cell ${claimed ? 'claimed' : ''} ${cur ? 'current' : ''}">
                <div>Day ${d.day}</div>
                <div style="margin:4px 0">${d.coins > 0 ? GAME_ICONS.coin : GAME_ICONS.gem}</div>
                <div>${claimed ? 'Claimed' : d.label}</div>
              </div>`;
          }).join('')}
        </div>
        <button class="btn-candy btn-green" id="claim-daily" style="font-size:17px;padding:10px;margin-top:8px">
          ${canClaim ? `Claim Day ${nextDay}!` : 'All 7 Days Claimed!'}
        </button>
        <button class="btn-candy btn-blue" id="close-daily" style="font-size:14px;padding:8px;margin-top:8px">Close</button>
      </div>
    </div>`;
  document.getElementById('close-daily').onclick = () => { sound.click(); modalRoot.innerHTML = ''; };
  document.getElementById('claim-daily').onclick = () => {
    if (!canClaim) { modalRoot.innerHTML = ''; return; }
    const rw = DAILY_REWARDS[nextDay - 1];
    state.dailyClaimedDay = nextDay;
    addReward(state, { coins: rw.coins, gems: rw.gems });
    sound.victory();
    modalRoot.innerHTML = '';
    showToast(`Claimed ${rw.label}!`);
    renderMainMenu();
  };
}

function openSpinWheelModal() {
  const prizes = [
    { label: '+300 Coins', coins: 300, gems: 0 },
    { label: '+35 Gems', coins: 0, gems: 35 },
    { label: '+1,000 Coins Jackpot!', coins: 1000, gems: 0 },
    { label: '+75 Gems!', coins: 0, gems: 75 }
  ];
  modalRoot.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card">
        <h2 style="margin:0 0 8px;font-family:Fredoka,sans-serif;color:#fde047">LUCKY SPIN WHEEL</h2>
        <div id="wheel-box" style="margin:12px auto;width:72px;height:72px;display:grid;place-items:center;transform:scale(2.8)">${GAME_ICONS.wheel}</div>
        <div id="spin-res" style="font-size:14px;font-weight:900;color:#7dd3fc;margin:14px 0">Spin for 200 Coins (free first spin!)</div>
        <button class="btn-candy btn-yellow" id="do-spin" style="font-size:18px;padding:10px">SPIN NOW!</button>
        <button class="btn-candy btn-blue" id="close-spin" style="font-size:14px;padding:8px;margin-top:8px">Close</button>
      </div>
    </div>`;
  document.getElementById('close-spin').onclick = () => { sound.click(); modalRoot.innerHTML = ''; };
  document.getElementById('do-spin').onclick = () => {
    const cost = state.lastSpinTime === 0 ? 0 : 200;
    if (state.coins < cost) {
      document.getElementById('spin-res').textContent = 'Need 200 Coins!';
      return;
    }
    state.coins -= cost;
    state.lastSpinTime = Date.now();
    const wb = document.getElementById('wheel-box');
    wb.style.transition = 'transform 0.7s cubic-bezier(0.2,0.8,0.2,1)';
    wb.style.transform = `scale(2.8) rotate(${720 + Math.floor(Math.random() * 360)}deg)`;
    sound.dash();
    setTimeout(() => {
      const win = prizes[Math.floor(Math.random() * prizes.length)];
      addReward(state, { coins: win.coins, gems: win.gems });
      sound.victory();
      document.getElementById('spin-res').textContent = `WON: ${win.label}`;
      renderMainMenu();
    }, 720);
  };
}

function openBattlePassModal() {
  modalRoot.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card">
        <h2 style="margin:0 0 6px;font-family:Fredoka,sans-serif;color:#fde047">SEASON PASS (XP: ${state.passXp})</h2>
        <div style="max-height:260px;overflow-y:auto;text-align:left;margin:10px 0">
          ${BATTLE_PASS_TIERS.map((t) => {
            const unlocked = state.passXp >= t.xpNeed;
            const claimed = state.claimedPassTiers.includes(t.tier);
            return `
              <div class="setting-row" style="padding:8px 10px">
                <div>
                  <div style="font-size:13px;color:#fde047">Tier ${t.tier} (${t.xpNeed} XP)</div>
                  <div style="font-size:12px">${t.reward}</div>
                </div>
                <button class="btn-candy ${claimed ? 'btn-blue' : unlocked ? 'btn-green' : 'btn-red'}" data-tier="${t.tier}" style="width:auto;font-size:12px;padding:5px 12px;border-radius:10px">
                  ${claimed ? 'Claimed' : unlocked ? 'Claim' : 'Locked'}
                </button>
              </div>`;
          }).join('')}
        </div>
        <button class="btn-candy btn-blue" id="close-pass" style="font-size:14px;padding:8px">Close</button>
      </div>
    </div>`;
  document.getElementById('close-pass').onclick = () => { sound.click(); modalRoot.innerHTML = ''; };
  modalRoot.querySelectorAll('[data-tier]').forEach((btn) => {
    btn.onclick = () => {
      const tier = Number(btn.dataset.tier);
      const t = BATTLE_PASS_TIERS.find((x) => x.tier === tier);
      if (t && state.passXp >= t.xpNeed && !state.claimedPassTiers.includes(tier)) {
        state.claimedPassTiers.push(tier);
        addReward(state, { coins: t.coins, gems: t.gems });
        sound.victory();
        openBattlePassModal();
        renderMainMenu();
      }
    };
  });
}

function openThemeSelectorModal() {
  modalRoot.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card">
        <h2 style="margin:0 0 8px;font-family:Fredoka,sans-serif;color:#fde047">WORLD THEME</h2>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">
          ${WORLD_THEMES.map(
            (th) => `
            <button class="btn-candy ${state.currentTheme === th.id ? 'btn-yellow' : 'btn-blue'}" data-th="${th.id}" style="font-size:16px;padding:9px">
              ${th.name} ${state.currentTheme === th.id ? '(Active)' : ''}
            </button>`
          ).join('')}
        </div>
        <button class="btn-candy btn-green" id="close-theme" style="font-size:15px;padding:9px">Apply</button>
      </div>
    </div>`;
  document.getElementById('close-theme').onclick = () => { sound.click(); modalRoot.innerHTML = ''; };
  modalRoot.querySelectorAll('[data-th]').forEach((b) => {
    b.onclick = () => {
      sound.coin();
      state.currentTheme = b.dataset.th;
      saveState(state);
      openThemeSelectorModal();
      renderMainMenu();
    };
  });
}

function openRunePuzzleModal(onSolved) {
  const sequence = [
    { id: 'cyan', label: 'Cyan Crystal' },
    { id: 'gold', label: 'Royal Crown' },
    { id: 'green', label: 'Emerald Rune' }
  ];
  const shuffled = [...sequence].sort(() => Math.random() - 0.5);
  let step = 0;

  const draw = () => {
    modalRoot.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card">
          <h2 style="margin:0 0 6px;font-family:Fredoka,sans-serif;color:#fde047">BRIDGE RUNE LOCK</h2>
          <div style="font-size:13px;color:#bae6fd;margin-bottom:6px">Tap in order: <b>Cyan Crystal -> Royal Crown -> Emerald Rune</b></div>
          <div class="rune-grid">
            ${shuffled
              .map((r) => {
                const idx = sequence.findIndex((x) => x.id === r.id);
                const lit = idx < step;
                const ico = r.id === 'cyan' ? GAME_ICONS.gem : r.id === 'gold' ? GAME_ICONS.crown : GAME_ICONS.puzzle;
                return `<button class="rune-tile ${lit ? 'lit' : ''}" data-r="${r.id}">${ico}<div style="font-size:11px;margin-top:6px">${r.label}</div></button>`;
              })
              .join('')}
          </div>
          <div id="puz-msg" style="font-size:12px;font-weight:900;color:#fde047">Step ${step + 1} of 3</div>
        </div>
      </div>`;
    modalRoot.querySelectorAll('[data-r]').forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.r === sequence[step].id) {
          sound.coin();
          step++;
          if (step >= 3) {
            modalRoot.innerHTML = '';
            addReward(state, { puzzles: 1, xp: 30 });
            onSolved();
          } else {
            draw();
          }
        } else {
          sound.hit();
          step = 0;
          draw();
          const msg = document.getElementById('puz-msg');
          if (msg) msg.textContent = 'Wrong Rune! Order: Cyan Crystal -> Royal Crown -> Emerald Rune';
        }
      };
    });
  };
  draw();
}

// 3. GAME MODES
function renderModes() {
  engine.showMenuScene(state);
  const modeThumbs = {
    chaos_island: '/assets/menu_castle.jpg',
    masked: '/assets/impostor_scene.jpg',
    wormverse: '/assets/char_dragon.jpg',
    glitch_race: '/assets/char_astronaut.jpg',
    monster_arena: '/assets/char_knight.jpg',
    treasure_hunt: '/assets/char_cat.jpg'
  };
  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="btn-back">←</button>
          <div class="screen-title">GAME MODES</div>
          <button class="btn-circle-blue" id="btn-home">${GAME_ICONS.crown}</button>
        </div>
        <div class="modes-list">
          ${GAME_MODES.map(
            (m) => `
            <button class="mode-banner" data-mode="${m.id}" style="background:${m.gradient}">
              <div style="display:flex;align-items:center;gap:12px">
                <div class="mode-banner-art">
                  <img src="${modeThumbs[m.id] || '/assets/menu_castle.jpg'}" alt="${m.title}" />
                </div>
                <div>
                  <div style="font-family:Fredoka,sans-serif;font-size:20px;text-shadow:0 2px 0 rgba(0,0,0,0.4)">${m.title}</div>
                  <div style="font-size:12px;font-weight:800;opacity:0.95">${m.desc}</div>
                </div>
              </div>
              <div class="mode-arrow">›</div>
            </button>`
          ).join('')}
        </div>
      </div>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('btn-home').onclick = () => { sound.click(); renderMainMenu(); };
  uiRoot.querySelectorAll('.mode-banner').forEach((card) => {
    card.onclick = () => {
      sound.click();
      const id = card.dataset.mode;
      if (id === 'masked') renderImpostorLobby();
      else startPlayMode(id, state.currentStage);
    };
  });
}

// 4. IN-GAME FULL-SCREEN 3D PLAY + HUD
function startPlayMode(modeId, stage = 1) {
  trackEvent('match_start', { mode: modeId, stage });
  uiRoot.innerHTML = `
    <div class="screen" style="background:transparent">
      <div class="hud-top">
        <div style="display:flex;flex-direction:column;gap:6px">
          <div class="hud-pill" id="hud-alive">${GAME_ICONS.coin} Alive: 16/16</div>
          <div class="hud-pill" id="hud-time">${GAME_ICONS.heart} 100% • 01:30</div>
          <div style="display:flex;gap:6px">
            <div class="hud-pill" id="hud-stage" style="font-size:12px;border-color:#fbbf24;color:#fde047">${GAME_ICONS.star} Lv.${stage}</div>
            <button class="trend-chip" id="hud-puzzle-btn" style="border-color:#4ade80">${GAME_ICONS.puzzle} Gate Lock</button>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:flex-start">
          <canvas class="radar-map" id="hud-minimap" width="94" height="94"></canvas>
          <button class="btn-circle-blue" id="hud-exit" style="width:34px;height:34px;font-size:15px">✕</button>
        </div>
      </div>

      <div class="hud-controls">
        <div class="joystick" id="joy-zone"><div class="joystick-knob" id="joy-knob"></div></div>
        <div class="hud-action-arc">
          <button class="hud-act-btn hud-act-dash" id="btn-dash" title="Dash (E)">${GAME_ICONS.dash}</button>
          <button class="hud-act-btn hud-act-atk" id="btn-atk" title="Attack (Q)">${GAME_ICONS.sword}</button>
          <button class="hud-act-btn hud-act-jump" id="btn-jump" title="Jump (Space)">${GAME_ICONS.jump}</button>
        </div>
      </div>
    </div>`;

  const minimap = document.getElementById('hud-minimap');
  document.getElementById('hud-exit').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('btn-jump').onclick = () => engine.triggerJump();
  document.getElementById('btn-dash').onclick = () => engine.triggerDash();
  document.getElementById('btn-atk').onclick = () => engine.triggerAbility();
  document.getElementById('hud-puzzle-btn').onclick = () => {
    engine.paused = true;
    openRunePuzzleModal(() => {
      engine.paused = false;
      engine.unlockRuneGate();
    });
  };

  const zone = document.getElementById('joy-zone');
  const knob = document.getElementById('joy-knob');
  let dragging = false;
  const moveJoy = (cx, cy) => {
    const r = zone.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2);
    const dy = cy - (r.top + r.height / 2);
    const maxR = r.width / 2 - 18;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 2 ? (Math.cos(ang) * clamped) / maxR : 0;
    const ny = dist > 2 ? (Math.sin(ang) * clamped) / maxR : 0;
    knob.style.transform = `translate(calc(-50% + ${nx * maxR}px), calc(-50% + ${ny * maxR}px))`;
    engine.setJoystick(nx, ny);
  };
  zone.addEventListener('pointerdown', (e) => { dragging = true; zone.setPointerCapture(e.pointerId); moveJoy(e.clientX, e.clientY); });
  zone.addEventListener('pointermove', (e) => { if (dragging) moveJoy(e.clientX, e.clientY); });
  const resetJoy = () => { dragging = false; knob.style.transform = 'translate(-50%, -50%)'; engine.setJoystick(0, 0); };
  zone.addEventListener('pointerup', resetJoy);
  zone.addEventListener('pointercancel', resetJoy);

  engine.startMatch(modeId, state, stage, {
    minimapCanvas: minimap,
    onEvent: (msg) => showToast(msg),
    onFloatText: (x, y, text, color) => spawnFloatText(x, y, text, color),
    onPuzzle: (done) => openRunePuzzleModal(done),
    onHud: ({ alive, total, time, hp, combo, stage: st, gateUnlocked, bossHp }) => {
      const aEl = document.getElementById('hud-alive');
      const tEl = document.getElementById('hud-time');
      const sEl = document.getElementById('hud-stage');
      const pBtn = document.getElementById('hud-puzzle-btn');
      if (aEl) aEl.innerHTML = combo > 1 ? `${GAME_ICONS.dash} COMBO x${combo}` : `${GAME_ICONS.coin} Alive: ${alive}/${total}`;
      if (tEl) {
        const m = String(Math.floor(time / 60)).padStart(2, '0');
        const s = String(time % 60).padStart(2, '0');
        tEl.innerHTML = `${GAME_ICONS.heart} ${hp}% • ${m}:${s}`;
      }
      if (sEl) sEl.innerHTML = gateUnlocked && bossHp > 0 ? `${GAME_ICONS.sword} Boss: ${bossHp}%` : `${GAME_ICONS.star} Lv.${st}`;
      if (pBtn && (gateUnlocked || (modeId !== 'chaos_island' && modeId !== 'treasure_hunt'))) pBtn.style.display = 'none';
    },
    onEnd: ({ rank, coins, xp, score, won }) => {
      if (won) state.currentStage = (state.currentStage || 1) + 1;
      addReward(state, { coins, xp, trophies: won ? 350 : 80 });
      recordMatchProgress(state);
      syncPlayerScore(state);
      trackEvent('match_complete', { mode: modeId, rank, score, stage });
      renderVictory({ rank, coins, xp, won, modeId });
    }
  });
}

// 5. IMPOSTOR MODE
function renderImpostorLobby() {
  engine.setIdle();
  const tasks = [
    { id: 'reactor', label: 'Fix the Reactor', done: false },
    { id: 'download', label: 'Download Data', done: false },
    { id: 'report', label: 'Report Suspicious', done: false }
  ];
  let started = false;

  const draw = () => {
    uiRoot.innerHTML = `
      <div class="screen anim-pop" style="background:#130833">
        <img class="art-cover" src="/assets/impostor_scene.jpg" alt="Impostor Mode" style="opacity:0.9" />
        <div class="screen-inner z-top">
          <div class="screen-header">
            <button class="btn-circle-blue" id="btn-back">←</button>
            <div class="screen-title">IMPOSTOR MODE</div>
            <div style="width:38px"></div>
          </div>
          <div style="text-align:center;font-weight:900;font-size:15px;color:#e0e7ff">Find the Impostor!</div>
          <div class="anim-bob" style="text-align:center;font-size:52px;font-weight:900;color:#fde047;text-shadow:0 0 22px #f59e0b;margin-top:4px">?</div>
          <div style="margin-top:auto;background:rgba(12,26,76,0.92);border:2px solid #4ca3ff;border-radius:18px;padding:12px 14px;margin-bottom:12px">
            <div style="font-family:Fredoka,sans-serif;font-size:18px;color:#fff;margin-bottom:6px">Tasks:</div>
            ${tasks
              .map(
                (t) => `
                <div data-task="${t.id}" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:rgba(7,16,52,0.8);margin-top:6px;font-weight:800;font-size:14px;cursor:pointer;border:1.5px solid ${t.done ? '#4ade80' : 'transparent'}">
                  <span>${t.label}</span>
                  <span style="font-size:12px;color:${t.done ? '#4ade80' : '#fbbf24'}">${t.done ? 'Done' : started ? 'Tap!' : 'Pending'}</span>
                </div>`
              )
              .join('')}
          </div>
          <button class="btn-candy ${started ? 'btn-yellow' : 'btn-red'}" id="btn-imp">
            ${started ? 'EJECT IMPOSTOR' : 'START'}
          </button>
        </div>
      </div>`;

    document.getElementById('btn-back').onclick = () => { sound.click(); renderModes(); };
    if (!started) {
      document.getElementById('btn-imp').onclick = () => { sound.click(); started = true; draw(); };
    } else {
      uiRoot.querySelectorAll('[data-task]').forEach((el) => {
        el.onclick = () => {
          const item = tasks.find((t) => t.id === el.dataset.task);
          if (item && !item.done) { item.done = true; sound.coin(); draw(); }
        };
      });
      document.getElementById('btn-imp').onclick = () => {
        sound.victory();
        addReward(state, { coins: 500, xp: 50, trophies: 300 });
        recordMatchProgress(state);
        renderVictory({ rank: 1, coins: 500, xp: 50, won: true, modeId: 'masked' });
      };
    }
  };
  draw();
}

// 6. CHARACTER SCREEN
function renderCharacter() {
  if (live3DCharacter) engine.showCharacterScene(state);
  else engine.setIdle();

  const ch = CHARACTERS.find((c) => c.id === state.currentCharacter) || CHARACTERS[0];
  const sideChars = ['king', 'knight', 'cat', 'panda', 'dragon'];
  const opts = activeCharTab === 'Skins' ? SKINS : activeCharTab === 'Hats' ? HATS : EFFECTS;
  const activeOpt = activeCharTab === 'Skins' ? state.currentSkin : activeCharTab === 'Hats' ? state.currentHat : state.currentEffect;

  uiRoot.innerHTML = `
    <div class="screen ${live3DCharacter ? '' : 'screen-solid-royal'} anim-pop" style="${live3DCharacter ? 'background:transparent' : ''}">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="btn-back">←</button>
          <div class="screen-title">CHARACTER</div>
          <button class="trend-chip" id="btn-toggle-3d">${live3DCharacter ? 'Artwork' : '3D Live'}</button>
        </div>

        <div class="char-stage" style="${live3DCharacter ? 'background:transparent' : ''}">
          ${!live3DCharacter ? `<img src="/assets/hero_character.jpg" alt="Hero Showcase" style="width:100%;height:100%;object-fit:cover;display:block" />` : ''}
          <div style="position:absolute;left:10px;bottom:10px;right:74px;background:rgba(8,18,52,0.88);border:1.5px solid #60a5fa;border-radius:14px;padding:9px 11px">
            <div style="font-weight:900;font-size:15px;color:#fde047">${ch.name} • <span style="color:#7dd3fc">${ch.role}</span></div>
            <div style="font-size:12px;color:#e2e8f0;margin-top:2px">${ch.lore}</div>
          </div>
          <div class="char-side-stack">
            ${sideChars
              .map(
                (id) => `
                <div class="char-side-card ${state.currentCharacter === id ? 'selected' : ''}" data-char="${id}">
                  ${characterPortraitImg(id)}
                </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="tabs" style="margin-bottom:6px">
          ${['Skins', 'Hats', 'Effects']
            .map((t) => `<button class="tab-pill ${activeCharTab === t ? 'active-orange' : ''}" data-tab="${t}">${t}</button>`)
            .join('')}
        </div>
        <div class="tabs" style="margin-bottom:8px">
          ${opts.map((o) => `<button class="tab-pill ${activeOpt === o.id ? 'active-cyan' : ''}" style="font-size:11px;padding:6px 4px" data-opt="${o.id}">${o.name}</button>`).join('')}
        </div>

        <button class="btn-candy btn-purple" id="btn-equip">Equip</button>
      </div>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('btn-toggle-3d').onclick = () => { sound.click(); live3DCharacter = !live3DCharacter; renderCharacter(); };
  uiRoot.querySelectorAll('[data-char]').forEach((el) => {
    el.onclick = () => { sound.click(); state.currentCharacter = el.dataset.char; saveState(state); renderCharacter(); };
  });
  uiRoot.querySelectorAll('[data-tab]').forEach((el) => {
    el.onclick = () => { sound.click(); activeCharTab = el.dataset.tab; renderCharacter(); };
  });
  uiRoot.querySelectorAll('[data-opt]').forEach((el) => {
    el.onclick = () => {
      sound.click();
      if (activeCharTab === 'Skins') state.currentSkin = el.dataset.opt;
      else if (activeCharTab === 'Hats') state.currentHat = el.dataset.opt;
      else state.currentEffect = el.dataset.opt;
      saveState(state);
      renderCharacter();
    };
  });
  document.getElementById('btn-equip').onclick = () => {
    sound.coin();
    saveState(state);
    renderMainMenu();
  };
}

// 7. SHOP
function renderShop() {
  engine.showMenuScene(state);
  const shopChars = CHARACTERS.filter((c) => c.price > 0);
  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="btn-back">←</button>
          <div class="screen-title">SHOP</div>
          <div class="currency-pill">${GAME_ICONS.coin} ${state.coins.toLocaleString()}</div>
        </div>
        <div class="tabs">
          ${['Characters', 'Skins', 'Items']
            .map((t) => `<button class="tab-pill ${activeShopTab === t ? 'active-orange' : ''}" data-tab="${t}">${t}</button>`)
            .join('')}
        </div>
        <div class="shop-grid">
          ${
            activeShopTab === 'Characters'
              ? shopChars
                  .map((c) => {
                    const owned = state.unlockedCharacters.includes(c.id);
                    return `
                    <div class="shop-card ${owned ? 'owned' : ''}" data-buy="${c.id}">
                      <div class="shop-thumb">${characterPortraitImg(c.id)}</div>
                      <div class="shop-price">${owned ? 'Owned' : `${GAME_ICONS.coin} ${c.price}`}</div>
                    </div>`;
                  })
                  .join('')
              : activeShopTab === 'Skins'
              ? SKINS.map(
                  (s) => `
                  <div class="shop-card ${state.unlockedSkins.includes(s.id) ? 'owned' : ''}" data-skin="${s.id}">
                    <div class="shop-thumb" style="background:${s.armor};border:3px solid ${s.trim}"></div>
                    <div class="shop-price">${state.unlockedSkins.includes(s.id) ? 'Owned' : `${GAME_ICONS.gem} ${s.price}`}</div>
                  </div>`
                ).join('')
              : `<div class="shop-card"><div class="shop-thumb" style="display:grid;place-items:center">${GAME_ICONS.coin}</div><div class="shop-price">${GAME_ICONS.gem} 25</div></div>
                 <div class="shop-card"><div class="shop-thumb" style="display:grid;place-items:center">${GAME_ICONS.dash}</div><div class="shop-price">${GAME_ICONS.coin} 400</div></div>
                 <div class="shop-card"><div class="shop-thumb" style="display:grid;place-items:center">${GAME_ICONS.crown}</div><div class="shop-price">${GAME_ICONS.gem} 150</div></div>`
          }
        </div>
        <div class="ad-banner">
          <div style="display:flex;align-items:center;gap:10px">
            <div style="transform:scale(1.8);margin:0 4px">${GAME_ICONS.coin}</div>
            <div>
              <div style="font-family:Fredoka,sans-serif;font-size:20px;color:#fff;text-shadow:0 2px 0 #92400e">Get 1000 Coins</div>
              <div style="font-size:11px;font-weight:900;color:#451a03">AdMob: ${ADMOB_CONFIG.rewardedId.split('/')[1]}</div>
            </div>
          </div>
          <button class="btn-candy btn-blue" id="btn-watch-ad" style="width:auto;font-size:14px;padding:9px 14px;border-radius:14px">Watch Ad ▶</button>
        </div>
      </div>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  uiRoot.querySelectorAll('[data-tab]').forEach((el) => {
    el.onclick = () => { sound.click(); activeShopTab = el.dataset.tab; renderShop(); };
  });
  uiRoot.querySelectorAll('[data-buy]').forEach((el) => {
    el.onclick = () => {
      const c = CHARACTERS.find((x) => x.id === el.dataset.buy);
      if (!c) return;
      if (state.unlockedCharacters.includes(c.id)) {
        state.currentCharacter = c.id;
        saveState(state);
        showModal('Equipped!', `${c.name} is now active!`);
      } else if (state.coins >= c.price) {
        state.coins -= c.price;
        state.unlockedCharacters.push(c.id);
        state.currentCharacter = c.id;
        saveState(state);
        sound.coin();
        renderShop();
      } else {
        showModal('Need More Coins', `You need ${c.price} Coins to unlock ${c.name}.`);
      }
    };
  });
  uiRoot.querySelectorAll('[data-skin]').forEach((el) => {
    el.onclick = () => {
      const s = SKINS.find((x) => x.id === el.dataset.skin);
      if (!s) return;
      if (state.unlockedSkins.includes(s.id)) {
        state.currentSkin = s.id;
        saveState(state);
        showModal('Skin Equipped', `${s.name} applied!`);
      } else if (state.gems >= s.price) {
        state.gems -= s.price;
        state.unlockedSkins.push(s.id);
        state.currentSkin = s.id;
        saveState(state);
        sound.coin();
        renderShop();
      }
    };
  });
  document.getElementById('btn-watch-ad').onclick = () => {
    sound.click();
    trackEvent('ad_reward_request', { ad_unit_id: ADMOB_CONFIG.rewardedId });
    addReward(state, { coins: 1000 });
    sound.coin();
    showModal('Reward Granted!', '<b>+1,000 Coins</b> added!', 'Awesome!', renderShop);
  };
}

// 8. MISSIONS
function renderMissions() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="btn-back">←</button>
          <div class="screen-title">MISSIONS</div>
          <div class="currency-pill">${GAME_ICONS.coin} ${state.coins.toLocaleString()}</div>
        </div>
        <div style="flex:1;overflow-y:auto">
          ${state.missions
            .map((m) => {
              const pct = Math.round((m.progress / m.target) * 100);
              const ready = !m.claimed && m.progress >= m.target;
              return `
              <div class="mission-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <div style="display:flex;align-items:center;gap:10px">
                    <div>${GAME_ICONS.missions}</div>
                    <div>
                      <div style="font-size:15px;font-weight:900">${m.category}</div>
                      <div style="font-size:12px;color:#cbd5e1;font-weight:700">${m.title}</div>
                    </div>
                  </div>
                  <button class="btn-candy ${ready ? 'btn-green' : 'btn-blue'}" data-m="${m.id}" style="width:auto;font-size:13px;padding:6px 12px;border-radius:10px">
                    ${m.claimed ? 'Done' : ready ? 'Claim' : 'Go'}
                  </button>
                </div>
                <div style="display:flex;align-items:center;gap:10px">
                  <div class="mission-track">
                    <div class="mission-fill" style="width:${pct}%"></div>
                    <div class="mission-txt">${m.progress}/${m.target}</div>
                  </div>
                  <div class="currency-pill">${GAME_ICONS.coin} ${m.rewardCoins >= 1000 ? `${m.rewardCoins / 1000}K` : m.rewardCoins}</div>
                </div>
              </div>`;
            })
            .join('')}
        </div>
        <button class="btn-candy btn-green" id="btn-claim-all">${GAME_ICONS.gift} Claim All</button>
      </div>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  uiRoot.querySelectorAll('[data-m]').forEach((btn) => {
    btn.onclick = () => {
      const m = state.missions.find((x) => x.id === btn.dataset.m);
      if (!m) return;
      if (!m.claimed && m.progress >= m.target) {
        m.claimed = true;
        addReward(state, { coins: m.rewardCoins });
        sound.coin();
        renderMissions();
      } else if (!m.claimed) {
        sound.click();
        renderModes();
      }
    };
  });
  document.getElementById('btn-claim-all').onclick = () => {
    let total = 0;
    state.missions.forEach((m) => {
      if (!m.claimed && m.progress >= m.target) { m.claimed = true; total += m.rewardCoins; }
    });
    if (total > 0) { addReward(state, { coins: total }); sound.victory(); renderMissions(); }
    else showModal('Keep Playing!', 'Finish any mission progress bar to claim its gold coins.');
  };
}

// 9. LEADERBOARD
function renderLeaderboard() {
  engine.showMenuScene(state);
  const baseList = activeLbTab === 'Global' ? DEFAULT_LEADERBOARD : DEFAULT_LEADERBOARD.slice(0, 3);
  const rows = [...baseList];
  if (remoteLb && remoteLb.length > 0 && activeLbTab === 'Global') {
    remoteLb.forEach((r) => {
      if (!rows.some((x) => x.name === r.displayName)) {
        rows.push({ name: r.displayName, trophies: r.trophies || 0, avatar: r.character || 'king' });
      }
    });
  }
  rows.sort((a, b) => b.trophies - a.trophies);
  const visible = showMoreLb ? rows : rows.slice(0, 5);
  const yourRank = rows.filter((r) => r.trophies > state.trophies).length + 1;

  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="btn-back">←</button>
          <div class="screen-title">LEADERBOARD</div>
          <div style="width:38px"></div>
        </div>
        <div class="tabs">
          <button class="tab-pill ${activeLbTab === 'Global' ? 'active-cyan' : ''}" id="lb-global">Global</button>
          <button class="tab-pill ${activeLbTab === 'Friends' ? 'active-cyan' : ''}" id="lb-friends">Friends</button>
        </div>
        <div style="flex:1;overflow-y:auto">
          ${visible
            .map(
              (r, i) => `
              <div class="lb-row">
                <div style="display:flex;align-items:center;gap:9px">
                  <span style="width:22px;font-weight:900;font-size:16px">${i === 0 ? GAME_ICONS.ranking : i + 1}</span>
                  <div class="avatar-sq" style="width:34px;height:34px;border-radius:50%">${characterPortraitImg(r.avatar)}</div>
                  <span style="font-weight:900;font-size:15px">${r.name}</span>
                </div>
                <span style="font-weight:900;color:#fde047;display:inline-flex;align-items:center;gap:4px">${GAME_ICONS.star} ${Math.round(r.trophies / 1000)}K</span>
              </div>`
            )
            .join('')}
          <div class="lb-row you">
            <div style="display:flex;align-items:center;gap:9px">
              <span style="width:22px;font-weight:900;font-size:16px">${yourRank}</span>
              <div class="avatar-sq" style="width:34px;height:34px;border-radius:50%">${characterPortraitImg(state.currentCharacter)}</div>
              <span style="font-weight:900;font-size:15px">You (${state.displayName})</span>
            </div>
            <span style="font-weight:900;color:#fef08a;display:inline-flex;align-items:center;gap:4px">${GAME_ICONS.star} ${Math.round(state.trophies / 1000)}K</span>
          </div>
        </div>
        <button class="btn-candy btn-blue" id="btn-see-more" style="font-size:15px;padding:10px">${showMoreLb ? 'Show Less ▲' : 'See More ▼'}</button>
      </div>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('lb-global').onclick = () => { sound.click(); activeLbTab = 'Global'; renderLeaderboard(); };
  document.getElementById('lb-friends').onclick = () => { sound.click(); activeLbTab = 'Friends'; renderLeaderboard(); };
  document.getElementById('btn-see-more').onclick = () => { sound.click(); showMoreLb = !showMoreLb; renderLeaderboard(); };

  if (!remoteLb) {
    fetchRemoteLeaderboard().then((data) => {
      if (data) {
        remoteLb = data;
        if (document.getElementById('lb-global')) renderLeaderboard();
      }
    });
  }
}

// 10. SETTINGS
function renderSettings() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="btn-back">←</button>
          <div class="screen-title">SETTINGS</div>
          <div style="width:38px"></div>
        </div>
        <div class="setting-row"><span>Music</span><button class="toggle ${state.settings.music ? 'on' : ''}" id="tog-music"></button></div>
        <div class="setting-row"><span>SFX</span><button class="toggle ${state.settings.sfx ? 'on' : ''}" id="tog-sfx"></button></div>
        <div class="setting-row">
          <span>World Theme</span>
          <select class="select-pill" id="sel-theme">${WORLD_THEMES.map((t) => `<option value="${t.id}" ${state.currentTheme === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}</select>
        </div>
        <div class="setting-row">
          <span>Graphics Quality</span>
          <select class="select-pill" id="sel-qual">${['Low', 'Medium', 'High'].map((q) => `<option ${state.settings.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select>
        </div>
        <div class="setting-row">
          <span>Language</span>
          <select class="select-pill" id="sel-lang">${['English', 'Español', 'Français', 'Deutsch'].map((l) => `<option ${state.settings.language === l ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        <div class="setting-row" id="row-priv" style="cursor:pointer"><span>Privacy Policy</span><span>›</span></div>
        <div class="setting-row" id="row-terms" style="cursor:pointer"><span>Terms of Service</span><span>›</span></div>
        <div class="setting-row" id="row-about" style="cursor:pointer"><span>About</span><span>›</span></div>
        <button class="btn-candy btn-red" id="btn-logout" style="margin-top:auto">Logout</button>
      </div>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('tog-music').onclick = () => {
    state.settings.music = !state.settings.music;
    sound.setSettings(state.settings.music, state.settings.sfx);
    saveState(state);
    renderSettings();
  };
  document.getElementById('tog-sfx').onclick = () => {
    state.settings.sfx = !state.settings.sfx;
    sound.setSettings(state.settings.music, state.settings.sfx);
    saveState(state);
    renderSettings();
  };
  document.getElementById('sel-theme').onchange = (e) => {
    state.currentTheme = e.target.value;
    saveState(state);
    renderSettings();
  };
  document.getElementById('sel-qual').onchange = (e) => {
    state.settings.quality = e.target.value;
    engine.setQuality(state.settings.quality);
    saveState(state);
  };
  document.getElementById('sel-lang').onchange = (e) => {
    state.settings.language = e.target.value;
    saveState(state);
  };
  document.getElementById('row-priv').onclick = () =>
    showModal('Privacy Policy', `Package: <code>${ADMOB_CONFIG.packageName}</code><br/>Firebase: <code>${firebaseStatus.projectId}</code>`);
  document.getElementById('row-terms').onclick = () =>
    showModal('Terms of Service', 'CHAOSVERSE 3D adventure party game.');
  document.getElementById('row-about').onclick = () =>
    showModal('About CHAOSVERSE', `Version 0.3.0 • Stage ${state.currentStage}<br/>AdMob App ID: <code>${ADMOB_CONFIG.appId}</code>`);
  document.getElementById('btn-logout').onclick = () => {
    localStorage.clear();
    location.reload();
  };
}

// 11. VICTORY
function renderVictory({ rank, coins, xp, won, modeId }) {
  engine.setIdle();
  uiRoot.innerHTML = `
    <div class="screen victory-bg anim-pop" style="justify-content:center;text-align:center;position:relative;overflow:hidden">
      <div class="sunburst"></div>
      <div class="anim-bob z-top" style="transform:scale(2.2);margin-bottom:14px">${GAME_ICONS.crown}</div>
      <div class="victory-title z-top">${won ? 'VICTORY!' : 'TRY AGAIN!'}</div>
      <div class="z-top" style="font-family:Fredoka,sans-serif;font-size:32px;margin-bottom:14px">Rank #${rank}</div>
      <div class="z-top" style="display:flex;flex-direction:column;gap:8px;margin-bottom:26px;font-size:26px;font-weight:900">
        <div style="display:inline-flex;align-items:center;justify-content:center;gap:8px">${GAME_ICONS.coin} +${coins}</div>
        <div style="display:inline-flex;align-items:center;justify-content:center;gap:8px">${GAME_ICONS.star} +${xp}</div>
      </div>
      <div class="z-top" style="width:100%;max-width:340px;display:flex;flex-direction:column;gap:10px">
        <button class="btn-candy btn-yellow" id="btn-cont">${won ? `Continue (Level ${state.currentStage})` : 'Continue'}</button>
        <button class="btn-candy btn-blue" id="btn-menu" style="font-size:17px;padding:10px">Main Menu</button>
      </div>
    </div>`;

  document.getElementById('btn-cont').onclick = () => {
    sound.click();
    if (won && modeId && modeId !== 'masked') startPlayMode(modeId, state.currentStage);
    else renderMainMenu();
  };
  document.getElementById('btn-menu').onclick = () => { sound.click(); renderMainMenu(); };
}

initFirebaseServices();
renderSplash();
