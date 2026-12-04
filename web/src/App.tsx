import React, { useEffect, useRef, useState } from 'react';
import { ChaosVerseEngine, FALLBACK_WORLDS, type WorldTheme } from './engine/ChaosVerseEngine';
import { apiRequest, clearTokens, getTokens } from './services/api';
import { audioService } from './services/audio';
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
  const [me, setMe] = useState<MeResponse | null>(null);
  const [route, setRoute] = useState<AppRoute>('menu');
  const [runWorld, setRunWorld] = useState('aicity');
  const [practiceWorld, setPracticeWorld] = useState<string | null>(null);
  const [worlds, setWorlds] = useState<WorldTheme[]>(FALLBACK_WORLDS);
  const [characters, setCharacters] = useState<HeroCharacter[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const loadMe = async () => {
    const profile = await apiRequest<MeResponse>('/api/player/me');
    setMe(profile);
    audioService.setSettings(profile.settings.music, profile.settings.sfx, profile.settings.voice);
    engineRef.current?.setQuality(profile.settings.quality);
  };

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new ChaosVerseEngine(canvasRef.current);
    engineRef.current = engine;
    engine.start();

    const init = async () => {
      try {
        const [wRes, cRes] = await Promise.all([
          apiRequest<WorldTheme[]>('/api/game/worlds', {}, false),
          apiRequest<HeroCharacter[]>('/api/game/characters', {}, false)
        ]);
        setWorlds(wRes);
        setCharacters(cRes);
        engine.setWorlds(wRes);
      } catch {
        // fallback handled if backend offline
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
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const runner = me?.profile.selected_runner || 'king';
    const world = me?.profile.selected_world || 'aicity';
    if (practiceWorld || (me && route === 'run')) return;
    if (route === 'heroes') eng.showHeroPreview(runner, world);
    else eng.showMenuRunner(runner, world);
  }, [route, practiceWorld, me, me?.profile.selected_runner, me?.profile.selected_world]);

  const startWorldRun = (worldId: string) => {
    setRunWorld(worldId);
    setRoute('run');
  };

  return (
    <div className="relative w-full h-full overflow-hidden flex flex-col">
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full block z-0" />

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-black text-xs shadow-2xl border border-white">
          {toast}
        </div>
      )}

      {booting ? (
        <div className="fixed inset-0 z-40 bg-slate-950/90 flex flex-col items-center justify-center p-6 text-center">
          <h1 className="font-display text-4xl font-bold text-amber-300 mb-2">CHAOS VERSE</h1>
          <p className="text-xs font-bold text-cyan-300 tracking-widest uppercase">Initializing 3D PBR Engine &amp; Database...</p>
        </div>
      ) : !me && practiceWorld && engineRef.current ? (
        <div className="relative z-10 flex-1 flex flex-col h-full overflow-hidden p-2 sm:p-3 gap-2">
          <GameHud
            me={null}
            engine={engineRef.current}
            worldId={practiceWorld}
            onRefreshMe={loadMe}
            onNavigate={() => setPracticeWorld(null)}
            onToast={showToast}
          />
        </div>
      ) : !me ? (
        <AuthScreen
          onAuthenticated={async () => {
            setPracticeWorld(null);
            await loadMe();
          }}
          onStartPractice={(w) => setPracticeWorld(w)}
        />
      ) : (
        <div className="relative z-10 flex-1 flex flex-col h-full overflow-hidden p-2 sm:p-3 gap-2">
          {route !== 'run' && <TopBar me={me} onNavigate={setRoute} />}

          {route === 'menu' && (
            <MainMenu
              me={me}
              worlds={worlds}
              onNavigate={setRoute}
              onStartWorld={startWorldRun}
              onOpenDailyBonus={() => setRoute('rewards')}
            />
          )}

          {route === 'run' && engineRef.current && (
            <GameHud
              me={me}
              engine={engineRef.current}
              worldId={runWorld}
              onRefreshMe={loadMe}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'worlds' || route === 'heroes') && (
            <WorldsAndHeroesView
              mode={route}
              me={me}
              worlds={worlds}
              characters={characters}
              onRefreshMe={loadMe}
              onStartWorld={startWorldRun}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'shop' || route === 'inventory') && (
            <ShopInventoryView
              initialTab={route === 'inventory' ? 'inventory' : 'upgrades'}
              me={me}
              characters={characters}
              onRefreshMe={loadMe}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'missions' || route === 'rewards' || route === 'rankings' || route === 'history' || route === 'notifications') && (
            <MissionsRewardsView
              view={route}
              me={me}
              onRefreshMe={loadMe}
              onStartWorld={startWorldRun}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {(route === 'profile' || route === 'settings') && engineRef.current && (
            <ProfileSettingsView
              tab={route}
              me={me}
              engine={engineRef.current}
              onRefreshMe={loadMe}
              onLoggedOut={() => { setMe(null); setRoute('menu'); }}
              onNavigate={setRoute}
              onToast={showToast}
            />
          )}

          {route === 'admin' && <AdminDashboardView onNavigate={setRoute} onToast={showToast} />}
        </div>
      )}
    </div>
  );
};
