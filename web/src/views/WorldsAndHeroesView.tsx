import React from 'react';
import { ArrowLeft, Check, Crown, Globe, Play, RotateCw } from 'lucide-react';
import type { WorldTheme } from '../engine/ChaosVerseEngine';
import type { AppRoute, HeroCharacter, MeResponse } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';

interface Props {
  mode: 'worlds' | 'heroes';
  me: MeResponse;
  isCloud: boolean;
  worlds: WorldTheme[];
  characters: HeroCharacter[];
  onRefreshMe: () => Promise<void>;
  onUpdateLocalMe: (updater: (cur: MeResponse) => MeResponse) => void;
  onStartWorld: (worldId: string) => void;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const WorldsAndHeroesView: React.FC<Props> = ({
  mode,
  me,
  isCloud,
  worlds,
  characters,
  onRefreshMe,
  onUpdateLocalMe,
  onStartWorld,
  onNavigate,
  onToast
}) => {
  const selectWorld = async (worldId: string) => {
    if (!isCloud) {
      onUpdateLocalMe((cur) => ({
        ...cur,
        profile: { ...cur.profile, selected_world: worldId }
      }));
      audioService.coin();
      return;
    }
    try {
      await apiRequest('/api/player/profile', {
        method: 'PATCH',
        body: JSON.stringify({ selected_world: worldId })
      });
      await onRefreshMe();
      audioService.coin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to switch world');
    }
  };

  const selectHero = async (heroId: string) => {
    if (!me.unlocked_runners.includes(heroId)) {
      onToast('Unlock this Hero inside Shop first!');
      onNavigate('shop');
      return;
    }
    if (!isCloud) {
      onUpdateLocalMe((cur) => ({
        ...cur,
        profile: { ...cur.profile, selected_runner: heroId, avatar_id: heroId }
      }));
      audioService.click();
      return;
    }
    try {
      await apiRequest('/api/player/profile', {
        method: 'PATCH',
        body: JSON.stringify({ selected_runner: heroId, avatar_id: heroId })
      });
      await onRefreshMe();
      audioService.click();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to equip hero');
    }
  };

  const activeHero = characters.find((c) => c.id === me.profile.selected_runner) || characters[0];

  if (mode === 'heroes') {
    return (
      <div className="flex-1 flex flex-col justify-between p-1 sm:p-2 max-w-xl w-full mx-auto z-20 pointer-events-none">
        {/* Top Header over live 3D Hero Pedestal */}
        <div className="flex items-center justify-between gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => { audioService.click(); onNavigate('menu'); }}
            aria-label="Back to main hub"
            className="touch-btn glass-pill w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:border-cyan-300"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="glass-pill px-4 py-1.5 rounded-full flex items-center gap-2 text-xs font-extrabold text-amber-300">
            <Crown className="w-4 h-4" aria-hidden="true" />
            <span>HERO HANGAR</span>
          </div>

          <div className="glass-pill px-3 py-1.5 rounded-full text-[11px] font-bold text-cyan-200 flex items-center gap-1.5">
            <RotateCw className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
            <span>Drag 3D</span>
          </div>
        </div>

        {/* Bottom Frosted Hero Roster Drawer leaving center 3D model unobstructed */}
        <div className="glass-panel rounded-3xl p-4 flex flex-col gap-3 max-h-[52dvh] pointer-events-auto">
          {activeHero && (
            <div className="flex items-center justify-between gap-2 px-1">
              <div>
                <div className="font-display text-base sm:text-lg font-black text-white">{activeHero.name}</div>
                <div className="text-xs font-bold text-emerald-300">
                  {activeHero.title} • {activeHero.perk}
                </div>
              </div>
              <button
                type="button"
                onClick={() => { audioService.click(); onStartWorld(me.profile.selected_world); }}
                className="arcade-cta touch-btn px-4 py-2 rounded-xl text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" aria-hidden="true" />
                Deploy
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto scroll-pane space-y-2 pr-1">
            {characters.map((c) => {
              const owned = me.unlocked_runners.includes(c.id);
              const selected = me.profile.selected_runner === c.id;
              return (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => void selectHero(c.id)}
                  className={`touch-btn w-full text-left rounded-2xl p-3 border-2 transition cursor-pointer flex items-center justify-between gap-3 bg-slate-900/75 ${
                    selected ? 'border-amber-300 bg-blue-950/60' : 'border-slate-700/80 hover:border-cyan-400'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={`./assets/char_${c.id}.jpg`}
                      alt={c.name}
                      className="w-12 h-12 rounded-xl object-cover border border-cyan-400/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-white truncate">{c.name}</div>
                      <div className="text-xs text-cyan-200 truncate">{c.title}</div>
                      <div className="text-[11px] font-bold text-emerald-300">{c.perk}</div>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1.5 rounded-full text-xs font-black shrink-0 ${
                      selected
                        ? 'bg-amber-400 text-slate-950'
                        : owned
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-slate-800 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    {selected ? 'Equipped' : owned ? 'Select' : `${c.price} Coins`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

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
          <h1 className="font-display text-lg sm:text-xl font-black text-amber-300 flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-300" aria-hidden="true" />
            CYBER SECTORS
          </h1>
          <span className="glass-pill px-3 py-1.5 rounded-full text-xs font-black text-cyan-200 tabular-nums">
            Best {me.profile.best_distance}m
          </span>
        </div>

        <div className="flex-1 overflow-y-auto scroll-pane space-y-3 pr-1">
          {worlds.map((w) => {
            const active = me.profile.selected_world === w.id;
            return (
              <button
                type="button"
                key={w.id}
                onClick={() => void selectWorld(w.id)}
                style={{ background: `linear-gradient(135deg, ${w.sky}dd, ${w.ground}ee)` }}
                className={`touch-btn w-full text-left rounded-2xl p-4 border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                  active ? 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.3)]' : 'border-white/20 hover:border-cyan-300'
                }`}
              >
                <div>
                  <div className="font-display text-lg font-black text-white">{w.name}</div>
                  <div className="text-xs font-bold text-cyan-200 mt-0.5 tabular-nums">
                    Sector: {w.biome.toUpperCase()} • Speed x{(w.speed_multiplier || 1).toFixed(2)}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black shrink-0 ${active ? 'bg-amber-400 text-slate-950' : 'bg-slate-950/60 text-cyan-200'}`}>
                  {active ? <Check className="w-5 h-5" aria-hidden="true" /> : '›'}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => { audioService.click(); onStartWorld(me.profile.selected_world); }}
          className="arcade-cta touch-btn mt-3 w-full py-3.5 rounded-2xl text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" /> LAUNCH SELECTED SECTOR
        </button>
      </div>
    </div>
  );
};
