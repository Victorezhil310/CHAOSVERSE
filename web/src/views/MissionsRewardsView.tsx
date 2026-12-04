import React, { useEffect, useState } from 'react';
import { ArrowLeft, Award, Bell, Clock, Gift, Trophy } from 'lucide-react';
import type { AchievementRow, AppRoute, HistoryRow, LeaderboardRow, MeResponse, MissionRow, NotificationRow } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';

interface Props {
  view: 'missions' | 'rewards' | 'rankings' | 'history' | 'notifications';
  me: MeResponse;
  onRefreshMe: () => Promise<void>;
  onStartWorld: (worldId: string) => void;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const MissionsRewardsView: React.FC<Props> = ({
  view,
  me,
  onRefreshMe,
  onStartWorld,
  onNavigate,
  onToast
}) => {
  const [missions, setMissions] = useState<MissionRow[]>([]);
  const [achievements, setAchievements] = useState<AchievementRow[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [notifs, setNotifs] = useState<NotificationRow[]>([]);
  const [rewards, setRewards] = useState<{
    daily_schedule: { day: number; label: string; coins: number; gems: number }[];
    claimed_days: number[];
    recent_transactions: { id: number; tx_type: string; coins_delta: number; gems_delta: number; reference: string }[];
  } | null>(null);

  const load = async () => {
    try {
      if (view === 'missions') {
        const res = await apiRequest<{ missions: MissionRow[]; achievements: AchievementRow[] }>('/api/player/missions');
        setMissions(res.missions);
        setAchievements(res.achievements);
      } else if (view === 'rankings') {
        setLeaderboard(await apiRequest<LeaderboardRow[]>('/api/game/leaderboard', {}, false));
      } else if (view === 'history') {
        setHistory(await apiRequest<HistoryRow[]>('/api/player/history'));
      } else if (view === 'notifications') {
        setNotifs(await apiRequest<NotificationRow[]>('/api/player/notifications'));
      } else if (view === 'rewards') {
        setRewards(await apiRequest('/api/player/rewards'));
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load records');
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const claimMission = async (id: number) => {
    try {
      await apiRequest(`/api/player/missions/${id}/claim`, { method: 'POST' });
      audioService.victory();
      await onRefreshMe();
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Claim failed');
    }
  };

  const claimDaily = async () => {
    try {
      const r = await apiRequest<{ label: string }>('/api/player/daily-bonus/claim', { method: 'POST' });
      audioService.victory();
      onToast(`Claimed ${r.label}!`);
      await onRefreshMe();
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Daily bonus unavailable');
    }
  };

  const markRead = async (id: number) => {
    try {
      await apiRequest(`/api/player/notifications/${id}/read`, { method: 'POST' });
      await onRefreshMe();
      await load();
    } catch {
      // ignore
    }
  };

  const titleMap = {
    missions: { label: 'MISSIONS & ACHIEVEMENTS', icon: <Award className="w-5 h-5 text-emerald-300" /> },
    rewards: { label: 'REWARDS & DAILY BONUS', icon: <Gift className="w-5 h-5 text-pink-300" /> },
    rankings: { label: 'GLOBAL LEADERBOARD', icon: <Trophy className="w-5 h-5 text-amber-300" /> },
    history: { label: 'GAME HISTORY', icon: <Clock className="w-5 h-5 text-cyan-300" /> },
    notifications: { label: 'NOTIFICATIONS', icon: <Bell className="w-5 h-5 text-sky-300" /> }
  }[view];

  return (
    <div className="flex-1 flex flex-col p-3 max-w-xl w-full mx-auto z-20 overflow-hidden">
      <div className="glass-panel rounded-3xl p-4 flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => { audioService.click(); onNavigate('menu'); }} className="glass-pill w-9 h-9 rounded-full flex items-center justify-center cursor-pointer">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="font-display text-lg font-bold text-amber-300 flex items-center gap-2">
            {titleMap.icon} {titleMap.label}
          </h2>
          <div className="w-9" />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {view === 'missions' && (
            <>
              {missions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                const ready = !m.claimed && m.progress >= m.target;
                return (
                  <div key={m.id} className="glass-pill rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-extrabold text-sm text-white">{m.title}</div>
                        <div className="text-[11px] text-cyan-300 font-bold">
                          {m.category} • +{m.reward_coins} Coins, +{m.reward_gems} Gems
                        </div>
                      </div>
                      {ready ? (
                        <button onClick={() => void claimMission(m.id)} className="px-3 py-1.5 rounded-xl bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer">
                          Claim
                        </button>
                      ) : (
                        <button
                          disabled={m.claimed}
                          onClick={() => onStartWorld(me.profile.selected_world)}
                          className={`px-3 py-1.5 rounded-xl font-black text-xs cursor-pointer ${m.claimed ? 'bg-slate-800 text-slate-400' : 'bg-blue-600 text-white'}`}
                        >
                          {m.claimed ? 'Claimed' : 'Run'}
                        </button>
                      )}
                    </div>
                    <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-700">
                      <div className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-[11px] font-bold text-slate-300 text-right">{m.progress} / {m.target}</div>
                  </div>
                );
              })}

              <div className="pt-2 text-xs font-black text-amber-300 uppercase">Achievements</div>
              {achievements.map((a) => (
                <div key={a.code} className={`glass-pill rounded-2xl p-3 flex items-center justify-between ${a.unlocked ? 'border-emerald-400/60' : 'opacity-70'}`}>
                  <div>
                    <div className="font-extrabold text-sm text-white">{a.title}</div>
                    <div className="text-xs text-slate-300">{a.description}</div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-black ${a.unlocked ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                    {a.unlocked ? 'Unlocked' : `+${a.reward_gems} Gems`}
                  </span>
                </div>
              ))}
            </>
          )}

          {view === 'rewards' && rewards && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {rewards.daily_schedule.map((d) => {
                  const claimed = rewards.claimed_days.includes(d.day);
                  const next = rewards.claimed_days.length + 1 === d.day;
                  return (
                    <div key={d.day} className={`glass-pill rounded-2xl p-2.5 text-center ${claimed ? 'border-emerald-400' : next ? 'border-amber-300' : ''}`}>
                      <div className="text-xs font-black text-cyan-300">Day {d.day}</div>
                      <div className="text-xs font-bold text-white my-1">{d.label}</div>
                      <div className="text-[11px] font-black text-emerald-300">{claimed ? 'Claimed' : next ? 'Ready' : 'Locked'}</div>
                    </div>
                  );
                })}
              </div>
              <button onClick={() => void claimDaily()} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-green-600 text-slate-950 font-black text-sm cursor-pointer">
                Claim Daily Reward
              </button>
              <div className="pt-2 text-xs font-black text-cyan-300 uppercase">Recent Ledger</div>
              {rewards.recent_transactions.length === 0 ? (
                <div className="text-xs text-slate-400 p-4 text-center">No transactions recorded yet.</div>
              ) : (
                rewards.recent_transactions.map((t) => (
                  <div key={t.id} className="glass-pill rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">{t.tx_type} ({t.reference})</span>
                    <span className="font-black text-amber-300">
                      {t.coins_delta !== 0 ? `${t.coins_delta > 0 ? '+' : ''}${t.coins_delta} Coins ` : ''}
                      {t.gems_delta !== 0 ? `${t.gems_delta > 0 ? '+' : ''}${t.gems_delta} Gems` : ''}
                    </span>
                  </div>
                ))
              )}
            </>
          )}

          {view === 'rankings' &&
            (leaderboard.length === 0 ? (
              <div className="text-center text-xs text-slate-300 py-8">Complete your first run to claim Rank #1!</div>
            ) : (
              leaderboard.map((row) => (
                <div key={row.rank} className={`glass-pill rounded-2xl px-3 py-2.5 flex items-center justify-between ${row.display_name === me.profile.display_name ? 'border-amber-400 bg-blue-900/50' : ''}`}>
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center font-black text-amber-300">#{row.rank}</span>
                    <img src={`./assets/char_${row.avatar_id || 'king'}.jpg`} alt={row.display_name} className="w-8 h-8 rounded-full object-cover" />
                    <div>
                      <div className="font-extrabold text-sm text-white">{row.display_name}</div>
                      <div className="text-[11px] text-slate-300">Lv.{row.level} • Best {row.best_distance}m</div>
                    </div>
                  </div>
                  <div className="font-black text-sm text-amber-300">{row.high_score.toLocaleString()}</div>
                </div>
              ))
            ))}

          {view === 'history' &&
            (history.length === 0 ? (
              <div className="text-center text-xs text-slate-300 py-8">No completed runs recorded yet. Tap Play to start!</div>
            ) : (
              history.map((h) => (
                <div key={h.id} className="glass-pill rounded-2xl p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-extrabold text-white capitalize">{h.world_id} • {h.runner_id}</div>
                    <div className="text-slate-300">{h.distance}m in {h.duration_sec}s</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-amber-300">{h.score.toLocaleString()} PTS</div>
                    <div className="text-cyan-300">+{h.coins_earned} Coins / +{h.gems_earned} Gems</div>
                  </div>
                </div>
              ))
            ))}

          {view === 'notifications' &&
            (notifs.length === 0 ? (
              <div className="text-center text-xs text-slate-300 py-8">You are all caught up.</div>
            ) : (
              notifs.map((n) => (
                <div key={n.id} onClick={() => void markRead(n.id)} className={`glass-pill rounded-2xl p-3 cursor-pointer ${n.is_read ? 'opacity-65' : 'border-cyan-400'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-white">{n.title}</span>
                    {!n.is_read && <span className="px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[10px] font-black">NEW</span>}
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{n.body}</p>
                </div>
              ))
            ))}
        </div>
      </div>
    </div>
  );
};
