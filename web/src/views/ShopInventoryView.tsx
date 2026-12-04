import React, { useEffect, useState } from 'react';
import { ArrowLeft, Backpack, Coins, Gem, ShieldAlert, ShoppingBag, Zap } from 'lucide-react';
import type { AppRoute, HeroCharacter, InventoryItemRow, MeResponse, UpgradeDef } from '../types';
import { apiRequest } from '../services/api';
import { audioService } from '../services/audio';

interface Props {
  initialTab: 'upgrades' | 'runners' | 'inventory' | 'store';
  me: MeResponse;
  characters: HeroCharacter[];
  onRefreshMe: () => Promise<void>;
  onNavigate: (r: AppRoute) => void;
  onToast: (m: string) => void;
}

export const ShopInventoryView: React.FC<Props> = ({
  initialTab,
  me,
  characters,
  onRefreshMe,
  onNavigate,
  onToast
}) => {
  const [tab, setTab] = useState<'upgrades' | 'runners' | 'inventory' | 'store'>(initialTab);
  const [catalog, setCatalog] = useState<InventoryItemRow[]>([]);
  const [upgradeDefs, setUpgradeDefs] = useState<UpgradeDef[]>([]);
  const [monetization, setMonetization] = useState<{
    products: { product_id: string; title: string; amount_cents: number; coins: number; gems: number; remove_ads: boolean }[];
    admob_configured: boolean;
    play_billing_configured: boolean;
  } | null>(null);

  const loadData = async () => {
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
  }, []);

  const buyUpgrade = async (id: string) => {
    try {
      await apiRequest('/api/player/upgrades/buy', { method: 'POST', body: JSON.stringify({ upgrade_id: id }) });
      audioService.powerup();
      await onRefreshMe();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upgrade failed');
    }
  };

  const buyHero = async (id: string) => {
    try {
      await apiRequest('/api/player/shop/buy-character', { method: 'POST', body: JSON.stringify({ character_id: id }) });
      audioService.coin();
      await onRefreshMe();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Purchase failed');
    }
  };

  const buyItem = async (slug: string) => {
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
    <div className="flex-1 flex flex-col p-3 max-w-xl w-full mx-auto z-20 overflow-hidden">
      <div className="glass-panel rounded-3xl p-4 flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => { audioService.click(); onNavigate('menu'); }} className="glass-pill w-9 h-9 rounded-full flex items-center justify-center cursor-pointer">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="font-display text-xl font-bold text-amber-300 flex items-center gap-2">
            {tab === 'inventory' ? <Backpack className="w-5 h-5 text-violet-300" /> : <ShoppingBag className="w-5 h-5 text-amber-300" />}
            {tab === 'inventory' ? 'INVENTORY & GEAR' : 'SHOP & UPGRADES'}
          </h2>
          <div className="glass-pill px-3 py-1 rounded-full text-xs font-black text-amber-300 flex items-center gap-1">
            <Coins className="w-3.5 h-3.5" /> {me.profile.coins.toLocaleString()}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 mb-3 bg-slate-900/70 p-1 rounded-xl text-xs font-black">
          {(['upgrades', 'runners', 'inventory', 'store'] as const).map((t) => (
            <button
              key={t}
              onClick={() => { audioService.click(); setTab(t); }}
              className={`py-2 rounded-lg capitalize cursor-pointer ${tab === t ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {tab === 'upgrades' &&
            upgradeDefs.map((u) => {
              const lv = me.upgrades[u.id] || 1;
              const maxed = lv >= u.maxLevel;
              const cost = u.baseCost * lv;
              return (
                <div key={u.id} className="glass-pill rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sm text-amber-300 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-cyan-300" /> {u.name} (Lv.{lv}/{u.maxLevel})
                    </div>
                    <div className="text-xs text-slate-300">{u.desc}</div>
                  </div>
                  <button
                    disabled={maxed}
                    onClick={() => void buyUpgrade(u.id)}
                    className={`px-3 py-1.5 rounded-xl font-black text-xs cursor-pointer ${maxed ? 'bg-emerald-500 text-slate-950' : 'bg-amber-400 text-slate-950'}`}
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
                <div key={c.id} className="glass-pill rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <img src={`./assets/char_${c.id}.jpg`} alt={c.name} className="w-11 h-11 rounded-xl object-cover" />
                    <div>
                      <div className="font-extrabold text-sm text-white">{c.name}</div>
                      <div className="text-xs text-emerald-300">{c.perk}</div>
                    </div>
                  </div>
                  <button
                    disabled={owned}
                    onClick={() => void buyHero(c.id)}
                    className={`px-3 py-1.5 rounded-xl font-black text-xs cursor-pointer ${owned ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-400 text-slate-950'}`}
                  >
                    {owned ? 'Owned' : `${c.price} Coins`}
                  </button>
                </div>
              );
            })}

          {tab === 'inventory' &&
            catalog.map((it) => (
              <div key={it.slug} className="glass-pill rounded-2xl p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-sm text-white">
                    {it.name} {it.owned_qty > 0 && <span className="text-emerald-300">(x{it.owned_qty})</span>}
                  </div>
                  <div className="text-xs text-slate-300">{it.description}</div>
                </div>
                <button
                  onClick={() => void buyItem(it.slug)}
                  className="px-3 py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  {it.price_coins > 0 ? `${it.price_coins} Coins` : `${it.price_gems} Gems`}
                </button>
              </div>
            ))}

          {tab === 'store' && monetization && (
            <div className="space-y-2.5">
              <div className="rounded-2xl bg-slate-900/80 border border-amber-400/40 p-3 text-xs text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <div>
                  Server-verified Monetization: AdMob SSV ({monetization.admob_configured ? 'Active' : 'Needs ADMOB_SSV_KEY_PEM'}) &amp; Google Play Billing ({monetization.play_billing_configured ? 'Active' : 'Needs Service Account JSON'}). Fake rewards are disabled.
                </div>
              </div>
              {monetization.products.map((p) => (
                <div key={p.product_id} className="glass-pill rounded-2xl p-3 flex items-center justify-between">
                  <div>
                    <div className="font-extrabold text-sm text-white flex items-center gap-1.5">
                      <Gem className="w-4 h-4 text-cyan-300" /> {p.title}
                    </div>
                    <div className="text-xs text-slate-300">
                      SKU: {p.product_id} • ${(p.amount_cents / 100).toFixed(2)}
                    </div>
                  </div>
                  <button
                    onClick={() => onToast('Configure Google Play Service Account in backend .env for live Android IAP verification.')}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 border border-cyan-400/40 text-cyan-200 font-black text-xs cursor-pointer"
                  >
                    Play Store IAP
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
