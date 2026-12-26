import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Star } from 'lucide-react';
import { api, formatDateVi } from '../../lib/api';
import { Badge, Button, EmptyState, FilterTabs, PageHead, Pager, errorText, inputClass, usePaged } from './adminUi';
import type { AdminData, AdminReview } from './adminData';

function ReviewCard({ review, data }: { review: AdminReview; data: AdminData }) {
  const { notify, reload } = data;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.adminReply?.text || '');
  const [busy, setBusy] = useState('');
  const run = async (kind: string, work: () => Promise<string>) => {
    setBusy(kind);
    try {
      const message = await work();
      await reload();
      setEditing(false);
      notify(message);
    } catch (error) {
      notify(errorText(error, 'Chưa lưu được. Vui lòng thử lại.'), 'warning');
    } finally { setBusy(''); }
  };
  const draft = async () => {
    setBusy('draft');
    try {
      const { text: reply } = await api.draftReviewReply(review.productId, review.id);
      setText(reply);
      notify('Đã soạn xong. Bạn đọc và sửa lại trước khi đăng nhé.', 'info');
    } catch (error) { notify(errorText(error, 'Chưa soạn được. Vui lòng thử lại.'), 'warning'); }
    finally { setBusy(''); }
  };
  return (
    <li className="rounded-xl border border-[#E1E4EC] bg-white p-4 sm:p-5">
      <div className="flex gap-4">
        <img src={review.productImage} alt="" loading="lazy" className="h-20 w-15 shrink-0 rounded-md bg-[#F1F3F7] object-cover" />
        <div className="min-w-0 flex-1 text-[14.5px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1 font-semibold">
              <span className="flex" aria-hidden>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-4 w-4 ${i < review.rating ? 'fill-[#E8A317] text-[#E8A317]' : 'text-[#CDD2DD]'}`} />)}</span>
              {review.rating}/5
            </span>
            {review.hidden && <Badge>Đang ẩn với khách</Badge>}
          </div>
          <p className="mt-1.5 text-[15.5px] leading-relaxed">{review.comment}</p>
          <p className="mt-1 text-[13.5px] text-[#5C6274]">{review.author} · {formatDateVi(review.createdAt)}</p>
          <p className="text-[13.5px]"><Link to={`/product/${review.productId}`} target="_blank" className="font-medium text-[#2F45C5] hover:underline">{review.productName}</Link>, size {review.purchasedSize}</p>
          {review.photos && review.photos.length > 0 && (
            <div className="mt-2 flex gap-2">{review.photos.map((src, index) => <img key={index} src={src} alt={`Ảnh ${index + 1} khách gửi`} className="h-20 w-20 rounded-lg object-cover" />)}</div>
          )}
        </div>
      </div>
      {review.adminReply && !editing ? (
        <div className="mt-4 rounded-lg bg-[#F1F3F7] px-4 py-3 text-[14.5px]">
          <p className="font-semibold">Shop đã trả lời <span className="font-normal text-[#5C6274]">· {review.adminReply.repliedBy}, {formatDateVi(review.adminReply.repliedAt)}</span></p>
          <p className="mt-0.5">{review.adminReply.text}</p>
        </div>
      ) : (!review.hidden || editing) && (
        <label className="mt-4 block">
          <span className="mb-1 block text-[14px] font-semibold">Trả lời khách</span>
          <textarea rows={text.length > 80 ? 5 : 2} maxLength={350} value={text} onChange={(event) => setText(event.target.value)} className={`${inputClass} h-auto py-2`} />
        </label>
      )}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button tone="quiet" busy={busy === 'hide'} onClick={() => run('hide', async () => {
          const res = await api.toggleHideReview(review.productId, review.id);
          return res.hidden ? 'Đã ẩn đánh giá. Khách không còn thấy nữa.' : 'Đã hiện lại đánh giá.';
        })}>{review.hidden ? 'Hiện lại' : 'Ẩn đánh giá'}</Button>
        {(!review.adminReply || editing) && (!review.hidden || editing) && (
          <Button busy={busy === 'draft'} onClick={draft}>{busy !== 'draft' && <Sparkles className="h-4 w-4" aria-hidden />} Soạn giúp</Button>
        )}
        {review.adminReply && !editing ? <Button onClick={() => setEditing(true)}>Sửa câu trả lời</Button>
          : (!review.hidden || editing) && (
            <Button tone="primary" busy={busy === 'reply'} disabled={text.trim().length < 3} onClick={() => run('reply', async () => {
              await api.replyAdminReview(review.productId, review.id, text.trim());
              return 'Đã đăng câu trả lời.';
            })}>Đăng trả lời</Button>
          )}
      </div>
    </li>
  );
}

export function AdminReviewsTab({ data }: { data: AdminData }) {
  const [view, setView] = useState<'open' | 'answered' | 'hidden'>('open');
  const views = {
    open: data.reviews.filter((review) => !review.adminReply && !review.hidden),
    answered: data.reviews.filter((review) => review.adminReply && !review.hidden),
    hidden: data.reviews.filter((review) => review.hidden),
  };
  const list = [...views[view]].sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
  const { page, pages, setPage, visible } = usePaged(list, 15, view);
  return (
    <div className="space-y-4">
      <PageHead title="Đánh giá của khách" hint="Đánh giá thấp sao nằm trên cùng để trả lời trước." />
      <FilterTabs label="Lọc đánh giá" value={view} onChange={setView} options={[
        { key: 'open', label: 'Chưa trả lời', count: views.open.length },
        { key: 'answered', label: 'Đã trả lời', count: views.answered.length },
        { key: 'hidden', label: 'Đang ẩn', count: views.hidden.length },
      ]} />
      {!list.length && <EmptyState title={view === 'open' ? 'Đã trả lời hết đánh giá' : 'Chưa có đánh giá nào ở mục này'} />}
      <ul className="space-y-3">{visible.map((review) => <ReviewCard key={`${review.productId}-${review.id}`} review={review} data={data} />)}</ul>
      <Pager page={page} pages={pages} onChange={setPage} />
    </div>
  );
}
