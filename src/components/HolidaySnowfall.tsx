import { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'fitmate_xmas_snow_v1';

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

interface Flake {
  x: number;
  y: number;
  /** 0 is far away: small and slow. 1 is close by: big and fast. Most flakes are far away. */
  near: number;
  phase: number;
}

/** Falling flakes over the whole screen, switched on and off in the Navbar. The snow lying on the page is SettledSnow. */
export function HolidaySnowfall() {
  const enabled = useSnowEnabled();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!enabled || !canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const flakes: Flake[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    const fit = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const wanted = Math.min(460, Math.ceil((width * height) / 6100) + 24);
      while (flakes.length < wanted) {
        flakes.push({ x: Math.random() * width, y: Math.random() * height, near: Math.random() ** 3, phase: Math.random() * 7 });
      }
      flakes.length = wanted;
    };

    /** Flakes are bright over the header and the banner, down to the category bar. Below that they stay out of the way of the products. */
    const brightDownTo = () => {
      const bottoms = [...document.querySelectorAll('header, [data-snow="bar"]')].map((el) => el.getBoundingClientRect().bottom);
      return Math.max(0, ...bottoms);
    };

    const tick = (now: number) => {
      const seconds = Math.min(0.05, (now - last) / 1000);
      last = now;
      const bright = brightDownTo();
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#fff';
      for (const flake of flakes) {
        flake.y += seconds * (19 + 65 * flake.near);
        flake.x += seconds * (9 + Math.sin(now * 0.0008 + flake.phase) * 15 + flake.near * 11);
        if (flake.y > height + 5) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
        if (flake.x > width + 5) flake.x = -4;
        else if (flake.x < -5) flake.x = width + 4;

        const radius = 0.45 + flake.near * 2.6;
        let alpha = (flake.y > bright ? 0.33 : 1) * (0.25 + 0.5 * Math.sin(flake.phase) ** 2);
        if (flake.near > 0.71) {
          // The closest flakes are out of focus
          ctx.globalAlpha = alpha * 0.23;
          ctx.beginPath();
          ctx.arc(flake.x, flake.y, radius * 1.8, 0, 7);
          ctx.fill();
          alpha *= 0.46;
        }
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, radius, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };

    fit();
    frame = requestAnimationFrame(tick);
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
    };
  }, [enabled]);

  if (!enabled) return null;
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 h-full w-full motion-reduce:hidden" />;
}
