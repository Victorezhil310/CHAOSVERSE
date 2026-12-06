import React, { useState } from 'react';
import { ArrowLeft, Cloud, KeyRound, LogOut, Shield, Trash2, User } from 'lucide-react';
import type { AppRoute, MeResponse } from '../types';
import { apiRequest, clearTokens, getTokens } from '../services/api';
import { audioService } from '../services/audio';
import type { ChaosVerseEngine } from '../engine/ChaosVerseEngine';

interface Props {
  tab: 'profile' | 'settings';
  me: MeResponse;
  isCloud: boolean;
  engine: ChaosVerseEngine;
  onRefreshMe: () => Promise<void>;
  onUpdateLocalMe: (updater: (cur: MeResponse) => MeResponse) => void;
  onOpenAuth: () => void;
  onLoggedOut: () => void;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const ProfileSettingsView: React.FC<Props> = ({
  tab,
  me,
  isCloud,
  engine,
  onRefreshMe,
  onUpdateLocalMe,
  onOpenAuth,
  onLoggedOut,
  onNavigate,
  onToast
}) => {
  const [displayName, setDisplayName] = useState(me.profile.display_name);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  const updateProfileName = async () => {
    if (!isCloud) {
      onUpdateLocalMe((cur) => ({
        ...cur,
        profile: { ...cur.profile, display_name: displayName.trim() || 'Cyber Pilot' }
      }));
      onToast('Pilot callsign saved locally');
      return;
    }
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
    if (!isCloud) {
      const merged = { ...me.settings, ...patch };
      onUpdateLocalMe((cur) => ({ ...cur, settings: merged }));
      audioService.setSettings(merged.music, merged.sfx, merged.voice);
      if (patch.quality) engine.setQuality(patch.quality);
      return;
    }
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
    <div className="flex-1 flex flex-col p-1 sm:p-2 max-w-xl w-full mx-auto z-20 overflow-hidden">
      <div className="glass-panel rounded-3xl p-4 flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={() => { audioService.click(); onNavigate('menu'); }}
            aria-label="Back to main hub"
            className="touch-btn glass-pill w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <h1 className="font-display text-base sm:text-lg font-black text-amber-300 flex items-center gap-2">
            {tab === 'profile' ? <User className="w-5 h-5 text-cyan-300" aria-hidden="true" /> : <Shield className="w-5 h-5 text-cyan-300" aria-hidden="true" />}
            {tab === 'profile' ? 'PILOT PROFILE' : 'SETTINGS & PRIVACY'}
          </h1>
          <div className="flex gap-1 text-xs">
            <button type="button" onClick={() => onNavigate('profile')} className={`touch-btn px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${tab === 'profile' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'}`}>Profile</button>
            <button type="button" onClick={() => onNavigate('settings')} className={`touch-btn px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${tab === 'settings' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'}`}>Settings</button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scroll-pane space-y-3 pr-1">
          {tab === 'profile' ? (
            <>
              <div className="cyber-card rounded-2xl p-4 flex items-center gap-4">
                <img src={`./assets/char_${me.profile.avatar_id || 'king'}.jpg`} alt="Profile" className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-300 shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-xl font-black text-white truncate">{me.profile.display_name}</div>
                  <div className="text-xs font-bold text-cyan-300">
                    ID: {me.profile.player_code} • @{me.username}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 truncate">
                    {isCloud ? `Email: ${me.email} (${me.email_verified ? 'Verified' : 'Unverified'})` : 'Local Device Save (Sign in for Cloud Sync)'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
                <div className="cyber-card rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Level</div><div className="font-black text-amber-300">Lv.{me.profile.level}</div></div>
                <div className="cyber-card rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Experience</div><div className="font-black text-cyan-300">{me.profile.xp} XP</div></div>
                <div className="cyber-card rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Best Score</div><div className="font-black text-white">{me.profile.high_score.toLocaleString()}</div></div>
                <div className="cyber-card rounded-xl p-2.5"><div className="text-[11px] text-slate-400">Total Dist</div><div className="font-black text-emerald-300">{me.profile.total_distance}m</div></div>
              </div>

              <div className="cyber-card rounded-2xl p-3.5 space-y-2">
                <label htmlFor="cv-display-name" className="block text-xs font-black text-cyan-300">Pilot Display Name</label>
                <div className="flex gap-2">
                  <input id="cv-display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white outline-none" />
                  <button type="button" onClick={() => void updateProfileName()} className="touch-btn px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer">Save</button>
                </div>
              </div>

              <div className="cyber-card rounded-2xl p-3.5 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-200">{isCloud ? 'Cloud Session' : 'Cloud Sync'}</span>
                {isCloud ? (
                  <button type="button" onClick={() => void handleLogout()} className="touch-btn px-4 py-2 rounded-xl bg-rose-600 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer">
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" /> Logout
                  </button>
                ) : (
                  <button type="button" onClick={onOpenAuth} className="touch-btn px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer">
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" /> Sign In / Register
                  </button>
                )}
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
                <div key={key} className="cyber-card rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span id={`lbl-${key}`}>{label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={me.settings[key]}
                    aria-labelledby={`lbl-${key}`}
                    onClick={() => void toggleSetting({ [key]: !me.settings[key] })}
                    className={`touch-btn w-12 h-7 rounded-full p-1 transition cursor-pointer flex items-center ${me.settings[key] ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'}`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow" />
                  </button>
                </div>
              ))}

              <div className="cyber-card rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <label htmlFor="cv-quality-sel">Graphics Quality</label>
                <select
                  id="cv-quality-sel"
                  value={me.settings.quality}
                  onChange={(e) => void toggleSetting({ quality: e.target.value as 'Low' | 'Medium' | 'High' })}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="Low">Low (Battery / Mobile)</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High (Bloom + IBL)</option>
                </select>
              </div>

              <div className="cyber-card rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <label htmlFor="cv-lang-sel">Language</label>
                <select
                  id="cv-lang-sel"
                  value={me.settings.language}
                  onChange={(e) => void toggleSetting({ language: e.target.value })}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  {['English', 'Tamil', 'Español', 'Français', 'Deutsch'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              {isCloud && (
                <>
                  <form onSubmit={handleChangePassword} className="cyber-card rounded-2xl p-3.5 space-y-2">
                    <div className="text-xs font-black text-amber-300 flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" aria-hidden="true" /> Change Password</div>
                    <input aria-label="Current password" required type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                    <input aria-label="New password" required type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 8 chars)" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                    <button type="submit" className="touch-btn w-full py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">Update Password</button>
                  </form>

                  <div className="rounded-2xl bg-rose-950/50 border border-rose-500/40 p-3.5 space-y-2">
                    <div className="text-xs font-black text-rose-300 flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Danger Zone: Delete Account</div>
                    <div className="flex gap-2">
                      <input aria-label="Confirm password for deletion" type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="Confirm password" className="flex-1 bg-slate-900 border border-rose-500/40 rounded-xl px-3 py-2 text-xs text-white" />
                      <button type="button" onClick={() => void handleDeleteAccount()} className="touch-btn px-3 py-2 rounded-xl bg-rose-600 text-white font-black text-xs cursor-pointer">Delete</button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
