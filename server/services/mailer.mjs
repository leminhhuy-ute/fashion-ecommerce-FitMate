import crypto from 'node:crypto';
import { checkSqliteRateLimit, saveEmailToOutbox } from '../data/store.mjs';
import { isCashOnDelivery, paymentMethodLabel } from './payments.mjs';

// Email goes out through the shop's own Gmail (GMAIL_USER + GMAIL_APP_PASSWORD), or Resend when only RESEND_API_KEY is
// set. Without either, every email is only kept in the outbox. Settings are read on each send, because .env.local is
// loaded after this file.
const HOUR_MS = 60 * 60_000;
// Gmail stops a free account at 500 emails a day. Stay under it, and never let one address be flooded.
const DAILY_LIMIT = 400;
const HOURLY_LIMIT_PER_ADDRESS = { order: 20, account: 20, reset: 3 };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function gmailAccount() {
  const user = (process.env.GMAIL_USER || '').trim();
  // Google shows the app password in four groups, and people paste it with the spaces
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '');
  return user && pass ? { user, pass } : null;
}

const resendKey = () => (process.env.RESEND_API_KEY || '').trim();

export const canSendEmail = () => Boolean(gmailAccount() || resendKey());

let gmail = null;
async function gmailTransport(account) {
  const key = `${account.user}\n${account.pass}`;
  if (gmail?.key !== key) {
    const { default: nodemailer } = await import('nodemailer');
    // FITMATE_SMTP_URL lets the tests stand in for Gmail
    const server = process.env.FITMATE_SMTP_URL ? new URL(process.env.FITMATE_SMTP_URL) : null;
    gmail = {
      key,
      transport: nodemailer.createTransport({
        host: server?.hostname || 'smtp.gmail.com',
        port: Number(server?.port) || 465,
        secure: !server,
        auth: account,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 15_000,
        disableFileAccess: true,
        disableUrlAccess: true,
      }),
    };
  }
  return gmail.transport;
}

function explainError(error) {
  if (error.code === 'EAUTH') return 'Gmail từ chối đăng nhập. Kiểm tra GMAIL_USER và GMAIL_APP_PASSWORD (mật khẩu ứng dụng 16 ký tự).';
  if (error.code === 'ERR_MODULE_NOT_FOUND') return 'Chưa cài thư viện gửi mail. Hãy chạy npm install.';
  return error.message;
}

/** Says at start whether email works, so a wrong password shows up before a customer is waiting for an email. */
export async function reportEmailStatus() {
  const account = gmailAccount();
  if (!account) {
    console.log(resendKey() ? 'Email: gửi qua Resend' : 'Email: chưa bật (thiếu GMAIL_USER hoặc GMAIL_APP_PASSWORD)');
    return;
  }
  try {
    await (await gmailTransport(account)).verify();
    console.log('Email: sẵn sàng gửi qua Gmail');
  } catch (error) {
    console.error('Email:', explainError(error));
  }
}

async function sendLive({ to, subject, html }) {
  const account = gmailAccount();
  if (account) {
    await (await gmailTransport(account)).sendMail({
      from: { name: 'FitMate', address: account.user },
      to: { name: '', address: to },
      subject,
      html,
    });
    return 'gmail_live';
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resendKey()}` },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL || 'FitMate Store <orders@fitmate.vn>', to: [to], subject, html,
    }),
  });
  if (!res.ok) throw new Error(`Resend trả lỗi ${res.status}`);
  return 'resend_live';
}

/**
 * Sends one email and records it in the outbox. Never throws: a failed email must not undo an order.
 * `outboxHtml` replaces the recorded text when the email holds a secret, because staff can read the outbox.
 */
export async function sendEmail({ kind, orderId = null, to, subject, html, outboxHtml = html }) {
  let transport = 'fitmate_outbox';
  let status = 'delivered_sandbox';
  try {
    // @fitmate.vn belongs to the demo accounts, which have no real mailbox
    if (canSendEmail() && EMAIL_PATTERN.test(to) && !/@fitmate\.vn$/i.test(to)) {
      const withinLimit =
        checkSqliteRateLimit(`mail-${kind}:${to.toLowerCase()}`, HOURLY_LIMIT_PER_ADDRESS[kind], HOUR_MS).allowed &&
        checkSqliteRateLimit('mail-day', DAILY_LIMIT, 24 * HOUR_MS).allowed;
      if (withinLimit) {
        transport = await sendLive({ to, subject, html });
        status = 'sent_live';
      } else {
        status = 'rate_limited';
      }
    }
  } catch (error) {
    status = 'failed';
    console.error('Email not sent:', explainError(error));
  }
  try {
    return saveEmailToOutbox({ orderId, recipientEmail: to, subject, htmlBody: outboxHtml, transport, status });
  } catch (error) {
    console.error('Email not recorded:', error.message);
    return null;
  }
}

// Vercel stops a function once it has answered, unless it is told that work is still going on
const keepAlive = process.env.VERCEL === '1' ? (await import('@vercel/functions')).waitUntil : () => {};

/** Sends after the answer has left, so nobody waits for Gmail. Call it before answering. */
export function sendInBackground(emails) {
  if (emails.length) keepAlive(Promise.all(emails.map(sendEmail)));
}

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function vnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

function simpleEmail({ heading, paragraphs, button, url, footer }) {
  return `
<div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden;color:#141722;background:#FFFFFF;">
  <div style="background:#141722;color:#FFFFFF;padding:20px 24px;">
    <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;">FITMATE</div>
  </div>
  <div style="padding:22px 24px;line-height:1.6;">
    <h1 style="margin:0 0 12px;font-size:19px;">${esc(heading)}</h1>
    ${paragraphs.map((text) => `<p style="margin:0 0 12px;color:#4B5563;">${esc(text)}</p>`).join('\n    ')}
    <p style="margin:20px 0;"><a href="${esc(url)}" style="display:inline-block;background:#2F45C5;color:#FFFFFF;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:10px;">${esc(button)}</a></p>
    <p style="margin:18px 0 0;padding-top:12px;border-top:1px dashed #D4D4D8;font-size:12px;color:#6B7280;">${esc(footer)}</p>
  </div>
</div>`.trim();
}

/** News about an order: shipped, delivered, tracking code, exchange decision... */
export function orderUpdateEmail(order, { title, body }, siteUrl) {
  return {
    kind: 'order',
    to: order.customer.email,
    subject: `[FITMATE] ${title}`,
    html: simpleEmail({
      heading: title,
      paragraphs: [`Xin chào ${order.customer.name || 'Quý khách'},`, body, `Mã đơn hàng: ${order.id}`],
      button: 'Xem đơn hàng',
      url: `${siteUrl}/orders`,
      footer: 'Cần hỗ trợ, bạn trả lời email này hoặc gọi 1900 27 27 37.',
    }),
  };
}

/** News for a member that is not about an order: points, restock, commission, review reply, account changes. */
export function accountEmail(user, { title, paragraphs, button = 'Mở FitMate', link = '/account', footer }, siteUrl) {
  return {
    kind: 'account',
    to: user.email,
    subject: `[FITMATE] ${title}`,
    html: simpleEmail({
      heading: title,
      paragraphs: [`Xin chào ${user.name || 'bạn'},`, ...paragraphs],
      button,
      url: siteUrl + link,
      footer: footer || 'Bạn nhận thư này vì có tài khoản FitClub tại FitMate.',
    }),
  };
}

export function welcomeEmail(user, siteUrl) {
  return accountEmail(user, {
    title: 'Chào mừng bạn đến với FitMate',
    paragraphs: [
      'Tài khoản FitClub của bạn đã sẵn sàng.',
      'Tặng bạn mã FITCLUB50K giảm 50.000đ và 10 lượt thử đồ AI. Mã đã có sẵn ở trang thanh toán.',
      `Mã giới thiệu của bạn là ${user.referralCode}. Bạn bè nhập mã này khi mua sẽ được giảm giá, còn bạn được cộng điểm.`,
    ],
    button: 'Bắt đầu mua sắm',
    link: '/shop',
    footer: 'Nếu bạn không đăng ký tài khoản này, hãy trả lời thư để shop kiểm tra.',
  }, siteUrl);
}

export function passwordChangedEmail(user, siteUrl) {
  return accountEmail(user, {
    title: 'Mật khẩu FitMate vừa được đổi',
    paragraphs: ['Mật khẩu tài khoản của bạn vừa được đổi. Nếu chính bạn đổi thì bạn không cần làm gì thêm.'],
    button: 'Mở tài khoản',
    footer: 'Nếu bạn không đổi mật khẩu, hãy bấm "Quên mật khẩu" trên web để đặt lại ngay.',
  }, siteUrl);
}

export const RESET_MINUTES = 30;

// The link is signed with the current password hash, so it needs no storage and stops working once the password changes.
// The mail credential is mixed in because demo accounts have well-known hashes.
function signReset(user, expiresAt) {
  const key = `${user.passwordHash}|${gmailAccount()?.pass || resendKey()}`;
  return crypto.createHmac('sha256', key).update(`reset:${user.id}:${expiresAt}`).digest('base64url');
}

export function passwordResetEmail(user, siteUrl) {
  const expiresAt = Date.now() + RESET_MINUTES * 60_000;
  const token = [Buffer.from(user.id).toString('base64url'), expiresAt, signReset(user, expiresAt)].join('.');
  const build = (url) => simpleEmail({
    heading: 'Đặt lại mật khẩu FitMate',
    paragraphs: [
      `Xin chào ${user.name},`,
      `Bấm nút dưới đây để tạo mật khẩu mới. Link dùng được một lần, trong ${RESET_MINUTES} phút.`,
    ],
    button: 'Tạo mật khẩu mới',
    url,
    footer: 'Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu của bạn vẫn giữ nguyên.',
  });
  return {
    kind: 'reset',
    to: user.email,
    subject: '[FITMATE] Đặt lại mật khẩu',
    // After "#", so the token never reaches server logs or other sites
    html: build(`${siteUrl}/reset-password#token=${token}`),
    outboxHtml: build(`${siteUrl}/reset-password`),
  };
}

/** The account a reset link belongs to, or null when the link is wrong, expired or already used. */
export function findResetUser(users, token) {
  const [id, expiresAt, signature] = String(token || '').split('.');
  if (!canSendEmail() || !signature || !(Number(expiresAt) > Date.now())) return null;
  const user = users.find((entry) => entry.id === Buffer.from(id, 'base64url').toString());
  if (!user || user.locked) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(signReset(user, expiresAt));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) ? user : null;
}

export function orderConfirmationEmail(order) {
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

  const html = `
<div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden;color:#141722;background:#FFFFFF;">
  <div style="background:#141722;color:#FFFFFF;padding:20px 24px;">
    <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;">FITMATE</div>
    <div style="font-size:13px;color:#D1D5DB;margin-top:4px;">Xác nhận đơn hàng thành công · TMĐT Thời Trang 100% Trực Tuyến</div>
  </div>
  <div style="padding:22px 24px;">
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

  return {
    kind: 'order',
    orderId: order.id,
    to: String(order.customer?.email || '').trim(),
    subject: `[FITMATE] Xác nhận đơn hàng ${order.id} (${vnd(order.total)})`,
    html,
  };
}
