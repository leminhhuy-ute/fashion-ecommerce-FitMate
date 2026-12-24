import { DISPLAY } from '../home/homeArt';

const INK = '#141722';

/** Marks of a tape lying flat: one per centimetre along the top edge, longer every five. One unit is one centimetre. */
export function tapeMarks(from: number, to: number, length = 1.5) {
  let path = '';
  for (let cm = from; cm <= to; cm += 1) path += `M${cm} 0v${cm % 5 === 0 ? length * 1.8 : length}`;
  return path;
}

/** Metal end of the tape, as wide as the tape. The corners below its curve hide the tape behind it. */
export function TapeEnd({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 18" className={className} aria-hidden="true">
      <path d="M0 9h40v9H0z" fill="#fff" />
      <path d="M0 0h40v13a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill="#C3CAD8" />
      <path d="M0 0h40v4H0z" fill="#98A2B6" />
      <circle cx="20" cy="10.5" r="2.4" fill={INK} />
    </svg>
  );
}

/**
 * Tape across the shoulders of the first shirt, from seam to seam. The part past `needed` is red: that is what Quân had
 * too much of. The left end is folded down, where the rest of the tape hangs. It stretches to the box it is given.
 */
export function ShoulderTape({ needed, measured, className = '' }: { needed: number; measured: number; className?: string }) {
  return (
    <svg viewBox={`-5 0 ${measured + 5.5} 10`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={`M5 0H${measured + 0.5}V10H-5z`} fill="#FFD95C" />
      <path d="M5 0V10H-5z" fill="#EDBE35" />
      <path d={`M${needed} 0H${measured + 0.5}V10H${needed}z`} fill="#D9321D" />
      <path d={tapeMarks(7, needed)} stroke={INK} strokeWidth="0.28" />
      <path d={tapeMarks(needed + 1, measured)} stroke="#fff" strokeWidth="0.28" />
      <g fill={INK} fontSize="4.6" textAnchor="middle" style={DISPLAY}>
        {[10, 20, 30, 40].filter((cm) => cm < needed - 2).map((cm) => (
          <text key={cm} x={cm} y="7.9">
            {cm}
          </text>
        ))}
      </g>
    </svg>
  );
}
