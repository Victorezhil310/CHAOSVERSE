import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Coins, Gem, Heart, Pause, Play, RotateCcw, Sparkles, Star, Sword } from 'lucide-react';
import type { ChaosVerseEngine, HudSnapshot, RunStats } from '../engine/ChaosVerseEngine';
import type { AppRoute, MeResponse } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';

interface GameHudProps {
  me: MeResponse | null;
  engine: ChaosVerseEngine;
  worldId: string;
  onRefreshMe: () => Promise<void>;
  onNavigate: (r: AppRoute) => void;
  onToast: (msg: string) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  me,
  engine,
  worldId,
  onRefreshMe,
  onNavigate,
  onToast
}) => {
  const [hud, setHud] = useState<HudSnapshot>({
    distance: 0,
    coins: 0,
    diamonds: 0,
    score: 0,
    health: 3,
    maxHealth: 3,
    fps: 60,
    biomeName: 'AI Cyber City',
    magnet: 0,
    shield: 0,
    mult: 0,
    jet: 0
  });
  const [paused, setPaused] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [reviveStats, setReviveStats] = useState<RunStats | null>(null);
  const [summary, setSummary] = useState<{
    stats: RunStats;
    xp_gained: number;
    is_new_record: boolean;
    synced_to_db: boolean;
    unlocked_achievements: string[];
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const launchRun = async () => {
    setReviveStats(null);
    setSummary(null);
    setPaused(false);

    let activeSid: string | null = null;
    const selectedRunner = me?.profile.selected_runner || 'king';
    const upgrades = me?.upgrades || { magnet: 1, shield: 1, multiplier: 1, jetpack: 1 };

    if (me) {
      try {
        const s = await apiRequest<{ session_id: string }>('/api/game/sessions/start', {
          method: 'POST',
          body: JSON.stringify({ world_id: worldId, runner_id: selectedRunner })
        });
        activeSid = s.session_id;
        setSessionId(activeSid);
      } catch {
        setSessionId(null);
      }
    } else {
      setSessionId(null);
    }

    engine.startRun(
      {
        runnerId: selectedRunner,
        worldId,
        upgrades
      },
      {
        onBanner: (m) => onToast(m),
        onHud: (snap) => setHud(snap),
        onCrashNeedRevive: (stats) => {
          setReviveStats(stats);
        },
        onGameOver: async (stats) => {
          await commitSession(activeSid, stats);
        }
      }
    );
  };

  const commitSession = async (sid: string | null, stats: RunStats) => {
    setBusy(true);
    let xp = Math.max(25, Math.round(stats.distance / 6));
    let isRec = me ? stats.score > me.profile.high_score : false;
    let synced = false;
    let achs: string[] = [];
    if (sid) {
      try {
        const res = await apiRequest<{
          xp_gained: number;
          is_new_record: boolean;
          unlocked_achievements: string[];
        }>(`/api/game/sessions/${sid}/finish`, {
          method: 'POST',
          body: JSON.stringify({
            distance: stats.distance,
            score: stats.score,
            coins_collected: stats.coins,
            diamonds_collected: stats.diamonds,
            duration_sec: stats.durationSec,
            powerups_picked: stats.powerupsPicked,
            drones_destroyed: stats.dronesDestroyed
          })
        });
        xp = res.xp_gained;
        isRec = res.is_new_record;
        synced = true;
        achs = res.unlocked_achievements || [];
        await onRefreshMe();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Run save failed');
      }
    }
    setBusy(false);
    setSummary({ stats, xp_gained: xp, is_new_record: isRec, synced_to_db: synced, unlocked_achievements: achs });
  };

  useEffect(() => {
    void launchRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldId]);

  const handleRevive = async () => {
    if (!sessionId) {
      onToast('Revive requires an authenticated backend session');
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/api/game/sessions/${sessionId}/revive`, { method: 'POST' });
      await onRefreshMe();
      setReviveStats(null);
      engine.reviveRun();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Not enough Diamonds');
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineRevive = () => {
    setReviveStats(null);
    engine.finalizeDefeat();
  };

  return (
    <div className="flex-1 flex flex-col justify-between p-3 relative">
      {/* Top Live Telemetry HUD */}
      <div className="flex items-start justify-between gap-2 z-20">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="glass-pill rounded-full px-3 py-1 flex items-center gap-1.5 text-sm font-black text-amber-300">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              {hud.score.toLocaleString()}
            </div>
            <div className="glass-pill rounded-full px-3 py-1 text-xs font-black text-white">
              {hud.distance} m
            </div>
            <div className="glass-pill rounded-full px-2.5 py-1 text-xs font-black text-emerald-300 border-emerald-400/50">
              {hud.fps} FPS
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="glass-pill rounded-full px-2.5 py-0.5 flex items-center gap-1">
              {Array.from({ length: hud.maxHealth }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 ${idx < hud.health ? 'fill-rose-500 text-rose-400' : 'text-slate-600'}`}
                />
              ))}
            </div>
            <div className="glass-pill rounded-full px-2.5 py-0.5 text-[11px] font-black text-cyan-300 border-cyan-400/50">
              {hud.biomeName}
            </div>
          </div>

          <div className="flex gap-1.5 flex-wrap">
            {hud.magnet > 0 && <span className="glass-pill px-2 py-0.5 rounded-full text-[11px] font-black text-pink-300">Magnet {hud.magnet}s</span>}
            {hud.shield > 0 && <span className="glass-pill px-2 py-0.5 rounded-full text-[11px] font-black text-sky-300">Shield {hud.shield}s</span>}
            {hud.mult > 0 && <span className="glass-pill px-2 py-0.5 rounded-full text-[11px] font-black text-amber-300">2x {hud.mult}s</span>}
            {hud.jet > 0 && <span className="glass-pill px-2 py-0.5 rounded-full text-[11px] font-black text-emerald-300">Sky Jet {hud.jet}s</span>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-pill rounded-full px-2.5 py-1 flex items-center gap-1 text-xs font-black text-amber-300">
            <Coins className="w-3.5 h-3.5" /> {hud.coins}
          </div>
          <div className="glass-pill rounded-full px-2.5 py-1 flex items-center gap-1 text-xs font-black text-cyan-300">
            <Gem className="w-3.5 h-3.5" /> {hud.diamonds}
          </div>
          <button
            onClick={() => {
              audioService.click();
              const next = !paused;
              setPaused(next);
              engine.paused = next;
            }}
            className="glass-pill w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer"
            title="Pause / Resume"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Controls Hint */}
      <div className="text-center text-[11px] font-bold text-slate-200/80 drop-shadow pointer-events-none">
        Swipe or A/D: Lane • W/Space: Jump • S: Slide • F: Strike Weapon
      </div>

      {/* Mobile / Mouse Touch Controls */}
      <div className="flex items-end justify-between z-20">
        <div className="flex gap-2">
          <button onClick={() => engine.moveLeft()} className="glass-pill w-14 h-14 rounded-full flex items-center justify-center active:scale-90 cursor-pointer">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <button onClick={() => engine.moveRight()} className="glass-pill w-14 h-14 rounded-full flex items-center justify-center active:scale-90 cursor-pointer">
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>

        <div className="flex gap-2 items-end">
          <button
            onClick={() => engine.attack()}
            className="w-14 h-14 rounded-full bg-rose-600/85 border-2 border-amber-300 flex items-center justify-center shadow-lg active:scale-90 cursor-pointer"
            title="Weapon Strike (F)"
          >
            <Sword className="w-6 h-6 text-amber-200" />
          </button>
          <button
            onClick={() => engine.slide()}
            className="glass-pill w-14 h-14 rounded-full border-orange-400/70 flex items-center justify-center active:scale-90 cursor-pointer"
            title="Slide (S)"
          >
            <ArrowDown className="w-6 h-6 text-orange-300" />
          </button>
          <button
            onClick={() => engine.jump()}
            className="w-16 h-16 rounded-full bg-emerald-500/90 border-2 border-emerald-200 flex items-center justify-center shadow-lg active:scale-90 cursor-pointer"
            title="Jump (Space)"
          >
            <ArrowUp className="w-7 h-7 text-slate-950" />
          </button>
        </div>
      </div>

      {/* Pause Overlay */}
      {paused && !reviveStats && !summary && (
        <div className="fixed inset-0 z-30 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel max-w-xs w-full rounded-3xl p-6 text-center space-y-3">
            <h2 className="font-display text-2xl font-bold text-amber-300">GAME PAUSED</h2>
            <button
              onClick={() => { setPaused(false); engine.paused = false; }}
              className="w-full py-3 rounded-xl bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
            >
              Resume Run
            </button>
            <button
              onClick={() => void launchRun()}
              className="w-full py-2.5 rounded-xl bg-sky-500 text-white font-black text-sm cursor-pointer"
            >
              Restart
            </button>
            <button
              onClick={() => { engine.paused = false; onNavigate('menu'); }}
              className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm cursor-pointer"
            >
              {me ? 'Exit to Main Menu' : 'Back to Sign In'}
            </button>
          </div>
        </div>
      )}

      {/* Revive Modal */}
      {reviveStats && (
        <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel max-w-sm w-full rounded-3xl p-6 text-center space-y-3 border-2 border-cyan-400">
            <h2 className="font-display text-2xl font-bold text-rose-400">ARMOR DEPLETED!</h2>
            <p className="text-xs text-slate-300">
              {reviveStats.distance}m • {reviveStats.score.toLocaleString()} PTS
            </p>
            <button
              disabled={busy}
              onClick={handleRevive}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Gem className="w-4 h-4" /> REVIVE NOW (10+ Diamonds)
            </button>
            <button
              disabled={busy}
              onClick={handleDeclineRevive}
              className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
            >
              End Run &amp; Save Score
            </button>
          </div>
        </div>
      )}

      {/* Run Summary Modal */}
      {summary && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel max-w-sm w-full rounded-3xl p-6 text-center space-y-3 border-2 border-amber-400">
            <div className="text-xs font-black text-cyan-300 uppercase tracking-wider">
              {summary.is_new_record ? 'New High Score!' : 'Run Complete'}
            </div>
            <h2 className="font-display text-3xl font-bold text-amber-300">
              {summary.stats.score.toLocaleString()} PTS
            </h2>
            <div className="grid grid-cols-3 gap-2 text-xs font-bold bg-slate-900/70 rounded-2xl p-3">
              <div><div className="text-slate-400">Distance</div><div className="text-white">{summary.stats.distance}m</div></div>
              <div><div className="text-slate-400">Coins</div><div className="text-amber-300">+{summary.stats.coins}</div></div>
              <div><div className="text-slate-400">Diamonds</div><div className="text-cyan-300">+{summary.stats.diamonds}</div></div>
            </div>
            <div className="text-xs font-bold text-emerald-300 flex items-center justify-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />{' '}
              {summary.synced_to_db
                ? `+${summary.xp_gained} XP Synced to Database`
                : 'Offline Practice Run — Sign in to save XP & Leaderboard'}
            </div>
            {summary.unlocked_achievements.length > 0 && (
              <div className="text-xs font-bold text-fuchsia-300">
                Unlocked: {summary.unlocked_achievements.join(', ')}
              </div>
            )}
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => void launchRun()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> RUN AGAIN
              </button>
              <button
                onClick={() => onNavigate('menu')}
                className="w-full py-2.5 rounded-xl bg-blue-700 text-white font-black text-sm cursor-pointer"
              >
                {me ? 'Main Hub' : 'Sign In / Switch World'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
