import { saveEmailToOutbox } from '../data/store.mjs';
import { isCashOnDelivery, paymentMethodLabel } from './payments.mjs';

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function vnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

export async function sendOrderConfirmationEmail(order) {
  const recipientEmail = String(order?.customer?.email || 'khachhang@fitmate.vn').trim();
  const subject = `[FITMATE] Xác nhận đơn hàng ${order.id} (${vnd(order.total)})`;
  const isPaid = order.paymentStatus === 'paid';
  const rowsHtml = (order.items || [])
    .map(
      (it) => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #E5E7EB;">
            <strong>${esc(it.name)}</strong><br/>
            <span style="font-size:12px;color:#5C6274;">Size ${esc(it.size)} · Màu ${esc(it.color || 'Tiêu chuẩn')}</span>
          </td>
          <td style="padding:8px 10px;border-bottom:1px solid #E5E7EB;text-align:center;">${Number(it.quantity || 1)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #E5E7EB;text-align:right;font-weight:700;">${esc(
            vnd((it.price || 0) * (it.quantity || 1))
          )}</td>
        </tr>`
    )
    .join('');

  const htmlBody = `
<div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden;color:#141722;background:#FFFFFF;">
  <div style="background:#141722;color:#FFFFFF;padding:20px 24px;">
    <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;">FITMATE</div>
    <div style="font-size:13px;color:#D1D5DB;margin-top:4px;">Xác nhận đơn hàng thành công · TMĐT Thời Trang 100% Trực Tuyến</div>
  </div>
  <div style="padding:22px 24px;space-y:14px;">
    <p style="margin:0 0 10px;">Xin chào <strong>${esc(order.customer?.name || 'Quý khách')}</strong>,</p>
    <p style="margin:0 0 14px;color:#4B5563;line-height:1.6;">
      Cảm ơn bạn đã đặt mua trang phục chuẩn phom tại <strong>FITMATE</strong>. Đơn hàng <strong>${esc(order.id)}</strong> của bạn đã được hệ thống ghi nhận${
        order.transactionRef ? ` (Mã giao dịch: <strong>${esc(order.transactionRef)}</strong>)` : ''
      }.
    </p>
    <div style="background:#F8F9FB;border:1px solid #E5E7EB;border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px;line-height:1.6;">
      <div><strong>Người nhận:</strong> ${esc(order.customer?.name)} · ${esc(order.customer?.phone)}</div>
      <div><strong>Địa chỉ:</strong> ${esc(order.customer?.address)}</div>
      <div><strong>Thanh toán:</strong> ${esc(paymentMethodLabel(order.paymentMethod))} — <strong style="color:${
        isPaid ? '#059669' : '#B45309'
      };">${isPaid ? 'Đã thanh toán' : isCashOnDelivery(order.paymentMethod) ? 'Trả tiền khi nhận hàng' : 'Chờ chuyển khoản'}</strong></div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:14px;">
      <thead>
        <tr style="background:#F4F5F7;color:#374151;">
          <th style="padding:8px 10px;text-align:left;">Sản phẩm</th>
          <th style="padding:8px 10px;text-align:center;">SL</th>
          <th style="padding:8px 10px;text-align:right;">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div style="text-align:right;font-size:14px;line-height:1.7;">
      ${order.discount > 0 ? `<div style="color:#059669;">Giảm giá: -${esc(vnd(order.discount))}</div>` : ''}
      <div>Phí vận chuyển: ${order.shippingFee === 0 ? 'Miễn phí' : esc(vnd(order.shippingFee))}</div>
      <div style="font-size:17px;font-weight:800;color:#2F45C5;margin-top:4px;">Tổng cộng: ${esc(vnd(order.total))}</div>
    </div>
    <p style="margin:18px 0 0;padding-top:12px;border-top:1px dashed #D4D4D8;font-size:12px;color:#6B7280;">
      Hỗ trợ đổi size/màu tận nơi trên toàn quốc trong 15 ngày · Hotline CSKH: 1900 27 27 37 · Kho vận Online FITMATE TP.HCM (100% Bán hàng trực tuyến).
    </p>
  </div>
</div>`.trim();

  let transport = 'fitmate_outbox';
  let status = 'delivered_sandbox';

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'FitMate Store <orders@fitmate.vn>',
          to: [recipientEmail],
          subject,
          html: htmlBody,
        }),
      });
      if (res.ok) {
        transport = 'resend_live';
        status = 'sent_live';
      }
    } catch {
      // Fallback safely to local SQLite outbox
    }
  }

  return saveEmailToOutbox({
    orderId: order.id,
    recipientEmail,
    subject,
    htmlBody,
    transport,
    status,
  });
}
