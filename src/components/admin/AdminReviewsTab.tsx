import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, RefreshCw, Send, Star } from 'lucide-react';
import { api, formatDateVi } from '../../lib/api';

interface AdminReviewsTabProps {
  adminReviews: any[];
  reviewsLoading: boolean;
  fetchReviews: () => Promise<void>;
  fetchAnalytics: () => Promise<void>;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function AdminReviewsTab({
  adminReviews,
  reviewsLoading,
  fetchReviews,
  fetchAnalytics,
  notify,
}: AdminReviewsTabProps) {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
            CHĂM SÓC KHÁCH HÀNG &amp; KIỂM DUYỆT ĐÁNH GIÁ
          </span>
          <h2 className="mt-0.5 font-heading text-[19px] font-extrabold text-[#141722]">
            Phản hồi chính thức “Phản hồi từ FitMate” ({adminReviews.length} đánh giá)
          </h2>
        </div>
        <button
          type="button"
          onClick={fetchReviews}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3.5 py-2 text-[12.5px] font-bold text-[#141722] hover:bg-[#ECEEF3] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Làm mới danh sách
        </button>
      </div>

      {reviewsLoading ? (
        <div className="py-12 text-center text-[14px] text-[#596070]">Đang tải đánh giá khách hàng...</div>
      ) : (
        <div className="space-y-4">
          {adminReviews.map((rv) => (
            <div
              key={`${rv.productId}-${rv.id}`}
              className={`rounded-2xl border p-5 space-y-3.5 transition ${
                rv.hidden ? 'border-dashed border-red-200 bg-red-50/30 opacity-80' : 'border-[#E5E7EB] bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  {rv.productImage && (
                    <img
                      src={rv.productImage}
                      alt={rv.productName}
                      className="h-14 w-11 rounded-xl object-cover bg-[#F4F5F7] shrink-0"
                    />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/product/${rv.productId}`}
                        className="font-heading text-[14.5px] font-extrabold text-[#141722] hover:text-[#2F45C5]"
                      >
                        {rv.productName}
                      </Link>
                      <span className="inline-flex items-center gap-0.5 text-amber-500">
                        {Array.from({ length: rv.rating || 5 }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-amber-400" />
                        ))}
                      </span>
                      {rv.hidden && (
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                          Đã ẩn khỏi trang sản phẩm
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-[#596070]">
                      <strong>{rv.author}</strong> · Size {rv.purchasedSize} · {formatDateVi(rv.createdAt)}
                    </p>
                    <p className="mt-1.5 text-[14px] text-[#141722]">{rv.comment}</p>
                    {rv.photos && rv.photos.length > 0 && (
                      <div className="mt-2 flex gap-2">
                        {rv.photos.map((src: string, idx: number) => (
                          <img
                            key={idx}
                            src={src}
                            alt="Ảnh khách đánh giá"
                            className="h-14 w-14 rounded-lg object-cover border border-[#E5E7EB]"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await api.toggleHideReview(rv.productId, rv.id);
                      await fetchReviews();
                      notify(
                        res.hidden
                          ? 'Đã ẩn đánh giá spam khỏi trang sản phẩm.'
                          : 'Đã hiển thị lại đánh giá trên trang sản phẩm.',
                        'info'
                      );
                    } catch (err: any) {
                      notify(err.message || 'Không thể cập nhật trạng thái đánh giá.', 'warning');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-bold cursor-pointer ${
                    rv.hidden
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'border-[#E5E7EB] bg-white text-[#596070] hover:border-red-200 hover:bg-red-50 hover:text-red-600'
                  }`}
                >
                  {rv.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>{rv.hidden ? 'Hiện lại' : 'Ẩn spam'}</span>
                </button>
              </div>

              {rv.adminReply && (
                <div className="rounded-xl border-l-2 border-[#141722] bg-[#F8F9FB] px-4 py-2.5 text-[13px]">
                  <p className="font-bold text-[#141722]">
                    Phản hồi từ FitMate ({rv.adminReply.repliedBy}) · {formatDateVi(rv.adminReply.repliedAt)}
                  </p>
                  <p className="mt-0.5 text-[#4E566A]">{rv.adminReply.text}</p>
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={replyDrafts[rv.id] ?? rv.adminReply?.text ?? ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rv.id]: e.target.value }))}
                  placeholder="Nhập phản hồi chính thức từ FitMate Store Sài Gòn (hiển thị ngay dưới đánh giá)..."
                  className="h-10 flex-1 rounded-xl border border-[#D1D5DB] bg-white px-3.5 text-[13.5px] text-[#141722] focus:border-[#141722] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={replyBusyId === rv.id}
                  onClick={async () => {
                    const text = (replyDrafts[rv.id] ?? rv.adminReply?.text ?? '').trim();
                    if (text.length < 3) {
                      notify('Vui lòng nhập nội dung phản hồi tối thiểu 3 ký tự.', 'warning');
                      return;
                    }
                    setReplyBusyId(rv.id);
                    try {
                      await api.replyAdminReview(rv.productId, rv.id, text);
                      await fetchReviews();
                      await fetchAnalytics();
                      notify('Đã đăng phản hồi chính thức từ FitMate lên trang sản phẩm!');
                    } catch (err: any) {
                      notify(err.message || 'Không thể gửi phản hồi.', 'warning');
                    } finally {
                      setReplyBusyId(null);
                    }
                  }}
                  className="btn-primary inline-flex h-10 items-center justify-center gap-1.5 px-4 text-[12.5px] cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{replyBusyId === rv.id ? 'Đang gửi...' : 'Gửi phản hồi FitMate'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
