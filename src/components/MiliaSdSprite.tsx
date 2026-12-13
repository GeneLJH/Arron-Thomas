import React, { useEffect, useState } from 'react';
import { UI_ASSETS } from '../config/assetRegistry';

interface MiliaSdSpriteProps {
  adultAwakened?: boolean;
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

// Strict anti-spoiler redline: only warm, cute, daily-life bubbles in Prologue–Ch2!
const SPOILER_FREE_BUBBLES = [
  '面包还热乎乎的，大哥哥分你一半！',
  '大哥哥的红披风好暖和呀……',
  '唔，外面下雪的话，记得裹紧衣领哦！',
  '米蕾会乖乖守在安全屋等大家回来的！',
  '今天炉火烧得很旺，炖汤一定很香！',
];

export const MiliaSdSprite: React.FC<MiliaSdSpriteProps> = ({
  adultAwakened = false,
  interactive = true,
  size = 'md',
  className = '',
}) => {
  const sheetSrc = adultAwakened ? UI_ASSETS.miliaSdAdult : UI_ASSETS.miliaSdChild;
  const [bubbleIdx, setBubbleIdx] = useState<number>(-1);
  const [bouncing, setBouncing] = useState(false);

  useEffect(() => {
    if (bubbleIdx < 0) return;
    const t = window.setTimeout(() => setBubbleIdx(-1), 2800);
    return () => window.clearTimeout(t);
  }, [bubbleIdx]);

  // Fixed square container dimensions aligned to 512x512 per frame (4096x512 8-frame aligned sheet)
  const sizeClass =
    size === 'sm' ? 'h-[76px] w-[76px]' : size === 'lg' ? 'h-[118px] w-[118px]' : 'h-[100px] w-[100px]';

  const handleClick = (e: React.MouseEvent) => {
    if (!interactive) return;
    e.stopPropagation();
    setBubbleIdx((prev) => (prev + 1) % SPOILER_FREE_BUBBLES.length);
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 440);
  };

  const innerSprite = (
    <div
      className={`relative shrink-0 ${sizeClass} ${bouncing ? 'milia-sd-bounce' : ''}`}
      data-testid="milia-sd-sprite"
      data-milia-form={adultAwakened ? 'adult' : 'child'}
    >
      <div
        role="img"
        aria-label={adultAwakened ? '成年米蕾' : '幼年米蕾'}
        className="milia-sd-gpu h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)] select-none pointer-events-none"
        style={{
          backgroundImage: `url('${sheetSrc}')`,
        }}
      />
    </div>
  );

  return (
    <div className={`relative inline-flex flex-col items-center ${className}`}>
      {bubbleIdx >= 0 && (
        <div
          role="status"
          className="pointer-events-none absolute -top-14 right-0 z-30 w-max max-w-[210px] rounded-sm border border-[#D4AF37]/85 bg-[#1B090E]/96 px-2.5 py-1.5 text-center font-story text-[11px] leading-snug text-[#FFF4DC] shadow-[0_6px_18px_rgba(0,0,0,0.75)]"
        >
          {SPOILER_FREE_BUBBLES[bubbleIdx]}
        </div>
      )}
      {interactive ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="轻点米蕾互动"
          title="轻点米蕾"
          className="group relative cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37]"
        >
          {innerSprite}
        </button>
      ) : (
        innerSprite
      )}
    </div>
  );
};
