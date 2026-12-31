import React, { useState } from 'react';
import { Check, TriangleAlert } from 'lucide-react';
import { api } from '../../lib/api';
import { isExchangeShipment, linesToShip } from '../../lib/payments';
import type { Order } from '../../types';
import { Button, Field, Modal, errorText, inputClass, type Notify } from './adminUi';

const CARRIERS = [
  { value: 'GHN', label: 'Giao Hàng Nhanh (GHN)' },
  { value: 'GHTK', label: 'Giao Hàng Tiết Kiệm (GHTK)' },
  { value: 'ViettelPost', label: 'Viettel Post' },
  { value: 'Ahamove 2H', label: 'Ahamove, giao trong 2 giờ' },
];

export function AdminPickPackModal({ order, risk, onClose, onCompleted, notify }: {
  order: Order;
  risk?: Order['codRisk'];
  onClose: () => void;
  onCompleted: () => Promise<void>;
  notify: Notify;
}) {
  const keys = linesToShip(order).map(({ item, index }) => `${index}:${item.productId}:${item.size}`);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [carrier, setCarrier] = useState(order.shippingSpeed === 'express_2h' ? 'Ahamove 2H' : 'GHN');
  const [trackingCode, setTrackingCode] = useState('');
  const [busy, setBusy] = useState(false);
  const left = keys.length - checked.size;
  const warning = risk || order.codRisk;

  const toggle = (key: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (left) return;
    setBusy(true);
    try {
      await api.packAndShipOrder(order.id, { verifiedKeys: keys, carrier, trackingCode: trackingCode.trim() || undefined });
      await onCompleted();
      notify(`Đơn ${order.id} đã chuyển sang Đang giao.`);
      onClose();
    } catch (error) {
      notify(errorText(error, 'Chưa lưu được. Vui lòng thử lại.'), 'warning');
      setBusy(false);
    }
  };

  return (
    <Modal title="Kiểm và đóng gói" subtitle={`Đơn ${order.id} · ${order.customer.name}`} onClose={onClose} locked
      footer={
        <>
          <Button onClick={onClose}>Quay lại</Button>
          <Button tone="primary" type="submit" form="pack-form" busy={busy} disabled={left > 0}>
            {left ? `Còn ${left} món chưa kiểm` : 'Đã giao cho hãng vận chuyển'}
          </Button>
        </>
      }>
      <form id="pack-form" onSubmit={submit} className="space-y-5">
        {warning && warning.level !== 'low' && order.codCall?.result !== 'confirmed' && (
          <p className="flex gap-2 rounded-lg bg-[#FFF8E6] px-3 py-2.5 text-[14.5px] text-[#4A2F07]">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span><strong>Nên gọi khách trước khi gửi.</strong> {warning.reason}</span>
          </p>
        )}
        {isExchangeShipment(order) && (
          <p className="rounded-lg bg-[#EEF3FF] px-3 py-2.5 text-[14.5px]"><strong>Đơn đổi size.</strong> Chỉ gửi size mới bên dưới. Nhờ shipper thu lại size cũ khi giao.</p>
        )}
        <fieldset>
          <legend className="mb-2 text-[15px] font-semibold">Cầm từng món, so đúng màu và size rồi bấm chọn</legend>
          <div className="space-y-2">
            {linesToShip(order).map(({ item }, index) => {
              const on = checked.has(keys[index]);
              return (
                <label key={keys[index]} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-2.5 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-[#2F45C5]/40 ${on ? 'border-[#0B7A43] bg-[#F0FAF4]' : 'border-[#E1E4EC] hover:border-[#9AA1B2]'}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(keys[index])} className="sr-only" />
                  <img src={item.image} alt="" className="h-20 w-15 shrink-0 rounded-lg bg-[#F1F3F7] object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] leading-snug text-[#414757]">{item.name}</span>
                    <span className="mt-1 block font-heading text-[17px] font-bold">Size {item.size} · {item.color}</span>
                    <span className="block text-[14px] text-[#414757]">Lấy <strong className={item.quantity > 1 ? 'rounded bg-[#FEF0C7] px-1 text-[15px]' : ''}>{item.quantity} cái</strong> · Mã {item.sku}</span>
                  </span>
                  <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-[#0B7A43] bg-[#0B7A43] text-white' : 'border-[#9AA1B2]'}`}>
                    {on && <Check className="h-5 w-5" />}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {(order.customerNote || order.giftWrap) && (
          <p className="rounded-lg bg-[#F1F3F7] px-3 py-2.5 text-[14.5px]">
            {order.giftWrap && <><strong>Gói quà.</strong> {order.giftMessage && `Lời nhắn: “${order.giftMessage}” `}</>}
            {order.customerNote && <><strong>Khách dặn:</strong> {order.customerNote}</>}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Hãng vận chuyển">
            {(props) => (
              <select {...props} value={carrier} onChange={(event) => setCarrier(event.target.value)} className={inputClass}>
                {CARRIERS.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
              </select>
            )}
          </Field>
          <Field label="Mã vận đơn" hint="Hãng cấp khi nhận hàng. Chưa có thì để trống, nhập sau cũng được.">
            {(props) => <input {...props} value={trackingCode} onChange={(event) => setTrackingCode(event.target.value.toUpperCase())} className={inputClass} autoComplete="off" />}
          </Field>
        </div>
      </form>
    </Modal>
  );
}
