import React from 'react';

interface BaroqueFrameProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  interactive?: boolean;
  crimsonHighlight?: boolean;
  compact?: boolean;
}

const CornerFiligree: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 28 28"
    className={`w-5 h-5 pointer-events-none select-none text-[#D4AF37] ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M2 26V8C2 4.7 4.7 2 8 2H26"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M6 21V10C6 7.8 7.8 6 10 6H21"
      stroke="currentColor"
      strokeOpacity="0.55"
      strokeWidth="1"
    />
    <circle cx="5.5" cy="5.5" r="1.8" fill="#C82333" stroke="#F3D98B" strokeWidth="0.8" />
    <path d="M10 2L12.5 4.5L10 7" stroke="currentColor" strokeOpacity="0.6" strokeWidth="0.9" />
  </svg>
);

export const BaroqueFrame: React.FC<BaroqueFrameProps> = ({
  children,
  className = '',
  contentClassName = '',
  interactive = false,
  crimsonHighlight = false,
  compact = false,
}) => {
  return (
    <div
      className={[
        'relative rounded-sm border',
        crimsonHighlight
          ? 'border-[#D4AF37]/90 bg-gradient-to-br from-[#2B0C13]/95 via-[#1C080D]/95 to-[#120608]/95 shadow-[0_10px_32px_rgba(0,0,0,0.65),inset_0_0_24px_rgba(158,27,50,0.28)]'
          : 'border-[#A8842E]/75 bg-gradient-to-br from-[#1F0B0F]/94 via-[#16080B]/95 to-[#0F0608]/96 shadow-[0_8px_28px_rgba(0,0,0,0.6)]',
        interactive ? 'baroque-interactive cursor-pointer' : '',
        className,
      ].join(' ')}
    >
      {/* Inner double gold hairline stroke */}
      <div
        className="pointer-events-none absolute inset-[3px] rounded-[2px] border border-[#D4AF37]/25"
        aria-hidden="true"
      />
      {/* 4 Baroque Vine Corners */}
      {!compact && (
        <>
          <CornerFiligree className="absolute -top-[1px] -left-[1px]" />
          <CornerFiligree className="absolute -top-[1px] -right-[1px] rotate-90" />
          <CornerFiligree className="absolute -bottom-[1px] -right-[1px] rotate-180" />
          <CornerFiligree className="absolute -bottom-[1px] -left-[1px] -rotate-90" />
        </>
      )}
      <div className={`relative z-10 ${contentClassName}`}>{children}</div>
    </div>
  );
};
