import React, { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-20 h-20',
};

/**
 * Bespoke Islamic Architectural Crest Emblem for "صدقة جارية - عائلة الشهاوي"
 * Combines a Rub el Hizb (8-pointed Islamic geometric star),
 * a serene mosque dome & crescent silhouette, and an Apple Liquid Glass jewel medallion.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const emeraldBgId = `sg-emerald-${uid}`;
  const goldGradId = `sg-gold-${uid}`;
  const glassSheenId = `sg-sheen-${uid}`;

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_4px_12px_rgba(4,29,21,0.34)]"
      >
        <defs>
          <linearGradient id={emeraldBgId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#125942" />
            <stop offset="52%" stopColor="#083024" />
            <stop offset="100%" stopColor="#041912" />
          </linearGradient>

          <linearGradient id={goldGradId} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FCE7A8" />
            <stop offset="45%" stopColor="#E6BA56" />
            <stop offset="80%" stopColor="#C1861B" />
            <stop offset="100%" stopColor="#8F5C0B" />
          </linearGradient>

          <linearGradient id={glassSheenId} x1="32" y1="3" x2="32" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
            <stop offset="60%" stopColor="#FEF3C7" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="18"
          fill={`url(#${emeraldBgId})`}
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.6"
        />

        <path
          d="M16 4.5 H48 C54.5 4.5 59.5 9.5 59.5 16 V21 C47 26.5 17 26.5 4.5 21 V16 C4.5 9.5 9.5 4.5 16 4.5 Z"
          fill={`url(#${glassSheenId})`}
        />

        <rect
          x="16.5"
          y="16.5"
          width="31"
          height="31"
          rx="3"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.35"
          strokeOpacity="0.72"
        />
        <rect
          x="16.5"
          y="16.5"
          width="31"
          height="31"
          rx="3"
          transform="rotate(45 32 32)"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.35"
          strokeOpacity="0.88"
        />

        <path
          d="M32 16.5 C32 16.5 28.8 20.4 25.5 23.6 C22.8 26.2 21.5 29.2 21.5 33.2 V42.5 H42.5 V33.2 C42.5 29.2 41.2 26.2 38.5 23.6 C35.2 20.4 32 16.5 32 16.5 Z"
          fill="#062219"
          fillOpacity="0.78"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        <path
          d="M28.2 42.5 V35.2 C28.2 32.8 29.9 30.8 32 29.6 C34.1 30.8 35.8 32.8 35.8 35.2 V42.5"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.25"
          strokeLinecap="round"
        />

        <path
          d="M34.2 13.8 C33.5 14.5 32.5 14.8 31.5 14.6 C30.1 14.3 29.2 12.9 29.5 11.5 C29.7 10.6 30.3 9.9 31.1 9.6 C29.6 9.6 28.3 10.8 28.3 12.4 C28.3 14.1 29.7 15.5 31.4 15.5 C32.7 15.5 33.8 14.8 34.2 13.8 Z"
          fill={`url(#${goldGradId})`}
        />

        <circle cx="32" cy="36" r="1.6" fill="#FCE7A8" />

        <path
          d="M19 42.5 H45"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
};
