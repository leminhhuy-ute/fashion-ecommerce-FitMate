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

/** A prepaid order that was cancelled still holds the shopper's money. */
export const needsRefund = (order: Order) =>
  order.paymentMethod === 'VIETQR' && order.paymentStatus === 'paid' && order.status === 'cancelled';

export function paymentStatusLabel(order: Order): string {
  if (needsRefund(order)) return 'Chờ hoàn tiền';
  if (order.paymentStatus === 'paid') return 'Đã thanh toán';
  if (order.paymentStatus === 'refunded') return 'Đã hoàn tiền';
  if (order.paymentStatus === 'failed') return 'Thanh toán lỗi';
  if (isClosed(order)) return 'Chưa thu tiền';
  return order.paymentMethod === 'VIETQR' ? 'Chờ chuyển khoản' : 'Chờ thu tiền khi giao';
}
