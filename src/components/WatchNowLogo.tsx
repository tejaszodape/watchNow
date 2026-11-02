import React from 'react';

export const WatchNowLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = '',
}) => {
  return (
    <div className={`logo-brand-cluster ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="brand-emblem-svg"
      >
        {/* Outer subtle celluloid frame */}
        <rect
          x="2"
          y="2"
          width="28"
          height="28"
          rx="6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeOpacity="0.4"
        />
        {/* Film sprockets */}
        <circle cx="6" cy="6" r="1.2" fill="#d06648" />
        <circle cx="6" cy="16" r="1.2" fill="#d06648" />
        <circle cx="6" cy="26" r="1.2" fill="#d06648" />
        <circle cx="26" cy="6" r="1.2" fill="#d06648" />
        <circle cx="26" cy="16" r="1.2" fill="#d06648" />
        <circle cx="26" cy="26" r="1.2" fill="#d06648" />

        {/* Central projector aperture & play icon */}
        <path
          d="M13 10.5L21.5 16L13 21.5V10.5Z"
          fill="#f3f0e8"
        />
      </svg>
      <span className="brand-wordmark">WatchNow</span>
    </div>
  );
};
