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
import { characterPortraitSvg, crownLogoSvg } from './avatars.js';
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
        <button class="btn-3d btn-gold" id="modal-ok" style="width:100%;font-size:18px;padding:10px">${btnLabel}</button>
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
    <div class="top-stats">
      <div class="player-pill">
        <div class="player-avatar-mini">${characterPortraitSvg(state.currentCharacter, 36)}</div>
        <div>
          <div class="player-name">${state.displayName}</div>
          <div class="player-lvl">Lv.${state.level}</div>
        </div>
      </div>
      <div class="currency-group">
        <div class="pill">🪙 ${state.coins.toLocaleString()}</div>
        <div class="pill">💎 ${state.gems.toLocaleString()}</div>
        <button class="icon-btn" id="btn-gear" title="Settings">⚙️</button>
      </div>
    </div>`;
}

function bindTopGear() {
  const gear = document.getElementById('btn-gear');
  if (gear) {
    gear.onclick = () => {
      sound.click();
      renderSettings();
    };
  }
}

// 1. SPLASH / LOADING SCREEN
function renderSplash() {
  engine.showMenuScene(state);
  let pct = 12;
  uiRoot.innerHTML = `
    <div class="screen screen-backdrop">
      <div class="logo-wrap" style="margin-top:24px">
        ${crownLogoSvg()}
        <div class="tagline">PLAY • EXPLORE • SURVIVE</div>
      </div>
      <div class="splash-footer">
        <div id="load-label" style="font-weight:900;font-size:15px">Loading... ${pct}%</div>
        <div class="progress-track"><div class="progress-fill" id="load-fill" style="width:${pct}%"></div></div>
      </div>
    </div>`;

  const timer = setInterval(() => {
    pct = Math.min(100, pct + 14);
    const lbl = document.getElementById('load-label');
    const fill = document.getElementById('load-fill');
    if (lbl) lbl.textContent = `Loading... ${pct}%`;
    if (fill) fill.style.width = `${pct}%`;
    if (pct >= 100) {
      clearInterval(timer);
      renderMainMenu();
    }
  }, 140);
}

// 2. MAIN MENU
function renderMainMenu() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-backdrop">
      ${topBarHtml()}
      <div class="logo-wrap">
        ${crownLogoSvg()}
        <div class="tagline">PLAY • EXPLORE • SURVIVE</div>
      </div>
      <div class="menu-actions">
        <button class="btn-3d btn-gold" id="btn-play">▶ PLAY</button>
        <button class="btn-3d btn-blue" id="btn-multi">👥 MULTIPLAYER</button>
        <button class="btn-3d btn-green" id="btn-offline">🎮 OFFLINE MODE</button>
      </div>
      <div class="bottom-nav">
        <button class="nav-item" data-nav="shop"><span class="nav-ico">🏪</span>Shop</button>
        <button class="nav-item" data-nav="char"><span class="nav-ico">🦸</span>Heroes</button>
        <button class="nav-item" data-nav="missions"><span class="nav-ico">📜</span>Missions</button>
        <button class="nav-item" data-nav="lb"><span class="nav-ico">🏆</span>Ranking</button>
        <button class="nav-item" data-nav="settings"><span class="nav-ico">☰</span>More</button>
      </div>
    </div>`;

  bindTopGear();
  document.getElementById('btn-play').onclick = () => {
    sound.click();
    sound.startMusic();
    renderModes();
  };
  document.getElementById('btn-multi').onclick = () => {
    sound.click();
    showModal(
      'MULTIPLAYER',
      `Firebase Project: <b>${firebaseStatus.projectId}</b><br/>Auth UID: <code>${firebaseStatus.authUid || 'offline-guest'}</code><br/><br/>Real-time matchmaking falls back to local 20-player bot arena when no socket server is hosted.`,
      'Play Match',
      () => startPlayMode('chaos_island')
    );
  };
  document.getElementById('btn-offline').onclick = () => {
    sound.click();
    sound.startMusic();
    startPlayMode('chaos_island');
  };
  uiRoot.querySelectorAll('.nav-item').forEach((btn) => {
    btn.onclick = () => {
      sound.click();
      const target = btn.dataset.nav;
      if (target === 'shop') renderShop();
      else if (target === 'char') renderCharacter();
      else if (target === 'missions') renderMissions();
      else if (target === 'lb') renderLeaderboard();
      else renderSettings();
    };
  });
}

// 3. GAME MODES
function renderModes() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-solid">
      <div class="header-bar">
        <button class="icon-btn" id="btn-back">←</button>
        <div class="header-title">GAME MODES</div>
        <button class="icon-btn" id="btn-home">🏠</button>
      </div>
      <div class="modes-list">
        ${GAME_MODES.map(
          (m) => `
          <button class="mode-card" data-mode="${m.id}" style="background:${m.gradient}">
            <div class="mode-left">
              <div class="mode-badge">${m.badge}</div>
              <div>
                <div class="mode-title">${m.title}</div>
                <div class="mode-desc">${m.desc}</div>
              </div>
            </div>
            <div class="mode-arrow">›</div>
          </button>`
        ).join('')}
      </div>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('btn-home').onclick = () => { sound.click(); renderMainMenu(); };
  uiRoot.querySelectorAll('.mode-card').forEach((card) => {
    card.onclick = () => {
      sound.click();
      const id = card.dataset.mode;
      if (id === 'masked') renderImpostorLobby();
      else startPlayMode(id);
    };
  });
}

// 4. IN-GAME 3D PLAY + HUD
function startPlayMode(modeId) {
  trackEvent('match_start', { mode: modeId });
  uiRoot.innerHTML = `
    <div class="screen" style="background:transparent">
      <div class="hud-top">
        <div class="hud-pills">
          <div class="pill" id="hud-alive">🪙 Alive: 20/20</div>
          <div class="pill" id="hud-time">⏱️ 01:24</div>
          <div class="pill" id="hud-hp" style="border-color:#4ade80">❤️ 100%</div>
        </div>
        <div style="display:flex;gap:8px;align-items:flex-start">
          <canvas class="minimap" id="hud-minimap" width="84" height="84"></canvas>
          <button class="icon-btn" id="hud-exit">✕</button>
        </div>
      </div>
      <div style="margin-top:8px;font-size:11px;font-weight:800;opacity:0.85;text-shadow:0 1px 2px #000">
        WASD/Joystick: Move • Space/▲: Jump • E/⚡: Dash • Q/⚔️: Attack
      </div>
      <div class="hud-controls">
        <div class="joystick" id="joy-zone"><div class="joystick-knob" id="joy-knob"></div></div>
        <div class="action-pad">
          <button class="act-btn act-jump" id="btn-jump">▲</button>
          <button class="act-btn act-dash" id="btn-dash">⚡</button>
          <button class="act-btn act-atk" id="btn-atk">⚔️</button>
        </div>
      </div>
    </div>`;

  const minimap = document.getElementById('hud-minimap');
  document.getElementById('hud-exit').onclick = () => {
    sound.click();
    renderMainMenu();
  };
  document.getElementById('btn-jump').onclick = () => engine.triggerJump();
  document.getElementById('btn-dash').onclick = () => engine.triggerDash();
  document.getElementById('btn-atk').onclick = () => engine.triggerAbility();

  // Virtual joystick touch/mouse handling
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

  engine.startMatch(modeId, state, {
    minimapCanvas: minimap,
    onHud: ({ alive, total, time, hp }) => {
      const aEl = document.getElementById('hud-alive');
      const tEl = document.getElementById('hud-time');
      const hEl = document.getElementById('hud-hp');
      if (aEl) aEl.textContent = `🪙 Alive: ${alive}/${total}`;
      if (tEl) {
        const m = String(Math.floor(time / 60)).padStart(2, '0');
        const s = String(time % 60).padStart(2, '0');
        tEl.textContent = `⏱️ ${m}:${s}`;
      }
      if (hEl) hEl.textContent = `❤️ ${hp}%`;
    },
    onEnd: ({ rank, coins, xp, score, won }) => {
      addReward(state, { coins, xp, trophies: won ? 350 : 80 });
      recordMatchProgress(state, won);
      syncPlayerScore(state);
      trackEvent('match_complete', { mode: modeId, rank, score });
      renderVictory({ rank, coins, xp, won });
    }
  });
}

// 5. IMPOSTOR MODE (MASKED)
function renderImpostorLobby() {
  engine.showMenuScene(state);
  const tasks = [
    { id: 'reactor', label: '⚡ Fix the Reactor', done: false },
    { id: 'download', label: '💾 Download Data', done: false },
    { id: 'report', label: '🚨 Report Suspicious', done: false }
  ];
  let started = false;

  const draw = () => {
    uiRoot.innerHTML = `
      <div class="screen screen-solid">
        <div class="header-bar">
          <button class="icon-btn" id="btn-back">←</button>
          <div class="header-title">IMPOSTOR MODE</div>
          <div style="width:36px"></div>
        </div>
        <div style="text-align:center;color:#c7d2fe;font-weight:800;font-size:15px">Find the Impostor!</div>
        <div class="impostor-hero">
          <div style="font-size:44px;color:#fbbf24;font-weight:900;text-shadow:0 0 18px #f59e0b">?</div>
          <div style="display:flex;justify-content:center;gap:10px;align-items:flex-end;margin-top:4px">
            <span style="font-size:38px">👾</span>
            <span style="font-size:66px;filter:drop-shadow(0 6px 12px #ef4444)">📮</span>
            <span style="font-size:38px">🛸</span>
          </div>
        </div>
        <div class="task-box">
          <div style="font-family:Fredoka,sans-serif;font-size:18px;color:#fde047">Tasks:</div>
          ${tasks
            .map(
              (t) => `
              <div class="task-item ${t.done ? 'done' : ''}" data-task="${t.id}">
                <span>${t.label}</span>
                <span>${t.done ? '✅ Done' : started ? 'Tap to Complete' : 'Pending'}</span>
              </div>`
            )
            .join('')}
        </div>
        ${
          !started
            ? `<button class="btn-3d btn-red" id="btn-imp-start" style="margin-top:auto">START</button>`
            : `<button class="btn-3d btn-gold" id="btn-imp-vote" style="margin-top:auto">EJECT RED IMPOSTOR</button>`
        }
      </div>`;

    document.getElementById('btn-back').onclick = () => { sound.click(); renderModes(); };
    if (!started) {
      document.getElementById('btn-imp-start').onclick = () => {
        sound.click();
        started = true;
        draw();
      };
    } else {
      uiRoot.querySelectorAll('.task-item').forEach((el) => {
        el.onclick = () => {
          const item = tasks.find((t) => t.id === el.dataset.task);
          if (item && !item.done) {
            item.done = true;
            sound.coin();
            draw();
          }
        };
      });
      document.getElementById('btn-imp-vote').onclick = () => {
        sound.victory();
        addReward(state, { coins: 500, xp: 50, trophies: 300 });
        recordMatchProgress(state, true);
        renderVictory({ rank: 1, coins: 500, xp: 50, won: true });
      };
    }
  };
  draw();
}

// 6. CHARACTER CUSTOMIZATION
function renderCharacter() {
  engine.showCharacterScene(state);
  const items = activeCharTab === 'Skins' ? SKINS : activeCharTab === 'Hats' ? HATS : EFFECTS;
  const activeId =
    activeCharTab === 'Skins'
      ? state.currentSkin
      : activeCharTab === 'Hats'
      ? state.currentHat
      : state.currentEffect;

  uiRoot.innerHTML = `
    <div class="screen" style="background:linear-gradient(180deg, rgba(16,18,58,0.65) 0%, rgba(15,10,45,0.2) 55%, rgba(16,10,50,0.92) 100%)">
      <div class="header-bar">
        <button class="icon-btn" id="btn-back">←</button>
        <div class="header-title">CHARACTER</div>
        <div class="pill">💎 ${state.gems}</div>
      </div>
      <div class="char-stage">
        <div class="char-thumbs">
          ${CHARACTERS.slice(0, 5)
            .map(
              (c) => `
              <div class="char-thumb ${state.currentCharacter === c.id ? 'selected' : ''}" data-char="${c.id}">
                ${characterPortraitSvg(c.id, 56)}
              </div>`
            )
            .join('')}
        </div>
      </div>
      <div class="tabs" style="margin-top:10px">
        ${['Skins', 'Hats', 'Effects']
          .map((t) => `<button class="tab-btn ${activeCharTab === t ? 'active' : ''}" data-tab="${t}">${t}</button>`)
          .join('')}
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        ${items
          .map(
            (it) => `
            <button class="tab-btn ${activeId === it.id ? 'active-blue' : ''}" data-opt="${it.id}">
              ${it.name}
            </button>`
          )
          .join('')}
      </div>
      <button class="btn-3d btn-purple" id="btn-equip">Equip</button>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  uiRoot.querySelectorAll('.char-thumb').forEach((el) => {
    el.onclick = () => {
      sound.click();
      state.currentCharacter = el.dataset.char;
      saveState(state);
      renderCharacter();
    };
  });
  uiRoot.querySelectorAll('[data-tab]').forEach((el) => {
    el.onclick = () => {
      sound.click();
      activeCharTab = el.dataset.tab;
      renderCharacter();
    };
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
    <div class="screen screen-solid">
      <div class="header-bar">
        <button class="icon-btn" id="btn-back">←</button>
        <div class="header-title">SHOP</div>
        <div class="pill">🪙 ${state.coins.toLocaleString()}</div>
      </div>
      <div class="tabs">
        ${['Characters', 'Skins', 'Items']
          .map((t) => `<button class="tab-btn ${activeShopTab === t ? 'active' : ''}" data-tab="${t}">${t}</button>`)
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
                    ${characterPortraitSvg(c.id, 66)}
                    <div style="font-size:12px;font-weight:900">${c.name}</div>
                    <div class="shop-price">${owned ? 'Owned' : `🪙 ${c.price}`}</div>
                  </div>`;
                })
                .join('')
            : activeShopTab === 'Skins'
            ? SKINS.map(
                (s) => `
                <div class="shop-card ${state.unlockedSkins.includes(s.id) ? 'owned' : ''}" data-skin="${s.id}">
                  <div style="width:62px;height:62px;border-radius:14px;background:${s.armor};border:3px solid ${s.trim}"></div>
                  <div style="font-size:12px;font-weight:900">${s.name}</div>
                  <div class="shop-price">${state.unlockedSkins.includes(s.id) ? 'Owned' : `💎 ${s.price}`}</div>
                </div>`
              ).join('')
            : `<div class="shop-card" data-pack="coins"><div style="font-size:40px">💰</div><div style="font-size:12px;font-weight:900">Coin Pouch</div><div class="shop-price">💎 25</div></div>
               <div class="shop-card" data-pack="xp"><div style="font-size:40px">⚡</div><div style="font-size:12px;font-weight:900">XP Boost</div><div class="shop-price">🪙 400</div></div>
               <div class="shop-card" data-pack="vip"><div style="font-size:40px">👑</div><div style="font-size:12px;font-weight:900">No Ads</div><div class="shop-price">💎 150</div></div>`
        }
      </div>
      <div class="ad-banner">
        <div>
          <div style="font-family:Fredoka,sans-serif;font-size:19px;text-shadow:0 2px 0 rgba(0,0,0,0.3)">Get 1000 Coins</div>
          <div style="font-size:11px;font-weight:800;opacity:0.9">AdMob Rewarded (${ADMOB_CONFIG.rewardedId.split('/')[1]})</div>
        </div>
        <button class="btn-3d btn-blue" id="btn-watch-ad" style="font-size:15px;padding:9px 14px">Watch Ad ▶</button>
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
        return;
      }
      if (state.coins >= c.price) {
        state.coins -= c.price;
        state.unlockedCharacters.push(c.id);
        state.currentCharacter = c.id;
        saveState(state);
        sound.coin();
        renderShop();
      } else {
        showModal('Need More Coins', `You need 🪙 ${c.price} to unlock ${c.name}. Watch an ad or play a match!`);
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
    showModal('Reward Granted!', `Thanks for watching! <b>+1,000 Coins</b> added to your balance.`, 'Awesome!', renderShop);
  };
}

// 8. MISSIONS
function renderMissions() {
  engine.showMenuScene(state);
  const canClaimAny = state.missions.some((m) => !m.claimed && m.progress >= m.target);
  uiRoot.innerHTML = `
    <div class="screen screen-solid">
      <div class="header-bar">
        <button class="icon-btn" id="btn-back">←</button>
        <div class="header-title">MISSIONS</div>
        <div class="pill">🪙 ${state.coins.toLocaleString()}</div>
      </div>
      <div style="flex:1;overflow-y:auto">
        ${state.missions
          .map((m) => {
            const pct = Math.round((m.progress / m.target) * 100);
            const ready = !m.claimed && m.progress >= m.target;
            return `
            <div class="mission-card">
              <div class="mission-top">
                <div>
                  <div style="font-size:15px;font-weight:900;color:#fde047">${m.icon} ${m.category}</div>
                  <div style="font-size:13px;font-weight:800;color:#e2e8f0">${m.title}</div>
                </div>
                <div class="pill">🪙 ${m.rewardCoins >= 1000 ? `${m.rewardCoins / 1000}K` : m.rewardCoins}</div>
              </div>
              <div class="mission-bar-row">
                <div class="mission-track">
                  <div class="mission-fill" style="width:${pct}%"></div>
                  <div class="mission-val">${m.progress}/${m.target}</div>
                </div>
                <button class="btn-3d ${ready ? 'btn-green' : 'btn-blue'}" data-m="${m.id}" style="font-size:13px;padding:6px 12px;border-radius:12px">
                  ${m.claimed ? 'Claimed' : ready ? 'Claim' : 'Go'}
                </button>
              </div>
            </div>`;
          })
          .join('')}
      </div>
      <button class="btn-3d btn-green" id="btn-claim-all" style="margin-top:8px">🎁 Claim All</button>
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
      if (!m.claimed && (m.progress >= m.target || canClaimAny === false)) {
        if (m.progress >= m.target) {
          m.claimed = true;
          total += m.rewardCoins;
        }
      }
    });
    if (total > 0) {
      addReward(state, { coins: total });
      sound.victory();
      renderMissions();
    } else {
      showModal('Keep Playing!', 'Complete any mission bar to claim its coin reward.');
    }
  };
}

// 9. LEADERBOARD
async function renderLeaderboard() {
  engine.showMenuScene(state);
  if (!remoteLb) {
    remoteLb = await fetchRemoteLeaderboard();
  }

  const baseList =
    activeLbTab === 'Global'
      ? DEFAULT_LEADERBOARD
      : DEFAULT_LEADERBOARD.slice(0, 3);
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
    <div class="screen screen-solid">
      <div class="header-bar">
        <button class="icon-btn" id="btn-back">←</button>
        <div class="header-title">LEADERBOARD</div>
        <div class="pill">⭐ ${(state.trophies / 1000).toFixed(0)}K</div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${activeLbTab === 'Global' ? 'active-blue' : ''}" id="lb-global">Global</button>
        <button class="tab-btn ${activeLbTab === 'Friends' ? 'active-blue' : ''}" id="lb-friends">Friends</button>
      </div>
      <div style="flex:1;overflow-y:auto">
        ${visible
          .map(
            (r, i) => `
            <div class="lb-row">
              <div style="display:flex;align-items:center;gap:10px">
                <span style="width:20px;font-weight:900;color:${i < 3 ? '#fde047' : '#fff'}">${i + 1}</span>
                <div class="player-avatar-mini" style="width:32px;height:32px">${characterPortraitSvg(r.avatar, 32)}</div>
                <span style="font-weight:900">${r.name}</span>
              </div>
              <span style="font-weight:900;color:#fde047">⭐ ${Math.round(r.trophies / 1000)}K</span>
            </div>`
          )
          .join('')}
        <div class="lb-row you">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="width:20px;font-weight:900">6</span>
            <div class="player-avatar-mini" style="width:32px;height:32px">${characterPortraitSvg(state.currentCharacter, 32)}</div>
            <span style="font-weight:900">You (${state.displayName})</span>
          </div>
          <span style="font-weight:900">⭐ ${Math.round(state.trophies / 1000)}K</span>
        </div>
      </div>
      <button class="btn-3d btn-blue" id="btn-see-more" style="font-size:15px;padding:10px">${showMoreLb ? 'Show Less ▲' : 'See More ▼'}</button>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('lb-global').onclick = () => { sound.click(); activeLbTab = 'Global'; renderLeaderboard(); };
  document.getElementById('lb-friends').onclick = () => { sound.click(); activeLbTab = 'Friends'; renderLeaderboard(); };
  document.getElementById('btn-see-more').onclick = () => { sound.click(); showMoreLb = !showMoreLb; renderLeaderboard(); };
}

// 10. SETTINGS
function renderSettings() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-solid">
      <div class="header-bar">
        <button class="icon-btn" id="btn-back">←</button>
        <div class="header-title">SETTINGS</div>
        <div style="width:36px"></div>
      </div>
      <div class="setting-row">
        <span>🎵 Music</span>
        <button class="toggle ${state.settings.music ? 'on' : ''}" id="tog-music"></button>
      </div>
      <div class="setting-row">
        <span>🔊 SFX</span>
        <button class="toggle ${state.settings.sfx ? 'on' : ''}" id="tog-sfx"></button>
      </div>
      <div class="setting-row">
        <span>✨ Graphics Quality</span>
        <select class="select-pill" id="sel-qual">
          ${['Low', 'Medium', 'High'].map((q) => `<option ${state.settings.quality === q ? 'selected' : ''}>${q}</option>`).join('')}
        </select>
      </div>
      <div class="setting-row">
        <span>🌐 Language</span>
        <select class="select-pill" id="sel-lang">
          ${['English', 'Español', 'Français', 'Deutsch'].map((l) => `<option ${state.settings.language === l ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="setting-row" id="row-priv" style="cursor:pointer"><span>Privacy Policy</span><span>›</span></div>
      <div class="setting-row" id="row-terms" style="cursor:pointer"><span>Terms of Service</span><span>›</span></div>
      <div class="setting-row" id="row-about" style="cursor:pointer"><span>About CHAOSVERSE</span><span>›</span></div>
      <button class="btn-3d btn-red" id="btn-logout" style="margin-top:auto">Logout</button>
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
    showModal('Privacy Policy', `Package: <code>${ADMOB_CONFIG.packageName}</code><br/>Firebase Project: <code>${firebaseStatus.projectId}</code><br/>Analytics & AdMob consent are managed per GDPR/UMP guidelines.`);
  document.getElementById('row-terms').onclick = () =>
    showModal('Terms of Service', 'CHAOSVERSE original 3D island game. Fair play & anti-cheat rules apply.');
  document.getElementById('row-about').onclick = () =>
    showModal('About CHAOSVERSE', `Version 0.1.0<br/>Android Target: API 34 (Android 14 / 13+)<br/>AdMob App ID: <code>${ADMOB_CONFIG.appId}</code>`);
  document.getElementById('btn-logout').onclick = () => {
    localStorage.clear();
    location.reload();
  };
}

// 11. VICTORY SCREEN
function renderVictory({ rank, coins, xp, won }) {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen victory-wrap">
      <div style="font-size:66px;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.5))">👑</div>
      <div class="victory-title">${won ? 'VICTORY!' : 'MATCH OVER!'}</div>
      <div style="font-family:Fredoka,sans-serif;font-size:28px;margin-bottom:14px">Rank #${rank}</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:28px;font-size:24px;font-weight:900">
        <div>🪙 +${coins}</div>
        <div>⭐ +${xp}</div>
      </div>
      <button class="btn-3d btn-gold" id="btn-cont" style="width:72%">Continue</button>
    </div>`;

  document.getElementById('btn-cont').onclick = () => {
    sound.click();
    renderMainMenu();
  };
}

initFirebaseServices();
renderSplash();
