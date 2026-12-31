import { DEMO_MODE } from './runtime.mjs';

// Napas BIN of the banks a shop is most likely to use. Any other bank works with its 6-digit BIN.
const BANKS = {
  VCB: ['970436', 'Vietcombank'],
  BIDV: ['970418', 'BIDV'],
  CTG: ['970415', 'VietinBank'],
  AGRIBANK: ['970405', 'Agribank'],
  MB: ['970422', 'MB Bank'],
  TCB: ['970407', 'Techcombank'],
  ACB: ['970416', 'ACB'],
  VPB: ['970432', 'VPBank'],
  TPB: ['970423', 'TPBank'],
  STB: ['970403', 'Sacombank'],
};

/** Reads the shop's receiving account. Returns null when nothing is set, or when a value cannot be right. */
export function readBankAccount(env = process.env) {
  const bankKey = String(env.FITMATE_BANK || '').trim().toUpperCase();
  const accountNo = String(env.FITMATE_BANK_ACCOUNT_NO || '').replace(/\s/g, '').toUpperCase();
  const accountName = String(env.FITMATE_BANK_ACCOUNT_NAME || '').trim();
  if (!bankKey && !accountNo && !accountName) return null;
  const [bin, bankName] = BANKS[bankKey] ||
    (/^\d{6}$/.test(bankKey) ? [bankKey, Object.values(BANKS).find(([b]) => b === bankKey)?.[1] || `Ngân hàng ${bankKey}`] : []);
  if (!bin || !/^[A-Z0-9]{4,19}$/.test(accountNo) || accountName.length < 2) {
    console.warn('Bank transfer is off: check FITMATE_BANK, FITMATE_BANK_ACCOUNT_NO and FITMATE_BANK_ACCOUNT_NAME.');
    return null;
  }
  return { bin, bankName, accountNo, accountName };
}

const bankAccount = readBankAccount();
// Simulated payments mark an order as paid without any money, so they can never run outside demo mode
export const demoPayments = DEMO_MODE && process.env.FITMATE_DEMO_PAYMENTS !== '0';
/** live: a real account is set. demo: sample QR that cannot be paid. null: not offered. */
export const bankTransfer = bankAccount ? 'live' : demoPayments ? 'demo' : null;

/** CRC-16/CCITT-FALSE, the checksum at the end of every EMVCo QR. */
export function crc16(text) {
  let crc = 0xffff;
  for (const byte of Buffer.from(text, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const field = (id, value) => id + String(value.length).padStart(2, '0') + value;

/** VietQR (Napas 247) text for a transfer to an account with a fixed amount and memo. */
export function buildVietQr({ bin, accountNo, amount, memo }) {
  const body = field('00', '01') + field('01', '12') +
    field('38', field('00', 'A000000727') + field('01', field('00', bin) + field('01', accountNo)) + field('02', 'QRIBFTTA')) +
    field('53', '704') + field('54', String(amount)) + field('58', 'VN') +
    field('62', field('08', memo)) + '6304';
  return body + crc16(body);
}

/**
 * Real receiving QR codes for the demo screens, from FITMATE_DEMO_QR. They stay out of the public code repository.
 * JSON: {"VIETQR": {"bankName", "accountNo", "accountName", "qrText"}, "MOMO": {...}}. A bad entry is left out.
 */
export function readDemoQr(env = process.env) {
  if (!env.FITMATE_DEMO_QR) return {};
  let given = null;
  try { given = JSON.parse(env.FITMATE_DEMO_QR); } catch {}
  const usable = {};
  for (const key of ['VIETQR', 'MOMO']) {
    const { bankName, accountNo, accountName, qrText } = given?.[key] || {};
    const text = String(qrText || '');
    if (!bankName || !accountNo || !accountName || text.length < 20 || crc16(text.slice(0, -4)) !== text.slice(-4)) {
      if (!given || given[key]) console.warn(`FITMATE_DEMO_QR: mã ${key} không đúng nên dùng mã mẫu.`);
      continue;
    }
    usable[key] = { bankName: String(bankName), accountNo: String(accountNo), accountName: String(accountName), qrText: text };
  }
  return usable;
}

const demoQr = readDemoQr();
export const demoWalletQr = demoQr.MOMO || null;
/** The same code for every order, so the screen can show it without looking the order up. */
export const demoTransferQr = bankTransfer === 'demo' ? demoQr.VIETQR || null : null;

/** What the shopper needs to pay a bank-transfer order. Banks drop punctuation, so the memo is letters and digits only. */
export function transferDetails(order) {
  const memo = String(order.id).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const amount = Math.round(Number(order.total) || 0);
  if (bankAccount) {
    return {
      mode: 'live', amount, memo, bankName: bankAccount.bankName, accountNo: bankAccount.accountNo,
      accountName: bankAccount.accountName, qrText: buildVietQr({ ...bankAccount, amount, memo }),
    };
  }
  if (demoQr.VIETQR) return { mode: 'demo', amount, memo, ...demoQr.VIETQR };
  return {
    mode: 'demo', amount, memo, bankName: null, accountNo: null, accountName: null,
    qrText: `FITMATE - MA QR MAU, KHONG CHUYEN TIEN. Don ${order.id}: ${amount} VND`,
  };
}

export function paymentMethodLabel(method) {
  const m = String(method || 'COD').toUpperCase();
  if (m === 'VIETQR') return 'Chuyển khoản VietQR';
  if (m.includes('VNPAY')) return 'VNPAY (mô phỏng)';
  if (m.includes('MOMO')) return 'Ví MoMo (mô phỏng)';
  return 'Thanh toán khi nhận hàng (COD)';
}

export const isCashOnDelivery = (method) => String(method || 'COD').toUpperCase() === 'COD';

export function availablePaymentLabels() {
  return [
    paymentMethodLabel('COD'),
    ...(bankTransfer ? [paymentMethodLabel('VIETQR') + (bankTransfer === 'demo' ? ' (mã mẫu)' : '')] : []),
    ...(demoPayments ? [paymentMethodLabel('SANDBOX_VNPAY'), paymentMethodLabel('SANDBOX_MOMO')] : []),
  ];
}
