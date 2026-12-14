import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  Hammer,
  ScrollText,
  Swords,
  BookMarked,
  Save,
  Home,
  X,
  ArrowRight,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import {
  ACCESSORY_CATALOG,
  ASSIGNMENT_TASKS,
  CONSUMABLE_CATALOG,
  SHOP_ITEM_IDS,
  WEAPON_CATALOG,
  WORLD_MAP_LANDMARKS,
} from '../data/gameCatalog';
import { CHARACTER_REGISTRY } from '../config/assetRegistry';
import { canAssignAllyToTask } from '../engine/storyEngine';
import { SmartAsset } from './SmartAsset';
import { ParticleCanvas } from './ParticleCanvas';
import { BaroqueFrame } from './BaroqueFrame';
import { ItemSvgIcon, LandmarkCrestIcon, SilverCoinIcon } from './SvgIcons';
import { PocketWatchBadge } from './PocketWatchBadge';
import { TopAudioControl } from './TopAudioControl';
import { ANDROID_BACK_MODAL_EVENT } from '../utils/androidBackHandler';
import type { RunState, SandboxSpotDef, SandboxTurnConfig } from '../types/game';

interface EldonMapHubProps {
  turnConfig: SandboxTurnConfig;
  runState: RunState;
  onEnterSpot: (spot: SandboxSpotDef) => void;
  onAdvanceMainline: (nextNodeId: string) => void;
  onStartPatrolBattle: (battleId: string) => void;
  onBuyConsumable: (itemId: string) => void;
  onBuyAccessory: (accId: string) => void;
  onTemperWeapon: (heroId: string) => void;
  onAssignTask: (slotIndex: number, assigneeId: string, taskId: string) => void;
  onRemoveAssignment: (slotIndex: number) => void;
  onOpenDossier: () => void;
  onOpenSaveLoad: () => void;
  onReturnTitle: () => void;
}

type HubModal = null | 'shop' | 'blacksmith' | 'assignments';

export const EldonMapHub: React.FC<EldonMapHubProps> = ({
  turnConfig,
  runState,
  onEnterSpot,
  onAdvanceMainline,
  onStartPatrolBattle,
  onBuyConsumable,
  onBuyAccessory,
  onTemperWeapon,
  onAssignTask,
  onRemoveAssignment,
  onOpenDossier,
  onOpenSaveLoad,
  onReturnTitle,
}) => {
  const [hoveredLandmarkId, setHoveredLandmarkId] = useState<string | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<SandboxSpotDef | null>(null);
  const [activeModal, setActiveModal] = useState<HubModal>(null);
  const [shopTab, setShopTab] = useState<'consumables' | 'accessories'>('consumables');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [editingSlots, setEditingSlots] = useState<Record<number, boolean>>({});
  const [selectedAllyBySlot, setSelectedAllyBySlot] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!activeModal && !selectedSpot) return;
    const onBackModal = (e: Event) => {
      e.preventDefault();
      if (activeModal) setActiveModal(null);
      else if (selectedSpot) setSelectedSpot(null);
    };
    window.addEventListener(ANDROID_BACK_MODAL_EVENT, onBackModal);
    return () => window.removeEventListener(ANDROID_BACK_MODAL_EVENT, onBackModal);
  }, [activeModal, selectedSpot]);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    window.setTimeout(() => setFeedbackToast(null), 2400);
  };

  const spotByLandmark = new Map<string, SandboxSpotDef>();
  for (const s of turnConfig.spots) {
    spotByLandmark.set(s.landmarkId, s);
  }

  const isCh2 = turnConfig.chapterId === 'CHAPTER_02';
  const remainingAp = runState.timeline.ap;
  const maxAp = turnConfig.maxAp;
  const patrolAvailable =
    Boolean(turnConfig.allowPatrolBattleId) &&
    !runState.patrolCompletedTurns.includes(turnConfig.turnId);

  // Eligible non-frontline allies for Ch2 Strategic Assignments (adult field allies first, child Milia last)
  const assignableAllies = Object.values(runState.heroines)
    .filter((h) => h.recruited && !runState.party.frontline.includes(h.id))
    .map((h) => h.id)
    .sort((a, b) => (a === 'milia' ? 1 : b === 'milia' ? -1 : 0));

  const handleLandmarkClick = (landmarkId: string, unlocked: boolean) => {
    if (!unlocked) {
      showToast('该辖区尚未开放，随主线推进后解锁。');
      return;
    }
    const spot = spotByLandmark.get(landmarkId);
    if (spot) {
      setSelectedSpot(spot);
      return;
    }
    if (landmarkId === 'loc_blacksmith') {
      setActiveModal('blacksmith');
      return;
    }
    if (landmarkId === 'loc_tavern' || landmarkId === 'loc_merchant') {
      setActiveModal('shop');
      return;
    }
    showToast('当前时段此处风平浪静，暂无新的主线踩点。');
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0D0507] text-[#F5ECE0]" data-testid="eldon-map-hub">
      {/* 2.5D Bird's-Eye Eldon Capital Map */}
      <SmartAsset kind="map" className="absolute inset-0 h-full w-full" />
      <ParticleCanvas preset={isCh2 ? 'WINTER_SNOW' : 'BLACKMARKET_DUSK'} />

      {/* Top Baroque Map Header */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/40 bg-[#14070A]/92 px-5 py-2.5 shadow-[0_6px_22px_rgba(0,0,0,0.75)]">
        <div className="flex items-center gap-3">
          <PocketWatchBadge hiddenSoulWear={runState.protagonist.soul_wear} size="sm" />
          <div>
            <div className="font-display text-sm font-bold tracking-[0.14em] text-[#F5DE98]">
              {turnConfig.dateLabel} · {turnConfig.timeOfDay}
            </div>
            <div className="text-[11px] text-[#CBBBA6]">艾尔登王都 · 鸟瞰战略沙盘</div>
          </div>

          {/* AP Pips */}
          <div className="ml-2 flex items-center gap-2 rounded-sm border border-[#D4AF37]/50 bg-[#230A10] px-3 py-1">
            <span className="font-latin text-[11px] font-bold tracking-wider text-[#F3D98B]">AP</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: maxAp }).map((_, idx) => (
                <span
                  key={idx}
                  className={[
                    'h-2.5 w-2.5 rotate-45 border',
                    idx < remainingAp
                      ? 'border-[#FFF3CC] bg-[#C82333] shadow-[0_0_8px_#C82333]'
                      : 'border-[#6E5636] bg-[#1A0D0E]',
                  ].join(' ')}
                />
              ))}
            </div>
            <span className="font-num text-xs font-bold text-[#FFF4DC]">
              {remainingAp}/{maxAp}
            </span>
          </div>

          {/* Silver Counter */}
          <div className="flex items-center gap-1.5 rounded-sm border border-[#A8842E]/50 bg-[#1D0A0E] px-2.5 py-1">
            <SilverCoinIcon className="h-4 w-4" />
            <span className="font-num text-xs font-bold text-[#F5DE98]">{runState.macro.funds} S</span>
          </div>
        </div>

        {/* Right Action Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          {turnConfig.allowShop && (
            <button
              type="button"
              onClick={() => setActiveModal('shop')}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/75 bg-[#220B10] px-2.5 py-1.5 text-xs text-[#F5DE98] cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>补给商店</span>
            </button>
          )}
          {turnConfig.allowBlacksmith && (
            <button
              type="button"
              onClick={() => setActiveModal('blacksmith')}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#A8842E]/75 bg-[#220B10] px-2.5 py-1.5 text-xs text-[#F5DE98] cursor-pointer"
            >
              <Hammer className="h-3.5 w-3.5" />
              <span>铁匠重锻</span>
            </button>
          )}
          {runState.assignmentsUnlocked && (
            <button
              type="button"
              onClick={() => setActiveModal('assignments')}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/85 bg-[#2D0E16] px-2.5 py-1.5 text-xs font-medium text-[#FFF2C9] cursor-pointer"
            >
              <ScrollText className="h-3.5 w-3.5" />
              <span>战略委任 ({runState.activeAssignments.length}/2)</span>
            </button>
          )}
          {patrolAvailable && turnConfig.allowPatrolBattleId && (
            <button
              type="button"
              onClick={() => onStartPatrolBattle(turnConfig.allowPatrolBattleId!)}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#C82333]/85 bg-[#3D0B14] px-2.5 py-1.5 text-xs font-medium text-[#FFD9DD] cursor-pointer"
            >
              <Swords className="h-3.5 w-3.5" />
              <span>暗巷补战</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenDossier}
            className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#A8842E]/65 bg-[#1B090E] px-2.5 py-1.5 text-xs text-[#F5ECE0] cursor-pointer"
          >
            <BookMarked className="h-3.5 w-3.5" />
            <span>档案整备</span>
          </button>
          <button
            type="button"
            onClick={onOpenSaveLoad}
            className="baroque-interactive flex items-center gap-1 rounded-sm border border-[#A8842E]/65 bg-[#1B090E] px-2.5 py-1.5 text-xs text-[#F5ECE0] cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>存档</span>
          </button>
          <TopAudioControl compact />
          <button
            type="button"
            onClick={onReturnTitle}
            aria-label="返回标题"
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-[#A8842E]/55 bg-[#18070B] text-[#CBBBA6] hover:text-white cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedbackToast && (
        <div className="pointer-events-none absolute top-16 left-1/2 z-40 -translate-x-1/2 rounded-sm border border-[#D4AF37] bg-[#1C080D]/95 px-4 py-1.5 text-xs text-[#FFF4DC] shadow-lg">
          {feedbackToast}
        </div>
      )}

      {/* Interactive 9-Landmark Spatial Canvas */}
      <div className="relative z-20 h-[calc(100%-116px)] w-full">
        {WORLD_MAP_LANDMARKS.map((lm) => {
          const unlocked = isCh2
            ? Boolean(lm.unlockedInCh2 || runState.macro.unlocked_districts.includes(lm.district))
            : Boolean(lm.unlockedInCh1 || runState.macro.unlocked_districts.includes(lm.district));
          const spot = spotByLandmark.get(lm.id);
          const alreadyVisited = spot ? runState.visitedSpots.includes(spot.spotId) : false;
          const isActionableEvent = Boolean(spot && !alreadyVisited && remainingAp >= spot.apCost);
          const isHovered = hoveredLandmarkId === lm.id;

          return (
            <div
              key={lm.id}
              style={{ left: `${lm.xPct}%`, top: `${lm.yPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 ${isHovered ? 'z-40' : 'z-10'}`}
            >
              {/* Pulsing Crimson Beacon Ring for Active Story Events */}
              {isActionableEvent && (
                <span className="map-beacon-pulse pointer-events-none absolute -inset-2 rounded-full border-2 border-[#C82333]" />
              )}

              <button
                type="button"
                data-landmark-id={lm.id}
                onMouseEnter={() => setHoveredLandmarkId(lm.id)}
                onMouseLeave={() => setHoveredLandmarkId((prev) => (prev === lm.id ? null : prev))}
                onClick={() => handleLandmarkClick(lm.id, unlocked)}
                aria-label={`${lm.name}${isActionableEvent ? '（可探索事件）' : ''}`}
                className={[
                  'group relative flex flex-col items-center cursor-pointer focus:outline-none',
                  unlocked ? 'opacity-100' : 'opacity-45 grayscale',
                ].join(' ')}
              >
                <div className="relative transition-transform duration-200 group-hover:scale-115">
                  <LandmarkCrestIcon landmarkId={lm.id} color={lm.crestColor} className="h-10 w-10 drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]" />
                  {isActionableEvent && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#FFF2CC] bg-[#C82333] font-latin text-xs font-extrabold text-white shadow">
                      !
                    </span>
                  )}
                  {alreadyVisited && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1C4D37] text-[#9EE6C3]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  )}
                  {!unlocked && (
                    <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#16080B] text-[#9E8E7E]">
                      <Lock className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>

                {/* Compact Name Label */}
                <span
                  className={[
                    'mt-1 whitespace-nowrap rounded-sm border px-2 py-0.5 font-display text-[11px] font-semibold tracking-wider shadow-md',
                    isActionableEvent
                      ? 'border-[#D4AF37] bg-[#2B0B13]/95 text-[#FFF4DC]'
                      : 'border-[#A8842E]/50 bg-[#14070A]/88 text-[#D8C7B2]',
                  ].join(' ')}
                >
                  {lm.name}
                </span>
              </button>

              {/* Floating Hover Detail Tooltip */}
              {isHovered && (
                <div className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 w-56 -translate-x-1/2 rounded-sm border border-[#D4AF37]/85 bg-[#18080C]/96 p-2.5 text-left shadow-[0_10px_28px_rgba(0,0,0,0.85)]">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-[#F5DE98]">{lm.name}</span>
                    {spot && !alreadyVisited && (
                      <span className="font-num text-[10px] font-bold text-[#FF8A95]">消耗 {spot.apCost} AP</span>
                    )}
                  </div>
                  <p className="mt-1 font-story text-[11px] leading-relaxed text-[#E5D6C3]">
                    {!unlocked
                      ? '该辖区尚未解锁，随剧情章节推进后开放。'
                      : spot
                      ? spot.ambientDesc
                      : lm.id === 'loc_blacksmith'
                      ? '点击直接前往铁匠炉重锻主战武器（Lv.1～5）。'
                      : '当前时段暂无紧急事件。'}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Compact Action Dock: Quick List of Available Spots & Mainline Advance */}
      <div className="relative z-30 flex items-center justify-between gap-3 border-t border-[#D4AF37]/35 bg-[#14070A]/94 px-5 py-2.5">
        <div className="flex flex-1 items-center gap-2 overflow-x-auto">
          {turnConfig.spots.map((spot) => {
            const visited = runState.visitedSpots.includes(spot.spotId);
            return (
              <button
                key={spot.spotId}
                type="button"
                disabled={visited || remainingAp < spot.apCost}
                onClick={() => setSelectedSpot(spot)}
                className={[
                  'baroque-interactive flex shrink-0 items-center gap-2 rounded-sm border px-3 py-1.5 text-left text-xs cursor-pointer',
                  visited
                    ? 'border-[#3D6E55]/60 bg-[#11241B]/70 text-[#9BCFB2] opacity-70 cursor-not-allowed'
                    : 'border-[#D4AF37]/75 bg-[#230B11] text-[#FFF4DC]',
                ].join(' ')}
              >
                <span className="font-display font-bold">{spot.name}</span>
                <span className="font-num text-[10px] text-[#F3D98B]">
                  {visited ? '已探访' : `${spot.apCost} AP`}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onAdvanceMainline(turnConfig.nextNodeAfterApDepleted)}
          className="baroque-interactive flex shrink-0 items-center gap-1.5 rounded-sm border border-[#F3D98B]/90 bg-gradient-to-r from-[#851628] to-[#A61E35] px-4 py-1.5 font-display text-xs font-bold tracking-[0.14em] text-[#FFF6E0] cursor-pointer"
        >
          <span>{remainingAp <= 0 ? 'AP 已耗尽 · 推进主线' : '提前推进至下阶段'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Spot Confirmation Modal (Spoiler-free: Name, AP cost, Ambient Desc ONLY) */}
      {selectedSpot && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-6">
          <BaroqueFrame crimsonHighlight className="w-full max-w-md p-6">
            <div className="flex items-center justify-between">
              <span className="font-latin text-[10px] tracking-[0.26em] text-[#D4AF37]">ELDON INVESTIGATION</span>
              <span className="rounded-sm border border-[#C82333] bg-[#3E0913] px-2 py-0.5 font-num text-xs font-bold text-[#FFD5DA]">
                消耗 {selectedSpot.apCost} AP
              </span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-[#FFF4DC]">{selectedSpot.name}</h3>
            <p className="mt-3 font-story text-sm leading-relaxed text-[#E6D6C3]">
              {selectedSpot.ambientDesc}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedSpot(null)}
                className="rounded-sm border border-[#A8842E]/60 bg-[#19080B] px-4 py-2 text-xs text-[#D8C7B2] hover:text-white cursor-pointer"
              >
                暂不前往
              </button>
              <button
                type="button"
                disabled={remainingAp < selectedSpot.apCost || runState.visitedSpots.includes(selectedSpot.spotId)}
                onClick={() => {
                  const target = selectedSpot;
                  setSelectedSpot(null);
                  onEnterSpot(target);
                }}
                className="baroque-interactive rounded-sm border border-[#F3D98B] bg-[#9E1B32] px-5 py-2 font-display text-xs font-bold tracking-[0.14em] text-white disabled:opacity-45 cursor-pointer"
              >
                动身前往
              </button>
            </div>
          </BaroqueFrame>
        </div>
      )}

      {/* SHOP MODAL (7 Consumables + Accessories) */}
      {activeModal === 'shop' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-5">
          <BaroqueFrame className="flex max-h-[84%] w-full max-w-3xl flex-col p-5">
            <div className="flex items-center justify-between border-b border-[#D4AF37]/35 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#F5DE98]">
                  下城与黑市 · 战备补给铺
                </h3>
                <p className="text-[11px] text-[#CBBBA6]">单场战斗最多使用 3 次消耗品，战败重开全额返还。</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/60 bg-[#240B11] px-3 py-1">
                  <SilverCoinIcon className="h-4 w-4" />
                  <span className="font-num text-sm font-bold text-[#F5DE98]">{runState.macro.funds} S</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label="关闭商店"
                  className="rounded-sm border border-[#A8842E]/60 p-1 text-[#D8C7B2] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setShopTab('consumables')}
                className={`rounded-sm border px-3 py-1 text-xs cursor-pointer ${
                  shopTab === 'consumables'
                    ? 'border-[#F3D98B] bg-[#7C1424] text-white'
                    : 'border-[#A8842E]/50 bg-[#18070B] text-[#CBBBA6]'
                }`}
              >
                战斗消耗品
              </button>
              <button
                type="button"
                onClick={() => setShopTab('accessories')}
                className={`rounded-sm border px-3 py-1 text-xs cursor-pointer ${
                  shopTab === 'accessories'
                    ? 'border-[#F3D98B] bg-[#7C1424] text-white'
                    : 'border-[#A8842E]/50 bg-[#18070B] text-[#CBBBA6]'
                }`}
              >
                随身饰品（装备槽 2）
              </button>
            </div>

            <div className="mt-3 grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2">
              {shopTab === 'consumables'
                ? SHOP_ITEM_IDS.map((id) => {
                    const item = CONSUMABLE_CATALOG[id];
                    const owned = runState.inventory[id] || 0;
                    const canAfford = runState.macro.funds >= item.price;
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between gap-3 rounded-sm border border-[#A8842E]/50 bg-[#1A080C]/90 p-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 rounded-sm border border-[#D4AF37]/45 bg-[#2A0D14] p-1.5">
                            <ItemSvgIcon iconKey={item.iconKey} className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-display text-sm font-bold text-[#FFF4DC]">{item.name}</span>
                              <span className="font-num text-[11px] text-[#D4AF37]">持有 ×{owned}</span>
                            </div>
                            <p className="mt-0.5 text-[11px] leading-snug text-[#CBBBA6]">{item.desc}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            onBuyConsumable(id);
                            showToast(`已购入【${item.name}】`);
                          }}
                          className="shrink-0 rounded-sm border border-[#D4AF37]/80 bg-[#7A1525] px-3 py-1.5 font-num text-xs font-bold text-[#FFF6DC] disabled:opacity-40 cursor-pointer"
                        >
                          {item.price} S
                        </button>
                      </div>
                    );
                  })
                : Object.values(ACCESSORY_CATALOG)
                    .filter((a) => a.price > 0)
                    .map((acc) => {
                      const owned = runState.ownedAccessories.includes(acc.id);
                      const canAfford = runState.macro.funds >= acc.price;
                      return (
                        <div
                          key={acc.id}
                          className="flex items-center justify-between gap-3 rounded-sm border border-[#A8842E]/50 bg-[#1A080C]/90 p-3"
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="mt-0.5 rounded-sm border border-[#D4AF37]/45 bg-[#2A0D14] p-1.5">
                              <ItemSvgIcon iconKey="accessory" className="h-5 w-5" />
                            </div>
                            <div>
                              <div className="font-display text-sm font-bold text-[#FFF4DC]">{acc.name}</div>
                              <p className="mt-0.5 text-[11px] leading-snug text-[#CBBBA6]">{acc.desc}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={owned || !canAfford}
                            onClick={() => {
                              onBuyAccessory(acc.id);
                              showToast(`已购入饰品【${acc.name}】，可在档案中装备`);
                            }}
                            className="shrink-0 rounded-sm border border-[#D4AF37]/80 bg-[#7A1525] px-3 py-1.5 font-num text-xs font-bold text-[#FFF6DC] disabled:opacity-45 cursor-pointer"
                          >
                            {owned ? '已拥有' : `${acc.price} S`}
                          </button>
                        </div>
                      );
                    })}
            </div>
          </BaroqueFrame>
        </div>
      )}

      {/* BLACKSMITH MODAL (+1 to +5 SIGNATURE WEAPON TEMPERING) */}
      {activeModal === 'blacksmith' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-5">
          <BaroqueFrame className="w-full max-w-2xl p-5">
            <div className="flex items-center justify-between border-b border-[#D4AF37]/35 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#F5DE98]">
                  巷尾铁匠炉 · 专属武器重锻（Lv.1 → Lv.5）
                </h3>
                <p className="text-[11px] text-[#CBBBA6]">每次淬火重锻都将永久提升对应前排角色的武器基础属性。</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 rounded-sm border border-[#D4AF37]/60 bg-[#240B11] px-3 py-1">
                  <SilverCoinIcon className="h-4 w-4" />
                  <span className="font-num text-sm font-bold text-[#F5DE98]">{runState.macro.funds} S</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label="关闭铁匠铺"
                  className="rounded-sm border border-[#A8842E]/60 p-1 text-[#D8C7B2] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {runState.party.frontline.map((heroId) => {
                const loadout = runState.equipment[heroId];
                const weapon = loadout ? WEAPON_CATALOG[loadout.weaponId] : null;
                const char = CHARACTER_REGISTRY[heroId];
                if (!weapon || !loadout || !char) return null;
                const isMax = loadout.weaponLevel >= 5;
                const nextCost = isMax ? 0 : weapon.temperCosts[loadout.weaponLevel - 1] || 999;
                const currentAtk = weapon.baseAtk + (loadout.weaponLevel - 1) * weapon.atkPerLevel;
                const nextAtk = currentAtk + weapon.atkPerLevel;

                return (
                  <div
                    key={heroId}
                    className="flex items-center justify-between gap-4 rounded-sm border border-[#A8842E]/60 bg-[#1B090E]/92 p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="rounded-sm border border-[#D4AF37]/50 bg-[#2D0D15] p-2">
                        <ItemSvgIcon iconKey="weapon" className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-bold text-[#FFF4DC]">{weapon.name}</span>
                          <span className="rounded-sm border border-[#D4AF37]/60 bg-[#321218] px-1.5 py-0.5 font-num text-[11px] font-bold text-[#F5DE98]">
                            Lv.{loadout.weaponLevel} / 5
                          </span>
                          <span className="text-[11px] text-[#CBBBA6]">（{char.name}）</span>
                        </div>
                        <div className="mt-1 text-xs text-[#E5D3BC]">
                          武器攻击：<span className="font-num font-bold text-[#F5DE98]">{currentAtk}</span>
                          {!isMax && (
                            <span className="font-num text-[#7DE0AE]"> → {nextAtk}</span>
                          )}
                          {weapon.bonusDefPerLevel && (
                            <span className="ml-3 text-[#9BC3F5]">
                              防御加成 +{(loadout.weaponLevel - 1) * weapon.bonusDefPerLevel}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#B8A692]">{weapon.passiveDesc}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isMax || runState.macro.funds < nextCost}
                      onClick={() => {
                        onTemperWeapon(heroId);
                        showToast(`【${weapon.name}】淬火重锻至 Lv.${loadout.weaponLevel + 1}！`);
                      }}
                      className="shrink-0 rounded-sm border border-[#F3D98B]/85 bg-[#8E182B] px-3.5 py-2 font-display text-xs font-bold text-[#FFF6DC] disabled:opacity-45 cursor-pointer"
                    >
                      {isMax ? '已达满级' : `重锻 (${nextCost} S)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </BaroqueFrame>
        </div>
      )}

      {/* STRATEGIC ASSIGNMENTS MODAL (CH2) */}
      {activeModal === 'assignments' && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-4 md:p-5"
          data-testid="assignments-modal"
        >
          <BaroqueFrame
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden p-5"
            contentClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/35 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#F5DE98]">
                  战略委任（当前上限 2 槽）
                </h3>
                <p className="text-[11px] text-[#CBBBA6]">
                  指派非前排同伴驻守各处执行情报、筹资或安全屋后勤。收益将于本回合行动点耗尽或推进至下一阶段时自动结算发放。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingSlots({});
                  setActiveModal(null);
                }}
                aria-label="关闭战略委任"
                className="rounded-sm border border-[#A8842E]/60 p-1 text-[#D8C7B2] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 grid min-h-0 flex-1 grid-cols-1 gap-3.5 overflow-y-auto pr-1 md:grid-cols-2">
              {[0, 1].map((slotIdx) => {
                const active = runState.activeAssignments.find((a) => a.slotIndex === slotIdx);
                const isEditing = Boolean(editingSlots[slotIdx]);
                const otherUsedAllies = new Set(
                  runState.activeAssignments
                    .filter((a) => a.slotIndex !== slotIdx)
                    .map((a) => a.assigneeId)
                );
                const otherUsedTasks = new Set(
                  runState.activeAssignments
                    .filter((a) => a.slotIndex !== slotIdx)
                    .map((a) => a.taskId)
                );
                const availableAlliesForSlot = assignableAllies.filter((id) => !otherUsedAllies.has(id));
                const chosenAlly =
                  selectedAllyBySlot[slotIdx] && availableAlliesForSlot.includes(selectedAllyBySlot[slotIdx])
                    ? selectedAllyBySlot[slotIdx]
                    : active?.assigneeId && availableAlliesForSlot.includes(active.assigneeId)
                    ? active.assigneeId
                    : availableAlliesForSlot[0] || '';

                return (
                  <div
                    key={slotIdx}
                    data-testid={`assignment-slot-${slotIdx}`}
                    className="flex flex-col rounded-sm border border-[#A8842E]/65 bg-[#1B090E]/92 p-4"
                  >
                    <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-2">
                      <span className="font-display text-sm font-bold text-[#F5DE98]">
                        委任槽位 {slotIdx + 1}
                      </span>
                      <span className="text-[11px] text-[#CBBBA6]">
                        {active && !isEditing ? '已排定 · 待回合结算' : isEditing ? '更换委任中' : '空闲可派驻'}
                      </span>
                    </div>

                    {active && !isEditing ? (
                      <div className="mt-3 flex flex-1 flex-col justify-between gap-3 text-xs">
                        <div className="space-y-2">
                          <div className="font-display text-sm font-bold text-[#FFF4DC]">{active.taskName}</div>
                          <div className="text-[#D8C7B2]">
                            执行同伴：
                            <span className="font-bold text-[#F5DE98]">
                              {CHARACTER_REGISTRY[active.assigneeId]?.name || active.assigneeId}
                            </span>
                          </div>
                          <div className="rounded-sm border border-[#3E7B5E]/50 bg-[#10231A]/75 px-2.5 py-2 text-[#8DE6BA]">
                            预计回合回报：+{active.rewardSilver} 银币 · 辖区情报 +{active.rewardIntelAmount || 0}%
                            {active.rewardMorale ? ` · 民心 +${active.rewardMorale}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAllyBySlot((prev) => ({ ...prev, [slotIdx]: active.assigneeId }));
                              setEditingSlots((prev) => ({ ...prev, [slotIdx]: true }));
                            }}
                            className="baroque-interactive rounded-sm border border-[#D4AF37]/75 bg-[#2A0E16] px-3 py-1.5 font-display text-xs font-bold text-[#F5DE98] cursor-pointer"
                          >
                            更换
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveAssignment(slotIdx);
                              setEditingSlots((prev) => ({ ...prev, [slotIdx]: false }));
                              showToast(`已撤回委任槽位 ${slotIdx + 1} 的派驻。`);
                            }}
                            className="baroque-interactive rounded-sm border border-[#9E525E]/75 bg-[#24090E] px-3 py-1.5 font-display text-xs font-bold text-[#F5B8C0] cursor-pointer"
                          >
                            撤回
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2.5">
                        {availableAlliesForSlot.length === 0 ? (
                          <p className="text-xs text-[#9E8E7E]">暂无空闲的后排支援同伴可供指派。</p>
                        ) : (
                          <>
                            {/* Select Assignee */}
                            <div>
                              <div className="mb-1.5 text-[11px] font-bold text-[#D4AF37]">
                                1. 选择执行同伴
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {availableAlliesForSlot.map((allyId) => {
                                  const isSelected = chosenAlly === allyId;
                                  const isChildMilia = allyId === 'milia';
                                  const name = CHARACTER_REGISTRY[allyId]?.name || allyId;
                                  return (
                                    <button
                                      key={allyId}
                                      type="button"
                                      onClick={() =>
                                        setSelectedAllyBySlot((prev) => ({ ...prev, [slotIdx]: allyId }))
                                      }
                                      className={[
                                        'rounded-sm border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer',
                                        isSelected
                                          ? 'border-[#F3D98B] bg-[#6E1424] text-[#FFF6DC]'
                                          : 'border-[#A8842E]/45 bg-[#14070A] text-[#CBBBA6] hover:border-[#D4AF37]/80',
                                      ].join(' ')}
                                    >
                                      {name}
                                      {isChildMilia && (
                                        <span className="ml-1 text-[10px] font-normal text-[#F5DE98]/90">
                                          （仅安全屋后勤）
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Select Task */}
                            <div>
                              <div className="mb-1.5 text-[11px] font-bold text-[#D4AF37]">
                                2. 选择委任事务（双槽不可重复同一区域任务）
                              </div>
                              <div className="space-y-1.5">
                                {ASSIGNMENT_TASKS.map((task) => {
                                  const check = canAssignAllyToTask(
                                    chosenAlly,
                                    task.id,
                                    runState.activeAssignments,
                                    slotIdx
                                  );
                                  const isDuplicate = otherUsedTasks.has(task.id);
                                  const isMiliaBlocked = chosenAlly === 'milia' && !task.allowChildMilia;

                                  return (
                                    <button
                                      key={task.id}
                                      type="button"
                                      disabled={!check.allowed}
                                      onClick={() => {
                                        if (!check.allowed) {
                                          if (check.reason) showToast(check.reason);
                                          return;
                                        }
                                        onAssignTask(slotIdx, chosenAlly, task.id);
                                        setEditingSlots((prev) => ({ ...prev, [slotIdx]: false }));
                                        showToast(
                                          `已指派【${CHARACTER_REGISTRY[chosenAlly]?.name || chosenAlly}】执行「${task.name}」`
                                        );
                                      }}
                                      className={[
                                        'w-full rounded-sm border p-2.5 text-left transition-colors',
                                        check.allowed
                                          ? 'baroque-interactive border-[#A8842E]/50 bg-[#14070A] cursor-pointer'
                                          : 'border-[#5A3E36]/40 bg-[#120609]/60 opacity-50 cursor-not-allowed',
                                      ].join(' ')}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="font-display text-xs font-bold text-[#FFF4DC] whitespace-normal break-words">
                                          {task.name}
                                        </span>
                                        <span className="shrink-0 font-num text-[11px] font-bold text-[#F5DE98]">
                                          +{task.rewardSilver} 银币
                                        </span>
                                      </div>
                                      <div className="mt-0.5 text-[11px] leading-relaxed text-[#B8A692] whitespace-normal break-words">
                                        {task.desc}
                                      </div>
                                      {!check.allowed && (
                                        <div className="mt-1 text-[10px] font-bold text-[#F09A9A]">
                                          {isDuplicate
                                            ? '另一槽位已指派此项区域任务，不可重复执行'
                                            : isMiliaBlocked
                                            ? '幼年米蕾不可外勤，请改派成年同伴或选择安全屋隐蔽后勤'
                                            : check.reason}
                                        </div>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {isEditing && (
                              <div className="flex justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingSlots((prev) => ({ ...prev, [slotIdx]: false }))
                                  }
                                  className="rounded-sm border border-[#A8842E]/50 px-3 py-1 text-xs text-[#CBBBA6] hover:text-white cursor-pointer"
                                >
                                  取消更换
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3.5 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/25 pt-3">
              <span className="text-[11px] text-[#CBBBA6]">
                提示：所有已排定的委任将在本回合行动点耗尽或推进主线时自动结算。
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingSlots({});
                  setActiveModal(null);
                }}
                className="baroque-interactive rounded-sm border border-[#F3D98B] bg-[#8E182B] px-5 py-2 font-display text-xs font-bold tracking-[0.14em] text-white cursor-pointer"
              >
                确认委任并返回沙盘
              </button>
            </div>
          </BaroqueFrame>
        </div>
      )}
    </div>
  );
};
