import React, { useEffect, useState } from 'react';
import { ArrowLeft, Backpack, Coins, Gem, ShieldAlert, ShoppingBag, Zap } from 'lucide-react';
import type { AppRoute, HeroCharacter, InventoryItemRow, MeResponse, UpgradeDef } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';
import { FALLBACK_UPGRADES } from '../services/localProfile';

interface Props {
  initialTab: 'upgrades' | 'runners' | 'inventory' | 'store';
  me: MeResponse;
  isCloud: boolean;
  characters: HeroCharacter[];
  onRefreshMe: () => Promise<void>;
  onUpdateLocalMe: (updater: (cur: MeResponse) => MeResponse) => void;
  onOpenAuth: () => void;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const ShopInventoryView: React.FC<Props> = ({
  initialTab,
  me,
  isCloud,
  characters,
  onRefreshMe,
  onUpdateLocalMe,
  onOpenAuth,
  onNavigate,
  onToast
}) => {
  const [tab, setTab] = useState<'upgrades' | 'runners' | 'inventory' | 'store'>(initialTab);
  const [catalog, setCatalog] = useState<InventoryItemRow[]>([]);
  const [upgradeDefs, setUpgradeDefs] = useState<UpgradeDef[]>(FALLBACK_UPGRADES);
  const [monetization, setMonetization] = useState<{
    products: { product_id: string; title: string; amount_cents: number; coins: number; gems: number; remove_ads: boolean }[];
    admob_configured: boolean;
    play_billing_configured: boolean;
  } | null>(null);

  const loadData = async () => {
    if (!isCloud) {
      setUpgradeDefs(FALLBACK_UPGRADES);
      return;
    }
    try {
      const [inv, mon] = await Promise.all([
        apiRequest<{ catalog: InventoryItemRow[]; upgrade_catalog: UpgradeDef[] }>('/api/player/inventory'),
        apiRequest<{
          products: { product_id: string; title: string; amount_cents: number; coins: number; gems: number; remove_ads: boolean }[];
          admob_configured: boolean;
          play_billing_configured: boolean;
        }>('/api/monetization/catalog', {}, false)
      ]);
      setCatalog(inv.catalog);
      setUpgradeDefs(inv.upgrade_catalog);
      setMonetization(mon);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed loading shop');
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCloud]);

  const buyUpgrade = async (id: string) => {
    if (!isCloud) {
      const def = upgradeDefs.find((u) => u.id === id);
      if (!def) return;
      const lv = me.upgrades[id] || 1;
      if (lv >= def.maxLevel) return;
      const cost = def.baseCost * lv;
      if (me.profile.coins < cost) {
        onToast(`Need ${cost} Coins`);
        return;
      }
      onUpdateLocalMe((cur) => ({
        ...cur,
        profile: { ...cur.profile, coins: cur.profile.coins - cost },
        upgrades: { ...cur.upgrades, [id]: lv + 1 }
      }));
      audioService.powerup();
      onToast(`${def.name} upgraded to Lv.${lv + 1}!`);
      return;
    }
    try {
      await apiRequest('/api/player/upgrades/buy', { method: 'POST', body: JSON.stringify({ upgrade_id: id }) });
      audioService.powerup();
      await onRefreshMe();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upgrade failed');
    }
  };

  const buyHero = async (id: string) => {
    if (!isCloud) {
      const hero = characters.find((c) => c.id === id);
      if (!hero || me.unlocked_runners.includes(id)) return;
      if (me.profile.coins < hero.price) {
        onToast(`Need ${hero.price} Coins`);
        return;
      }
      onUpdateLocalMe((cur) => ({
        ...cur,
        profile: {
          ...cur.profile,
          coins: cur.profile.coins - hero.price,
          selected_runner: id,
          avatar_id: id
        },
        unlocked_runners: [...cur.unlocked_runners, id]
      }));
      audioService.victory();
      onToast(`Unlocked & equipped ${hero.name}!`);
      return;
    }
    try {
      await apiRequest('/api/player/shop/buy-character', { method: 'POST', body: JSON.stringify({ character_id: id }) });
      audioService.coin();
      await onRefreshMe();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Purchase failed');
    }
  };

  const buyItem = async (slug: string) => {
    if (!isCloud) {
      onToast('Sign in to Cloud Account to manage cloud inventory');
      onOpenAuth();
      return;
    }
    try {
      await apiRequest('/api/player/shop/buy-item', { method: 'POST', body: JSON.stringify({ item_slug: slug }) });
      audioService.coin();
      await onRefreshMe();
      await loadData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Purchase failed');
    }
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
          <h1 className="font-display text-lg sm:text-xl font-black text-amber-300 flex items-center gap-2">
            {tab === 'inventory' ? <Backpack className="w-5 h-5 text-violet-300" aria-hidden="true" /> : <ShoppingBag className="w-5 h-5 text-amber-300" aria-hidden="true" />}
            {tab === 'inventory' ? 'GEAR & INVENTORY' : 'CYBER ARMORY'}
          </h1>
          <div className="glass-pill px-3 py-1.5 rounded-full text-xs font-black text-amber-300 flex items-center gap-1 tabular-nums">
            <Coins className="w-3.5 h-3.5" aria-hidden="true" /> {me.profile.coins.toLocaleString()}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 mb-3 bg-slate-950/75 p-1.5 rounded-2xl text-xs font-black border border-slate-800" role="tablist" aria-label="Shop categories">
          {(['upgrades', 'runners', 'inventory', 'store'] as const).map((t) => (
            <button
              type="button"
              role="tab"
              aria-selected={tab === t}
              key={t}
              onClick={() => { audioService.click(); setTab(t); }}
              className={`touch-btn py-2 rounded-xl capitalize cursor-pointer transition ${tab === t ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto scroll-pane space-y-2.5 pr-1">
          {tab === 'upgrades' &&
            upgradeDefs.map((u) => {
              const lv = me.upgrades[u.id] || 1;
              const maxed = lv >= u.maxLevel;
              const cost = u.baseCost * lv;
              return (
                <div key={u.id} className="cyber-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-extrabold text-sm text-amber-300 flex items-center gap-1.5 tabular-nums">
                      <Zap className="w-4 h-4 text-cyan-300" aria-hidden="true" /> {u.name} (Lv.{lv}/{u.maxLevel})
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">{u.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={maxed}
                    onClick={() => void buyUpgrade(u.id)}
                    className={`touch-btn px-3.5 py-2 rounded-xl font-black text-xs shrink-0 tabular-nums cursor-pointer ${
                      maxed ? 'bg-emerald-500 text-slate-950' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    {maxed ? 'MAX' : `${cost} Coins`}
                  </button>
                </div>
              );
            })}

          {tab === 'runners' &&
            characters.map((c) => {
              const owned = me.unlocked_runners.includes(c.id);
              return (
                <div key={c.id} className="cyber-card rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={`./assets/char_${c.id}.jpg`} alt={c.name} className="w-12 h-12 rounded-xl object-cover border border-cyan-400/50 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-white truncate">{c.name}</div>
                      <div className="text-xs text-emerald-300 truncate">{c.perk}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={owned}
                    onClick={() => void buyHero(c.id)}
                    className={`touch-btn px-3.5 py-2 rounded-xl font-black text-xs shrink-0 tabular-nums cursor-pointer ${
                      owned ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    {owned ? 'Owned' : `${c.price} Coins`}
                  </button>
                </div>
              );
            })}

          {tab === 'inventory' &&
            (!isCloud ? (
              <div className="cyber-card rounded-2xl p-5 text-center space-y-3">
                <p className="text-xs text-slate-300">Cloud Gear &amp; Exo-Skins require a Cloud Account.</p>
                <button type="button" onClick={onOpenAuth} className="touch-btn px-4 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">
                  Sign In to Cloud
                </button>
              </div>
            ) : (
              catalog.map((it) => (
                <div key={it.slug} className="cyber-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-extrabold text-sm text-white">
                      {it.name} {it.owned_qty > 0 && <span className="text-emerald-300 tabular-nums">(x{it.owned_qty})</span>}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">{it.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void buyItem(it.slug)}
                    className="touch-btn px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs shrink-0 tabular-nums cursor-pointer"
                  >
                    {it.price_coins > 0 ? `${it.price_coins} Coins` : `${it.price_gems} Gems`}
                  </button>
                </div>
              ))
            ))}

          {tab === 'store' &&
            (!isCloud || !monetization ? (
              <div className="cyber-card rounded-2xl p-5 text-center space-y-3">
                <ShieldAlert className="w-7 h-7 text-amber-300 mx-auto" aria-hidden="true" />
                <p className="text-xs text-slate-200">
                  Play Store IAP &amp; Rewarded Ads are server-verified. Sign in to a connected Cloud Backend to view live SKUs.
                </p>
                <button type="button" onClick={onOpenAuth} className="touch-btn px-4 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer">
                  Connect Cloud Account
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="rounded-2xl bg-slate-900/85 border border-amber-400/40 p-3 text-xs text-amber-200 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
                  <div>
                    Server-verified Monetization: AdMob SSV ({monetization.admob_configured ? 'Active' : 'Needs ADMOB_SSV_KEY_PEM'}) &amp; Google Play Billing ({monetization.play_billing_configured ? 'Active' : 'Needs Service Account JSON'}).
                  </div>
                </div>
                {monetization.products.map((p) => (
                  <div key={p.product_id} className="cyber-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-extrabold text-sm text-white flex items-center gap-1.5">
                        <Gem className="w-4 h-4 text-cyan-300" aria-hidden="true" /> {p.title}
                      </div>
                      <div className="text-xs text-slate-300 tabular-nums">
                        SKU: {p.product_id} • ${(p.amount_cents / 100).toFixed(2)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToast('Configure Google Play Service Account in backend .env for live Android IAP verification.')}
                      className="touch-btn px-3.5 py-2 rounded-xl bg-slate-800 border border-cyan-400/40 text-cyan-200 font-black text-xs shrink-0 cursor-pointer"
                    >
                      Play Store IAP
                    </button>
                  </div>
                ))}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
