import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useSnowEnabled } from './HolidaySnowfall';

/** Where snow can lie: cards, panels, photos and main buttons. Add `data-snow` to give another element a snow cap. */
const LEDGES = [
  '[data-snow]',
  'main .rounded-xl.border', 'main .rounded-2xl.border', 'main .rounded-3xl.border',
  'main .btn-primary',
  'footer',
].join(',');

const STEP = 5; // px between two samples of the snow's height
const MARGIN = 260; // px drawn above and below the screen, so scrolling never shows a bare edge
const SETTLE_SECONDS = 7;
const REFILL_SECONDS = 26;
const REFILL_DELAY = 5;
const MELT_RADIUS = 85;

interface Ledge {
  el: HTMLElement;
  clips: HTMLElement[];
  seed: number;
  depth: number;
  radius: number;
  /** 0 (bare) to 1 (full) for each sample */
  snow: Float32Array;
  /** Seconds until a melted sample starts to fill again */
  wait: Float32Array;
  settled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Drop { x: number; y: number; vy: number; size: number; life: number }

const wave = (x: number, seed: number) =>
  0.5 + 0.24 * Math.sin(x * 0.021 + seed) + 0.16 * Math.sin(x * 0.053 + seed * 2.3) + 0.1 * Math.sin(x * 0.117 + seed * 4.1);

function clippingParents(el: HTMLElement) {
  const found: HTMLElement[] = [];
  for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowX !== 'visible') found.push(parent);
  }
  return found;
}

/**
 * Christmas snow lying on the edges of the page. It melts under the mouse and slowly settles again.
 * One canvas moves with the document, so the snow stays on its card while scrolling; clicks go through it.
 */
export function SettledSnow() {
  const enabled = useSnowEnabled();
  const { pathname } = useLocation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const page = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!enabled || !canvas || !page || !ctx) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ledges = new Map<HTMLElement, Ledge>();
    let drops: Drop[] = [];
    let pointer: { x: number; y: number } | null = null; // on the screen
    let frame = 0;
    let timer = 0;
    let last = 0;
    let lastScan = -1e9;
    let drawnLayout = '';
    let canvasTop = 0;

    const scan = () => {
      for (const el of ledges.keys()) if (!el.isConnected) ledges.delete(el);
      page.querySelectorAll<HTMLElement>(LEDGES).forEach((el) => {
        if (ledges.has(el)) return;
        const button = el.matches('.btn-primary');
        const width = el.offsetWidth;
        if (width < 90 || el.offsetHeight < (button ? 36 : 90)) return;
        if (el.closest('.fixed, .sticky, [role="dialog"]')) return;
        // Panels and buttons inside a snowy panel stay clear, so forms and prices remain easy to read
        if (!el.hasAttribute('data-snow') && el.parentElement?.closest(LEDGES)) return;
        const samples = Math.ceil(width / STEP) + 1;
        ledges.set(el, {
          el,
          clips: clippingParents(el),
          seed: (ledges.size * 1.7) % 6.28,
          depth: button ? 7 : width > 700 ? 15 : 12,
          radius: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, el.offsetHeight / 2, width / 2),
          snow: new Float32Array(samples).fill(still ? 1 : 0),
          wait: new Float32Array(samples),
          settled: still,
          x: 0, y: 0, width: 0, height: 0,
        });
      });
    };

    const fitCanvas = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = page.clientWidth;
      const height = Math.min(window.innerHeight + 2 * MARGIN, page.offsetHeight);
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        drawnLayout = '';
      }
      const wanted = Math.max(0, Math.min(window.scrollY - MARGIN, page.offsetHeight - height));
      if (Math.abs(wanted - canvasTop) > MARGIN * 0.6 || canvasTop + height > page.offsetHeight || drawnLayout === '') {
        canvasTop = wanted;
        canvas.style.top = wanted + 'px';
      }
      return { scale, width, height };
    };

    const measure = (height: number) => {
      const pageBox = page.getBoundingClientRect();
      const placed: Ledge[] = [];
      for (const ledge of ledges.values()) {
        const box = ledge.el.getBoundingClientRect();
        const y = box.top - pageBox.top;
        if (!box.width || ledge.el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false || y < canvasTop - 20 || y > canvasTop + height + 20) continue;
        const samples = Math.ceil(box.width / STEP) + 1;
        if (samples !== ledge.snow.length) {
          ledge.snow = new Float32Array(samples).fill(ledge.settled ? 1 : 0);
          ledge.wait = new Float32Array(samples);
        }
        ledge.x = box.left - pageBox.left;
        ledge.y = y;
        ledge.width = box.width;
        ledge.height = box.height;
        placed.push(ledge);
      }
      // A panel right under the edge of another one stays bare: two caps of snow there would cover text
      placed.sort((a, b) => a.y - b.y || b.width - a.width);
      return placed.filter((ledge, index) => {
        for (let i = index - 1; i >= 0 && ledge.y - placed[i].y < 34; i--) {
          const above = placed[i];
          if (ledge.x < above.x + above.width && above.x < ledge.x + ledge.width) return false;
        }
        return true;
      });
    };

    /** Part of the ledge not cut off by carousels and other clipping parents; null when its top edge is hidden. */
    const visiblePart = (ledge: Ledge) => {
      const pageBox = page.getBoundingClientRect();
      let from = ledge.x;
      let to = ledge.x + ledge.width;
      for (const parent of ledge.clips) {
        const box = parent.getBoundingClientRect();
        const top = box.top - pageBox.top;
        if (ledge.y < top - 1 || ledge.y > top + box.height) return null;
        from = Math.max(from, box.left - pageBox.left);
        to = Math.min(to, box.right - pageBox.left);
      }
      return to - from > 30 ? { from, to } : null;
    };

    const advance = (ledge: Ledge, seconds: number, mouse: { x: number; y: number } | null) => {
      let moving = false;
      const { snow, wait } = ledge;
      let reach = 0;
      if (mouse && mouse.x > ledge.x - MELT_RADIUS && mouse.x < ledge.x + ledge.width + MELT_RADIUS) {
        const down = mouse.y - ledge.y;
        // Right at the snow it goes fast; anywhere else on the card the warmth still reaches it
        if (Math.abs(down) < 55) reach = 1;
        else if (down > 0 && down < ledge.height && mouse.x > ledge.x && mouse.x < ledge.x + ledge.width) reach = 0.45;
      }
      const fill = seconds / (ledge.settled ? REFILL_SECONDS : SETTLE_SECONDS);
      let full = true;
      for (let i = 0; i < snow.length; i++) {
        const x = ledge.x + i * STEP;
        const near = reach ? reach * Math.exp(-(((x - mouse!.x) / (MELT_RADIUS * 0.55)) ** 2)) : 0;
        if (near > 0.04) {
          wait[i] = REFILL_DELAY;
          if (snow[i] > 0) {
            const before = snow[i];
            snow[i] = Math.max(0, before - near * seconds * 3.2);
            moving = true;
            if (!still && drops.length < 90 && Math.random() < (before - snow[i]) * 0.9) {
              drops.push({ x: x + Math.random() * STEP, y: ledge.y + 2, vy: 14 + Math.random() * 26, size: 1.3 + Math.random() * 1.7, life: 1 });
            }
          }
        } else if (snow[i] < 1) {
          moving = true;
          if (wait[i] > 0) wait[i] -= seconds;
          else snow[i] = Math.min(1, snow[i] + fill * (0.6 + 0.8 * wave(i * 23, ledge.seed)));
        }
        if (snow[i] < 1) full = false;
      }
      if (full) ledge.settled = true;
      return moving;
    };

    const draw = (ledge: Ledge, part: { from: number; to: number }) => {
      const { snow, radius, depth, seed, width } = ledge;
      const top: [number, number][] = [];
      const bottom: [number, number][] = [];
      for (let i = 0; i < snow.length; i++) {
        const along = Math.min(i * STEP, width);
        const edge = Math.min(along, width - along);
        const curve = edge < radius ? radius - Math.sqrt(Math.max(0, radius * radius - (radius - edge) ** 2)) : 0;
        const taper = Math.sqrt(Math.min(1, edge / Math.max(18, radius * 1.1)));
        const left = snow[Math.max(0, i - 1)];
        const right = snow[Math.min(snow.length - 1, i + 1)];
        const amount = (left + 2 * snow[i] + right) / 4;
        const rise = depth * taper * amount * (0.5 + 0.7 * wave(along, seed));
        const hang = amount * taper * (1.5 + depth * 0.32 * wave(along * 2.2, seed + 9));
        const y = ledge.y - canvasTop + curve;
        top.push([ledge.x + along, y - rise]);
        bottom.push([ledge.x + along, y + (amount > 0.03 ? hang : 0)]);
      }
      const line = (points: [number, number][]) => {
        for (let i = 1; i < points.length; i++) {
          const [px, py] = points[i - 1];
          ctx.quadraticCurveTo(px, py, (px + points[i][0]) / 2, (py + points[i][1]) / 2);
        }
        ctx.lineTo(...points[points.length - 1]);
      };
      const y = ledge.y - canvasTop;
      ctx.save();
      ctx.beginPath();
      ctx.rect(part.from, y - depth * 2, part.to - part.from, depth * 2 + radius + 16);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(...top[0]);
      line(top);
      bottom.reverse();
      ctx.lineTo(...bottom[0]);
      line(bottom);
      ctx.closePath();
      const fill = ctx.createLinearGradient(0, y - depth, 0, y + depth * 0.5);
      fill.addColorStop(0, '#FFFFFF');
      fill.addColorStop(0.55, '#F3F8FF');
      fill.addColorStop(1, '#D3E2F8');
      ctx.fillStyle = fill;
      ctx.shadowColor = 'rgba(62, 92, 150, 0.38)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1.5;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      // A thin cool outline keeps the snow visible on white pages
      ctx.beginPath();
      ctx.moveTo(...top[0]);
      line(top);
      ctx.strokeStyle = 'rgba(120, 152, 205, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    };

    const tick = (now: number) => {
      frame = 0;
      const seconds = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (now - lastScan > 700) {
        scan();
        lastScan = now;
      }
      const { scale, width, height } = fitCanvas();
      const visible = measure(height);
      const pageBox = page.getBoundingClientRect();
      const mouse = pointer && { x: pointer.x - pageBox.left, y: pointer.y - pageBox.top };
      let moving = drops.length > 0;
      for (const ledge of visible) if (advance(ledge, seconds, mouse)) moving = true;

      const parts = visible.map(visiblePart);
      const layout = canvasTop + '|' + visible.map((ledge, i) =>
        parts[i] ? [ledge.x, ledge.y, ledge.width, parts[i]!.from, parts[i]!.to].map(Math.round).join() : '').join(';');
      if (moving || layout !== drawnLayout) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.clearRect(0, 0, width, height);
        visible.forEach((ledge, i) => { if (parts[i]) draw(ledge, parts[i]!); });
        drops = drops.filter((drop) => drop.life > 0);
        for (const drop of drops) {
          drop.vy += 130 * seconds;
          drop.y += drop.vy * seconds;
          drop.life -= seconds * 1.5;
          ctx.globalAlpha = Math.max(0, drop.life) * 0.85;
          ctx.fillStyle = '#7FAEE8';
          ctx.beginPath();
          ctx.ellipse(drop.x, drop.y - canvasTop, drop.size, drop.size * 1.45, 0, 0, 7);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawnLayout = layout;
      }
      // Nothing changes: look again now and then instead of on every frame
      if (moving) frame = requestAnimationFrame(tick);
      else timer = window.setTimeout(wake, 350);
    };

    const wake = () => {
      window.clearTimeout(timer);
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const onPointer = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
      wake();
    };
    const onLeave = () => { pointer = null; };
    const onUp = (event: PointerEvent) => { if (event.pointerType !== 'mouse') pointer = null; };

    wake();
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [enabled, pathname]);

  if (!enabled) return null;
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[25]" />;
}
