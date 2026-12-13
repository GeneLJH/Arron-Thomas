import React, { useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { SmartAsset } from './SmartAsset';
import { BaroqueFrame } from './BaroqueFrame';
import type { TheaterQueueVignette } from '../types/game';

interface TheaterQueueOverlayProps {
  vignettes: TheaterQueueVignette[];
  slotId: 'S1' | 'S2' | 'S3' | 'S4';
  onFinish: () => void;
}

export const TheaterQueueOverlay: React.FC<TheaterQueueOverlayProps> = ({
  vignettes,
  slotId,
  onFinish,
}) => {
  const [vignetteIdx, setVignetteIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);

  const current = vignettes[vignetteIdx];
  if (!current) return null;
  const line = current.lines[lineIdx];
  const isLastLine = lineIdx + 1 >= current.lines.length;
  const isLastVignette = vignetteIdx + 1 >= vignettes.length;

  const handleNext = () => {
    if (!isLastLine) {
      setLineIdx((i) => i + 1);
      return;
    }
    if (!isLastVignette) {
      setVignetteIdx((v) => v + 1);
      setLineIdx(0);
      return;
    }
    onFinish();
  };

  return (
    <div
      data-testid="theater-queue-overlay"
      className="absolute inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0A0406] text-[#F5ECE0]"
    >
      <SmartAsset kind="bg" assetKey={current.bg} className="absolute inset-0 h-full w-full opacity-75" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#090305]/80 via-transparent to-[#090305]/95" />

      {/* Top Banner */}
      <div className="relative z-20 flex items-center justify-between px-6 pt-4">
        <div className="flex items-center gap-2 rounded-sm border border-[#D4AF37]/60 bg-[#18070B]/92 px-3.5 py-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#F3D98B]" />
          <span className="font-display text-xs font-bold tracking-[0.14em] text-[#F5DE98]">
            {current.title}
          </span>
          <span className="font-num text-[11px] text-[#CBBBA6]">
            （槽位 {slotId} · {vignetteIdx + 1}/{vignettes.length}）
          </span>
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="rounded-sm border border-[#A8842E]/60 bg-[#1B090E]/90 px-3 py-1 text-xs text-[#D8C7B2] hover:text-white cursor-pointer"
        >
          跳过小剧场
        </button>
      </div>

      {/* Center Portrait */}
      <div className="pointer-events-none relative z-10 flex flex-1 items-end justify-center overflow-hidden">
        <SmartAsset
          kind="sprite"
          assetKey={current.heroineId}
          alt={current.heroineName}
          className="h-[112%] max-h-[680px] w-auto -mb-[14%] object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.85)]"
        />
      </div>

      {/* Bottom Dialogue Box */}
      <div className="relative z-30 mx-auto mb-5 w-[92%] max-w-4xl">
        <BaroqueFrame crimsonHighlight className="bg-[#1A0B10]/94 p-5">
          <div className="flex items-center justify-between">
            <div className="font-display text-sm font-bold tracking-[0.16em] text-[#F5DE98]">
              {line?.speaker || current.subtitle}
            </div>
            <div className="font-num text-[11px] text-[#CBBBA6]">
              {lineIdx + 1} / {current.lines.length}
            </div>
          </div>

          <p className="mt-2.5 min-h-[64px] font-story text-[15px] leading-relaxed text-[#FFF7EA]">
            {line?.text}
          </p>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="baroque-interactive flex items-center gap-1.5 rounded-sm border border-[#F3D98B] bg-[#8E182B] px-5 py-2 font-display text-xs font-bold tracking-[0.14em] text-white cursor-pointer"
            >
              <span>
                {isLastLine && isLastVignette
                  ? '结束小剧场 · 进入换季间章'
                  : isLastLine
                  ? '下一段小剧场'
                  : '继续'}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </BaroqueFrame>
      </div>
    </div>
  );
};
