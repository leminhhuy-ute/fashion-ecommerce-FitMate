import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  FileText,
  Mail,
  Package,
  Printer,
  RotateCcw,
  Shirt,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { api, formatDateVi, formatVnd } from '../../lib/api';
import { printFitMateInvoice } from '../../lib/invoicePrint';
import { isExchangeShipment, paymentMethodLabel, paymentStatusLabel } from '../../lib/payments';
import { useApp } from '../../context/AppContext';
import { BankTransferPanel, isAwaitingTransfer } from './BankTransferPanel';
import type { Order, Product, User } from '../../types';

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  confirmed: { label: 'Đã xác nhận', color: 'text-amber-800 bg-amber-50 border-amber-200' },
  packing: { label: 'Đang đóng gói', color: 'text-[#141722] bg-[#F3F4F6] border-[#D1D5DB]' },
  shipping: { label: 'Đang giao hàng', color: 'text-sky-800 bg-sky-50 border-sky-200' },
  delivered: { label: 'Đã giao hoàn tất', color: 'text-emerald-800 bg-emerald-50 border-emerald-200' },
  returned: { label: 'Đã trả hàng', color: 'text-amber-900 bg-amber-50 border-amber-300' },
  cancelled: { label: 'Đã hủy đơn', color: 'text-red-700 bg-red-50 border-red-200' },
};

const EXCHANGE_WINDOW_MS = 15 * 24 * 60 * 60 * 1000;

/** Same rule as the server: only a delivered order, within 15 days of ordering, with no request still open. */
function canExchange(order: Order) {
  return order.status === 'delivered' && order.exchangeRequest?.status !== 'pending' &&
    Date.now() - new Date(order.createdAt).getTime() <= EXCHANGE_WINDOW_MS && order.items.some((item) => !item.returned);
}

/** Before packing the shopper can still cancel or change the address. An exchange parcel was already delivered once. */
const canChange = (order: Order) => order.status === 'confirmed' && !isExchangeShipment(order);

const TOO_SMALL = 'Mặc hơi chật';
const TOO_BIG = 'Mặc hơi rộng';
const EXCHANGE_REASONS = [TOO_SMALL, TOO_BIG, 'Shop giao nhầm size'];
const RETURN_REASONS = ['Không còn nhu cầu, hàng còn nguyên tem mác', 'Hàng lỗi hoặc rách', 'Shop giao nhầm mẫu', 'Màu hoặc chất vải khác hình'];

function exchangeSizes(item: Order['items'][number], products: Product[]) {
  const product = products.find((entry) => entry.id === item.productId);
  const option = product?.colorOptions?.find((entry) => (item.colorSlug ? entry.slug === item.colorSlug : entry.label === item.color));
  return (option?.variants?.length ? option.variants : product?.variants) || [];
}

/** The next size up or down from the one bought, skipping sizes that are sold out. */
function suggestedSize(item: Order['items'][number], products: Product[], reason: string) {
  const sizes = exchangeSizes(item, products);
  const at = sizes.findIndex((variant) => variant.size === item.size);
  const up = sizes.slice(at + 1).find((variant) => variant.stock >= item.quantity)?.size;
  const down = sizes.slice(0, Math.max(0, at)).reverse().find((variant) => variant.stock >= item.quantity)?.size;
  return (reason === TOO_BIG ? down || up : up || down) || '';
}

function ExchangeForm({ order, products, busy, onSend, onClose }: {
  order: Order;
  products: Product[];
  busy: boolean;
  onSend: (payload: { reason: string; targetSize: string; itemIndex: number; refundAccount?: string }) => void;
  onClose: () => void;
}) {
  const lines = order.items.map((item, index) => ({ item, index })).filter(({ item }) => !item.returned);
  const [itemIndex, setItemIndex] = useState(lines[0]?.index ?? 0);
  const [kind, setKind] = useState<'exchange' | 'return'>('exchange');
  const [reason, setReason] = useState(EXCHANGE_REASONS[0]);
  const [picked, setPicked] = useState('');
  const [refundAccount, setRefundAccount] = useState('');
  const [error, setError] = useState('');
  const item = order.items[itemIndex];
  const sizes = exchangeSizes(item, products).filter((variant) => variant.size !== item.size);
  const targetSize = picked || suggestedSize(item, products, reason);
  const chooseKind = (next: 'exchange' | 'return') => {
    setKind(next);
    setReason(next === 'exchange' ? EXCHANGE_REASONS[0] : RETURN_REASONS[0]);
    setError('');
  };
  const field = 'mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[14px]';
  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      if (kind === 'exchange' && !targetSize) { setError('Các size khác đang hết hàng. Bạn có thể chọn trả hàng.'); return; }
      if (kind === 'return' && refundAccount.trim().length < 8) { setError('Hãy nhập ngân hàng, số tài khoản và tên chủ tài khoản để shop hoàn tiền.'); return; }
      onSend({ reason, itemIndex, targetSize: kind === 'exchange' ? targetSize : '', ...(kind === 'return' ? { refundAccount: refundAccount.trim() } : {}) });
    }}>
      <div role="group" aria-label="Bạn muốn" className="flex gap-2">
        {([['exchange', 'Đổi size'], ['return', 'Trả hàng, hoàn tiền']] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => chooseKind(key)}
            className="min-h-11 rounded-xl border border-[#D1D5DB] bg-white px-4 text-[14px] font-semibold text-[#141722] cursor-pointer aria-pressed:border-[#2F45C5] aria-pressed:bg-[#EEF3FF] aria-pressed:text-[#2F45C5]">{label}</button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {lines.length > 1 && (
          <label className="text-[13px] font-bold text-[#141722] sm:col-span-2">Sản phẩm
            <select value={itemIndex} onChange={(event) => { setItemIndex(Number(event.target.value)); setPicked(''); }} className={field}>
              {lines.map(({ item: line, index }) => (
                <option key={index} value={index}>{line.name} · {line.color ? `${line.color} · ` : ''}Size {line.size} × {line.quantity}</option>
              ))}
            </select>
          </label>
        )}
        <label className="text-[13px] font-bold text-[#141722]">Lý do
          <select value={reason} onChange={(event) => { setReason(event.target.value); setPicked(''); }} className={field}>
            {(kind === 'exchange' ? EXCHANGE_REASONS : RETURN_REASONS).map((entry) => <option key={entry}>{entry}</option>)}
          </select>
        </label>
        {kind === 'exchange' ? (
          <label className="text-[13px] font-bold text-[#141722]">Đổi từ size {item.size} sang
            <select value={targetSize} onChange={(event) => setPicked(event.target.value)} className={field}>
              {!targetSize && <option value="">Không còn size khác</option>}
              {sizes.map((variant) => (
                <option key={variant.size} value={variant.size} disabled={variant.stock < item.quantity}>Size {variant.size}{variant.stock < item.quantity ? ' (hết hàng)' : ''}</option>
              ))}
            </select>
          </label>
        ) : (
          <label className="text-[13px] font-bold text-[#141722]">Tài khoản nhận tiền hoàn
            <input value={refundAccount} onChange={(event) => { setRefundAccount(event.target.value); setError(''); }} maxLength={120} autoComplete="off"
              placeholder="Ngân hàng, số tài khoản, tên chủ" className={field} />
          </label>
        )}
      </div>
      {error && <p role="alert" className="text-[13.5px] font-medium text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary h-11 px-5 text-[13.5px] cursor-pointer">{busy ? 'Đang gửi...' : 'Gửi yêu cầu'}</button>
        <button type="button" onClick={onClose} className="h-11 rounded-xl border border-[#D1D5DB] bg-white px-4 text-[13.5px] font-semibold text-[#596070] cursor-pointer">Đóng</button>
      </div>
    </form>
  );
}

function ExchangeNote({ order }: { order: Order }) {
  const request = order.exchangeRequest!;
  const wish = request.targetSize ? `đổi sang size ${request.targetSize}` : 'trả hàng';
  const look = request.status === 'approved' ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
    : request.status === 'rejected' ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50/70 text-amber-950';
  return (
    <div className={`rounded-xl border px-3.5 py-2.5 text-[13.5px] ${look}`}>
      <strong>
        {request.status === 'approved' ? `Shop đã đồng ý cho bạn ${wish}.` : request.status === 'rejected' ? `Yêu cầu ${wish} không được duyệt.` : `Đang chờ shop duyệt yêu cầu ${wish}.`}
      </strong>{' '}
      {request.status === 'approved' && isExchangeShipment(order) ? 'Shop đang gửi size mới, bạn đưa lại size cũ cho shipper khi nhận hàng.'
        : request.status === 'approved' || request.status === 'rejected' ? request.staffNote : `Lý do: ${request.reason}.`}
      {Boolean(order.refundDue) && ` Bạn sẽ được hoàn ${formatVnd(order.refundDue!)}.`}
      {!order.refundDue && Boolean(order.refundedAmount) && ` Đã hoàn ${formatVnd(order.refundedAmount!)}.`}
    </div>
  );
}

function OrderTrackingStepper({ status }: { status: string; deliveryMethod?: string }) {
  if (status === 'cancelled') {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-[12.5px] font-medium text-red-800">
        <X className="h-4 w-4 shrink-0 text-red-600" />
        <span>Đơn hàng <strong>đã được hủy</strong>. Điểm và mã giảm giá đã dùng được hoàn lại.</span>
      </div>
    );
  }

  if (status === 'returned') {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-[12.5px] font-medium text-amber-950">
        <RotateCcw className="h-4 w-4 shrink-0 text-amber-700" />
        <span>Đơn hàng <strong>đã được trả lại</strong> cho shop.</span>
      </div>
    );
  }

  const steps = [
    { key: 'confirmed', label: 'Đã xác nhận', icon: CheckCircle2 },
    { key: 'packing', label: 'Đang đóng gói', icon: Package },
    { key: 'shipping', label: 'Đang giao hàng', icon: Truck },
    { key: 'delivered', label: 'Giao hoàn tất', icon: Star },
  ];

  const activeIndex = Math.max(
    0,
    steps.findIndex((s) => s.key === status)
  );
  const allCompleted = status === 'delivered';

  return (
    <div className="rounded-xl border border-[#EAECF0] bg-[#FAFAFB] px-3.5 py-3">
      <div className="flex items-center justify-between">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const reached = idx <= activeIndex;
          const isCurrent = idx === activeIndex && !allCompleted;
          return (
            <React.Fragment key={step.key}>
              <div className="flex flex-col items-center gap-1.5 text-center min-w-[64px] sm:min-w-[88px]">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition ${
                    allCompleted
                      ? 'bg-emerald-600 text-white'
                      : reached
                      ? 'bg-[#141722] text-white'
                      : 'border border-[#D1D5DB] bg-white text-[#9CA3AF]'
                  } ${isCurrent ? 'ring-4 ring-[#141722]/10' : ''}`}
                >
                  {reached && (idx < activeIndex || allCompleted) ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
                  )}
                </div>
                <span
                  className={`text-[11px] sm:text-[11.5px] leading-tight ${
                    reached ? 'font-bold text-[#141722]' : 'font-medium text-[#8A90A6]'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`h-[2px] flex-1 mx-1 sm:mx-2 rounded-full transition-colors ${
                    idx < activeIndex ? (allCompleted ? 'bg-emerald-500' : 'bg-[#141722]') : 'bg-[#E5E7EB]'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

interface OrderTrackingSectionProps {
  user: User | null;
  orders: Order[];
  placedOrder: Order | null;
  setPlacedOrder: React.Dispatch<React.SetStateAction<Order | null>>;
  openAuthModal: (mode: 'login' | 'register') => void;
  refreshAll: () => Promise<void>;
  handleAddOrderToCloset: (orderId: string) => Promise<void>;
  handleFitFeedback: (orderId: string, fit: 'tight' | 'perfect' | 'loose') => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
  externalEmailPreview?: {
    id: string;
    orderId: string;
    recipientEmail: string;
    subject: string;
    htmlBody: string;
    transport: string;
    status: string;
    createdAt: string;
  } | null;
  onClearExternalEmailPreview?: () => void;
  /** Right after ordering: show that order alone, without the lookup form */
  onlyPlacedOrder?: boolean;
}

export function OrderTrackingSection({
  user,
  orders,
  placedOrder,
  setPlacedOrder,
  openAuthModal,
  refreshAll,
  handleAddOrderToCloset,
  handleFitFeedback,
  notify,
  externalEmailPreview,
  onClearExternalEmailPreview,
  onlyPlacedOrder = false,
}: OrderTrackingSectionProps) {
  const { products } = useApp();
  const [orderLookup, setOrderLookup] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [guestLookupOrders, setGuestLookupOrders] = useState<Order[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const [emailModal, setEmailModal] = useState<{
    id: string;
    orderId: string;
    recipientEmail: string;
    subject: string;
    htmlBody: string;
    transport: string;
    status: string;
    createdAt: string;
  } | null>(null);
  const [emailLoadingId, setEmailLoadingId] = useState<string | null>(null);

  const [activeActionOrder, setActiveActionOrder] = useState<{
    id: string;
    mode: 'cancel' | 'exchange' | 'update_address';
  } | null>(null);
  const [actionReason, setActionReason] = useState<string>('Đặt nhầm size, muốn đặt lại');
  const [actionNewAddr, setActionNewAddr] = useState<string>('');
  const [actionBusy, setActionBusy] = useState(false);

  const handleGuestLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = orderLookup.trim();
    const phone = lookupPhone.replace(/\D+/g, '');
    if (q.length < 6 || phone.length < 9) {
      setLookupError('Vui lòng nhập cả Mã đơn hàng (VD: FM-261124-001) và Số điện thoại đã dùng khi đặt đơn.');
      return;
    }
    setLookingUp(true);
    setLookupError(null);
    try {
      const res = await api.lookupOrders(q, phone);
      setGuestLookupOrders(res.orders || []);
      if (!res.orders?.length) {
        setLookupError('Không tìm thấy đơn hàng khớp với Mã đơn và Số điện thoại này. Vui lòng kiểm tra lại.');
      }
    } catch (err: any) {
      setLookupError(err.message || 'Không thể tra cứu đơn hàng lúc này.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleOpenEmailConfirmation = async (ord: Order) => {
    setEmailLoadingId(ord.id);
    try {
      const res = await api.getOrderConfirmationEmail(ord.id, ord.customer.phone);
      setEmailModal(res.email);
    } catch (err: any) {
      notify(err.message || 'Chưa có email xác nhận cho đơn hàng này.', 'info');
    } finally {
      setEmailLoadingId(null);
    }
  };

  const activeEmailPreview = emailModal || externalEmailPreview || null;

  return (
    <>
      <div className="space-y-4">
        {!onlyPlacedOrder && <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-[22px] font-extrabold text-[#222637]">
              <Package className="h-5 w-5 text-[#4658CF]" />
              {user
                ? user.role === 'admin'
                  ? `Quản lý đơn hàng toàn hệ thống (${orders.length})`
                  : `Đơn hàng của ${user.name} (${orders.length})`
                : 'Tra cứu trạng thái đơn hàng'}
            </h2>
            {!user && (
              <p className="mt-0.5 text-[13.5px] text-[#5A6075]">
                Vì lý do bảo mật thông tin khách hàng, vui lòng nhập Mã đơn (VD: <strong>FM-261124-001</strong>) và Số điện thoại đã dùng khi đặt đơn để tra cứu, hoặc{' '}
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="font-bold text-[#4658CF] hover:underline cursor-pointer"
                >
                  đăng nhập FitClub
                </button>{' '}
                để xem toàn bộ lịch sử mua sắm của bạn.
              </p>
            )}
          </div>

          {user ? (
            <input
              value={orderLookup}
              onChange={(e) => setOrderLookup(e.target.value)}
              placeholder="Lọc theo mã đơn (FM-...) hoặc SĐT..."
              className="h-10 w-full sm:w-72 rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[13.5px] text-[#222637] focus:border-[#4658CF] focus:outline-none"
            />
          ) : (
            <form onSubmit={handleGuestLookupSubmit} className="flex w-full flex-wrap sm:w-auto sm:flex-nowrap gap-2">
              <input
                value={orderLookup}
                onChange={(e) => {
                  setOrderLookup(e.target.value);
                  setLookupError(null);
                }}
                aria-label="Mã đơn hàng"
                placeholder="Mã đơn FM-..."
                className="h-11 flex-1 min-w-[150px] sm:w-48 rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[14px] text-[#222637] focus:border-[#4658CF] focus:outline-none"
              />
              <input
                value={lookupPhone}
                onChange={(e) => {
                  setLookupPhone(e.target.value);
                  setLookupError(null);
                }}
                type="tel"
                inputMode="tel"
                aria-label="Số điện thoại đặt hàng"
                placeholder="SĐT đặt hàng"
                className="h-11 flex-1 min-w-[130px] sm:w-40 rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[14px] text-[#222637] focus:border-[#4658CF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={lookingUp}
                className="btn-primary px-5 text-[13.5px] cursor-pointer shrink-0"
              >
                {lookingUp ? 'Đang tìm...' : 'Tra cứu'}
              </button>
            </form>
          )}
        </div>}

        {lookupError && !user && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] font-medium text-amber-950">
            {lookupError}
          </div>
        )}

        <div className="space-y-4">
          {(onlyPlacedOrder ? (placedOrder ? [placedOrder] : []) : user
            ? orders.filter((ord) => {
                const q = orderLookup.trim().toLowerCase();
                if (!q) return true;
                return `${ord.id} ${ord.customer.phone} ${ord.customer.name}`.toLowerCase().includes(q);
              })
            : [
                ...(placedOrder ? [placedOrder] : []),
                ...guestLookupOrders.filter((g) => g.id !== placedOrder?.id),
              ]
          ).map((ord) => {
            const st = STATUS_MAP[ord.status] || STATUS_MAP.confirmed;
            return (
              <div key={ord.id} className="rounded-2xl border border-[#E4E7F1] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7F1] pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-[15.5px] font-extrabold text-[#222637]">{ord.id}</span>
                      <span className={`rounded-lg border px-2.5 py-0.5 text-[12px] font-semibold ${st.color}`}>
                        {isExchangeShipment(ord) ? 'Đang gửi size đổi' : st.label}
                      </span>
                      {ord.shippingSpeed === 'express_2h' && (
                        <span className="rounded-lg bg-[#EEF3FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4658CF]">
                          Giao hỏa tốc 2H
                        </span>
                      )}
                      {ord.transactionRef && (
                        <span className="rounded-lg bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                          Ref: {ord.transactionRef}
                        </span>
                      )}
                      {ord.fulfillment?.trackingCode && (
                        <span className="rounded-lg bg-[#141722] px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                          ✓ {ord.fulfillment.carrier}: {ord.fulfillment.trackingCode}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[13px] text-[#5A6075]">
                      {ord.customer.name} · {ord.customer.phone} · {formatDateVi(ord.createdAt)}
                    </p>
                    <p className="text-[12px] text-[#8A90A6]">{ord.customer.address}</p>
                  </div>
                  <div className="text-right space-y-1.5">
                    <span className="price-num font-heading text-[18px] font-extrabold text-[#141722] block">
                      {formatVnd(ord.total)}
                    </span>
                    <p className="text-[12px] text-[#596070]">
                      {paymentMethodLabel(ord.paymentMethod)} ·{' '}
                      {paymentStatusLabel(ord)}
                    </p>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={emailLoadingId === ord.id}
                        onClick={() => handleOpenEmailConfirmation(ord)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5FF] bg-[#F8FAFF] px-2.5 py-1 text-[11.5px] font-bold text-[#2F45C5] hover:bg-[#EEF3FF] transition cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>{emailLoadingId === ord.id ? 'Đang mở...' : 'Xem Email xác nhận'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => printFitMateInvoice(ord)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D1D5DB] bg-[#FAFAFB] px-2.5 py-1 text-[11.5px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>In / Lưu Hóa Đơn PDF</span>
                      </button>
                    </div>
                  </div>
                </div>

                {isAwaitingTransfer(ord) && ord.id !== placedOrder?.id && (user?.role !== 'admin' && user?.role !== 'staff') && (
                  <BankTransferPanel order={ord} notify={notify} onPaid={async (paid) => {
                    setGuestLookupOrders((prev) => prev.map((g) => (g.id === paid.id ? paid : g)));
                    await refreshAll();
                  }} />
                )}

                {/* Visual 4-Stage Order Tracking Timeline */}
                <OrderTrackingStepper status={ord.status} deliveryMethod={ord.deliveryMethod} />

                <div className="flex flex-wrap gap-2.5">
                  {ord.items.map((it, idx) => (
                    <div
                      key={`${ord.id}-${idx}`}
                      className="flex items-center gap-2.5 rounded-xl border border-[#E4E7F1] bg-[#FAFAFC] px-3 py-2 text-[13px]"
                    >
                      <img src={it.image} alt={it.name} className="h-10 w-8 rounded object-cover bg-white" />
                      <div>
                        <p className="font-semibold text-[#222637]">{it.name}</p>
                        <p className="text-[12px] text-[#5A6075]">
                          Size {it.size} × {it.quantity} · {formatVnd(it.price)}{it.returned ? ' · Đã trả lại' : ''}
                        </p>
                        {ord.status === 'delivered' && user?.id && ord.userId === user.id && !it.returned && (
                          <Link to={`/product/${it.productId}#viet-danh-gia`} className="inline-flex min-h-8 items-center text-[13px] font-semibold text-[#2F45C5] hover:underline">Viết đánh giá</Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {ord.exchangeRequest && <ExchangeNote order={ord} />}
                {ord.customerNote && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[13.5px] text-amber-950">
                    <strong>{ord.status === 'cancelled' ? 'Lý do hủy:' : 'Ghi chú đơn hàng:'}</strong> {ord.customerNote}
                  </div>
                )}

                {/* Self-Service Customer Order Actions (Cancel / Address Change / 15-Day Size Exchange) */}
                {(canChange(ord) || canExchange(ord)) && (
                  <div className="space-y-3 border-t border-[#EAECF0] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[#596070]">
                        Bạn có thể:
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {canChange(ord) && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveActionOrder(
                                  activeActionOrder?.id === ord.id && activeActionOrder.mode === 'update_address'
                                    ? null
                                    : { id: ord.id, mode: 'update_address' }
                                );
                                setActionNewAddr(ord.customer.address);
                                setActionReason('');
                              }}
                              className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                            >
                              Đổi địa chỉ
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveActionOrder(
                                  activeActionOrder?.id === ord.id && activeActionOrder.mode === 'cancel'
                                    ? null
                                    : { id: ord.id, mode: 'cancel' }
                                );
                                setActionReason('Đặt nhầm size, muốn đặt lại mẫu khác');
                              }}
                              className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-1.5 text-[12px] font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                            >
                              Hủy đơn hàng
                            </button>
                          </>
                        )}

                        {canExchange(ord) && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveActionOrder(
                              activeActionOrder?.id === ord.id && activeActionOrder.mode === 'exchange'
                                ? null
                                : { id: ord.id, mode: 'exchange' }
                            );
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-[#FAFAFB] px-3 py-1.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Đổi size hoặc trả hàng</span>
                        </button>
                        )}
                      </div>
                    </div>

                    {activeActionOrder?.id === ord.id && (
                      <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 space-y-3">
                        {activeActionOrder.mode === 'cancel' && (
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 items-end">
                            <div className="sm:col-span-2">
                              <label className="text-[12px] font-bold text-[#141722]">Lý do hủy đơn hàng</label>
                              <select
                                value={actionReason}
                                onChange={(e) => setActionReason(e.target.value)}
                                className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                              >
                                <option value="Đặt nhầm size, muốn đặt lại mẫu khác">Đặt nhầm size, muốn đặt lại mẫu khác</option>
                                <option value="Muốn áp thêm mã giảm giá FitClub">Muốn áp thêm mã giảm giá FitClub</option>
                                <option value="Thay đổi kế hoạch mua sắm">Thay đổi kế hoạch mua sắm</option>
                              </select>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={async () => {
                                  setActionBusy(true);
                                  try {
                                    const res = await api.customerOrderAction(ord.id, {
                                      action: 'cancel',
                                      reason: actionReason,
                                      phone: ord.customer.phone,
                                    });
                                    if (placedOrder?.id === ord.id) setPlacedOrder(res.order);
                                    setGuestLookupOrders((prev) =>
                                      prev.map((x) => (x.id === ord.id ? res.order : x))
                                    );
                                    await refreshAll();
                                    setActiveActionOrder(null);
                                    notify(`Đã hủy đơn hàng ${ord.id} và hoàn lại tồn kho.`);
                                  } catch (err: any) {
                                    notify(err.message || 'Không thể hủy đơn lúc này.', 'warning');
                                  } finally {
                                    setActionBusy(false);
                                  }
                                }}
                                className="h-10 flex-1 rounded-xl bg-red-600 px-4 text-[12.5px] font-bold text-white hover:bg-red-700 cursor-pointer"
                              >
                                {actionBusy ? 'Đang xử lý...' : 'Xác nhận hủy'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveActionOrder(null)}
                                className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[12.5px] font-semibold text-[#596070] cursor-pointer"
                              >
                                Đóng
                              </button>
                            </div>
                          </div>
                        )}

                        {activeActionOrder.mode === 'update_address' && (
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 items-end">
                            <div className="sm:col-span-2">
                              <label className="text-[12px] font-bold text-[#141722]">Địa chỉ nhận hàng mới</label>
                              <input
                                value={actionNewAddr}
                                onChange={(e) => setActionNewAddr(e.target.value)}
                                placeholder="Nhập số nhà, đường, quận/huyện, tỉnh/thành..."
                                className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={async () => {
                                  setActionBusy(true);
                                  try {
                                    const res = await api.customerOrderAction(ord.id, {
                                      action: 'update_address',
                                      newAddress: actionNewAddr,
                                      phone: ord.customer.phone,
                                    });
                                    if (placedOrder?.id === ord.id) setPlacedOrder(res.order);
                                    setGuestLookupOrders((prev) =>
                                      prev.map((x) => (x.id === ord.id ? res.order : x))
                                    );
                                    await refreshAll();
                                    setActiveActionOrder(null);
                                    notify(`Đã cập nhật địa chỉ giao hàng cho đơn ${ord.id}.`);
                                  } catch (err: any) {
                                    notify(err.message || 'Không thể cập nhật địa chỉ.', 'warning');
                                  } finally {
                                    setActionBusy(false);
                                  }
                                }}
                                className="btn-primary h-10 flex-1 px-4 text-[12.5px] cursor-pointer"
                              >
                                {actionBusy ? 'Đang lưu...' : 'Lưu địa chỉ'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveActionOrder(null)}
                                className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[12.5px] font-semibold text-[#596070] cursor-pointer"
                              >
                                Đóng
                              </button>
                            </div>
                          </div>
                        )}

                        {activeActionOrder.mode === 'exchange' && (
                          <ExchangeForm order={ord} products={products} busy={actionBusy} onClose={() => setActiveActionOrder(null)}
                            onSend={async (payload) => {
                              setActionBusy(true);
                              try {
                                const res = await api.customerOrderAction(ord.id, { action: 'exchange', phone: ord.customer.phone, ...payload });
                                if (placedOrder?.id === ord.id) setPlacedOrder(res.order);
                                setGuestLookupOrders((prev) => prev.map((x) => (x.id === ord.id ? res.order : x)));
                                await refreshAll();
                                setActiveActionOrder(null);
                                notify(payload.targetSize ? 'Đã gửi yêu cầu đổi size.' : 'Đã gửi yêu cầu trả hàng.');
                              } catch (err: any) {
                                notify(err.message || 'Không thể gửi yêu cầu đổi trả.', 'warning');
                              } finally {
                                setActionBusy(false);
                              }
                            }} />
                        )}
                      </div>
                    )}
                  </div>
                )}

                {ord.status === 'delivered' && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7F1] pt-3 text-[13px]">
                  {ord.addedToCloset ? (
                    <span className="font-semibold text-[#15803D]">✓ Đã lưu vào Tủ đồ</span>
                  ) : (
                    <button
                      onClick={() => handleAddOrderToCloset(ord.id)}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#4658CF] hover:underline cursor-pointer"
                    >
                      <Shirt className="h-4 w-4" />
                      Thêm các món đơn này vào Tủ đồ
                    </button>
                  )}

                  {ord.fitFeedback ? (
                    <span className="inline-flex items-center gap-1.5 text-[#222637]">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      Phản hồi độ vừa:{' '}
                      <strong>
                        {ord.fitFeedback.fit === 'perfect' ? 'Vừa chuẩn' : ord.fitFeedback.fit === 'tight' ? 'Hơi chật' : 'Hơi rộng'}
                      </strong>
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[#5A6075]">Phản hồi size:</span>
                      {[
                        { id: 'tight', label: 'Hơi chật' },
                        { id: 'perfect', label: 'Vừa chuẩn' },
                        { id: 'loose', label: 'Hơi rộng' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          onClick={() => handleFitFeedback(ord.id, f.id as any)}
                          className="min-h-[36px] rounded-xl border border-[#D5DCF0] px-3 text-[12.5px] font-semibold text-[#222637] hover:border-[#4658CF] cursor-pointer"
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Confirmation Email HTML Preview Modal */}
      {activeEmailPreview && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#141722]/65 backdrop-blur-xs"
            onClick={() => {
              setEmailModal(null);
              onClearExternalEmailPreview?.();
            }}
          />
          <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] bg-[#FAFAFB] px-6 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF3FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#2F45C5]">
                    <Mail className="h-3 w-3" />
                    EMAIL XÁC NHẬN ĐƠN HÀNG ({activeEmailPreview.status === 'sent_live' ? 'Đã gửi' : 'Bản xem trước'})
                  </span>
                </div>
                <h3 className="mt-1 font-heading text-[16px] font-extrabold text-[#141722] truncate">
                  {activeEmailPreview.subject}
                </h3>
                <p className="text-[12px] text-[#596070]">
                  Người nhận: <strong>{activeEmailPreview.recipientEmail}</strong> · {formatDateVi(activeEmailPreview.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmailModal(null);
                  onClearExternalEmailPreview?.();
                }}
                aria-label="Đóng hộp thư xác nhận"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white border border-[#E5E7EB] text-[#141722] hover:bg-[#141722] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <iframe
              title={activeEmailPreview.subject}
              srcDoc={activeEmailPreview.htmlBody}
              sandbox=""
              className="h-[68vh] w-full border-0 bg-[#F4F5F7]"
            />
          </div>
        </div>
      )}

      {/* Printable E-Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#141722]/60 backdrop-blur-xs"
            onClick={() => setInvoiceOrder(null)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-5">
              <div>
                <p className="font-heading text-[20px] font-extrabold text-[#141722]">HÓA ĐƠN BÁN LẺ ĐIỆN TỬ</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#596070]">
                  FitMate · Đồ án môn học, hóa đơn chỉ để minh họa
                </p>
                <p className="text-[12px] text-[#6B7280]">
                  TMĐT 100% Trực Tuyến · Kho vận Online TP. Hồ Chí Minh · Hotline: 1900 2727 37
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                aria-label="Đóng hóa đơn"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141722] hover:bg-[#141722] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] p-4 sm:grid-cols-2 text-[13px]">
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8A92A6]">Thông tin khách hàng</p>
                <p className="font-bold text-[#141722]">{invoiceOrder.customer.name}</p>
                <p className="text-[#596070]">SĐT: {invoiceOrder.customer.phone}</p>
                <p className="text-[#596070]">{invoiceOrder.customer.address}</p>
              </div>
              <div className="space-y-1 sm:text-right">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8A92A6]">Chi tiết đơn hàng</p>
                <p className="font-heading font-extrabold text-[#141722]">Mã đơn: {invoiceOrder.id}</p>
                <p className="text-[#596070]">Ngày đặt: {formatDateVi(invoiceOrder.createdAt)}</p>
                <p className="text-[#596070]">{paymentMethodLabel(invoiceOrder.paymentMethod)}</p>
              </div>
            </div>

            {invoiceOrder.vatInvoice && (
              <div className="rounded-xl border border-[#DCE5FF] bg-[#F8FAFF] p-3.5 text-[12.5px] text-[#141722]">
                <strong>Thông tin xuất hóa đơn VAT công ty:</strong> {invoiceOrder.vatInvoice.companyName} · MST:{' '}
                <strong>{invoiceOrder.vatInvoice.taxId}</strong> · Email: {invoiceOrder.vatInvoice.email}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[11.5px] uppercase text-[#6B7280]">
                    <th className="py-2 pr-2">Sản phẩm</th>
                    <th className="py-2 px-2">Size / Màu</th>
                    <th className="py-2 px-2 text-center">SL</th>
                    <th className="py-2 pl-2 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {invoiceOrder.items.map((it, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-2 font-semibold text-[#141722]">{it.name}</td>
                      <td className="py-2.5 px-2 text-[#596070]">Size {it.size} · {it.color}</td>
                      <td className="price-num py-2.5 px-2 text-center">{it.quantity}</td>
                      <td className="price-num py-2.5 pl-2 text-right font-bold text-[#141722]">
                        {formatVnd(it.price * it.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 border-t border-[#E5E7EB] pt-4 text-[13.5px]">
              <div className="flex justify-between text-[#596070]">
                <span>Tạm tính</span>
                <span className="price-num font-semibold text-[#141722]">{formatVnd(invoiceOrder.subtotal)}</span>
              </div>
              {invoiceOrder.discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Giảm giá {invoiceOrder.promoCode ? `(${invoiceOrder.promoCode})` : ''}</span>
                  <span className="price-num">-{formatVnd(invoiceOrder.discount)}</span>
                </div>
              )}
              {(invoiceOrder.pointsDiscount || 0) > 0 && (
                <div className="flex justify-between text-amber-700 font-medium">
                  <span>Quy đổi {invoiceOrder.pointsUsed} điểm FitPoint</span>
                  <span className="price-num">-{formatVnd(invoiceOrder.pointsDiscount || 0)}</span>
                </div>
              )}
              {invoiceOrder.giftWrap && (
                <div className="flex justify-between text-[#596070]">
                  <span>Gói quà tặng &amp; Thiệp{invoiceOrder.giftMessage ? `: "${invoiceOrder.giftMessage}"` : ''}</span>
                  <span className="price-num">{formatVnd(invoiceOrder.giftFee || 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#596070]">
                <span>
                  {invoiceOrder.shippingSpeed === 'express_2h'
                    ? 'Giao hỏa tốc 2h nội thành TP.HCM'
                    : invoiceOrder.freeShippingReason === 'inner_city'
                    ? 'Phí vận chuyển nội thành TP.HCM'
                    : 'Phí vận chuyển toàn quốc'}
                </span>
                <span className="price-num">{invoiceOrder.shippingFee === 0 ? '0đ' : formatVnd(invoiceOrder.shippingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-3 font-heading text-[18px] font-extrabold text-[#141722]">
                <span>TỔNG THANH TOÁN</span>
                <span className="price-num text-[20px]">{formatVnd(invoiceOrder.total)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
              <p className="text-[12px] text-[#6B7280]">
                Hỗ trợ đổi size/đổi màu tận nơi trong 15 ngày trên toàn quốc · Hotline 1900 2727 37.
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary inline-flex items-center gap-2 px-5 text-[13.5px] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>In hóa đơn / Lưu PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
