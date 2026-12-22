import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bell, ChevronLeft, ChevronRight, Edit3, Plus } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import type { Product } from '../../types';

const PAGE_SIZE = 15;

interface AdminInventoryTabProps {
  products: Product[];
  analytics: any;
  isAdmin: boolean;
  openAddModal: () => void;
  openEditProduct: (p: Product) => void;
  onRestock: (p: Product) => Promise<void>;
  onSetOutOfStock: (p: Product) => Promise<void>;
  refreshProductsAndCloset: () => Promise<void>;
  fetchAnalytics: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function AdminInventoryTab({
  products,
  analytics,
  isAdmin,
  openAddModal,
  openEditProduct,
  onRestock,
  onSetOutOfStock,
  refreshProductsAndCloset,
  fetchAnalytics,
  notify,
}: AdminInventoryTabProps) {
  const [skuSearch, setSkuSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [page, setPage] = useState(1);
  const [quickStockDrafts, setQuickStockDrafts] = useState<Record<string, number>>({});
  const [quickStockBusy, setQuickStockBusy] = useState(false);
  const [restockDraft, setRestockDraft] = useState<Record<string, string>>({});

  const matrixProducts = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return products
      .filter((p) => !q || `${p.name} ${p.sku}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const aMin = Math.min(...(a.variants || []).map((v) => v.stock));
        const bMin = Math.min(...(b.variants || []).map((v) => v.stock));
        return aMin - bMin;
      })
      .slice(0, 10);
  }, [products, skuSearch]);

  const filteredProducts = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !`${p.name} ${p.sku} ${p.brand || ''} ${p.subCategory}`.toLowerCase().includes(q)) {
        return false;
      }
      const variants = p.variants || [];
      const totalStock = variants.reduce((s, v) => s + v.stock, 0);
      if (stockFilter === 'out') return totalStock === 0 || !p.inStock;
      if (stockFilter === 'low') return variants.some((v) => v.stock > 0 && v.stock < 5);
      return true;
    });
  }, [products, skuSearch, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  const lowCount = useMemo(
    () => products.filter((p) => (p.variants || []).some((v) => v.stock > 0 && v.stock < 5)).length,
    [products]
  );
  const outCount = useMemo(
    () => products.filter((p) => (p.variants || []).reduce((s, v) => s + v.stock, 0) === 0 || !p.inStock).length,
    [products]
  );

  return (
    <div className="space-y-6">
      {/* Quick Size Inventory Matrix + Low-Stock Red Alerts (<5) + SQLite Audit Ledger */}
      <div className="rounded-2xl border border-[#DCE4FF] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
              CẬP NHẬT NHANH TỒN KHO THEO TỪNG SIZE · CẢNH BÁO SẮP HẾT (&lt;5)
            </span>
            <h2 className="mt-0.5 font-heading text-[18px] font-extrabold text-[#141722]">
              Ma trận Tồn Kho Biến Thể Size &amp; Sổ Cái SQLite
            </h2>
          </div>
          <button
            type="button"
            disabled={quickStockBusy || Object.keys(quickStockDrafts).length === 0}
            onClick={async () => {
              const updates = Object.entries(quickStockDrafts).map(([k, stock]) => {
                const [productId, size] = k.split('::');
                return { productId, size, stock };
              });
              setQuickStockBusy(true);
              try {
                const res = await api.bulkUpdateInventory({ updates, reason: 'Điều chỉnh nhanh ma trận size' });
                setQuickStockDrafts({});
                await Promise.all([refreshProductsAndCloset(), fetchAnalytics()]);
                notify(`Đã cập nhật ${res.applied.length} biến thể size vào SQLite!`);
              } catch (e: any) {
                notify(e.message || 'Không thể lưu tồn kho.', 'warning');
              } finally {
                setQuickStockBusy(false);
              }
            }}
            className="btn-primary h-10 px-4 text-[12.5px] disabled:opacity-45 cursor-pointer"
          >
            {quickStockBusy ? 'Đang lưu...' : `Lưu thay đổi (${Object.keys(quickStockDrafts).length})`}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#6B7280]">
                <th className="py-2 pr-3">Sản phẩm</th>
                <th className="py-2 px-2">Chỉnh nhanh tồn từng Size (đỏ = &lt;5)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F2F6]">
              {matrixProducts.map((p) => (
                <tr key={`mat-${p.id}`}>
                  <td className="py-2.5 pr-3 max-w-[260px]">
                    <p className="font-bold text-[#141722] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#6B7280]">{p.sku} · {p.colorLabel}</p>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex flex-wrap gap-2">
                      {(p.variants || []).map((v) => {
                        const k = `${p.id}::${v.size}`;
                        const curVal = k in quickStockDrafts ? quickStockDrafts[k] : v.stock;
                        const isLow = curVal < 5;
                        return (
                          <label
                            key={k}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 ${
                              isLow
                                ? 'border-red-300 bg-red-50 text-red-800'
                                : 'border-[#E5E7EB] bg-[#F8F9FB] text-[#141722]'
                            }`}
                          >
                            <span className="font-extrabold text-[11.5px]">{v.size}</span>
                            <input
                              type="number"
                              min={0}
                              max={999}
                              value={curVal}
                              onChange={(e) =>
                                setQuickStockDrafts((prev) => ({
                                  ...prev,
                                  [k]: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              className="w-13 rounded border border-[#D1D5DB] bg-white px-1.5 py-0.5 text-center text-[12px] font-bold text-[#141722]"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {Array.isArray(analytics.inventoryLedger) && analytics.inventoryLedger.length > 0 && (
          <div className="border-t border-[#E5E7EB] pt-3">
            <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#596070] mb-2">
              Lịch sử Nhập/Xuất kho gần nhất (SQLite Ledger)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
              {analytics.inventoryLedger.slice(0, 8).map((lg: any) => (
                <div
                  key={lg.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#F8F9FB] px-3 py-1.5 text-[11.5px]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#141722] truncate">
                      {lg.productName} (Size {lg.size})
                    </p>
                    <p className="text-[#6B7280] truncate">{lg.reason} · {lg.actor}</p>
                  </div>
                  <span
                    className={`shrink-0 font-extrabold ${
                      lg.delta >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {lg.delta >= 0 ? `+${lg.delta}` : lg.delta} → {lg.stockAfter}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Customer Restock Alerts */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4.5 w-4.5 text-amber-700" />
            <h2 className="font-heading text-[16px] font-extrabold text-amber-950">
              Khách hàng đang đăng ký chờ nhập lại Size ({(analytics.restockAlerts || []).length})
            </h2>
          </div>
          <span className="text-[12px] font-medium text-amber-900">
            Bấm “Gửi báo hàng” để cộng tồn kho và gửi thông báo tự động
          </span>
        </div>

        {(analytics.restockAlerts || []).length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {(analytics.restockAlerts || []).map((al: any) => {
              const product = products.find((item) => item.id === al.productId);
              const color = product?.colorOptions?.find((option) => option.slug === al.colorSlug);
              const stock = (color?.variants || product?.variants)?.find((variant) => variant.size === al.size)?.stock || 0;
              return (
              <div
                key={al.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-heading text-[13.5px] font-extrabold text-[#141722] truncate">
                    {al.productName} · Size {al.size}
                  </p>
                  <p className="text-[12px] text-[#596070]">
                    Liên hệ: <strong className="text-[#141722]">{al.userId ? 'Thông báo FitMate' : 'Yêu cầu cũ chưa có tài khoản'}</strong> · {al.color || 'Tiêu chuẩn'}
                  </p>
                </div>
                {al.userId && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs">
                      Tồn thực tế
                      <input type="number" min="0" max="9999" step="1" value={restockDraft[al.id] ?? stock}
                        onChange={(event) => setRestockDraft((current) => ({ ...current, [al.id]: event.target.value }))}
                        className="ml-1 w-16 rounded border border-gray-300 px-1 py-1" />
                    </label>
                    <button type="button" className="btn-secondary"
                      disabled={restockDraft[al.id] === undefined || restockDraft[al.id] === ''}
                      onClick={async () => {
                        try {
                          const result = await api.bulkUpdateInventory({ updates: [{
                            productId: al.productId, colorSlug: al.colorSlug || undefined,
                            size: al.size, stock: Number(restockDraft[al.id]),
                          }], reason: 'Kiểm kho cho yêu cầu báo hàng' });
                          if (!result.applied.length) { notify('Tồn kho chưa thay đổi.', 'info'); return; }
                          setRestockDraft((current) => {
                            const next = { ...current };
                            delete next[al.id];
                            return next;
                          });
                          await refreshProductsAndCloset();
                          await fetchAnalytics();
                        } catch (error) {
                          notify(error instanceof Error ? error.message : 'Không thể lưu tồn kho.', 'warning');
                        }
                      }}>Lưu tồn</button>
                  </div>
                )}
                <button
                  type="button"
                  disabled={!al.userId || stock === 0}
                  onClick={async () => {
                    try {
                      const res = await api.fulfillRestockAlert(al.id);
                      await refreshProductsAndCloset();
                      await fetchAnalytics();
                      notify(res.message);
                    } catch (err: any) {
                      notify(err.message || 'Không thể xử lý yêu cầu.', 'warning');
                    }
                  }}
                  className="rounded-xl bg-[#141722] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#2F45C5] cursor-pointer transition disabled:opacity-50"
                >
                  Gửi báo hàng
                </button>
              </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[13px] text-amber-900/80">
            Hiện chưa có khách chờ size hết hàng — mọi size hot đều đang sẵn kho.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {analytics.inventoryAlerts.map((al: any) => (
          <div
            key={al.productId}
            className={`rounded-2xl border p-4 text-[13.5px] ${
              al.severity === 'critical'
                ? 'border-red-200 bg-red-50'
                : al.severity === 'warning'
                ? 'border-amber-200 bg-amber-50'
                : 'border-[#C5D5FF] bg-[#EEF3FF]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-heading font-bold text-[#222637]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#4658CF]" />
              <span>{al.sku} · {al.type}</span>
            </div>
            <p className="mt-1 text-[#5A6075]">{al.suggestion}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar + Stock Status Filter Pills + Add SKU */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <input
            value={skuSearch}
            onChange={(e) => {
              setSkuSearch(e.target.value);
              setPage(1);
            }}
            placeholder={`Tìm nhanh trong ${products.length} SKU (tên, mã, hãng)...`}
            className="h-11 w-full sm:w-72 rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[14px] text-[#222637] focus:border-[#4658CF] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `Tất cả (${products.length})` },
              { id: 'low', label: `Sắp hết (<5) (${lowCount})` },
              { id: 'out', label: `Hết hàng (${outCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setStockFilter(f.id as any);
                  setPage(1);
                }}
                className={`h-9 rounded-full px-3.5 text-[12px] font-bold transition cursor-pointer ${
                  stockFilter === f.id
                    ? 'bg-[#141722] text-white'
                    : 'border border-[#D5DCF0] bg-white text-[#5A6075] hover:border-[#141722]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        {isAdmin && (
          <button
            onClick={openAddModal}
            className="btn-primary inline-flex items-center gap-1.5 px-4 text-[13.5px] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Thêm SKU mới
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7F1] bg-white">
        <table className="w-full text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-[#E4E7F1] bg-[#FAFAFC] text-[12px] font-bold uppercase text-[#5A6075]">
              <th className="p-4">Sản phẩm</th>
              <th className="p-4">Giá bán</th>
              <th className="p-4">Tồn kho theo size</th>
              <th className="p-4 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7F1]">
            {paginatedProducts.map((p) => (
              <tr key={p.id} className="hover:bg-[#FAFAFC]">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <img src={p.image} alt={p.name} className="h-12 w-10 rounded-lg object-cover bg-[#F4F2EE] shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-heading font-bold text-[#222637]">{p.name}</p>
                        {p.badge && (
                          <span className="rounded-md bg-[#F4F5F7] px-2 py-0.5 text-[10.5px] font-bold text-[#596070]">
                            {p.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#5A6075]">{p.sku} · {p.subCategory}</p>
                    </div>
                  </div>
                </td>
                <td className="price-num p-4 font-bold text-[#4658CF]">
                  <div>{formatVnd(p.price)}</div>
                  {p.originalPrice > p.price && (
                    <div className="text-[11px] font-normal text-[#8A92A6] line-through">{formatVnd(p.originalPrice)}</div>
                  )}
                </td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {p.variants.map((v) => (
                      <span
                        key={v.size}
                        className={`rounded-lg border px-2 py-0.5 text-[12px] font-semibold ${
                          v.stock === 0
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : v.stock <= 5
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-[#E4E7F1] bg-[#FAFAFC] text-[#222637]'
                        }`}
                      >
                        {v.size}: {v.stock}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="p-4 text-right">
                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      onClick={() => openEditProduct(p)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#D5DCF0] bg-white px-3 py-1.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{isAdmin ? 'Sửa giá & Kho' : 'Sửa tồn kho'}</span>
                    </button>
                    <button
                      onClick={() => onRestock(p)}
                      className="rounded-xl bg-[#EEF3FF] px-3 py-1.5 text-[12px] font-bold text-[#4658CF] hover:bg-[#C5D5FF]/60 cursor-pointer"
                    >
                      +10 / size
                    </button>
                    <button
                      onClick={() => onSetOutOfStock(p)}
                      className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-[12px] font-bold text-red-600 hover:bg-red-100 cursor-pointer"
                    >
                      Báo hết
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {paginatedProducts.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-[13.5px] text-[#5A6075]">
                  Không có sản phẩm nào phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar (15 SKUs / Page) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7F1] bg-white px-4 py-3 text-[13px]">
        <span className="font-semibold text-[#596070]">
          Trang <strong className="text-[#141722]">{safePage}</strong> / {totalPages} · Hiển thị{' '}
          {filteredProducts.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
          {Math.min(safePage * PAGE_SIZE, filteredProducts.length)} / {filteredProducts.length} SKU
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#D5DCF0] bg-white px-3 font-bold text-[#141722] hover:border-[#141722] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Trang trước</span>
          </button>
          {Array.from({ length: Math.min(7, totalPages) }).map((_, i) => {
            let pNum = i + 1;
            if (totalPages > 7) {
              const start = Math.max(1, Math.min(totalPages - 6, safePage - 3));
              pNum = start + i;
            }
            return (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`h-9 min-w-[36px] rounded-xl px-2.5 text-[12.5px] font-bold transition cursor-pointer ${
                  pNum === safePage
                    ? 'bg-[#141722] text-white'
                    : 'border border-[#E4E7F1] bg-[#FAFAFB] text-[#596070] hover:border-[#141722]'
                }`}
              >
                {pNum}
              </button>
            );
          })}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#D5DCF0] bg-white px-3 font-bold text-[#141722] hover:border-[#141722] disabled:opacity-40 cursor-pointer"
          >
            <span>Trang sau</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
