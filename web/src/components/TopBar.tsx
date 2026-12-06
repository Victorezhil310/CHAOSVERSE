import React from 'react';
import { Bell, Cloud, CloudOff, Coins, Gem, Settings, ShieldAlert, Volume2, VolumeX } from 'lucide-react';
import type { AppRoute, MeResponse } from '../types';
import { audioService } from '../services/audio';

interface TopBarProps {
  me: MeResponse;
  isCloud: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenAuth: () => void;
  onToggleAudio: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  me,
  isCloud,
  onNavigate,
  onOpenAuth,
  onToggleAudio
}) => {
  const { profile, settings } = me;
  const go = (r: AppRoute) => {
    audioService.click();
    onNavigate(r);
  };
  const soundOn = settings.sfx || settings.music;
  const levelProgressPct = Math.min(100, Math.round(((profile.xp % 400) / 400) * 100));

  return (
    <header className="glass-panel rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => go('profile')}
          aria-label={`Open profile for ${profile.display_name}`}
          className="touch-btn flex items-center gap-2.5 text-left hover:opacity-95 transition cursor-pointer rounded-xl pr-1"
        >
          <div className="relative shrink-0">
            <img
              src={`./assets/char_${profile.avatar_id || profile.selected_runner || 'king'}.jpg`}
              alt={`${profile.display_name} avatar`}
              className="w-11 h-11 rounded-xl object-cover border-2 border-cyan-400 shadow-md"
            />
            <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-950 font-black text-[10px] tabular-nums shadow">
              {profile.level}
            </span>
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm leading-tight text-white truncate max-w-[140px] sm:max-w-[200px]">
              {profile.display_name}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <div className="w-16 h-1.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700" aria-hidden="true">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-amber-300"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-cyan-200 tabular-nums">
                {profile.best_distance}m
              </span>
            </div>
          </div>
        </button>

        {!isCloud ? (
          <button
            type="button"
            onClick={() => { audioService.click(); onOpenAuth(); }}
            className="touch-btn px-2.5 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 hover:bg-cyan-500/30 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer transition"
          >
            <CloudOff className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
            <span>Sign In</span>
          </button>
        ) : (
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-extrabold">
            <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
            Cloud
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="glass-pill rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs font-black text-amber-300 tabular-nums" aria-label={`${profile.coins} coins`}>
          <Coins className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          {profile.coins.toLocaleString()}
        </div>
        <div className="glass-pill rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs font-black text-sky-300 tabular-nums" aria-label={`${profile.gems} gems`}>
          <Gem className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
          {profile.gems.toLocaleString()}
        </div>

        <button
          type="button"
          onClick={onToggleAudio}
          aria-label={soundOn ? 'Mute game audio' : 'Unmute game audio'}
          aria-pressed={!soundOn}
          className="touch-btn glass-pill w-10 h-10 rounded-full flex items-center justify-center hover:border-cyan-300 transition cursor-pointer"
        >
          {soundOn ? (
            <Volume2 className="w-4 h-4 text-emerald-300" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => go('notifications')}
          aria-label={me.unread_notifications > 0 ? `Notifications, ${me.unread_notifications} unread` : 'Notifications'}
          className="touch-btn glass-pill relative w-10 h-10 rounded-full flex items-center justify-center hover:border-cyan-300 transition cursor-pointer"
        >
          <Bell className="w-4 h-4 text-slate-100" aria-hidden="true" />
          {me.unread_notifications > 0 && (
            <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-black rounded-full min-w-4 h-4 px-1 flex items-center justify-center tabular-nums">
              {me.unread_notifications}
            </span>
          )}
        </button>

        {isCloud && me.role === 'admin' && (
          <button
            type="button"
            onClick={() => go('admin')}
            aria-label="Open Owner Admin Dashboard"
            className="touch-btn bg-rose-600/90 hover:bg-rose-500 border border-rose-300/60 text-white px-3 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Admin</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => go('settings')}
          aria-label="Open settings"
          className="touch-btn glass-pill w-10 h-10 rounded-full flex items-center justify-center hover:border-cyan-300 transition cursor-pointer"
        >
          <Settings className="w-4 h-4 text-slate-100" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
};
