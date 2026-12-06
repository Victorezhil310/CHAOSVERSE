import React, { useEffect, useId, useRef, useState } from 'react';
import { Crown, KeyRound, Lock, Mail, Server, Sparkles, UserPlus, X } from 'lucide-react';
import { apiRequest, getApiBase, setApiBase, setTokens } from '../services/api';
import { audioService } from '../services/audio';

interface AuthScreenProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => Promise<void>;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ open, onClose, onAuthenticated }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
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

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Check server URL or credentials.');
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
      onClose();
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
      setInfo('Password updated! You can now sign in.');
      setTab('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset confirmation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="cv-dialog w-full max-w-md"
    >
      <div className="glass-panel w-full rounded-3xl p-5 sm:p-6 border-2 border-cyan-400/50 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close cloud account dialog"
          className="touch-btn glass-pill absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="text-center mb-4 pr-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-[11px] font-extrabold mb-2">
            <Crown className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            CLOUD SYNC &amp; GLOBAL RANKINGS
          </div>
          <h1 id={titleId} className="font-display text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-cyan-300 to-fuchsia-400">
            CHAOS VERSE ID
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Sync saves, compete on global leaderboards, and unlock cloud rewards.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4 bg-slate-950/75 p-1.5 rounded-2xl border border-slate-800" role="tablist" aria-label="Account actions">
          {(['login', 'register', 'reset'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => { setTab(t); setError(''); }}
              className={`touch-btn py-2 rounded-xl text-xs font-extrabold capitalize transition cursor-pointer ${
                tab === t
                  ? t === 'login'
                    ? 'bg-cyan-400 text-slate-950'
                    : t === 'register'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-fuchsia-500 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t === 'reset' ? 'Recovery' : t}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="mb-3 rounded-xl bg-rose-500/20 border border-rose-400/50 px-3 py-2 text-xs font-bold text-rose-200">
            {error}
          </div>
        )}
        {info && (
          <div role="status" className="mb-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 px-3 py-2 text-xs font-bold text-emerald-200 break-all">
            {info}
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label htmlFor="cv-login-id" className="block text-xs font-bold text-slate-200 mb-1">
                Username or Email
              </label>
              <div className="flex items-center bg-slate-900/90 border border-slate-700 focus-within:border-cyan-400 rounded-xl px-3">
                <Mail className="w-4 h-4 text-cyan-400 mr-2 shrink-0" aria-hidden="true" />
                <input
                  id="cv-login-id"
                  required
                  autoFocus
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="player_handle or email"
                  className="w-full py-2.5 bg-transparent text-sm text-white outline-none"
                />
              </div>
            </div>
            <div>
              <label htmlFor="cv-login-pw" className="block text-xs font-bold text-slate-200 mb-1">
                Password
              </label>
              <div className="flex items-center bg-slate-900/90 border border-slate-700 focus-within:border-cyan-400 rounded-xl px-3">
                <Lock className="w-4 h-4 text-cyan-400 mr-2 shrink-0" aria-hidden="true" />
                <input
                  id="cv-login-pw"
                  required
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full py-2.5 bg-transparent text-sm text-white outline-none"
                />
              </div>
            </div>
            <button
              disabled={loading}
              type="submit"
              className="touch-btn w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {loading ? 'Authenticating...' : 'SIGN IN & SYNC'}
            </button>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-2.5">
            <div>
              <label htmlFor="cv-reg-user" className="block text-xs font-bold text-slate-200 mb-1">Username</label>
              <input
                id="cv-reg-user"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="cyber_pilot"
                className="w-full py-2.5 px-3 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white outline-none"
              />
            </div>
            <div>
              <label htmlFor="cv-reg-dn" className="block text-xs font-bold text-slate-200 mb-1">Display Name</label>
              <input
                id="cv-reg-dn"
                autoComplete="nickname"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Shown on Leaderboard"
                className="w-full py-2.5 px-3 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white outline-none"
              />
            </div>
            <div>
              <label htmlFor="cv-reg-email" className="block text-xs font-bold text-slate-200 mb-1">Email (Private)</label>
              <input
                id="cv-reg-email"
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="pilot@example.com"
                className="w-full py-2.5 px-3 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white outline-none"
              />
            </div>
            <div>
              <label htmlFor="cv-reg-pw" className="block text-xs font-bold text-slate-200 mb-1">Password (min 8 chars)</label>
              <input
                id="cv-reg-pw"
                required
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full py-2.5 px-3 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white outline-none"
              />
            </div>
            <button
              disabled={loading}
              type="submit"
              className="touch-btn w-full py-3 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              {loading ? 'Creating Account...' : 'CREATE CLOUD ACCOUNT'}
            </button>
          </form>
        )}

        {tab === 'reset' && (
          <div className="space-y-3">
            <form onSubmit={handleRequestReset} className="space-y-2">
              <label htmlFor="cv-reset-email" className="block text-xs font-bold text-slate-200">Account Email</label>
              <input
                id="cv-reset-email"
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="pilot@example.com"
                className="w-full py-2.5 px-3 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white outline-none"
              />
              <button
                disabled={loading}
                type="submit"
                className="touch-btn w-full py-2.5 rounded-xl bg-fuchsia-600 text-white font-bold text-xs cursor-pointer"
              >
                Request Reset Token
              </button>
            </form>
            <form onSubmit={handleConfirmReset} className="space-y-2 pt-2 border-t border-slate-700/70">
              <label htmlFor="cv-reset-token" className="block text-xs font-bold text-slate-200">Reset Token &amp; New Password</label>
              <input
                id="cv-reset-token"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full py-2 px-3 bg-slate-900/90 border border-slate-700 rounded-xl text-xs text-white outline-none"
              />
              <input
                aria-label="New password"
                required
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full py-2 px-3 bg-slate-900/90 border border-slate-700 rounded-xl text-xs text-white outline-none"
              />
              <button
                disabled={loading}
                type="submit"
                className="touch-btn w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                Confirm New Password
              </button>
            </form>
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-slate-700/70 space-y-2">
          <button
            type="button"
            aria-expanded={showServer}
            onClick={() => setShowServer((s) => !s)}
            className="w-full py-1.5 text-[11px] font-bold text-slate-300 hover:text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Server className="w-3.5 h-3.5" aria-hidden="true" />
            {showServer ? 'Hide Server Endpoint' : `API Server: ${getApiBase() || 'Default (/api)'}`}
          </button>

          {showServer && (
            <div className="flex gap-2">
              <input
                aria-label="Backend API base URL"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="https://api.yourdomain.com"
                className="flex-1 py-2 px-2.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setApiBase(serverUrl);
                  setError('');
                  setInfo(serverUrl.trim() ? `Backend URL saved: ${serverUrl.trim()}` : 'Reset to default /api endpoint');
                }}
                className="touch-btn px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                Save
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
