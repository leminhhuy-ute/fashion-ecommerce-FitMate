import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import type { Product } from '../../types';
import { AdminProductForm } from './AdminProductForm';
import { Badge, Button, ConfirmDialog, EmptyState, FilterTabs, PageHead, Pager, SearchBox, matchesSearch, searchWords, usePaged, type ConfirmRequest } from './adminUi';
import { isSoldOut, stockGroups, type AdminData } from './adminData';

type Filter = 'selling' | 'out' | 'stopped' | 'all';

export function AdminProductsTab({ data }: { data: AdminData }) {
  const { products, orders, notify, reload } = data;
  const [params, setParams] = useSearchParams();
  const requested = params.get('loc');
  const filter: Filter = requested === 'out' || requested === 'stopped' || requested === 'all' ? requested : 'selling';
  const search = params.get('tim') || '';
  const [form, setForm] = useState<{ product?: Product } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const setParam = (key: string, value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  const state = (product: Product) => (product.discontinued ? 'stopped' : isSoldOut(product) ? 'out' : 'selling');
  const words = searchWords(search);
  // A search covers every state, so a stopped product is never "lost"
  const list = products.filter((product) => words.length
    ? matchesSearch(`${product.name} ${product.sku} ${product.subCategory}`, words)
    : filter === 'all' || state(product) === filter);
  const { page, pages, setPage, visible } = usePaged(list, 20, `${filter}|${search}`);
  const count = (key: string) => products.filter((product) => state(product) === key).length;

  const stop = (product: Product) => {
    const open = orders.filter((order) => ['confirmed', 'packing', 'shipping'].includes(order.status) && order.items.some((item) => item.productId === product.id)).length;
    setConfirm({
      title: 'Ngừng bán sản phẩm này?',
      body: (
        <>
          <p><strong>{product.name}</strong> sẽ biến mất khỏi cửa hàng, khách không tìm và không mua được nữa.</p>
          <p className="mt-2">Đơn cũ, đánh giá và số tồn vẫn giữ nguyên. Bạn bán lại lúc nào cũng được.</p>
          {open > 0 && <p className="mt-2 font-semibold">Còn {open} đơn chưa giao xong có món này, vẫn giao bình thường.</p>}
        </>
      ),
      confirmLabel: 'Ngừng bán',
      action: async () => { await api.setProductSelling(product.id, false); await reload(); notify(`Đã ngừng bán “${product.name}”.`); },
    });
  };
  const resume = (product: Product) => setConfirm({
    title: 'Bán lại sản phẩm này?',
    body: <><strong>{product.name}</strong> sẽ hiện lại trên cửa hàng với giá {formatVnd(product.price)}.{isSoldOut(product) && ' Kho đang hết hàng, nhớ nhập thêm.'}</>,
    confirmLabel: 'Bán lại',
    action: async () => { await api.setProductSelling(product.id, true); await reload(); notify(`“${product.name}” đã bán lại.`); },
  });

  return (
    <div className="space-y-4">
      <PageHead title="Sản phẩm"><Button tone="primary" onClick={() => setForm({})}><Plus className="h-4 w-4" /> Thêm sản phẩm</Button></PageHead>
      <SearchBox value={search} onChange={(value) => setParam('tim', value)} placeholder="Tìm tên hoặc mã sản phẩm" />
      {words.length ? <p role="status" className="text-[14.5px] text-[#5C6274]">Tìm thấy {list.length} sản phẩm.</p> : (
        <FilterTabs label="Lọc sản phẩm" value={filter} onChange={(key) => setParam('loc', key === 'selling' ? '' : key)} options={[
          { key: 'selling', label: 'Đang bán', count: count('selling') },
          { key: 'out', label: 'Hết hàng', count: count('out') },
          { key: 'stopped', label: 'Ngừng bán', count: count('stopped') },
          { key: 'all', label: 'Tất cả', count: products.length },
        ]} />
      )}
      {!list.length ? (
        <EmptyState title={filter === 'stopped' && !words.length ? 'Chưa ngừng bán sản phẩm nào' : 'Không có sản phẩm nào'}>
          {filter === 'stopped' && !words.length ? 'Sản phẩm bạn ngừng bán sẽ nằm ở đây để bán lại khi cần.' : undefined}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-[#E6E8EF] rounded-xl border border-[#E1E4EC] bg-white">
          {visible.map((product) => {
            const current = state(product);
            return (
              <li key={product.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 gap-3.5">
                  <img src={product.image} alt="" loading="lazy" className={`h-18 w-14 shrink-0 rounded-md bg-[#F1F3F7] object-cover ${current === 'stopped' ? 'opacity-50 grayscale' : ''}`} />
                  <div className="min-w-0 text-[14.5px]">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link to={`/product/${product.id}`} target="_blank" className="font-semibold leading-snug hover:text-[#2F45C5] hover:underline">{product.name}</Link>
                      {current === 'stopped' && <Badge>Ngừng bán</Badge>}
                      {current === 'out' && <Badge tone="red">Hết hàng</Badge>}
                    </p>
                    <p className="text-[13.5px] text-[#5C6274]">Mã {product.sku} · {stockGroups(product).length > 1 ? `${stockGroups(product).length} màu` : product.colorLabel}</p>
                    <p className="price-num mt-0.5">
                      <strong>{formatVnd(product.price)}</strong>
                      {product.originalPrice > product.price && <s className="ml-2 text-[#5C6274]">{formatVnd(product.originalPrice)}</s>}
                      <span className="text-[#414757]"> · Còn {product.totalStock ?? 0} cái</span>
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 sm:flex-none" onClick={() => setForm({ product })}>Sửa</Button>
                  {current === 'stopped'
                    ? <Button tone="primary" className="flex-1 sm:flex-none" onClick={() => resume(product)}>Bán lại</Button>
                    : <Button className="flex-1 sm:flex-none" onClick={() => stop(product)}>Ngừng bán</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pages={pages} onChange={(next) => { setPage(next); window.scrollTo({ top: 0 }); }} />
      {form && <AdminProductForm product={form.product} onClose={() => setForm(null)} onSaved={reload} notify={notify} />}
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </div>
  );
}
