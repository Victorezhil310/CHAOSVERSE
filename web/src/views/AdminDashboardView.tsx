import React, { useEffect, useState } from 'react';
import { ArrowLeft, Ban, CheckCircle, PlusCircle, ShieldAlert } from 'lucide-react';
import type { AppRoute } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';

interface AdminUser {
  id: number;
  username: string;
  email: string;
  role: string;
  is_banned: boolean;
  display_name: string;
  level: number;
  coins: number;
  high_score: number;
}

interface Props {
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const AdminDashboardView: React.FC<Props> = ({ onNavigate, onToast }) => {
  const [tab, setTab] = useState<'overview' | 'users' | 'content' | 'audit'>('overview');
  const [analytics, setAnalytics] = useState<{ total_users: number; active_users: number; total_sessions: number; completed_runs: number; verified_revenue_usd: number } | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [audits, setAudits] = useState<{ id: number; action: string; target_type: string; target_id: string; ip_address: string; created_at: string }[]>([]);
  const [mTitle, setMTitle] = useState('');
  const [mCode, setMCode] = useState('');

  const loadAll = async () => {
    try {
      const [ana, us, au] = await Promise.all([
        apiRequest<typeof analytics>('/api/admin/analytics'),
        apiRequest<AdminUser[]>(`/api/admin/users?q=${encodeURIComponent(search)}`),
        apiRequest<typeof audits>('/api/admin/audit-logs')
      ]);
      setAnalytics(ana);
      setUsers(us);
      setAudits(au);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Admin access denied');
      onNavigate('menu');
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleBan = async (u: AdminUser) => {
    try {
      const ep = u.is_banned ? `/api/admin/users/${u.id}/unban` : `/api/admin/users/${u.id}/ban`;
      await apiRequest(ep, {
        method: 'POST',
        body: u.is_banned ? undefined : JSON.stringify({ reason: 'Owner Admin Moderation' })
      });
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Moderation failed');
    }
  };

  const addMission = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/missions', {
        method: 'POST',
        body: JSON.stringify({
          code: mCode,
          category: 'Admin Event',
          title: mTitle,
          metric: 'distance',
          target: 500,
          reward_coins: 1200,
          reward_gems: 15
        })
      });
      setMCode('');
      setMTitle('');
      onToast('Mission created in database');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed creating mission');
    }
  };

  return (
    <div className="flex-1 flex flex-col p-3 max-w-3xl w-full mx-auto z-20 overflow-hidden">
      <div className="glass-panel rounded-3xl p-4 flex-1 flex flex-col overflow-hidden border-2 border-rose-500/50">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => { audioService.click(); onNavigate('menu'); }} className="glass-pill w-9 h-9 rounded-full flex items-center justify-center cursor-pointer">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="font-display text-lg font-bold text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" /> OWNER ADMIN DASHBOARD
          </h2>
          <div className="w-9" />
        </div>

        <div className="grid grid-cols-4 gap-1.5 mb-3 bg-slate-900/80 p-1 rounded-xl text-xs font-black">
          {(['overview', 'users', 'content', 'audit'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`py-2 rounded-lg capitalize cursor-pointer ${tab === t ? 'bg-rose-500 text-white' : 'text-slate-300'}`}>
              {t}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {tab === 'overview' && analytics && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
              <div className="glass-pill rounded-2xl p-3"><div className="text-xs text-slate-400">Total Users</div><div className="text-2xl font-black text-white">{analytics.total_users}</div></div>
              <div className="glass-pill rounded-2xl p-3"><div className="text-xs text-slate-400">Active Users</div><div className="text-2xl font-black text-emerald-300">{analytics.active_users}</div></div>
              <div className="glass-pill rounded-2xl p-3"><div className="text-xs text-slate-400">Game Sessions</div><div className="text-2xl font-black text-cyan-300">{analytics.total_sessions}</div></div>
              <div className="glass-pill rounded-2xl p-3"><div className="text-xs text-slate-400">Completed Runs</div><div className="text-2xl font-black text-amber-300">{analytics.completed_runs}</div></div>
              <div className="glass-pill rounded-2xl p-3"><div className="text-xs text-slate-400">Verified Revenue</div><div className="text-2xl font-black text-green-300">${analytics.verified_revenue_usd.toFixed(2)}</div></div>
            </div>
          )}

          {tab === 'users' && (
            <>
              <div className="flex gap-2">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search username/email..." className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                <button onClick={() => void loadAll()} className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">Search</button>
              </div>
              {users.map((u) => (
                <div key={u.id} className="glass-pill rounded-2xl p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-extrabold text-white">{u.display_name} (@{u.username}) • {u.role}</div>
                    <div className="text-slate-300">{u.email} • Lv.{u.level} • Score {u.high_score}</div>
                  </div>
                  <button
                    onClick={() => void toggleBan(u)}
                    className={`px-3 py-1.5 rounded-xl font-black flex items-center gap-1 cursor-pointer ${u.is_banned ? 'bg-emerald-500 text-slate-950' : 'bg-rose-600 text-white'}`}
                  >
                    {u.is_banned ? <CheckCircle className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                    {u.is_banned ? 'Unban' : 'Ban'}
                  </button>
                </div>
              ))}
            </>
          )}

          {tab === 'content' && (
            <form onSubmit={addMission} className="glass-pill rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-black text-amber-300 flex items-center gap-1"><PlusCircle className="w-4 h-4" /> Create Live Mission</div>
              <input required value={mCode} onChange={(e) => setMCode(e.target.value)} placeholder="Mission code (e.g. event_sprint_500)" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              <input required value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="Mission title" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer">Publish Mission</button>
            </form>
          )}

          {tab === 'audit' &&
            audits.map((a) => (
              <div key={a.id} className="glass-pill rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span className="font-bold text-rose-200">{a.action} • {a.target_type}:{a.target_id}</span>
                <span className="text-slate-400">{a.ip_address}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
