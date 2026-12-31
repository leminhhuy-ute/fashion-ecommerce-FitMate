import type { Order } from '../types';

export function paymentMethodLabel(method?: string): string {
  const m = String(method || 'COD').toUpperCase();
  if (m === 'VIETQR') return 'Chuyển khoản VietQR';
  if (m.includes('VNPAY')) return 'VNPAY (mô phỏng)';
  if (m.includes('MOMO')) return 'Ví MoMo (mô phỏng)';
  return 'Thanh toán khi nhận hàng (COD)';
}

const isClosed = (order: Order) => order.status === 'cancelled' || order.status === 'returned';

export const isAwaitingTransfer = (order: Order) =>
  order.paymentMethod === 'VIETQR' && order.paymentStatus === 'pending' && !isClosed(order);

/** A prepaid order that was cancelled still holds the shopper's money. Returned items leave the exact sum on the order. */
export const amountToRefund = (order: Order) =>
  order.refundDue || (order.paymentMethod === 'VIETQR' && order.paymentStatus === 'paid' && order.status === 'cancelled' ? order.total : 0);

export const needsRefund = (order: Order) => amountToRefund(order) > 0;

/** The order already reached the buyer once and is now sending the exchanged size. */
export const isExchangeShipment = (order: Order) =>
  order.exchangeRequest?.status === 'approved' && ['confirmed', 'packing', 'shipping'].includes(order.status);

/** What goes into the parcel, with the position of each line in the order. */
export function linesToShip(order: Order) {
  const lines = order.items.map((item, index) => ({ item, index }));
  const line = isExchangeShipment(order) ? lines[order.exchangeRequest?.itemIndex ?? -1] : undefined;
  return line ? [line] : lines;
}

export function paymentStatusLabel(order: Order): string {
  if (needsRefund(order)) return 'Chờ hoàn tiền';
  if (order.paymentStatus === 'paid') return 'Đã thanh toán';
  if (order.paymentStatus === 'refunded') return 'Đã hoàn tiền';
  if (order.paymentStatus === 'failed') return 'Thanh toán lỗi';
  if (isClosed(order)) return 'Chưa thu tiền';
  return order.paymentMethod === 'VIETQR' ? 'Chờ chuyển khoản' : 'Chờ thu tiền khi giao';
}
