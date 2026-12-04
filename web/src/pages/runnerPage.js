import { GAME_ICONS } from '../icons.js';
import { recordRunResult, saveUserData } from '../layers/dataLayer.js';
import { audioLayer } from '../layers/audioLayer.js';

export function mountRunnerPage({ uiRoot, engine, user, showToast, onExitHub, onGoShop }) {
  const startBest = user.highScore;

  uiRoot.innerHTML = `
    <div class="screen" style="background:transparent">
      <div class="hud-top">
        <div style="display:flex;flex-direction:column;gap:6px">
          <div class="hud-pill" id="run-score">${GAME_ICONS.star} 0</div>
          <div style="display:flex;gap:6px;align-items:center">
            <div class="hud-pill" id="run-dist">0 m</div>
            <div class="hud-pill" id="run-fps" style="border-color:#4ade80;color:#86efac">60 FPS</div>
          </div>
          <div class="hud-pill" id="run-biome" style="font-size:11px;border-color:#fbbf24;color:#fde047">Mystic Forest</div>
          <div id="run-buffs" style="display:flex;gap:5px;flex-wrap:wrap"></div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <div class="hud-pill" id="run-coins">${GAME_ICONS.coin} 0</div>
          <button class="btn-circle-blue" id="run-pause" title="Pause">II</button>
        </div>
      </div>

      <div style="margin-top:8px;font-size:12px;font-weight:800;text-shadow:0 2px 4px #000;opacity:0.9">
        Swipe or A/D: Lane • W/Space: Jump • S: Slide • F: Strike
      </div>

      <div class="hud-controls">
        <div style="display:flex;gap:10px">
          <button class="hud-act-btn" id="pad-left" style="position:static;width:58px;height:58px;font-size:22px">◀</button>
          <button class="hud-act-btn" id="pad-right" style="position:static;width:58px;height:58px;font-size:22px">▶</button>
        </div>
        <div style="display:flex;gap:10px;align-items:flex-end">
          <button class="hud-act-btn" id="pad-attack" title="Weapon Strike (F)" style="position:static;width:58px;height:58px;background:rgba(239,68,68,0.85);border-color:#fde047">${GAME_ICONS.sword}</button>
          <button class="hud-act-btn hud-act-dash" id="pad-slide" style="position:static;width:58px;height:58px;font-size:20px">▼</button>
          <button class="hud-act-btn hud-act-jump" id="pad-jump" style="position:static;width:64px;height:64px">${GAME_ICONS.jump}</button>
        </div>
      </div>
    </div>`;

  document.getElementById('pad-left').onclick = () => engine.moveLeft();
  document.getElementById('pad-right').onclick = () => engine.moveRight();
  document.getElementById('pad-jump').onclick = () => engine.jump();
  document.getElementById('pad-slide').onclick = () => engine.slide();
  document.getElementById('pad-attack').onclick = () => engine.attack();
  document.getElementById('run-pause').onclick = () => {
    audioLayer.click();
    engine.paused = !engine.paused;
    document.getElementById('run-pause').textContent = engine.paused ? '▶' : 'II';
  };

  engine.startRun(user, {
    onBanner: (msg) => showToast(msg),
    onHud: ({ distance, coins, score, fps, biomeName, magnet, shield, mult, jet }) => {
      const sEl = document.getElementById('run-score');
      const dEl = document.getElementById('run-dist');
      const fEl = document.getElementById('run-fps');
      const bmEl = document.getElementById('run-biome');
      const cEl = document.getElementById('run-coins');
      const bEl = document.getElementById('run-buffs');
      if (sEl) sEl.innerHTML = `${GAME_ICONS.star} ${score.toLocaleString()}`;
      if (dEl) dEl.textContent = `${distance} m`;
      if (fEl) fEl.textContent = `${fps} FPS`;
      if (bmEl && biomeName) bmEl.textContent = biomeName;
      if (cEl) cEl.innerHTML = `${GAME_ICONS.coin} ${coins}`;
      if (bEl) {
        const buffs = [];
        if (magnet > 0) buffs.push(`<span class="currency-pill" style="border-color:#ec4899">Magnet ${magnet}s</span>`);
        if (shield > 0) buffs.push(`<span class="currency-pill" style="border-color:#38bdf8">Shield ${shield}s</span>`);
        if (mult > 0) buffs.push(`<span class="currency-pill" style="border-color:#fbbf24">2x Gold ${mult}s</span>`);
        if (jet > 0) buffs.push(`<span class="currency-pill" style="border-color:#22c55e">Sky Jet ${jet}s</span>`);
        bEl.innerHTML = buffs.join('');
      }
    },
    onCrash: (stats) => {
      recordRunResult(user, stats);
      saveUserData(user);
      const isNewRecord = stats.score > startBest;
      mountSummaryPage({ uiRoot, user, stats, isNewRecord, engine, showToast, onExitHub, onGoShop });
    }
  });
}

function mountSummaryPage({ uiRoot, user, stats, isNewRecord, engine, showToast, onExitHub, onGoShop }) {
  engine.showMenuRunner(user);
  uiRoot.innerHTML = `
    <div class="screen victory-bg anim-pop" style="justify-content:center;text-align:center;position:relative;overflow:hidden">
      <div class="sunburst"></div>
      <div class="anim-bob z-top" style="transform:scale(2.1);margin-bottom:12px">${GAME_ICONS.crown}</div>
      <div class="victory-title z-top" style="font-size:46px">${isNewRecord ? 'NEW RECORD!' : 'RUN COMPLETE'}</div>
      <div class="z-top" style="font-family:Fredoka,sans-serif;font-size:28px;margin-bottom:14px">
        ${stats.distance} m • ${stats.score.toLocaleString()} PTS
      </div>
      <div class="z-top" style="background:rgba(8,18,52,0.88);border:2px solid #60a5fa;border-radius:18px;padding:14px 20px;margin-bottom:22px;display:flex;flex-direction:column;gap:8px;font-size:22px;font-weight:900">
        <div style="display:inline-flex;align-items:center;justify-content:center;gap:8px">${GAME_ICONS.coin} +${stats.coins} Coins</div>
        <div style="font-size:14px;color:#7dd3fc">Best Distance: ${user.bestDistance} m • High Score: ${user.highScore.toLocaleString()}</div>
      </div>
      <div class="z-top" style="width:100%;max-width:340px;display:flex;flex-direction:column;gap:10px">
        <button class="btn-candy btn-yellow" id="sum-retry">${GAME_ICONS.play} RUN AGAIN</button>
        <button class="btn-candy btn-blue" id="sum-shop" style="font-size:18px;padding:10px">${GAME_ICONS.shop} UPGRADES</button>
        <button class="btn-candy btn-green" id="sum-hub" style="font-size:18px;padding:10px">MAIN HUB</button>
      </div>
    </div>`;

  document.getElementById('sum-retry').onclick = () => {
    audioLayer.click();
    mountRunnerPage({ uiRoot, engine, user, showToast, onExitHub, onGoShop });
  };
  document.getElementById('sum-shop').onclick = () => { audioLayer.click(); onGoShop(); };
  document.getElementById('sum-hub').onclick = () => { audioLayer.click(); onExitHub(); };
}
