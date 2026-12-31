import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, MapPin, MoreHorizontal, Phone, TriangleAlert, Zap } from 'lucide-react';
import { api, formatDateVi, formatVnd } from '../../lib/api';
import { googleMapsLink } from '../../lib/deliveryAreas';
import { printFitMateInvoice } from '../../lib/invoicePrint';
import { amountToRefund, isExchangeShipment, linesToShip, paymentMethodLabel, paymentStatusLabel } from '../../lib/payments';
import type { Order } from '../../types';
import { AdminPackingSlipModal } from './AdminPackingSlipModal';
import { AdminPickPackModal } from './AdminPickPackModal';
import { Badge, Button, ConfirmDialog, EmptyState, Field, FilterTabs, Modal, PageHead, Pager, SearchBox, errorText, matchesSearch, searchWords, inputClass, usePaged, type ConfirmRequest } from './adminUi';
import { inQueue, orderCount, orderQueue, orderStatus, type AdminData, type OrderQueue } from './adminData';

const QUEUES: Array<{ key: OrderQueue; label: string }> = [
  { key: 'todo', label: 'Cần xử lý' },
  { key: 'awaiting', label: 'Chờ chuyển khoản' },
  { key: 'call', label: 'Cần gọi khách' },
  { key: 'pack', label: 'Cần đóng gói' },
  { key: 'refund', label: 'Cần hoàn tiền' },
  { key: 'shipping', label: 'Đang giao' },
  { key: 'done', label: 'Đã giao' },
  { key: 'closed', label: 'Hủy, hoàn hàng' },
  { key: 'all', label: 'Tất cả' },
];

const transferMemo = (order: Order) => order.id.replace(/[^A-Za-z0-9]/g, '');

function RowMenu({ items }: { items: Array<{ label: string; danger?: boolean; onSelect: () => void }> }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return;
    const nodes = Array.from(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
    const index = nodes.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); nodes[(index + 1) % nodes.length]?.focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); nodes[(index - 1 + nodes.length) % nodes.length]?.focus(); }
    else if (event.key === 'Tab') setOpen(false);
  };
  return (
    <div ref={box} className="relative" onKeyDown={onKeyDown}>
      <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
        className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[#CDD2DD] bg-white px-3 text-[14.5px] font-semibold hover:border-[#141722] cursor-pointer lg:h-10">
        <MoreHorizontal className="h-5 w-5" /> Khác
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-[250px] rounded-xl border border-[#E1E4EC] bg-white p-1.5 shadow-lg">
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" tabIndex={-1}
              onClick={() => { setOpen(false); trigger.current?.focus(); item.onSelect(); }}
              className={`flex min-h-11 w-full items-center rounded-lg px-3 text-left text-[14.5px] font-medium hover:bg-[#F1F3F7] cursor-pointer lg:min-h-10 ${item.danger ? 'text-[#B42318]' : 'text-[#141722]'}`}>
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TrackingModal({ order, data, onClose }: { order: Order; data: AdminData; onClose: () => void }) {
  const [code, setCode] = useState(order.fulfillment?.trackingCode || '');
  const [busy, setBusy] = useState(false);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.setTrackingCode(order.id, code);
      await data.reload();
      data.notify(`Đã lưu mã vận đơn cho đơn ${order.id}.`);
      onClose();
    } catch (error) {
      data.notify(errorText(error, 'Chưa lưu được mã vận đơn.'), 'warning');
      setBusy(false);
    }
  };
  return (
    <Modal title="Mã vận đơn" subtitle={`Đơn ${order.id} · ${order.fulfillment?.carrier || ''}`} onClose={onClose}
      footer={<><Button onClick={onClose}>Quay lại</Button><Button tone="primary" type="submit" form="tracking-form" busy={busy} disabled={code.trim().length < 4}>Lưu mã</Button></>}>
      <form id="tracking-form" onSubmit={save}>
        <Field label="Mã do hãng vận chuyển cấp" hint="Mã này in trên phiếu gửi hàng. Khách dùng nó để theo dõi đơn.">
          {(props) => <input {...props} autoFocus value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} className={inputClass} />}
        </Field>
      </form>
    </Modal>
  );
}

function CallModal({ order, data, onClose }: { order: Order; data: AdminData; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const save = async (result: 'confirmed' | 'no_answer') => {
    setBusy(true);
    try {
      await api.recordCodCall(order.id, result);
      await data.reload();
      data.notify(result === 'confirmed' ? `Đơn ${order.id} đã chuyển sang Cần đóng gói.` : `Đã ghi lại cuộc gọi cho đơn ${order.id}.`);
      onClose();
    } catch (error) {
      data.notify(errorText(error, 'Chưa lưu được cuộc gọi.'), 'warning');
      setBusy(false);
    }
  };
  return (
    <Modal title="Gọi khách xác nhận" subtitle={`Đơn ${order.id} · ${order.customer.name}`} onClose={onClose}
      footer={<><Button busy={busy} onClick={() => save('no_answer')}>Khách không nghe máy</Button><Button tone="primary" busy={busy} onClick={() => save('confirmed')}>Khách đồng ý nhận</Button></>}>
      <div className="space-y-3 text-[15px]">
        <a href={`tel:${order.customer.phone.replace(/\s/g, '')}`} className="inline-flex min-h-11 items-center gap-2 text-[19px] font-bold text-[#2F45C5] hover:underline">
          <Phone className="h-5 w-5" aria-hidden /> {order.customer.phone}
        </a>
        <p>Bạn đọc lại cho khách: {order.items.map((item) => `${item.quantity} ${item.name}, size ${item.size}`).join('; ')}. Tổng tiền thu khi giao là <strong>{formatVnd(order.total)}</strong>.</p>
        <p>Giao tới: {order.customer.address}</p>
        <p className="text-[#5C6274]">Khách không muốn nhận nữa thì đóng khung này và chọn Hủy đơn ở nút Khác.</p>
      </div>
    </Modal>
  );
}

export function AdminOrdersTab({ data }: { data: AdminData }) {
  const { orders, analytics, notify, reload } = data;
  const [params, setParams] = useSearchParams();
  const requested = params.get('loc') as OrderQueue | null;
  const queue: OrderQueue = QUEUES.some((entry) => entry.key === requested) ? requested! : 'todo';
  const search = params.get('tim') || '';
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [packing, setPacking] = useState<Order | null>(null);
  const [calling, setCalling] = useState<Order | null>(null);
  const [tracking, setTracking] = useState<Order | null>(null);
  const [slip, setSlip] = useState<Order | null>(null);

  const setParam = (key: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });

  // A search looks through every order: the person on the phone does not know which list theirs is in
  const words = searchWords(search);
  const phoneDigits = search.replace(/\D/g, '');
  const list = orders
    .filter((order) => {
      if (!words.length) return inQueue(order, queue);
      const text = `${order.id} ${order.customer.name} ${order.customer.address} ${order.items.map((item) => item.name).join(' ')}`;
      return matchesSearch(text, words) || (phoneDigits.length >= 4 && order.customer.phone.replace(/\D/g, '').includes(phoneDigits));
    })
    .sort((a, b) => {
      const urgent = Number(b.shippingSpeed === 'express_2h') - Number(a.shippingSpeed === 'express_2h');
      // Work queues: the customer who has waited longest comes first
      if (!words.length && ['todo', 'call', 'pack', 'awaiting', 'refund'].includes(queue)) return urgent || a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  const { page, pages, setPage, visible } = usePaged(list, 20, `${queue}|${search}`);

  const patchOrder = async (order: Order, patch: Record<string, string | boolean>, message: string) => {
    await api.updateOrder(order.id, patch);
    await reload();
    notify(message);
  };

  const actionsFor = (order: Order) => {
    const stage = orderQueue(order);
    const prepaid = order.paymentMethod !== 'COD' && order.paymentStatus === 'paid';
    const primary = {
      awaiting: { label: 'Đã nhận được tiền', run: () => setConfirm({
        title: 'Đã nhận được tiền?',
        body: <>Hãy kiểm tra tài khoản ngân hàng có <strong>{formatVnd(order.total)}</strong> với nội dung <strong>{transferMemo(order)}</strong>. Sau bước này đơn chuyển sang “Cần đóng gói”.</>,
        confirmLabel: 'Đã nhận được tiền',
        action: () => patchOrder(order, { paymentStatus: 'paid' }, `Đơn ${order.id} đã nhận tiền, có thể đóng gói.`),
      }) },
      call: { label: 'Đã gọi khách', run: () => setCalling(order) },
      pack: { label: 'Kiểm và đóng gói', run: () => setPacking(order) },
      shipping: { label: 'Khách đã nhận hàng', run: () => setConfirm({
        title: 'Khách đã nhận hàng?',
        body: order.paymentStatus === 'pending'
          ? <>Đơn {order.id} sẽ thành “Đã giao xong” và ghi nhận đã thu <strong>{formatVnd(order.total)}</strong> tiền mặt. Bước này không quay lại được.</>
          : <>Đơn {order.id} sẽ thành “Đã giao xong”{isExchangeShipment(order) ? '' : ' và khách được cộng điểm'}. Bước này không quay lại được.</>,
        confirmLabel: 'Khách đã nhận hàng',
        action: () => patchOrder(order, { status: 'delivered' }, `Đơn ${order.id} đã giao xong.`),
      }) },
      refund: { label: 'Đã hoàn tiền', run: () => setConfirm({
        title: 'Đã chuyển trả tiền cho khách?',
        body: <>Chỉ xác nhận sau khi đã chuyển lại <strong>{formatVnd(amountToRefund(order))}</strong> cho {order.customer.name}{order.exchangeRequest?.refundAccount ? <>, tài khoản <strong>{order.exchangeRequest.refundAccount}</strong></> : ''}. Trang này không tự chuyển tiền.</>,
        confirmLabel: 'Đã hoàn tiền',
        action: () => patchOrder(order, order.refundDue ? { refundDone: true } : { paymentStatus: 'refunded' }, `Đã ghi nhận hoàn tiền đơn ${order.id}.`),
      }) },
      done: null,
      closed: null,
    }[stage];
    const menu: Array<{ label: string; danger?: boolean; onSelect: () => void }> = [
      { label: 'In phiếu gửi hàng', onSelect: () => setSlip(order) },
      { label: 'In hóa đơn', onSelect: () => printFitMateInvoice(order) },
    ];
    if (stage === 'shipping' && order.fulfillment) menu.unshift({ label: order.fulfillment.trackingCode ? 'Sửa mã vận đơn' : 'Nhập mã vận đơn', onSelect: () => setTracking(order) });
    if (stage === 'shipping') menu.push({ label: 'Giao không thành công', danger: true, onSelect: () => setConfirm({
      title: 'Hàng bị trả về kho?',
      body: <>{isExchangeShipment(order) ? 'Khách không nhận size đổi.' : `Đơn ${order.id} sẽ thành “Đã hoàn hàng”.`} {linesToShip(order).reduce((sum, { item }) => sum + item.quantity, 0)} món được cộng lại vào kho. Chỉ xác nhận khi hàng đã về tới kho. Bước này không quay lại được.{prepaid && ' Khách đã trả tiền trước, hãy liên hệ để hoàn tiền.'}</>,
      confirmLabel: 'Hàng đã về kho', danger: true,
      action: () => patchOrder(order, { status: 'returned' }, `Đơn ${order.id} đã hoàn hàng, kho đã cộng lại.`),
    }) });
    if (stage === 'awaiting' || stage === 'call' || (stage === 'pack' && !isExchangeShipment(order))) menu.push({ label: 'Hủy đơn', danger: true, onSelect: () => setConfirm({
      title: `Hủy đơn ${order.id}?`,
      body: <>Hàng được cộng lại vào kho và khách nhận thông báo hủy. Đơn đã hủy không mở lại được.{prepaid && <> Khách đã trả <strong>{formatVnd(order.total)}</strong>, nên đơn sẽ chuyển sang “Cần hoàn tiền”.</>}</>,
      confirmLabel: 'Hủy đơn', danger: true,
      action: () => patchOrder(order, { status: 'cancelled' }, `Đã hủy đơn ${order.id}.`),
    }) });
    return { primary, menu };
  };

  return (
    <div className="space-y-4">
      <PageHead title="Đơn hàng">
        <Button onClick={() => api.downloadAdminCsv('orders').then(() => notify('Đã tải danh sách đơn hàng.')).catch((error) => notify(errorText(error, 'Chưa tải được tệp.'), 'warning'))}>
          <Download className="h-4 w-4" /> Tải file Excel
        </Button>
      </PageHead>
      <SearchBox value={search} onChange={(value) => setParam('tim', value)} placeholder="Tìm mã đơn, tên hoặc số điện thoại" />
      {words.length ? (
        <p className="text-[14.5px] text-[#5C6274]" role="status">Tìm thấy {list.length} đơn trong tất cả đơn hàng.</p>
      ) : (
        <FilterTabs label="Lọc đơn hàng" value={queue} onChange={(key) => setParam('loc', key === 'todo' ? '' : key)}
          options={QUEUES.map((entry) => ({ ...entry, count: orderCount(orders, entry.key) }))
            .filter((entry) => entry.key !== 'refund' || entry.count > 0 || queue === 'refund')} />
      )}

      {list.length === 0 && (
        <EmptyState title={words.length ? 'Không tìm thấy đơn nào' : queue === 'todo' ? 'Không có đơn nào cần xử lý' : 'Chưa có đơn nào ở mục này'}
          action={queue !== 'all' && !words.length ? <Button onClick={() => setParam('loc', 'all')}>Xem tất cả đơn</Button> : undefined}>
          {words.length ? 'Thử nhập mã đơn hoặc 4 số cuối điện thoại của khách.' : queue === 'todo' ? 'Đơn mới sẽ tự hiện ở đây.' : undefined}
        </EmptyState>
      )}

      <ul className="space-y-3">
        {visible.map((order) => {
          const status = orderStatus(order);
          const { primary, menu } = actionsFor(order);
          const risk = order.codRisk || analytics.codRiskSummary?.byOrder?.[order.id];
          const stage = orderQueue(order);
          const beforeShipping = stage === 'awaiting' || stage === 'call' || stage === 'pack';
          return (
            <li key={order.id} className="rounded-xl border border-[#E1E4EC] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h2 className="font-heading text-[16px] font-bold">{order.id}</h2>
                <Badge tone={status.tone}>{status.label}</Badge>
                {order.shippingSpeed === 'express_2h' && stage !== 'done' && stage !== 'closed' && <Badge tone="red"><Zap className="h-3.5 w-3.5" aria-hidden /> Giao gấp 2 giờ</Badge>}
                <span className="text-[14px] text-[#5C6274]">{formatDateVi(order.createdAt)}</span>
              </div>

              <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                <ul className="space-y-2.5">
                  {order.items.map((item, index) => (
                    <li key={index} className="flex items-center gap-3">
                      <img src={item.image} alt="" className="h-16 w-12 shrink-0 rounded-md bg-[#F1F3F7] object-cover" />
                      <div className="min-w-0 text-[14.5px]">
                        <p className="font-medium leading-snug">{item.name}</p>
                        <p className="mt-0.5 font-semibold">Size {item.size} · {item.color} · <span className={item.quantity > 1 ? 'rounded bg-[#FEF0C7] px-1' : ''}>{item.quantity} cái</span>{item.returned ? ' · Khách đã trả' : ''}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="space-y-1 text-[14.5px] text-[#414757]">
                  <p className="flex flex-wrap items-center gap-x-3 text-[#141722]">
                    <strong>{order.customer.name}</strong>
                    <a href={`tel:${order.customer.phone.replace(/\s/g, '')}`} className="inline-flex min-h-8 items-center gap-1 font-semibold text-[#2F45C5] hover:underline">
                      <Phone className="h-4 w-4" aria-hidden /> {order.customer.phone}
                    </a>
                  </p>
                  <p>{order.customer.address}</p>
                  {order.delivery?.location && (
                    <a href={googleMapsLink(order.delivery.location)} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 font-semibold text-[#2F45C5] hover:underline">
                      <MapPin className="h-4 w-4" aria-hidden /> Xem vị trí khách ghim
                    </a>
                  )}
                  <p className="pt-1"><strong className="price-num font-heading text-[17px] text-[#141722]">{formatVnd(order.total)}</strong> · {amountToRefund(order) ? <strong className="text-[#B42318]">cần hoàn {formatVnd(amountToRefund(order))}</strong> : paymentStatusLabel(order)}</p>
                  <p>{paymentMethodLabel(order.paymentMethod)}</p>
                  {stage === 'awaiting' && <p>Nội dung chuyển khoản: <strong className="text-[#141722]">{transferMemo(order)}</strong></p>}
                  {order.fulfillment && <p>{order.fulfillment.carrier}{order.fulfillment.trackingCode ? `: ${order.fulfillment.trackingCode}` : ', chưa có mã vận đơn'}</p>}
                </div>
              </div>

              {(order.customerNote || order.giftWrap || order.exchangeRequest || (risk && risk.level !== 'low' && beforeShipping) || order.codCall) && (
                <ul className="mt-3 space-y-1 rounded-lg bg-[#FFF8E6] px-3 py-2.5 text-[14.5px] text-[#4A2F07]">
                  {risk && risk.level !== 'low' && beforeShipping && <li className="flex gap-2"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span><strong>{order.codCall?.result === 'confirmed' ? 'Khách đã đồng ý nhận qua điện thoại.' : 'Gọi khách trước khi gửi.'}</strong> {risk.reason.split(' — ')[0]}</span></li>}
                  {order.codCall?.result === 'no_answer' && <li><strong>Đã gọi {order.codCall.attempts} lần, khách chưa nghe máy.</strong> Lần gần nhất {formatDateVi(order.codCall.at)}, người gọi: {order.codCall.by}.{order.codCall.attempts >= 3 && ' Bạn có thể hủy đơn ở nút Khác.'}</li>}
                  {order.customerNote && <li><strong>Khách dặn:</strong> {order.customerNote}</li>}
                  {order.giftWrap && <li><strong>Gói quà.</strong> {order.giftMessage ? `Lời nhắn: “${order.giftMessage}”` : 'Không có lời nhắn.'}</li>}
                  {order.exchangeRequest && <li><strong>Khách xin {order.exchangeRequest.targetSize ? `đổi sang size ${order.exchangeRequest.targetSize}` : 'trả hàng'}:</strong> {order.exchangeRequest.reason}. {order.exchangeRequest.status === 'approved' ? 'Đã đồng ý.' : order.exchangeRequest.status === 'rejected' ? 'Đã từ chối.' : 'Duyệt ở mục Đổi trả.'}</li>}
                </ul>
              )}

              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#EEF0F4] pt-3">
                <RowMenu items={menu} />
                {primary && <Button tone="primary" onClick={primary.run} className="flex-1 sm:flex-none">{primary.label}</Button>}
              </div>
            </li>
          );
        })}
      </ul>
      <Pager page={page} pages={pages} onChange={(next) => { setPage(next); window.scrollTo({ top: 0 }); }} />

      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
      {packing && <AdminPickPackModal order={packing} risk={analytics.codRiskSummary?.byOrder?.[packing.id]} onClose={() => setPacking(null)} onCompleted={reload} notify={notify} />}
      {calling && <CallModal order={calling} data={data} onClose={() => setCalling(null)} />}
      {tracking && <TrackingModal order={tracking} data={data} onClose={() => setTracking(null)} />}
      {slip && <AdminPackingSlipModal order={slip} onClose={() => setSlip(null)} />}
    </div>
  );
}
