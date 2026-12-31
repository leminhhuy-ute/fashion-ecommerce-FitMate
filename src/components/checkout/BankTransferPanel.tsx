import React, { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { api, formatVnd, type TransferDetails } from '../../lib/api';
import type { Order } from '../../types';
import { DemoPaymentNote, PaymentQr, PaymentQrCard } from './PaymentQr';

export { isAwaitingTransfer } from '../../lib/payments';

interface BankTransferPanelProps {
  order: Order;
  onPaid: (order: Order) => Promise<void> | void;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

/** QR and account details for an order that is waiting for a bank transfer. */
export function BankTransferPanel({ order, onPaid, notify }: BankTransferPanelProps) {
  const [transfer, setTransfer] = useState<TransferDetails | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const phone = order.customer.phone;

  useEffect(() => {
    let active = true;
    setError('');
    const load = async (): Promise<TransferDetails> => {
      const { receiver } = await api.getDemoTransferReceiver();
      if (!receiver) return (await api.getTransferDetails(order.id, phone)).transfer;
      return { mode: 'demo', amount: order.total, memo: order.id.replace(/[^A-Za-z0-9]/g, '').toUpperCase(), ...receiver };
    };
    load().then(
      (details) => { if (active) setTransfer(details); },
      (err: Error) => { if (active) setError(err.message || 'Không tải được thông tin chuyển khoản.'); }
    );
    return () => { active = false; };
  }, [order.id, order.total, phone, attempt]);

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify(`Đã sao chép ${label}.`, 'info');
    } catch {
      notify('Trình duyệt không cho sao chép. Bạn hãy chọn và sao chép thủ công.', 'warning');
    }
  };

  const simulate = async () => {
    setBusy(true);
    try {
      const res = await api.simulateTransfer(order.id, phone);
      notify('Đã hoàn tất thanh toán cho đơn này.');
      await onPaid(res.order);
    } catch (err: any) {
      // Without a shared database another server may not know this order yet. No money moves in the demo, so let it finish
      if (transfer?.mode === 'demo' && err.status === 404) {
        notify('Đã hoàn tất thanh toán cho đơn này.');
        await onPaid({ ...order, paymentStatus: 'paid' });
        return;
      }
      notify(err.message || 'Không hoàn tất được thanh toán.', 'warning');
    } finally {
      setBusy(false);
    }
  };

  if (error) return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <p>Đơn của bạn đã được lưu, nhưng chưa tải được mã QR. {error}</p>
      <button type="button" onClick={() => setAttempt(attempt + 1)} className="btn-secondary cursor-pointer px-4 text-[14px]">Tải lại mã QR</button>
    </div>
  );
  if (!transfer) return <p role="status" className="rounded-xl border border-[#C5D5FF] bg-white p-4 text-sm">Đang tạo mã QR…</p>;

  const demo = transfer.mode === 'demo';
  const realAccount = Boolean(transfer.accountNo);
  const rows: Array<{ label: string; value: string; copyValue?: string }> = [
    ...(!realAccount ? [] : [
      { label: 'Ngân hàng', value: transfer.bankName || '' },
      { label: 'Số tài khoản', value: transfer.accountNo || '', copyValue: transfer.accountNo || '' },
      { label: 'Chủ tài khoản', value: transfer.accountName || '' },
    ]),
    { label: 'Số tiền', value: formatVnd(transfer.amount), copyValue: String(transfer.amount) },
    { label: 'Nội dung', value: transfer.memo, copyValue: transfer.memo },
  ];

  return (
    <section aria-label={`Chuyển khoản cho đơn ${order.id}`}
      className="flex flex-col items-center gap-5 rounded-xl border border-[#C5D5FF] bg-white p-4 sm:flex-row sm:items-start sm:p-5">
      {realAccount
        ? <PaymentQrCard brand="VIETCOMBANK" text={transfer.qrText} label={`Mã VietQR cho đơn ${order.id}`}
            bankName={transfer.bankName!} accountName={transfer.accountName!} accountNo={transfer.accountNo!} />
        : <PaymentQr text={transfer.qrText} label={demo ? 'Mã QR mẫu, không chuyển tiền' : `Mã VietQR cho đơn ${order.id}`} />}
      <div className="w-full min-w-0 flex-1 space-y-3">
        <div>
          <h3 className="font-heading text-[17px] font-extrabold text-[#222637]">
            {demo && !realAccount ? 'Mã QR mẫu cho bản demo' : 'Quét mã để chuyển khoản'}
          </h3>
          <p className="mt-0.5 text-[13.5px] text-[#596070]">
            {demo && realAccount
              ? 'Mở ứng dụng ngân hàng, quét mã rồi nhập số tiền và nội dung bên dưới. Xong thì bấm nút để hoàn tất đơn.'
              : demo
              ? 'Mã này không nối tới tài khoản ngân hàng nào. Bấm nút bên dưới để mô phỏng việc cửa hàng nhận được tiền.'
              : 'Mở ứng dụng ngân hàng và quét mã, số tiền và nội dung đã được điền sẵn. FitMate xác nhận sau khi kiểm tra tài khoản, rồi mới đóng gói.'}
          </p>
        </div>
        <dl className="divide-y divide-[#E4E7F1] text-[14.5px]">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 py-1.5">
              <dt className="shrink-0 text-[#596070]">{row.label}</dt>
              <dd className="flex min-w-0 items-center gap-1 font-bold text-[#222637]">
                <span className="break-all text-right">{row.value}</span>
                {row.copyValue && (
                  <button type="button" onClick={() => copy(row.label.toLowerCase(), row.copyValue!)}
                    aria-label={`Sao chép ${row.label.toLowerCase()}`}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#2F45C5] hover:bg-[#EEF3FF]">
                    <Copy className="h-4 w-4" />
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {demo && realAccount && <DemoPaymentNote />}
        {demo && (
          <button type="button" onClick={simulate} disabled={busy} className="btn-primary cursor-pointer px-5 text-[14px]">
            {busy ? 'Đang xử lý…' : realAccount ? 'Tôi đã chuyển khoản' : 'Mô phỏng đã nhận tiền'}
          </button>
        )}
      </div>
    </section>
  );
}
