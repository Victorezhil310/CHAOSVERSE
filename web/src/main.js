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

function showModal(title, bodyHtml, btnLabel = 'Continue', onClose = null) {
  modalRoot.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-card">
        <h2 style="margin:0 0 8px;font-family:Cinzel,serif;color:#f6e29c;letter-spacing:1px">${title}</h2>
        <div style="font-size:13px;line-height:1.55;color:#cbd5e1;margin-bottom:14px">${bodyHtml}</div>
        <button class="btn-mythic btn-silver" id="modal-ok" style="width:100%;font-size:14px;padding:10px">${btnLabel}</button>
      </div>
    </div>`;
  document.getElementById('modal-ok').onclick = () => {
    sound.click();
    modalRoot.innerHTML = '';
    onClose?.();
  };
}

function topUtilityHtml() {
  return `
    <div class="top-utility">
      <div class="hero-badge">
        <div class="avatar-frame">${characterPortraitSvg(state.currentCharacter, 34)}</div>
        <div>
          <div style="font-weight:800;font-size:12px">${state.displayName}</div>
          <div style="font-size:10px;color:#f6e29c;font-weight:700">Lv.${state.level} • 🪙 ${state.coins.toLocaleString()}</div>
        </div>
      </div>
      <div class="util-icons">
        <button class="glass-icon-btn" id="util-missions" title="Missions">📜</button>
        <button class="glass-icon-btn" id="util-rank" title="Leaderboard">🏆</button>
        <button class="glass-icon-btn" id="util-gear" title="Settings">⚙️</button>
      </div>
    </div>`;
}

function bindTopUtility() {
  const m = document.getElementById('util-missions');
  const r = document.getElementById('util-rank');
  const g = document.getElementById('util-gear');
  if (m) m.onclick = () => { sound.click(); renderMissions(); };
  if (r) r.onclick = () => { sound.click(); renderLeaderboard(); };
  if (g) g.onclick = () => { sound.click(); renderSettings(); };
}

function renderSplash() {
  engine.showMenuScene(state);
  let pct = 18;
  uiRoot.innerHTML = `
    <div class="screen screen-sky">
      <div class="crest-wrap" style="margin-top:34px">
        ${crownLogoSvg()}
        <div class="crest-sub">PLAY • EXPLORE • SURVIVE</div>
      </div>
      <div style="margin-top:auto;padding-bottom:28px;text-align:center">
        <div id="load-label" style="font-family:Cinzel,serif;font-size:13px;letter-spacing:1.4px;color:#f6e29c">LOADING REALM... ${pct}%</div>
        <div class="progress-track"><div class="progress-fill" id="load-fill" style="width:${pct}%"></div></div>
      </div>
    </div>`;

  const timer = setInterval(() => {
    pct = Math.min(100, pct + 16);
    const lbl = document.getElementById('load-label');
    const fill = document.getElementById('load-fill');
    if (lbl) lbl.textContent = `LOADING REALM... ${pct}%`;
    if (fill) fill.style.width = `${pct}%`;
    if (pct >= 100) {
      clearInterval(timer);
      renderMainMenu();
    }
  }, 130);
}

function renderMainMenu() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-sky">
      ${topUtilityHtml()}
      <div class="crest-wrap">
        ${crownLogoSvg()}
        <div class="crest-sub">MYTHIC CEL-SHADED EDITION</div>
      </div>
      <div class="home-actions">
        <button class="btn-mythic btn-silver" id="btn-play">PLAY</button>
        <div class="home-sub-row">
          <button class="btn-mythic btn-dark-glass" id="btn-multi" style="font-size:12px;padding:10px">MULTIPLAYER</button>
          <button class="btn-mythic btn-cyan-glass" id="btn-offline" style="font-size:12px;padding:10px">OFFLINE</button>
        </div>
      </div>
      <div class="mythic-dock">
        <button class="dock-item" data-nav="shop"><span>🏪</span>Shop</button>
        <button class="dock-item" data-nav="char"><span>⚔️</span>Heroes</button>
        <button class="dock-item" data-nav="missions"><span>📜</span>Quests</button>
        <button class="dock-item" data-nav="lb"><span>🏆</span>Ranks</button>
        <button class="dock-item" data-nav="settings"><span>⚙️</span>Config</button>
      </div>
    </div>`;

  bindTopUtility();
  document.getElementById('btn-play').onclick = () => {
    sound.click();
    sound.startMusic();
    renderModes();
  };
  document.getElementById('btn-multi').onclick = () => {
    sound.click();
    showModal(
      'MULTIPLAYER REALM',
      `Firebase Project: <b>${firebaseStatus.projectId}</b><br/>Auth UID: <code>${firebaseStatus.authUid || 'offline-guest'}</code><br/><br/>No dedicated socket server is hosted yet; launching 20-player Chaos Island arena with AI guardians.`,
      'Enter Arena',
      () => startPlayMode('chaos_island')
    );
  };
  document.getElementById('btn-offline').onclick = () => {
    sound.click();
    sound.startMusic();
    startPlayMode('chaos_island');
  };
  uiRoot.querySelectorAll('.dock-item').forEach((btn) => {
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

function renderModes() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-frosted">
      <div class="mythic-banner">
        <button class="glass-icon-btn" id="btn-back">←</button>
        <div class="banner-plate">SELECT MODE</div>
        <button class="glass-icon-btn" id="btn-home">⌂</button>
      </div>
      <div class="modes-list">
        ${GAME_MODES.map(
          (m) => `
          <button class="mode-card" data-mode="${m.id}">
            <div style="display:flex;align-items:center;gap:12px">
              <div class="mode-emblem" style="background:${m.gradient}">${m.badge}</div>
              <div>
                <div style="font-family:Cinzel,serif;font-size:15px;font-weight:700;color:#f6e29c">${m.title}</div>
                <div style="font-size:12px;color:#cbd5e1">${m.desc}</div>
              </div>
            </div>
            <span style="color:#f6e29c;font-size:18px">›</span>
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

function startPlayMode(modeId) {
  trackEvent('match_start', { mode: modeId });
  uiRoot.innerHTML = `
    <div class="screen" style="background:transparent">
      <div class="hud-top">
        <div class="hud-hero-bar">
          <div class="avatar-frame" style="border-radius:50%">${characterPortraitSvg(state.currentCharacter, 34)}</div>
          <div class="hp-wrap">
            <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800">
              <span>HP</span>
              <span id="hud-alive" style="color:#f6e29c">20/20</span>
            </div>
            <div class="hp-track"><div class="hp-fill" id="hud-hp-fill" style="width:100%"></div></div>
            <div id="hud-time" style="font-size:10px;color:#bae6fd;margin-top:2px">⏱ 01:24 • 🪙 0</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:flex-start">
          <canvas class="tactical-map" id="hud-minimap" width="84" height="84"></canvas>
          <button class="glass-icon-btn" id="hud-exit">✕</button>
        </div>
      </div>

      <div class="hud-controls">
        <div class="joystick" id="joy-zone"><div class="joystick-knob" id="joy-knob"></div></div>
        <div class="radial-pad">
          <button class="radial-btn radial-s1" id="btn-dash" title="Dash (E)">⚡</button>
          <button class="radial-btn radial-s2" id="btn-jump" title="Jump (Space)">▲</button>
          <button class="radial-btn radial-s3" id="btn-rune" title="Rune Surge (Q)">✦</button>
          <button class="radial-btn radial-main" id="btn-atk" title="Slash (Q)">⚔️</button>
        </div>
      </div>
    </div>`;

  const minimap = document.getElementById('hud-minimap');
  document.getElementById('hud-exit').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('btn-jump').onclick = () => engine.triggerJump();
  document.getElementById('btn-dash').onclick = () => engine.triggerDash();
  document.getElementById('btn-atk').onclick = () => engine.triggerAbility();
  document.getElementById('btn-rune').onclick = () => engine.triggerAbility();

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
    onHud: ({ alive, total, time, hp, coins }) => {
      const aEl = document.getElementById('hud-alive');
      const tEl = document.getElementById('hud-time');
      const hEl = document.getElementById('hud-hp-fill');
      if (aEl) aEl.textContent = `${alive}/${total}`;
      if (hEl) hEl.style.width = `${hp}%`;
      if (tEl) {
        const m = String(Math.floor(time / 60)).padStart(2, '0');
        const s = String(time % 60).padStart(2, '0');
        tEl.textContent = `⏱ ${m}:${s} • 🪙 ${coins}`;
      }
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
      <div class="screen screen-frosted">
        <div class="mythic-banner">
          <button class="glass-icon-btn" id="btn-back">←</button>
          <div class="banner-plate">MASKED REALM</div>
          <div style="width:34px"></div>
        </div>
        <div style="text-align:center;font-family:Cinzel,serif;color:#f6e29c;font-size:14px">Find the Impostor</div>
        <div style="text-align:center;margin:12px 0">
          <div style="font-size:38px;color:#f6e29c;font-weight:800">?</div>
          <div style="display:flex;justify-content:center;gap:14px;font-size:44px">
            <span>🛡️</span><span style="filter:drop-shadow(0 0 12px #ef4444)">👺</span><span>🧙</span>
          </div>
        </div>
        <div class="glass-panel">
          <div style="font-family:Cinzel,serif;font-size:14px;color:#f6e29c;margin-bottom:8px">QUEST TASKS</div>
          ${tasks
            .map(
              (t) => `
              <div class="setting-row" data-task="${t.id}" style="cursor:pointer;border-color:${t.done ? '#38bdf8' : 'rgba(212,175,55,0.35)'}">
                <span style="font-size:13px">${t.label}</span>
                <span style="font-size:12px;color:${t.done ? '#5eead4' : '#f6e29c'}">${t.done ? '✓ Complete' : started ? 'Tap' : 'Pending'}</span>
              </div>`
            )
            .join('')}
        </div>
        <button class="btn-mythic ${started ? 'btn-silver' : 'btn-crimson'}" id="btn-imp" style="margin-top:auto">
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
        renderVictory({ rank: 1, coins: 500, xp: 50, won: true });
      };
    }
  };
  draw();
}

// CHARACTER SELECT (Concept 4 Middle Screen: Rune Pedestal + Right Stats/Skills + Portrait Strip + DEPLOY)
function renderCharacter() {
  engine.showCharacterScene(state);
  const charIdx = CHARACTERS.findIndex((c) => c.id === state.currentCharacter);
  const atkPct = 65 + (charIdx >= 0 ? charIdx * 5 : 0);
  const spdPct = 70 + (charIdx >= 0 ? (charIdx % 3) * 8 : 0);
  const items = activeCharTab === 'Skins' ? SKINS : activeCharTab === 'Hats' ? HATS : EFFECTS;
  const activeId =
    activeCharTab === 'Skins' ? state.currentSkin : activeCharTab === 'Hats' ? state.currentHat : state.currentEffect;

  uiRoot.innerHTML = `
    <div class="screen" style="background:linear-gradient(180deg, rgba(16,26,48,0.45) 0%, rgba(16,26,48,0.05) 50%, rgba(11,17,34,0.92) 100%)">
      <div class="mythic-banner">
        <button class="glass-icon-btn" id="btn-back">←</button>
        <div class="banner-plate">CHARACTER SELECT</div>
        <div class="rune-pill">💎 ${state.gems}</div>
      </div>

      <div class="char-layout">
        <div class="stats-card">
          <div class="stats-heading">STATS</div>
          <div class="stat-line"><span class="stat-label">HP</span><div class="stat-track"><div class="stat-fill" style="width:82%"></div></div></div>
          <div class="stat-line"><span class="stat-label">ATK</span><div class="stat-track"><div class="stat-fill" style="width:${atkPct}%"></div></div></div>
          <div class="stat-line"><span class="stat-label">DEF</span><div class="stat-track"><div class="stat-fill" style="width:68%"></div></div></div>
          <div class="stat-line"><span class="stat-label">SPD</span><div class="stat-track"><div class="stat-fill" style="width:${spdPct}%"></div></div></div>
          <div class="stat-line"><span class="stat-label">CRT</span><div class="stat-track"><div class="stat-fill" style="width:58%"></div></div></div>
          <div class="stats-heading" style="margin-top:10px;margin-bottom:4px">SKILLS</div>
          <div class="skill-dots">
            <div class="skill-orb">⚔️</div>
            <div class="skill-orb">⚡</div>
            <div class="skill-orb">✦</div>
          </div>
        </div>
      </div>

      <div class="tabs" style="margin-top:6px">
        ${['Skins', 'Hats', 'Effects']
          .map((t) => `<button class="tab-btn ${activeCharTab === t ? 'active' : ''}" data-tab="${t}">${t}</button>`)
          .join('')}
      </div>
      <div class="tabs" style="margin-bottom:6px">
        ${items
          .map((it) => `<button class="tab-btn ${activeId === it.id ? 'active' : ''}" data-opt="${it.id}">${it.name}</button>`)
          .join('')}
      </div>

      <div class="portrait-strip">
        ${CHARACTERS.map(
          (c) => `
          <div class="portrait-card ${state.currentCharacter === c.id ? 'selected' : ''}" data-char="${c.id}">
            ${characterPortraitSvg(c.id, 78)}
          </div>`
        ).join('')}
      </div>

      <button class="btn-mythic btn-silver" id="btn-deploy">DEPLOY</button>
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
  document.getElementById('btn-deploy').onclick = () => {
    sound.coin();
    saveState(state);
    startPlayMode('chaos_island');
  };
}

function renderShop() {
  engine.showMenuScene(state);
  const shopChars = CHARACTERS.filter((c) => c.price > 0);
  uiRoot.innerHTML = `
    <div class="screen screen-frosted">
      <div class="mythic-banner">
        <button class="glass-icon-btn" id="btn-back">←</button>
        <div class="banner-plate">ARMORY & SHOP</div>
        <div class="rune-pill">🪙 ${state.coins.toLocaleString()}</div>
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
                    ${characterPortraitSvg(c.id, 62)}
                    <div style="font-size:11px;font-weight:700">${c.name}</div>
                    <div class="shop-price">${owned ? 'Owned' : `🪙 ${c.price}`}</div>
                  </div>`;
                })
                .join('')
            : activeShopTab === 'Skins'
            ? SKINS.map(
                (s) => `
                <div class="shop-card ${state.unlockedSkins.includes(s.id) ? 'owned' : ''}" data-skin="${s.id}">
                  <div style="width:58px;height:58px;border-radius:10px;background:${s.armor};border:2px solid ${s.trim}"></div>
                  <div style="font-size:11px;font-weight:700">${s.name}</div>
                  <div class="shop-price">${state.unlockedSkins.includes(s.id) ? 'Owned' : `💎 ${s.price}`}</div>
                </div>`
              ).join('')
            : `<div class="shop-card"><div style="font-size:36px">💰</div><div style="font-size:11px">Coin Pouch</div><div class="shop-price">💎 25</div></div>
               <div class="shop-card"><div style="font-size:36px">⚡</div><div style="font-size:11px">Rune Boost</div><div class="shop-price">🪙 400</div></div>
               <div class="shop-card"><div style="font-size:36px">👑</div><div style="font-size:11px">Royal Pass</div><div class="shop-price">💎 150</div></div>`
        }
      </div>
      <div class="glass-panel" style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;border-color:rgba(56,189,248,0.6)">
        <div>
          <div style="font-family:Cinzel,serif;font-size:14px;color:#f6e29c">Get 1,000 Coins</div>
          <div style="font-size:11px;color:#cbd5e1">AdMob Rewarded (${ADMOB_CONFIG.rewardedId.split('/')[1]})</div>
        </div>
        <button class="btn-mythic btn-cyan-glass" id="btn-watch-ad" style="font-size:12px;padding:8px 12px">Watch Ad ▶</button>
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
        showModal('Hero Equipped', `${c.name} is now ready for battle.`);
      } else if (state.coins >= c.price) {
        state.coins -= c.price;
        state.unlockedCharacters.push(c.id);
        state.currentCharacter = c.id;
        saveState(state);
        sound.coin();
        renderShop();
      } else {
        showModal('Insufficient Gold', `You need 🪙 ${c.price} to recruit ${c.name}.`);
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
        showModal('Armor Equipped', `${s.name} equipped.`);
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
    showModal('Reward Granted', '<b>+1,000 Coins</b> added to your treasury.', 'Claim', renderShop);
  };
}

function renderMissions() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-frosted">
      <div class="mythic-banner">
        <button class="glass-icon-btn" id="btn-back">←</button>
        <div class="banner-plate">QUESTS</div>
        <div class="rune-pill">🪙 ${state.coins.toLocaleString()}</div>
      </div>
      <div style="flex:1;overflow-y:auto">
        ${state.missions
          .map((m) => {
            const pct = Math.round((m.progress / m.target) * 100);
            const ready = !m.claimed && m.progress >= m.target;
            return `
            <div class="mission-card">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <div>
                  <div style="font-family:Cinzel,serif;font-size:13px;color:#f6e29c">${m.icon} ${m.category}</div>
                  <div style="font-size:13px;font-weight:700">${m.title}</div>
                </div>
                <div class="rune-pill">🪙 ${m.rewardCoins >= 1000 ? `${m.rewardCoins / 1000}K` : m.rewardCoins}</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px">
                <div class="stat-track" style="height:12px;flex:1"><div class="stat-fill" style="width:${pct}%"></div></div>
                <span style="font-size:11px;font-weight:700">${m.progress}/${m.target}</span>
                <button class="btn-mythic ${ready ? 'btn-silver' : 'btn-dark-glass'}" data-m="${m.id}" style="font-size:11px;padding:6px 10px">
                  ${m.claimed ? 'Done' : ready ? 'Claim' : 'Go'}
                </button>
              </div>
            </div>`;
          })
          .join('')}
      </div>
      <button class="btn-mythic btn-silver" id="btn-claim-all" style="margin-top:8px">CLAIM ALL</button>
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
    else showModal('Quests In Progress', 'Complete any quest bar to claim its gold reward.');
  };
}

async function renderLeaderboard() {
  engine.showMenuScene(state);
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
    <div class="screen screen-frosted">
      <div class="mythic-banner">
        <button class="glass-icon-btn" id="btn-back">←</button>
        <div class="banner-plate">RANKINGS</div>
        <div class="rune-pill">⭐ ${(state.trophies / 1000).toFixed(0)}K</div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${activeLbTab === 'Global' ? 'active' : ''}" id="lb-global">Global</button>
        <button class="tab-btn ${activeLbTab === 'Friends' ? 'active' : ''}" id="lb-friends">Friends</button>
      </div>
      <div style="flex:1;overflow-y:auto">
        ${visible
          .map(
            (r, i) => `
            <div class="lb-row">
              <div style="display:flex;align-items:center;gap:10px">
                <span style="width:18px;font-weight:800;color:${i < 3 ? '#f6e29c' : '#cbd5e1'}">${i + 1}</span>
                <div class="avatar-frame" style="width:30px;height:30px">${characterPortraitSvg(r.avatar, 30)}</div>
                <span style="font-weight:700;font-size:13px">${r.name}</span>
              </div>
              <span style="font-weight:800;font-size:13px;color:#f6e29c">⭐ ${Math.round(r.trophies / 1000)}K</span>
            </div>`
          )
          .join('')}
        <div class="lb-row you">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="width:18px;font-weight:800">6</span>
            <div class="avatar-frame" style="width:30px;height:30px">${characterPortraitSvg(state.currentCharacter, 30)}</div>
            <span style="font-weight:700;font-size:13px">You (${state.displayName})</span>
          </div>
          <span style="font-weight:800;font-size:13px;color:#f6e29c">⭐ ${Math.round(state.trophies / 1000)}K</span>
        </div>
      </div>
      <button class="btn-mythic btn-dark-glass" id="btn-see-more" style="font-size:13px;padding:10px">${showMoreLb ? 'Show Less ▲' : 'See More ▼'}</button>
    </div>`;

  document.getElementById('btn-back').onclick = () => { sound.click(); renderMainMenu(); };
  document.getElementById('lb-global').onclick = () => { sound.click(); activeLbTab = 'Global'; renderLeaderboard(); };
  document.getElementById('lb-friends').onclick = () => { sound.click(); activeLbTab = 'Friends'; renderLeaderboard(); };
  document.getElementById('btn-see-more').onclick = () => { sound.click(); showMoreLb = !showMoreLb; renderLeaderboard(); };
}

function renderSettings() {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-frosted">
      <div class="mythic-banner">
        <button class="glass-icon-btn" id="btn-back">←</button>
        <div class="banner-plate">SETTINGS</div>
        <div style="width:34px"></div>
      </div>
      <div class="setting-row"><span>🎵 Music</span><button class="toggle ${state.settings.music ? 'on' : ''}" id="tog-music"></button></div>
      <div class="setting-row"><span>🔊 Sound Effects</span><button class="toggle ${state.settings.sfx ? 'on' : ''}" id="tog-sfx"></button></div>
      <div class="setting-row">
        <span>✨ Graphics Quality</span>
        <select class="select-pill" id="sel-qual">${['Low', 'Medium', 'High'].map((q) => `<option ${state.settings.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select>
      </div>
      <div class="setting-row">
        <span>🌐 Language</span>
        <select class="select-pill" id="sel-lang">${['English', 'Español', 'Français', 'Deutsch'].map((l) => `<option ${state.settings.language === l ? 'selected' : ''}>${l}</option>`).join('')}</select>
      </div>
      <div class="setting-row" id="row-priv" style="cursor:pointer"><span>Privacy Policy</span><span>›</span></div>
      <div class="setting-row" id="row-terms" style="cursor:pointer"><span>Terms of Service</span><span>›</span></div>
      <div class="setting-row" id="row-about" style="cursor:pointer"><span>About CHAOSVERSE</span><span>›</span></div>
      <button class="btn-mythic btn-crimson" id="btn-logout" style="margin-top:auto">LOGOUT</button>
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
    showModal('Privacy Policy', `Package: <code>${ADMOB_CONFIG.packageName}</code><br/>Firebase Project: <code>${firebaseStatus.projectId}</code>`);
  document.getElementById('row-terms').onclick = () =>
    showModal('Terms of Service', 'CHAOSVERSE Mythic Cel-Shaded Adventure.');
  document.getElementById('row-about').onclick = () =>
    showModal('About CHAOSVERSE', `Version 0.1.0 • Style: Mythic Cel-Shaded Adventure<br/>AdMob App ID: <code>${ADMOB_CONFIG.appId}</code>`);
  document.getElementById('btn-logout').onclick = () => {
    localStorage.clear();
    location.reload();
  };
}

function renderVictory({ rank, coins, xp, won }) {
  engine.showMenuScene(state);
  uiRoot.innerHTML = `
    <div class="screen screen-frosted" style="align-items:center;justify-content:center;text-align:center">
      <div style="font-size:56px">👑</div>
      <div style="font-family:Cinzel,serif;font-size:36px;font-weight:800;color:#f6e29c;letter-spacing:2px">${won ? 'VICTORY' : 'DEFEATED'}</div>
      <div style="font-size:20px;font-weight:700;margin:6px 0 18px">Rank #${rank}</div>
      <div class="glass-panel" style="width:76%;margin-bottom:24px;font-size:20px;font-weight:800">
        <div>🪙 +${coins}</div>
        <div style="margin-top:6px">⭐ +${xp} XP</div>
      </div>
      <button class="btn-mythic btn-silver" id="btn-cont" style="width:72%">CONTINUE</button>
    </div>`;

  document.getElementById('btn-cont').onclick = () => { sound.click(); renderMainMenu(); };
}

initFirebaseServices();
renderSplash();
