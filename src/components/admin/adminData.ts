import type { ColorOption, InventoryLedgerEntry, Order, Product, ProductVariant, RestockAlert, RmaRequest } from '../../types';
import { isAwaitingTransfer, isExchangeShipment, needsRefund } from '../../lib/payments';
import type { BadgeTone, Notify } from './adminUi';

export interface AdminReview {
  id: string;
  productId: string;
  productName: string;
  productImage: string;
  author: string;
  rating: number;
  purchasedSize: string;
  comment: string;
  photos?: string[];
  createdAt: string;
  hidden: boolean;
  adminReply: { text: string; repliedBy: string; repliedAt: string } | null;
}

/** The analytics answer: staff receive only the operational part of it. */
export interface AdminAnalytics {
  rmaRequests: RmaRequest[];
  restockAlerts: RestockAlert[];
  inventoryLedger: InventoryLedgerEntry[];
  codRiskSummary?: { byOrder?: Record<string, NonNullable<Order['codRisk']>> };
  [key: string]: any;
}

export interface AdminData {
  products: Product[];
  orders: Order[];
  reviews: AdminReview[];
  analytics: AdminAnalytics;
  isAdmin: boolean;
  reload: () => Promise<void>;
  notify: Notify;
}

export const LOW_STOCK = 5;

export interface StockGroup {
  slug?: string;
  label: string;
  hex: string;
  image: string;
  variants: ProductVariant[];
}

/** Every colour this product keeps its own stock for. Linked colours are separate products with their own row. */
export function stockGroups(product: Product): StockGroup[] {
  const own = (product.colorOptions || []).filter(
    (option: ColorOption) => (!option.linkedProductId || option.linkedProductId === product.id) && option.variants?.length
  );
  if (own.length) {
    return own.map((option) => ({ slug: option.slug, label: option.label, hex: option.hex, image: option.image || product.image, variants: option.variants }));
  }
  return [{ label: product.colorLabel, hex: product.colorHex, image: product.image, variants: product.variants || [] }];
}

const allVariants = (product: Product) => stockGroups(product).flatMap((group) => group.variants);
export const isSoldOut = (product: Product) => allVariants(product).every((variant) => variant.stock <= 0);
export const isLowStock = (product: Product) => {
  const variants = allVariants(product);
  return variants.some((variant) => variant.stock < LOW_STOCK) && variants.some((variant) => variant.stock > 0);
};

/** Among the 20 best sellers, those with a size that is gone or nearly gone. Best seller first. */
export function bestSellersRunningOut(products: Product[]) {
  return products.filter((product) => !product.discontinued && product.soldCount > 0)
    .sort((a, b) => b.soldCount - a.soldCount).slice(0, 20)
    .filter((product) => allVariants(product).some((variant) => variant.stock < LOW_STOCK));
}

/** Same rule as the server: a risky cash order is confirmed by phone before it is packed. */
const needsCall = (order: Order) => order.paymentMethod === 'COD' && !isExchangeShipment(order) &&
  order.codCall?.result !== 'confirmed' && Boolean(order.codRisk && order.codRisk.level !== 'low');

export type OrderQueue = 'todo' | 'awaiting' | 'call' | 'pack' | 'shipping' | 'refund' | 'done' | 'closed' | 'all';

/** Where an order stands from the shop's side: the queue it waits in and what someone has to do next. */
export function orderQueue(order: Order): Exclude<OrderQueue, 'todo' | 'all'> {
  if (needsRefund(order)) return 'refund';
  if (order.status === 'cancelled' || order.status === 'returned') return 'closed';
  if (order.status === 'delivered') return 'done';
  if (order.status === 'shipping') return 'shipping';
  return isAwaitingTransfer(order) ? 'awaiting' : needsCall(order) ? 'call' : 'pack';
}

export const needsAction = (order: Order) => ['awaiting', 'call', 'pack', 'refund'].includes(orderQueue(order));

export function orderStatus(order: Order): { label: string; tone: BadgeTone } {
  switch (orderQueue(order)) {
    case 'refund': return { label: order.status === 'cancelled' ? 'Đã hủy, cần hoàn tiền' : 'Khách trả hàng, cần hoàn tiền', tone: 'red' };
    case 'awaiting': return { label: 'Chờ khách chuyển khoản', tone: 'amber' };
    case 'call': return { label: 'Cần gọi xác nhận', tone: 'amber' };
    case 'pack': return { label: isExchangeShipment(order) ? 'Cần gửi size đổi' : 'Cần đóng gói', tone: 'blue' };
    case 'shipping': return { label: isExchangeShipment(order) ? 'Đang giao size đổi' : 'Đang giao', tone: 'neutral' };
    case 'done': return { label: 'Đã giao xong', tone: 'green' };
    default: return order.status === 'returned' ? { label: 'Đã hoàn hàng', tone: 'neutral' } : { label: 'Đã hủy', tone: 'neutral' };
  }
}

export const orderCount = (orders: Order[], queue: OrderQueue) => orders.filter((order) => inQueue(order, queue)).length;
export function inQueue(order: Order, queue: OrderQueue) {
  if (queue === 'all') return true;
  if (queue === 'todo') return needsAction(order);
  return orderQueue(order) === queue;
}
