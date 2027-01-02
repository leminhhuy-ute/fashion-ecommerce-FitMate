import React, { useState } from 'react';
import { Panel, FilterTabs } from './adminUi';
import type { KolPost } from '../../types';

type Measure = 'views' | 'interactions';
interface Point { date: string; views: number; interactions: number }

const number = (value: number) => value.toLocaleString('vi-VN');
const short = (value: number) => value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`
  : value >= 1000 ? `${(value / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}k` : String(value);
export const dayText = (day: string) => day.split('-').reverse().join('/');
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Totals of the posts on every day that has a number. A post keeps its last number until the next one. */
function totals(posts: KolPost[]): Point[] {
  const days = [...new Set(posts.flatMap((post) => post.stats.map((entry) => entry.date)))].sort();
  return days.map((date) => posts.reduce((sum, post) => {
    const last = post.stats.filter((entry) => entry.date <= date).at(-1);
    return last ? { date, views: sum.views + last.views, interactions: sum.interactions + (last.likes || 0) + (last.comments || 0) + (last.shares || 0) } : sum;
  }, { date, views: 0, interactions: 0 }));
}

function axisTop(max: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, max)));
  return ([1, 2, 5, 10].find((step) => step * power >= max) || 10) * power;
}

const W = 1000;
const H = 180;

export function KolChart({ posts }: { posts: KolPost[] }) {
  const [measure, setMeasure] = useState<Measure>('views');
  const [active, setActive] = useState<number | null>(null);
  const points = totals(posts);
  if (points.length < 2) {
    return (
      <Panel title="Diễn biến theo thời gian">
        <p className="rounded-lg bg-[#F7F8FC] px-4 py-8 text-center text-[14.5px] text-[#5C6274]">Cần số liệu của ít nhất hai ngày để vẽ biểu đồ.</p>
      </Panel>
    );
  }
  const label = measure === 'views' ? 'lượt xem' : 'tương tác';
  const top = axisTop(Math.max(...points.map((point) => point[measure])));
  const first = time(points[0].date);
  const span = time(points[points.length - 1].date) - first;
  const x = (point: Point) => (time(point.date) - first) / span;
  const y = (point: Point) => 1 - point[measure] / top;
  const line = points.map((point, i) => `${i ? 'L' : 'M'}${x(point) * W},${y(point) * H}`).join('');
  const shown = active === null ? null : points[active];

  const follow = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = (event.clientX - box.left) / box.width;
    setActive(points.reduce((best, point, i) => (Math.abs(x(point) - at) < Math.abs(x(points[best]) - at) ? i : best), 0));
  };
  const step = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = (active ?? (event.key === 'ArrowLeft' ? points.length : -1)) + (event.key === 'ArrowLeft' ? -1 : 1);
    setActive(Math.max(0, Math.min(points.length - 1, next)));
  };

  return (
    <Panel title="Diễn biến theo thời gian" hint="Cộng dồn của mọi bài đã đăng. Mỗi chấm là một ngày có nhập số liệu."
      action={<FilterTabs label="Số liệu trên biểu đồ" value={measure} onChange={setMeasure} options={[{ key: 'views', label: 'Lượt xem' }, { key: 'interactions', label: 'Tương tác' }]} />}>
      <div className="relative pl-14 pr-2 pt-2">
        {[1, 0.5, 0].map((part) => (
          <div key={part} className="absolute left-0 right-2 flex items-center gap-2" style={{ top: `${8 + (1 - part) * H}px`, transform: 'translateY(-50%)' }} aria-hidden>
            <span className="price-num w-12 text-right text-[12.5px] text-[#5C6274]">{short(top * part)}</span><span className={`h-px flex-1 ${part ? 'bg-[#EEF0F4]' : 'bg-[#CDD2DD]'}`} />
          </div>
        ))}
        <div className="relative h-[180px] touch-pan-y rounded outline-none focus-visible:ring-2 focus-visible:ring-[#2F45C5]/40" tabIndex={0} role="group"
          aria-label={`Biểu đồ ${label}, từ ${dayText(points[0].date)} đến ${dayText(points[points.length - 1].date)}. Dùng phím mũi tên để xem từng ngày.`}
          onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setActive(null)} onKeyDown={step} onBlur={() => setActive(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            <path d={`${line}L${W},${H}L0,${H}Z`} fill="#2F45C5" fillOpacity={0.1} />
            <path d={line} fill="none" stroke="#2F45C5" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {shown && <span className="absolute inset-y-0 w-px bg-[#9AA1B2]" style={{ left: `${x(shown) * 100}%` }} aria-hidden />}
          {points.map((point, i) => (
            <span key={point.date} aria-hidden className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${active === i ? 'bg-[#141722]' : 'bg-[#2F45C5]'}`}
              style={{ left: `${x(point) * 100}%`, top: `${y(point) * 100}%` }} />
          ))}
          {shown && (
            <div role="status" className="pointer-events-none absolute top-0 z-10 rounded-lg border border-[#E1E4EC] bg-white px-3 py-2 text-[13.5px] shadow-md"
              style={x(shown) < 0.5 ? { left: `calc(${x(shown) * 100}% + 12px)` } : { right: `calc(${(1 - x(shown)) * 100}% + 12px)` }}>
              <p className="price-num whitespace-nowrap font-bold">{number(shown[measure])} {label}</p><p className="price-num whitespace-nowrap text-[#5C6274]">{dayText(shown.date)}</p>
            </div>
          )}
        </div>
      </div>
      <div className="price-num mt-2 flex justify-between pl-14 pr-2 text-[12.5px] text-[#5C6274]" aria-hidden>
        <span>{dayText(points[0].date)}</span><span>{dayText(points[points.length - 1].date)}</span>
      </div>
      <details className="mt-3 text-[14.5px]">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-[#2F45C5]">Xem dạng bảng</summary>
        <table className="mt-1 w-full max-w-[460px] text-left">
          <thead><tr className="border-b border-[#D9DDE6]"><th className="py-2">Ngày</th><th className="text-right">Lượt xem</th><th className="text-right">Tương tác</th></tr></thead>
          <tbody>{[...points].reverse().map((point) => <tr key={point.date} className="price-num border-b border-[#EEF0F4]"><td className="py-1.5">{dayText(point.date)}</td><td className="text-right">{number(point.views)}</td><td className="text-right">{number(point.interactions)}</td></tr>)}</tbody>
        </table>
      </details>
    </Panel>
  );
}
