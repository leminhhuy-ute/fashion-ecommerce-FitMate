import React, { useState } from 'react';
import { formatDateVi, formatVnd } from '../../lib/api';
import { COMMISSION_STATUS } from '../../lib/affiliate';
import { Badge, FilterTabs, Pager, usePaged } from '../admin/adminUi';
import { card } from './Payments';
import type { AffiliateView } from '../../types';

type Commission = NonNullable<AffiliateView['commissions']>[number];
const RANGES = [{ key: '7', label: '7 ngày' }, { key: '30', label: '30 ngày' }, { key: '90', label: '90 ngày' }] as const;
type Range = (typeof RANGES)[number]['key'];

/** The calendar day in Vietnam, as the server counts clicks. */
const dayOf = (time: number) => new Date(time + 7 * 3_600_000).toISOString().slice(0, 10);
const firstDay = (range: Range) => dayOf(Date.now() - (Number(range) - 1) * 86_400_000);
const sum = <T,>(list: T[], value: (item: T) => number) => list.reduce((total, item) => total + value(item), 0);

function inRange(view: AffiliateView, range: Range) {
  const from = firstDay(range);
  return {
    clicks: (view.clicks || []).filter((row) => row.day >= from),
    orders: (view.commissions || []).filter((entry) => entry.status !== 'void' && entry.status !== 'clawback' && dayOf(Date.parse(entry.createdAt)) >= from),
  };
}

export function Overview({ view }: { view: AffiliateView }) {
  const [range, setRange] = useState<Range>('30');
  const { clicks, orders } = inRange(view, range);
  const clickCount = sum(clicks, (row) => row.count);
  const stats = [
    ['Lượt bấm link', clickCount.toLocaleString('vi-VN')],
    ['Đơn hàng', orders.length.toLocaleString('vi-VN')],
    ['Hoa hồng ước tính', formatVnd(sum(orders, (entry) => entry.commission))],
    ['Sản phẩm đã bán', sum(orders, (entry) => sum(entry.items, (item) => item.quantity)).toLocaleString('vi-VN')],
    ['Giá trị đơn hàng', formatVnd(sum(orders, (entry) => entry.base))],
    ['Người mua mới', orders.filter((entry) => entry.newBuyer).length.toLocaleString('vi-VN')],
  ];
  const labels = [...new Set([...clicks.map((row) => row.subId), ...orders.map((entry) => entry.subId)])];
  const rows = labels.map((subId) => {
    const own = orders.filter((entry) => entry.subId === subId);
    return { subId, clicks: sum(clicks.filter((row) => row.subId === subId), (row) => row.count), orders: own.length, commission: sum(own, (entry) => entry.commission) };
  }).sort((a, b) => b.commission - a.commission || b.clicks - a.clicks);
  return (
    <>
      <section className={`${card} space-y-5`}>
        <FilterTabs label="Khoảng thời gian" value={range} onChange={setRange} options={[...RANGES]} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13.5px] text-[#596070]">{label}</dt>
              <dd className="price-num font-heading text-[22px] font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      {rows.some((row) => row.subId) && (
        <section className={card}>
          <h2 className="font-heading text-[18px] font-extrabold">Theo Sub_id</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] text-[14px]">
              <thead><tr className="border-b border-[#E5E7EB] text-left text-[#596070]"><th className="py-2 pr-3 font-semibold">Sub_id</th><th className="pr-3 text-right font-semibold">Lượt bấm</th><th className="pr-3 text-right font-semibold">Đơn</th><th className="text-right font-semibold">Hoa hồng</th></tr></thead>
              <tbody className="price-num divide-y divide-[#EAECF0]">
                {rows.map((row) => (
                  <tr key={row.subId}><th scope="row" className="py-2.5 pr-3 text-left font-semibold">{row.subId || 'Không đặt'}</th><td className="pr-3 text-right">{row.clicks}</td><td className="pr-3 text-right">{row.orders}</td><td className="text-right font-bold">{formatVnd(row.commission)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

const GROUPS = {
  all: { label: 'Tất cả', has: () => true },
  pending: { label: 'Đang chờ xử lý', has: (entry: Commission) => entry.status === 'pending' },
  done: { label: 'Hoàn thành', has: (entry: Commission) => ['available', 'requested', 'paid'].includes(entry.status) },
  void: { label: 'Đã hủy', has: (entry: Commission) => entry.status === 'void' || entry.status === 'clawback' },
};
type Group = keyof typeof GROUPS;

export function Report({ view }: { view: AffiliateView }) {
  const [group, setGroup] = useState<Group>('all');
  const all = view.commissions || [];
  const list = all.filter(GROUPS[group].has);
  const { page, pages, setPage, visible } = usePaged(list, 15, group);
  return (
    <section className={`${card} space-y-3`}>
      <FilterTabs label="Lọc đơn" value={group} onChange={setGroup} options={(Object.keys(GROUPS) as Group[]).map((key) => ({
        key, label: GROUPS[key].label, count: all.filter(GROUPS[key].has).length,
      }))} />
      {visible.length ? (
        <ul className="divide-y divide-[#EAECF0]">
          {visible.map((entry) => (
            <li key={entry.createdAt + entry.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 text-[14px]">
              <div className="min-w-0 flex-1 basis-[240px]">
                <p className="font-semibold">{entry.items.map((item) => (item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name)).join(', ')}</p>
                <p className="text-[13.5px] text-[#596070]">
                  Đơn …{entry.id}, {formatDateVi(entry.createdAt)}. Đơn {entry.direct ? 'trực tiếp' : 'gián tiếp'}{entry.subId && `, Sub_id ${entry.subId}`}
                  {entry.status === 'pending' && view.settings.holdDays > 0 && `. Rút được sớm nhất từ ${new Date(entry.availableAt).toLocaleDateString('vi-VN')}`}
                </p>
              </div>
              <div className="text-right">
                <p className="price-num font-bold">{formatVnd(entry.commission)}</p>
                <p className="price-num text-[13px] text-[#596070]">Đơn {formatVnd(entry.base)}</p>
              </div>
              <div className="sm:w-[140px] sm:text-right"><Badge tone={COMMISSION_STATUS[entry.status].tone}>{COMMISSION_STATUS[entry.status].label}</Badge></div>
            </li>
          ))}
        </ul>
      ) : <p className="py-4 text-[14.5px] text-[#596070]">Chưa có đơn nào ở nhóm này.</p>}
      <Pager page={page} pages={pages} onChange={setPage} />
      <p className="text-[13.5px] text-[#596070]">Đơn trực tiếp: người mua chọn đúng sản phẩm trong link. Đơn gián tiếp: họ bấm link rồi mua sản phẩm khác. Cả hai đều có hoa hồng.</p>
    </section>
  );
}
