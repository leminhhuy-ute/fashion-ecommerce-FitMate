import { useEffect, useRef } from 'react';
import { useSnowEnabled } from './HolidaySnowfall';
import {
  ABOVE, ICE_ROOM, REGROWTH, cornerDrop, drawCrumbs, drawIcicle, drawStrip, freshColumns, fullness, hangIcicles, iceBackAt, icicleSize, paintStrip,
  type Column, type Crumb, type Icicle, type Strip,
} from '../lib/snowArt';

/**
 * Where snow lies. Buttons and `data-snow` get a thin layer on their top edge. `data-snow="line"` puts that layer on the
 * lower edge of a bar, and `data-snow="bar"` piles the snow up there and hangs icicles from it.
 */
const LEDGES = '[data-snow], .btn-primary, .btn-secondary, .btn-neutral';

/** What lies over the page. The mouse only brushes snow in the layer it is on, not what is hidden behind it. */
const layerOf = (el: Element) => el.closest('header, .fixed, .sticky, [role="dialog"]');

const THIN = 6; // px
const PILED = 12;
/** A button's snow lies a little below its top edge and hangs over its face. Above a button on a white page it would not show. */
const SINK = 1; // px

interface Ledge {
  el: HTMLElement;
  kind: 'thin' | 'line' | 'bar';
  seed: number;
  layer: Element | null;
  canvas: HTMLCanvasElement;
  /** On the screen, or about to be scrolled to */
  near: boolean;
  /** Null until it is needed for the first time */
  snow: Snow | null;
  /** The moment when everything that was brushed off is back */
  busyUntil: number;
  /** The canvas shows the snow in its final state */
  settled: boolean;
}

interface Snow {
  /** What it was made for: another size needs another strip */
  size: string;
  scale: number;
  rise: number;
  strip: Strip;
  drop: Float32Array | null;
  columns: Column[];
  icicles: Icicle[];
}

/** Lays snow on the page and keeps it there while the page changes. Returns a function that clears it all away. */
function coverWithSnow(air: HTMLCanvasElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ledges = new Map<Element, Ledge>();
  let crumbs: Crumb[] = [];
  let stroke: { x: number; y: number; at: number; pointer: number } | null = null;
  let count = 0;
  let frame = 0;
  let scanning = 0;
  let last = 0;

  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  /** Makes the snow of an element, or makes it again when the element has another size. */
  const build = (ledge: Ledge) => {
    wake();
    const { el, kind, canvas, snow } = ledge;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const size = `${width}x${height}@${scale}`;
    if (!width || !height || snow?.size === size) return;

    const style = getComputedStyle(el);
    const rounded = (radius: string) => Math.min(parseFloat(radius) || 0, width / 2, height / 2);
    const drop = kind === 'thin' ? cornerDrop(width, rounded(style.borderTopLeftRadius), rounded(style.borderTopRightRadius)) : null;
    // Piled up less high on narrow screens
    const amount = Math.min(1, Math.max(0.6, width / 2100));
    const rise = kind === 'bar' ? PILED * amount : THIN;
    const hang = kind === 'bar' ? amount : kind === 'line' ? 0.7 : 1.4;
    const strip = paintStrip({ width, rise, hang, mound: kind === 'thin' ? 24 : 76, seed: ledge.seed, drop }, scale);
    const kept = snow?.strip.width === width ? snow : null;
    ledge.snow = {
      size, scale, rise, strip, drop,
      columns: kept?.columns ?? freshColumns(width),
      icicles: kept?.icicles ?? (kind === 'bar' ? hangIcicles(width, still ? -Infinity : performance.now()) : []),
    };
    ledge.settled = false;

    const room = kind === 'bar' ? ABOVE + ICE_ROOM : strip.height;
    canvas.width = strip.picture.width;
    canvas.height = Math.round(room * scale);
    canvas.style.left = `${-el.clientLeft}px`;
    canvas.style.top = `${(kind === 'thin' ? SINK : height) - ABOVE - el.clientTop}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${room}px`;
  };

  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const ledge = ledges.get(target);
      if (ledge?.near) build(ledge);
    }
  });

  const views = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const ledge = ledges.get(target);
      if (!ledge) continue;
      ledge.near = isIntersecting;
      if (isIntersecting) build(ledge);
    }
  }, { rootMargin: '200px' });

  const clear = (ledge: Ledge) => {
    sizes.unobserve(ledge.el);
    views.unobserve(ledge.el);
    ledge.canvas.remove();
    ledges.delete(ledge.el);
  };

  /** Finds new places for snow. React drops the canvas when it rewrites a button's label, so it is put back here too. */
  const scan = () => {
    scanning = 0;
    for (const ledge of [...ledges.values()]) {
      if (!ledge.el.isConnected) clear(ledge);
      else if (ledge.canvas.parentNode !== ledge.el) ledge.el.prepend(ledge.canvas);
    }
    document.querySelectorAll<HTMLElement>(LEDGES).forEach((el) => {
      if (ledges.has(el)) return;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = canvas.height = 0;
      canvas.style.cssText = 'position:absolute;margin:0;border:0;max-width:none;pointer-events:none';
      const kind = el.dataset.snow === 'bar' || el.dataset.snow === 'line' ? el.dataset.snow : 'thin';
      ledges.set(el, { el, kind, seed: 831 + 117 * count++, layer: layerOf(el), canvas, near: false, snow: null, busyUntil: 0, settled: false });
      el.prepend(canvas);
      sizes.observe(el);
      views.observe(el);
    });
  };
  const changes = new MutationObserver(() => {
    if (!scanning) scanning = requestAnimationFrame(scan);
  });

  const draw = ({ canvas, snow }: Ledge, now: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx || !snow) return;
    const { strip, columns, drop, icicles, scale } = snow;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, ABOVE * scale);
    for (const icicle of icicles) {
      const { length, width } = icicleSize(icicle, now);
      if (length < 0.1) continue;
      const glint = still ? 0 : Math.max(0, Math.cos(now * 0.002 - icicle.x * 0.019)) ** 65;
      drawIcicle(ctx, icicle.x, 0, width, length, icicle.tilt, 0, glint, scale);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawStrip(ctx, strip, columns, drop, scale, now);
  };

  /** Crumbs fall over the whole screen. The canvas has no size while the air is clear. */
  const drawAir = (seconds: number) => {
    const ctx = air.getContext('2d');
    if (!ctx) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(air.clientWidth * scale);
    const height = Math.round(air.clientHeight * scale);
    if (air.width !== width || air.height !== height) {
      air.width = width;
      air.height = height;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    crumbs = drawCrumbs(ctx, crumbs, seconds, air.clientHeight + 8, scale);
    if (!crumbs.length) air.width = air.height = 0;
  };

  function tick(now: number) {
    frame = 0;
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    let moving = false;
    for (const ledge of ledges.values()) {
      if (!ledge.near || !ledge.snow) continue;
      const alive = ledge.busyUntil > now || (ledge.snow.icicles.length > 0 && !still);
      if (alive || !ledge.settled) draw(ledge, now);
      ledge.settled = !alive;
      if (alive) moving = true;
    }
    if (crumbs.length) {
      drawAir(seconds);
      moving = true;
    }
    if (moving) wake();
  }

  /** Brushes snow off along the way the mouse or finger moved. */
  const brush = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    const now = performance.now();
    const { clientX: x, clientY: y, pointerId: pointer } = event;
    const from = event.type === 'pointermove' && stroke?.pointer === pointer && now - stroke.at < 110 ? stroke : { x, y };
    stroke = { x, y, at: now, pointer };
    const dx = x - from.x;
    const dy = y - from.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 9));
    const touch = event.pointerType === 'touch';
    const radius = touch ? 38 : 29;
    const reach = touch ? 31 : 19;
    const layer = event.target instanceof Element ? layerOf(event.target) : null;

    for (const ledge of ledges.values()) {
      const { el, snow } = ledge;
      if (!ledge.near || !snow || ledge.layer !== layer) continue;
      const { columns, drop, icicles } = snow;
      const box = el.getBoundingClientRect();
      const edge = ledge.kind === 'thin' ? box.top + SINK : box.bottom;
      if (Math.min(y, from.y) > edge + 60 || Math.max(y, from.y) < edge - 35) continue;
      if (Math.min(x, from.x) > box.right + radius || Math.max(x, from.x) < box.left - radius) continue;
      // Not on a banner slide that is faded out, nor on the utility bar while it is out of view
      if (el.inert || el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;

      for (let step = 1; step <= steps; step++) {
        const at = from.x + (dx * step) / steps - box.left;
        const py = from.y + (dy * step) / steps;
        if (at < -radius || at > columns.length + radius) continue;
        const under = drop ? drop[Math.max(0, Math.min(drop.length - 1, Math.round(at)))] : 0;
        const near = Math.abs(py - edge - under + 2) <= reach;

        for (const icicle of icicles) {
          const { length, width } = icicleSize(icicle, now);
          const away = icicle.x - at;
          if (length < 1 || Math.abs(away) > (near ? radius * 0.86 : width + (touch ? 12 : 4)) || (!near && (py < edge || py > edge + length + 4))) continue;
          icicle.backAt = iceBackAt(now);
          ledge.busyUntil = now + REGROWTH;
          if (still) continue;
          for (let part = 0; part < 2; part++) {
            crumbs.push({
              x: box.left + icicle.x, y: edge + part * length * 0.47,
              vx: away * 1.8 + Math.max(-64, Math.min(64, dx * 2)) + Math.random() * 44 - 22, vy: Math.random() * 46 - 21,
              size: width * (part ? 0.53 : 0.93), length: length * 0.6,
              angle: 0, spin: Math.random() * 13 - 6.5, life: 0.71 + Math.random() * 0.4,
            });
          }
        }
        if (!near) continue;

        ledge.busyUntil = now + REGROWTH;
        for (let i = Math.max(0, Math.ceil(at - radius)); i < Math.min(columns.length, at + radius); i++) {
          const column = columns[i];
          const current = fullness(column, now);
          const remaining = Math.min(current, 1 - Math.min(1, (radius - Math.abs(i - at)) / 9));
          if (current <= remaining) continue;
          if (!still && crumbs.length < 600 && Math.random() < 0.78 * (current - remaining)) {
            crumbs.push({
              x: box.left + i, y: edge + (drop ? drop[i] : 0) - Math.random() * 5,
              vx: Math.max(-100, Math.min(100, dx * 3)) + (i - at) * 2 + Math.random() * 75 - 37, vy: Math.random() * 115 - 92,
              size: (0.6 + Math.random() ** 2 * 3.6) * Math.sqrt(current * Math.min(1, snow.rise / PILED)),
              angle: Math.random() * 6, spin: 6, life: 0.5 + Math.random() * 0.73,
            });
          }
          column.left = remaining;
          column.growsAt = now + column.wait;
        }
      }
      wake();
    }
  };
  const lift = () => { stroke = null; };
  const refit = () => ledges.forEach((ledge) => { if (ledge.near) build(ledge); });

  scan();
  changes.observe(document.body, { childList: true, subtree: true });
  const options = { capture: true, passive: true };
  window.addEventListener('pointerdown', brush, options);
  window.addEventListener('pointermove', brush, options);
  window.addEventListener('pointerup', lift, options);
  window.addEventListener('pointercancel', lift, options);
  window.addEventListener('resize', refit);
  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(scanning);
    changes.disconnect();
    sizes.disconnect();
    views.disconnect();
    ledges.forEach(clear);
    window.removeEventListener('pointerdown', brush, options);
    window.removeEventListener('pointermove', brush, options);
    window.removeEventListener('pointerup', lift, options);
    window.removeEventListener('pointercancel', lift, options);
    window.removeEventListener('resize', refit);
  };
}

/** Christmas snow lying on the page. The mouse or a finger brushes it off, and it slowly grows back. */
export function SettledSnow() {
  const enabled = useSnowEnabled();
  const airRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (enabled && airRef.current) return coverWithSnow(airRef.current);
  }, [enabled]);

  if (!enabled) return null;
  // Only for the crumbs in the air. The lying snow is drawn inside the elements that carry it.
  return <canvas ref={airRef} width={0} height={0} aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 h-full w-full" />;
}
