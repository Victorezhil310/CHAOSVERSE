import React from 'react';
import { Bell, Coins, Gem, Settings, ShieldAlert, User } from 'lucide-react';
import type { AppRoute, MeResponse } from '../types';
import { audioService } from '../services/audio';

interface TopBarProps {
  me: MeResponse;
  onNavigate: (route: AppRoute) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ me, onNavigate }) => {
  const { profile } = me;
  const go = (r: AppRoute) => {
    audioService.click();
    onNavigate(r);
  };

  return (
    <header className="glass-panel rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 z-20">
      <button
        onClick={() => go('profile')}
        className="flex items-center gap-2.5 text-left hover:opacity-90 transition cursor-pointer"
        title="Open Private Profile"
      >
        <img
          src={`./assets/char_${profile.avatar_id || profile.selected_runner || 'king'}.jpg`}
          alt="Avatar"
          className="w-10 h-10 rounded-xl object-cover border-2 border-cyan-400 shadow"
        />
        <div>
          <div className="font-extrabold text-sm leading-tight text-white flex items-center gap-1.5">
            {profile.display_name}
            <User className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <div className="text-[11px] font-bold text-amber-300">
            Lv.{profile.level} • Best {profile.best_distance}m
          </div>
        </div>
      </button>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="glass-pill rounded-full px-3 py-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
          <Coins className="w-4 h-4 text-amber-400" />
          {profile.coins.toLocaleString()}
        </div>
        <div className="glass-pill rounded-full px-3 py-1 flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
          <Gem className="w-4 h-4 text-cyan-400" />
          {profile.gems.toLocaleString()}
        </div>

        <button
          onClick={() => go('notifications')}
          className="glass-pill relative w-9 h-9 rounded-full flex items-center justify-center hover:border-cyan-300 transition cursor-pointer"
          title="Notifications"
        >
          <Bell className="w-4 h-4 text-slate-100" />
          {me.unread_notifications > 0 && (
            <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-black rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
              {me.unread_notifications}
            </span>
          )}
        </button>

        {me.role === 'admin' && (
          <button
            onClick={() => go('admin')}
            className="bg-rose-600/85 hover:bg-rose-500 border border-rose-300/60 text-white px-2.5 py-1.5 rounded-full text-xs font-black flex items-center gap-1 cursor-pointer"
            title="Owner Admin Dashboard"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Admin
          </button>
        )}

        <button
          onClick={() => go('settings')}
          className="glass-pill w-9 h-9 rounded-full flex items-center justify-center hover:border-cyan-300 transition cursor-pointer"
          title="Settings"
        >
          <Settings className="w-4 h-4 text-slate-100" />
        </button>
      </div>
    </header>
  );
};
