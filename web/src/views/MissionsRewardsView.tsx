import React, { useEffect, useState } from 'react';
import { ArrowLeft, Award, Bell, Clock, Gift, Trophy } from 'lucide-react';
import type { AchievementRow, AppRoute, HistoryRow, LeaderboardRow, MeResponse, MissionRow, NotificationRow } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';
import { buildLocalMissions, loadLocalHistory } from '../services/localProfile';

interface Props {
  view: 'missions' | 'rewards' | 'rankings' | 'history' | 'notifications';
  me: MeResponse;
  isCloud: boolean;
  onRefreshMe: () => Promise<void>;
  onOpenAuth: () => void;
  onStartWorld: (worldId: string) => void;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const MissionsRewardsView: React.FC<Props> = ({
  view,
  me,
  isCloud,
  onRefreshMe,
  onOpenAuth,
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
    if (!isCloud) {
      if (view === 'missions') {
        setMissions(buildLocalMissions(me));
        setAchievements([]);
      } else if (view === 'history') {
        setHistory(loadLocalHistory());
      } else if (view === 'rankings') {
        try {
          setLeaderboard(await apiRequest<LeaderboardRow[]>('/api/game/leaderboard', {}, false));
        } catch {
          setLeaderboard([]);
        }
      }
      return;
    }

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
  }, [view, isCloud]);

  const claimMission = async (id: number) => {
    if (!isCloud) {
      onToast('Sign in to Cloud Account to claim synced mission rewards');
      onOpenAuth();
      return;
    }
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
    if (!isCloud) {
      onOpenAuth();
      return;
    }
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
    if (!isCloud) return;
    try {
      await apiRequest(`/api/player/notifications/${id}/read`, { method: 'POST' });
      await onRefreshMe();
      await load();
    } catch {
      // ignore
    }
  };

  const titleMap = {
    missions: { label: 'MISSIONS', icon: <Award className="w-5 h-5 text-emerald-300" aria-hidden="true" /> },
    rewards: { label: 'DAILY REWARDS', icon: <Gift className="w-5 h-5 text-pink-300" aria-hidden="true" /> },
    rankings: { label: 'LEADERBOARD', icon: <Trophy className="w-5 h-5 text-amber-300" aria-hidden="true" /> },
    history: { label: 'RUN LOG', icon: <Clock className="w-5 h-5 text-cyan-300" aria-hidden="true" /> },
    notifications: { label: 'INBOX', icon: <Bell className="w-5 h-5 text-sky-300" aria-hidden="true" /> }
  }[view];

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
          <h1 className="font-display text-lg font-black text-amber-300 flex items-center gap-2">
            {titleMap.icon} {titleMap.label}
          </h1>
          <div className="w-10" aria-hidden="true" />
        </div>

        <div className="flex-1 overflow-y-auto scroll-pane space-y-2.5 pr-1">
          {view === 'missions' && (
            <>
              {missions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                const ready = !m.claimed && m.progress >= m.target;
                return (
                  <div key={m.id} className="cyber-card rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-sm text-white">{m.title}</div>
                        <div className="text-[11px] text-cyan-300 font-bold tabular-nums">
                          {m.category} • +{m.reward_coins} Coins, +{m.reward_gems} Gems
                        </div>
                      </div>
                      {ready ? (
                        <button type="button" onClick={() => void claimMission(m.id)} className="touch-btn px-3.5 py-2 rounded-xl bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer">
                          Claim
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={m.claimed}
                          onClick={() => onStartWorld(me.profile.selected_world)}
                          className={`touch-btn px-3.5 py-2 rounded-xl font-black text-xs cursor-pointer ${m.claimed ? 'bg-slate-800 text-slate-400' : 'bg-blue-600 hover:bg-blue-500 text-white'}`}
                        >
                          {m.claimed ? 'Claimed' : 'Run'}
                        </button>
                      )}
                    </div>
                    <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-700" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-[11px] font-bold text-slate-300 text-right tabular-nums">{m.progress} / {m.target}</div>
                  </div>
                );
              })}

              {achievements.length > 0 && <div className="pt-2 text-xs font-black text-amber-300 uppercase">Achievements</div>}
              {achievements.map((a) => (
                <div key={a.code} className={`cyber-card rounded-2xl p-3 flex items-center justify-between gap-3 ${a.unlocked ? 'border-emerald-400/60' : 'opacity-75'}`}>
                  <div>
                    <div className="font-extrabold text-sm text-white">{a.title}</div>
                    <div className="text-xs text-slate-300">{a.description}</div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-black shrink-0 tabular-nums ${a.unlocked ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                    {a.unlocked ? 'Unlocked' : `+${a.reward_gems} Gems`}
                  </span>
                </div>
              ))}
            </>
          )}

          {view === 'rewards' &&
            (!isCloud || !rewards ? (
              <div className="cyber-card rounded-2xl p-5 text-center space-y-3">
                <Gift className="w-7 h-7 text-pink-300 mx-auto" aria-hidden="true" />
                <p className="text-xs text-slate-200">Daily Login Streaks &amp; Cloud Treasury require a signed-in Cloud Account.</p>
                <button type="button" onClick={onOpenAuth} className="touch-btn px-4 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">
                  Sign In to Claim Daily Rewards
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {rewards.daily_schedule.map((d) => {
                    const claimed = rewards.claimed_days.includes(d.day);
                    const next = rewards.claimed_days.length + 1 === d.day;
                    return (
                      <div key={d.day} className={`cyber-card rounded-2xl p-2.5 text-center ${claimed ? 'border-emerald-400' : next ? 'border-amber-300' : ''}`}>
                        <div className="text-xs font-black text-cyan-300">Day {d.day}</div>
                        <div className="text-xs font-bold text-white my-1">{d.label}</div>
                        <div className="text-[11px] font-black text-emerald-300">{claimed ? 'Claimed' : next ? 'Ready' : 'Locked'}</div>
                      </div>
                    );
                  })}
                </div>
                <button type="button" onClick={() => void claimDaily()} className="touch-btn w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-green-600 text-slate-950 font-black text-sm cursor-pointer">
                  Claim Daily Reward
                </button>
                <div className="pt-2 text-xs font-black text-cyan-300 uppercase">Recent Ledger</div>
                {rewards.recent_transactions.length === 0 ? (
                  <div className="text-xs text-slate-400 p-4 text-center">No transactions recorded yet.</div>
                ) : (
                  rewards.recent_transactions.map((t) => (
                    <div key={t.id} className="cyber-card rounded-xl px-3 py-2 flex items-center justify-between text-xs tabular-nums">
                      <span className="font-bold text-slate-200">{t.tx_type} ({t.reference})</span>
                      <span className="font-black text-amber-300">
                        {t.coins_delta !== 0 ? `${t.coins_delta > 0 ? '+' : ''}${t.coins_delta} Coins ` : ''}
                        {t.gems_delta !== 0 ? `${t.gems_delta > 0 ? '+' : ''}${t.gems_delta} Gems` : ''}
                      </span>
                    </div>
                  ))
                )}
              </>
            ))}

          {view === 'rankings' &&
            (leaderboard.length === 0 ? (
              <div className="cyber-card rounded-2xl p-6 text-center space-y-3">
                <Trophy className="w-7 h-7 text-amber-300 mx-auto" aria-hidden="true" />
                <p className="text-xs text-slate-200">
                  {isCloud ? 'Complete your first run to claim Rank #1!' : 'Connect to your Cloud Server to view live Global Rankings.'}
                </p>
                {!isCloud && (
                  <button type="button" onClick={onOpenAuth} className="touch-btn px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">
                    Connect Cloud Account
                  </button>
                )}
              </div>
            ) : (
              leaderboard.map((row) => (
                <div key={row.rank} className={`cyber-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between ${row.display_name === me.profile.display_name ? 'border-amber-400 bg-blue-950/60' : ''}`}>
                  <div className="flex items-center gap-3">
                    <span className="w-7 text-center font-black text-amber-300 tabular-nums">#{row.rank}</span>
                    <img src={`./assets/char_${row.avatar_id || 'king'}.jpg`} alt={row.display_name} className="w-9 h-9 rounded-full object-cover border border-cyan-400/50" />
                    <div>
                      <div className="font-extrabold text-sm text-white">{row.display_name}</div>
                      <div className="text-[11px] text-slate-300 tabular-nums">Lv.{row.level} • Best {row.best_distance}m</div>
                    </div>
                  </div>
                  <div className="font-black text-sm text-amber-300 tabular-nums">{row.high_score.toLocaleString()}</div>
                </div>
              ))
            ))}

          {view === 'history' &&
            (history.length === 0 ? (
              <div className="text-center text-xs text-slate-300 py-8">No completed runs recorded yet. Tap Run to begin!</div>
            ) : (
              history.map((h) => (
                <div key={h.id} className="cyber-card rounded-2xl p-3 flex items-center justify-between text-xs tabular-nums">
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
              <div className="text-center text-xs text-slate-300 py-8">
                {isCloud ? 'You are all caught up.' : 'Sign in to Cloud Account to receive server events & alerts.'}
              </div>
            ) : (
              notifs.map((n) => (
                <button
                  type="button"
                  key={n.id}
                  onClick={() => void markRead(n.id)}
                  className={`cyber-card w-full text-left rounded-2xl p-3.5 cursor-pointer ${n.is_read ? 'opacity-65' : 'border-cyan-400'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-white">{n.title}</span>
                    {!n.is_read && <span className="px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[10px] font-black">NEW</span>}
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{n.body}</p>
                </button>
              ))
            ))}
        </div>
      </div>
    </div>
  );
};
