import React, { useState } from 'react';
import { ArrowLeft, KeyRound, LogOut, Shield, Trash2, User } from 'lucide-react';
import type { AppRoute, MeResponse } from '../types';
import { apiRequest, clearTokens, getTokens } from '../services/api';
import { audioService } from '../services/audio';
import type { ChaosVerseEngine } from '../engine/ChaosVerseEngine';

interface Props {
  tab: 'profile' | 'settings';
  me: MeResponse;
  engine: ChaosVerseEngine;
  onRefreshMe: () => Promise<void>;
  onLoggedOut: () => void;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const ProfileSettingsView: React.FC<Props> = ({
  tab,
  me,
  engine,
  onRefreshMe,
  onLoggedOut,
  onNavigate,
  onToast
}) => {
  const [displayName, setDisplayName] = useState(me.profile.display_name);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  const updateProfileName = async () => {
    try {
      await apiRequest('/api/player/profile', {
        method: 'PATCH',
        body: JSON.stringify({ display_name: displayName })
      });
      await onRefreshMe();
      onToast('Profile display name saved');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const toggleSetting = async (patch: Partial<MeResponse['settings']>) => {
    try {
      await apiRequest('/api/player/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch)
      });
      const merged = { ...me.settings, ...patch };
      audioService.setSettings(merged.music, merged.sfx, merged.voice);
      if (patch.quality) engine.setQuality(patch.quality);
      await onRefreshMe();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Settings update failed');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/player/change-password', {
        method: 'POST',
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
      });
      setCurrentPassword('');
      setNewPassword('');
      onToast('Password updated cleanly');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Password change failed');
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      onToast('Enter your password to confirm account deletion');
      return;
    }
    try {
      await apiRequest('/api/player/delete-account', {
        method: 'POST',
        body: JSON.stringify({ password: deletePassword })
      });
      clearTokens();
      onLoggedOut();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Account deletion failed');
    }
  };

  const handleLogout = async () => {
    const { refresh } = getTokens();
    if (refresh) {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refresh })
      }).catch(() => {});
    }
    clearTokens();
    onLoggedOut();
  };

  return (
    <div className="flex-1 flex flex-col p-3 max-w-xl w-full mx-auto z-20 overflow-hidden">
      <div className="glass-panel rounded-3xl p-4 flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => { audioService.click(); onNavigate('menu'); }} className="glass-pill w-9 h-9 rounded-full flex items-center justify-center cursor-pointer">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="font-display text-lg font-bold text-amber-300 flex items-center gap-2">
            {tab === 'profile' ? <User className="w-5 h-5 text-cyan-300" /> : <Shield className="w-5 h-5 text-cyan-300" />}
            {tab === 'profile' ? 'PRIVATE PLAYER PROFILE' : 'SETTINGS & PRIVACY'}
          </h2>
          <div className="flex gap-1 text-xs">
            <button onClick={() => onNavigate('profile')} className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${tab === 'profile' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'}`}>Profile</button>
            <button onClick={() => onNavigate('settings')} className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${tab === 'settings' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'}`}>Settings</button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {tab === 'profile' ? (
            <>
              <div className="glass-pill rounded-2xl p-4 flex items-center gap-4">
                <img src={`./assets/char_${me.profile.avatar_id || 'king'}.jpg`} alt="Profile" className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-300" />
                <div>
                  <div className="font-display text-xl font-bold text-white">{me.profile.display_name}</div>
                  <div className="text-xs font-bold text-cyan-300">Player ID: {me.profile.player_code} • @{me.username}</div>
                  <div className="text-xs text-slate-300 mt-0.5">Private Email: {me.email} ({me.email_verified ? 'Verified' : 'Unverified'})</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="glass-pill rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Level</div><div className="font-black text-amber-300">Lv.{me.profile.level}</div></div>
                <div className="glass-pill rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Experience</div><div className="font-black text-cyan-300">{me.profile.xp} XP</div></div>
                <div className="glass-pill rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Best Score</div><div className="font-black text-white">{me.profile.high_score.toLocaleString()}</div></div>
                <div className="glass-pill rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Total Distance</div><div className="font-black text-emerald-300">{me.profile.total_distance}m</div></div>
              </div>

              <div className="glass-pill rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-cyan-300">Update Display Name</div>
                <div className="flex gap-2">
                  <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white outline-none" />
                  <button onClick={() => void updateProfileName()} className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer">Save</button>
                </div>
              </div>

              <div className="glass-pill rounded-2xl p-3 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-200">Session Actions</span>
                <button onClick={() => void handleLogout()} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer">
                  <LogOut className="w-3.5 h-3.5" /> Logout
                </button>
              </div>
            </>
          ) : (
            <>
              {(
                [
                  ['Music', 'music'],
                  ['Sound Effects (SFX)', 'sfx'],
                  ['Voice Announcer', 'voice'],
                  ['Notifications Enabled', 'notifications_enabled'],
                  ['Public Leaderboard Visibility', 'privacy_public_profile'],
                  ['Show Online Indicator', 'privacy_show_online']
                ] as const
              ).map(([label, key]) => (
                <div key={key} className="glass-pill rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span>{label}</span>
                  <button
                    onClick={() => void toggleSetting({ [key]: !me.settings[key] })}
                    className={`w-12 h-6 rounded-full p-0.5 transition cursor-pointer ${me.settings[key] ? 'bg-emerald-500' : 'bg-slate-700'}`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition ${me.settings[key] ? 'translate-x-6' : ''}`} />
                  </button>
                </div>
              ))}

              <div className="glass-pill rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <span>Graphics Quality</span>
                <select
                  value={me.settings.quality}
                  onChange={(e) => void toggleSetting({ quality: e.target.value as 'Low' | 'Medium' | 'High' })}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white"
                >
                  <option value="Low">Low (Battery / Mobile)</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High (Bloom + IBL)</option>
                </select>
              </div>

              <div className="glass-pill rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <span>Language</span>
                <select
                  value={me.settings.language}
                  onChange={(e) => void toggleSetting({ language: e.target.value })}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white"
                >
                  {['English', 'Tamil', 'Español', 'Français', 'Deutsch'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              <form onSubmit={handleChangePassword} className="glass-pill rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" /> Change Password</div>
                <input required type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                <input required type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 8 chars)" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                <button type="submit" className="w-full py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">Update Password</button>
              </form>

              <div className="rounded-2xl bg-rose-950/50 border border-rose-500/40 p-3 space-y-2">
                <div className="text-xs font-black text-rose-300 flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /> Danger Zone: Delete Account</div>
                <div className="flex gap-2">
                  <input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="Confirm password" className="flex-1 bg-slate-900 border border-rose-500/40 rounded-xl px-3 py-2 text-xs text-white" />
                  <button onClick={() => void handleDeleteAccount()} className="px-3 py-2 rounded-xl bg-rose-600 text-white font-black text-xs cursor-pointer">Delete</button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
