import React, { useState } from 'react';
import { api, formatDateVi, formatVnd } from '../../lib/api';
import { PAYOUT_STATUS } from '../../lib/affiliate';
import { Badge, Button, Field, inputClass } from '../admin/adminUi';
import type { AffiliateBank, AffiliateView } from '../../types';

export type RunAffiliate = (work: () => Promise<AffiliateView>, message: string) => Promise<boolean>;
export const card = 'rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6';
export const EMPTY_BANK: AffiliateBank = { bankName: '', accountNo: '', accountName: '' };
const BANKS = ['Vietcombank', 'BIDV', 'VietinBank', 'Agribank', 'MB Bank', 'Techcombank', 'ACB', 'VPBank', 'TPBank', 'Sacombank'];

export function BankFields({ bank, onChange }: { bank: AffiliateBank; onChange: (bank: AffiliateBank) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Ngân hàng nhận tiền">{(props) => (
        <select {...props} required value={bank.bankName} onChange={(event) => onChange({ ...bank, bankName: event.target.value })} className={inputClass}>
          <option value="">Chọn ngân hàng</option>
          {BANKS.map((name) => <option key={name}>{name}</option>)}
        </select>
      )}</Field>
      <Field label="Số tài khoản">{(props) => <input {...props} required inputMode="numeric" value={bank.accountNo} onChange={(event) => onChange({ ...bank, accountNo: event.target.value.replace(/\D/g, '').slice(0, 19) })} className={`${inputClass} price-num`} />}</Field>
      <Field label="Tên chủ tài khoản">{(props) => <input {...props} required maxLength={80} value={bank.accountName} onChange={(event) => onChange({ ...bank, accountName: event.target.value })} className={`${inputClass} uppercase`} />}</Field>
    </div>
  );
}

export function Payments({ view, run, busy }: { view: AffiliateView; run: RunAffiliate; busy: boolean }) {
  const { settings, partner, summary, payouts = [] } = view;
  const [bank, setBank] = useState<AffiliateBank | null>(null);
  if (!partner || !summary) return null;
  const waiting = payouts.some((payout) => payout.status === 'requested');
  const canWithdraw = partner.status === 'active' && !waiting && summary.available > 0 && summary.available >= settings.minPayout;
  const note = waiting ? 'Yêu cầu trước đang chờ FitMate chuyển tiền.'
    : summary.available < 0 ? 'Một đơn đã trả hoa hồng vừa bị hoàn, khoản này sẽ trừ vào hoa hồng tiếp theo.'
    : settings.minPayout > 0 ? `Rút từ ${formatVnd(settings.minPayout)} trở lên.` : '';
  return (
    <>
      <section className={`${card} space-y-4`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[14px] text-[#596070]">Hoa hồng rút được</p>
            <p className="price-num font-heading text-[32px] font-extrabold leading-tight">{formatVnd(summary.available)}</p>
            <p className="text-[13.5px] text-[#596070]">{note}</p>
          </div>
          <button type="button" disabled={!canWithdraw || busy} onClick={() => run(api.requestAffiliatePayout, 'Đã gửi yêu cầu rút tiền.')} className="btn-primary cursor-pointer text-[14px]">Yêu cầu rút tiền</button>
        </div>
        <div className="border-t border-[#EAECF0] pt-3 text-[14.5px]">
          {bank ? (
            <form className="space-y-4" onSubmit={async (event) => {
              event.preventDefault();
              if (await run(() => api.updateAffiliateBank(bank), 'Đã lưu tài khoản nhận tiền.')) setBank(null);
            }}>
              <BankFields bank={bank} onChange={setBank} />
              <div className="flex gap-2"><Button tone="primary" type="submit" busy={busy}>Lưu</Button><Button onClick={() => setBank(null)}>Quay lại</Button></div>
            </form>
          ) : (
            <p className="flex flex-wrap items-center gap-x-2 text-[#414757]">
              Tiền chuyển về {partner.bank.bankName}, số {partner.bank.accountNo}, {partner.bank.accountName}.
              <button type="button" onClick={() => setBank(partner.bank)} className="min-h-11 cursor-pointer font-semibold text-[#2F45C5] hover:underline">Đổi tài khoản</button>
            </p>
          )}
        </div>
      </section>
      <section className={card}>
        <h2 className="font-heading text-[18px] font-extrabold">Các lần rút tiền</h2>
        {payouts.length ? (
          <ul className="mt-2 divide-y divide-[#EAECF0]">
            {payouts.map((payout) => (
              <li key={payout.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-[14px]">
                <div className="min-w-0 flex-1 basis-[220px]">
                  <p className="price-num"><strong>{formatVnd(payout.net)}</strong>{payout.tax > 0 && <span className="text-[#596070]"> ({formatVnd(payout.amount)} trừ thuế {formatVnd(payout.tax)})</span>}</p>
                  <p className="text-[13.5px] text-[#596070]">{formatDateVi(payout.createdAt)}{payout.note && `. ${payout.status === 'paid' ? 'Mã giao dịch' : 'Lý do'}: ${payout.note}`}</p>
                </div>
                <Badge tone={PAYOUT_STATUS[payout.status].tone}>{PAYOUT_STATUS[payout.status].label}</Badge>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-[14px] text-[#596070]">Bạn chưa rút lần nào.</p>}
      </section>
    </>
  );
}
