import React, { useEffect, useState } from 'react';
import { NavLink, useSearchParams } from 'react-router-dom';
import { Bell, Download } from 'lucide-react';
import { api, formatDateVi } from '../../lib/api';
import type { InventoryLedgerEntry } from '../../types';
import { Badge, Button, EmptyState, FilterTabs, Loading, PageHead, Pager, SearchBox, errorText, matchesSearch, searchWords, inputClass, usePaged } from './adminUi';
import { LOW_STOCK, bestSellersRunningOut, isLowStock, isSoldOut, stockGroups, type AdminData } from './adminData';
import { restockReady } from './AdminHome';

export type StockMode = 'count' | 'receive';
/** Typed but not yet saved. It lives above the screens, so a look at another page does not lose it. */
export interface StockDraft {
  mode: StockMode;
  values: Record<string, string>;
}
export const EMPTY_DRAFT: StockDraft = { mode: 'count', values: {} };

const REASONS: Record<StockMode, string[]> = {
  count: ['Đếm lại kho', 'Hàng lỗi, hỏng', 'Sửa số nhập nhầm'],
  receive: ['Nhập hàng mới', 'Khách trả hàng'],
};
const draftKey = (productId: string, slug: string | undefined, size: string) => [productId, slug || '', size].join('::');

type StockFilter = 'all' | 'hot' | 'low' | 'out';

function StockList({ data, draft, setDraft }: { data: AdminData; draft: StockDraft; setDraft: (draft: StockDraft) => void }) {
  const { products, notify, reload } = data;
  const [params, setParams] = useSearchParams();
  const filter = (['hot', 'low', 'out'].includes(params.get('loc') || '') ? params.get('loc') : 'all') as StockFilter;
  const search = params.get('tim') || '';
  const [reason, setReason] = useState(REASONS[draft.mode][0]);
  const [busy, setBusy] = useState(false);
  const setParam = (key: string, value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  const selling = products.filter((product) => !product.discontinued);
  const words = searchWords(search);
  const matches = { all: () => true, hot: () => true, low: isLowStock, out: isSoldOut };
  const hot = bestSellersRunningOut(products);
  const list = (filter === 'hot' ? hot : selling.filter(matches[filter]))
    .filter((product) => {
      return matchesSearch(`${product.name} ${product.sku} ${product.subCategory}`, words);
    });
  const { page, pages, setPage, visible } = usePaged(list, 12, `${filter}|${search}`);

  const changes = Object.entries(draft.values).flatMap(([key, text]) => {
    const [productId, slug, size] = key.split('::');
    const product = products.find((entry) => entry.id === productId);
    const variant = product && stockGroups(product).find((group) => (group.slug || '') === slug)?.variants.find((entry) => entry.size === size);
    const amount = Number(text);
    if (!variant || text === '' || !Number.isSafeInteger(amount) || amount < 0) return [];
    if (draft.mode === 'count' ? amount === variant.stock : amount === 0) return [];
    return [{ productId, colorSlug: slug || undefined, size, ...(draft.mode === 'count' ? { stock: amount } : { delta: amount }) }];
  });

  const type = (key: string, text: string) => {
    const values = { ...draft.values };
    if (text === '' && draft.mode === 'receive') delete values[key];
    else values[key] = text.replace(/\D/g, '').slice(0, 4);
    setDraft({ ...draft, values });
  };

  const save = async () => {
    setBusy(true);
    try {
      const { applied } = await api.bulkUpdateInventory({ updates: changes, reason });
      setDraft({ ...draft, values: {} });
      await reload();
      notify(`Đã lưu tồn kho cho ${applied.length} size.`);
    } catch (error) {
      notify(errorText(error, 'Chưa lưu được tồn kho.'), 'warning');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E1E4EC] bg-white p-4">
        <p className="text-[14.5px] font-semibold" id="stock-mode">Bạn đang làm gì?</p>
        <div role="group" aria-labelledby="stock-mode" className="mt-2 grid gap-2 sm:grid-cols-2">
          {([
            { key: 'count', title: 'Sửa số tồn', text: 'Nhập số thực có trong kho sau khi đếm' },
            { key: 'receive', title: 'Nhập thêm hàng', text: 'Nhập số vừa về, máy tự cộng vào số đang có' },
          ] as const).map((option) => (
            <button key={option.key} type="button" aria-pressed={draft.mode === option.key}
              disabled={changes.length > 0 && draft.mode !== option.key}
              onClick={() => { setDraft({ mode: option.key, values: {} }); setReason(REASONS[option.key][0]); }}
              className={`rounded-lg border-2 px-3.5 py-2.5 text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${draft.mode === option.key ? 'border-[#2F45C5] bg-[#F4F6FE]' : 'border-[#E1E4EC] hover:border-[#9AA1B2]'}`}>
              <span className="block text-[15px] font-semibold">{option.title}</span>
              <span className="block text-[13.5px] font-normal text-[#5C6274]">{option.text}</span>
            </button>
          ))}
        </div>
        {changes.length > 0 && <p className="mt-2 text-[13.5px] text-[#5C6274]">Lưu hoặc bỏ các số vừa nhập trước khi đổi cách làm.</p>}
      </div>

      <SearchBox value={search} onChange={(value) => setParam('tim', value)} placeholder="Tìm tên hoặc mã sản phẩm" />
      <FilterTabs label="Lọc tồn kho" value={filter} onChange={(key) => setParam('loc', key === 'all' ? '' : key)}
        options={[
          { key: 'all', label: 'Tất cả', count: selling.length },
          { key: 'hot', label: 'Bán chạy sắp hết size', count: hot.length },
          { key: 'low', label: `Có size dưới ${LOW_STOCK} cái`, count: selling.filter(isLowStock).length },
          { key: 'out', label: 'Hết hàng', count: selling.filter(isSoldOut).length },
        ]} />

      {list.length === 0 && <EmptyState title="Không có sản phẩm nào">{search ? 'Thử tìm bằng một phần tên hoặc mã sản phẩm.' : undefined}</EmptyState>}
      <ul className="space-y-3">
        {visible.map((product) => (
          <li key={product.id} className="rounded-xl border border-[#E1E4EC] bg-white p-4">
            <p className="text-[15px] font-semibold leading-snug">{product.name}</p>
            <p className="text-[13.5px] text-[#5C6274]">Mã {product.sku}</p>
            <div className="mt-3 divide-y divide-[#EEF0F4]">
              {stockGroups(product).map((group) => (
                <div key={group.slug || 'only'} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3 sm:w-[190px] sm:shrink-0">
                    <img src={group.image} alt="" loading="lazy" className="h-14 w-11 rounded-md bg-[#F1F3F7] object-cover" />
                    <span className="flex items-center gap-2 text-[14.5px] font-medium">
                      <span aria-hidden className="h-4 w-4 rounded-full border border-[#CDD2DD]" style={{ background: group.hex }} /> {group.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2.5 sm:flex sm:flex-wrap">
                    {group.variants.map((variant) => {
                      const key = draftKey(product.id, group.slug, variant.size);
                      const typed = draft.values[key];
                      const receive = draft.mode === 'receive';
                      const changed = typed !== undefined && typed !== '' && (receive ? Number(typed) > 0 : Number(typed) !== variant.stock);
                      const level = variant.stock <= 0 ? 'text-[#B42318]' : variant.stock < LOW_STOCK ? 'text-[#8A4B08]' : 'text-[#5C6274]';
                      const state = variant.stock <= 0 ? 'hết hàng' : variant.stock < LOW_STOCK ? `còn ${variant.stock}, sắp hết` : `còn ${variant.stock}`;
                      return (
                        <label key={variant.size} className="sm:w-[76px]">
                          <span className="block text-[14px] font-semibold">Size {variant.size}</span>
                          <input inputMode="numeric" value={typed ?? (receive ? '' : String(variant.stock))} placeholder={receive ? '+0' : ''}
                            onChange={(event) => type(key, event.target.value)} onFocus={(event) => event.target.select()}
                            onBlur={() => { if (!receive && typed === '') { const { [key]: _drop, ...values } = draft.values; setDraft({ ...draft, values }); } }}
                            aria-label={`${product.name}, ${group.label}, size ${variant.size}, ${state}`}
                            className={`${inputClass} price-num mt-1 px-1 text-center font-semibold ${changed ? 'border-2 border-[#2F45C5] bg-[#F4F6FE]' : ''}`} />
                          <span className={`price-num mt-1 block text-center text-[13px] font-medium ${level}`} aria-hidden>
                            {changed ? (receive ? `thành ${variant.stock + Number(typed)}` : `trước: ${variant.stock}`) : variant.stock <= 0 ? 'Hết' : variant.stock < LOW_STOCK ? 'Sắp hết' : receive ? `có ${variant.stock}` : 'Đủ'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <Pager page={page} pages={pages} onChange={(next) => { setPage(next); window.scrollTo({ top: 0 }); }} />

      {changes.length > 0 && (
        <div className="sticky bottom-18 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-[#2F45C5] bg-white p-3 shadow-lg lg:bottom-4">
          <p className="text-[14.5px] font-semibold" role="status">{changes.length} size chưa lưu</p>
          <label className="flex w-full items-center gap-2 text-[14px] sm:w-auto sm:min-w-[230px] sm:flex-1">
            <span className="shrink-0">Lý do</span>
            <select value={reason} onChange={(event) => setReason(event.target.value)} className={inputClass}>
              {REASONS[draft.mode].map((entry) => <option key={entry}>{entry}</option>)}
            </select>
          </label>
          <Button onClick={() => setDraft({ ...draft, values: {} })} className="flex-1 sm:flex-none">Bỏ</Button>
          <Button tone="primary" busy={busy} onClick={save} className="flex-1 sm:flex-none">Lưu tồn kho</Button>
        </div>
      )}
    </div>
  );
}

function WaitingList({ data }: { data: AdminData }) {
  const { analytics, notify, reload } = data;
  const [busyId, setBusyId] = useState('');
  const ready = new Set(restockReady(data).map((alert) => alert.id));
  const alerts = [...analytics.restockAlerts].sort((a, b) => Number(ready.has(b.id)) - Number(ready.has(a.id)));
  if (!alerts.length) return <EmptyState title="Chưa có khách nào chờ hàng">Khi khách bấm “Báo khi có hàng” ở một size đã hết, yêu cầu sẽ hiện ở đây.</EmptyState>;
  return (
    <ul className="divide-y divide-[#E6E8EF] rounded-xl border border-[#E1E4EC] bg-white">
      {alerts.map((alert) => (
        <li key={alert.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0 text-[14.5px]">
            <p className="font-semibold">{alert.productName}</p>
            <p>Size {alert.size} · {alert.color}</p>
            <p className="text-[13.5px] text-[#5C6274]">Khách đăng ký {formatDateVi(alert.createdAt)}</p>
          </div>
          {ready.has(alert.id) ? (
            <Button tone="primary" busy={busyId === alert.id} onClick={async () => {
              setBusyId(alert.id);
              try {
                await api.fulfillRestockAlert(alert.id);
                await reload();
                notify('Đã báo cho khách là có hàng.');
              } catch (error) {
                notify(errorText(error, 'Chưa gửi được thông báo.'), 'warning');
              } finally { setBusyId(''); }
            }}><Bell className="h-4 w-4" /> Báo khách đã có hàng</Button>
          ) : <Badge tone="amber">Size này vẫn hết hàng</Badge>}
        </li>
      ))}
    </ul>
  );
}

function StockHistory({ data }: { data: AdminData }) {
  const [entries, setEntries] = useState<InventoryLedgerEntry[] | null>(null);
  const { notify, analytics } = data;
  useEffect(() => {
    api.getAdminInventoryLedger(200).then((res) => setEntries(res.ledger)).catch(() => { setEntries([]); notify('Chưa tải được lịch sử kho.', 'warning'); });
  }, [notify, analytics.inventoryLedger[0]?.id]);
  const { page, pages, setPage, visible } = usePaged(entries || [], 30, '');
  if (!entries) return <Loading />;
  if (!entries.length) return <EmptyState title="Chưa có thay đổi nào">Mỗi lần bán, nhập hàng hoặc sửa số tồn đều được ghi lại ở đây.</EmptyState>;
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-[#EEF0F4] rounded-xl border border-[#E1E4EC] bg-white">
        {visible.map((entry) => (
          <li key={entry.id} className="flex items-center gap-4 px-4 py-3 text-[14.5px]">
            <span className={`price-num w-12 shrink-0 text-right font-heading text-[17px] font-bold ${entry.delta > 0 ? 'text-[#0B5B33]' : 'text-[#B42318]'}`}>{entry.delta > 0 ? '+' : ''}{entry.delta}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{entry.productName} · Size {entry.size}</span>
              <span className="block text-[13.5px] text-[#5C6274]">{entry.reason} · {entry.actor === 'system' ? 'Tự động' : entry.actor} · {formatDateVi(entry.createdAt)}</span>
            </span>
            <span className="price-num shrink-0 text-[14px] text-[#414757]">Còn {entry.stockAfter}</span>
          </li>
        ))}
      </ul>
      <Pager page={page} pages={pages} onChange={setPage} />
    </div>
  );
}

export function AdminInventoryTab({ data, view, draft, setDraft }: { data: AdminData; view: string; draft: StockDraft; setDraft: (draft: StockDraft) => void }) {
  const waiting = data.analytics.restockAlerts.length;
  const views = [
    { path: '/admin/inventory', label: 'Tồn kho' },
    { path: '/admin/inventory/waiting', label: `Khách chờ hàng${waiting ? ` (${waiting})` : ''}` },
    { path: '/admin/inventory/history', label: 'Lịch sử' },
  ];
  return (
    <div className="space-y-4">
      <PageHead title="Kho hàng">
        <Button onClick={() => api.downloadAdminCsv('inventory').then(() => data.notify('Đã tải bảng tồn kho.')).catch((error) => data.notify(errorText(error, 'Chưa tải được tệp.'), 'warning'))}>
          <Download className="h-4 w-4" /> Tải file Excel
        </Button>
      </PageHead>
      <nav aria-label="Kho hàng" className="flex gap-5 overflow-x-auto border-b border-[#D9DDE6]">
        {views.map((entry) => (
          <NavLink key={entry.path} to={entry.path} end className={({ isActive }) =>
            `-mb-px flex min-h-11 shrink-0 items-center border-b-2 text-[15px] font-semibold ${isActive ? 'border-[#2F45C5] text-[#2336A3]' : 'border-transparent text-[#5C6274] hover:text-[#141722]'}`}>
            {entry.label}
          </NavLink>
        ))}
      </nav>
      {view === 'waiting' ? <WaitingList data={data} /> : view === 'history' ? <StockHistory data={data} /> : <StockList data={data} draft={draft} setDraft={setDraft} />}
    </div>
  );
}
