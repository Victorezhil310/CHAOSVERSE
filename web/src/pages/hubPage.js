import { GAME_ICONS } from '../icons.js';
import { characterPortraitImg, crownLogoSvg } from '../avatars.js';
import { DAILY_REWARDS, TRACK_WORLDS, saveUserData } from '../layers/dataLayer.js';
import { audioLayer } from '../layers/audioLayer.js';

export function mountSplashPage({ uiRoot, engine, onDone }) {
  engine.setIdle();
  let pct = 20;
  uiRoot.innerHTML = `
    <div class="screen" style="background:#07133f">
      <img class="art-cover" src="./assets/splash_art.jpg" alt="Chaosverse Splash" />
      <div class="z-top anim-bob" style="text-align:center;margin-top:16px">
        ${crownLogoSvg('splash')}
        <div style="margin-top:-4px;font-size:13px;font-weight:900;letter-spacing:2.4px;color:#fff;text-shadow:0 2px 6px #000">RUN • DODGE • CONQUER</div>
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
      onDone();
    }
  }, 110);
}

export function mountMainHubPage({
  uiRoot,
  modalRoot,
  engine,
  user,
  showToast,
  onStartRun,
  onOpenTracks,
  onOpenHeroes,
  onOpenShop,
  onOpenMissions,
  onOpenRanking,
  onOpenSettings
}) {
  engine.showMenuRunner(user);
  const world = TRACK_WORLDS.find((w) => w.id === user.selectedWorld) || TRACK_WORLDS[0];

  uiRoot.innerHTML = `
    <div class="screen screen-backdrop-dim anim-pop">
      <div class="top-bar z-top">
        <div class="user-chip">
          <div class="avatar-sq">${characterPortraitImg(user.selectedRunner)}</div>
          <div>
            <div style="font-weight:900;font-size:14px;line-height:1.1">${user.displayName}</div>
            <div style="font-size:11px;color:#fde047;font-weight:900">Lv.${user.level} • Best ${user.bestDistance}m</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:7px">
          <div class="currency-pill">${GAME_ICONS.coin} ${user.coins.toLocaleString()}</div>
          <div class="currency-pill">${GAME_ICONS.gem} ${user.gems.toLocaleString()}</div>
          <button class="btn-circle-blue" id="hub-gear" title="Settings">${GAME_ICONS.gear}</button>
        </div>
      </div>

      <div class="trend-strip z-top">
        <button class="trend-chip" id="hub-daily">${GAME_ICONS.gift} Daily Bonus</button>
        <button class="trend-chip" id="hub-world">${world.name}</button>
        <button class="trend-chip" id="hub-up">${GAME_ICONS.dash} Upgrades</button>
      </div>

      <div class="menu-center z-top">
        <div class="anim-bob" style="margin-bottom:auto;margin-top:8px">
          ${crownLogoSvg('menu')}
        </div>
        <button class="btn-candy btn-yellow" id="hub-run">${GAME_ICONS.play} TAP TO RUN</button>
        <button class="btn-candy btn-blue" id="hub-tracks">${GAME_ICONS.crown} RUN WORLDS</button>
        <button class="btn-candy btn-green" id="hub-heroes">${GAME_ICONS.heroes} HERO RUNNERS</button>
      </div>

      <div class="bottom-nav z-top">
        <button class="nav-btn" data-nav="shop">${GAME_ICONS.shop}<span>Shop</span></button>
        <button class="nav-btn" data-nav="heroes">${GAME_ICONS.heroes}<span>Runners</span></button>
        <button class="nav-btn" data-nav="missions">${GAME_ICONS.missions}<span>Missions</span></button>
        <button class="nav-btn" data-nav="ranking">${GAME_ICONS.ranking}<span>Ranking</span></button>
        <button class="nav-btn" data-nav="settings">${GAME_ICONS.more}<span>Settings</span></button>
      </div>
    </div>`;

  document.getElementById('hub-gear').onclick = () => { audioLayer.click(); onOpenSettings(); };
  document.getElementById('hub-run').onclick = () => { audioLayer.click(); audioLayer.startMusic(); onStartRun(); };
  document.getElementById('hub-tracks').onclick = () => { audioLayer.click(); onOpenTracks(); };
  document.getElementById('hub-heroes').onclick = () => { audioLayer.click(); onOpenHeroes(); };
  document.getElementById('hub-world').onclick = () => { audioLayer.click(); onOpenTracks(); };
  document.getElementById('hub-up').onclick = () => { audioLayer.click(); onOpenShop(); };

  document.getElementById('hub-daily').onclick = () => {
    audioLayer.click();
    const nextDay = Math.min(7, (user.dailyClaimedDay || 0) + 1);
    const canClaim = user.dailyClaimedDay < 7;
    modalRoot.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card">
          <h2 style="margin:0 0 6px;font-family:Fredoka,sans-serif;color:#fde047">7-DAY DAILY BONUS</h2>
          <div class="daily-grid">
            ${DAILY_REWARDS.map((d) => {
              const claimed = d.day <= user.dailyClaimedDay;
              const cur = d.day === nextDay && canClaim;
              return `
                <div class="daily-cell ${claimed ? 'claimed' : ''} ${cur ? 'current' : ''}">
                  <div>Day ${d.day}</div>
                  <div style="margin:4px 0">${d.coins > 0 ? GAME_ICONS.coin : GAME_ICONS.gem}</div>
                  <div>${claimed ? 'Claimed' : d.label}</div>
                </div>`;
            }).join('')}
          </div>
          <button class="btn-candy btn-green" id="claim-d" style="font-size:17px;padding:10px;margin-top:8px">
            ${canClaim ? `Claim Day ${nextDay}!` : 'All Claimed!'}
          </button>
          <button class="btn-candy btn-blue" id="close-d" style="font-size:14px;padding:8px;margin-top:8px">Close</button>
        </div>
      </div>`;
    document.getElementById('close-d').onclick = () => { audioLayer.click(); modalRoot.innerHTML = ''; };
    document.getElementById('claim-d').onclick = () => {
      if (!canClaim) { modalRoot.innerHTML = ''; return; }
      const rw = DAILY_REWARDS[nextDay - 1];
      user.dailyClaimedDay = nextDay;
      user.coins += rw.coins;
      user.gems += rw.gems;
      saveUserData(user);
      audioLayer.victory();
      modalRoot.innerHTML = '';
      showToast(`Claimed ${rw.label}!`);
      mountMainHubPage({ uiRoot, modalRoot, engine, user, showToast, onStartRun, onOpenTracks, onOpenHeroes, onOpenShop, onOpenMissions, onOpenRanking, onOpenSettings });
    };
  };

  uiRoot.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.onclick = () => {
      audioLayer.click();
      const target = btn.dataset.nav;
      if (target === 'shop') onOpenShop();
      else if (target === 'heroes') onOpenHeroes();
      else if (target === 'missions') onOpenMissions();
      else if (target === 'ranking') onOpenRanking();
      else onOpenSettings();
    };
  });
}
