import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Copy, CreditCard, QrCode, ShieldCheck, X } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';

const viteEnv = ((import.meta as any).env || {}) as Record<string, string | undefined>;
const ENV_BANK_ID = (viteEnv.VITE_VIETQR_BANK_ID || '').trim();
const ENV_ACCOUNT_NO = (viteEnv.VITE_VIETQR_ACCOUNT_NO || '').trim();
const HAS_EXPLICIT_VIETQR = Boolean(ENV_BANK_ID && ENV_ACCOUNT_NO);

/** Deterministic crisp SVG QR matrix for VNPay / MoMo Sandbox checkout */
function SimulatedVietQrSvg({ seedText, brandColor }: { seedText: string; brandColor: string }) {
  const size = 21;
  const hash = Array.from(seedText).reduce((acc, ch, i) => (acc * 31 + ch.charCodeAt(0) + i) >>> 0, 2166136261);
  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const cells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        const border = lr === 0 || lr === 6 || lc === 0 || lc === 6;
        const inner = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
        if (border || inner) cells.push({ r, c });
      } else {
        const bit = ((hash ^ ((r * 37 + c * 17 + r * c) * 2654435761)) >>> ((r + c) % 16)) & 1;
        if (bit === 1) cells.push({ r, c });
      }
    }
  }

  return (
    <svg viewBox="0 0 21 21" className="h-44 w-44 rounded-xl bg-white p-2.5 shadow-sm border border-[#E5E7EB]">
      <rect x="0" y="0" width="21" height="21" fill="#ffffff" />
      {cells.map((cell, idx) => (
        <rect
          key={idx}
          x={cell.c}
          y={cell.r}
          width="0.92"
          height="0.92"
          rx="0.12"
          fill={isFinder(cell.r, cell.c) ? brandColor : '#141722'}
        />
      ))}
    </svg>
  );
}

interface SandboxPaymentGatewayModalProps {
  open: boolean;
  paymentMethod: 'SANDBOX_VNPAY' | 'SANDBOX_MOMO';
  amount: number;
  transferMemo: string;
  submittingOrder: boolean;
  onClose: () => void;
  onSuccess: (transactionRef: string) => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function SandboxPaymentGatewayModal({
  open,
  paymentMethod,
  amount,
  transferMemo,
  submittingOrder,
  onClose,
  onSuccess,
  notify,
}: SandboxPaymentGatewayModalProps) {
  const provider = paymentMethod === 'SANDBOX_MOMO' ? 'MOMO' : 'VNPAY';
  const [gatewayMode, setGatewayMode] = useState<'qr' | 'card'>('qr');
  const [sessionId, setSessionId] = useState<string>('');
  const [testCreds, setTestCreds] = useState<{ bank: string; cardNo: string; holder: string; otp: string }>({
    bank: 'NCB (VNPay Sandbox)',
    cardNo: '9704198526191432198',
    holder: 'NGUYEN VAN A',
    otp: '123456',
  });
  const [cardNo, setCardNo] = useState('9704198526191432198');
  const [otpInput, setOtpInput] = useState('123456');
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [initBusy, setInitBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setSecondsLeft(300);
    setGatewayError(null);
    setOtpInput('123456');
    setInitBusy(true);
    api
      .initSandboxPayment({
        provider,
        amount: Math.max(1000, Math.round(amount)),
        orderMemo: transferMemo,
      })
      .then((res) => {
        if (!active) return;
        setSessionId(res.sessionId);
        if (res.testCredentials) {
          setTestCreds(res.testCredentials);
          setCardNo(res.testCredentials.cardNo);
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setGatewayError(err.message || 'Không thể khởi tạo phiên thanh toán Sandbox.');
      })
      .finally(() => {
        if (active) setInitBusy(false);
      });

    return () => {
      active = false;
    };
  }, [open, provider, amount, transferMemo]);

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [open]);

  if (!open) return null;

  const handleConfirmVerify = async () => {
    if (!sessionId) {
      setGatewayError('Phiên thanh toán chưa sẵn sàng, vui lòng thử lại.');
      return;
    }
    setGatewayError(null);
    setVerifying(true);
    try {
      const verifyRes = await api.verifySandboxPayment({
        sessionId,
        otp: otpInput.trim(),
        cardNo: gatewayMode === 'card' ? cardNo.trim() : undefined,
      });
      await onSuccess(verifyRes.transactionRef);
    } catch (err: any) {
      setGatewayError(err.message || 'Xác thực OTP Sandbox thất bại.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141722]/70 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-3.5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-center text-[10.5px] font-extrabold uppercase tracking-wider text-amber-900">
            MÔI TRƯỜNG SANDBOX MÔ PHỎNG — KHÔNG CHUYỂN TIỀN THẬT
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4F5F7] text-[#596070] hover:text-[#141722] cursor-pointer"
            aria-label="Đóng cổng thanh toán Sandbox"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="text-center space-y-1">
          <span
            className={`inline-block rounded-full px-3 py-1 text-[11.5px] font-extrabold uppercase tracking-wider ${
              provider === 'MOMO' ? 'bg-pink-100 text-pink-800' : 'bg-[#EEF3FF] text-[#2F45C5]'
            }`}
          >
            {provider === 'MOMO' ? 'MoMo Wallet Sandbox Gateway' : 'VNPay / VietQR Sandbox Gateway'}
          </span>
          <h3 className="font-heading text-[19px] font-extrabold text-[#222637]">
            Xác thực giao dịch {provider} Sandbox
          </h3>
          <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#596070]">
            <Clock className="h-3.5 w-3.5 text-amber-600" />
            <span>
              Phiên hết hạn sau {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            </span>
            {sessionId && <span className="font-mono text-[#2F45C5]">· {sessionId}</span>}
          </p>
        </div>

        {/* Toggle QR vs Test Card */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F4F5F7] p-1 text-[12.5px] font-bold">
          <button
            type="button"
            onClick={() => setGatewayMode('qr')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition cursor-pointer ${
              gatewayMode === 'qr' ? 'bg-white text-[#141722] shadow-2xs' : 'text-[#596070]'
            }`}
          >
            <QrCode className="h-4 w-4" />
            <span>Mã QR Sandbox</span>
          </button>
          <button
            type="button"
            onClick={() => setGatewayMode('card')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition cursor-pointer ${
              gatewayMode === 'card' ? 'bg-white text-[#141722] shadow-2xs' : 'text-[#596070]'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>Thẻ Test OTP</span>
          </button>
        </div>

        <div className="flex flex-col items-center rounded-2xl bg-[#F8FAFF] border border-[#DCE5FF] p-4 space-y-3">
          {gatewayMode === 'qr' ? (
            HAS_EXPLICIT_VIETQR && provider === 'VNPAY' ? (
              <div className="flex flex-col items-center gap-1.5">
                <img
                  src={`https://img.vietqr.io/image/${encodeURIComponent(ENV_BANK_ID)}-${encodeURIComponent(
                    ENV_ACCOUNT_NO
                  )}-compact2.png?amount=${Math.max(1000, Math.round(amount))}&addInfo=${encodeURIComponent(
                    transferMemo
                  )}&accountName=FITMATE%20VIETNAM`}
                  alt={`Mã VietQR ${transferMemo}`}
                  className="h-48 w-48 rounded-xl border border-[#DCE5FF] bg-white object-contain p-1.5 shadow-xs"
                />
                <span className="text-[11px] font-semibold text-[#4658CF]">
                  VietQR ({ENV_BANK_ID} · {ENV_ACCOUNT_NO})
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <SimulatedVietQrSvg
                  seedText={`${sessionId || paymentMethod}:${amount}:${transferMemo}`}
                  brandColor={provider === 'MOMO' ? '#A50064' : '#2F45C5'}
                />
                <span className="text-[11px] font-semibold text-[#4658CF]">
                  QR Sandbox Nội bộ (Không nối tới tài khoản ngân hàng thật)
                </span>
              </div>
            )
          ) : (
            <div className="w-full space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between rounded-xl bg-white border border-[#DCE5FF] px-3 py-2">
                <div>
                  <p className="font-bold text-[#141722]">{testCreds.bank}</p>
                  <p className="font-mono text-[11.5px] text-[#596070]">
                    {testCreds.cardNo} · {testCreds.holder}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCardNo(testCreds.cardNo);
                    setOtpInput(testCreds.otp);
                    notify('Đã điền thẻ Test & OTP chuẩn 123456', 'info');
                  }}
                  className="rounded-lg bg-[#EEF3FF] px-2.5 py-1 text-[11px] font-bold text-[#2F45C5] hover:bg-[#DCE5FF] cursor-pointer"
                >
                  Điền thẻ Test
                </button>
              </div>
              <div>
                <label className="text-[11.5px] font-bold text-[#141722]">Số thẻ Test Sandbox</label>
                <input
                  value={cardNo}
                  onChange={(e) => setCardNo(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 font-mono text-[13px]"
                />
              </div>
            </div>
          )}

          {/* OTP Verification Input (123456 succeeds, 000000 simulates failure) */}
          <div className="w-full space-y-1.5 border-t border-[#E4E7F1] pt-3 text-[12.5px]">
            <div className="flex items-center justify-between">
              <label className="font-bold text-[#141722]">Mã OTP xác thực Sandbox</label>
              <span className="text-[11px] text-[#596070]">
                Thành công: <strong className="text-emerald-700 font-mono">123456</strong> · Giả lập lỗi:{' '}
                <strong className="text-red-600 font-mono">000000</strong>
              </span>
            </div>
            <input
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              placeholder="Nhập 123456"
              className="h-10 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-center font-mono text-[15px] font-extrabold tracking-[0.25em] text-[#141722] focus:border-[#2F45C5] focus:outline-none"
            />
          </div>

          <div className="w-full space-y-1.5 text-[13px] pt-2 border-t border-[#E4E7F1]">
            <div className="flex justify-between">
              <span className="text-[#5A6075]">Đơn vị thụ hưởng:</span>
              <strong className="text-[#222637]">FITMATE SANDBOX</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5A6075]">Số tiền thanh toán:</span>
              <strong className="price-num text-[16px] text-[#4658CF]">{formatVnd(amount)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#5A6075]">Nội dung CK:</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(transferMemo).catch(() => {});
                  notify(`Đã sao chép nội dung: ${transferMemo}`, 'info');
                }}
                className="inline-flex items-center gap-1 font-bold text-[#222637] hover:text-[#4658CF] cursor-pointer"
              >
                <span>{transferMemo}</span>
                <Copy className="h-3.5 w-3.5 text-[#4658CF]" />
              </button>
            </div>
          </div>
        </div>

        {gatewayError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-semibold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{gatewayError}</span>
          </div>
        )}

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-neutral flex-1 text-[13.5px] cursor-pointer"
          >
            Đổi phương thức
          </button>
          <button
            type="button"
            disabled={initBusy || verifying || submittingOrder}
            onClick={handleConfirmVerify}
            className="btn-primary flex-2 inline-flex items-center justify-center gap-1.5 text-[14px] cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {verifying || submittingOrder ? 'Đang xác thực...' : 'Xác nhận thanh toán Sandbox'}
            </span>
          </button>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#6B7280]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>Giao dịch được ghi nhận mã đối soát Transaction Ref trực tiếp vào SQLite</span>
        </p>
      </div>
    </div>
  );
}
