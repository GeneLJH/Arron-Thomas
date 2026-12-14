import React, { useEffect, useState } from 'react';
import { X, SlidersHorizontal, Zap, Sparkles, Lock, Unlock } from 'lucide-react';
import { BaroqueFrame } from './BaroqueFrame';
import { StoryCatalogTabs } from './StoryCatalogTabs';
import { ANDROID_BACK_MODAL_EVENT } from '../utils/androidBackHandler';
import { triggerTemporalGlitch } from '../utils/temporalGlitch';
import {
  loadMiliaWardrobeDebugUnlock,
  setMiliaWardrobeDebugUnlock,
  subscribeMiliaWardrobe,
} from '../utils/miliaWardrobe';
import {
  getFideliaOutfitOverride,
  setFideliaOutfitOverride,
  subscribeOutfitOverrides,
  type FideliaOutfitOverride,
} from '../config/expressionRegistry';
import type { ChapterId } from '../types/game';

interface DebugPanelModalProps {
  activeChapterId?: ChapterId;
  onLaunchScript: (chapterId: ChapterId, sectionKeyOrIndex?: string | number) => void;
  onOpenMiliaWardrobe?: () => void;
  onClose: () => void;
}

export const DebugPanelModal: React.FC<DebugPanelModalProps> = ({
  activeChapterId,
  onLaunchScript,
  onOpenMiliaWardrobe,
  onClose,
}) => {
  const [wardrobeDebugUnlock, setWardrobeDebugUnlock] = useState<boolean>(() =>
    loadMiliaWardrobeDebugUnlock()
  );
  const [fideliaOutfit, setFideliaOutfit] = useState<FideliaOutfitOverride>(() =>
    getFideliaOutfitOverride()
  );

  useEffect(() => {
    const unsubMilia = subscribeMiliaWardrobe(() => {
      setWardrobeDebugUnlock(loadMiliaWardrobeDebugUnlock());
    });
    const unsubFidelia = subscribeOutfitOverrides(() => {
      setFideliaOutfit(getFideliaOutfitOverride());
    });
    return () => {
      unsubMilia();
      unsubFidelia();
    };
  }, []);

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

  return (
    <div
      data-testid="debug-panel-modal"
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4 md:p-6"
    >
      <BaroqueFrame
        crimsonHighlight
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden p-5"
        contentClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/35 pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#F3D98B]" />
            <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#FFF4DC]">
              全剧本直达调试面板
            </h3>
          </div>
          <button
            type="button"
            data-testid="close-debug-panel-btn"
            onClick={onClose}
            aria-label="关闭调试面板"
            className="rounded-sm border border-[#A8842E]/65 p-1 text-[#D8C7B2] hover:border-[#F3D98B] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Temporal Watch Soul-Wear Snow Glitch Preview Controls */}
        <div
          data-testid="debug-temporal-glitch-controls"
          className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-sm border border-[#9E1B32]/65 bg-[#19070C]/92 px-3.5 py-2.5"
        >
          <div className="flex items-center gap-2">
            <Zap className="h-3.5 w-3.5 text-[#E11D48]" />
            <span className="font-display text-xs font-bold tracking-[0.1em] text-[#F5DE98]">
              测试雪花屏：
            </span>
            <span className="hidden text-[11px] text-[#B8A59A] sm:inline">
              逆时怀表时空撕裂特效预览
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="debug-glitch-light-btn"
              onClick={() => triggerTemporalGlitch('light', { reason: 'debug_preview', bypassExemption: true })}
              className="baroque-interactive rounded-sm border border-[#A8842E]/75 bg-[#230B11] px-3 py-1 text-xs font-medium text-[#F5ECE0] hover:border-[#F3D98B] cursor-pointer"
            >
              轻度
            </button>
            <button
              type="button"
              data-testid="debug-glitch-medium-btn"
              onClick={() => triggerTemporalGlitch('medium', { reason: 'debug_preview', bypassExemption: true })}
              className="baroque-interactive rounded-sm border border-[#D4AF37]/80 bg-[#3C0D18] px-3 py-1 text-xs font-medium text-[#FFF4DC] hover:border-[#F3D98B] cursor-pointer"
            >
              中度
            </button>
            <button
              type="button"
              data-testid="debug-glitch-heavy-btn"
              onClick={() => triggerTemporalGlitch('heavy', { reason: 'debug_preview', bypassExemption: true })}
              className="baroque-interactive rounded-sm border border-[#E11D48]/85 bg-[#6E1122] px-3 py-1 text-xs font-bold text-[#FFF7E2] hover:border-[#F3D98B] cursor-pointer"
            >
              重度
            </button>
          </div>
        </div>

        {/* Milia Growth Wardrobe Developer Unlock Preview Toggle */}
        <div
          data-testid="debug-milia-wardrobe-controls"
          className="mt-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-sm border border-[#D4AF37]/50 bg-[#19080C]/92 px-3.5 py-2"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[#F3D98B]" />
            <span className="font-display text-xs font-bold tracking-[0.1em] text-[#F5DE98]">
              米蕾衣橱：
            </span>
            <span className="hidden text-[11px] text-[#CBBBA6] sm:inline">
              6 阶段伪 Live2D 服装与终章剧透剪影解锁开关
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="debug-wardrobe-unlock-btn"
              onClick={() => setMiliaWardrobeDebugUnlock(!wardrobeDebugUnlock)}
              className={[
                'baroque-interactive flex items-center gap-1.5 rounded-sm border px-3 py-1 text-xs font-medium cursor-pointer',
                wardrobeDebugUnlock
                  ? 'border-[#F3D98B] bg-[#7A1426] text-[#FFF4DC]'
                  : 'border-[#A8842E]/75 bg-[#230B11] text-[#F5ECE0] hover:border-[#F3D98B]',
              ].join(' ')}
            >
              {wardrobeDebugUnlock ? (
                <>
                  <Unlock className="h-3 w-3 text-[#F3D98B]" />
                  <span>全服装解锁：已开启</span>
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3 text-[#D4AF37]" />
                  <span>一键解锁全部服装预览</span>
                </>
              )}
            </button>
            {onOpenMiliaWardrobe && (
              <button
                type="button"
                data-testid="debug-open-wardrobe-btn"
                onClick={() => {
                  onClose();
                  onOpenMiliaWardrobe();
                }}
                className="baroque-interactive rounded-sm border border-[#D4AF37]/80 bg-[#2C0E16] px-3 py-1 text-xs font-medium text-[#FFF4DC] hover:border-[#F3D98B] cursor-pointer"
              >
                打开米蕾衣橱
              </button>
            )}
          </div>
        </div>

        {/* Fidelia Outfit Mode Selector (Strict same-outfit lock by default) */}
        <div
          data-testid="debug-fidelia-outfit-controls"
          className="mt-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-sm border border-[#D4AF37]/45 bg-[#19080C]/92 px-3.5 py-2"
        >
          <div className="flex items-center gap-2">
            <span className="font-display text-xs font-bold tracking-[0.1em] text-[#F5DE98]">
              菲德莉娅服装：
            </span>
            <span className="hidden text-[11px] text-[#CBBBA6] sm:inline">
              主线默认锁死白银盔甲，严禁跨服装借表情
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'auto', label: '自动（主线锁盔甲）' },
                { id: 'armor', label: '白银盔甲' },
                { id: 'casual', label: '便装预览' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`debug-fidelia-outfit-${opt.id}`}
                onClick={() => setFideliaOutfitOverride(opt.id)}
                className={[
                  'baroque-interactive rounded-sm border px-2.5 py-1 text-xs font-medium cursor-pointer',
                  fideliaOutfit === opt.id
                    ? 'border-[#F3D98B] bg-[#7A1426] text-[#FFF4DC]'
                    : 'border-[#A8842E]/70 bg-[#230B11] text-[#D8C7B2] hover:border-[#F3D98B] hover:text-white',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 7-Tab 38-Script Dynamic Launcher & Afterstory Gallery */}
        <div className="mt-3 min-h-0 flex-1 overflow-hidden">
          <div className="mb-1.5 text-xs font-bold tracking-wider text-[#D4AF37]">
            全 38 份剧本与后日谈鉴赏入口（public/data/*.json）
          </div>
          <StoryCatalogTabs
            activeChapterId={activeChapterId}
            onLaunchScript={(chapterId, section) => {
              onClose();
              onLaunchScript(chapterId, section);
            }}
          />
        </div>
      </BaroqueFrame>
    </div>
  );
};
