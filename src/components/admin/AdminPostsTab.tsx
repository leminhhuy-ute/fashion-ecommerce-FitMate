import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import { api, formatDateVi } from '../../lib/api';
import { Badge, Button, EmptyState, Field, PageHead, Panel, errorText, inputClass } from './adminUi';
import { isSoldOut, type AdminData } from './adminData';

const CHANNELS = ['Bài Facebook', 'Video TikTok', 'Ảnh Instagram'];

export function AdminPostsTab({ data }: { data: AdminData }) {
  const { products, analytics, notify, reload } = data;
  const options = products.filter((product) => !product.discontinued && !isSoldOut(product));
  const [productId, setProductId] = useState(options[0]?.id || '');
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [busy, setBusy] = useState('');
  const drafts = (analytics.marketingDrafts || []) as Array<{ id: string; title: string; content: string; status: string; createdAt: string }>;
  const run = async (key: string, work: () => Promise<unknown>, message: string) => {
    setBusy(key);
    try { await work(); await reload(); notify(message); }
    catch (error) { notify(errorText(error, 'Chưa làm được. Vui lòng thử lại.'), 'warning'); }
    finally { setBusy(''); }
  };
  return (
    <div className="space-y-5">
      <PageHead title="Bài đăng" hint="Trợ lý AI viết bản nháp giới thiệu sản phẩm. Trang này không tự đăng lên mạng xã hội, bạn chép nội dung rồi tự đăng." />
      <Panel title="Tạo bản nháp">
        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
          <Field label="Sản phẩm">{(props) => <select {...props} value={productId} onChange={(event) => setProductId(event.target.value)} className={inputClass}>{options.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select>}</Field>
          <Field label="Đăng ở đâu">{(props) => <select {...props} value={channel} onChange={(event) => setChannel(event.target.value)} className={inputClass}>{CHANNELS.map((entry) => <option key={entry}>{entry}</option>)}</select>}</Field>
          <Button tone="primary" className="lg:min-h-11" busy={busy === 'new'} disabled={!productId} onClick={() => run('new', () => api.generateMarketingCopy(productId, channel), 'Đã tạo bản nháp.')}>Tạo bản nháp</Button>
        </div>
      </Panel>
      {!drafts.length && <EmptyState title="Chưa có bản nháp nào" />}
      <ul className="space-y-3">
        {drafts.map((draft) => {
          const content = draft.content.replace(/^\[Bản nháp chờ duyệt\]\s*/, '');
          return (
            <li key={draft.id} className="rounded-xl border border-[#E1E4EC] bg-white p-4 text-[14.5px] sm:p-5">
              <p className="flex flex-wrap items-center gap-2"><strong className="text-[15.5px]">{draft.title}</strong>
                <Badge tone={draft.status === 'approved' ? 'green' : draft.status === 'rejected' ? 'neutral' : 'amber'}>{draft.status === 'approved' ? 'Dùng được' : draft.status === 'rejected' ? 'Không dùng' : 'Chưa xem'}</Badge></p>
              <p className="mt-1.5 max-w-[75ch] whitespace-pre-line leading-relaxed">{content}</p>
              <p className="mt-1 text-[13.5px] text-[#5C6274]">{formatDateVi(draft.createdAt)}</p>
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                {draft.status === 'pending_approval' && <>
                  <Button busy={busy === `${draft.id}-no`} onClick={() => run(`${draft.id}-no`, () => api.updateMarketingDraft(draft.id, 'rejected'), 'Đã đánh dấu không dùng.')}>Không dùng</Button>
                  <Button busy={busy === `${draft.id}-yes`} onClick={() => run(`${draft.id}-yes`, () => api.updateMarketingDraft(draft.id, 'approved'), 'Đã đánh dấu dùng được.')}>Dùng được</Button>
                </>}
                {draft.status !== 'rejected' && <Button tone="primary" onClick={() => navigator.clipboard.writeText(content).then(() => notify('Đã chép nội dung.')).catch(() => notify('Trình duyệt không cho chép. Hãy bôi đen để chép.', 'warning'))}><Copy className="h-4 w-4" /> Chép nội dung</Button>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
