/** What happens to an order when single lines of it are exchanged or returned. Stock is moved by the caller. */

const IN_TRANSIT = ['confirmed', 'packing', 'shipping'];

/** Index of the line being sent again after an approved size exchange, or -1 when the order is not such a shipment. */
export function exchangeLineIndex(order) {
  const request = order.exchangeRequest;
  if (request?.status !== 'approved' || !IN_TRANSIT.includes(order.status)) return -1;
  return order.items?.[request.itemIndex] ? request.itemIndex : -1;
}

/** An order that already reached the buyer once. It can no longer be cancelled or sent to another address. */
export const isExchangeShipment = (order) => order.exchangeRequest?.status === 'approved' && IN_TRANSIT.includes(order.status);

export const refundedSoFar = (order) => (Number(order.refundedAmount) || 0) + (Number(order.refundDue) || 0);

/** The shop owes the buyer everything they paid that has not been refunded yet. */
export function oweFullRefund(order) {
  if (order.paymentStatus !== 'paid') return 0;
  const rest = Math.max(0, (Number(order.total) || 0) - refundedSoFar(order));
  order.refundDue = (Number(order.refundDue) || 0) + rest;
  return rest;
}

/**
 * Marks one line as returned. While other lines stay with the buyer the order stays delivered, and only this line's
 * share is refunded: discounts and points are spread over the lines by value, the same way commissions are.
 * Returns { refund, points, whole }: whole means nothing is left and the order itself is now returned.
 */
export function returnLine(order, index) {
  const line = order.items[index];
  line.returned = true;
  if (order.items.every((item) => item.returned)) {
    order.status = 'returned';
    return { refund: oweFullRefund(order), points: 0, whole: true };
  }
  order.status = 'delivered';
  const paidForGoods = Math.max(0, (Number(order.subtotal) || 0) - (Number(order.discount) || 0) - (Number(order.pointsDiscount) || 0));
  const share = order.subtotal > 0 ? line.price * line.quantity / order.subtotal : 0;
  const refund = order.paymentStatus === 'paid' ? Math.round(paidForGoods * share) : 0;
  if (refund) order.refundDue = (Number(order.refundDue) || 0) + refund;
  const points = order.total > 0
    ? Math.min(Number(order.pointsAwarded) || 0, Math.round((Number(order.pointsAwarded) || 0) * paidForGoods * share / order.total)) : 0;
  if (points) order.pointsAwarded -= points;
  // A commission already in a payout keeps its amount
  if (order.affiliate && !order.affiliate.payoutId) {
    const { base, commission, baseAtOrder = base, commissionAtOrder = commission } = order.affiliate;
    Object.assign(order.affiliate, {
      baseAtOrder, commissionAtOrder,
      base: Math.max(0, base - Math.round(baseAtOrder * share)),
      commission: Math.max(0, commission - Math.round(commissionAtOrder * share)),
    });
  }
  return { refund, points, whole: false };
}

/** The order as the books see it: without the lines that came back and the money returned for them. */
export function netOrder(order) {
  if (order.status === 'returned' || !order.items?.some((item) => item.returned)) return order;
  const items = order.items.filter((item) => !item.returned);
  return {
    ...order, items, total: Math.max(0, order.total - refundedSoFar(order)),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
  };
}
