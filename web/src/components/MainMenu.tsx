import React from 'react';
import {
  Award,
  Backpack,
  Clock,
  Cpu,
  Crown,
  Gift,
  Globe,
  Play,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  Zap,
  Settings
} from 'lucide-react';
import type { AppRoute, MeResponse } from '../types';
import { audioService } from '../services/audio';
import type { WorldTheme } from '../engine/ChaosVerseEngine';

interface MainMenuProps {
  me: MeResponse;
  worlds: WorldTheme[];
  onNavigate: (r: AppRoute) => void;
  onStartWorld: (worldId: string) => void;
  onOpenDailyBonus: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  me,
  worlds,
  onNavigate,
  onStartWorld,
  onOpenDailyBonus
}) => {
  const currentWorld = worlds.find((w) => w.id === me.profile.selected_world) || worlds[0];
  const go = (r: AppRoute) => {
    audioService.click();
    onNavigate(r);
  };

  return (
    <div className="flex-1 flex flex-col justify-between p-3 pointer-events-none">
      {/* Top Quick Pills */}
      <div className="flex flex-wrap gap-2 justify-center pointer-events-auto">
        <button
          onClick={() => { audioService.click(); onOpenDailyBonus(); }}
          className="glass-pill px-3 py-1.5 rounded-full text-xs font-black text-amber-300 flex items-center gap-1.5 hover:border-amber-300 cursor-pointer"
        >
          <Gift className="w-3.5 h-3.5" /> Daily Bonus
        </button>
        <button
          onClick={() => { audioService.click(); onStartWorld('aicity'); }}
          className="glass-pill px-3 py-1.5 rounded-full text-xs font-black text-cyan-300 flex items-center gap-1.5 hover:border-cyan-300 cursor-pointer"
        >
          <Cpu className="w-3.5 h-3.5" /> AI Cyber City
        </button>
        <button
          onClick={() => go('shop')}
          className="glass-pill px-3 py-1.5 rounded-full text-xs font-black text-emerald-300 flex items-center gap-1.5 hover:border-emerald-300 cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5" /> Upgrades
        </button>
        <button
          onClick={() => go('inventory')}
          className="glass-pill px-3 py-1.5 rounded-full text-xs font-black text-violet-300 flex items-center gap-1.5 hover:border-violet-300 cursor-pointer"
        >
          <Backpack className="w-3.5 h-3.5" /> Inventory
        </button>
        <button
          onClick={() => go('history')}
          className="glass-pill px-3 py-1.5 rounded-full text-xs font-black text-sky-200 flex items-center gap-1.5 hover:border-sky-300 cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5" /> History
        </button>
      </div>

      {/* Center transparent view over 3D cyber runner + Primary CTAs */}
      <div className="my-auto flex flex-col items-center gap-3 pointer-events-auto max-w-sm w-full mx-auto">
        <div className="text-center drop-shadow-xl mb-20">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-blue-900/60 border border-cyan-400/50 text-[11px] font-black text-cyan-200 mb-1">
            <Sparkles className="w-3 h-3 text-amber-300" />
            {currentWorld ? currentWorld.name : 'AI Cyber City'}
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]">
            CHAOS VERSE
          </h1>
        </div>

        <button
          onClick={() => {
            audioService.click();
            audioService.startMusic();
            onStartWorld(me.profile.selected_world);
          }}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 border-2 border-amber-100 text-slate-950 font-display text-2xl font-bold shadow-[0_8px_24px_rgba(245,158,11,0.45)] hover:brightness-110 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-6 h-6 fill-slate-950" />
          TAP TO RUN
        </button>

        <div className="grid grid-cols-2 gap-2.5 w-full">
          <button
            onClick={() => go('worlds')}
            className="py-2.5 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-700 border border-sky-200/70 text-white font-black text-sm shadow-lg hover:brightness-110 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-4 h-4" /> New Worlds
          </button>
          <button
            onClick={() => go('heroes')}
            className="py-2.5 rounded-2xl bg-gradient-to-b from-emerald-400 to-green-700 border border-emerald-200/70 text-white font-black text-sm shadow-lg hover:brightness-110 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Crown className="w-4 h-4" /> Hero Collection
          </button>
        </div>
      </div>

      {/* Bottom 6-Tab Navigation Dock */}
      <nav className="glass-panel rounded-2xl px-2 py-2 grid grid-cols-6 gap-1 pointer-events-auto">
        <button onClick={() => go('shop')} className="flex flex-col items-center gap-0.5 py-1 rounded-xl hover:bg-blue-800/40 text-[11px] font-extrabold text-slate-100 cursor-pointer">
          <ShoppingBag className="w-4 h-4 text-amber-300" />
          <span>Shop</span>
        </button>
        <button onClick={() => go('missions')} className="flex flex-col items-center gap-0.5 py-1 rounded-xl hover:bg-blue-800/40 text-[11px] font-extrabold text-slate-100 cursor-pointer">
          <Award className="w-4 h-4 text-emerald-300" />
          <span>Missions</span>
        </button>
        <button onClick={() => go('rewards')} className="flex flex-col items-center gap-0.5 py-1 rounded-xl hover:bg-blue-800/40 text-[11px] font-extrabold text-slate-100 cursor-pointer">
          <Gift className="w-4 h-4 text-pink-300" />
          <span>Rewards</span>
        </button>
        <button onClick={() => go('rankings')} className="flex flex-col items-center gap-0.5 py-1 rounded-xl hover:bg-blue-800/40 text-[11px] font-extrabold text-slate-100 cursor-pointer">
          <Trophy className="w-4 h-4 text-yellow-300" />
          <span>Rankings</span>
        </button>
        <button onClick={() => go('profile')} className="flex flex-col items-center gap-0.5 py-1 rounded-xl hover:bg-blue-800/40 text-[11px] font-extrabold text-slate-100 cursor-pointer">
          <User className="w-4 h-4 text-cyan-300" />
          <span>Profile</span>
        </button>
        <button onClick={() => go('settings')} className="flex flex-col items-center gap-0.5 py-1 rounded-xl hover:bg-blue-800/40 text-[11px] font-extrabold text-slate-100 cursor-pointer">
          <Settings className="w-4 h-4 text-slate-300" />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
};
