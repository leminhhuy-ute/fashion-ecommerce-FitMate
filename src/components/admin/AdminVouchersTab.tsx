import React, { useEffect, useState } from 'react';
import { Check, Flame, Plus, Trash2 } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import type { Product, Voucher } from '../../types';

interface AdminVouchersTabProps {
  analytics: any;
  products: Product[];
  fetchAnalytics: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function AdminVouchersTab({
  analytics,
  products,
  fetchAnalytics,
  notify,
}: AdminVouchersTabProps) {
  const [vcCode, setVcCode] = useState('');
  const [vcType, setVcType] = useState<'percent' | 'fixed' | 'freeship'>('percent');
  const [vcValue, setVcValue] = useState<number>(15);
  const [vcMinSub, setVcMinSub] = useState<number>(299000);
  const [vcMemberOnly, setVcMemberOnly] = useState<boolean>(false);
  const [vcBusy, setVcBusy] = useState<boolean>(false);

  const [fsEnabled, setFsEnabled] = useState(analytics?.flashSaleConfig?.enabled !== false);
  const [fsTitle, setFsTitle] = useState(
    analytics?.flashSaleConfig?.title || 'Ưu Đãi Giờ Vàng — Số Lượng Có Hạn'
  );
  const [fsHours, setFsHours] = useState(5);
  const [fsProductIds, setFsProductIds] = useState<string[]>(
    Array.isArray(analytics?.flashSaleConfig?.productIds) ? analytics.flashSaleConfig.productIds : []
  );
  const [fsBusy, setFsBusy] = useState(false);

  useEffect(() => {
    if (analytics?.flashSaleConfig) {
      setFsEnabled(analytics.flashSaleConfig.enabled !== false);
      setFsTitle(analytics.flashSaleConfig.title || 'Ưu Đãi Giờ Vàng — Số Lượng Có Hạn');
      setFsProductIds(
        Array.isArray(analytics.flashSaleConfig.productIds) ? analytics.flashSaleConfig.productIds : []
      );
    }
  }, [analytics?.flashSaleConfig]);

  return (
    <div className="space-y-6">
      {/* Flash Sale Campaign Config */}
      <div className="rounded-2xl border border-[#F1D5D0] bg-gradient-to-b from-[#FFF8F6] to-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E53935] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
              <Flame className="h-3 w-3 fill-white" />
              CHIẾN DỊCH FLASH SALE TRANG CHỦ
            </span>
            <h2 className="mt-1.5 font-heading text-[19px] font-extrabold text-[#141722]">
              Cấu hình Khung Giờ Vàng &amp; Sản phẩm Ưu đãi nổi bật
            </h2>
          </div>

          <label className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-[13px] font-bold text-[#141722] cursor-pointer">
            <input
              type="checkbox"
              checked={fsEnabled}
              onChange={(e) => setFsEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#E53935]"
            />
            <span>{fsEnabled ? 'Đang bật Flash Sale' : 'Đang tạm tắt'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
          <div className="md:col-span-6">
            <label className="text-[12px] font-bold text-[#141722]">Tiêu đề hiển thị trên Trang chủ</label>
            <input
              value={fsTitle}
              onChange={(e) => setFsTitle(e.target.value)}
              placeholder="VD: Ưu Đãi Giờ Vàng — Giảm Sốc Cuối Tuần"
              className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3.5 text-[14px] text-[#141722]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="text-[12px] font-bold text-[#141722]">Thời lượng đếm ngược mới</label>
            <select
              value={fsHours}
              onChange={(e) => setFsHours(Number(e.target.value))}
              className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]"
            >
              <option value={2}>+2 giờ từ bây giờ</option>
              <option value={5}>+5 giờ từ bây giờ</option>
              <option value={12}>+12 giờ từ bây giờ</option>
              <option value={24}>+24 giờ (Cả ngày)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              disabled={fsBusy}
              onClick={async () => {
                setFsBusy(true);
                try {
                  await api.updateAdminFlashSale({
                    enabled: fsEnabled,
                    title: fsTitle,
                    endsAt: new Date(Date.now() + fsHours * 3600 * 1000).toISOString(),
                    productIds: fsProductIds,
                  });
                  await fetchAnalytics();
                  notify('Đã lưu & đồng bộ cấu hình Flash Sale lên Trang chủ!');
                } catch (err: any) {
                  notify(err.message || 'Không thể lưu cấu hình Flash Sale.', 'warning');
                } finally {
                  setFsBusy(false);
                }
              }}
              className="btn-primary h-11 w-full text-[13.5px] cursor-pointer"
            >
              {fsBusy ? 'Đang lưu...' : 'Lưu cấu hình Flash Sale'}
            </button>
          </div>
        </div>

        <div>
          <p className="text-[12px] font-bold text-[#596070] mb-2">
            Chọn tối đa 4 sản phẩm ưu đãi ghim lên khối Flash Deal ({fsProductIds.length}/4 đã chọn):
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {products
              .filter((p) => p.inStock && p.originalPrice > p.price)
              .slice(0, 8)
              .map((p) => {
                const checked = fsProductIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setFsProductIds((prev) => {
                        if (prev.includes(p.id)) return prev.filter((id) => id !== p.id);
                        if (prev.length >= 4) return [...prev.slice(1), p.id];
                        return [...prev, p.id];
                      });
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition cursor-pointer ${
                      checked
                        ? 'border-[#E53935] bg-[#FFF5F5] ring-1 ring-[#E53935]/30'
                        : 'border-[#E5E7EB] bg-white hover:border-[#141722]'
                    }`}
                  >
                    <img src={p.image} alt={p.name} className="h-11 w-9 rounded-lg object-cover shrink-0 bg-[#F4F5F7]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-bold text-[#141722]">{p.name}</p>
                      <p className="price-num text-[11.5px] font-extrabold text-[#E53935]">{formatVnd(p.price)}</p>
                    </div>
                    {checked && <Check className="h-4 w-4 shrink-0 text-[#E53935]" />}
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      {/* Create New Voucher Card */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (vcCode.trim().length < 3) {
            notify('Mã giảm giá cần tối thiểu 3 ký tự (VD: SAIGON20).', 'warning');
            return;
          }
          setVcBusy(true);
          try {
            const cleanCode = vcCode.trim().toUpperCase();
            await api.createAdminVoucher({
              code: cleanCode,
              type: vcType,
              value: vcValue,
              minSubtotal: vcMinSub,
              memberOnly: vcMemberOnly,
            });
            setVcCode('');
            await fetchAnalytics();
            notify(`Đã tạo mã khuyến mãi ${cleanCode} — áp dụng ngay tại Thanh toán!`);
          } catch (err: any) {
            notify(err.message || 'Không thể tạo mã giảm giá.', 'warning');
          } finally {
            setVcBusy(false);
          }
        }}
        className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4"
      >
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
            KHUYẾN MÃI THỜI GIAN THỰC
          </span>
          <h2 className="mt-0.5 font-heading text-[19px] font-extrabold text-[#141722]">
            Tạo Mã Giảm Giá Mới (Đồng bộ ngay sang Trang Thanh toán &amp; FitClub)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <div>
            <label className="text-[12px] font-bold text-[#141722]">Mã Voucher *</label>
            <input
              value={vcCode}
              onChange={(e) => setVcCode(e.target.value.toUpperCase())}
              placeholder="VD: SAIGON20"
              className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[14px] font-bold uppercase text-[#141722]"
            />
          </div>

          <div>
            <label className="text-[12px] font-bold text-[#141722]">Loại ưu đãi</label>
            <select
              value={vcType}
              onChange={(e) => setVcType(e.target.value as any)}
              className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]"
            >
              <option value="percent">Giảm theo %</option>
              <option value="fixed">Giảm tiền cố định (VNĐ)</option>
              <option value="freeship">Miễn phí vận chuyển</option>
            </select>
          </div>

          <div>
            <label className="text-[12px] font-bold text-[#141722]">
              {vcType === 'percent' ? 'Mức giảm (%)' : vcType === 'fixed' ? 'Số tiền giảm (VNĐ)' : 'Giá trị'}
            </label>
            <input
              type="number"
              disabled={vcType === 'freeship'}
              value={vcType === 'freeship' ? 0 : vcValue}
              onChange={(e) => setVcValue(Number(e.target.value))}
              className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[14px] disabled:bg-[#F3F4F6]"
            />
          </div>

          <div>
            <label className="text-[12px] font-bold text-[#141722]">Đơn tối thiểu (VNĐ)</label>
            <input
              type="number"
              step={50000}
              value={vcMinSub}
              onChange={(e) => setVcMinSub(Number(e.target.value))}
              className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[14px]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#596070] cursor-pointer">
              <input
                type="checkbox"
                checked={vcMemberOnly}
                onChange={(e) => setVcMemberOnly(e.target.checked)}
                className="h-4 w-4 rounded accent-[#141722]"
              />
              <span>Riêng thành viên FitClub</span>
            </label>
            <button
              type="submit"
              disabled={vcBusy}
              className="btn-primary h-11 inline-flex items-center justify-center gap-1.5 text-[13.5px] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{vcBusy ? 'Đang tạo...' : 'Tạo mã ngay'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Voucher List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(analytics.vouchers || []).map((vc: Voucher) => (
          <div
            key={vc.id}
            className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${
              vc.active ? 'border-[#E5E7EB] bg-white' : 'border-dashed border-[#D1D5DB] bg-[#FAFAFB] opacity-70'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-[17px] font-extrabold text-[#2F45C5]">{vc.code}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      vc.active ? 'bg-emerald-50 text-emerald-700' : 'bg-[#E5E7EB] text-[#596070]'
                    }`}
                  >
                    {vc.active ? 'Đang hoạt động' : 'Tạm ngưng'}
                  </span>
                  {vc.memberOnly && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                      FitClub
                    </span>
                  )}
                </div>
                <p className="mt-1 font-heading text-[15px] font-bold text-[#141722]">{vc.title}</p>
                <p className="text-[12.5px] text-[#596070]">{vc.description}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateAdminVoucher(vc.id, { active: !vc.active });
                    await fetchAnalytics();
                    notify(`Đã ${vc.active ? 'tạm ngưng' : 'kích hoạt lại'} mã ${vc.code}.`, 'info');
                  }}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                >
                  {vc.active ? 'Tạm dừng' : 'Bật lại'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.deleteAdminVoucher(vc.id);
                    await fetchAnalytics();
                    notify(`Đã xóa mã ${vc.code}.`, 'info');
                  }}
                  aria-label={`Xóa mã ${vc.code}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#8A92A6] hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
