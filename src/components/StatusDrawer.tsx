import React, { useState } from 'react';
import { X, Shield, Map, Backpack, Lock } from 'lucide-react';
import {
  ACCESSORY_CATALOG,
  CONSUMABLE_CATALOG,
  DISTRICT_LABELS,
  FRONTLINE_HEROES,
  SUPPORT_CARD_CATALOG,
  WEAPON_CATALOG,
} from '../data/gameCatalog';
import { CHARACTER_REGISTRY } from '../config/assetRegistry';
import { computeHeroCombatStats } from '../engine/battleEngine';
import { formatExactDate } from '../engine/storyEngine';
import { BaroqueFrame } from './BaroqueFrame';
import { SmartAsset } from './SmartAsset';
import { BreakAttrIcon, ItemSvgIcon, SilverCoinIcon } from './SvgIcons';
import { PocketWatchBadge } from './PocketWatchBadge';
import type { RunState, SkillModuleKey } from '../types/game';

interface StatusDrawerProps {
  runState: RunState;
  onClose: () => void;
  onSwapSkillModule: (heroId: string, mod: SkillModuleKey) => void;
  onEquipAccessory: (heroId: string, accId: string | null) => void;
  onSetSupportSlot: (slotIndex: number, supportId: string) => void;
}

/**
 * Inspector Dossier & Combat Prep Modal.
 * Strict redlines enforced:
 * - Zero affection/trust bars or numbers.
 * - Zero numeric soul wear / corruption / awakening / loyal tendency displays.
 * - Zero spoilers regarding Milia or late-game twists.
 */
export const StatusDrawer: React.FC<StatusDrawerProps> = ({
  runState,
  onClose,
  onSwapSkillModule,
  onEquipAccessory,
  onSetSupportSlot,
}) => {
  const [tab, setTab] = useState<'party' | 'intel' | 'bag'>('party');

  const recruitedSupports = Object.values(runState.heroines)
    .filter((h) => h.recruited && !runState.party.frontline.includes(h.id))
    .map((h) => h.id);

  const unlockedSupportCards = [...new Set([...runState.party.support, ...runState.party.bench, ...recruitedSupports])]
    .filter((id) => Boolean(SUPPORT_CARD_CATALOG[id]));
  const activeSupportSlots = runState.party.support.filter((id) => Boolean(SUPPORT_CARD_CATALOG[id])).slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 md:p-6"
      data-testid="status-drawer"
    >
      <BaroqueFrame className="flex max-h-[88vh] w-full max-w-4xl flex-col p-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/35 pb-3">
          <div className="flex items-center gap-3">
            <PocketWatchBadge hiddenSoulWear={runState.protagonist.soul_wear} size="sm" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-[0.16em] text-[#F5DE98]">
                督察使档案与战局总览
              </h2>
              <div className="flex items-center gap-3 text-xs text-[#CBBBA6]">
                <span>{formatExactDate(runState.timeline)}</span>
                <span>全队等级 Lv.{runState.progression.level}</span>
                <span className="inline-flex items-center gap-1 text-[#F3D98B]">
                  <SilverCoinIcon className="h-3.5 w-3.5" />
                  {runState.macro.funds} S
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭档案"
            className="rounded-sm border border-[#A8842E]/70 p-1.5 text-[#D8C7B2] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Clean Tabs */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('party')}
            className={`flex items-center gap-1.5 rounded-sm border px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'party'
                ? 'border-[#F3D98B] bg-[#841629] text-white'
                : 'border-[#A8842E]/50 bg-[#17080B] text-[#CBBBA6]'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>同伴档案与装备</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('intel')}
            className={`flex items-center gap-1.5 rounded-sm border px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'intel'
                ? 'border-[#F3D98B] bg-[#841629] text-white'
                : 'border-[#A8842E]/50 bg-[#17080B] text-[#CBBBA6]'
            }`}
          >
            <Map className="h-3.5 w-3.5" />
            <span>六区战局情报</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('bag')}
            className={`flex items-center gap-1.5 rounded-sm border px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'bag'
                ? 'border-[#F3D98B] bg-[#841629] text-white'
                : 'border-[#A8842E]/50 bg-[#17080B] text-[#CBBBA6]'
            }`}
          >
            <Backpack className="h-3.5 w-3.5" />
            <span>行囊与线索</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {tab === 'party' && (
            <div className="space-y-4">
              {/* Frontline Units (Reven first) */}
              <div className="space-y-3">
                {runState.party.frontline.map((heroId) => {
                  const stats = computeHeroCombatStats(heroId, runState);
                  const def = FRONTLINE_HEROES[heroId];
                  const loadout = runState.equipment[heroId];
                  const weapon = loadout ? WEAPON_CATALOG[loadout.weaponId] : null;
                  const mod = runState.skillModules[heroId] || 'A';
                  if (!def) return null;

                  return (
                    <div
                      key={heroId}
                      className="rounded-sm border border-[#A8842E]/65 bg-[#19080C]/92 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <SmartAsset
                            kind="sprite"
                            assetKey={heroId}
                            compactCard
                            objectTopCenter
                            className="h-14 w-14 shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-display text-base font-bold text-[#FFF4DC]">
                                {def.name}
                              </span>
                              <span className="rounded-sm border border-[#D4AF37]/50 bg-[#2E0E16] px-2 py-0.5 text-[10px] text-[#F5DE98]">
                                {def.moniker}
                              </span>
                              <span className="rounded-sm bg-[#6E1826] px-2 py-0.5 text-[10px] text-white">
                                前排主力
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-3 font-num text-xs text-[#E5D3BC]">
                              <span>HP {stats.maxHp}</span>
                              <span>攻击 {stats.atk}</span>
                              <span>防御 {stats.def}</span>
                              <span>速度 {stats.spd}</span>
                              <span className="inline-flex items-center gap-1 text-[#F3D98B]">
                                破盾属性 <BreakAttrIcon attr={def.primaryAttr} className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* A/B Module Switcher */}
                        <div className="flex gap-1.5">
                          {(['A', 'B'] as SkillModuleKey[]).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => onSwapSkillModule(heroId, m)}
                              className={`rounded-sm border px-2.5 py-1 text-[11px] cursor-pointer ${
                                mod === m
                                  ? 'border-[#F3D98B] bg-[#8E182B] text-white'
                                  : 'border-[#A8842E]/50 bg-[#120608] text-[#CBBBA6]'
                              }`}
                            >
                              {def.moduleLabels[m]}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 2-Slot Equipment Row */}
                      <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#D4AF37]/20 pt-3 md:grid-cols-2">
                        <div className="flex items-center gap-2 rounded-sm border border-[#A8842E]/40 bg-[#130609] px-3 py-2">
                          <ItemSvgIcon iconKey="weapon" className="h-4 w-4 shrink-0" />
                          <div className="text-xs">
                            <span className="text-[#B8A692]">槽位 1 专属武器：</span>
                            <span className="font-bold text-[#F5DE98]">
                              {weapon?.name} (Lv.{loadout?.weaponLevel || 1})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-sm border border-[#A8842E]/40 bg-[#130609] px-3 py-2">
                          <div className="flex items-center gap-2 text-xs">
                            <ItemSvgIcon iconKey="accessory" className="h-4 w-4 shrink-0" />
                            <span className="text-[#B8A692]">槽位 2 饰品：</span>
                          </div>
                          <select
                            aria-label={`${def.name}饰品选择`}
                            value={loadout?.accessoryId || ''}
                            onChange={(e) => onEquipAccessory(heroId, e.target.value || null)}
                            className="rounded-sm border border-[#A8842E]/65 bg-[#220B10] px-2 py-0.5 text-xs text-[#FFF4DC]"
                          >
                            <option value="">未装备</option>
                            {runState.ownedAccessories.map((accId) => {
                              const acc = ACCESSORY_CATALOG[accId];
                              if (!acc) return null;
                              return (
                                <option key={accId} value={accId}>
                                  {acc.name}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      </div>

                      <div className="mt-2 text-[11px] text-[#CBBBA6]">
                        <span className="font-bold text-[#D4AF37]">被动光环 · {def.passiveName}：</span>
                        {def.passiveDesc}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Support Lineup (Max 3 Slots · Free Pre-Battle Swap) */}
              {unlockedSupportCards.length > 0 && (
                <div className="space-y-2.5" data-testid="support-lineup-manager">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display text-xs font-bold tracking-[0.14em] text-[#D4AF37]">
                      后排支援编队（3+3 编制 · 上限 3 槽 · 战前自由替换）
                    </div>
                    <span className="text-[11px] text-[#CBBBA6]">
                      已解锁支援卡：{unlockedSupportCards.length} 张（战斗每回合限发动 1 张）
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                    {[0, 1, 2].map((slotIdx) => {
                      const currentId = activeSupportSlots[slotIdx] || '';
                      const card = currentId ? SUPPORT_CARD_CATALOG[currentId] : null;
                      return (
                        <div
                          key={slotIdx}
                          className="rounded-sm border border-[#D4AF37]/60 bg-[#1B090E]/92 p-3"
                        >
                          <div className="mb-1.5 flex items-center justify-between text-[11px]">
                            <span className="font-display font-bold text-[#F5DE98]">支援槽 {slotIdx + 1}</span>
                            {card && <span className="font-num text-[#D4AF37]">CD {card.cdTurns}T</span>}
                          </div>
                          <select
                            aria-label={`选择支援槽 ${slotIdx + 1} 同伴`}
                            data-testid={`support-slot-select-${slotIdx}`}
                            value={currentId}
                            onChange={(e) => {
                              if (e.target.value) onSetSupportSlot(slotIdx, e.target.value);
                            }}
                            className="w-full rounded-sm border border-[#A8842E]/70 bg-[#14070A] px-2 py-1.5 text-xs font-bold text-[#FFF4DC] cursor-pointer"
                          >
                            {!currentId && <option value="">未编入</option>}
                            {unlockedSupportCards.map((sid) => {
                              const sCard = SUPPORT_CARD_CATALOG[sid];
                              const sChar = CHARACTER_REGISTRY[sid];
                              return (
                                <option key={sid} value={sid}>
                                  {sChar?.name || sid} · {sCard?.name.split('·')[1]?.trim() || sCard?.name}
                                </option>
                              );
                            })}
                          </select>
                          {card && (
                            <p className="mt-1.5 text-[11px] leading-relaxed text-[#D8C7B2]">{card.desc}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Support Allies */}
              {recruitedSupports.length > 0 && (
                <div>
                  <div className="mb-2 font-display text-xs font-bold tracking-[0.14em] text-[#D4AF37]">
                    全部已结盟后排与战略同伴
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {recruitedSupports.map((sid) => {
                      const char = CHARACTER_REGISTRY[sid];
                      const card = SUPPORT_CARD_CATALOG[sid];
                      const activeSlotIdx = activeSupportSlots.indexOf(sid);
                      if (!char) return null;
                      return (
                        <div
                          key={sid}
                          className="flex items-start gap-3 rounded-sm border border-[#A8842E]/55 bg-[#19080C]/90 p-3"
                        >
                          <SmartAsset
                            kind="sprite"
                            assetKey={sid}
                            compactCard
                            objectTopCenter
                            className="h-12 w-12 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-[#FFF4DC]">{char.name}</span>
                              <span className="text-[10px] text-[#D4AF37]">{char.moniker}</span>
                              {card && (
                                <span
                                  className={
                                    activeSlotIdx !== -1
                                      ? 'rounded-sm border border-[#D4AF37]/70 bg-[#5C1220] px-1.5 py-0.5 text-[10px] font-bold text-[#FFF3D1]'
                                      : 'rounded-sm bg-[#2B3D52] px-1.5 py-0.5 text-[10px] text-[#DBEAFE]'
                                  }
                                >
                                  {activeSlotIdx !== -1 ? `支援槽 ${activeSlotIdx + 1}` : '待命可替换'}
                                </span>
                              )}
                            </div>
                            {card ? (
                              <p className="mt-1 text-[11px] leading-snug text-[#D8C7B2]">
                                <span className="font-bold text-[#F5DE98]">
                                  【{card.name} · CD {card.cdTurns}T】
                                </span>
                                {card.desc}
                              </p>
                            ) : (
                              <p className="mt-1 text-[11px] text-[#B8A692]">可于战略委任中提供情报与后勤协助。</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'intel' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {Object.entries(DISTRICT_LABELS).map(([key, label]) => {
                const pct = runState.macro.district_intel[key] || 0;
                const unlocked = runState.macro.unlocked_districts.includes(key);
                return (
                  <div
                    key={key}
                    className="rounded-sm border border-[#A8842E]/60 bg-[#19080C]/92 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-[#FFF4DC]">{label}</span>
                      {unlocked ? (
                        <span className="font-num text-xs font-bold text-[#F5DE98]">情报掌握 {pct}%</span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-[#9E8E7E]">
                          <Lock className="h-3 w-3" /> 待解锁
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#2B1216]">
                      <div
                        className="h-full bg-gradient-to-r from-[#A8842E] to-[#F3D98B] transition-all"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'bag' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h4 className="mb-2 font-display text-xs font-bold tracking-[0.14em] text-[#D4AF37]">
                  持有物资与关键道具
                </h4>
                <div className="space-y-2">
                  {Object.entries(runState.inventory)
                    .filter(([, qty]) => qty > 0)
                    .map(([id, qty]) => {
                      const def = CONSUMABLE_CATALOG[id];
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between rounded-sm border border-[#A8842E]/45 bg-[#19080C] p-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <ItemSvgIcon iconKey={def?.iconKey || id} className="h-4 w-4" />
                            <div>
                              <div className="font-display text-xs font-bold text-[#FFF4DC]">
                                {def?.name || (id === 'item_backdoor_key' ? '黑牙帮仓库后门钥匙' : id)}
                              </div>
                              {def?.desc && <div className="text-[10px] text-[#B8A692]">{def.desc}</div>}
                            </div>
                          </div>
                          <span className="font-num text-xs font-bold text-[#F5DE98]">×{qty}</span>
                        </div>
                      );
                    })}
                </div>
              </div>

              <div>
                <h4 className="mb-2 font-display text-xs font-bold tracking-[0.14em] text-[#D4AF37]">
                  已掌握的调查线索
                </h4>
                <div className="space-y-2">
                  {runState.clues.length === 0 ? (
                    <p className="text-xs text-[#9E8E7E]">暂无记录线索。</p>
                  ) : (
                    runState.clues.map((clue) => (
                      <div
                        key={clue}
                        className="rounded-sm border border-[#A8842E]/40 bg-[#19080C] px-3 py-2 font-story text-xs text-[#F5ECE0]"
                      >
                        ◆ {clue}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </BaroqueFrame>
    </div>
  );
};
