import './styles.css';
import {
  CHARACTERS,
  SKINS,
  HATS,
  EFFECTS,
  GAME_MODES,
  DEFAULT_LEADERBOARD,
  loadState,
  saveState,
  addReward,
  recordMatchProgress
} from './state.js';
import { characterPortraitImg, crownLogoSvg } from './avatars.js';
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
const canvas3d = document.getElementById('bg-3d');

const state = loadState();
if (!state.currentStage) state.currentStage = 1;

const engine = new Chaosverse3D(canvas3d);
engine.setQuality(state.settings.quality);
sound.setSettings(state.settings.music, state.settings.sfx);
engine.start();

let activeShopTab = 'Characters';
let activeCharTab = 'Skins';
let activeLbTab = 'Global';
let showMoreLb = false;
let remoteLb = null;

function showModal(title, bodyHtml, btnLabel = 'OK', onClose = null) {
  modalRoot.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card">
        <h2 style="margin:0 0 8px;font-family:Fredoka,sans-serif;color:#fde047">${title}</h2>
        <div style="font-size:14px;line-height:1.5;color:#e2e8f0;margin-bottom:14px">${bodyHtml}</div>
        <button class="btn-candy btn-yellow" id="modal-ok" style="width:100%;font-size:18px;padding:10px">${btnLabel}</button>
      </div>
    </div>`;
  document.getElementById('modal-ok').onclick = () => {
    sound.click();
    modalRoot.innerHTML = '';
    onClose?.();
  };
}

function topBarHtml() {
  return `
    <div class="top-bar z-top">
      <div class="user-chip">
        <div class="avatar-sq">${characterPortraitImg(state.currentCharacter)}</div>
        <div>
          <div style="font-weight:900;font-size:13px;line-height:1.1">${state.displayName}</div>
          <div style="font-size:11px;color:#fde047;font-weight:900">Lv.${state.level}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:5px">
        <div class="currency-pill">🪙 ${state.coins.toLocaleString()}</div>
        <div class="currency-pill">💎 ${state.gems.toLocaleString()}</div>
        <button class="btn-circle-blue" id="btn-gear" title="Settings">⚙️</button>
      </div>
    </div>`;
}

// 1. SPLASH SCREEN (Exact Copy of Screen 1)
function renderSplash() {
  engine.setIdle();
  let pct = 18;
  uiRoot.innerHTML = `
    <div class="screen bg-royal">
      <img class="art-cover" src="/assets/splash_art.jpg" alt="Chaosverse Splash" />
      <div class="z-top" style="text-align:center;margin-top:10px">
        ${crownLogoSvg('splash')}
        <div style="margin-top:-4px;font-size:12px;font-weight:900;letter-spacing:2px;color:#fff;text-shadow:0 2px 6px #000">PLAY • EXPLORE • SURVIVE</div>
      </div>
      <div class="z-top" style="margin-top:auto;padding-bottom:18px;text-align:center">
        <div id="load-label" style="font-weight:900;font-size:15px;text-shadow:0 2px 4px #000">Loading... ${pct}%</div>
        <div class="progress-track"><div class="progress-fill" id="load-fill" style="width:${pct}%"></div></div>
      </div>
    </div>`;

  const timer = setInterval(() => {
    pct = Math.min(100, pct + 16);
    const lbl = document.getElementById('load-label');
    const fill = document.getElementById('load-fill');
    if (lbl) lbl.textContent = `Loading... ${pct}%`;
    if (fill) fill.style.width = `${pct}%`;
    if (pct >= 100) {
      clearInterval(timer);
      renderMainMenu();
    }
  }, 150);
}

// 2. MAIN MENU (Exact Copy of Screen 2)
function renderMainMenu() {
  engine.setIdle();
  uiRoot.innerHTML = `
    <div class="screen bg-royal">
      ${topBarHtml()}
      <div class="menu-diorama z-top">
        <img class="menu-island-img" src="/assets/menu_castle.jpg" alt="Castle Island" />
        <div class="menu-logo-box">
          ${crownLogoSvg('menu')}
        </div>
        <div style="width:100%;display:flex;flex-direction:column;gap:10px;padding:0 12px;z-index:2">
          <button class="btn-candy btn-yellow" id="btn-play">▶ PLAY</button>
          <button class="btn-candy btn-blue" id="btn-multi">👥 MULTIPLAYER</button>
          <button class="btn-candy btn-green" id="btn-offline">🎮 OFFLINE MODE</button>
        </div>
      </div>
      <div class="bottom-nav z-top">
        <button class="nav-btn" data-nav="shop"><span style="font-size:20px">🏪</span>Shop</button>
        <button class="nav-btn" data-nav="char"><span style="font-size:20px">🦸</span>Heroes</button>
        <button class="nav-btn" data-nav="missions"><span style="font-size:20px">📜</span>Missions</button>
        <button class="nav-btn" data-nav="lb"><span style="font-size:20px">🏆</span>Ranking</button>
        <button class="nav-btn" data-nav="settings"><span style="font-size:20px">☰</span>More</button>
      </div>
    </div>`;

  document.getElementById('btn-gear').onclick = () => { sound.click(); renderSettings(); };
  document.getElementById('btn-play').onclick = () => { sound.click(); sound.startMusic(); renderModes(); };
  document.getElementById('btn-multi').onclick = () => {
    sound.click();
    showModal(
      'MULTIPLAYER',
      `Firebase Project: <b>${firebaseStatus.projectId}</b><br/>Auth UID: <code>${firebaseStatus.authUid || 'guest-player'}</code><br/><br/>Launching 20-player Chaos Island Arena (Level ${state.currentStage})!`,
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

// 3. GAME MODES (Exact Copy of Screen 3)
function renderModes() {
  engine.setIdle();
  const modeThumbs = {
    chaos_island: '/assets/menu_castle.jpg',
    masked: '/assets/impostor_scene.jpg'
  };
  uiRoot.innerHTML = `
    <div class="screen bg-royal">
      <div class="screen-header">
        <button class="btn-circle-blue" id="btn-back">←</button>
        <div class="screen-title">GAME MODES</div>
        <button class="btn-circle-blue" id="btn-home">🏠</button>
      </div>
      <div class="modes-list">
        ${GAME_MODES.map(
          (m) => `
          <button class="mode-banner" data-mode="${m.id}" style="background:${m.gradient}">
            <div style="display:flex;align-items:center;gap:12px">
              <div class="mode-banner-art">
                ${modeThumbs[m.id] ? `<img src="${modeThumbs[m.id]}" alt="${m.title}" />` : m.badge}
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

// 4. IN-GAME 3D PLAY + AUTOMATIC LEVELS (Exact Copy of Screen 4)
function startPlayMode(modeId, stage = 1) {
  trackEvent('match_start', { mode: modeId, stage });
  uiRoot.innerHTML = `
    <div class="screen" style="background:transparent">
      <div class="hud-top">
        <div style="display:flex;flex-direction:column;gap:5px">
          <div class="hud-pill" id="hud-alive">🪙 Alive: 20/20</div>
          <div class="hud-pill" id="hud-time">⏱️ 01:24</div>
          <div class="hud-pill" id="hud-stage" style="font-size:11px;border-color:#fbbf24;color:#fde047">⭐ Level ${stage}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:flex-start">
          <canvas class="radar-map" id="hud-minimap" width="88" height="88"></canvas>
          <button class="btn-circle-blue" id="hud-exit" style="width:32px;height:32px;font-size:14px">✕</button>
        </div>
      </div>

      <div class="hud-controls">
        <div class="joystick" id="joy-zone"><div class="joystick-knob" id="joy-knob"></div></div>
        <div class="hud-action-arc">
          <button class="hud-act-btn hud-act-dash" id="btn-dash" title="Dash">💨</button>
          <button class="hud-act-btn hud-act-atk" id="btn-atk" title="Sword">🗡️</button>
          <button class="hud-act-btn hud-act-jump" id="btn-jump" title="Jump">🏃</button>
        </div>
      </div>
    </div>`;

  const minimap = document.getElementById('hud-minimap');
  document.getElementById('hud-exit').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('btn-jump').onclick = () => engine.triggerJump();
  document.getElementById('btn-dash').onclick = () => engine.triggerDash();
  document.getElementById('btn-atk').onclick = () => engine.triggerAbility();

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
    onHud: ({ alive, total, time, stage: st, stageName }) => {
      const aEl = document.getElementById('hud-alive');
      const tEl = document.getElementById('hud-time');
      const sEl = document.getElementById('hud-stage');
      if (aEl) aEl.textContent = `🪙 Alive: ${alive}/${total}`;
      if (tEl) {
        const m = String(Math.floor(time / 60)).padStart(2, '0');
        const s = String(time % 60).padStart(2, '0');
        tEl.textContent = `⏱️ ${m}:${s}`;
      }
      if (sEl) sEl.textContent = `⭐ Lv.${st}: ${stageName}`;
    },
    onEnd: ({ rank, coins, xp, score, won }) => {
      if (won) {
        state.currentStage = (state.currentStage || 1) + 1;
      }
      addReward(state, { coins, xp, trophies: won ? 350 : 80 });
      recordMatchProgress(state, won);
      syncPlayerScore(state);
      trackEvent('match_complete', { mode: modeId, rank, score, stage });
      renderVictory({ rank, coins, xp, won, modeId });
    }
  });
}

// 5. IMPOSTOR MODE (Exact Copy of Screen 5)
function renderImpostorLobby() {
  engine.setIdle();
  const tasks = [
    { id: 'reactor', label: '🔌 Fix the Reactor', done: false },
    { id: 'download', label: '💾 Download Data', done: false },
    { id: 'report', label: '⚠️ Report Suspicious', done: false }
  ];
  let started = false;

  const draw = () => {
    uiRoot.innerHTML = `
      <div class="screen bg-cosmic">
        <img class="art-cover" src="/assets/impostor_scene.jpg" alt="Impostor Mode" style="opacity:0.92" />
        <div class="screen-header z-top">
          <button class="btn-circle-blue" id="btn-back">←</button>
          <div class="screen-title">IMPOSTOR MODE</div>
          <div style="width:36px"></div>
        </div>
        <div class="z-top" style="text-align:center;font-weight:900;font-size:15px;color:#e0e7ff;text-shadow:0 2px 6px #000">Find the Impostor!</div>
        <div class="z-top" style="text-align:center;font-size:52px;font-weight:900;color:#fde047;text-shadow:0 0 22px #f59e0b;margin-top:4px">?</div>
        <div class="z-top" style="margin-top:auto;background:rgba(12,26,76,0.92);border:2px solid #4ca3ff;border-radius:18px;padding:12px 14px;margin-bottom:12px">
          <div style="font-family:Fredoka,sans-serif;font-size:18px;color:#fff;margin-bottom:6px">Tasks:</div>
          ${tasks
            .map(
              (t) => `
              <div data-task="${t.id}" style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-radius:10px;background:rgba(7,16,52,0.75);margin-top:6px;font-weight:800;font-size:14px;cursor:pointer;border:1.5px solid ${t.done ? '#4ade80' : 'transparent'}">
                <span>${t.label}</span>
                <span style="font-size:12px;color:${t.done ? '#4ade80' : '#fbbf24'}">${t.done ? '✅ Done' : started ? 'Tap!' : ''}</span>
              </div>`
            )
            .join('')}
        </div>
        <button class="btn-candy ${started ? 'btn-yellow' : 'btn-red'} z-top" id="btn-imp">
          ${started ? 'EJECT IMPOSTOR' : 'START'}
        </button>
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
        recordMatchProgress(state, true);
        renderVictory({ rank: 1, coins: 500, xp: 50, won: true, modeId: 'masked' });
      };
    }
  };
  draw();
}

// 6. CHARACTER (Exact Copy of Screen 6)
function renderCharacter() {
  engine.setIdle();
  const sideChars = ['king', 'knight', 'cat', 'panda', 'dragon'];
  uiRoot.innerHTML = `
    <div class="screen bg-cosmic">
      <div class="screen-header z-top">
        <button class="btn-circle-blue" id="btn-back">←</button>
        <div class="screen-title">CHARACTER</div>
        <div class="currency-pill">💎 ${state.gems}</div>
      </div>

      <div class="char-stage z-top">
        <img src="/assets/hero_character.jpg" alt="Hero Showcase" style="width:100%;height:100%;object-fit:cover;display:block" />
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

      <div class="tabs z-top">
        ${[
          { id: 'Skins', ico: '💎' },
          { id: 'Hats', ico: '👑' },
          { id: 'Effects', ico: '✨' }
        ]
          .map(
            (t) => `<button class="tab-pill ${activeCharTab === t.id ? 'active-orange' : ''}" data-tab="${t.id}">${t.ico} ${t.id}</button>`
          )
          .join('')}
      </div>

      <button class="btn-candy btn-purple z-top" id="btn-equip">Equip</button>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  uiRoot.querySelectorAll('[data-char]').forEach((el) => {
    el.onclick = () => {
      sound.click();
      state.currentCharacter = el.dataset.char;
      saveState(state);
      renderCharacter();
    };
  });
  uiRoot.querySelectorAll('[data-tab]').forEach((el) => {
    el.onclick = () => { sound.click(); activeCharTab = el.dataset.tab; renderCharacter(); };
  });
  document.getElementById('btn-equip').onclick = () => {
    sound.coin();
    saveState(state);
    renderMainMenu();
  };
}

// 7. SHOP (Exact Copy of Screen 7)
function renderShop() {
  engine.setIdle();
  const shopChars = CHARACTERS.filter((c) => c.price > 0);
  uiRoot.innerHTML = `
    <div class="screen bg-royal">
      <div class="screen-header">
        <button class="btn-circle-blue" id="btn-back">←</button>
        <div class="screen-title">SHOP</div>
        <div class="currency-pill">🪙 ${state.coins.toLocaleString()}</div>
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
                    <div class="shop-price">${owned ? 'Owned' : `🪙 ${c.price}`}</div>
                  </div>`;
                })
                .join('')
            : activeShopTab === 'Skins'
            ? SKINS.map(
                (s) => `
                <div class="shop-card ${state.unlockedSkins.includes(s.id) ? 'owned' : ''}" data-skin="${s.id}">
                  <div class="shop-thumb" style="background:${s.armor};border:3px solid ${s.trim}"></div>
                  <div class="shop-price">${state.unlockedSkins.includes(s.id) ? 'Owned' : `💎 ${s.price}`}</div>
                </div>`
              ).join('')
            : `<div class="shop-card"><div class="shop-thumb" style="display:grid;place-items:center;font-size:40px">💰</div><div class="shop-price">💎 25</div></div>
               <div class="shop-card"><div class="shop-thumb" style="display:grid;place-items:center;font-size:40px">⚡</div><div class="shop-price">🪙 400</div></div>
               <div class="shop-card"><div class="shop-thumb" style="display:grid;place-items:center;font-size:40px">👑</div><div class="shop-price">💎 150</div></div>`
        }
      </div>
      <div class="ad-banner">
        <div style="display:flex;align-items:center;gap:8px">
          <div style="font-size:34px">🪙</div>
          <div>
            <div style="font-family:Fredoka,sans-serif;font-size:20px;color:#fff;text-shadow:0 2px 0 #92400e">Get 1000 Coins</div>
            <div style="font-size:11px;font-weight:900;color:#451a03">AdMob: ${ADMOB_CONFIG.rewardedId.split('/')[1]}</div>
          </div>
        </div>
        <button class="btn-candy btn-blue" id="btn-watch-ad" style="font-size:14px;padding:9px 13px;border-radius:14px">Watch Ad ▶</button>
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
        showModal('Equipped!', `${c.name} is now your active hero.`);
      } else if (state.coins >= c.price) {
        state.coins -= c.price;
        state.unlockedCharacters.push(c.id);
        state.currentCharacter = c.id;
        saveState(state);
        sound.coin();
        renderShop();
      } else {
        showModal('Need More Coins', `You need 🪙 ${c.price} to unlock ${c.name}. Tap Watch Ad ▶ for +1,000 Coins!`);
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
    showModal('Reward Granted!', '<b>+1,000 Coins</b> added to your balance!', 'Awesome!', renderShop);
  };
}

// 8. MISSIONS (Exact Copy of Screen 8)
function renderMissions() {
  engine.setIdle();
  uiRoot.innerHTML = `
    <div class="screen bg-royal">
      <div class="screen-header">
        <button class="btn-circle-blue" id="btn-back">←</button>
        <div class="screen-title">MISSIONS</div>
        <div class="currency-pill">🪙 ${state.coins.toLocaleString()}</div>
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
                  <div style="font-size:28px">${m.icon}</div>
                  <div>
                    <div style="font-size:15px;font-weight:900">${m.category}</div>
                    <div style="font-size:12px;color:#cbd5e1;font-weight:700">${m.title}</div>
                  </div>
                </div>
                <button class="btn-candy ${ready ? 'btn-green' : 'btn-blue'}" data-m="${m.id}" style="font-size:13px;padding:5px 11px;border-radius:10px">
                  ${m.claimed ? 'Done' : ready ? 'Claim' : 'Go'}
                </button>
              </div>
              <div style="display:flex;align-items:center;gap:10px">
                <div class="mission-track">
                  <div class="mission-fill" style="width:${pct}%"></div>
                  <div class="mission-txt">${m.progress}/${m.target}</div>
                </div>
                <div class="currency-pill" style="background:#0f172a">🪙 ${m.rewardCoins >= 1000 ? `${m.rewardCoins / 1000}K` : m.rewardCoins}</div>
              </div>
            </div>`;
          })
          .join('')}
      </div>
      <button class="btn-candy btn-green" id="btn-claim-all">🎁 Claim All</button>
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

// 9. LEADERBOARD (Exact Copy of Screen 9)
async function renderLeaderboard() {
  engine.setIdle();
  if (!remoteLb) remoteLb = await fetchRemoteLeaderboard();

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

  uiRoot.innerHTML = `
    <div class="screen bg-royal">
      <div class="screen-header">
        <button class="btn-circle-blue" id="btn-back">←</button>
        <div class="screen-title">LEADERBOARD</div>
        <div style="width:36px"></div>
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
                <span style="width:20px;font-weight:900;font-size:16px">${i === 0 ? '👑' : i + 1}</span>
                <div class="avatar-sq" style="width:32px;height:32px;border-radius:50%">${characterPortraitImg(r.avatar)}</div>
                <span style="font-weight:900;font-size:15px">${r.name}</span>
              </div>
              <span style="font-weight:900;color:#fde047">⭐ ${Math.round(r.trophies / 1000)}K</span>
            </div>`
          )
          .join('')}
        <div class="lb-row you">
          <div style="display:flex;align-items:center;gap:9px">
            <span style="width:20px;font-weight:900;font-size:16px">3</span>
            <div class="avatar-sq" style="width:32px;height:32px;border-radius:50%">${characterPortraitImg(state.currentCharacter)}</div>
            <span style="font-weight:900;font-size:15px">You</span>
          </div>
          <span style="font-weight:900;color:#fef08a">⭐ ${Math.round(state.trophies / 1000)}K</span>
        </div>
      </div>
      <button class="btn-candy btn-blue" id="btn-see-more" style="font-size:15px;padding:10px">${showMoreLb ? 'Show Less ▲' : 'See More ▼'}</button>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('lb-global').onclick = () => { sound.click(); activeLbTab = 'Global'; renderLeaderboard(); };
  document.getElementById('lb-friends').onclick = () => { sound.click(); activeLbTab = 'Friends'; renderLeaderboard(); };
  document.getElementById('btn-see-more').onclick = () => { sound.click(); showMoreLb = !showMoreLb; renderLeaderboard(); };
}

// 10. SETTINGS (Exact Copy of Screen 10)
function renderSettings() {
  engine.setIdle();
  uiRoot.innerHTML = `
    <div class="screen bg-royal">
      <div class="screen-header">
        <button class="btn-circle-blue" id="btn-back">←</button>
        <div class="screen-title">SETTINGS</div>
        <div style="width:36px"></div>
      </div>
      <div class="setting-row"><span>🎵 Music</span><button class="toggle ${state.settings.music ? 'on' : ''}" id="tog-music"></button></div>
      <div class="setting-row"><span>🔊 SFX</span><button class="toggle ${state.settings.sfx ? 'on' : ''}" id="tog-sfx"></button></div>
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
    showModal('Terms of Service', 'CHAOSVERSE original 3D island party game.');
  document.getElementById('row-about').onclick = () =>
    showModal('About CHAOSVERSE', `Version 0.1.0 • Stage ${state.currentStage}<br/>AdMob App ID: <code>${ADMOB_CONFIG.appId}</code>`);
  document.getElementById('btn-logout').onclick = () => {
    localStorage.clear();
    location.reload();
  };
}

// 11. VICTORY (Exact Copy of Screen 11 + Auto Next Level)
function renderVictory({ rank, coins, xp, won, modeId }) {
  engine.setIdle();
  uiRoot.innerHTML = `
    <div class="screen victory-bg" style="align-items:center;justify-content:center;text-align:center">
      <div style="font-size:74px;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.5))">👑</div>
      <div class="victory-title">${won ? 'VICTORY!' : 'TRY AGAIN!'}</div>
      <div style="font-family:Fredoka,sans-serif;font-size:32px;margin-bottom:14px">Rank #${rank}</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:26px;font-size:26px;font-weight:900">
        <div>🪙 +${coins}</div>
        <div>⭐ +${xp}</div>
      </div>
      <button class="btn-candy btn-yellow" id="btn-cont" style="width:76%">${won ? `Continue (Level ${state.currentStage})` : 'Continue'}</button>
      <button class="btn-candy btn-blue" id="btn-menu" style="width:76%;margin-top:10px;font-size:17px;padding:10px">Main Menu</button>
    </div>`;

  document.getElementById('btn-cont').onclick = () => {
    sound.click();
    if (won && modeId && modeId !== 'masked') startPlayMode(modeId, state.currentStage);
    else renderMainMenu();
  };
  document.getElementById('btn-menu').onclick = () => {
    sound.click();
    renderMainMenu();
  };
}

initFirebaseServices();
renderSplash();
