import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatDateVi, formatVnd } from '../../lib/api';
import type { Order } from '../../types';

interface AdminPackingSlipModalProps {
  order: Order | null;
  onClose: () => void;
}

export function AdminPackingSlipModal({ order, onClose }: AdminPackingSlipModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#141722]/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b-2 border-dashed border-[#141722] pb-4">
          <div>
            <p className="font-heading text-[20px] font-black tracking-tight text-[#141722]">
              FITMATE STORE SÀI GÒN · PHIẾU ĐÓNG GÓI &amp; VẬN ĐƠN
            </p>
            <p className="text-[12.5px] text-[#596070]">
              Kho xuất: 124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh · Hotline: 1900 8868
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng phiếu vận đơn"
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F3F4F6] cursor-pointer print:hidden"
          >
            <X className="h-4 w-4 text-[#596070]" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-[13px]">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#596070]">Người nhận hàng</p>
            <p className="font-heading text-[15px] font-extrabold text-[#141722]">{order.customer.name}</p>
            <p className="font-semibold text-[#141722]">SĐT: {order.customer.phone}</p>
            <p className="text-[#596070]">{order.customer.address}</p>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#596070]">Thông tin Vận đơn</p>
            <p className="font-mono text-[16px] font-black text-[#2F45C5]">{order.id}</p>
            <p className="text-[#141722]">
              Hình thức:{' '}
              <strong>
                {order.deliveryMethod === 'pickup'
                  ? 'Khách nhận tại Cửa hàng Q.1'
                  : order.shippingSpeed === 'express_2h'
                  ? 'HỎA TỐC 2H NỘI THÀNH TP.HCM'
                  : 'Giao hàng Tiêu chuẩn Toàn quốc'}
              </strong>
            </p>
            <p className="text-[#596070]">Ngày tạo: {formatDateVi(order.createdAt)}</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-[#F8F9FB] text-[11.5px] font-bold uppercase text-[#596070]">
              <tr>
                <th className="px-3.5 py-2.5">Mã SKU</th>
                <th className="px-3.5 py-2.5">Sản phẩm</th>
                <th className="px-3.5 py-2.5">Phân loại</th>
                <th className="px-3.5 py-2.5 text-center">SL</th>
                <th className="px-3.5 py-2.5 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {order.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="px-3.5 py-2.5 font-mono text-[12px] text-[#596070]">{it.sku}</td>
                  <td className="px-3.5 py-2.5 font-bold text-[#141722]">{it.name}</td>
                  <td className="px-3.5 py-2.5 text-[#596070]">
                    {it.color} · Size {it.size}
                  </td>
                  <td className="px-3.5 py-2.5 text-center font-extrabold text-[#141722]">{it.quantity}</td>
                  <td className="price-num px-3.5 py-2.5 text-right font-bold text-[#141722]">
                    {formatVnd(it.price * it.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(order.giftWrap || order.vatInvoice || order.customerNote) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-[12.5px] text-amber-950 space-y-1">
            {order.giftWrap && (
              <p>
                <strong>🎁 Gói quà tặng cao cấp:</strong> {order.giftMessage || 'Kèm hộp cứng & thiệp FitMate'}
              </p>
            )}
            {order.vatInvoice && (
              <p>
                <strong>🧾 Xuất Hóa đơn VAT:</strong> {order.vatInvoice.companyName} (MST: {order.vatInvoice.taxId})
              </p>
            )}
            {order.customerNote && (
              <p>
                <strong>📝 Ghi chú:</strong> {order.customerNote}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E7EB] pt-4">
          <div>
            <p className="text-[12px] font-semibold text-[#596070]">Tiền thu hộ (COD) shipper cần thu:</p>
            <p className="price-num font-heading text-[22px] font-black text-[#E53935]">
              {order.paymentStatus === 'paid' ? '0đ (ĐÃ THANH TOÁN)' : formatVnd(order.total)}
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={onClose}
              className="btn-neutral px-4 text-[13.5px] cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-primary inline-flex items-center gap-1.5 px-5 text-[13.5px] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>In phiếu vận đơn</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
