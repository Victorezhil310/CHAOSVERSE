import './styles.css';
import { loadUserData } from './layers/dataLayer.js';
import { audioLayer } from './layers/audioLayer.js';
import { KingRunner3D } from './layers/runner3dLayer.js';
import { mountSplashPage, mountMainHubPage } from './pages/hubPage.js';
import { mountRunnerPage } from './pages/runnerPage.js';
import {
  mountTracksPage,
  mountHeroesPage,
  mountShopUpgradesPage,
  mountMissionsPage,
  mountLeaderboardPage,
  mountSettingsPage
} from './pages/metaPages.js';

const uiRoot = document.getElementById('ui-root');
const modalRoot = document.getElementById('modal-root');
const canvas3d = document.getElementById('bg-3d');

let user = loadUserData();
const engine = new KingRunner3D(canvas3d);
engine.setQuality(user.settings.quality);
audioLayer.setSettings(user.settings.music, user.settings.sfx, user.settings.voice ?? true);
engine.start();

function showToast(text) {
  const existing = document.getElementById('live-toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.id = 'live-toast';
  el.className = 'toast-banner';
  el.textContent = text;
  document.getElementById('app').appendChild(el);
  setTimeout(() => el.remove(), 2200);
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
    audioLayer.click();
    modalRoot.innerHTML = '';
    onClose?.();
  };
}

function goHub() {
  mountMainHubPage({
    uiRoot,
    modalRoot,
    engine,
    user,
    showToast,
    onStartRun: goRun,
    onOpenTracks: goTracks,
    onOpenHeroes: goHeroes,
    onOpenShop: goShop,
    onOpenMissions: goMissions,
    onOpenRanking: goRanking,
    onOpenSettings: goSettings
  });
}

function goRun() {
  mountRunnerPage({ uiRoot, engine, user, showToast, onExitHub: goHub, onGoShop: goShop });
}

function goTracks() {
  mountTracksPage({ uiRoot, engine, user, onBack: goHub, onStartRun: goRun });
}

function goHeroes() {
  mountHeroesPage({ uiRoot, engine, user, showModal, onBack: goHub, onStartRun: goRun });
}

function goShop() {
  mountShopUpgradesPage({ uiRoot, engine, user, showModal, onBack: goHub });
}

function goMissions() {
  mountMissionsPage({ uiRoot, engine, user, showModal, onBack: goHub, onStartRun: goRun });
}

function goRanking() {
  mountLeaderboardPage({ uiRoot, engine, user, onBack: goHub });
}

function goSettings() {
  mountSettingsPage({
    uiRoot,
    engine,
    user,
    onUserReset: (fresh) => {
      user = fresh;
      engine.setQuality(user.settings.quality);
      audioLayer.setSettings(user.settings.music, user.settings.sfx, user.settings.voice ?? true);
      goHub();
    },
    onBack: goHub
  });
}

mountSplashPage({ uiRoot, engine, onDone: goHub });
