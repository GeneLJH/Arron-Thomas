import React, { useEffect, useState } from 'react';
import { Check, Lock, Sparkles, Unlock, X } from 'lucide-react';
import { BaroqueFrame } from './BaroqueFrame';
import { MiliaSdSprite } from './MiliaSdSprite';
import { ANDROID_BACK_MODAL_EVENT } from '../utils/androidBackHandler';
import {
  preloadOutfitSprites,
  useMiliaWardrobe,
  type MiliaOutfitSpec,
} from '../utils/miliaWardrobe';
import type { MetaState, RunState } from '../types/game';

interface MiliaWardrobeModalProps {
  metaState: MetaState;
  runState: RunState;
  onClose: () => void;
}

export const MiliaWardrobeModal: React.FC<MiliaWardrobeModalProps> = ({
  metaState,
  runState,
  onClose,
}) => {
  const {
    manifest,
    activeOutfit,
    debugUnlockAll,
    unlockedIds,
    selectOutfit,
    setDebugUnlockAll,
  } = useMiliaWardrobe({
    meta: metaState,
    runState,
  });

  const [previewOutfitId, setPreviewOutfitId] = useState<string>(activeOutfit.id);

  // Keep preview synced if manifest loads asynchronously
  useEffect(() => {
    const exists = manifest.outfits.some((o) => o.id === previewOutfitId);
    if (!exists) {
      setPreviewOutfitId(activeOutfit.id);
    }
  }, [manifest.outfits, previewOutfitId, activeOutfit.id]);

  // Preload unlocked outfit sprites for instant switching inside the wardrobe
  useEffect(() => {
    manifest.outfits.forEach((outfit) => {
      if (unlockedIds.has(outfit.id) || !outfit.spoilerGuard) {
        preloadOutfitSprites(outfit);
      }
    });
  }, [manifest.outfits, unlockedIds]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onBack = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(ANDROID_BACK_MODAL_EVENT, onBack);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(ANDROID_BACK_MODAL_EVENT, onBack);
    };
  }, [onClose]);

  const previewOutfit: MiliaOutfitSpec =
    manifest.outfits.find((o) => o.id === previewOutfitId) || activeOutfit;
  const previewUnlocked = unlockedIds.has(previewOutfit.id);
  const previewSpoilerLocked = previewOutfit.spoilerGuard && !previewUnlocked;
  const previewIsEquipped = activeOutfit.id === previewOutfit.id;

  const totalCount = manifest.outfits.length;
  const unlockedCount = unlockedIds.size;

  const handleCardSelect = (outfit: MiliaOutfitSpec) => {
    setPreviewOutfitId(outfit.id);
    if (unlockedIds.has(outfit.id)) {
      selectOutfit(outfit.id);
    }
  };

  return (
    <div
      data-testid="milia-wardrobe-modal"
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 p-3 md:p-6"
    >
      <BaroqueFrame
        crimsonHighlight
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden p-4 md:p-5"
        contentClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#D4AF37]/35 pb-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#F3D98B]" />
            <div>
              <h3 className="font-display text-base font-bold tracking-[0.16em] text-[#FFF4DC] md:text-lg">
                米蕾成长衣橱
              </h3>
              <p className="text-[11px] text-[#CBBBA6]">
                已解锁 <span className="font-num font-bold text-[#F5DE98]">{unlockedCount}</span> /{' '}
                <span className="font-num">{totalCount}</span> 套阶段外观 · 轻点米蕾可预览互动台词
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-milia-wardrobe-btn"
            onClick={onClose}
            aria-label="关闭米蕾衣橱"
            className="rounded-sm border border-[#A8842E]/65 p-1.5 text-[#D8C7B2] hover:border-[#F3D98B] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Content: Live Interactive Preview + 6-Stage Outfit Grid */}
        <div className="mt-3.5 grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 md:grid-cols-12">
          {/* Left: Live Pseudo-Live2D Preview Stage */}
          <div className="flex flex-col justify-between rounded-sm border border-[#D4AF37]/45 bg-gradient-to-b from-[#200910]/95 via-[#15060A]/96 to-[#100407]/98 p-4 md:col-span-5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-latin tracking-[0.22em] text-[#D4AF37]">LIVE PREVIEW</span>
              <span className="text-[#CBBBA6]">
                {previewSpoilerLocked
                  ? '剧透保护中'
                  : previewUnlocked
                  ? '点击试探互动'
                  : '尚未解锁'}
              </span>
            </div>

            <div className="relative my-3 flex min-h-[210px] flex-col items-center justify-end pt-10 pb-2">
              {/* Soft warm pedestal glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1 h-7 w-36 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.28),transparent_72%)]"
              />
              <MiliaSdSprite
                outfitOverride={previewOutfit}
                live2DDefaultsOverride={manifest.pseudoLive2DDefaults}
                silhouette={previewSpoilerLocked}
                interactive={previewUnlocked}
                size="xl"
                bubbleAlign="center"
              />
            </div>

            <div className="border-t border-[#D4AF37]/25 pt-3 text-center">
              <div
                data-testid="wardrobe-preview-name"
                className="font-display text-base font-bold tracking-[0.12em] text-[#FFF4DC]"
              >
                {previewSpoilerLocked ? previewOutfit.lockedDisplayName || '？？？' : previewOutfit.name}
              </div>
              <div className="mt-1 text-[11px] text-[#D4AF37]">
                {previewSpoilerLocked ? '？？？' : previewOutfit.ageStage}
              </div>
              <p className="mt-1.5 font-story text-xs leading-relaxed text-[#CBBBA6]">
                解锁条件：
                {previewSpoilerLocked
                  ? '通关真结局后解锁'
                  : previewOutfit.unlockCondition}
              </p>

              <div className="mt-3">
                {previewUnlocked ? (
                  previewIsEquipped ? (
                    <div className="inline-flex items-center gap-1.5 rounded-sm border border-[#F3D98B]/80 bg-[#5C1220]/90 px-4 py-1.5 text-xs font-bold tracking-wider text-[#FFF4DC]">
                      <Check className="h-3.5 w-3.5 text-[#F3D98B]" />
                      <span>当前穿戴中</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="wardrobe-equip-btn"
                      onClick={() => selectOutfit(previewOutfit.id)}
                      className="baroque-interactive rounded-sm border border-[#F3D98B] bg-gradient-to-r from-[#7C1424] via-[#9E1B32] to-[#7C1424] px-5 py-1.5 font-display text-xs font-bold tracking-[0.16em] text-[#FFF7E2] cursor-pointer"
                    >
                      换上此套服装
                    </button>
                  )
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-sm border border-[#A8842E]/40 bg-[#1A080C] px-4 py-1.5 text-xs text-[#9E8E7E]">
                    <Lock className="h-3.5 w-3.5" />
                    <span>尚未满足解锁条件</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: 6-Stage Outfit Selector Grid */}
          <div className="grid grid-cols-2 gap-2.5 self-start sm:grid-cols-3 md:col-span-7 md:grid-cols-2">
            {manifest.outfits.map((outfit) => {
              const unlocked = unlockedIds.has(outfit.id);
              const isSpoilerLocked = outfit.spoilerGuard && !unlocked;
              const isSelectedPreview = previewOutfit.id === outfit.id;
              const isEquipped = activeOutfit.id === outfit.id;
              const displayTitle = isSpoilerLocked ? outfit.lockedDisplayName || '？？？' : outfit.name;

              return (
                <button
                  key={outfit.id}
                  type="button"
                  data-testid={`wardrobe-outfit-card-${outfit.id}`}
                  data-unlocked={unlocked ? 'true' : 'false'}
                  data-spoiler-locked={isSpoilerLocked ? 'true' : 'false'}
                  onClick={() => handleCardSelect(outfit)}
                  className={[
                    'baroque-interactive group relative flex flex-col items-center rounded-sm border p-2.5 text-left transition-all cursor-pointer',
                    isEquipped
                      ? 'border-[#F3D98B] bg-[#2D0C15]/95 shadow-[0_0_16px_rgba(212,175,55,0.25)]'
                      : isSelectedPreview
                      ? 'border-[#D4AF37]/85 bg-[#220910]/95'
                      : 'border-[#A8842E]/45 bg-[#15070A]/92 hover:border-[#D4AF37]/80',
                  ].join(' ')}
                >
                  {/* Top-Right Status Marker */}
                  <div className="absolute top-2 right-2 z-10">
                    {isEquipped ? (
                      <span className="inline-flex items-center gap-0.5 rounded-sm border border-[#F3D98B]/80 bg-[#7A1426] px-1.5 py-0.5 text-[10px] font-bold text-[#FFF4DC]">
                        <Check className="h-2.5 w-2.5" />
                        穿戴中
                      </span>
                    ) : !unlocked ? (
                      <span className="inline-flex items-center gap-0.5 rounded-sm border border-[#A8842E]/40 bg-[#120508]/90 px-1.5 py-0.5 text-[10px] text-[#A89684]">
                        <Lock className="h-2.5 w-2.5" />
                        未解锁
                      </span>
                    ) : null}
                  </div>

                  {/* Thumbnail */}
                  <div className="flex h-24 w-24 items-center justify-center">
                    <img
                      src={outfit.sprites.base}
                      alt={displayTitle}
                      draggable={false}
                      className={[
                        'h-full w-full object-contain select-none transition-transform duration-200',
                        unlocked ? 'group-hover:scale-105' : '',
                        !unlocked && !isSpoilerLocked ? 'opacity-55 grayscale-[55%]' : '',
                      ].join(' ')}
                      style={isSpoilerLocked ? { filter: 'brightness(0)' } : undefined}
                    />
                  </div>

                  {/* Text Metadata */}
                  <div className="mt-1.5 w-full border-t border-[#D4AF37]/20 pt-1.5">
                    <div className="truncate font-display text-xs font-bold text-[#FFF4DC]">
                      {displayTitle}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#CBBBA6]">
                      {isSpoilerLocked ? '？？？' : outfit.ageStage}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer: Developer / Debug One-Click Unlock Preview Toggle */}
        <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/30 pt-2.5 text-[11px]">
          <div className="text-[#B8A692]">
            {debugUnlockAll
              ? '开发者全解锁预览已开启（可自由试穿含终章外观在内的全部 6 套服装）'
              : '服装随主线章节、远征副本与真结局进度自动解锁'}
          </div>
          <button
            type="button"
            data-testid="wardrobe-debug-unlock-toggle"
            onClick={() => setDebugUnlockAll(!debugUnlockAll)}
            className={[
              'baroque-interactive flex items-center gap-1.5 rounded-sm border px-3 py-1 text-xs font-medium cursor-pointer',
              debugUnlockAll
                ? 'border-[#F3D98B] bg-[#7A1426] text-[#FFF4DC]'
                : 'border-[#A8842E]/65 bg-[#1B080D] text-[#E5D3BC] hover:border-[#F3D98B]',
            ].join(' ')}
          >
            {debugUnlockAll ? (
              <>
                <Unlock className="h-3.5 w-3.5 text-[#F3D98B]" />
                <span>调试全解锁：已开启（点击恢复）</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>调试：一键解锁全部预览</span>
              </>
            )}
          </button>
        </div>
      </BaroqueFrame>
    </div>
  );
};
