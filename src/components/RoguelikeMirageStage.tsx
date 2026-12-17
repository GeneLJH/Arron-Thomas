import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Coins,
  Eye,
  Flame,
  Hammer,
  Heart,
  Images,
  RotateCcw,
  Shield,
  Sparkles,
  Store,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { BaroqueFrame } from './BaroqueFrame';
import { SmartAsset } from './SmartAsset';
import { resolveRoguelikeCharacterCardArt } from '../config/assetRegistry';
import {
  ROGUELIKE_BALANCE_CONFIG,
  computeEffectiveMainPathWeight,
  computeMaxBannedPaths,
  roguelikeCharacterRegistry,
  roguelikeRelicRegistry,
} from '../config/roguelikeRegistry';
import {
  CURSE_METADATA,
  DISTORTION_METADATA,
  calculateEffectiveUltTpCost,
  claimRewardRelicAndAdvance,
  computeShopPrice,
  computeShopRerollCost,
  createFloorBattle,
  createInitialRoguelikeRun,
  depositToAureliaVault,
  endPlayerRound,
  evaluateRelicProfile,
  executeUnitAction,
  generateShopOffers,
  getFloorBaselineConfig,
  getSuppressionTierConfig,
  isPocketWatchAllowedOnFloor,
  loadAureliaVaultMeta,
  performColumnSwap,
  resolveBattleVictory,
  saveAureliaVaultMeta,
  settleRoguelikeRunToPages,
  withdrawFromAureliaVault,
} from '../engine/roguelikeEngine';
import type {
  AureliaVaultMeta,
  InitialCurseId,
  RoguelikeRarity,
  RoguelikeRunState,
} from '../types/roguelike';

interface RoguelikeMirageStageProps {
  onReturnTitle: () => void;
}

const RARITY_STYLES: Record<RoguelikeRarity, { label: string; border: string; text: string }> = {
  '1_star_white': { label: '白阶 1★', border: 'border-[#C8BEB0]/45', text: 'text-[#EAE2D6]' },
  '2_star_blue': { label: '蓝阶 2★', border: 'border-[#60A5FA]/65', text: 'text-[#BFDBFE]' },
  '3_star_purple': { label: '紫阶 3★', border: 'border-[#C084FC]/70', text: 'text-[#E9D5FF]' },
  '4_star_gold': { label: '金阶 4★', border: 'border-[#F3D98B]/85', text: 'text-[#FFF1BE]' },
};

const FLOOR_BG_KEYS = [
  'BG-01_slum_alley_rain',
  'BG-17_cathedral_dungeon',
  'BG-16_cathedral_nave',
  'BG-14_nobility_corridor',
  'BG-20b_throne_hall_burning',
  'BG-21_forbidden_library',
];

export const RoguelikeMirageStage: React.FC<RoguelikeMirageStageProps> = ({ onReturnTitle }) => {
  const [vault, setVault] = useState<AureliaVaultMeta>(() => loadAureliaVaultMeta());
  const [run, setRun] = useState<RoguelikeRunState>(() => createInitialRoguelikeRun());
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [selectedTargetEnemyId, setSelectedTargetEnemyId] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);
  const [rosterFilter, setRosterFilter] = useState<'all' | 'splash' | 'original'>('all');
  const [showCardGallery, setShowCardGallery] = useState<boolean>(false);
  const [inspectedCharId, setInspectedCharId] = useState<string | null>(null);
  const [ultCutinBanner, setUltCutinBanner] = useState<{
    name: string;
    title: string;
    ultName: string;
    src: string;
    isCutin: boolean;
  } | null>(null);

  const allCharacters = useMemo(() => roguelikeCharacterRegistry.listAll(), []);
  const splashCharacters = useMemo(
    () => allCharacters.filter((ch) => Boolean(ch.cardSplashUrl)),
    [allCharacters]
  );
  const filteredRosterCharacters = useMemo(() => {
    if (rosterFilter === 'splash') return splashCharacters;
    if (rosterFilter === 'original') return allCharacters.filter((ch) => !ch.cardSplashUrl);
    return allCharacters;
  }, [allCharacters, splashCharacters, rosterFilter]);
  const allArchetypes = useMemo(() => roguelikeRelicRegistry.listArchetypes(), []);
  const maxBanCap = useMemo(
    () => computeMaxBannedPaths(allArchetypes.length, ROGUELIKE_BALANCE_CONFIG),
    [allArchetypes.length]
  );
  const effectiveMainWeight = useMemo(
    () =>
      computeEffectiveMainPathWeight({
        archetypeCount: allArchetypes.length,
        bannedCount: run.bannedArchetypeIds.length,
        config: ROGUELIKE_BALANCE_CONFIG,
      }),
    [allArchetypes.length, run.bannedArchetypeIds.length]
  );

  const tierCfg = useMemo(
    () => getSuppressionTierConfig(run.suppressionTier, ROGUELIKE_BALANCE_CONFIG),
    [run.suppressionTier]
  );
  const floorCfg = useMemo(
    () => getFloorBaselineConfig(run.floor, ROGUELIKE_BALANCE_CONFIG),
    [run.floor]
  );
  const relicProfile = useMemo(
    () => evaluateRelicProfile(run.relicIds, run.curses, roguelikeRelicRegistry, ROGUELIKE_BALANCE_CONFIG),
    [run.relicIds, run.curses]
  );

  const formationValidation = useMemo(
    () =>
      roguelikeCharacterRegistry.validateFormation(
        run.formationCharIds,
        run.allowSameHeroineDualDeploy
      ),
    [run.formationCharIds, run.allowSameHeroineDualDeploy]
  );

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const updateVault = (next: AureliaVaultMeta) => {
    setVault(next);
    saveAureliaVaultMeta(next);
  };

  const handleAssignFormationSlot = (charId: string) => {
    const nextFormation = [...run.formationCharIds] as [string, string, string, string, string, string];
    const existingIdx = nextFormation.indexOf(charId);
    if (existingIdx >= 0) {
      // Swap slots if already in formation
      const prevAtTarget = nextFormation[selectedSlotIdx];
      nextFormation[selectedSlotIdx] = charId;
      nextFormation[existingIdx] = prevAtTarget;
    } else {
      nextFormation[selectedSlotIdx] = charId;
    }
    setRun((prev) => ({ ...prev, formationCharIds: nextFormation }));
  };

  const handleToggleBanArchetype = (archId: string) => {
    if (archId === run.mainArchetypeId) {
      flashNotice('不可禁选当前已选定的主流派。');
      return;
    }
    setRun((prev) => {
      const exists = prev.bannedArchetypeIds.includes(archId);
      if (exists) {
        return {
          ...prev,
          bannedArchetypeIds: prev.bannedArchetypeIds.filter((id) => id !== archId),
        };
      }
      if (prev.bannedArchetypeIds.length >= maxBanCap) {
        flashNotice(`当前流派池（${allArchetypes.length} 条）最多可禁选 ${maxBanCap} 条。`);
        return prev;
      }
      return {
        ...prev,
        bannedArchetypeIds: [...prev.bannedArchetypeIds, archId],
      };
    });
  };

  const handleStartExpedition = () => {
    if (!formationValidation.valid) {
      flashNotice(formationValidation.reason || '编队校验未通过。');
      return;
    }
    const fresh = createInitialRoguelikeRun({
      suppressionTier: run.suppressionTier,
      mainArchetypeId: run.mainArchetypeId,
      bannedArchetypeIds: run.bannedArchetypeIds,
      formationCharIds: run.formationCharIds,
      allowSameHeroineDualDeploy: run.allowSameHeroineDualDeploy,
    });
    setRun({ ...fresh, phase: 'floor_map' });
  };

  const handleEnterFloorNode = (idx: number) => {
    const node = run.floorNodes[idx];
    if (!node || idx !== run.nodeIndex) return;

    if (node.kind === 'mob' || node.kind === 'elite' || node.kind === 'boss') {
      const battle = createFloorBattle(run, node.kind);
      setSelectedTargetEnemyId(battle.enemies[0]?.id || '');
      setRun((prev) => ({ ...prev, phase: 'battle', battle }));
      return;
    }
    if (node.kind === 'shop') {
      const offers = generateShopOffers({
        ownedRelicIds: run.relicIds,
        mainArchetypeId: run.mainArchetypeId,
        bannedArchetypeIds: run.bannedArchetypeIds,
        suppressionTier: run.suppressionTier,
        activeCurses: run.curses,
      });
      setRun((prev) => ({ ...prev, phase: 'shop', shopOffers: offers, shopRerollCount: 0 }));
      return;
    }
    if (node.kind === 'anvil') {
      setRun((prev) => ({ ...prev, phase: 'anvil' }));
    }
  };

  const handleSwapColumn = (col: 0 | 1 | 2) => {
    const res = performColumnSwap(run, col);
    if (!res.swapped && res.reason) {
      flashNotice(res.reason);
      return;
    }
    setRun(res.run);
  };

  const handleUnitAction = (charId: string, action: 'basic' | 'skill' | 'ult' | 'cutin_ult') => {
    const targetId =
      run.battle?.enemies.find((e) => e.id === selectedTargetEnemyId && e.hp > 0)?.id ||
      run.battle?.enemies.find((e) => e.hp > 0)?.id;
    const res = executeUnitAction({
      run,
      unitCharId: charId,
      action,
      targetEnemyId: targetId,
    });
    if (!res.acted && res.reason) {
      flashNotice(res.reason);
      return;
    }
    if (action === 'ult' || action === 'cutin_ult') {
      const actorDef = roguelikeCharacterRegistry.get(charId);
      if (actorDef) {
        const art = resolveRoguelikeCharacterCardArt(
          actorDef.id,
          actorDef.portraitCharKey,
          actorDef.cardSplashUrl
        );
        const nextBanner = {
          name: actorDef.name,
          title: actorDef.title,
          ultName: actorDef.kit.ultName,
          src: art.src,
          isCutin: action === 'cutin_ult',
        };
        setUltCutinBanner(nextBanner);
        window.setTimeout(() => {
          setUltCutinBanner((prev) => (prev === nextBanner ? null : prev));
        }, 1250);
      }
    }
    setRun(res.run);
  };

  const handleEndRound = () => {
    const next = endPlayerRound(run);
    setRun(next);
  };

  const handlePocketWatchRewind = () => {
    if (!run.battle) return;
    if (!isPocketWatchAllowedOnFloor(run.floor, run.curses)) {
      flashNotice('【初始诅咒 · 裂隙封锁】第 1–2 层禁用逆时怀表！');
      return;
    }
    if (run.battle.pocketWatchUsedThisBattle) {
      flashNotice('本场战斗已使用过逆时怀表应急回溯。');
      return;
    }
    const nextBattle = {
      ...run.battle,
      pocketWatchUsedThisBattle: true,
      units: run.battle.units.map((u) =>
        u.alive
          ? {
              ...u,
              hp: Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.25)),
              tp: Math.min(u.maxTp, u.tp + 1),
            }
          : u
      ),
      logs: [
        ...run.battle.logs,
        {
          id: `pw_${Date.now()}`,
          round: run.battle.round,
          text: '【逆时怀表微调】全队回复 25% 最大生命并 +1 TP。',
          tone: 'heal' as const,
        },
      ],
    };
    setRun({ ...run, battle: nextBattle });
  };

  const handleFinishBattle = () => {
    if (!run.battle) return;
    if (run.battle.phase === 'victory') {
      setRun(resolveBattleVictory(run));
    } else if (run.battle.phase === 'defeat') {
      const settled = settleRoguelikeRunToPages(run, vault, 'defeat');
      updateVault(settled.vault);
      setRun(settled.run);
    }
  };

  const handlePickReward = (relicId: string | null) => {
    const res = claimRewardRelicAndAdvance(run, relicId);
    if (res.runCompleted) {
      const settled = settleRoguelikeRunToPages(res.run, vault, 'victory');
      updateVault(settled.vault);
      setRun(settled.run);
    } else {
      setRun(res.run);
    }
  };

  const handleBuyShopOffer = (offerId: string) => {
    const offer = run.shopOffers.find((o) => o.id === offerId && !o.sold);
    if (!offer) return;
    if (run.coins < offer.finalPrice) {
      flashNotice(`金币不足（需要 ${offer.finalPrice}，当前 ${run.coins}）。`);
      return;
    }
    let nextParty = run.partyState;
    let nextRelics = run.relicIds;
    if (offer.kind === 'relic' && offer.relicId) {
      nextRelics = [...run.relicIds, offer.relicId];
    } else if (offer.kind === 'consumable') {
      nextParty = run.partyState.map((p) => ({
        ...p,
        hp: Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.3)),
      }));
    }
    setRun({
      ...run,
      coins: run.coins - offer.finalPrice,
      relicIds: nextRelics,
      partyState: nextParty,
      shopOffers: run.shopOffers.map((o) => (o.id === offerId ? { ...o, sold: true } : o)),
    });
  };

  const handleRerollShop = () => {
    const cost = computeShopRerollCost(run.shopRerollCount, run.suppressionTier, run.curses);
    if (run.coins < cost) {
      flashNotice(`刷新商店需要 ${cost} 金币。`);
      return;
    }
    const offers = generateShopOffers({
      ownedRelicIds: run.relicIds,
      mainArchetypeId: run.mainArchetypeId,
      bannedArchetypeIds: run.bannedArchetypeIds,
      suppressionTier: run.suppressionTier,
      activeCurses: run.curses,
    });
    setRun({
      ...run,
      coins: run.coins - cost,
      shopRerollCount: run.shopRerollCount + 1,
      shopOffers: offers,
    });
  };

  const handleVaultDeposit = (amount: number) => {
    const res = depositToAureliaVault(run, vault, amount);
    if (res.actualDeposited <= 0) {
      flashNotice('已达单局存入上限（300）或金库总上限（1,000）或金币不足。');
      return;
    }
    updateVault(res.vault);
    setRun(res.run);
    flashNotice(`已向漂流金库存入 ${res.actualDeposited} 金币。`);
  };

  const handleVaultWithdraw = (amount: number) => {
    const res = withdrawFromAureliaVault(run, vault, amount);
    if (res.actualWithdrawn <= 0) {
      flashNotice('已达单局取出上限（250）或金库存量不足。');
      return;
    }
    updateVault(res.vault);
    setRun(res.run);
    flashNotice(`已从漂流金库取出 ${res.actualWithdrawn} 金币。`);
  };

  const handleQuenchWeapon = (charId: string) => {
    const price = computeShopPrice(
      ROGUELIKE_BALANCE_CONFIG.economy_and_shop.anvil_upgrade_price,
      run.suppressionTier,
      run.curses
    );
    if (run.coins < price) {
      flashNotice(`铁砧淬炼需要 ${price} 金币。`);
      return;
    }
    setRun({
      ...run,
      coins: run.coins - price,
      partyState: run.partyState.map((p) =>
        p.charId === charId
          ? { ...p, weaponQuenched: true, anvilLevel: p.anvilLevel + 1 }
          : p
      ),
    });
    flashNotice('武器已完成淬炼（1.15× 仅作用于基础武器攻击力，不与遗物倍率连乘）。');
  };

  const handlePurifyCurse = (curseId: InitialCurseId) => {
    const price = computeShopPrice(
      ROGUELIKE_BALANCE_CONFIG.economy_and_shop.purify_curse_price,
      run.suppressionTier,
      run.curses
    );
    if (run.coins < price) {
      flashNotice(`净化初始诅咒需要 ${price} 金币。`);
      return;
    }
    setRun({
      ...run,
      coins: run.coins - price,
      curses: run.curses.filter((c) => c !== curseId),
    });
    flashNotice(`已净化诅咒「${CURSE_METADATA[curseId].name}」。`);
  };

  const handleLeaveNonBattleNode = () => {
    setRun((prev) => ({
      ...prev,
      phase: 'floor_map',
      floorNodes: prev.floorNodes.map((n, i) => (i === prev.nodeIndex ? { ...n, cleared: true } : n)),
      nodeIndex: Math.min(prev.floorNodes.length - 1, prev.nodeIndex + 1),
    }));
  };

  const activeBgKey = FLOOR_BG_KEYS[(run.floor - 1) % FLOOR_BG_KEYS.length] || 'BG-21_forbidden_library';
  const anvilPrice = computeShopPrice(
    ROGUELIKE_BALANCE_CONFIG.economy_and_shop.anvil_upgrade_price,
    run.suppressionTier,
    run.curses
  );
  const purifyPrice = computeShopPrice(
    ROGUELIKE_BALANCE_CONFIG.economy_and_shop.purify_curse_price,
    run.suppressionTier,
    run.curses
  );
  const rerollPrice = computeShopRerollCost(run.shopRerollCount, run.suppressionTier, run.curses);

  return (
    <div
      data-testid="roguelike-mirage-stage"
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#0A0406] text-[#F5ECE0]"
    >
      <SmartAsset kind="bg" assetKey={activeBgKey} className="absolute inset-0 h-full w-full opacity-35" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0A0406]/90 via-[#120509]/82 to-[#090305]/95" />

      {/* Top Bar */}
      <header className="relative z-20 flex items-center justify-between gap-4 border-b border-[#D4AF37]/30 bg-[#120508]/92 px-5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onReturnTitle}
            className="baroque-interactive inline-flex items-center gap-1.5 rounded-sm border border-[#A8842E]/70 bg-[#1C080D] px-3 py-1.5 text-xs font-medium text-[#F5DE98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回标题</span>
          </button>
          <h2 className="truncate font-display text-base font-bold tracking-[0.14em] text-[#FFF4DC]">
            禁书库 · 沙漏幻境
          </h2>
        </div>

        <div className="hidden items-center gap-3 text-xs text-[#D8C7B2] md:flex tabular-nums">
          <span>压制 T{run.suppressionTier}</span>
          <span aria-hidden="true">·</span>
          <span>第 {run.floor} / {ROGUELIKE_BALANCE_CONFIG.floors_t0_baseline.length} 层 {floorCfg.name}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#F5DE98]">金币 {run.coins}</span>
          <span aria-hidden="true">·</span>
          <span>漂流金库 {vault.storedCoins}/{ROGUELIKE_BALANCE_CONFIG.economy_and_shop.aurelia_vault.total_cap}</span>
          <span aria-hidden="true">·</span>
          <span>书页 {vault.libraryPages}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="roguelike-card-gallery-btn"
            onClick={() => setShowCardGallery(true)}
            className="baroque-interactive inline-flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/75 bg-[#240A12] px-3 py-1.5 text-xs font-medium text-[#F5DE98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Images className="h-3.5 w-3.5" />
            <span>卡面图鉴 ({splashCharacters.length})</span>
          </button>
          {run.phase !== 'lobby' && run.phase !== 'settlement' && (
            <button
              type="button"
              onClick={() => {
                const settled = settleRoguelikeRunToPages(run, vault, 'defeat');
                updateVault(settled.vault);
                setRun(settled.run);
              }}
              className="baroque-interactive rounded-sm border border-[#C82333]/75 bg-[#2A0810] px-3 py-1.5 text-xs font-medium text-[#FFD8DD] whitespace-nowrap shrink-0 cursor-pointer"
            >
              提前结算
            </button>
          )}
        </div>
      </header>

      {/* Transient Notice */}
      {notice && (
        <div
          role="status"
          className="pointer-events-none absolute top-16 left-1/2 z-50 -translate-x-1/2 rounded-sm border border-[#F3D98B] bg-[#1D080E]/96 px-5 py-2 text-xs font-medium text-[#FFF4DC] shadow-xl"
        >
          {notice}
        </div>
      )}

      {/* Main Scrollable Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4 md:px-6">
        {/* ================= LOBBY PHASE ================= */}
        {run.phase === 'lobby' && (
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left 8 cols: Suppression Tier + Formation + Path/Ban */}
            <div className="space-y-5 lg:col-span-8">
              <BaroqueFrame className="p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-bold tracking-[0.14em] text-[#FFF4DC]">
                    压制等级 T0–T10
                  </h3>
                  <div className="text-xs text-[#D8C7B2] tabular-nums">
                    敌血 ×{tierCfg.hp_mult.toFixed(2)} · 敌攻 ×{tierCfg.atk_mult.toFixed(2)} · 敌速 ×{tierCfg.spd_mult.toFixed(2)} · 商店 ×{tierCfg.shop_mult.toFixed(2)} · 初始诅咒 {tierCfg.init_curses} · 每层畸变 {tierCfg.distortions_per_floor} · BOSS 锁血 {tierCfg.boss_lock_thresholds.map((t) => `${Math.round(t * 100)}%`).join(' / ')}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-11">
                  {ROGUELIKE_BALANCE_CONFIG.suppression_tiers.map((t) => (
                    <button
                      key={t.tier}
                      type="button"
                      onClick={() => setRun((prev) => ({ ...prev, suppressionTier: t.tier }))}
                      className={`rounded-sm border py-1.5 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        run.suppressionTier === t.tier
                          ? 'border-[#F3D98B] bg-[#8F192D] text-[#FFF7E2]'
                          : 'border-[#A8842E]/40 bg-[#15070A] text-[#D8C7B2] hover:border-[#D4AF37]'
                      }`}
                    >
                      T{t.tier}
                    </button>
                  ))}
                </div>
              </BaroqueFrame>

              {/* 3-Front 3-Back Formation Builder */}
              <BaroqueFrame className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold tracking-[0.14em] text-[#FFF4DC]">
                      3 前 3 后编队（当前已注册 {allCharacters.length} 名角色）
                    </h3>
                    <p className="mt-0.5 text-xs text-[#CBBBA6]">
                      点击下方阵位后从角色池挑选；每列每回合限换位 1 次，后排回合末固定 +1 TP。
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#F5DE98] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={run.allowSameHeroineDualDeploy}
                      onChange={(e) =>
                        setRun((prev) => ({ ...prev, allowSameHeroineDualDeploy: e.target.checked }))
                      }
                      className="accent-[#9E1B32]"
                    />
                    <span>允许同女主双形态上阵</span>
                  </label>
                </div>

                {/* 6 Formation Slots */}
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {run.formationCharIds.map((cid, idx) => {
                    const ch = roguelikeCharacterRegistry.get(cid);
                    const isFront = idx < 3;
                    const active = selectedSlotIdx === idx;
                    const art = ch
                      ? resolveRoguelikeCharacterCardArt(ch.id, ch.portraitCharKey, ch.cardSplashUrl)
                      : null;
                    return (
                      <div
                        key={idx}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedSlotIdx(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedSlotIdx(idx);
                          }
                        }}
                        className={`group relative flex flex-col justify-between overflow-hidden rounded-sm border text-left transition-all cursor-pointer min-h-[112px] ${
                          active
                            ? 'border-[#F3D98B] shadow-[0_0_18px_rgba(243,217,139,0.28)]'
                            : 'border-[#A8842E]/45 hover:border-[#D4AF37]'
                        }`}
                      >
                        {art && (
                          <img
                            src={art.src}
                            alt={ch?.name || cid}
                            loading="lazy"
                            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                              art.isWidescreenSplash ? 'object-center' : 'object-top'
                            }`}
                          />
                        )}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0407] via-[#130509]/55 to-[#0D0407]/45" />

                        <div className="relative z-10 flex w-full items-center justify-between px-2.5 pt-2 text-[11px] text-[#E6D5BE]">
                          <span className="rounded-xs bg-[#0D0407]/75 px-1.5 py-0.5">
                            {isFront ? `前排 · 列 ${idx + 1}` : `后排 · 列 ${idx - 2}`}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="rounded-xs bg-[#6E1222]/85 px-1.5 py-0.5 text-[10px] font-semibold text-[#FFF1BE]">
                              {ch?.id === 'reven' ? '男主卡' : ch?.formKind.toUpperCase()}
                            </span>
                            {ch && (
                              <button
                                type="button"
                                aria-label={`查看 ${ch.name} 卡面`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectedCharId(ch.id);
                                }}
                                className="rounded-xs border border-[#D4AF37]/60 bg-[#120508]/85 p-1 text-[#F5DE98] hover:border-[#FFF1BE] cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="relative z-10 px-2.5 pb-2 pt-5">
                          <div className="font-display text-sm font-bold text-[#FFF4DC] drop-shadow">
                            {ch?.name || cid}
                          </div>
                          <div className="truncate text-[11px] text-[#E6D5BE]/90">
                            {ch?.title}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!formationValidation.valid && (
                  <div className="mt-2.5 text-xs text-[#FF8A98]">{formationValidation.reason}</div>
                )}

                {/* Roster Filter Tabs */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    {(
                      [
                        { id: 'all', label: `全部角色 (${allCharacters.length})` },
                        { id: 'splash', label: `异格 & 男主卡面 (${splashCharacters.length})` },
                        { id: 'original', label: `原版女主 (${allCharacters.length - splashCharacters.length})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRosterFilter(tab.id)}
                        className={`rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          rosterFilter === tab.id
                            ? 'border-[#F3D98B] bg-[#7C1424] text-[#FFF7E2]'
                            : 'border-[#A8842E]/35 bg-[#15070A] text-[#D8C7B2] hover:border-[#D4AF37]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-[#CBBBA6]">点击角色卡片部署至当前选中阵位</span>
                </div>

                {/* Dynamic Character Roster Grid with Mounted Card Art */}
                <div className="mt-2.5 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
                  {filteredRosterCharacters.map((ch) => {
                    const inTeam = run.formationCharIds.includes(ch.id);
                    const art = resolveRoguelikeCharacterCardArt(ch.id, ch.portraitCharKey, ch.cardSplashUrl);
                    return (
                      <div
                        key={ch.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleAssignFormationSlot(ch.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleAssignFormationSlot(ch.id);
                          }
                        }}
                        className={`group relative overflow-hidden rounded-sm border text-left transition-all cursor-pointer ${
                          inTeam
                            ? 'border-[#F3D98B] ring-1 ring-[#F3D98B]/50'
                            : 'border-[#A8842E]/35 hover:border-[#D4AF37]/80'
                        }`}
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#120609]">
                          <img
                            src={art.src}
                            alt={ch.name}
                            loading="lazy"
                            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                              art.isWidescreenSplash ? 'object-center' : 'object-top'
                            }`}
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0407]/90 via-transparent to-[#0D0407]/30" />
                          <div className="absolute top-1 left-1 rounded-xs bg-[#120508]/85 px-1.5 py-0.5 text-[9px] font-bold text-[#F5DE98]">
                            {ch.id === 'reven' ? '男主卡' : ch.formKind === 'sp1' ? 'SP1 异格' : '原版'}
                          </div>
                          {inTeam && (
                            <div className="absolute top-1 right-7 rounded-xs bg-[#8F192D]/95 px-1.5 py-0.5 text-[9px] font-bold text-[#FFF7E2]">
                              已上阵
                            </div>
                          )}
                          <button
                            type="button"
                            aria-label={`放大查看 ${ch.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectedCharId(ch.id);
                            }}
                            className="absolute top-1 right-1 rounded-xs border border-[#D4AF37]/60 bg-[#120508]/85 p-0.5 text-[#F5DE98] hover:border-[#FFF1BE] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="bg-[#14060A]/95 px-2 py-1.5">
                          <div className="truncate text-xs font-bold text-[#FFF4DC]">{ch.name}</div>
                          <div className="truncate text-[10px] text-[#B8A692] tabular-nums">
                            ATK {ch.baseAtk + ch.weaponBaseAtk} · SPD {ch.baseSpd}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </BaroqueFrame>

              {/* Main Path & Dynamic Ban Selector */}
              <BaroqueFrame className="p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-bold tracking-[0.14em] text-[#FFF4DC]">
                    遗物流派配置（{allArchetypes.length} 条流派 · {roguelikeRelicRegistry.relicCount()} 件遗物）
                  </h3>
                  <div className="text-xs text-[#F5DE98] tabular-nums">
                    已禁 {run.bannedArchetypeIds.length} / {maxBanCap} · 活跃池 {allArchetypes.length - run.bannedArchetypeIds.length} 条 · 主流派权重 {effectiveMainWeight.toFixed(2)}×
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#CBBBA6]">
                  左键设为主流派（单局 {ROGUELIKE_BALANCE_CONFIG.relic_system.guaranteed_main_path_slots_per_run} 个精英/BOSS 保底槽位）；点击右侧按钮禁选流派。羁绊档位：{ROGUELIKE_BALANCE_CONFIG.relic_system.synergy_tiers.join(' / ')}。
                </p>

                <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                  {allArchetypes.map((arch) => {
                    const isMain = run.mainArchetypeId === arch.id;
                    const isBanned = run.bannedArchetypeIds.includes(arch.id);
                    return (
                      <div
                        key={arch.id}
                        className={`flex items-center justify-between gap-2 rounded-sm border px-2.5 py-2 text-xs ${
                          isMain
                            ? 'border-[#F3D98B] bg-[#45111F]'
                            : isBanned
                            ? 'border-[#C82333]/40 bg-[#120609]/60 opacity-55'
                            : 'border-[#A8842E]/35 bg-[#15070A]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRun((prev) => ({
                              ...prev,
                              mainArchetypeId: arch.id,
                              bannedArchetypeIds: prev.bannedArchetypeIds.filter((b) => b !== arch.id),
                            }));
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="truncate font-semibold text-[#FFF4DC]">{arch.name}</div>
                          <div className="truncate text-[10px] text-[#CBBBA6]">{arch.coreMechanic}</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBanArchetype(arch.id)}
                          disabled={isMain}
                          className={`rounded-sm border px-2 py-1 text-[10px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                            isBanned
                              ? 'border-[#F3D98B]/60 bg-[#3B121C] text-[#F5DE98]'
                              : 'border-[#A8842E]/40 bg-[#1B090E] text-[#D8C7B2]'
                          }`}
                        >
                          {isMain ? '主选' : isBanned ? '解禁' : '禁选'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </BaroqueFrame>
            </div>

            {/* Right 4 cols: Summary, Rules & Launch */}
            <div className="space-y-4 lg:col-span-4">
              <BaroqueFrame crimsonHighlight className="p-5">
                <div className="text-xs tracking-[0.18em] text-[#D4AF37]">
                  FORBIDDEN LIBRARY · V{ROGUELIKE_BALANCE_CONFIG.schema_version}
                </div>
                <h3 className="mt-1 font-display text-xl font-bold tracking-[0.12em] text-[#FFF4DC]">
                  沙漏幻境远征准备
                </h3>
                <div className="my-3 h-[1px] bg-gradient-to-r from-[#D4AF37]/70 via-[#C82333]/50 to-transparent" />

                <dl className="space-y-2 text-xs text-[#E6D5BE] tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-[#B8A692]">压制等级</dt>
                    <dd className="font-bold text-[#F5DE98]">T{run.suppressionTier}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8A692]">防御结算公式</dt>
                    <dd>120 / (120 + EffectiveDEF)</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8A692]">战后回血（普通 / BOSS）</dt>
                    <dd>
                      {run.suppressionTier >= 7 ? '已损 8% / 最大 25%' : '已损 12% / 最大 35%'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8A692]">战后 TP 继承 / 大招保底</dt>
                    <dd>50%（保底 2）/ 最低 2 TP</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8A692]">奥蕾莉亚漂流金库</dt>
                    <dd className="text-[#F5DE98]">
                      {vault.storedCoins} / {ROGUELIKE_BALANCE_CONFIG.economy_and_shop.aurelia_vault.total_cap} 金币
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8A692]">历史累计书页</dt>
                    <dd>{vault.libraryPages} 页</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  data-testid="start-roguelike-run-btn"
                  onClick={handleStartExpedition}
                  disabled={!formationValidation.valid}
                  className="baroque-interactive mt-5 w-full rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] via-[#9E1B32] to-[#7C1424] px-5 py-3 font-display text-base font-bold tracking-[0.18em] text-[#FFF7E2] shadow-[0_6px_22px_rgba(158,27,50,0.55)] cursor-pointer disabled:opacity-45"
                >
                  踏入第 1 层幻境
                </button>
              </BaroqueFrame>

              <BaroqueFrame className="p-4 text-xs leading-relaxed text-[#D8C7B2]">
                <div className="font-display text-sm font-bold text-[#F5DE98]">核心护栏提示</div>
                <ul className="mt-2 space-y-1.5">
                  <li>· 文明余烬透镜 1.6× 仅放大固定值与倍率真伤，严格排除 %MaxHP 环境/畸变/DoT 真伤。</li>
                  <li>· 武器淬炼 1.15× 仅作用于基础武器攻击力，不与遗物高阶倍率连乘。</li>
                  <li>· 06 负罪深渊流已取消低阶锁定；白卡通用面板，蓝/紫双轨有诅咒翻倍。</li>
                  <li>· 血税征召仅从第 2 层起出现；BOSS 承受时停自动触发 2 回合时停免疫。</li>
                </ul>
              </BaroqueFrame>
            </div>
          </div>
        )}

        {/* ================= FLOOR MAP PHASE ================= */}
        {run.phase === 'floor_map' && (
          <div className="mx-auto max-w-6xl space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <BaroqueFrame className="p-5 lg:col-span-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#D4AF37]">
                      第 {run.floor} 层 / 共 {ROGUELIKE_BALANCE_CONFIG.floors_t0_baseline.length} 层 · 压制 T{run.suppressionTier}
                    </div>
                    <h3 className="mt-0.5 font-display text-2xl font-bold text-[#FFF4DC]">
                      {floorCfg.name}
                    </h3>
                  </div>
                  <div className="text-xs text-[#F5DE98] tabular-nums">
                    主流派保底槽剩余 {run.guaranteedMainPathSlotsRemaining} · 已收集遗物 {run.relicIds.length} 件
                  </div>
                </div>

                {/* Floor Progression Strip */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                  {run.floorNodes.map((node) => {
                    const isCurrent = node.index === run.nodeIndex;
                    return (
                      <button
                        key={node.index}
                        type="button"
                        disabled={!isCurrent}
                        onClick={() => handleEnterFloorNode(node.index)}
                        className={`flex flex-col justify-between rounded-sm border p-3 text-left transition-colors ${
                          isCurrent
                            ? 'border-[#F3D98B] bg-[#46111F] text-[#FFF4DC] cursor-pointer shadow-[0_0_20px_rgba(212,175,55,0.22)]'
                            : node.cleared
                            ? 'border-[#A8842E]/30 bg-[#140B0D]/70 text-[#8F8173]'
                            : 'border-[#A8842E]/25 bg-[#120609]/80 text-[#CBBBA6] opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span>节点 {node.index + 1}</span>
                          {node.kind === 'shop' ? (
                            <Store className="h-3.5 w-3.5 text-[#F5DE98]" />
                          ) : node.kind === 'anvil' ? (
                            <Hammer className="h-3.5 w-3.5 text-[#F5DE98]" />
                          ) : (
                            <Swords className="h-3.5 w-3.5 text-[#FF8A98]" />
                          )}
                        </div>
                        <div className="mt-2 font-display text-sm font-bold">{node.title.split('·').pop()?.trim()}</div>
                        <div className="mt-1 text-[11px] leading-snug text-[#D8C7B2]">{node.subtitle}</div>
                        <div className="mt-2 text-[11px] font-semibold text-[#F5DE98]">
                          {node.cleared ? '已通过' : isCurrent ? '点击进入 ▸' : '未解锁'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Party Carry Status */}
                <div className="mt-5 border-t border-[#D4AF37]/20 pt-4">
                  <div className="text-xs font-semibold text-[#F5DE98]">
                    当前小队状态（跨战 100% 血量继承 · TP 50% 保底 2 继承）
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {run.partyState.map((ps, idx) => {
                      const ch = roguelikeCharacterRegistry.get(ps.charId);
                      const art = ch
                        ? resolveRoguelikeCharacterCardArt(ch.id, ch.portraitCharKey, ch.cardSplashUrl)
                        : null;
                      return (
                        <div
                          key={ps.charId}
                          className="relative overflow-hidden rounded-sm border border-[#A8842E]/40 bg-[#15070A] px-3 py-2 text-xs tabular-nums"
                        >
                          {art && (
                            <img
                              src={art.src}
                              alt={ch?.name || ps.charId}
                              loading="lazy"
                              className={`pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 ${
                                art.isWidescreenSplash ? 'object-center' : 'object-top'
                              }`}
                            />
                          )}
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#120508]/92 via-[#120508]/75 to-[#120508]/60" />
                          <div className="relative z-10 flex items-center justify-between">
                            <span className="font-bold text-[#FFF4DC]">{ch?.name}</span>
                            <span className="text-[10px] text-[#CBBBA6]">{idx < 3 ? '前排' : '后排'}</span>
                          </div>
                          <div className="relative z-10 mt-1 flex items-center justify-between text-[11px] text-[#E6D5BE]">
                            <span>HP {ps.hp}/{ps.maxHp}</span>
                            <span className="text-[#F5DE98]">TP {ps.tp}</span>
                          </div>
                          {ps.weaponQuenched && (
                            <div className="relative z-10 mt-0.5 text-[10px] text-[#F3D98B]">已淬炼 Lv.{ps.anvilLevel}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </BaroqueFrame>

              {/* Right 4 cols: Active Curses, Distortions & Synergies */}
              <div className="space-y-4 lg:col-span-4">
                <BaroqueFrame className="p-4">
                  <h4 className="font-display text-sm font-bold text-[#FFF4DC]">
                    本层畸变与初始诅咒
                  </h4>
                  <div className="mt-2.5 space-y-2 text-xs">
                    {run.curses.length === 0 && run.floorDistortions.length === 0 && (
                      <div className="text-[#B8A692]">当前压制等级无激活诅咒与畸变。</div>
                    )}
                    {run.curses.map((c) => (
                      <div key={c} className="border-b border-[#C82333]/25 pb-2">
                        <div className="font-semibold text-[#FF8A98]">初始诅咒 · {CURSE_METADATA[c].name}</div>
                        <div className="mt-0.5 text-[#D8C7B2]">{CURSE_METADATA[c].desc}</div>
                      </div>
                    ))}
                    {run.floorDistortions.map((d) => (
                      <div key={d} className="border-b border-[#D4AF37]/20 pb-2">
                        <div className="font-semibold text-[#F5DE98]">全局畸变 · {DISTORTION_METADATA[d].name}</div>
                        <div className="mt-0.5 text-[#D8C7B2]">{DISTORTION_METADATA[d].desc}</div>
                      </div>
                    ))}
                  </div>
                </BaroqueFrame>

                <BaroqueFrame className="p-4">
                  <h4 className="font-display text-sm font-bold text-[#FFF4DC]">
                    遗物羁绊进度（4 / 9 / 15）
                  </h4>
                  <div className="mt-2.5 space-y-1.5 text-xs tabular-nums">
                    {Object.keys(relicProfile.archetypeCounts).length === 0 && (
                      <div className="text-[#B8A692]">尚未获得流派遗物，击败敌人后从 4 选 1 构筑。</div>
                    )}
                    {Object.entries(relicProfile.archetypeCounts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([archId, count]) => {
                        const arch = roguelikeRelicRegistry.getArchetype(archId);
                        const tier = relicProfile.activeSynergyTier[archId] || 0;
                        return (
                          <div key={archId} className="flex items-center justify-between text-[#E6D5BE]">
                            <span className="truncate">{arch?.name || archId}</span>
                            <span className={tier > 0 ? 'font-bold text-[#F5DE98]' : 'text-[#B8A692]'}>
                              {count} 件{tier > 0 ? `（${tier}阶激活）` : ''}
                            </span>
                          </div>
                        );
                      })}
                    {relicProfile.hasTrueDmgLens && (
                      <div className="pt-1 text-[#FFF1BE]">
                        已持有【文明余烬透镜】：固定/倍率真伤 ×{ROGUELIKE_BALANCE_CONFIG.formulas.true_dmg_lens_mult}
                      </div>
                    )}
                  </div>
                </BaroqueFrame>
              </div>
            </div>
          </div>
        )}

        {/* ================= BATTLE PHASE ================= */}
        {run.phase === 'battle' && run.battle && (
          <div className="mx-auto max-w-6xl space-y-4">
            {/* Battle Top Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/25 pb-2.5 text-xs tabular-nums">
              <div className="flex flex-wrap items-center gap-3 text-[#E6D5BE]">
                <span className="font-display text-sm font-bold text-[#FFF4DC]">
                  第 {run.battle.round} 回合
                </span>
                <span>·</span>
                <span>轮转势能 {run.battle.rotationMomentumStacks}/3</span>
                <span>·</span>
                <span>本回合换位列 {run.battle.distinctColumnsSwappedThisRound.length}/3</span>
                {run.battle.activeDistortions.length > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-[#F5DE98]">
                      畸变：{run.battle.activeDistortions.map((d) => DISTORTION_METADATA[d].name).join(' / ')}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePocketWatchRewind}
                  disabled={run.battle.phase !== 'player_turn' || run.battle.pocketWatchUsedThisBattle}
                  className="baroque-interactive inline-flex items-center gap-1 rounded-sm border border-[#A8842E]/70 bg-[#1D080E] px-3 py-1.5 text-xs text-[#F5DE98] cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>逆时怀表</span>
                </button>
                {run.battle.phase === 'player_turn' ? (
                  <button
                    type="button"
                    data-testid="roguelike-end-round-btn"
                    onClick={handleEndRound}
                    className="baroque-interactive rounded-sm border border-[#F3D98B] bg-[#8F192D] px-4 py-1.5 text-xs font-bold text-[#FFF7E2] cursor-pointer"
                  >
                    结束我方回合
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="roguelike-finish-battle-btn"
                    onClick={handleFinishBattle}
                    className="baroque-interactive rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] to-[#B0213A] px-5 py-1.5 text-xs font-bold text-[#FFF7E2] cursor-pointer"
                  >
                    {run.battle.phase === 'victory' ? '胜利 · 领取 4 选 1 遗物 ▸' : '战败 · 前往结算 ▸'}
                  </button>
                )}
              </div>
            </div>

            {/* Enemies Row */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {run.battle.enemies.map((enemy) => {
                const hpPct = Math.max(0, Math.min(100, (enemy.hp / Math.max(1, enemy.maxHp)) * 100));
                const isSelected = selectedTargetEnemyId === enemy.id || (!selectedTargetEnemyId && enemy.hp > 0);
                return (
                  <button
                    key={enemy.id}
                    type="button"
                    onClick={() => setSelectedTargetEnemyId(enemy.id)}
                    className={`rounded-sm border p-3.5 text-left transition-colors cursor-pointer ${
                      enemy.hp <= 0
                        ? 'border-[#A8842E]/20 bg-[#120609]/40 opacity-45'
                        : isSelected
                        ? 'border-[#F3D98B] bg-[#260911]/95'
                        : 'border-[#A8842E]/45 bg-[#17070C]/90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-display text-sm font-bold text-[#FFF4DC]">
                        {enemy.name}
                        <span className="ml-2 text-xs font-normal text-[#CBBBA6]">
                          DEF {enemy.def} · SPD {enemy.spd}
                        </span>
                      </div>
                      <div className="text-xs font-bold tabular-nums text-[#F5DE98]">
                        {enemy.broken ? 'BREAK 1.65×' : `护盾 ${enemy.shield}/${enemy.maxShield}`}
                      </div>
                    </div>

                    {/* HP Bar with Boss Lock Threshold markers */}
                    <div className="relative mt-2 h-3 w-full overflow-hidden rounded-xs bg-[#0A0406] border border-[#D4AF37]/30">
                      <div
                        className="h-full bg-gradient-to-r from-[#8F192D] to-[#DC2626] transition-all"
                        style={{ width: `${hpPct}%` }}
                      />
                      {enemy.bossLockThresholds.map((th) => (
                        <div
                          key={th}
                          title={`锁血阈值 ${Math.round(th * 100)}%`}
                          className="absolute top-0 bottom-0 w-0.5 bg-[#F3D98B]"
                          style={{ left: `${th * 100}%` }}
                        />
                      ))}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#D8C7B2] tabular-nums">
                      <span>HP {enemy.hp} / {enemy.maxHp}</span>
                      <span>
                        弱点：{enemy.weaknesses.join(' / ')}
                        {enemy.timestopImmunityRounds > 0 && ` · 时停免疫 ${enemy.timestopImmunityRounds}T`}
                        {enemy.burnStacks > 0 && ` · 灼烧 ${enemy.burnStacks}`}
                        {enemy.poisonStacks > 0 && ` · 剧毒 ${enemy.poisonStacks}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 3-Column Front/Back Formation Grid */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {([0, 1, 2] as const).map((col) => {
                const frontUnit = run.battle!.units.find((u) => u.column === col && u.row === 'front');
                const backUnit = run.battle!.units.find((u) => u.column === col && u.row === 'back');
                const swapsLeft =
                  ROGUELIKE_BALANCE_CONFIG.combat_rules.column_swap_limit_per_round -
                  run.battle!.columnSwapsUsedThisRound[col];

                const renderUnitCard = (unit: typeof frontUnit, isFront: boolean) => {
                  if (!unit) return null;
                  const charDef = roguelikeCharacterRegistry.get(unit.charId);
                  const ultCost = charDef
                    ? calculateEffectiveUltTpCost(
                        charDef.kit.ultTpCost,
                        relicProfile.stats.ultTpDiscount + unit.nextCoreOrUltTpDiscount
                      )
                    : 2;
                  const skillCost = charDef
                    ? Math.max(0, charDef.kit.skillTpCost - unit.nextCoreOrUltTpDiscount)
                    : 2;

                  const art = resolveRoguelikeCharacterCardArt(
                    unit.charId,
                    unit.portraitCharKey,
                    unit.cardSplashUrl || charDef?.cardSplashUrl
                  );

                  return (
                    <div
                      className={`relative overflow-hidden rounded-sm border p-3 ${
                        !unit.alive
                          ? 'border-[#A8842E]/20 bg-[#100508]/50 opacity-45'
                          : isFront
                          ? 'border-[#D4AF37]/70 bg-[#1E0910]/95'
                          : 'border-[#A8842E]/40 bg-[#14070B]/88'
                      }`}
                    >
                      <img
                        src={art.src}
                        alt={unit.name}
                        loading="lazy"
                        className={`pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 ${
                          art.isWidescreenSplash ? 'object-center' : 'object-top'
                        }`}
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0407]/95 via-[#14060A]/78 to-[#0D0407]/62" />

                      <div className="relative z-10 flex items-center justify-between gap-1 text-xs">
                        <span className="font-display font-bold text-[#FFF4DC] drop-shadow">
                          {unit.name}
                        </span>
                        <span className="text-[11px] text-[#F5DE98] tabular-nums">
                          {isFront ? '前排' : '后排'} · TP {unit.tp}/{unit.maxTp}
                        </span>
                      </div>

                      <div className="relative z-10 mt-1.5 flex items-center justify-between text-[11px] text-[#E6D5BE] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3 w-3 text-[#F87171]" />
                          {unit.hp}/{unit.maxHp}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Shield className="h-3 w-3 text-[#93C5FD]" />
                          {unit.shield}
                        </span>
                        <span>ATK {unit.atk}</span>
                      </div>

                      <div className="relative z-10 mt-1 flex flex-wrap gap-x-2 text-[10px] text-[#CBBBA6]">
                        {unit.ambushDrPct > 0 && (
                          <span className="text-[#F5DE98]">减伤 {Math.round(unit.ambushDrPct * 100)}%</span>
                        )}
                        {unit.usedActiveOrBreakThisRound && (
                          <span className="text-[#FDE68A]">体温维持</span>
                        )}
                        {unit.nextCoreOrUltTpDiscount > 0 && (
                          <span className="text-[#93C5FD]">下次减费 -{unit.nextCoreOrUltTpDiscount} TP</span>
                        )}
                      </div>

                      {unit.alive && run.battle!.phase === 'player_turn' && (
                        <div className="relative z-10 mt-2.5 flex flex-wrap gap-1.5">
                          {isFront ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleUnitAction(unit.charId, 'basic')}
                                className="rounded-sm border border-[#A8842E]/65 bg-[#240B12]/95 px-2.5 py-1 text-[11px] text-[#FFF4DC] hover:border-[#F3D98B] cursor-pointer"
                              >
                                普攻
                              </button>
                              <button
                                type="button"
                                disabled={unit.tp < skillCost}
                                onClick={() => handleUnitAction(unit.charId, 'skill')}
                                className="rounded-sm border border-[#D4AF37]/70 bg-[#310E18]/95 px-2.5 py-1 text-[11px] text-[#F5DE98] hover:border-[#F3D98B] cursor-pointer disabled:opacity-40"
                              >
                                战技 ({skillCost}TP)
                              </button>
                              <button
                                type="button"
                                disabled={unit.tp < ultCost}
                                onClick={() => handleUnitAction(unit.charId, 'ult')}
                                className="rounded-sm border border-[#F3D98B]/85 bg-[#8F192D]/95 px-2.5 py-1 text-[11px] font-semibold text-[#FFF7E2] cursor-pointer disabled:opacity-40"
                              >
                                大招 ({ultCost}TP)
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={unit.tp < ultCost}
                              onClick={() => handleUnitAction(unit.charId, 'cutin_ult')}
                              className="inline-flex items-center gap-1 rounded-sm border border-[#F3D98B]/85 bg-[#7C1424]/95 px-2.5 py-1 text-[11px] font-semibold text-[#FFF7E2] cursor-pointer disabled:opacity-40"
                            >
                              <Zap className="h-3 w-3" />
                              <span>插队大招 ({ultCost}TP)</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                };

                return (
                  <div key={col} className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#CBBBA6]">
                      <span>第 {col + 1} 列</span>
                      <button
                        type="button"
                        disabled={swapsLeft <= 0 || run.battle!.phase !== 'player_turn'}
                        onClick={() => handleSwapColumn(col)}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#D4AF37]/60 bg-[#230B11] px-2.5 py-1 text-[11px] text-[#F5DE98] cursor-pointer disabled:opacity-40"
                      >
                        <ArrowUpDown className="h-3 w-3" />
                        <span>换位 ({swapsLeft}/1)</span>
                      </button>
                    </div>
                    {renderUnitCard(frontUnit, true)}
                    {renderUnitCard(backUnit, false)}
                  </div>
                );
              })}
            </div>

            {/* Battle Log */}
            <BaroqueFrame className="p-3.5">
              <div className="text-xs font-semibold text-[#F5DE98]">战斗记录</div>
              <div className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs leading-relaxed">
                {[...run.battle.logs].reverse().slice(0, 14).map((log) => (
                  <div
                    key={log.id}
                    className={
                      log.tone === 'guardrail'
                        ? 'text-[#93C5FD]'
                        : log.tone === 'synergy'
                        ? 'text-[#F5DE98]'
                        : log.tone === 'danger'
                        ? 'text-[#FCA5A5]'
                        : log.tone === 'heal'
                        ? 'text-[#86EFAC]'
                        : 'text-[#E6D5BE]'
                    }
                  >
                    [R{log.round}] {log.text}
                  </div>
                ))}
              </div>
            </BaroqueFrame>
          </div>
        )}

        {/* ================= 4-CHOOSE-1 REWARD PHASE ================= */}
        {run.phase === 'reward' && (
          <div className="mx-auto max-w-5xl">
            <BaroqueFrame crimsonHighlight className="p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs text-[#D4AF37]">
                    战利品构筑 · {ROGUELIKE_BALANCE_CONFIG.relic_system.post_battle_choices} 选 1
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#FFF4DC]">
                    挑选 1 件禁书遗物
                  </h3>
                </div>
                <div className="text-xs text-[#F5DE98] tabular-nums">
                  当前金币 {run.coins} · 主流派保底槽剩余 {run.guaranteedMainPathSlotsRemaining}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {run.pendingRewardChoices.map((rel) => {
                  const st = RARITY_STYLES[rel.rarity];
                  const arch = rel.archetypeId ? roguelikeRelicRegistry.getArchetype(rel.archetypeId) : null;
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => handlePickReward(rel.id)}
                      className={`baroque-interactive flex flex-col justify-between rounded-sm border ${st.border} bg-[#18070D]/95 p-4 text-left cursor-pointer`}
                    >
                      <div>
                        <div className={`text-[11px] font-semibold ${st.text}`}>
                          {st.label} · {arch ? arch.shortName : rel.category === 'abyss_key' ? '深渊钥匙' : '通用秘宝'}
                        </div>
                        <div className="mt-1.5 font-display text-base font-bold text-[#FFF4DC]">
                          {rel.name}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#D8C7B2]">
                          {rel.description}
                        </p>
                      </div>
                      <div className="mt-4 text-xs font-bold text-[#F5DE98]">收录此遗物 ▸</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 text-right">
                <button
                  type="button"
                  onClick={() => handlePickReward(null)}
                  className="text-xs text-[#CBBBA6] underline hover:text-[#FFF4DC] cursor-pointer"
                >
                  跳过奖励，继续前行
                </button>
              </div>
            </BaroqueFrame>
          </div>
        )}

        {/* ================= SHOP & AURELIA VAULT PHASE ================= */}
        {run.phase === 'shop' && (
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-12">
            <BaroqueFrame className="p-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#FFF4DC]">多尔黑金行商</h3>
                  <div className="mt-0.5 text-xs text-[#CBBBA6] tabular-nums">
                    商店倍率 ×{tierCfg.shop_mult.toFixed(2)}{run.curses.includes('heavy_hourglass') ? '（沙漏滞重 +20%）' : ''} · 当前金币 {run.coins}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRerollShop}
                    className="baroque-interactive rounded-sm border border-[#D4AF37]/70 bg-[#230B11] px-3.5 py-1.5 text-xs text-[#F5DE98] cursor-pointer tabular-nums"
                  >
                    刷新货架 ({rerollPrice} 金币)
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveNonBattleNode}
                    className="baroque-interactive rounded-sm border border-[#F3D98B] bg-[#8F192D] px-4 py-1.5 text-xs font-bold text-[#FFF7E2] cursor-pointer"
                  >
                    离开行商 ▸
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {run.shopOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className={`flex flex-col justify-between rounded-sm border border-[#A8842E]/45 bg-[#15070A] p-3.5 ${
                      offer.sold ? 'opacity-45' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-display font-bold text-[#FFF4DC]">{offer.name}</span>
                        <span className="font-bold text-[#F5DE98] tabular-nums">{offer.finalPrice} 币</span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#CBBBA6]">{offer.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={offer.sold || run.coins < offer.finalPrice}
                      onClick={() => handleBuyShopOffer(offer.id)}
                      className="mt-3 rounded-sm border border-[#D4AF37]/65 bg-[#2A0D15] py-1.5 text-xs font-semibold text-[#FFF4DC] cursor-pointer disabled:opacity-40"
                    >
                      {offer.sold ? '已售罄' : `购买（${offer.finalPrice} 金币）`}
                    </button>
                  </div>
                ))}
              </div>
            </BaroqueFrame>

            {/* Aurelia's Drifting Vault */}
            <BaroqueFrame crimsonHighlight className="p-5 lg:col-span-4">
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#FFF4DC]">
                <Coins className="h-4 w-4 text-[#F3D98B]" />
                <span>奥蕾莉亚的漂流金库</span>
              </div>
              <dl className="mt-3 space-y-2 text-xs text-[#E6D5BE] tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-[#B8A692]">金库总存量 / 上限</dt>
                  <dd className="font-bold text-[#F5DE98]">
                    {vault.storedCoins} / {ROGUELIKE_BALANCE_CONFIG.economy_and_shop.aurelia_vault.total_cap}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#B8A692]">本局已存入 / 上限</dt>
                  <dd>
                    {run.vaultDepositedThisRun} / {ROGUELIKE_BALANCE_CONFIG.economy_and_shop.aurelia_vault.deposit_cap_per_run}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#B8A692]">本局已取出 / 上限</dt>
                  <dd>
                    {run.vaultWithdrawnThisRun} / {ROGUELIKE_BALANCE_CONFIG.economy_and_shop.aurelia_vault.withdraw_cap_per_run}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleVaultDeposit(50)}
                  className="rounded-sm border border-[#D4AF37]/65 bg-[#230B11] py-2 text-xs text-[#F5DE98] cursor-pointer"
                >
                  存入 50 币
                </button>
                <button
                  type="button"
                  onClick={() => handleVaultWithdraw(50)}
                  className="rounded-sm border border-[#D4AF37]/65 bg-[#230B11] py-2 text-xs text-[#F5DE98] cursor-pointer"
                >
                  取出 50 币
                </button>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-[#CBBBA6]">
                单局结算时，身上剩余金币将自动按 {Math.round(ROGUELIKE_BALANCE_CONFIG.economy_and_shop.aurelia_vault.leftover_to_pages_ratio * 100)}% 折算为禁书库书页。
              </p>
            </BaroqueFrame>
          </div>
        )}

        {/* ================= ANVIL & PURIFY PHASE ================= */}
        {run.phase === 'anvil' && (
          <div className="mx-auto max-w-5xl space-y-4">
            <BaroqueFrame className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#FFF4DC]">
                    禁书铁砧与圣泉净化
                  </h3>
                  <div className="mt-0.5 text-xs text-[#CBBBA6] tabular-nums">
                    武器淬炼 {anvilPrice} 金币（1.15× 仅作用于基础武器攻击力） · 净化诅咒 {purifyPrice} 金币 · 当前金币 {run.coins}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLeaveNonBattleNode}
                  className="baroque-interactive rounded-sm border border-[#F3D98B] bg-[#8F192D] px-4 py-1.5 text-xs font-bold text-[#FFF7E2] cursor-pointer"
                >
                  前往守层 BOSS ▸
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {run.partyState.map((ps) => {
                  const ch = roguelikeCharacterRegistry.get(ps.charId);
                  return (
                    <div
                      key={ps.charId}
                      className="rounded-sm border border-[#A8842E]/40 bg-[#15070A] p-3 text-xs"
                    >
                      <div className="font-display font-bold text-[#FFF4DC]">{ch?.name}</div>
                      <div className="mt-1 text-[#CBBBA6] tabular-nums">
                        基础武器 ATK {ch?.weaponBaseAtk} · 铁砧等级 Lv.{ps.anvilLevel}
                      </div>
                      <button
                        type="button"
                        disabled={run.coins < anvilPrice}
                        onClick={() => handleQuenchWeapon(ps.charId)}
                        className="mt-2.5 w-full rounded-sm border border-[#D4AF37]/65 bg-[#2A0D15] py-1.5 text-xs text-[#F5DE98] cursor-pointer disabled:opacity-40"
                      >
                        淬炼强化 ({anvilPrice} 币)
                      </button>
                    </div>
                  );
                })}
              </div>

              {run.curses.length > 0 && (
                <div className="mt-5 border-t border-[#D4AF37]/20 pt-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FF8A98]">
                    <Flame className="h-3.5 w-3.5" />
                    <span>可净化的初始诅咒</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {run.curses.map((c) => (
                      <div
                        key={c}
                        className="flex items-center justify-between gap-3 rounded-sm border border-[#C82333]/45 bg-[#1B070C] p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-[#FFF4DC]">{CURSE_METADATA[c].name}</div>
                          <div className="mt-0.5 text-[#CBBBA6]">{CURSE_METADATA[c].desc}</div>
                        </div>
                        <button
                          type="button"
                          disabled={run.coins < purifyPrice}
                          onClick={() => handlePurifyCurse(c)}
                          className="rounded-sm border border-[#F3D98B]/75 bg-[#6E1222] px-3 py-1.5 text-xs font-semibold text-[#FFF4DC] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                        >
                          净化 ({purifyPrice} 币)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </BaroqueFrame>
          </div>
        )}

        {/* ================= SETTLEMENT PHASE ================= */}
        {run.phase === 'settlement' && (
          <div className="mx-auto max-w-xl">
            <BaroqueFrame crimsonHighlight className="p-6 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-[#F3D98B]" />
              <h3 className="mt-2 font-display text-2xl font-bold text-[#FFF4DC]">
                {run.outcome === 'victory' ? '沙漏幻境 · 全层制霸' : '沙漏幻境 · 远征结算'}
              </h3>
              <p className="mt-2 text-sm text-[#E6D5BE]">{run.lastRunSummary}</p>
              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#D4AF37]/25 py-3 text-xs tabular-nums">
                <div>
                  <div className="text-[#B8A692]">折算书页</div>
                  <div className="mt-0.5 font-bold text-[#F5DE98]">+{run.pagesEarnedOnSettlement}</div>
                </div>
                <div>
                  <div className="text-[#B8A692]">收集遗物</div>
                  <div className="mt-0.5 font-bold text-[#FFF4DC]">{run.relicIds.length} 件</div>
                </div>
                <div>
                  <div className="text-[#B8A692]">金库总存</div>
                  <div className="mt-0.5 font-bold text-[#F5DE98]">{vault.storedCoins} 币</div>
                </div>
              </div>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setRun(createInitialRoguelikeRun({ suppressionTier: run.suppressionTier }))}
                  className="baroque-interactive rounded-sm border border-[#F3D98B] bg-[#8F192D] px-5 py-2 text-xs font-bold text-[#FFF7E2] cursor-pointer"
                >
                  重新配置并再次挑战
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="baroque-interactive rounded-sm border border-[#A8842E]/70 bg-[#1B080D] px-5 py-2 text-xs text-[#F5DE98] cursor-pointer"
                >
                  返回标题
                </button>
              </div>
            </BaroqueFrame>
          </div>
        )}
      </div>

      {/* Ult / Cut-in Ult Widescreen Splash Banner */}
      {ultCutinBanner && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/45">
          <div className="relative w-full max-w-4xl overflow-hidden border-y-2 border-[#F3D98B] bg-[#0D0407] shadow-[0_0_50px_rgba(158,27,50,0.85)]">
            <div className="relative aspect-[16/7] w-full overflow-hidden">
              <img
                src={ultCutinBanner.src}
                alt={ultCutinBanner.name}
                className="h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B0306]/92 via-[#0B0306]/35 to-transparent" />
              <div className="absolute inset-y-0 left-0 flex flex-col justify-center px-8">
                <div className="text-xs font-bold tracking-[0.26em] text-[#F5DE98]">
                  {ultCutinBanner.isCutin ? 'CUT-IN OVERDRIVE · 插队奥义' : 'ULTIMATE · 终焉奥义'}
                </div>
                <div className="mt-1 font-display text-3xl font-bold tracking-[0.12em] text-[#FFF7E2] drop-shadow">
                  {ultCutinBanner.ultName}
                </div>
                <div className="mt-1.5 text-sm text-[#E6D5BE]">
                  {ultCutinBanner.name} · {ultCutinBanner.title}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 16 Mounted Splash Cards Gallery Modal */}
      {showCardGallery && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-xs"
          onClick={() => setShowCardGallery(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-sm border border-[#D4AF37]/75 bg-[#120509] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/30 px-5 py-3.5">
              <div>
                <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#FFF4DC]">
                  异格与男主卡面图鉴（已挂载 {splashCharacters.length} 张 16:9 实装卡面）
                </h3>
                <p className="mt-0.5 text-xs text-[#CBBBA6]">
                  点击任意卡面可全屏鉴赏，并在编队界面直接上阵出战。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCardGallery(false)}
                className="rounded-sm border border-[#A8842E]/60 bg-[#1D080E] p-1.5 text-[#F5DE98] hover:border-[#F3D98B] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-4">
              {splashCharacters.map((ch) => {
                const art = resolveRoguelikeCharacterCardArt(ch.id, ch.portraitCharKey, ch.cardSplashUrl);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setInspectedCharId(ch.id)}
                    className="group overflow-hidden rounded-sm border border-[#A8842E]/45 bg-[#19070C] text-left transition-all hover:border-[#F3D98B] cursor-pointer"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#0A0306]">
                      <img
                        src={art.src}
                        alt={ch.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute top-1.5 left-1.5 rounded-xs bg-[#120508]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#F5DE98]">
                        {ch.id === 'reven' ? '男主觉醒卡' : 'SP1 异格'}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <div className="font-display text-sm font-bold text-[#FFF4DC]">{ch.name}</div>
                      <div className="mt-0.5 truncate text-[11px] text-[#CBBBA6]">{ch.title}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full-Art Single Card Lightbox Modal */}
      {inspectedCharId && (() => {
        const ch = roguelikeCharacterRegistry.get(inspectedCharId);
        if (!ch) return null;
        const art = resolveRoguelikeCharacterCardArt(ch.id, ch.portraitCharKey, ch.cardSplashUrl);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-xs"
            onClick={() => setInspectedCharId(null)}
          >
            <div
              className="w-full max-w-4xl overflow-hidden rounded-sm border border-[#F3D98B]/80 bg-[#120509] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[#090305]">
                <img
                  src={art.src}
                  alt={ch.name}
                  className={`h-full w-full ${art.isWidescreenSplash ? 'object-cover' : 'object-contain'}`}
                />
                <button
                  type="button"
                  onClick={() => setInspectedCharId(null)}
                  className="absolute top-3 right-3 rounded-sm border border-[#F3D98B]/70 bg-[#120508]/85 p-1.5 text-[#FFF4DC] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D4AF37]/30 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-display text-lg font-bold text-[#FFF4DC]">{ch.name}</h4>
                    <span className="rounded-xs bg-[#6E1222] px-2 py-0.5 text-[11px] font-semibold text-[#FFF1BE]">
                      {ch.id === 'reven' ? '男主觉醒卡面' : ch.formKind.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#F5DE98]">{ch.title}</div>
                  <p className="mt-1.5 text-xs text-[#D8C7B2]">{ch.passiveSummary}</p>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-[#CBBBA6] tabular-nums">
                    <span>HP {ch.baseHp}</span>
                    <span>ATK {ch.baseAtk} + 武器 {ch.weaponBaseAtk}</span>
                    <span>DEF {ch.baseDef}</span>
                    <span>SPD {ch.baseSpd}</span>
                    <span>奥义：{ch.kit.ultName} ({ch.kit.ultTpCost} TP)</span>
                  </div>
                </div>
                {run.phase === 'lobby' && (
                  <button
                    type="button"
                    onClick={() => {
                      handleAssignFormationSlot(ch.id);
                      setInspectedCharId(null);
                      setShowCardGallery(false);
                      flashNotice(`已将「${ch.name}」部署至当前选中阵位。`);
                    }}
                    className="baroque-interactive rounded-sm border border-[#F3D98B] bg-[#8F192D] px-4 py-2 text-xs font-bold text-[#FFF7E2] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    部署至选中阵位
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
