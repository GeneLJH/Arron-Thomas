import React from 'react';
import type { BreakAttr } from '../types/game';

interface IconProps {
  className?: string;
  color?: string;
}

export const BreakAttrIcon: React.FC<{ attr: BreakAttr | string; className?: string }> = ({
  attr,
  className = 'w-4 h-4',
}) => {
  switch (attr) {
    case 'slash':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M19 4L9 14L6 13L4 15L9 20L11 18L10 15L20 5L19 4Z" fill="#E65A4F" stroke="#F6D88C" strokeWidth="1.2" />
          <path d="M5 19L8 16" stroke="#F6D88C" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'pierce':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M20 4L14 5L15.8 6.8L4 18.6L5.4 20L17.2 8.2L19 10L20 4Z" fill="#70B4F0" stroke="#F6D88C" strokeWidth="1.1" />
          <circle cx="17.5" cy="6.5" r="1.4" fill="#FFF4D6" />
        </svg>
      );
    case 'magitech':
    case 'blunt':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" fill="#5BC8E8" fillOpacity="0.25" stroke="#7AD8F5" strokeWidth="1.5" />
          <path
            d="M12 3V6M12 18V21M3 12H6M18 12H21M5.6 5.6L7.8 7.8M16.2 16.2L18.4 18.4M18.4 5.6L16.2 7.8M7.8 16.2L5.6 18.4"
            stroke="#F3D98B"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="1.8" fill="#F3D98B" />
        </svg>
      );
    case 'mental':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M2.5 12C5 7.2 8.5 5 12 5C15.5 5 19 7.2 21.5 12C19 16.8 15.5 19 12 19C8.5 19 5 16.8 2.5 12Z"
            fill="#9B45A8"
            fillOpacity="0.35"
            stroke="#E2A4F0"
            strokeWidth="1.4"
          />
          <circle cx="12" cy="12" r="3" fill="#D4AF37" stroke="#FFF2CC" strokeWidth="1" />
          <circle cx="12" cy="12" r="1.2" fill="#2A0B2E" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 3L14.5 9.5L21 12L14.5 14.5L12 21L9.5 14.5L3 12L9.5 9.5L12 3Z" fill="#58C48B" stroke="#F3D98B" strokeWidth="1.2" />
        </svg>
      );
  }
};

export const ItemSvgIcon: React.FC<{ iconKey: string; className?: string }> = ({
  iconKey,
  className = 'w-5 h-5',
}) => {
  switch (iconKey) {
    case 'herb_pack':
    case 'item_herb_pack':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 20C12 14 7 12 5 6C11 6 14 9 14 14" fill="#2F8E65" stroke="#D4AF37" strokeWidth="1.3" />
          <path d="M12 20C12 13 17 11 19 5C14 6 11 10 12 15" fill="#46B884" stroke="#F3D98B" strokeWidth="1.2" />
        </svg>
      );
    case 'hot_pie':
    case 'item_hot_pie':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <ellipse cx="12" cy="15" rx="8.5" ry="5" fill="#B86B2B" stroke="#F3D98B" strokeWidth="1.3" />
          <path d="M8 14L16 14M10 12L14 16M14 12L10 16" stroke="#FBE3A2" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M9 7C9 5.5 10.5 5 10 3.5M14 7.5C14 6 15.5 5.5 15 4" stroke="#E5C07B" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'smoke_bomb':
    case 'item_smoke_bomb':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="13.5" r="6.5" fill="#4A2759" stroke="#D4AF37" strokeWidth="1.4" />
          <path d="M12 7V4.5M12 4.5L15 3" stroke="#F3D98B" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="16.5" cy="3" r="1.4" fill="#E86A33" />
        </svg>
      );
    case 'tonic':
    case 'item_crimson_tonic':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M9.5 4H14.5V7.5L18 14.5C18.8 16.3 17.5 19 15.2 19H8.8C6.5 19 5.2 16.3 6 14.5L9.5 7.5V4Z" fill="#9E1B32" stroke="#D4AF37" strokeWidth="1.3" />
          <path d="M8.5 4H15.5" stroke="#F3D98B" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="11" cy="14" r="1.2" fill="#FDE68A" />
        </svg>
      );
    case 'shock_grenade':
    case 'item_shock_grenade':
    case 'item_armor_piercer_proto':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,3 19,8 17,19 7,19 5,8" fill="#1D4E73" stroke="#7AD8F5" strokeWidth="1.4" />
          <path d="M13 6L9.5 12H13L11 17.5L15.5 11H12L13 6Z" fill="#F3D98B" />
        </svg>
      );
    case 'antidote':
    case 'item_absinthe_elixir':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="8" y="8" width="8" height="12" rx="3" fill="#2A7A58" stroke="#D4AF37" strokeWidth="1.3" />
          <path d="M10 4H14V8H10V4Z" fill="#D4AF37" />
          <path d="M12 11.5V16.5M9.5 14H14.5" stroke="#FFF6D6" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'key':
    case 'item_backdoor_key':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="8" cy="12" r="4" stroke="#D4AF37" strokeWidth="1.6" fill="#4A2E14" />
          <path d="M12 12H21M18 12V15.5M20.5 12V14.5" stroke="#F3D98B" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'weapon':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M19.5 3.5L9.5 13.5L7 12.5L5.5 14L10 18.5L11.5 17L10.5 14.5L20.5 4.5L19.5 3.5Z" fill="#D4AF37" stroke="#FFF3C4" strokeWidth="1.1" />
          <path d="M4.5 19.5L7.5 16.5" stroke="#C82333" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'accessory':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="13.5" r="6" stroke="#D4AF37" strokeWidth="1.8" fill="#2B0E14" />
          <polygon points="12,4 15,8 12,11 9,8" fill="#C82333" stroke="#F3D98B" strokeWidth="1.1" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,3 20,12 12,21 4,12" fill="#6E1826" stroke="#D4AF37" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="2.6" fill="#F3D98B" />
        </svg>
      );
  }
};

export const LandmarkCrestIcon: React.FC<{ landmarkId: string; color: string; className?: string }> = ({
  landmarkId,
  color,
  className = 'w-6 h-6',
}) => {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      <polygon points="16,2 30,16 16,30 2,16" fill="#18080B" stroke="#D4AF37" strokeWidth="1.6" />
      <polygon points="16,5.5 26.5,16 16,26.5 5.5,16" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.1" />
      {landmarkId === 'loc_safehouse' && (
        <path d="M10 17L16 11L22 17V22H10V17Z" fill="#F5ECE0" stroke="#D4AF37" strokeWidth="1.1" />
      )}
      {landmarkId === 'loc_clinic' && (
        <path d="M16 10.5V21.5M10.5 16H21.5" stroke="#9EE6C3" strokeWidth="2.4" strokeLinecap="round" />
      )}
      {landmarkId === 'loc_orphanage' && (
        <path d="M16 10C13.5 10 12 12 12 14.5V18L10.5 19.5H21.5L20 18V14.5C20 12 18.5 10 16 10Z" fill="#F5D08A" />
      )}
      {landmarkId === 'loc_tavern' && (
        <path d="M11.5 11H20.5L19 16.5C18.5 18 17.5 18.5 16 18.5C14.5 18.5 13.5 18 13 16.5L11.5 11ZM16 18.5V22M13.5 22H18.5" stroke="#F5C0D8" strokeWidth="1.5" />
      )}
      {landmarkId === 'loc_blacksmith' && (
        <path d="M9.5 14H22.5L20.5 18H11.5L9.5 14ZM13 18L11.5 21.5H20.5L19 18" fill="#F3B87A" />
      )}
      {landmarkId === 'loc_merchant' && (
        <path d="M16 10V22M10.5 13.5H21.5M10.5 13.5L9 17.5H12L10.5 13.5ZM21.5 13.5L20 17.5H23L21.5 13.5Z" stroke="#F8E3A3" strokeWidth="1.3" />
      )}
      {landmarkId === 'loc_nobles' && (
        <path d="M16 10L19 15L16 22L13 15L16 10Z" fill="#9BC3F5" stroke="#F5ECE0" strokeWidth="1" />
      )}
      {landmarkId === 'loc_cathedral' && (
        <circle cx="16" cy="16" r="4.5" stroke="#FFF0B8" strokeWidth="1.6" />
      )}
      {landmarkId === 'loc_palace' && (
        <path d="M10.5 20L11.5 12L16 15.5L20.5 12L21.5 20H10.5Z" fill="#F3D98B" stroke="#C82333" strokeWidth="1" />
      )}
    </svg>
  );
};

export const CharacterCrestSvg: React.FC<{ kind: string; color: string; className?: string }> = ({
  kind,
  color,
  className = 'w-12 h-12',
}) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#140709" stroke="#D4AF37" strokeWidth="1.6" />
    <polygon points="32,9 51,20.5 51,43.5 32,55 13,43.5 13,20.5" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="1" />
    {kind === 'blade' && (
      <path d="M44 16L25 35L21 33L18 36L28 46L31 43L29 39L48 20L44 16Z" fill="#F3D98B" stroke="#C82333" strokeWidth="1.4" />
    )}
    {kind === 'crown' && (
      <path d="M18 42L21 24L32 32L43 24L46 42H18Z" fill="#D4AF37" stroke="#FFF3CC" strokeWidth="1.4" />
    )}
    {kind === 'shield' && (
      <path d="M32 16L45 21V34C45 42 38.5 47 32 50C25.5 47 19 42 19 34V21L32 16Z" fill="#CBD5E1" fillOpacity="0.85" stroke="#D4AF37" strokeWidth="1.5" />
    )}
    {kind === 'flame' && (
      <path d="M32 14C37 22 44 26 42 36C41 43 36 48 32 48C26 48 21 42 22 34C23 28 27 25 27 25C27 25 28 29 30 29C31 24 30 19 32 14Z" fill="#EA580C" stroke="#FDE68A" strokeWidth="1.4" />
    )}
    {kind === 'bell' && (
      <path d="M32 18C26 18 23 22 23 28V36L19 40H45L41 36V28C41 22 38 18 32 18ZM29 43C30 45 34 45 35 43" stroke="#F3D98B" strokeWidth="1.8" fill="#8B3A7A" fillOpacity="0.5" />
    )}
    {kind === 'herb' && (
      <path d="M32 48V18M32 38C25 36 22 30 22 24C28 25 31 29 32 34M32 34C39 32 42 26 42 20C36 21 33 25 32 30" stroke="#7DE0AE" strokeWidth="2" strokeLinecap="round" />
    )}
    {kind === 'goblet' && (
      <path d="M22 18H42L39 30C38 34 35 36 32 36C29 36 26 34 25 30L22 18ZM32 36V46M25 46H39" stroke="#F3D98B" strokeWidth="1.8" fill="#9E1B32" fillOpacity="0.45" />
    )}
    {kind === 'scale' && (
      <path d="M32 17V47M20 24H44M20 24L16 34H24L20 24ZM44 24L40 34H48L44 24ZM25 47H39" stroke="#F3D98B" strokeWidth="1.7" />
    )}
    {kind === 'gear' && (
      <g stroke="#7DD3FC" strokeWidth="1.8">
        <circle cx="32" cy="32" r="9" fill="#1E3A5F" />
        <circle cx="32" cy="32" r="3.5" fill="#F3D98B" />
        <path d="M32 16V21M32 43V48M16 32H21M43 32H48M21 21L24.5 24.5M39.5 39.5L43 43M43 21L39.5 24.5M24.5 39.5L21 43" />
      </g>
    )}
    {kind === 'skull' && (
      <g stroke="#F5ECE0" strokeWidth="1.5">
        <path d="M22 30C22 22 26 18 32 18C38 18 42 22 42 30C42 35 39 38 37 40V44H27V40C25 38 22 35 22 30Z" fill="#7F1D1D" />
        <circle cx="28" cy="30" r="2.2" fill="#F3D98B" />
        <circle cx="36" cy="30" r="2.2" fill="#F3D98B" />
      </g>
    )}
    {(kind === 'quill' || kind === 'spear') && (
      <path d="M44 16C34 18 26 26 22 40L19 47L26 44C36 40 43 31 44 16Z" fill="#E2E8F0" fillOpacity="0.8" stroke="#D4AF37" strokeWidth="1.5" />
    )}
  </svg>
);

export const SilverCoinIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="#C9A23A" stroke="#FFF2C2" strokeWidth="1.4" />
    <circle cx="12" cy="12" r="6" stroke="#6E4E12" strokeWidth="1.1" />
    <text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#2A1A06" fontFamily="Cinzel, serif">
      S
    </text>
  </svg>
);
