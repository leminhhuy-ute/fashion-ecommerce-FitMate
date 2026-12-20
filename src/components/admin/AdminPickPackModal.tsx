import React, { useState, useMemo } from 'react';
import { X, Check, PackageCheck, Truck, ShieldAlert } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import type { Order } from '../../types';

interface AdminPickPackModalProps {
  order: Order;
  onClose: () => void;
  onCompleted: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const CARRIERS = ['GHN', 'GHTK', 'ViettelPost', 'Ahamove 2H'];

export function AdminPickPackModal({ order, onClose, onCompleted, notify }: AdminPickPackModalProps) {
  const itemKeys = useMemo(
    () => (order.items || []).map((it, idx) => `${idx}:${it.productId}:${it.size}`),
    [order.items]
  );
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [carrier, setCarrier] = useState<string>(order.shippingSpeed === 'express_2h' ? 'Ahamove 2H' : 'GHN');
  const [trackingCode, setTrackingCode] = useState<string>(order.fulfillment?.trackingCode || '');
  const [note, setNote] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const verifiedKeys = itemKeys.filter((k) => checkedMap[k]);
  const allVerified = itemKeys.length > 0 && verifiedKeys.length === itemKeys.length;

  const toggleItem = (key: string) => {
    setCheckedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allVerified) {
      notify('Vui lòng tích kiểm đủ 100% mã SKU và kích cỡ trước khi xuất kho!', 'warning');
      return;
    }
    setBusy(true);
    try {
      const res = await api.packAndShipOrder(order.id, {
        verifiedKeys,
        carrier,
        trackingCode: trackingCode.trim() || undefined,
        note: note.trim() || undefined,
      });
      await onCompleted();
      notify(
        `Đã kiểm đủ size đơn ${order.id} & bàn giao ${res.order.fulfillment.carrier} (Mã: ${res.order.fulfillment.trackingCode})!`
      );
      onClose();
    } catch (err: any) {
      notify(err.message || 'Không thể xác nhận đóng gói đơn hàng.', 'warning');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#F1F2F6] pb-3.5">
          <div>
            <p className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
              KHO VẬN ONLINE · PICK-PACK-SHIP CHỐNG NHẦM SIZE
            </p>
            <h2 className="mt-0.5 font-heading text-[20px] font-extrabold text-[#141722]">
              Kiểm hàng &amp; Bàn giao vận chuyển · {order.id}
            </h2>
            <p className="text-[12.5px] text-[#596070]">
              {order.customer.name} · {order.customer.phone} · {formatVnd(order.total)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141722] hover:bg-[#E5E7EB] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* COD Risk Reminder inside Pick-Pack workflow */}
        {order.codRisk && order.codRisk.level !== 'low' && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-[12.5px] ${
              order.codRisk.level === 'high'
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            <div>
              <p className="font-extrabold">Cảnh báo {order.codRisk.label}:</p>
              <p>{order.codRisk.reason}</p>
            </div>
          </div>
        )}

        {/* Mandatory Line-by-Line SKU + Size Verification Checklist */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#141722]">
              1. Kiểm đối chiếu từng món trước khi niêm phong ({verifiedKeys.length}/{itemKeys.length})
            </span>
            <button
              type="button"
              onClick={() => {
                const next: Record<string, boolean> = {};
                itemKeys.forEach((k) => (next[k] = true));
                setCheckedMap(next);
              }}
              className="text-[12px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
            >
              Tích kiểm tất cả
            </button>
          </div>

          <div className="space-y-2">
            {(order.items || []).map((it, idx) => {
              const key = itemKeys[idx];
              const checked = !!checkedMap[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleItem(key)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                    checked ? 'border-emerald-400 bg-emerald-50/60' : 'border-[#E5E7EB] bg-[#FAF9F7] hover:border-[#141722]'
                  }`}
                >
                  <img src={it.image} alt={it.name} className="h-13 w-11 rounded-lg object-cover bg-white shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold text-[#141722]">{it.name}</p>
                    <p className="text-[12px] text-[#596070]">
                      SKU: <strong className="font-mono text-[#141722]">{it.sku}</strong> · Màu:{' '}
                      <strong>{it.color}</strong> ·{' '}
                      <span className="rounded bg-[#141722] px-1.5 py-0.5 font-extrabold text-white">
                        Size {it.size}
                      </span>{' '}
                      × <strong>{it.quantity}</strong>
                    </p>
                  </div>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                      checked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-[#D4D4D8] bg-white'
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Carrier & Tracking Code */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[12px] font-bold uppercase tracking-wider text-[#596070]">
              2. Đơn vị vận chuyển
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {CARRIERS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCarrier(c)}
                  className={`h-9 rounded-lg border text-[12.5px] font-bold transition cursor-pointer ${
                    carrier === c
                      ? 'border-[#141722] bg-[#141722] text-white'
                      : 'border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div>
              <label className="mb-1 block text-[12px] font-bold uppercase tracking-wider text-[#596070]">
                Mã vận đơn (bỏ trống sẽ tự sinh)
              </label>
              <input
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="VD: GHN-FM261288"
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 font-mono text-[13px] text-[#141722]"
              />
            </div>
            <div>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú đóng gói (VD: Đã bọc chống sốc, kèm thiệp)"
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-[12.5px] text-[#141722]"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#F1F2F6] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#D4D4D8] px-4 py-2 text-[13px] font-bold text-[#141722] cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={!allVerified || busy}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#2F45C5] px-5 text-[13.5px] font-bold text-white hover:bg-[#141722] disabled:cursor-not-allowed disabled:opacity-45 transition cursor-pointer"
          >
            {allVerified ? <Truck className="h-4 w-4" /> : <PackageCheck className="h-4 w-4" />}
            <span>
              {busy
                ? 'Đang xuất kho...'
                : allVerified
                ? `Xuất kho & Bàn giao ${carrier}`
                : `Cần kiểm đủ ${itemKeys.length - verifiedKeys.length} món nữa`}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
