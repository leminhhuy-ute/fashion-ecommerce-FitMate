import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { formatVnd } from '../../lib/api';
import type { AuthUser } from '../../types';
import { AssistantCard } from './AdminAssistantTab';
import { Panel, PageHead } from './adminUi';
import { bestSellersRunningOut, isLowStock, isSoldOut, orderCount, type AdminData } from './adminData';

interface Task {
  count: number;
  label: string;
  hint: string;
  to: string;
}

/** Customers waiting for a size that is on the shelf again: they only need the message. */
export function restockReady(data: Pick<AdminData, 'products' | 'analytics'>) {
  return data.analytics.restockAlerts.filter((alert) => {
    const product = data.products.find((entry) => entry.id === alert.productId);
    if (!product || product.discontinued) return false;
    const option = product.colorOptions?.find((entry) => entry.slug === alert.colorSlug);
    return (option?.variants || product.variants).some((variant) => variant.size === alert.size && variant.stock > 0);
  });
}

export function AdminHome({ data, user }: { data: AdminData; user: AuthUser }) {
  const { orders, products, reviews, analytics, isAdmin } = data;
  const selling = products.filter((product) => !product.discontinued);
  const tasks: Task[] = [
    { count: orderCount(orders, 'call'), label: 'Đơn cần gọi khách xác nhận', hint: 'Đơn trả tiền khi nhận dễ bị hủy, gọi trước rồi mới đóng gói', to: '/admin/orders?loc=call' },
    { count: orderCount(orders, 'pack'), label: 'Đơn cần đóng gói', hint: 'Kiểm hàng, đóng gói rồi giao cho hãng vận chuyển', to: '/admin/orders?loc=pack' },
    { count: orderCount(orders, 'awaiting'), label: 'Đơn chờ chuyển khoản', hint: 'Kiểm tra tài khoản ngân hàng, có tiền rồi mới đóng gói', to: '/admin/orders?loc=awaiting' },
    { count: orderCount(orders, 'refund'), label: 'Đơn cần hoàn tiền', hint: 'Khách đã trả tiền nhưng đơn bị hủy', to: '/admin/orders?loc=refund' },
    { count: analytics.rmaRequests.filter((rma) => rma.status === 'pending').length, label: 'Yêu cầu đổi trả chờ duyệt', hint: 'Đồng ý hoặc từ chối yêu cầu của khách', to: '/admin/returns' },
    { count: restockReady(data).length, label: 'Khách chờ hàng, nay đã có hàng', hint: 'Bấm gửi để báo cho khách', to: '/admin/inventory/waiting' },
    { count: bestSellersRunningOut(products).length, label: 'Mẫu bán chạy sắp hết size', hint: 'Nhập thêm trước khi khách không mua được', to: '/admin/inventory?loc=hot' },
    { count: reviews.filter((review) => !review.adminReply && !review.hidden).length, label: 'Đánh giá chưa trả lời', hint: 'Khách sẽ thấy câu trả lời ngay dưới đánh giá', to: '/admin/reviews' },
  ];
  const open = tasks.filter((task) => task.count > 0);
  const shipping = orderCount(orders, 'shipping');
  const soldOut = selling.filter(isSoldOut).length;
  const low = selling.filter(isLowStock).length;

  const today = new Date().toDateString();
  const todayOrders = orders.filter((order) => new Date(order.createdAt).toDateString() === today && order.status !== 'cancelled');

  return (
    <div className="space-y-6">
      <PageHead title={`Chào ${user.name}`} hint={open.length ? 'Dưới đây là những việc đang chờ, làm từ trên xuống.' : undefined} />

      {open.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#E1E4EC] bg-white p-5">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-[#0B7A43]" aria-hidden />
          <p className="text-[15.5px]"><strong>Không còn việc nào đang chờ.</strong> Đơn mới sẽ tự hiện ở đây.</p>
        </div>
      ) : (
        <ul className="divide-y divide-[#E6E8EF] overflow-hidden rounded-xl border border-[#E1E4EC] bg-white">
          {open.map((task) => (
            <li key={task.label}>
              <Link to={task.to} className="flex min-h-18 items-center gap-4 px-4 py-3 hover:bg-[#F7F8FC] sm:px-5">
                <span className="price-num w-12 shrink-0 text-center font-heading text-[28px] font-bold leading-none text-[#2F45C5]">{task.count}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold">{task.label}</span>
                  <span className="block text-[14px] text-[#5C6274]">{task.hint}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[#5C6274]" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <AssistantCard orders={orders} />

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Đang theo dõi">
          <dl className="divide-y divide-[#EEF0F4] text-[15px]">
            {[
              { label: 'Đơn đang trên đường giao', value: shipping, to: '/admin/orders?loc=shipping' },
              { label: 'Sản phẩm có size sắp hết', value: low, to: '/admin/inventory?loc=low' },
              { label: 'Sản phẩm đã hết hàng', value: soldOut, to: '/admin/inventory?loc=out' },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3">
                <dt><Link to={row.to} className="flex min-h-11 items-center font-medium text-[#2B3040] underline-offset-4 hover:text-[#2F45C5] hover:underline">{row.label}</Link></dt>
                <dd className="price-num font-semibold">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        {isAdmin && (
          <Panel title="Bán được hôm nay" action={<Link to="/admin/reports" className="text-[14px] font-semibold text-[#2F45C5] hover:underline">Xem báo cáo</Link>}>
            <p className="price-num font-heading text-[30px] font-bold leading-tight">
              {formatVnd(todayOrders.reduce((sum, order) => sum + order.total, 0))}
            </p>
            <p className="mt-1 text-[14.5px] text-[#5C6274]">{todayOrders.length ? `${todayOrders.length} đơn mới, chưa trừ đơn hoàn sau này` : 'Chưa có đơn mới trong ngày'}</p>
          </Panel>
        )}
      </div>
    </div>
  );
}
