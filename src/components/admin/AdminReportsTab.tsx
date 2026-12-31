import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatVnd } from '../../lib/api';
import { Badge, Button, ConfirmDialog, EmptyState, FilterTabs, PageHead, Panel, errorText, type ConfirmRequest } from './adminUi';
import type { AdminData } from './adminData';

interface Day { date: string; revenue: number; orders: number }
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const shortMoney = (value: number) => value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr` : value >= 1000 ? `${Math.round(value / 1000)}k` : String(value);

/** Rounds the top of the axis up to 1, 2 or 5 times a power of ten. */
function axisTop(max: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, max)));
  return ([1, 2, 5, 10].find((step) => step * power >= max) || 10) * power;
}

function SalesChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = axisTop(Math.max(...days.map((day) => day.revenue)));
  const shown = active === null ? null : days[active];
  return (
    <div>
      <div className="relative pl-12">
        {[1, 0.5, 0].map((part) => (
          <div key={part} className="absolute left-0 right-0 flex items-center gap-2" style={{ top: `${(1 - part) * 180}px`, transform: 'translateY(-50%)' }} aria-hidden>
            <span className="price-num w-10 text-right text-[12.5px] text-[#5C6274]">{shortMoney(top * part)}</span><span className={`h-px flex-1 ${part ? 'bg-[#EEF0F4]' : 'bg-[#CDD2DD]'}`} />
          </div>
        ))}
        <div className="relative flex h-[180px] items-end" onPointerLeave={() => setActive(null)}>
          {days.map((day, index) => (
            <button key={day.date} type="button" tabIndex={day.revenue ? 0 : -1} aria-label={`${shortDate(day.date)}: ${formatVnd(day.revenue)}, ${day.orders} đơn`}
              onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onClick={() => setActive(index)}
              className="group flex h-full flex-1 items-end justify-center px-px">
              <span className={`block w-full max-w-[22px] rounded-t ${active === index ? 'bg-[#141722]' : 'bg-[#2F45C5]'}`} style={{ height: day.revenue ? `max(3px, ${(day.revenue / top) * 100}%)` : 0 }} />
            </button>
          ))}
          {shown && active !== null && (
            <div role="status" className="pointer-events-none absolute -top-2 z-10 rounded-lg border border-[#E1E4EC] bg-white px-3 py-2 text-[13.5px] shadow-md"
              style={active < days.length / 2 ? { left: `${((active + 1) / days.length) * 100}%` } : { right: `${((days.length - active) / days.length) * 100}%` }}>
              <p className="price-num whitespace-nowrap font-bold">{formatVnd(shown.revenue)}</p><p className="whitespace-nowrap text-[#5C6274]">{shortDate(shown.date)} · {shown.orders} đơn</p>
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 flex justify-between pl-12 text-[12.5px] text-[#5C6274]" aria-hidden>
        {[0, Math.floor(days.length / 2), days.length - 1].map((index) => <span key={index}>{shortDate(days[index].date)}</span>)}
      </div>
    </div>
  );
}

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex justify-between gap-4 py-2 ${strong ? 'text-[16px] font-bold' : ''}`}><dt>{label}</dt><dd className="price-num whitespace-nowrap">{value}</dd></div>
);

function Sales({ analytics }: { analytics: AdminData['analytics'] }) {
  const [range, setRange] = useState<'7' | '30'>('7');
  const days = (analytics.dailySales as Day[]).slice(-Number(range));
  const revenue = days.reduce((sum, day) => sum + day.revenue, 0);
  const orders = days.reduce((sum, day) => sum + day.orders, 0);
  const visits = (event: string) => (analytics.storefrontFunnel || []).filter((row: { event: string }) => row.event === event).reduce((sum: number, row: { count: number }) => sum + row.count, 0);
  const steps = [['view_product', 'Lượt xem sản phẩm'], ['add_to_cart', 'Lượt thêm vào giỏ'], ['begin_checkout', 'Lượt vào thanh toán'], ['order_created', 'Đơn đã đặt'], ['order_delivered', 'Đơn đã giao xong']];
  return (
    <div className="space-y-5">
      <Panel title="Doanh thu theo ngày" hint="Tính theo ngày đặt, không gồm đơn hủy và đơn hoàn." action={<FilterTabs label="Khoảng thời gian" value={range} onChange={setRange} options={[{ key: '7', label: '7 ngày' }, { key: '30', label: '30 ngày' }]} />}>
        <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-3">
          {[['Doanh thu', formatVnd(revenue)], ['Số đơn', String(orders)], ['Trung bình mỗi đơn', orders ? formatVnd(revenue / orders) : 'Chưa có']].map(([label, value]) => (
            <div key={label}><dt className="text-[14px] text-[#5C6274]">{label}</dt><dd className="price-num font-heading text-[24px] font-bold leading-tight">{value}</dd></div>
          ))}
        </dl>
        {orders ? <SalesChart days={days} /> : <p className="rounded-lg bg-[#F7F8FC] px-4 py-8 text-center text-[14.5px] text-[#5C6274]">Không có đơn nào trong {range} ngày qua.{range === '7' && ' Thử xem 30 ngày.'}</p>}
        <details className="mt-4 text-[14.5px]">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-[#2F45C5]">Xem dạng bảng</summary>
          <table className="mt-1 w-full max-w-[460px] text-left"><thead><tr className="border-b border-[#D9DDE6]"><th className="py-2">Ngày</th><th className="text-right">Số đơn</th><th className="text-right">Doanh thu</th></tr></thead>
            <tbody>{[...days].reverse().map((day) => <tr key={day.date} className="border-b border-[#EEF0F4]"><td className="py-1.5">{shortDate(day.date)}</td><td className="price-num text-right">{day.orders}</td><td className="price-num text-right">{formatVnd(day.revenue)}</td></tr>)}</tbody></table>
        </details>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Bán chạy nhất" hint="Từ tất cả đơn đã ghi nhận.">
          {!analytics.topProducts?.length && <p className="text-[14.5px] text-[#5C6274]">Chưa bán được sản phẩm nào.</p>}
          <ol className="divide-y divide-[#EEF0F4]">
            {(analytics.topProducts || []).map((item: { id: string; name: string; image: string; units: number; revenue: number }) => (
              <li key={item.id} className="flex items-center gap-3 py-2.5 text-[14.5px]"><img src={item.image} alt="" className="h-13 w-10 rounded object-cover" /><span className="min-w-0 flex-1 font-medium leading-snug">{item.name}</span><span className="price-num shrink-0 text-right"><strong className="block">{item.units} cái</strong>{formatVnd(item.revenue)}</span></li>
            ))}
          </ol>
        </Panel>
        <div className="space-y-5">
          <Panel title="Nhóm hàng">
            <ul className="space-y-3 text-[14.5px]">
              {(analytics.categoryMix || []).map((entry: { key: string; label: string; units: number; revenue: number; pct: number }) => (
                <li key={entry.key}><div className="flex justify-between gap-3"><span className="font-medium">{entry.label}</span><span className="price-num text-[#414757]">{entry.units} cái, {entry.pct}% doanh thu</span></div>
                  <div className="mt-1 h-2 rounded-full bg-[#EEF0F4]" aria-hidden><div className="h-full rounded-full bg-[#2F45C5]" style={{ width: `${entry.pct}%` }} /></div></li>
              ))}
              {!analytics.categoryMix?.length && <li className="text-[#5C6274]">Chưa có số liệu.</li>}
            </ul>
          </Panel>
          <Panel title="Khách đi đến bước nào" hint="Đếm từ khi cửa hàng bắt đầu ghi nhận.">
            <dl className="divide-y divide-[#EEF0F4] text-[14.5px]">{steps.map(([event, label]) => <Row key={event} label={label} value={String(visits(event))} />)}</dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Profit({ analytics }: { analytics: AdminData['analytics'] }) {
  const pnl = analytics.onlinePnl;
  const plan = analytics.v5UnitEconomicsModel;
  if (!pnl) return <EmptyState title="Chưa có số liệu" />;
  return (
    <div className="space-y-5">
      <Panel title="Lãi ước tính" hint="Doanh thu và giá vốn lấy từ đơn thật. Phí giao, phí thanh toán, đóng gói và đổi trả là mức ước lượng, nên hãy đối chiếu với hóa đơn của hãng.">
        <dl className="max-w-[560px] divide-y divide-[#EEF0F4] text-[15px]">
          <Row label="Tiền khách trả (đã trừ mã giảm giá)" value={formatVnd(pnl.collectedRevenue)} />
          <Row label="Giá vốn hàng đã bán" value={`−${formatVnd(pnl.cogs)}`} />
          <Row label="Phí giao shop trả thay khách" value={`−${formatVnd(pnl.shippingSubsidy)}`} />
          <Row label="Phí thanh toán và đóng gói" value={`−${formatVnd(pnl.paymentFees + pnl.packagingCost)}`} />
          <Row label="Phí đổi trả" value={`−${formatVnd(pnl.rmaReverseLoss)}`} />
          <Row label="Trợ lý AI" value={`−${formatVnd(pnl.aiOverhead)}`} />
          <Row strong label={`Còn lại (${String(pnl.trueNetMarginPct).replace('.', ',')}% tiền khách trả)`} value={formatVnd(pnl.trueNetProfit)} />
        </dl>
        <p className="mt-3 text-[14px] text-[#5C6274]">Chưa trừ lương, mặt bằng và thuế.</p>
      </Panel>
      <Panel title="Lãi ước tính từng đơn">
        <ul className="max-h-[440px] divide-y divide-[#EEF0F4] overflow-y-auto text-[14.5px]">
          {(pnl.orderPnls || []).map((row: { orderId: string; customerName: string; collected: number; netProfit: number }) => (
            <li key={row.orderId} className="flex flex-wrap justify-between gap-x-4 py-2.5"><span><Link to={`/admin/orders?tim=${row.orderId}`} className="font-semibold text-[#2F45C5] hover:underline">{row.orderId}</Link> · {row.customerName}</span>
              <span className="price-num">Thu {formatVnd(row.collected)}, <strong className={row.netProfit < 0 ? 'text-[#B42318]' : ''}>{row.netProfit < 0 ? 'lỗ' : 'lãi'} {formatVnd(Math.abs(row.netProfit))}</strong></span></li>
          ))}
        </ul>
      </Panel>
      {plan && (
        <details className="rounded-xl border border-[#E1E4EC] bg-white px-4 py-2 sm:px-5">
          <summary className="flex min-h-11 cursor-pointer items-center font-heading text-[16px] font-bold">Kế hoạch tham khảo (số giả định)</summary>
          <p className="max-w-[70ch] pb-3 text-[14.5px] text-[#5C6274]">Các số này là giả định khi lập kế hoạch cho 1.000 lượt khách mỗi tháng, không phải kết quả bán hàng thật.</p>
          <div className="overflow-x-auto pb-3"><table className="w-full min-w-[560px] text-left text-[14.5px]">
            <thead><tr className="border-b border-[#D9DDE6]"><th className="py-2 pr-3">Nếu tỷ lệ mua là</th><th className="pr-3 text-right">Số đơn</th><th className="pr-3 text-right">Doanh thu</th><th className="pr-3 text-right">Chi phí cố định</th><th className="text-right">Lợi nhuận</th></tr></thead>
            <tbody>{plan.scenarios1000Visitors.map((row: { label: string; cr: string; orders: number; revenue: number; aiCost: number; fixedCost: number; preTaxProfit: number }) => (
              <tr key={row.label} className="price-num border-b border-[#EEF0F4]"><td className="py-2 pr-3">{row.cr}</td><td className="pr-3 text-right">{row.orders}</td><td className="pr-3 text-right">{formatVnd(row.revenue)}</td><td className="pr-3 text-right">{formatVnd(row.aiCost + row.fixedCost)}</td><td className="text-right font-semibold">{formatVnd(row.preTaxProfit)}</td></tr>
            ))}</tbody></table></div>
        </details>
      )}
    </div>
  );
}

function Suggestions({ data }: { data: AdminData }) {
  const { analytics, products, notify, reload } = data;
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState('');
  const selling = (id: string) => products.some((product) => product.id === id && !product.discontinued);
  const fits = (analytics.fitRmaAlerts || []).filter((item: any) => selling(item.productId) && (item.activeAdvisory || item.fitBias !== 'true_to_size'));
  const broken = (analytics.brokenSizeSkus || []).filter((item: any) => selling(item.productId));
  const setNote = async (item: any, clear: boolean) => {
    setBusy(item.productId);
    try {
      await api.setAdminFitAdvisory(item.productId, clear ? { clear: true } : { label: item.suggestedLabel, bias: item.fitBias });
      await reload();
      notify(clear ? 'Đã gỡ lời nhắc chọn size.' : 'Lời nhắc chọn size đã hiện trên trang sản phẩm.');
    } catch (error) { notify(errorText(error, 'Chưa lưu được lời nhắc.'), 'warning'); }
    finally { setBusy(''); }
  };
  return (
    <div className="space-y-5">
      <Panel title="Sản phẩm khách hay chọn nhầm size" hint="Dựa trên đánh giá và yêu cầu đổi size. Thêm lời nhắc để khách chọn đúng ngay từ đầu.">
        {!fits.length && <p className="text-[14.5px] text-[#5C6274]">Chưa có sản phẩm nào.</p>}
        <ul className="divide-y divide-[#E6E8EF]">{fits.map((item: any) => (
          <li key={item.productId} className="flex flex-col gap-3 py-3.5 text-[14.5px] first:pt-0 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 gap-3"><img src={item.image} alt="" className="h-16 w-12 rounded object-cover" /><div><p className="font-semibold leading-snug">{item.name}</p>
              <p className="text-[#5C6274]">{item.tightReviews} khách nói chật, {item.perfectReviews} vừa, {item.looseReviews} rộng. {item.totalRmas} lần đổi size.</p>
              <p>{item.activeAdvisory ? <><Badge tone="green">Đang nhắc khách</Badge> {item.activeAdvisory.label}</> : <>Lời nhắc: “{item.suggestedLabel}”</>}</p></div></div>
            <Button busy={busy === item.productId} onClick={() => setNote(item, Boolean(item.activeAdvisory))}>{item.activeAdvisory ? 'Gỡ lời nhắc' : 'Thêm lời nhắc'}</Button>
          </li>
        ))}</ul>
      </Panel>
      <Panel title="Sản phẩm còn hàng nhưng thiếu size chính" hint="Thiếu size nhiều người mặc thì khó bán hết. Bạn có thể nhập thêm hoặc giảm giá để thu lại vốn.">
        {!broken.length && <p className="text-[14.5px] text-[#5C6274]">Chưa có sản phẩm nào.</p>}
        <ul className="divide-y divide-[#E6E8EF]">{broken.map((item: any) => {
          const base = Math.max(item.originalPrice || 0, item.price);
          const next = Math.max(49000, Math.round((base * 0.8) / 1000) * 1000);
          return (
            <li key={item.productId} className="flex flex-col gap-3 py-3.5 text-[14.5px] first:pt-0 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 gap-3"><img src={item.image} alt="" className="h-16 w-12 rounded object-cover" /><div><p className="font-semibold leading-snug">{item.name}</p>
                <p className="text-[#5C6274]">{item.missingCoreSizes.length > 0 ? `Hết size ${item.missingCoreSizes.join(', ')}. ` : ''}{item.lowCoreSizes.length > 0 ? `Sắp hết size ${item.lowCoreSizes.join(', ')}. ` : ''}Còn {item.totalStock} cái, vốn khoảng {formatVnd(item.deadstockCapitalVnd)}.</p></div></div>
              <div className="flex gap-2"><Link to={`/admin/inventory?tim=${item.sku}`} className="inline-flex min-h-11 items-center px-3 font-semibold text-[#2F45C5] hover:underline lg:min-h-10">Nhập thêm</Link>
                {item.isOnClearance ? <Badge tone="amber">Đang giảm giá</Badge> : next < item.price && <Button onClick={() => setConfirm({
                  title: 'Giảm giá sản phẩm này?', body: <><strong>{item.name}</strong> sẽ bán <strong>{formatVnd(next)}</strong> thay vì {formatVnd(item.price)} (giảm 20% so với giá gốc {formatVnd(base)}). Khách thấy giá mới ngay. Muốn đổi lại, sửa giá ở mục Sản phẩm.</>,
                  confirmLabel: `Bán giá ${formatVnd(next)}`, action: async () => { await api.triggerAdminClearance(item.productId, 20); await reload(); notify('Đã đổi giá.'); },
                })}>Giảm giá</Button>}</div>
            </li>
          );
        })}</ul>
      </Panel>
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </div>
  );
}

const AI_TOOLS: Record<string, string> = { ai_chat: 'Trợ lý chat', ai_stylist: 'Gợi ý phối đồ', ai_tryon: 'Phòng thử đồ AI' };
const rate = (group: { visits: number; buyers: number }) => group.visits ? (group.buyers / group.visits) * 100 : 0;
const percent = (value: number) => `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;

function AiReport({ analytics }: { analytics: AdminData['analytics'] }) {
  const ai = analytics.aiImpact;
  if (!ai) return <EmptyState title="Chưa có số liệu" />;
  const share = ai.storeRevenue ? (ai.total.revenue / ai.storeRevenue) * 100 : 0;
  const groups = [{ label: 'Có dùng AI', color: '#2F45C5', ...ai.withAi }, { label: 'Không dùng AI', color: '#8A92A6', ...ai.withoutAi }];
  const top = Math.max(...groups.map(rate), 1);
  return (
    <div className="space-y-5">
      <Panel title="Tỷ lệ mua hàng" hint="So sánh các lượt ghé có dùng và không dùng công cụ AI. Người đang muốn mua cũng hay dùng AI hơn, nên chênh lệch này không chứng minh AI là nguyên nhân.">
        <ul className="max-w-[640px] space-y-4 text-[15px]">
          {groups.map((group) => (
            <li key={group.label}>
              <div className="flex flex-wrap justify-between gap-x-4"><strong>{group.label}</strong><span className="price-num text-[#414757]">{group.visits ? <><strong>{percent(rate(group))}</strong> · {group.buyers} trên {group.visits} lượt ghé có mua</> : 'Chưa có lượt ghé nào'}</span></div>
              <div className="mt-1.5 h-3 rounded-full bg-[#EEF0F4]" aria-hidden><div className="h-full rounded-full" style={{ width: `${(rate(group) / top) * 100}%`, background: group.color }} /></div>
            </li>
          ))}
        </ul>
        {Math.min(ai.withAi.visits, ai.withoutAi.visits) < 30 && <p className="mt-4 text-[14px] text-[#5C6274]">Mới có ít lượt ghé, tỷ lệ còn có thể thay đổi nhiều.</p>}
      </Panel>
      <Panel title="Bán được từ gợi ý của AI" hint="Món khách thêm vào giỏ ngay từ trợ lý chat, trang phối đồ hoặc phòng thử đồ. Không gồm đơn hủy và hàng đã trả.">
        <p className="mb-3 text-[15px]"><strong className="price-num font-heading text-[24px]">{formatVnd(ai.total.revenue)}</strong> từ {ai.total.orders} đơn, {percent(share)} tiền hàng đã bán.</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-[14.5px]">
          <thead><tr className="border-b border-[#D9DDE6]"><th className="py-2 pr-3">Công cụ</th><th className="pr-3 text-right">Lượt ghé có dùng</th><th className="pr-3 text-right">Tỷ lệ mua sau đó</th><th className="pr-3 text-right">Số món bán</th><th className="text-right">Tiền hàng</th></tr></thead>
          <tbody>{ai.tools.map((tool: { event: string; visits: number; buyers: number; units: number; revenue: number }) => (
            <tr key={tool.event} className="price-num border-b border-[#EEF0F4]"><td className="py-2.5 pr-3 font-medium">{AI_TOOLS[tool.event]}</td><td className="pr-3 text-right">{tool.visits}</td><td className="pr-3 text-right">{tool.visits ? percent(rate(tool)) : 'Chưa có'}</td><td className="pr-3 text-right">{tool.units}</td><td className="text-right">{formatVnd(tool.revenue)}</td></tr>
          ))}</tbody></table></div>
      </Panel>
    </div>
  );
}

export function AdminReportsTab({ data }: { data: AdminData }) {
  const [view, setView] = useState<'sales' | 'ai' | 'profit' | 'ideas'>('sales');
  return (
    <div className="space-y-5">
      <PageHead title="Báo cáo" />
      <FilterTabs label="Loại báo cáo" value={view} onChange={setView} options={[{ key: 'sales', label: 'Doanh thu' }, { key: 'ai', label: 'Hiệu quả AI' }, { key: 'profit', label: 'Lãi ước tính' }, { key: 'ideas', label: 'Gợi ý size và giá' }]} />
      {view === 'sales' ? <Sales analytics={data.analytics} /> : view === 'ai' ? <AiReport analytics={data.analytics} /> : view === 'profit' ? <Profit analytics={data.analytics} /> : <Suggestions data={data} />}
    </div>
  );
}
