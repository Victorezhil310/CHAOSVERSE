import { GAME_ICONS } from '../icons.js';
import { characterPortraitImg } from '../avatars.js';
import {
  RUNNERS,
  TRACK_WORLDS,
  UPGRADE_DEFS,
  INITIAL_RANKING,
  saveUserData,
  resetUserData
} from '../layers/dataLayer.js';
import { audioLayer } from '../layers/audioLayer.js';

export function mountTracksPage({ uiRoot, engine, user, onBack, onStartRun }) {
  engine.showMenuRunner(user);
  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="trk-back">←</button>
          <div class="screen-title">RUN WORLDS</div>
          <div class="currency-pill">${user.bestDistance} m</div>
        </div>
        <div class="modes-list">
          ${TRACK_WORLDS.map((w) => {
            const unlocked = user.bestDistance >= w.unlockDist;
            const active = user.selectedWorld === w.id;
            return `
              <button class="mode-banner" data-world="${w.id}" style="background:linear-gradient(135deg, ${w.sky}, ${w.ground});opacity:${unlocked ? 1 : 0.68}">
                <div style="display:flex;align-items:center;gap:12px">
                  <div class="mode-banner-art">${GAME_ICONS[w.biome] || GAME_ICONS.crown}</div>
                  <div>
                    <div style="font-family:Fredoka,sans-serif;font-size:20px">${w.name}</div>
                    <div style="font-size:12px;font-weight:800">${active ? 'Selected Track' : unlocked ? 'Tap to Run Here' : `Run ${w.unlockDist}m to Unlock`}</div>
                  </div>
                </div>
                <div class="mode-arrow">${active ? '✓' : '›'}</div>
              </button>`;
          }).join('')}
        </div>
        <button class="btn-candy btn-yellow" id="trk-go" style="margin-top:10px">${GAME_ICONS.play} START RUN</button>
      </div>
    </div>`;

  document.getElementById('trk-back').onclick = () => { audioLayer.click(); onBack(); };
  document.getElementById('trk-go').onclick = () => { audioLayer.click(); onStartRun(); };
  uiRoot.querySelectorAll('[data-world]').forEach((btn) => {
    btn.onclick = () => {
      const w = TRACK_WORLDS.find((x) => x.id === btn.dataset.world);
      if (!w || user.bestDistance < w.unlockDist) return;
      audioLayer.coin();
      user.selectedWorld = w.id;
      saveUserData(user);
      mountTracksPage({ uiRoot, engine, user, onBack, onStartRun });
    };
  });
}

export function mountHeroesPage({ uiRoot, engine, user, showModal, onBack, onStartRun }) {
  engine.showHeroPreview(user);
  const active = RUNNERS.find((r) => r.id === user.selectedRunner) || RUNNERS[0];

  uiRoot.innerHTML = `
    <div class="screen anim-pop" style="background:transparent">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="hr-back">←</button>
          <div class="screen-title">RUNNERS</div>
          <div class="currency-pill">${GAME_ICONS.coin} ${user.coins.toLocaleString()}</div>
        </div>

        <div class="char-stage" style="background:transparent;border-color:rgba(96,165,250,0.5)">
          <div style="position:absolute;left:10px;bottom:10px;right:74px;background:rgba(8,18,52,0.88);border:1.5px solid #60a5fa;border-radius:14px;padding:10px 12px">
            <div style="font-weight:900;font-size:16px;color:#fde047">${active.name} • <span style="color:#7dd3fc">${active.title}</span></div>
            <div style="font-size:12px;color:#86efac;font-weight:800;margin-top:3px">Runner Perk: ${active.perk}</div>
          </div>
          <div class="char-side-stack">
            ${RUNNERS.slice(0, 5)
              .map(
                (r) => `
                <div class="char-side-card ${user.selectedRunner === r.id ? 'selected' : ''}" data-runner="${r.id}">
                  ${characterPortraitImg(r.id)}
                </div>`
              )
              .join('')}
          </div>
        </div>

        <button class="btn-candy btn-yellow" id="hr-run">${GAME_ICONS.play} RUN WITH ${active.name.toUpperCase()}</button>
      </div>
    </div>`;

  document.getElementById('hr-back').onclick = () => { audioLayer.click(); onBack(); };
  document.getElementById('hr-run').onclick = () => { audioLayer.click(); onStartRun(); };
  uiRoot.querySelectorAll('[data-runner]').forEach((el) => {
    el.onclick = () => {
      const r = RUNNERS.find((x) => x.id === el.dataset.runner);
      if (!r) return;
      if (user.unlockedRunners.includes(r.id)) {
        audioLayer.click();
        user.selectedRunner = r.id;
        saveUserData(user);
        mountHeroesPage({ uiRoot, engine, user, showModal, onBack, onStartRun });
      } else {
        showModal('Locked Runner', `Unlock <b>${r.name}</b> in the Shop for ${r.price.toLocaleString()} Coins.`);
      }
    };
  });
}

export function mountShopUpgradesPage({ uiRoot, engine, user, showModal, onBack }) {
  engine.showMenuRunner(user);
  let tab = 'Upgrades';

  const draw = () => {
    uiRoot.innerHTML = `
      <div class="screen screen-solid-royal anim-pop">
        <div class="screen-inner">
          <div class="screen-header">
            <button class="btn-circle-blue" id="sh-back">←</button>
            <div class="screen-title">SHOP & UPGRADES</div>
            <div class="currency-pill">${GAME_ICONS.coin} ${user.coins.toLocaleString()}</div>
          </div>
          <div class="tabs">
            <button class="tab-pill ${tab === 'Upgrades' ? 'active-orange' : ''}" id="tab-upg">Power-Ups</button>
            <button class="tab-pill ${tab === 'Runners' ? 'active-orange' : ''}" id="tab-run">Runners</button>
          </div>
          ${
            tab === 'Upgrades'
              ? `<div style="flex:1;overflow-y:auto">
                  ${UPGRADE_DEFS.map((u) => {
                    const lv = user.upgrades[u.id] || 1;
                    const maxed = lv >= u.maxLevel;
                    const cost = u.baseCost * lv;
                    return `
                    <div class="mission-card" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
                      <div>
                        <div style="font-size:15px;font-weight:900;color:#fde047">${u.name} (Lv.${lv}/${u.maxLevel})</div>
                        <div style="font-size:12px;color:#cbd5e1">${u.desc}</div>
                      </div>
                      <button class="btn-candy ${maxed ? 'btn-green' : 'btn-yellow'}" data-up="${u.id}" style="width:auto;font-size:13px;padding:7px 12px;border-radius:12px">
                        ${maxed ? 'MAX' : `${cost}`}
                      </button>
                    </div>`;
                  }).join('')}
                </div>`
              : `<div class="shop-grid">
                  ${RUNNERS.filter((r) => r.price > 0)
                    .map((r) => {
                      const owned = user.unlockedRunners.includes(r.id);
                      return `
                      <div class="shop-card ${owned ? 'owned' : ''}" data-buy="${r.id}">
                        <div class="shop-thumb">${characterPortraitImg(r.id)}</div>
                        <div style="font-size:11px;font-weight:900">${r.name}</div>
                        <div class="shop-price">${owned ? 'Owned' : `${GAME_ICONS.coin} ${r.price}`}</div>
                      </div>`;
                    })
                    .join('')}
                </div>`
          }
          <div class="ad-banner">
            <div style="display:flex;align-items:center;gap:10px">
              <div style="transform:scale(1.7);margin:0 4px">${GAME_ICONS.coin}</div>
              <div>
                <div style="font-family:Fredoka,sans-serif;font-size:20px;color:#fff;text-shadow:0 2px 0 #92400e">Get 1,000 Coins</div>
                <div style="font-size:11px;font-weight:900;color:#451a03">Bonus Runner Reward</div>
              </div>
            </div>
            <button class="btn-candy btn-blue" id="sh-bonus" style="width:auto;font-size:14px;padding:9px 14px;border-radius:14px">Watch Ad ▶</button>
          </div>
        </div>
      </div>`;

    document.getElementById('sh-back').onclick = () => { audioLayer.click(); onBack(); };
    document.getElementById('tab-upg').onclick = () => { audioLayer.click(); tab = 'Upgrades'; draw(); };
    document.getElementById('tab-run').onclick = () => { audioLayer.click(); tab = 'Runners'; draw(); };

    uiRoot.querySelectorAll('[data-up]').forEach((b) => {
      b.onclick = () => {
        const u = UPGRADE_DEFS.find((x) => x.id === b.dataset.up);
        const lv = user.upgrades[u.id] || 1;
        if (lv >= u.maxLevel) return;
        const cost = u.baseCost * lv;
        if (user.coins >= cost) {
          user.coins -= cost;
          user.upgrades[u.id] = lv + 1;
          saveUserData(user);
          audioLayer.powerup();
          draw();
        } else {
          showModal('Need More Coins', `You need ${cost} Coins to upgrade ${u.name}.`);
        }
      };
    });

    uiRoot.querySelectorAll('[data-buy]').forEach((el) => {
      el.onclick = () => {
        const r = RUNNERS.find((x) => x.id === el.dataset.buy);
        if (!r) return;
        if (user.unlockedRunners.includes(r.id)) {
          user.selectedRunner = r.id;
          saveUserData(user);
          showModal('Runner Selected', `${r.name} is ready to run!`);
        } else if (user.coins >= r.price) {
          user.coins -= r.price;
          user.unlockedRunners.push(r.id);
          user.selectedRunner = r.id;
          saveUserData(user);
          audioLayer.coin();
          draw();
        } else {
          showModal('Need More Coins', `You need ${r.price} Coins to unlock ${r.name}.`);
        }
      };
    });

    document.getElementById('sh-bonus').onclick = () => {
      user.coins += 1000;
      saveUserData(user);
      audioLayer.coin();
      showModal('Reward Granted!', '<b>+1,000 Coins</b> added to your balance!', 'Nice!', draw);
    };
  };
  draw();
}

export function mountMissionsPage({ uiRoot, engine, user, showModal, onBack, onStartRun }) {
  engine.showMenuRunner(user);
  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="ms-back">←</button>
          <div class="screen-title">MISSIONS</div>
          <div class="currency-pill">${GAME_ICONS.coin} ${user.coins.toLocaleString()}</div>
        </div>
        <div style="flex:1;overflow-y:auto">
          ${user.missions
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
                    ${m.claimed ? 'Done' : ready ? 'Claim' : 'Run'}
                  </button>
                </div>
                <div style="display:flex;align-items:center;gap:10px">
                  <div class="mission-track">
                    <div class="mission-fill" style="width:${pct}%"></div>
                    <div class="mission-txt">${m.progress}/${m.target}</div>
                  </div>
                  <div class="currency-pill">${GAME_ICONS.coin} ${m.rewardCoins}</div>
                </div>
              </div>`;
            })
            .join('')}
        </div>
        <button class="btn-candy btn-green" id="ms-claim-all">${GAME_ICONS.gift} Claim All</button>
      </div>
    </div>`;

  document.getElementById('ms-back').onclick = () => { audioLayer.click(); onBack(); };
  uiRoot.querySelectorAll('[data-m]').forEach((btn) => {
    btn.onclick = () => {
      const m = user.missions.find((x) => x.id === btn.dataset.m);
      if (!m) return;
      if (!m.claimed && m.progress >= m.target) {
        m.claimed = true;
        user.coins += m.rewardCoins;
        saveUserData(user);
        audioLayer.coin();
        mountMissionsPage({ uiRoot, engine, user, showModal, onBack, onStartRun });
      } else if (!m.claimed) {
        audioLayer.click();
        onStartRun();
      }
    };
  });
  document.getElementById('ms-claim-all').onclick = () => {
    let total = 0;
    user.missions.forEach((m) => {
      if (!m.claimed && m.progress >= m.target) { m.claimed = true; total += m.rewardCoins; }
    });
    if (total > 0) {
      user.coins += total;
      saveUserData(user);
      audioLayer.victory();
      mountMissionsPage({ uiRoot, engine, user, showModal, onBack, onStartRun });
    } else {
      showModal('Keep Running!', 'Finish any mission progress bar to claim your Coins.');
    }
  };
}

export function mountLeaderboardPage({ uiRoot, engine, user, onBack }) {
  engine.showMenuRunner(user);
  const rows = [...INITIAL_RANKING].sort((a, b) => b.score - a.score);
  const yourRank = rows.filter((r) => r.score > user.highScore).length + 1;

  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="lb-back">←</button>
          <div class="screen-title">LEADERBOARD</div>
          <div class="currency-pill">${user.bestDistance} m</div>
        </div>
        <div style="flex:1;overflow-y:auto">
          ${rows
            .map(
              (r, i) => `
              <div class="lb-row">
                <div style="display:flex;align-items:center;gap:9px">
                  <span style="width:22px;font-weight:900;font-size:16px">${i === 0 ? GAME_ICONS.ranking : i + 1}</span>
                  <div class="avatar-sq" style="width:34px;height:34px;border-radius:50%">${characterPortraitImg(r.avatar)}</div>
                  <span style="font-weight:900;font-size:15px">${r.name}</span>
                </div>
                <span style="font-weight:900;color:#fde047;display:inline-flex;align-items:center;gap:4px">${GAME_ICONS.star} ${Math.round(r.score / 1000)}K</span>
              </div>`
            )
            .join('')}
          <div class="lb-row you">
            <div style="display:flex;align-items:center;gap:9px">
              <span style="width:22px;font-weight:900;font-size:16px">${yourRank}</span>
              <div class="avatar-sq" style="width:34px;height:34px;border-radius:50%">${characterPortraitImg(user.selectedRunner)}</div>
              <span style="font-weight:900;font-size:15px">You (${user.displayName})</span>
            </div>
            <span style="font-weight:900;color:#fef08a;display:inline-flex;align-items:center;gap:4px">${GAME_ICONS.star} ${Math.round(user.highScore / 1000)}K</span>
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById('lb-back').onclick = () => { audioLayer.click(); onBack(); };
}

export function mountSettingsPage({ uiRoot, engine, user, onUserReset, onBack }) {
  engine.showMenuRunner(user);
  uiRoot.innerHTML = `
    <div class="screen screen-solid-royal anim-pop">
      <div class="screen-inner">
        <div class="screen-header">
          <button class="btn-circle-blue" id="st-back">←</button>
          <div class="screen-title">SETTINGS</div>
          <div style="width:38px"></div>
        </div>
        <div class="setting-row">
          <span>Runner Name</span>
          <input id="st-name" value="${user.displayName}" maxlength="14" class="select-pill" style="width:140px;text-align:right" />
        </div>
        <div class="setting-row"><span>Music</span><button class="toggle ${user.settings.music ? 'on' : ''}" id="st-music"></button></div>
        <div class="setting-row"><span>SFX</span><button class="toggle ${user.settings.sfx ? 'on' : ''}" id="st-sfx"></button></div>
        <div class="setting-row"><span>Voice Announcer</span><button class="toggle ${user.settings.voice !== false ? 'on' : ''}" id="st-voice"></button></div>
        <div class="setting-row">
          <span>Graphics Quality</span>
          <select class="select-pill" id="st-qual">${['Low', 'Medium', 'High'].map((q) => `<option ${user.settings.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select>
        </div>
        <div class="setting-row">
          <span>Language</span>
          <select class="select-pill" id="st-lang">${['English', 'Español', 'Français', 'Deutsch'].map((l) => `<option ${user.settings.language === l ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        <button class="btn-candy btn-red" id="st-reset" style="margin-top:auto">Reset My Progress</button>
      </div>
    </div>`;

  document.getElementById('st-back').onclick = () => { audioLayer.click(); onBack(); };
  document.getElementById('st-name').onchange = (e) => {
    const clean = e.target.value.trim() || 'TAJ KING';
    user.displayName = clean;
    saveUserData(user);
  };
  document.getElementById('st-music').onclick = () => {
    user.settings.music = !user.settings.music;
    audioLayer.setSettings(user.settings.music, user.settings.sfx, user.settings.voice !== false);
    saveUserData(user);
    mountSettingsPage({ uiRoot, engine, user, onUserReset, onBack });
  };
  document.getElementById('st-sfx').onclick = () => {
    user.settings.sfx = !user.settings.sfx;
    audioLayer.setSettings(user.settings.music, user.settings.sfx, user.settings.voice !== false);
    saveUserData(user);
    mountSettingsPage({ uiRoot, engine, user, onUserReset, onBack });
  };
  document.getElementById('st-voice').onclick = () => {
    user.settings.voice = !(user.settings.voice !== false);
    audioLayer.setSettings(user.settings.music, user.settings.sfx, user.settings.voice);
    saveUserData(user);
    mountSettingsPage({ uiRoot, engine, user, onUserReset, onBack });
  };
  document.getElementById('st-qual').onchange = (e) => {
    user.settings.quality = e.target.value;
    engine.setQuality(user.settings.quality);
    saveUserData(user);
  };
  document.getElementById('st-lang').onchange = (e) => {
    user.settings.language = e.target.value;
    saveUserData(user);
  };
  document.getElementById('st-reset').onclick = () => {
    const fresh = resetUserData();
    onUserReset(fresh);
  };
}
