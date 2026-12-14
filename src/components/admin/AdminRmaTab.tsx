import React, { useState } from 'react';
import { Check, RefreshCw, RotateCcw, X } from 'lucide-react';
import { api } from '../../lib/api';
import type { RmaRequest } from '../../types';

interface AdminRmaTabProps {
  rmaRequests: RmaRequest[];
  refreshProductsAndCloset: () => Promise<void>;
  fetchAnalytics: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function AdminRmaTab({
  rmaRequests,
  refreshProductsAndCloset,
  fetchAnalytics,
  notify,
}: AdminRmaTabProps) {
  const [rmaBusyId, setRmaBusyId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
            QUY TRÌNH ĐỔI SIZE &amp; HOÀN HÀNG 15 NGÀY (RMA WORKFLOW)
          </span>
          <h2 className="mt-0.5 font-heading text-[19px] font-extrabold text-[#141722]">
            Duyệt đổi size tự động cân bằng tồn kho SQLite ({rmaRequests.length} phiếu)
          </h2>
        </div>
        <button
          type="button"
          onClick={fetchAnalytics}
          className="btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Làm mới
        </button>
      </div>

      {rmaRequests.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center space-y-2">
          <RotateCcw className="mx-auto h-8 w-8 text-[#9CA3AF]" />
          <p className="font-heading text-[16px] font-bold text-[#141722]">
            Chưa có yêu cầu đổi size / hoàn hàng nào cần xử lý
          </p>
          <p className="text-[13px] text-[#596070]">
            Khi khách hàng bấm &ldquo;Yêu cầu đổi size 15 ngày&rdquo; tại trang Thanh toán/Đơn hàng, phiếu RMA sẽ hiện ngay tại đây để nhân viên duyệt &amp; tự động nhập/xuất kho.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rmaRequests.map((rma) => (
            <div
              key={rma.id}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-[15px] font-extrabold text-[#141722]">{rma.id}</span>
                  <span className="rounded-md bg-[#F4F5F7] px-2 py-0.5 text-[11.5px] font-bold text-[#374151]">
                    Đơn: {rma.orderId}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      rma.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : rma.status === 'rejected'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {rma.status === 'approved'
                      ? 'Đã duyệt & Đã cân kho'
                      : rma.status === 'rejected'
                      ? 'Đã từ chối'
                      : 'Chờ duyệt'}
                  </span>
                </div>
                <p className="text-[13.5px] font-bold text-[#141722]">
                  {rma.productName} ·{' '}
                  <span className="text-[#2F45C5]">
                    Size {rma.oldSize} → {rma.targetSize}
                  </span>{' '}
                  (SL: {rma.quantity})
                </p>
                <p className="text-[12.5px] text-[#596070]">
                  Khách: <strong>{rma.customerName}</strong> ({rma.customerPhone}) · Lý do: {rma.reason}
                </p>
                {rma.staffNote && (
                  <p className="text-[12px] font-semibold text-emerald-700">Ghi chú xử lý: {rma.staffNote}</p>
                )}
              </div>

              {rma.status === 'pending' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={rmaBusyId === rma.id}
                    onClick={async () => {
                      setRmaBusyId(rma.id);
                      try {
                        await api.resolveAdminRma(rma.id, { decision: 'approve' });
                        await Promise.all([refreshProductsAndCloset(), fetchAnalytics()]);
                        notify(`Đã duyệt ${rma.id} — tự động cộng kho size cũ & trừ kho size mới!`);
                      } catch (e: any) {
                        notify(e.message || 'Không thể duyệt RMA.', 'warning');
                      } finally {
                        setRmaBusyId(null);
                      }
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-[12.5px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    <span>Duyệt &amp; Đổi kho tự động</span>
                  </button>
                  <button
                    type="button"
                    disabled={rmaBusyId === rma.id}
                    onClick={async () => {
                      setRmaBusyId(rma.id);
                      try {
                        await api.resolveAdminRma(rma.id, { decision: 'reject' });
                        await fetchAnalytics();
                        notify(`Đã từ chối phiếu ${rma.id}.`, 'info');
                      } catch (e: any) {
                        notify(e.message || 'Không thể từ chối RMA.', 'warning');
                      } finally {
                        setRmaBusyId(null);
                      }
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3.5 text-[12.5px] font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                    <span>Từ chối</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
