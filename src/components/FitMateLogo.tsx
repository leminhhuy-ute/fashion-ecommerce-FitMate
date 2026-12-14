import React from 'react';

interface FitMateLogoProps {
  variant?: 'full' | 'icon';
  tone?: 'color' | 'white' | 'dark';
  showTagline?: boolean;
  className?: string;
}

/**
 * Official FitMate 5.0 Brand Logo (Fresh Blue Concept — Phần 20)
 * Strictly displays "FitMate" with NO "AI" on the logo.
 * Flowing fabric-ribbon 'F' mark + #FFAA94 peach 4-point star + Plus Jakarta Sans wordmark.
 */
export function FitMateLogo({
  variant = 'full',
  tone = 'color',
  showTagline = false,
  className = '',
}: FitMateLogoProps) {
  const gradId = React.useId();
  const textFill = tone === 'white' ? '#FFFFFF' : '#222637';
  const ribbonFill = tone === 'white' ? '#FFFFFF' : tone === 'dark' ? '#222637' : `url(#${gradId})`;
  const starFill = tone === 'white' ? '#FFAA94' : tone === 'dark' ? '#222637' : '#FFAA94';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={variant === 'icon' ? 32 : 36}
        height={variant === 'icon' ? 32 : 36}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {tone === 'color' && (
          <defs>
            <linearGradient id={gradId} x1="6" y1="44" x2="38" y2="8" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3243B2" />
              <stop offset="55%" stopColor="#4658CF" />
              <stop offset="100%" stopColor="#6D84F8" />
            </linearGradient>
          </defs>
        )}
        {/* Upper flowing fabric ribbon */}
        <path
          d="M8 21.5C11.5 11.5 20.5 9 35.5 10C34.5 16.2 30 19.5 21 19.5H12.5C10 19.5 8.8 20.4 8 21.5Z"
          fill={ribbonFill}
        />
        {/* Lower flowing fabric ribbon + stem */}
        <path
          d="M6.5 34.5C9 25.5 17 23 30.5 23C29.5 29 25 31.5 17.5 31.5C15.2 36.8 13.2 41 8.5 43.5C6 40.5 5.8 37.2 6.5 34.5Z"
          fill={ribbonFill}
        />
        {/* Peach 4-point star accent (#FFAA94) */}
        <path
          d="M39.5 3.5L41.3 8.2L46 10L41.3 11.8L39.5 16.5L37.7 11.8L33 10L37.7 8.2L39.5 3.5Z"
          fill={starFill}
        />
      </svg>

      {variant === 'full' && (
        <span className="flex flex-col leading-none">
          <span
            className="font-heading text-[22px] font-extrabold tracking-[-0.02em]"
            style={{ color: textFill }}
          >
            FitMate
          </span>
          {showTagline && (
            <span
              className="mt-0.5 text-[10.5px] italic font-medium tracking-normal"
              style={{ color: tone === 'white' ? 'rgba(255,255,255,0.82)' : '#525870' }}
            >
              Find your fit. Feel your style.
            </span>
          )}
        </span>
      )}
    </span>
  );
}
