import React from 'react';
import {
  Award,
  Backpack,
  Clock,
  Crown,
  Flame,
  Gift,
  Globe,
  Play,
  ShoppingBag,
  Sparkles,
  Trophy
} from 'lucide-react';
import type { AppRoute, MeResponse } from '../types';
import { audioService } from '../services/audio';
import type { WorldTheme } from '../engine/ChaosVerseEngine';

interface MainMenuProps {
  me: MeResponse;
  worlds: WorldTheme[];
  onNavigate: (r: AppRoute) => void;
  onStartWorld: (worldId: string) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  me,
  worlds,
  onNavigate,
  onStartWorld
}) => {
  const currentWorld = worlds.find((w) => w.id === me.profile.selected_world) || worlds[0];
  const go = (r: AppRoute) => {
    audioService.click();
    onNavigate(r);
  };

  return (
    <main className="flex-1 flex flex-col justify-between px-1 sm:px-2 py-1 pointer-events-none">
      {/* Top Floating Sector & Record Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={() => go('worlds')}
          className="touch-btn glass-pill px-3.5 py-2 rounded-2xl flex items-center gap-2 hover:border-cyan-300 transition cursor-pointer"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: currentWorld?.accent || '#22d3ee', boxShadow: `0 0 10px ${currentWorld?.accent || '#22d3ee'}` }}
            aria-hidden="true"
          />
          <div className="text-left">
            <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 leading-none">Active Sector</div>
            <div className="text-xs font-extrabold text-white leading-tight">{currentWorld?.name || 'AI Cyber City'}</div>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => go('rewards')}
            className="touch-btn glass-pill px-3 py-2 rounded-2xl text-xs font-extrabold text-amber-300 flex items-center gap-1.5 hover:border-amber-300 transition cursor-pointer"
          >
            <Gift className="w-4 h-4 text-pink-300" aria-hidden="true" />
            <span>Daily</span>
          </button>
          <button
            type="button"
            onClick={() => go('inventory')}
            className="touch-btn glass-pill px-3 py-2 rounded-2xl text-xs font-extrabold text-violet-200 flex items-center gap-1.5 hover:border-violet-300 transition cursor-pointer"
          >
            <Backpack className="w-4 h-4 text-violet-300" aria-hidden="true" />
            <span>Gear</span>
          </button>
          <button
            type="button"
            onClick={() => go('history')}
            className="touch-btn glass-pill px-3 py-2 rounded-2xl text-xs font-extrabold text-sky-200 flex items-center gap-1.5 hover:border-sky-300 transition cursor-pointer"
          >
            <Clock className="w-4 h-4 text-sky-300" aria-hidden="true" />
            <span>Log</span>
          </button>
        </div>
      </div>

      {/* Center Heroic Brand + Unobstructed 3D Runner Stage + Launch CTA */}
      <div className="my-auto flex flex-col items-center gap-4 pointer-events-auto max-w-sm w-full mx-auto">
        <div className="text-center mb-16 sm:mb-20 select-none">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/75 border border-cyan-400/45 text-[11px] font-extrabold text-cyan-200 mb-2 shadow-lg">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>PBR 3D CYBER RUNNER</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-wide text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-200 to-amber-500 drop-shadow-[0_6px_18px_rgba(2,6,23,0.9)]">
            CHAOS VERSE
          </h1>
          <div className="mt-2 inline-flex items-center gap-3 px-4 py-1 rounded-full glass-pill text-[11px] font-bold text-slate-200 tabular-nums">
            <span className="flex items-center gap-1 text-amber-300">
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              Best {me.profile.high_score.toLocaleString()} PTS
            </span>
            <span aria-hidden="true" className="text-slate-600">|</span>
            <span className="text-cyan-300">{me.profile.total_runs} Runs</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            audioService.unlock();
            audioService.click();
            audioService.startMusic();
            onStartWorld(me.profile.selected_world);
          }}
          className="arcade-cta pulse-glow w-full py-4 rounded-2xl text-slate-950 font-display text-xl sm:text-2xl font-black flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <Play className="w-6 h-6 fill-slate-950" aria-hidden="true" />
          TAP TO RUN
        </button>

        <div className="grid grid-cols-2 gap-2.5 w-full">
          <button
            type="button"
            onClick={() => go('worlds')}
            className="touch-btn cyber-card py-3 px-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Globe className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>4 Cyber Worlds</span>
          </button>
          <button
            type="button"
            onClick={() => go('heroes')}
            className="touch-btn cyber-card py-3 px-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Crown className="w-4 h-4 text-amber-300" aria-hidden="true" />
            <span>Hero Hangar</span>
          </button>
        </div>
      </div>

      {/* Bottom 5-Tab Navigation Dock (48dp+ touch targets, >= 8px spacing) */}
      <nav aria-label="Primary game sections" className="glass-panel rounded-2xl p-2 grid grid-cols-5 gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={() => go('worlds')}
          className="touch-btn flex flex-col items-center justify-center gap-1 py-2 rounded-xl hover:bg-cyan-500/15 text-[11px] font-extrabold text-slate-100 transition cursor-pointer"
        >
          <Globe className="w-5 h-5 text-cyan-300" aria-hidden="true" />
          <span>Worlds</span>
        </button>
        <button
          type="button"
          onClick={() => go('heroes')}
          className="touch-btn flex flex-col items-center justify-center gap-1 py-2 rounded-xl hover:bg-cyan-500/15 text-[11px] font-extrabold text-slate-100 transition cursor-pointer"
        >
          <Crown className="w-5 h-5 text-emerald-300" aria-hidden="true" />
          <span>Heroes</span>
        </button>
        <button
          type="button"
          onClick={() => go('shop')}
          className="touch-btn flex flex-col items-center justify-center gap-1 py-2 rounded-xl hover:bg-cyan-500/15 text-[11px] font-extrabold text-slate-100 transition cursor-pointer"
        >
          <ShoppingBag className="w-5 h-5 text-amber-300" aria-hidden="true" />
          <span>Shop</span>
        </button>
        <button
          type="button"
          onClick={() => go('missions')}
          className="touch-btn flex flex-col items-center justify-center gap-1 py-2 rounded-xl hover:bg-cyan-500/15 text-[11px] font-extrabold text-slate-100 transition cursor-pointer"
        >
          <Award className="w-5 h-5 text-pink-300" aria-hidden="true" />
          <span>Missions</span>
        </button>
        <button
          type="button"
          onClick={() => go('rankings')}
          className="touch-btn flex flex-col items-center justify-center gap-1 py-2 rounded-xl hover:bg-cyan-500/15 text-[11px] font-extrabold text-slate-100 transition cursor-pointer"
        >
          <Trophy className="w-5 h-5 text-yellow-300" aria-hidden="true" />
          <span>Rankings</span>
        </button>
      </nav>
    </main>
  );
};
