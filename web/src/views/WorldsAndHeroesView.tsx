import React from 'react';
import { ArrowLeft, Check, Crown, Globe, Play } from 'lucide-react';
import type { WorldTheme } from '../engine/ChaosVerseEngine';
import type { AppRoute, HeroCharacter, MeResponse } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';

interface Props {
  mode: 'worlds' | 'heroes';
  me: MeResponse;
  worlds: WorldTheme[];
  characters: HeroCharacter[];
  onRefreshMe: () => Promise<void>;
  onStartWorld: (worldId: string) => void;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const WorldsAndHeroesView: React.FC<Props> = ({
  mode,
  me,
  worlds,
  characters,
  onRefreshMe,
  onStartWorld,
  onNavigate,
  onToast
}) => {
  const selectWorld = async (worldId: string) => {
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

  return (
    <div className="flex-1 flex flex-col p-3 max-w-xl w-full mx-auto z-20 overflow-hidden">
      <div className="glass-panel rounded-3xl p-4 flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => { audioService.click(); onNavigate('menu'); }}
            className="glass-pill w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="font-display text-xl font-bold text-amber-300 flex items-center gap-2">
            {mode === 'worlds' ? <Globe className="w-5 h-5 text-cyan-300" /> : <Crown className="w-5 h-5 text-amber-300" />}
            {mode === 'worlds' ? 'NEW WORLDS & ARENAS' : 'HERO COLLECTION'}
          </h2>
          <span className="glass-pill px-3 py-1 rounded-full text-xs font-black text-cyan-200">
            Best {me.profile.best_distance}m
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {mode === 'worlds'
            ? worlds.map((w) => {
                const active = me.profile.selected_world === w.id;
                return (
                  <div
                    key={w.id}
                    onClick={() => void selectWorld(w.id)}
                    style={{ background: `linear-gradient(135deg, ${w.sky}cc, ${w.ground}cc)` }}
                    className={`rounded-2xl p-4 border-2 transition cursor-pointer flex items-center justify-between ${
                      active ? 'border-amber-300 shadow-lg' : 'border-white/20 hover:border-cyan-300'
                    }`}
                  >
                    <div>
                      <div className="font-display text-lg font-bold text-white">{w.name}</div>
                      <div className="text-xs font-bold text-cyan-200">
                        Biome: {w.biome.toUpperCase()} • Speed x{(w.speed_multiplier || 1).toFixed(2)}
                      </div>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-slate-950/60 flex items-center justify-center text-amber-300 font-black">
                      {active ? <Check className="w-5 h-5" /> : '›'}
                    </div>
                  </div>
                );
              })
            : characters.map((c) => {
                const owned = me.unlocked_runners.includes(c.id);
                const selected = me.profile.selected_runner === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => void selectHero(c.id)}
                    className={`rounded-2xl p-3 border-2 transition cursor-pointer flex items-center justify-between bg-slate-900/65 ${
                      selected ? 'border-amber-300' : 'border-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={`./assets/char_${c.id}.jpg`}
                        alt={c.name}
                        className="w-12 h-12 rounded-xl object-cover border border-cyan-400/50"
                      />
                      <div>
                        <div className="font-extrabold text-sm text-amber-200">
                          {c.name} <span className="text-cyan-300 font-bold">• {c.title}</span>
                        </div>
                        <div className="text-xs font-bold text-emerald-300">{c.perk}</div>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-black ${selected ? 'bg-amber-400 text-slate-950' : owned ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>
                      {selected ? 'Equipped' : owned ? 'Select' : `${c.price} Coins`}
                    </span>
                  </div>
                );
              })}
        </div>

        <button
          onClick={() => onStartWorld(me.profile.selected_world)}
          className="mt-3 w-full py-3 rounded-2xl bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-slate-950" /> LAUNCH RUN NOW
        </button>
      </div>
    </div>
  );
};
