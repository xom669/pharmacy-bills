import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
  monochrome?: boolean;
}

/**
 * Pharmacy Bills official brand mark:
 * Big crisp white X inside a vibrant purple rounded badge with a small white 0 beneath.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 40,
  className = '',
  monochrome = false,
}) => {
  const gradId = React.useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label="Pharmacy Bills Logo"
      className={`shrink-0 ${className}`}
    >
      {!monochrome && (
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="55%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#5B21B6" />
          </linearGradient>
        </defs>
      )}
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        fill={monochrome ? '#111827' : `url(#${gradId})`}
        stroke={monochrome ? '#111827' : '#A78BFA'}
        strokeOpacity={monochrome ? 1 : 0.45}
        strokeWidth="1.5"
      />
      {/* Big bold white X */}
      <path
        d="M17 13L47 41M47 13L17 41"
        stroke="#FFFFFF"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Small white 0 beneath the X */}
      <ellipse
        cx="32"
        cy="51.5"
        rx="4.6"
        ry="5.4"
        stroke="#FFFFFF"
        strokeWidth="3.2"
      />
    </svg>
  );
};
