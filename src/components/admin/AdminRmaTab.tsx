import React, { useEffect, useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { api, formatDateVi } from '../../lib/api';
import type { ReturnAdvice, RmaRequest } from '../../types';
import { Badge, Button, ConfirmDialog, EmptyState, FilterTabs, PageHead, type ConfirmRequest } from './adminUi';
import { stockGroups, type AdminData } from './adminData';

const ADVICE = {
  approve: { label: 'Nên đồng ý', tone: 'green' },
  check: { label: 'Nên hỏi lại khách', tone: 'amber' },
  reject: { label: 'Nên từ chối', tone: 'red' },
} as const;

function Advice({ advice, notify }: { advice: ReturnAdvice; notify: AdminData['notify'] }) {
  const copy = () => navigator.clipboard.writeText(advice.message).then(() => notify('Đã chép tin nhắn cho khách.')).catch(() => notify('Trình duyệt không cho chép. Hãy bôi đen để chép.', 'warning'));
  return (
    <div className="mt-2 max-w-[70ch] rounded-lg bg-[#F7F8FC] px-3 py-2.5">
      <p className="flex flex-wrap items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-[#2F45C5]" aria-hidden /> Trợ lý gợi ý <Badge tone={ADVICE[advice.recommend].tone}>{ADVICE[advice.recommend].label}</Badge></p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">{advice.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
      {advice.message && (
        <details className="mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-[#2F45C5] lg:min-h-9">Tin nhắn soạn sẵn cho khách</summary>
          <p className="leading-relaxed">{advice.message}</p>
          <Button className="mt-2" onClick={copy}><Copy className="h-4 w-4" aria-hidden /> Chép tin nhắn</Button>
        </details>
      )}
    </div>
  );
}

export function AdminRmaTab({ data }: { data: AdminData }) {
  const { analytics, products, notify, reload } = data;
  const requests = analytics.rmaRequests;
  const pending = requests.filter((rma) => rma.status === 'pending');
  const [view, setView] = useState<'pending' | 'done'>('pending');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [advice, setAdvice] = useState<Record<string, ReturnAdvice>>({});
  // The page's data refreshes itself, and stock may change with it. Without advice the page works as before.
  useEffect(() => {
    if (!data.analytics.rmaRequests.some((rma) => rma.status === 'pending')) return;
    let current = true;
    api.getReturnAdvice().then((res) => { if (current) setAdvice(res.advice); }).catch(() => {});
    return () => { current = false; };
  }, [data.analytics]);
  const list = view === 'pending' ? pending : requests.filter((rma) => rma.status !== 'pending');

  const wanted = (rma: RmaRequest) => {
    const exchange = Boolean(rma.targetSize) && rma.targetSize !== 'Hoàn trả' && rma.targetSize !== rma.oldSize;
    const product = products.find((entry) => entry.id === rma.productId);
    const groups = product ? stockGroups(product) : [];
    const group = groups.find((entry) => rma.colorSlug ? entry.slug === rma.colorSlug : entry.label === rma.color) || groups[0];
    const stock = group?.variants.find((variant) => variant.size === rma.targetSize)?.stock ?? 0;
    return { exchange, image: group?.image || product?.image, stock };
  };

  const resolve = (rma: RmaRequest, decision: 'approve' | 'reject') => async (note: string) => {
    await api.resolveAdminRma(rma.id, { decision, ...(note ? { note } : {}) });
    await reload();
    notify(decision === 'approve' ? 'Đã đồng ý và cập nhật kho.' : 'Đã từ chối và báo cho khách.');
  };

  return (
    <div className="space-y-4">
      <PageHead title="Đổi trả" hint="Khách được đổi size hoặc trả hàng trong 15 ngày. Duyệt xong, kho tự cộng size khách trả và trừ size khách lấy." />
      <FilterTabs label="Lọc yêu cầu" value={view} onChange={setView}
        options={[{ key: 'pending', label: 'Chờ duyệt', count: pending.length }, { key: 'done', label: 'Đã xử lý', count: requests.length - pending.length }]} />
      {list.length === 0 && <EmptyState title={view === 'pending' ? 'Không có yêu cầu nào chờ duyệt' : 'Chưa xử lý yêu cầu nào'}>Khách gửi yêu cầu từ trang tra cứu đơn hàng.</EmptyState>}
      <ul className="space-y-3">
        {list.map((rma) => {
          const { exchange, image, stock } = wanted(rma);
          const short = exchange && stock < rma.quantity;
          return (
            <li key={rma.id} className="flex flex-col gap-4 rounded-xl border border-[#E1E4EC] bg-white p-4 sm:p-5 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 gap-4">
                {image && <img src={image} alt="" className="h-20 w-15 shrink-0 rounded-md bg-[#F1F3F7] object-cover" />}
                <div className="min-w-0 space-y-0.5 text-[14.5px]">
                  <p className="font-heading text-[16px] font-bold">
                    {exchange ? <>Đổi size {rma.oldSize} sang {rma.targetSize}</> : <>Trả hàng size {rma.oldSize}</>} · {rma.quantity} cái
                  </p>
                  <p>{rma.productName}{rma.color ? `, ${rma.color}` : ''}</p>
                  <p>Lý do: {rma.reason}</p>
                  {rma.refundAccount && <p>Nhận tiền hoàn: <strong>{rma.refundAccount}</strong></p>}
                  <p className="text-[#5C6274]">{rma.customerName}, <a className="font-semibold text-[#2F45C5] hover:underline" href={`tel:${rma.customerPhone}`}>{rma.customerPhone}</a> · Đơn {rma.orderId} · {formatDateVi(rma.createdAt)}</p>
                  {rma.status !== 'pending' && (
                    <p className="flex flex-wrap items-center gap-2 pt-1">
                      <Badge tone={rma.status === 'approved' ? 'green' : 'neutral'}>{rma.status === 'approved' ? 'Đã đồng ý' : 'Đã từ chối'}</Badge>
                      {rma.resolvedBy && <span className="text-[#5C6274]">{rma.resolvedBy}</span>}
                      {rma.staffNote && <span>{rma.staffNote}</span>}
                    </p>
                  )}
                  {rma.status === 'pending' && advice[rma.id] && <Advice advice={advice[rma.id]} notify={notify} />}
                  {rma.status === 'pending' && exchange && !advice[rma.id] && (
                    <p className={`font-semibold ${short ? 'text-[#B42318]' : 'text-[#0B5B33]'}`}>
                      {short ? `Kho không đủ size ${rma.targetSize} (còn ${stock}). Gọi khách chọn size khác hoặc nhập thêm hàng.` : `Kho còn ${stock} cái size ${rma.targetSize}.`}
                    </p>
                  )}
                </div>
              </div>
              {rma.status === 'pending' && (
                <div className="flex gap-2">
                  <Button className="flex-1 lg:flex-none" onClick={() => setConfirm({
                    title: 'Từ chối yêu cầu này?', body: 'Khách sẽ nhận được lý do bạn ghi bên dưới.',
                    reasonLabel: 'Lý do từ chối', reasonDraft: advice[rma.id]?.rejectNote, confirmLabel: 'Từ chối', danger: true, action: resolve(rma, 'reject'),
                  })}>Từ chối</Button>
                  <Button tone="primary" disabled={short} className="flex-1 lg:flex-none" onClick={() => setConfirm({
                    title: exchange ? 'Đồng ý đổi size?' : 'Đồng ý nhận lại hàng?',
                    body: exchange
                      ? <>Kho cộng {rma.quantity} cái size {rma.oldSize} và trừ {rma.quantity} cái size {rma.targetSize}. Nhớ gửi size mới cho khách.</>
                      : <>Kho cộng lại {rma.quantity} cái size {rma.oldSize}. Số tiền cần chuyển lại cho khách sẽ hiện ở mục Đơn hàng, phần “Cần hoàn tiền”.</>,
                    confirmLabel: 'Đồng ý', action: resolve(rma, 'approve'),
                  })}>Đồng ý</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </div>
  );
}
