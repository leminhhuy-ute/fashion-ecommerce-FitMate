import React, { useEffect, useState } from 'react';

const STORAGE_KEY = 'fitmate_xmas_snow_v1';

// Deterministic gentle snowflakes so SSR/re-renders never flicker
const FLAKES = Array.from({ length: 24 }, (_, i) => {
  const leftPct = (i * 4.2 + (i % 3) * 1.7) % 98;
  const size = 4 + (i % 4) * 1.8;
  const duration = 11 + (i % 6) * 2.4;
  const delay = -((i * 1.7) % 14);
  const drift = (i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 11);
  const opacity = 0.35 + (i % 4) * 0.12;
  const isStar = i % 5 === 0;
  return { id: i, leftPct, size, duration, delay, drift, opacity, isStar };
});

/** The snow is a Christmas decoration: 1 December to 5 January. */
export function isSnowSeason(date = new Date()): boolean {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 5);
}

export function getSnowEnabled(): boolean {
  if (!isSnowSeason()) return false;
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val !== null) return val === '1';
    // Default: on for desktop only (on phones the flakes sit over product photos and cost battery)
    return window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)').matches;
  } catch {
    return true;
  }
}

export function toggleSnowEnabled(): boolean {
  const next = !getSnowEnabled();
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {}
  window.dispatchEvent(new CustomEvent('fitmate-snow-change', { detail: next }));
  return next;
}

/** Follows the snow switch in the Navbar. */
export function useSnowEnabled(): boolean {
  const [enabled, setEnabled] = useState<boolean>(() => getSnowEnabled());

  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<boolean>;
      setEnabled(typeof custom.detail === 'boolean' ? custom.detail : getSnowEnabled());
    };
    window.addEventListener('fitmate-snow-change', handler);
    return () => window.removeEventListener('fitmate-snow-change', handler);
  }, []);

  return enabled;
}

/**
 * Ultra-light pointer-events-none Christmas snowfall overlay.
 * GPU-accelerated pure CSS keyframes, toggleable from the Navbar top bar.
 */
export function HolidaySnowfall() {
  if (!useSnowEnabled()) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[35] overflow-hidden select-none motion-reduce:hidden">
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="fm-snowflake"
          style={
            {
              left: `${f.leftPct}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              '--flake-drift': `${f.drift}px`,
              '--flake-opacity': f.opacity,
            } as React.CSSProperties
          }
        >
          {f.isStar ? (
            <svg viewBox="0 0 12 12" className="h-full w-full text-white drop-shadow-[0_0_2px_rgba(0,0,0,0.2)]">
              <path
                d="M6 0v12M0 6h12M1.8 1.8l8.4 8.4M10.2 1.8l-8.4 8.4"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <span className="block h-full w-full rounded-full bg-white shadow-[0_0_4px_rgba(255,255,255,0.85)]" />
          )}
        </span>
      ))}
    </div>
  );
}
