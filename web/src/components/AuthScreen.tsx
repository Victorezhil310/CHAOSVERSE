import React, { useState } from 'react';
import { Crown, KeyRound, Lock, Mail, Play, Server, Sparkles, UserPlus } from 'lucide-react';
import { apiRequest, getApiBase, setApiBase, setTokens } from '../services/api';
import { audioService } from '../services/audio';

interface AuthScreenProps {
  onAuthenticated: () => Promise<void>;
  onStartPractice: (worldId: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated, onStartPractice }) => {
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showServer, setShowServer] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBase());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ access_token: string; refresh_token: string }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify({ identifier, password }) },
        false
      );
      setTokens(res.access_token, res.refresh_token);
      audioService.victory();
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ access_token: string; refresh_token: string; dev_verification_token?: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({ username, email, password, display_name: displayName || username })
        },
        false
      );
      if (res.dev_verification_token) {
        await apiRequest(
          '/api/auth/verify-email',
          { method: 'POST', body: JSON.stringify({ token: res.dev_verification_token }) },
          false
        ).catch(() => {});
      }
      setTokens(res.access_token, res.refresh_token);
      audioService.victory();
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await apiRequest<{ status: string; dev_reset_token?: string }>(
        '/api/auth/request-reset',
        { method: 'POST', body: JSON.stringify({ email }) },
        false
      );
      setInfo(
        res.dev_reset_token
          ? `Reset token issued (dev mode): ${res.dev_reset_token}`
          : res.status
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest(
        '/api/auth/confirm-reset',
        { method: 'POST', body: JSON.stringify({ token: resetToken, new_password: newPassword }) },
        false
      );
      setInfo('Password updated! You can now log in.');
      setTab('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset confirmation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
      <div className="glass-panel w-full max-w-md rounded-3xl p-6 border-2 border-cyan-400/50 shadow-2xl">
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-xs font-black mb-2">
            <Crown className="w-4 h-4 text-amber-400" />
            CHAOS VERSE PLATFORM
          </div>
          <h1 className="font-display text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-cyan-300 to-fuchsia-400">
            CHAOS VERSE
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Persistent Cloud Profile, Global Rankings &amp; Cyber Runner Progression
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4 bg-slate-900/70 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => { setTab('login'); setError(''); }}
            className={`py-2 rounded-lg text-xs font-black transition cursor-pointer ${tab === 'login' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'}`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => { setTab('register'); setError(''); }}
            className={`py-2 rounded-lg text-xs font-black transition cursor-pointer ${tab === 'register' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => { setTab('reset'); setError(''); }}
            className={`py-2 rounded-lg text-xs font-black transition cursor-pointer ${tab === 'reset' ? 'bg-fuchsia-500 text-white' : 'text-slate-300'}`}
          >
            Recovery
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl bg-rose-500/20 border border-rose-400/50 px-3 py-2 text-xs font-bold text-rose-200">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 px-3 py-2 text-xs font-bold text-emerald-200 break-all">
            {info}
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3">
            <label className="block">
              <span className="text-xs font-bold text-slate-300">Username or Email</span>
              <div className="mt-1 flex items-center bg-slate-900/80 border border-slate-700 rounded-xl px-3">
                <Mail className="w-4 h-4 text-cyan-400 mr-2" />
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="player_handle or email"
                  className="w-full py-2.5 bg-transparent text-sm text-white outline-none"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-300">Password</span>
              <div className="mt-1 flex items-center bg-slate-900/80 border border-slate-700 rounded-xl px-3">
                <Lock className="w-4 h-4 text-cyan-400 mr-2" />
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full py-2.5 bg-transparent text-sm text-white outline-none"
                />
              </div>
            </label>
            <button
              disabled={loading}
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {loading ? 'Authenticating...' : 'SIGN IN TO PLAY'}
            </button>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-2.5">
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username (letters, numbers, _)"
              className="w-full py-2.5 px-3 bg-slate-900/80 border border-slate-700 rounded-xl text-sm text-white outline-none"
            />
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display Name (shown on Leaderboard)"
              className="w-full py-2.5 px-3 bg-slate-900/80 border border-slate-700 rounded-xl text-sm text-white outline-none"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address (kept private)"
              className="w-full py-2.5 px-3 bg-slate-900/80 border border-slate-700 rounded-xl text-sm text-white outline-none"
            />
            <input
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 characters)"
              className="w-full py-2.5 px-3 bg-slate-900/80 border border-slate-700 rounded-xl text-sm text-white outline-none"
            />
            <button
              disabled={loading}
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? 'Creating Account...' : 'CREATE ACCOUNT'}
            </button>
          </form>
        )}

        {tab === 'reset' && (
          <div className="space-y-3">
            <form onSubmit={handleRequestReset} className="space-y-2">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Account email"
                className="w-full py-2.5 px-3 bg-slate-900/80 border border-slate-700 rounded-xl text-sm text-white outline-none"
              />
              <button
                disabled={loading}
                type="submit"
                className="w-full py-2 rounded-xl bg-fuchsia-600 text-white font-bold text-xs cursor-pointer"
              >
                Request Reset Token
              </button>
            </form>
            <form onSubmit={handleConfirmReset} className="space-y-2 pt-2 border-t border-slate-700/70">
              <input
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full py-2 px-3 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white outline-none"
              />
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full py-2 px-3 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white outline-none"
              />
              <button
                disabled={loading}
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Confirm New Password
              </button>
            </form>
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-slate-700/70 space-y-2">
          <button
            type="button"
            onClick={() => {
              audioService.click();
              audioService.startMusic();
              onStartPractice('aicity');
            }}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-xs shadow-lg hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            PLAY OFFLINE PRACTICE (3D RUNNER)
          </button>

          <button
            type="button"
            onClick={() => setShowServer((s) => !s)}
            className="w-full py-1.5 text-[11px] font-bold text-slate-300 hover:text-cyan-300 flex items-center justify-center gap-1 cursor-pointer"
          >
            <Server className="w-3.5 h-3.5" />
            {showServer ? 'Hide Server URL' : `Backend Server: ${getApiBase() || 'Default (/api)'}`}
          </button>

          {showServer && (
            <div className="flex gap-1.5">
              <input
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="https://api.yourdomain.com"
                className="flex-1 py-1.5 px-2.5 bg-slate-900/80 border border-slate-700 rounded-lg text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setApiBase(serverUrl);
                  setError('');
                  setInfo(serverUrl.trim() ? `Backend URL saved: ${serverUrl.trim()}` : 'Reset to default /api endpoint');
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-black text-xs cursor-pointer"
              >
                Save
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
