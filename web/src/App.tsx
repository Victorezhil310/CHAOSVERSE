import React, { useEffect, useRef, useState } from 'react';
import { ChaosVerseEngine, FALLBACK_WORLDS, type WorldTheme } from './engine/ChaosVerseEngine';
import { apiRequest, clearTokens, getTokens } from './services/api';
import { audioService } from './services/audio';
import {
  FALLBACK_CHARACTERS,
  loadLocalMe,
  recordLocalRun,
  saveLocalMe
} from './services/localProfile';
import type { AppRoute, HeroCharacter, MeResponse } from './types';
import { AuthScreen } from './components/AuthScreen';
import { TopBar } from './components/TopBar';
import { MainMenu } from './components/MainMenu';
import { GameHud } from './components/GameHud';
import { WorldsAndHeroesView } from './views/WorldsAndHeroesView';
import { ShopInventoryView } from './views/ShopInventoryView';
import { MissionsRewardsView } from './views/MissionsRewardsView';
import { ProfileSettingsView } from './views/ProfileSettingsView';
import { AdminDashboardView } from './views/AdminDashboardView';

export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ChaosVerseEngine | null>(null);

  const [booting, setBooting] = useState(true);
  const [cloudMe, setCloudMe] = useState<MeResponse | null>(null);
  const [localMe, setLocalMe] = useState<MeResponse>(() => loadLocalMe());
  const [authOpen, setAuthOpen] = useState(false);
  const [route, setRoute] = useState<AppRoute>('menu');
  const [runWorld, setRunWorld] = useState('aicity');
  const [worlds, setWorlds] = useState<WorldTheme[]>(FALLBACK_WORLDS);
  const [characters, setCharacters] = useState<HeroCharacter[]>(FALLBACK_CHARACTERS);
  const [toast, setToast] = useState<string | null>(null);

  const isCloud = cloudMe !== null;
  const activeMe = cloudMe ?? localMe;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const updateLocalMe = (updater: (cur: MeResponse) => MeResponse) => {
    setLocalMe((cur) => saveLocalMe(updater(cur)));
  };

  const loadMe = async () => {
    const profile = await apiRequest<MeResponse>('/api/player/me');
    setCloudMe(profile);
    audioService.setSettings(profile.settings.music, profile.settings.sfx, profile.settings.voice);
    engineRef.current?.setQuality(profile.settings.quality);
  };

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new ChaosVerseEngine(canvasRef.current);
    engineRef.current = engine;
    engine.setQuality(localMe.settings.quality);
    audioService.setSettings(localMe.settings.music, localMe.settings.sfx, localMe.settings.voice);
    engine.start();

    const init = async () => {
      try {
        const [wRes, cRes] = await Promise.all([
          apiRequest<WorldTheme[]>('/api/game/worlds', {}, false),
          apiRequest<HeroCharacter[]>('/api/game/characters', {}, false)
        ]);
        if (wRes.length > 0) {
          setWorlds(wRes);
          engine.setWorlds(wRes);
        }
        if (cRes.length > 0) setCharacters(cRes);
      } catch {
        // Fallback worlds & characters stay active offline
      }

      if (getTokens().access) {
        try {
          await loadMe();
        } catch {
          clearTokens();
        }
      }
      setBooting(false);
    };
    void init();

    return () => engine.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const runner = activeMe.profile.selected_runner || 'king';
    const world = activeMe.profile.selected_world || 'aicity';
    if (route === 'heroes') eng.showHeroPreview(runner, world);
    else if (route !== 'run') eng.showMenuRunner(runner, world);
  }, [route, activeMe.profile.selected_runner, activeMe.profile.selected_world]);

  const startWorldRun = (worldId: string) => {
    setRunWorld(worldId);
    setRoute('run');
  };

  const handleToggleAudio = () => {
    const nextMuted = activeMe.settings.sfx || activeMe.settings.music;
    const patch = { music: !nextMuted, sfx: !nextMuted };
    audioService.setSettings(patch.music, patch.sfx, activeMe.settings.voice);
    if (!isCloud) {
      updateLocalMe((cur) => ({ ...cur, settings: { ...cur.settings, ...patch } }));
    } else {
      void apiRequest('/api/player/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch)
      })
        .then(() => loadMe())
        .catch(() => {});
    }
    showToast(nextMuted ? 'Audio Muted' : 'Audio Enabled');
  };

  const handleSpendLocalGems = (gems: number): boolean => {
    if (localMe.profile.gems < gems) return false;
    updateLocalMe((cur) => ({
      ...cur,
      profile: { ...cur.profile, gems: cur.profile.gems - gems }
    }));
    return true;
  };

  const handleRecordLocalRun = (run: {
    worldId: string;
    runnerId: string;
    score: number;
    distance: number;
    coins: number;
    diamonds: number;
    durationSec: number;
  }) => {
    const res = recordLocalRun(localMe, run);
    setLocalMe(res.me);
    return { xpGained: res.xpGained, isNewRecord: res.isNewRecord };
  };

  return (
    <div className="relative w-full h-full overflow-hidden flex flex-col">
      <canvas ref={canvasRef} className="game-canvas fixed inset-0 w-full h-full block z-0" />

      <div role="status" aria-live="polite" className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
        {toast && (
          <div className="px-4 py-2 rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 text-slate-950 font-black text-xs shadow-2xl border border-white">
            {toast}
          </div>
        )}
      </div>

      {booting ? (
        <div className="fixed inset-0 z-40 bg-slate-950/92 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-400 to-amber-400 mb-4 shadow-[0_0_32px_rgba(34,211,238,0.45)]" aria-hidden="true" />
          <h1 className="font-display text-4xl font-black text-amber-300 mb-2">CHAOS VERSE</h1>
          <p className="text-xs font-bold text-cyan-300 tracking-widest uppercase">Initializing 3D Cyber Engine...</p>
        </div>
      ) : (
        <div className="safe-shell relative z-10 flex-1 flex flex-col h-full overflow-hidden gap-2">
          {route !== 'run' && (
            <TopBar
              me={activeMe}
              isCloud={isCloud}
              onNavigate={setRoute}
              onOpenAuth={() => setAuthOpen(true)}
              onToggleAudio={handleToggleAudio}
            />
          )}

          {route === 'menu' && (
            <MainMenu
              me={activeMe}
              worlds={worlds}
              onNavigate={setRoute}
              onStartWorld={startWorldRun}
            />
          )}

          {route === 'run' && engineRef.current && (
            <GameHud
              me={activeMe}
              isCloud={isCloud}
              engine={engineRef.current}
              worldId={runWorld}
              onRefreshMe={loadMe}
              onRecordLocalRun={handleRecordLocalRun}
              onSpendLocalGems={handleSpendLocalGems}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'worlds' || route === 'heroes') && (
            <WorldsAndHeroesView
              mode={route}
              me={activeMe}
              isCloud={isCloud}
              worlds={worlds}
              characters={characters}
              onRefreshMe={loadMe}
              onUpdateLocalMe={updateLocalMe}
              onStartWorld={startWorldRun}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'shop' || route === 'inventory') && (
            <ShopInventoryView
              initialTab={route === 'inventory' ? 'inventory' : 'upgrades'}
              me={activeMe}
              isCloud={isCloud}
              characters={characters}
              onRefreshMe={loadMe}
              onUpdateLocalMe={updateLocalMe}
              onOpenAuth={() => setAuthOpen(true)}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'missions' || route === 'rewards' || route === 'rankings' || route === 'history' || route === 'notifications') && (
            <MissionsRewardsView
              view={route}
              me={activeMe}
              isCloud={isCloud}
              onRefreshMe={loadMe}
              onOpenAuth={() => setAuthOpen(true)}
              onStartWorld={startWorldRun}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'profile' || route === 'settings') && engineRef.current && (
            <ProfileSettingsView
              tab={route}
              me={activeMe}
              isCloud={isCloud}
              engine={engineRef.current}
              onRefreshMe={loadMe}
              onUpdateLocalMe={updateLocalMe}
              onOpenAuth={() => setAuthOpen(true)}
              onLoggedOut={() => { setCloudMe(null); setRoute('menu'); }}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {route === 'admin' && isCloud && (
            <AdminDashboardView onNavigate={setRoute} onToast={showToast} />
          )}
        </div>
      )}

      <AuthScreen
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={async () => {
          await loadMe();
          showToast('Cloud Account Synced!');
        }}
      />
    </div>
  );
};
