import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, FilterTabs, inputClass, matchesSearch, searchWords } from './adminUi';

export interface ListState { query: string; filter: string; sort: string; page: number }
/** What each list showed last. Held by the screen, so a list is where it was after opening a campaign and coming back. */
export type ListMemory = React.RefObject<Record<string, ListState>>;
export interface Choice<T> { key: string; label: string; test?: (item: T) => boolean }
export interface SortChoice<T> { key: string; label: string; compare?: (a: T, b: T) => number }

/** Search, filters, order and pages over one list. The first filter and the first order are the defaults. */
export function useList<T>(memory: ListMemory, name: string, items: T[], { size, text, filters = [], sorts = [] }: {
  size: number; text: (item: T) => string; filters?: Choice<T>[]; sorts?: SortChoice<T>[];
}) {
  const top = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<ListState>(() => memory.current[name] || { query: '', filter: filters[0]?.key || '', sort: sorts[0]?.key || '', page: 1 });
  const change = (part: Partial<ListState>) => {
    // Any other change starts again at the first page
    const next = { ...state, page: 1, ...part };
    memory.current[name] = next;
    setState(next);
  };
  const words = searchWords(state.query);
  const searched = words.length ? items.filter((item) => matchesSearch(text(item), words)) : items;
  const test = filters.find((entry) => entry.key === state.filter)?.test;
  const found = test ? searched.filter(test) : searched;
  const compare = sorts.find((entry) => entry.key === state.sort)?.compare;
  const ordered = compare ? [...found].sort(compare) : found;
  const pages = Math.max(1, Math.ceil(ordered.length / size));
  const page = Math.min(state.page, pages);
  const first = (page - 1) * size;
  return {
    state, change, top, page, pages, total: ordered.length, first, last: Math.min(first + size, ordered.length),
    all: items.length,
    visible: ordered.slice(first, first + size),
    options: filters.map((entry) => ({ key: entry.key, label: entry.label, count: entry.test ? searched.filter(entry.test).length : searched.length })),
    sorts: sorts.map(({ key, label }) => ({ key, label })),
    goTo: (next: number) => {
      change({ page: next });
      top.current?.scrollIntoView({ block: 'start' });
    },
  };
}
type List = Omit<ReturnType<typeof useList>, 'visible'>;

/** Hidden while the list is short enough to read at a glance. */
export function ListTools({ list, placeholder, label, children }: { list: List; placeholder: string; label: string; children?: React.ReactNode }) {
  const short = list.all <= 5;
  return (
    <div ref={list.top} className="scroll-mt-20 space-y-3 empty:hidden">
      {(!short || children) && (
        <div className="flex flex-wrap items-center gap-2">
          {!short && <input type="search" value={list.state.query} onChange={(event) => list.change({ query: event.target.value })} placeholder={placeholder} aria-label={placeholder}
            className={`${inputClass} min-w-0 flex-1 basis-[220px] sm:max-w-[320px]`} />}
          {!short && list.sorts.length > 1 && (
            <div className="w-full sm:w-[220px]"><select value={list.state.sort} onChange={(event) => list.change({ sort: event.target.value })} aria-label="Sắp xếp" className={inputClass}>
              {list.sorts.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
            </select></div>
          )}
          {children && <div className="ml-auto flex flex-wrap gap-2">{children}</div>}
        </div>
      )}
      {!short && list.options.length > 1 && <FilterTabs label={label} value={list.state.filter} onChange={(filter) => list.change({ filter })} options={list.options} />}
    </div>
  );
}

export function ListEnd({ list, unit }: { list: List; unit: string }) {
  if (!list.total) return list.all ? <p role="status" className="rounded-lg bg-[#F7F8FC] px-4 py-8 text-center text-[14.5px] text-[#5C6274]">Không có {unit} nào khớp. Thử bỏ bớt từ khóa hoặc chọn “Tất cả”.</p> : null;
  if (list.pages <= 1) return null;
  return (
    <div className="space-y-2 pt-2">
      <p role="status" className="price-num text-center text-[13.5px] text-[#5C6274]">{list.first + 1} đến {list.last} trong {list.total} {unit}</p>
      <nav aria-label="Phân trang" className="flex items-center justify-center gap-2 text-[14px]">
        <Button aria-label="Trang trước" disabled={list.page <= 1} onClick={() => list.goTo(list.page - 1)} className="px-3"><ChevronLeft className="h-4 w-4" /></Button>
        <div><select aria-label="Chọn trang" value={list.page} onChange={(event) => list.goTo(Number(event.target.value))} className={`${inputClass} price-num`}>
          {Array.from({ length: list.pages }, (_, i) => <option key={i} value={i + 1}>Trang {i + 1} / {list.pages}</option>)}
        </select></div>
        <Button aria-label="Trang sau" disabled={list.page >= list.pages} onClick={() => list.goTo(list.page + 1)} className="px-3"><ChevronRight className="h-4 w-4" /></Button>
      </nav>
    </div>
  );
}
