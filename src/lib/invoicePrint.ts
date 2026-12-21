import { formatVnd, formatDateVi } from './api';

const ORDER_STATUS_LABELS: Record<string, string> = {
  confirmed: 'Đã xác nhận',
  packing: 'Đang đóng gói',
  shipping: 'Đang giao hàng',
  delivered: 'Đã giao',
  returned: 'Đã đổi / trả',
  cancelled: 'Đã hủy',
};

function paymentMethodLabel(method?: string) {
  const m = String(method || '').toUpperCase();
  if (m.includes('MOMO')) return 'Ví MoMo';
  if (m.includes('VNPAY')) return 'VNPay';
  if (m === 'VIETQR' || m === 'BANK_QR') return 'Chuyển khoản VietQR';
  return 'Thanh toán khi nhận hàng (COD)';
}

export function printFitMateInvoice(order: any) {
  if (!order) return;
  const esc = (v: any) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const itemsHtml = (order.items || [])
    .map(
      (it: any, idx: number) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E7EB;text-align:center;">${idx + 1}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E7EB;">
          <div style="font-weight:700;color:#141722;">${esc(it.name)}</div>
          <div style="font-size:12px;color:#6B7280;">Size: ${esc(it.size)} · Màu: ${esc(it.color || 'Tiêu chuẩn')}</div>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E7EB;text-align:center;">${Number(it.quantity || 1)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E7EB;text-align:right;">${esc(formatVnd(it.price))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E7EB;text-align:right;font-weight:700;">${esc(
          formatVnd((it.price || 0) * (it.quantity || 1))
        )}</td>
      </tr>`
    )
    .join('');

  const subtotal = (order.items || []).reduce((s: number, i: any) => s + (i.price || 0) * (i.quantity || 1), 0);
  const discount = Math.max(0, Number(order.discount || 0));
  const shippingFee = Number(order.shippingFee || 0);
  const total = Number(order.total || Math.max(0, subtotal - discount + shippingFee));

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Hóa đơn FITMATE — ${esc(order.id)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', -apple-system, sans-serif; color: #141722; margin: 0; padding: 32px; background: #fff; }
    .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; padding: 32px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #141722; padding-bottom: 18px; margin-bottom: 22px; }
    .brand { font-size: 24px; font-weight: 800; letter-spacing: 0.06em; color: #141722; }
    .sub { font-size: 12px; color: #5C6274; margin-top: 4px; line-height: 1.5; }
    .inv-meta { text-align: right; font-size: 13px; }
    .inv-code { font-size: 16px; font-weight: 800; color: #2F45C5; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 22px; font-size: 13px; background: #F8F9FB; padding: 14px 16px; border-radius: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #141722; color: #fff; padding: 10px 8px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
    .totals { margin-top: 18px; margin-left: auto; width: 320px; font-size: 13.5px; }
    .totals-row { display: flex; justify-content: space-between; padding: 5px 0; }
    .totals-final { border-top: 2px solid #141722; margin-top: 6px; padding-top: 10px; font-size: 16px; font-weight: 800; color: #2F45C5; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px dashed #D4D4D8; font-size: 12px; color: #5C6274; display: flex; justify-content: space-between; }
    .no-print { margin-top: 20px; text-align: center; }
    .btn { background: #2F45C5; color: #fff; border: none; padding: 10px 22px; border-radius: 999px; font-weight: 700; cursor: pointer; font-size: 13px; }
    @media print { body { padding: 0; } .sheet { border: none; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">FITMATE</div>
        <div class="sub">
          TMĐT Thời Trang D2C 100% Trực Tuyến · Kho vận Online TP. Hồ Chí Minh<br/>
          Hotline CSKH: 1900 27 27 37 · Website: fitmate.vn
        </div>
      </div>
      <div class="inv-meta">
        <div style="font-weight:700;text-transform:uppercase;color:#6B7280;font-size:11px;">Phiếu Đơn Hàng / Hóa Đơn Bán Lẻ</div>
        <div class="inv-code">${esc(order.id)}</div>
        <div style="margin-top:4px;color:#4B5563;">Ngày đặt: ${esc(formatDateVi(order.createdAt))}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6B7280;margin-bottom:4px;">Khách hàng</div>
        <div style="font-weight:700;">${esc(order.customer?.name || 'Khách FITMATE')}</div>
        <div>SĐT: ${esc(order.customer?.phone || '')}</div>
        <div>Địa chỉ: ${esc(order.customer?.address || '')}</div>
      </div>
      <div>
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6B7280;margin-bottom:4px;">Thanh toán & Giao nhận</div>
        <div>Phương thức: <strong>${esc(paymentMethodLabel(order.paymentMethod))}</strong></div>
        <div>Trạng thái: <strong>${esc(ORDER_STATUS_LABELS[order.status] || order.status)}</strong></div>
        <div>Bảo hành đổi size: <strong>15 ngày tận nơi</strong></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:42px;text-align:center;">STT</th>
          <th>Sản phẩm FITMATE</th>
          <th style="width:58px;text-align:center;">SL</th>
          <th style="width:115px;text-align:right;">Đơn giá</th>
          <th style="width:125px;text-align:right;">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Tạm tính</span><span>${esc(formatVnd(subtotal))}</span></div>
      ${discount > 0 ? `<div class="totals-row" style="color:#059669;"><span>Giảm giá / Voucher</span><span>-${esc(formatVnd(discount))}</span></div>` : ''}
      <div class="totals-row"><span>Phí vận chuyển</span><span>${shippingFee === 0 ? 'Miễn phí' : esc(formatVnd(shippingFee))}</span></div>
      <div class="totals-row totals-final"><span>Tổng thanh toán</span><span>${esc(formatVnd(total))}</span></div>
    </div>

    <div class="footer">
      <span>Cảm ơn bạn đã tin chọn thời trang chuẩn phom FITMATE!</span>
      <span>Đổi size miễn phí tận nhà trong 15 ngày · TMĐT Online FITMATE</span>
    </div>

    <div class="no-print">
      <button class="btn" onclick="window.print()">In / Lưu Hóa Đơn PDF</button>
    </div>
  </div>
</body>
</html>`;

  const w = window.open('', '_blank', 'width=860,height=920');
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
}
