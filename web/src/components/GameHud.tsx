import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Flame,
  Gauge,
  Gem,
  Heart,
  Magnet,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Sword,
  Zap
} from 'lucide-react';
import type { ChaosVerseEngine, HudSnapshot, RunStats } from '../engine/ChaosVerseEngine';
import type { AppRoute, MeResponse } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';

interface GameHudProps {
  me: MeResponse;
  isCloud: boolean;
  engine: ChaosVerseEngine;
  worldId: string;
  onRefreshMe: () => Promise<void>;
  onRecordLocalRun: (run: {
    worldId: string;
    runnerId: string;
    score: number;
    distance: number;
    coins: number;
    diamonds: number;
    durationSec: number;
  }) => { xpGained: number; isNewRecord: boolean };
  onSpendLocalGems: (gems: number) => boolean;
  onNavigate: (r: AppRoute) => void;
  onToast: (msg: string) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  me,
  isCloud,
  engine,
  worldId,
  onRefreshMe,
  onRecordLocalRun,
  onSpendLocalGems,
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
    speedKmh: 81,
    combo: 0,
    comboPct: 0,
    biomeName: 'AI Cyber City',
    magnet: 0,
    shield: 0,
    mult: 0,
    jet: 0
  });
  const [paused, setPaused] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);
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

  const pauseDlgRef = useRef<HTMLDialogElement | null>(null);
  const reviveDlgRef = useRef<HTMLDialogElement | null>(null);
  const summaryDlgRef = useRef<HTMLDialogElement | null>(null);
  const pauseTitleId = useId();
  const reviveTitleId = useId();
  const summaryTitleId = useId();

  useEffect(() => {
    const syncDialog = (dlg: HTMLDialogElement | null, open: boolean) => {
      if (!dlg) return;
      if (open && !dlg.open) dlg.showModal();
      else if (!open && dlg.open) dlg.close();
    };
    syncDialog(pauseDlgRef.current, paused && !reviveStats && !summary);
    syncDialog(reviveDlgRef.current, Boolean(reviveStats));
    syncDialog(summaryDlgRef.current, Boolean(summary));
  }, [paused, reviveStats, summary]);

  const launchRun = async () => {
    setReviveStats(null);
    setSummary(null);
    setPaused(false);
    setHitFlash(false);

    let activeSid: string | null = null;
    if (isCloud) {
      try {
        const s = await apiRequest<{ session_id: string }>('/api/game/sessions/start', {
          method: 'POST',
          body: JSON.stringify({ world_id: worldId, runner_id: me.profile.selected_runner })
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
        runnerId: me.profile.selected_runner,
        worldId,
        upgrades: me.upgrades
      },
      {
        onBanner: (m) => onToast(m),
        onHud: (snap) => setHud(snap),
        onHitFlash: () => {
          setHitFlash(true);
          window.setTimeout(() => setHitFlash(false), 320);
        },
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
    let xp = Math.max(25, Math.round(stats.distance / 5));
    let isRec = stats.score > me.profile.high_score;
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
        onToast(err instanceof Error ? err.message : 'Cloud sync failed; saved locally');
      }
    }

    if (!synced) {
      const localRes = onRecordLocalRun({
        worldId,
        runnerId: me.profile.selected_runner,
        score: stats.score,
        distance: stats.distance,
        coins: stats.coins,
        diamonds: stats.diamonds,
        durationSec: stats.durationSec
      });
      xp = localRes.xpGained;
      isRec = localRes.isNewRecord;
    }

    setBusy(false);
    setSummary({ stats, xp_gained: xp, is_new_record: isRec, synced_to_db: synced, unlocked_achievements: achs });
  };

  useEffect(() => {
    void launchRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldId]);

  const handleRevive = async () => {
    if (sessionId) {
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
      return;
    }

    if (onSpendLocalGems(10)) {
      setReviveStats(null);
      engine.reviveRun();
    } else {
      onToast('Need 10 Diamonds to revive');
    }
  };

  const handleDeclineRevive = () => {
    setReviveStats(null);
    engine.finalizeDefeat();
  };

  return (
    <div className="flex-1 flex flex-col justify-between p-1 sm:p-2 relative pointer-events-none">
      {/* Subtle Impact Vignette Overlay */}
      {hitFlash && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-10 pointer-events-none border-[6px] border-rose-500/80 shadow-[inset_0_0_80px_rgba(244,63,94,0.65)] transition-opacity"
        />
      )}

      {/* Top Live Telemetry HUD */}
      <div className="flex items-start justify-between gap-2 z-20 pointer-events-auto">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="glass-pill rounded-full px-3.5 py-1.5 flex items-center gap-1.5 text-sm font-black text-amber-300 tabular-nums">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
              {hud.score.toLocaleString()}
            </div>
            <div className="glass-pill rounded-full px-3 py-1.5 text-xs font-black text-white tabular-nums">
              {hud.distance} m
            </div>
            <div className="hidden sm:flex glass-pill rounded-full px-2.5 py-1.5 items-center gap-1 text-xs font-extrabold text-cyan-200 tabular-nums">
              <Gauge className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              {hud.speedKmh} km/h
            </div>
            <div className="glass-pill rounded-full px-2.5 py-1.5 text-[11px] font-black text-emerald-300 border-emerald-400/50 tabular-nums">
              {hud.fps} FPS
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="glass-pill rounded-full px-2.5 py-1 flex items-center gap-1" aria-label={`Armor health: ${hud.health} of ${hud.maxHealth}`}>
              {Array.from({ length: hud.maxHealth }).map((_, idx) => (
                <Heart
                  key={idx}
                  aria-hidden="true"
                  className={`w-4 h-4 transition-colors ${idx < hud.health ? 'fill-rose-500 text-rose-400' : 'text-slate-700'}`}
                />
              ))}
            </div>
            <div className="glass-pill rounded-full px-3 py-1 text-[11px] font-extrabold text-cyan-300 border-cyan-400/40">
              {hud.biomeName}
            </div>
            {hud.combo > 1 && (
              <div className="glass-pill rounded-full px-3 py-1 flex items-center gap-1.5 border-amber-400/60">
                <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span className="text-[11px] font-black text-amber-300 tabular-nums">x{hud.combo}</span>
                <div className="w-10 h-1.5 rounded-full bg-slate-900 overflow-hidden" aria-hidden="true">
                  <div className="h-full bg-amber-400" style={{ width: `${hud.comboPct}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-pill rounded-full px-3 py-1.5 flex items-center gap-1 text-xs font-black text-amber-300 tabular-nums">
            <Coins className="w-3.5 h-3.5" aria-hidden="true" /> {hud.coins}
          </div>
          <div className="glass-pill rounded-full px-3 py-1.5 flex items-center gap-1 text-xs font-black text-cyan-300 tabular-nums">
            <Gem className="w-3.5 h-3.5" aria-hidden="true" /> {hud.diamonds}
          </div>
          <button
            type="button"
            onClick={() => {
              audioService.click();
              const next = !paused;
              setPaused(next);
              engine.paused = next;
            }}
            aria-label={paused ? 'Resume game' : 'Pause game'}
            className="touch-btn glass-pill w-11 h-11 rounded-full flex items-center justify-center text-white cursor-pointer hover:border-cyan-300"
          >
            {paused ? <Play className="w-5 h-5" aria-hidden="true" /> : <Pause className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Active Power-Up Timers (Left Rail, unobtrusive) */}
      {(hud.magnet > 0 || hud.shield > 0 || hud.mult > 0 || hud.jet > 0) && (
        <div className="self-start flex flex-col gap-1.5 z-20 pointer-events-none my-auto">
          {hud.magnet > 0 && (
            <div className="glass-pill px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-black text-pink-300 tabular-nums border-pink-400/50">
              <Magnet className="w-4 h-4" aria-hidden="true" /> Magnet {hud.magnet}s
            </div>
          )}
          {hud.shield > 0 && (
            <div className="glass-pill px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-black text-sky-300 tabular-nums border-sky-400/50">
              <Shield className="w-4 h-4" aria-hidden="true" /> Shield {hud.shield}s
            </div>
          )}
          {hud.mult > 0 && (
            <div className="glass-pill px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-black text-amber-300 tabular-nums border-amber-400/50">
              <Zap className="w-4 h-4" aria-hidden="true" /> 2x Coins {hud.mult}s
            </div>
          )}
          {hud.jet > 0 && (
            <div className="glass-pill px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-black text-emerald-300 tabular-nums border-emerald-400/50">
              <Rocket className="w-4 h-4" aria-hidden="true" /> Sky Jet {hud.jet}s
            </div>
          )}
        </div>
      )}

      {/* Bottom Touch Controls + Subtle Desktop Key Legend */}
      <div className="flex flex-col gap-2 z-20 mt-auto pointer-events-auto">
        <div className="hidden sm:block text-center text-[11px] font-bold text-slate-200/80 drop-shadow pointer-events-none">
          Swipe or A/D: Lane • W/Space: Jump • S: Slide • F: Strike
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => engine.moveLeft()}
              aria-label="Move left lane"
              className="touch-btn glass-pill w-14 h-14 rounded-2xl flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <ArrowLeft className="w-6 h-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => engine.moveRight()}
              aria-label="Move right lane"
              className="touch-btn glass-pill w-14 h-14 rounded-2xl flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <ArrowRight className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>

          <div className="flex gap-2.5 items-end">
            <button
              type="button"
              onClick={() => engine.attack()}
              aria-label="Weapon strike"
              className="touch-btn w-14 h-14 rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 border-2 border-amber-300 flex items-center justify-center shadow-lg active:scale-90 transition cursor-pointer"
            >
              <Sword className="w-6 h-6 text-amber-200" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => engine.slide()}
              aria-label="Slide under obstacle"
              className="touch-btn glass-pill w-14 h-14 rounded-2xl border-orange-400/70 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <ArrowDown className="w-6 h-6 text-orange-300" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => engine.jump()}
              aria-label="Jump"
              className="touch-btn w-16 h-16 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-emerald-100 flex items-center justify-center shadow-lg active:scale-90 transition cursor-pointer"
            >
              <ArrowUp className="w-7 h-7 text-slate-950" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Native <dialog> Pause Modal */}
      <dialog
        ref={pauseDlgRef}
        aria-labelledby={pauseTitleId}
        onCancel={(e) => {
          e.preventDefault();
          setPaused(false);
          engine.paused = false;
        }}
        className="cv-dialog w-full max-w-xs pointer-events-auto"
      >
        <div className="glass-panel rounded-3xl p-6 text-center space-y-3 border-2 border-cyan-400/50">
          <h1 id={pauseTitleId} className="font-display text-2xl font-black text-amber-300">GAME PAUSED</h1>
          <button
            type="button"
            autoFocus
            onClick={() => { setPaused(false); engine.paused = false; }}
            className="touch-btn w-full py-3 rounded-xl bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
          >
            Resume Run
          </button>
          <button
            type="button"
            onClick={() => void launchRun()}
            className="touch-btn w-full py-2.5 rounded-xl bg-sky-500 text-white font-black text-sm cursor-pointer"
          >
            Restart Sector
          </button>
          <button
            type="button"
            onClick={() => { engine.paused = false; setPaused(false); onNavigate('menu'); }}
            className="touch-btn w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm cursor-pointer"
          >
            Exit to Main Hub
          </button>
        </div>
      </dialog>

      {/* Native <dialog> Revive Modal */}
      <dialog
        ref={reviveDlgRef}
        aria-labelledby={reviveTitleId}
        onCancel={(e) => {
          e.preventDefault();
          handleDeclineRevive();
        }}
        className="cv-dialog w-full max-w-sm pointer-events-auto"
      >
        {reviveStats && (
          <div className="glass-panel rounded-3xl p-6 text-center space-y-3 border-2 border-cyan-400">
            <h1 id={reviveTitleId} className="font-display text-2xl font-black text-rose-400">ARMOR DEPLETED!</h1>
            <p className="text-xs font-bold text-slate-300 tabular-nums">
              {reviveStats.distance}m • {reviveStats.score.toLocaleString()} PTS
            </p>
            <button
              type="button"
              autoFocus
              disabled={busy}
              onClick={handleRevive}
              className="touch-btn w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Gem className="w-4 h-4" aria-hidden="true" />
              REVIVE NOW (10+ Diamonds)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDeclineRevive}
              className="touch-btn w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
            >
              End Run &amp; Save Score
            </button>
          </div>
        )}
      </dialog>

      {/* Native <dialog> Run Summary Modal */}
      <dialog
        ref={summaryDlgRef}
        aria-labelledby={summaryTitleId}
        onCancel={(e) => {
          e.preventDefault();
          onNavigate('menu');
        }}
        className="cv-dialog w-full max-w-sm pointer-events-auto"
      >
        {summary && (
          <div className="glass-panel rounded-3xl p-6 text-center space-y-3 border-2 border-amber-400">
            <div className="text-xs font-black text-cyan-300 uppercase tracking-wider">
              {summary.is_new_record ? 'New High Score!' : 'Run Complete'}
            </div>
            <h1 id={summaryTitleId} className="font-display text-3xl font-black text-amber-300 tabular-nums">
              {summary.stats.score.toLocaleString()} PTS
            </h1>
            <div className="grid grid-cols-4 gap-2 text-xs font-bold bg-slate-900/80 rounded-2xl p-3 tabular-nums">
              <div><div className="text-[10px] text-slate-400">Dist</div><div className="text-white">{summary.stats.distance}m</div></div>
              <div><div className="text-[10px] text-slate-400">Coins</div><div className="text-amber-300">+{summary.stats.coins}</div></div>
              <div><div className="text-[10px] text-slate-400">Gems</div><div className="text-cyan-300">+{summary.stats.diamonds}</div></div>
              <div><div className="text-[10px] text-slate-400">Combo</div><div className="text-pink-300">x{summary.stats.maxCombo}</div></div>
            </div>
            <div className="text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {summary.synced_to_db
                ? `+${summary.xp_gained} XP Synced to Cloud`
                : `+${summary.xp_gained} XP Saved Locally`}
            </div>
            {summary.unlocked_achievements.length > 0 && (
              <div className="text-xs font-bold text-fuchsia-300">
                Unlocked: {summary.unlocked_achievements.join(', ')}
              </div>
            )}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                autoFocus
                onClick={() => void launchRun()}
                className="arcade-cta touch-btn w-full py-3 rounded-xl text-slate-950 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" /> RUN AGAIN
              </button>
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="touch-btn w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-black text-sm cursor-pointer"
              >
                Main Hub
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
};
