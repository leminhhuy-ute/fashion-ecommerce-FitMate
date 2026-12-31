import React from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { formatDateVi, formatVnd } from '../../lib/api';
import { linesToShip } from '../../lib/payments';
import type { Order } from '../../types';
import { Button, Modal } from './adminUi';

const cashToCollect = (order: Order) =>
  order.paymentStatus === 'paid' ? '0đ (khách đã trả tiền)'
    : order.paymentMethod === 'VIETQR' ? '0đ (chưa nhận được chuyển khoản, chưa gửi hàng)'
      : formatVnd(order.total);

function Slip({ order }: { order: Order }) {
  return (
    <div className="space-y-4 text-[14px] text-[#141722]">
      <div className="flex items-start justify-between gap-4 border-b-2 border-dashed border-[#141722] pb-3">
        <div>
          <p className="font-heading text-[18px] font-bold">FitMate · Phiếu gửi hàng</p>
          <p>Hotline 1900 27 27 37</p>
        </div>
        <div className="text-right">
          <p className="font-heading text-[18px] font-bold">{order.id}</p>
          <p>{formatDateVi(order.createdAt)}</p>
        </div>
      </div>
      <div>
        <p className="text-[13px] text-[#414757]">Người nhận</p>
        <p className="font-heading text-[18px] font-bold">{order.customer.name} · {order.customer.phone}</p>
        <p className="text-[15px]">{order.customer.address}</p>
        <p className="mt-1 font-semibold">
          {order.shippingSpeed === 'express_2h' ? 'GIAO GẤP TRONG 2 GIỜ' : 'Giao tiêu chuẩn'}
          {order.fulfillment && ` · ${order.fulfillment.carrier}${order.fulfillment.trackingCode ? ` · Mã vận đơn ${order.fulfillment.trackingCode}` : ''}`}
        </p>
      </div>
      <table className="w-full text-left">
        <thead><tr className="border-b border-[#141722]"><th className="py-1.5 pr-2">Sản phẩm</th><th className="px-2">Size, màu</th><th className="px-2 text-right">SL</th></tr></thead>
        <tbody>
          {linesToShip(order).map(({ item }, index) => (
            <tr key={index} className="border-b border-[#D9DDE6]">
              <td className="py-2 pr-2">{item.name}<span className="block text-[13px] text-[#414757]">{item.sku}</span></td>
              <td className="px-2 font-semibold">{item.size}, {item.color}</td>
              <td className="px-2 text-right font-bold">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {order.giftWrap && <p><strong>Gói quà:</strong> {order.giftMessage || 'không có lời nhắn'}</p>}
      {order.vatInvoice && <p><strong>Hóa đơn VAT:</strong> {order.vatInvoice.companyName}, MST {order.vatInvoice.taxId}</p>}
      {order.customerNote && <p><strong>Khách dặn:</strong> {order.customerNote}</p>}
      <p className="border-t-2 border-dashed border-[#141722] pt-3 text-[16px]">
        Người giao thu hộ: <strong className="price-num font-heading text-[20px]">{cashToCollect(order)}</strong>
      </p>
    </div>
  );
}

export function AdminPackingSlipModal({ order, onClose }: { order: Order; onClose: () => void }) {
  return (
    <>
      <Modal title="Phiếu gửi hàng" wide onClose={onClose}
        footer={<><Button onClick={onClose}>Đóng</Button><Button tone="primary" onClick={() => window.print()}><Printer className="h-4 w-4" /> In phiếu</Button></>}>
        <Slip order={order} />
      </Modal>
      {/* Printing takes this copy alone, without the page behind the dialog */}
      {createPortal(
        <div className="admin-print-sheet">
          <style>{'.admin-print-sheet{display:none}@media print{body>*:not(.admin-print-sheet){display:none!important}.admin-print-sheet{display:block;padding:12mm}}'}</style>
          <Slip order={order} />
        </div>,
        document.body
      )}
    </>
  );
}
