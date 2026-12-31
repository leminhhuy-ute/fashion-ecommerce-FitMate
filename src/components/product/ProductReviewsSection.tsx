import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, ImagePlus, MessageSquarePlus, Star, X } from 'lucide-react';
import { api, formatDateVi } from '../../lib/api';
import type { Product, ProductReview, User, UserProfile } from '../../types';

interface ProductReviewsSectionProps {
  product: Product;
  setProduct: React.Dispatch<React.SetStateAction<Product | null>>;
  reviews: ProductReview[];
  setReviews: React.Dispatch<React.SetStateAction<ProductReview[]>>;
  fitBreakdown: { tightPct: number; perfectPct: number; loosePct: number };
  setFitBreakdown?: React.Dispatch<React.SetStateAction<{ tightPct: number; perfectPct: number; loosePct: number }>>;
  reviewSummary?: string | null;
  verifiedPct?: number;
  activeVariants: Product['variants'];
  selectedSize: string;
  heightCm: number | null;
  setHeightCm: React.Dispatch<React.SetStateAction<number | null>>;
  weightKg: number | null;
  setWeightKg: React.Dispatch<React.SetStateAction<number | null>>;
  user: User | null;
  profile: UserProfile | null;
  vi: boolean;
  openAuthModal: (mode: 'login' | 'register') => void;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function ProductReviewsSection({
  product,
  setProduct,
  reviews,
  setReviews,
  fitBreakdown,
  setFitBreakdown,
  reviewSummary,
  verifiedPct = 0,
  activeVariants,
  selectedSize,
  heightCm,
  setHeightCm,
  weightKg,
  setWeightKg,
  user,
  profile,
  vi,
  openAuthModal,
  notify,
}: ProductReviewsSectionProps) {
  const [reviewFilter, setReviewFilter] = useState<'all' | '5' | '4' | 'perfect' | 'loose' | 'tight' | 'photos' | 'similar'>('all');
  const [reviewSizeFilter, setReviewSizeFilter] = useState<string>('all');
  // The "Viết đánh giá" link on a delivered order opens the form straight away
  const { hash } = useLocation();
  const section = useRef<HTMLElement>(null);
  const [showReviewForm, setShowReviewForm] = useState(false);
  useEffect(() => {
    if (hash !== '#viet-danh-gia' || !user) return;
    setShowReviewForm(true);
    section.current?.scrollIntoView();
  }, [hash, user?.id, product.id]);
  // "Similar to me" only means something once we know the shopper's own height and weight
  const knowsMySize = Boolean(heightCm && weightKg);
  const isFitTwin = (r: ProductReview) =>
    Boolean(
      heightCm && weightKg && r.heightCm && r.weightKg &&
        Math.abs(r.heightCm - heightCm) <= 5 && Math.abs(r.weightKg - weightKg) <= 5
    );
  const [revAuthor, setRevAuthor] = useState(user?.name || '');
  const [revRating, setRevRating] = useState(5);
  const [revFit, setRevFit] = useState<'tight' | 'perfect' | 'loose'>('perfect');
  const [revComment, setRevComment] = useState('');
  const [revPhotos, setRevPhotos] = useState<string[]>([]);
  const [reviewLightboxSrc, setReviewLightboxSrc] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const totalRev = Math.max(1, reviews.length);
  const starCounts = [5, 4, 3, 2, 1].map((st) => ({
    star: st,
    count: reviews.filter((r) => Math.round(r.rating) === st).length,
  }));
  const fitDotLeft = Math.max(
    12,
    Math.min(88, Math.round(50 + (fitBreakdown.loosePct - fitBreakdown.tightPct) * 0.38))
  );

  return (
    <section ref={section} id="reviews" className="mt-12 rounded-3xl border border-[#E5E7EB] bg-white p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h2 className="font-heading text-[22px] font-extrabold text-[#141722] sm:text-[26px]">
            {vi ? 'Đánh giá sản phẩm' : 'Product & Fit Reviews'}
          </h2>
          <p className="mt-0.5 text-[14px] text-[#596070]">
            {vi
              ? 'Đối chiếu chiều cao, cân nặng & cảm nhận phom áo thực tế trước khi chọn size.'
              : 'Compare real buyer height, weight, and garment fit feedback.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              openAuthModal('login');
              notify('Vui lòng đăng nhập tài khoản FitClub để gửi đánh giá sản phẩm.', 'info');
              return;
            }
            if (!revAuthor && user?.name) setRevAuthor(user.name);
            setShowReviewForm((v) => !v);
          }}
          className="btn-secondary inline-flex items-center gap-2 px-4 text-[13.5px] cursor-pointer"
        >
          <MessageSquarePlus className="h-4 w-4 text-[#141722]" />
          <span>{showReviewForm ? (vi ? 'Đóng biểu mẫu' : 'Close Form') : vi ? 'Viết đánh giá' : 'Write a Review'}</span>
        </button>
      </div>

      {/* 3-Column Uniqlo / Shopee Mall Summary: Rating Score + Star Breakdown + Visual Fit Scale */}
      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] px-5 py-8 text-center">
          <p className="font-heading text-[16px] font-bold text-[#141722]">
            {vi ? 'Sản phẩm chưa có đánh giá' : 'No reviews yet'}
          </p>
          <p className="mt-1 text-[14px] text-[#596070]">
            {vi ? 'Hãy là người đầu tiên chia sẻ về chất vải và độ vừa.' : 'Be the first to share how it fits and feels.'}
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-6 rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] p-5 lg:grid-cols-12 items-center">
        <div className="lg:col-span-3 flex items-center gap-4 border-b lg:border-b-0 lg:border-r border-[#E5E7EB] pb-4 lg:pb-0 lg:pr-5">
          <div className="text-center">
            <p className="price-num font-heading text-[42px] leading-none font-extrabold text-[#141722]">
              {product.rating.toFixed(1)}
            </p>
            <div className="mt-1.5 flex items-center justify-center gap-0.5 text-amber-400">
              {[1, 2, 3, 4, 5].map((st) => (
                <Star key={st} className={`h-4 w-4 ${st <= Math.round(product.rating) ? 'fill-amber-400' : 'text-[#D1D5DB]'}`} />
              ))}
            </div>
            <p className="mt-1 text-[12px] font-semibold text-[#596070]">
              {Math.max(product.reviewCount, reviews.length)} {vi ? 'lượt đánh giá' : 'reviews'}
            </p>
          </div>
          <div className="text-[12.5px] text-[#596070] space-y-1">
            <p className="font-bold text-emerald-700">
              ✓ {fitBreakdown.perfectPct}% {vi ? 'mặc Chuẩn size' : 'True to Size'}
            </p>
            {verifiedPct > 0 && (
              <p>{vi ? `${verifiedPct}% đánh giá từ đơn hàng đã giao.` : `${verifiedPct}% from delivered orders.`}</p>
            )}
            {reviewSummary && <p className="max-w-[340px] text-[#141722]">{reviewSummary}</p>}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-1.5 border-b lg:border-b-0 lg:border-r border-[#E5E7EB] pb-4 lg:pb-0 lg:pr-5">
          {starCounts.map(({ star, count }) => {
            const pct = Math.round((count / totalRev) * 100);
            return (
              <div key={star} className="flex items-center gap-2.5 text-[12px]">
                <span className="w-11 shrink-0 font-bold text-[#141722]">{star} Sao</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                </div>
                <span className="price-num w-9 text-right font-semibold text-[#596070]">{pct}%</span>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-5 space-y-3 lg:pl-2">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="font-bold text-[#141722]">
              {vi ? 'Thang đo độ vừa thực tế từ khách mặc:' : 'Customer Fit Scale:'}
            </span>
            <span className="rounded-full bg-white border border-[#E5E7EB] px-2.5 py-0.5 text-[11.5px] font-bold text-[#2F45C5]">
              {vi ? 'Chuẩn bảng size FitMate' : 'True to Size'}
            </span>
          </div>

          <div className="relative pt-2 pb-1">
            <div className="h-2.5 w-full rounded-full bg-[#E5E7EB] relative">
              <div className="absolute inset-y-0 left-1/3 right-1/3 rounded-full bg-[#141722]/20" />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#141722] shadow-md"
                style={{ left: `${fitDotLeft}%` }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
              </span>
            </div>
            <div className="mt-2.5 flex justify-between text-[11.5px] font-semibold text-[#596070]">
              <span>{vi ? `Hơi ôm (${fitBreakdown.tightPct}%)` : `Snug (${fitBreakdown.tightPct}%)`}</span>
              <span className="font-bold text-[#141722]">
                {vi ? `Chuẩn size (${fitBreakdown.perfectPct}%)` : `True (${fitBreakdown.perfectPct}%)`}
              </span>
              <span>{vi ? `Rộng (${fitBreakdown.loosePct}%)` : `Relaxed (${fitBreakdown.loosePct}%)`}</span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Submit Review Form */}
      {showReviewForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (revComment.trim().length < 4) {
              notify('Vui lòng nhập nhận xét tối thiểu 4 ký tự.', 'warning');
              return;
            }
            setSubmittingReview(true);
            try {
              const res = await api.addProductReview(product.id, {
                author: revAuthor.trim() || user?.name || 'Khách hàng FitMate',
                rating: revRating,
                fit: revFit,
                purchasedSize: selectedSize || product.variants[0]?.size || 'M',
                heightCm: heightCm || undefined,
                weightKg: weightKg || undefined,
                comment: revComment.trim(),
                photos: revPhotos,
              });
              setReviews(res.reviews);
              if (res.fitBreakdown && setFitBreakdown) {
                setFitBreakdown(res.fitBreakdown);
              }
              setProduct((prev) => (prev ? { ...prev, rating: res.rating, reviewCount: res.reviewCount } : prev));
              setRevComment('');
              setRevPhotos([]);
              setShowReviewForm(false);
              notify('Cảm ơn bạn đã gửi đánh giá sản phẩm!');
            } catch (err: any) {
              notify(err.message || 'Không thể gửi đánh giá lúc này.', 'warning');
            } finally {
              setSubmittingReview(false);
            }
          }}
          className="rounded-2xl border border-[#C5D5FF] bg-[#F8FAFF] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="text-[12.5px] font-semibold text-[#222637]">{vi ? 'Tên hiển thị' : 'Your name'}</label>
              <input
                value={revAuthor}
                onChange={(e) => setRevAuthor(e.target.value)}
                placeholder={vi ? 'Tên của bạn' : 'Your name'}
                className="mt-1 h-10 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="rev-rating" className="text-[12.5px] font-semibold text-[#222637]">{vi ? 'Mức hài lòng' : 'Rating'}</label>
              <select id="rev-rating"
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px]"
              >
                <option value={5}>5 Sao — Rất hài lòng</option>
                <option value={4}>4 Sao — Tốt</option>
                <option value={3}>3 Sao — Bình thường</option>
                <option value={2}>2 Sao — Chưa hài lòng</option>
                <option value={1}>1 Sao — Rất không hài lòng</option>
              </select>
            </div>
            <div>
              <label htmlFor="rev-fit" className="text-[12.5px] font-semibold text-[#222637]">{vi ? 'Cảm nhận độ vừa' : 'Fit feel'}</label>
              <select id="rev-fit"
                value={revFit}
                onChange={(e) => setRevFit(e.target.value as any)}
                className="mt-1 h-10 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px]"
              >
                <option value="perfect">{vi ? 'Chuẩn size' : 'True to size'}</option>
                <option value="loose">{vi ? 'Rộng thoải mái' : 'Relaxed'}</option>
                <option value="tight">{vi ? 'Hơi ôm' : 'Slightly snug'}</option>
              </select>
            </div>
            <div>
              <label className="text-[12.5px] font-semibold text-[#222637]">
                {vi ? 'Số đo tham khảo (cm / kg)' : 'Height / Weight'}
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="number"
                  value={heightCm ?? ''}
                  onChange={(e) => setHeightCm(Number(e.target.value) || null)}
                  className="h-10 w-1/2 rounded-xl border border-[#D5DCF0] bg-white px-2.5 text-[13.5px]"
                  placeholder={vi ? 'Cao (cm)' : 'Height (cm)'}
                />
                <input
                  type="number"
                  value={weightKg ?? ''}
                  onChange={(e) => setWeightKg(Number(e.target.value) || null)}
                  className="h-10 w-1/2 rounded-xl border border-[#D5DCF0] bg-white px-2.5 text-[13.5px]"
                  placeholder={vi ? 'Nặng (kg)' : 'Weight (kg)'}
                />
              </div>
            </div>
          </div>
          <div>
            <label className="text-[12.5px] font-semibold text-[#222637]">
              {vi ? 'Chia sẻ trải nghiệm chất vải & phom dáng *' : 'Your review *'}
            </label>
            <textarea
              rows={3}
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder={vi ? 'Chất vải thoáng mát, đường may kỹ, mặc lên đúng phom...' : 'Great fabric and fit...'}
              className="mt-1 w-full rounded-xl border border-[#D5DCF0] bg-white p-3 text-[14px]"
            />
          </div>

          {/* Optional Real Customer Photo Upload (up to 3 images) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#9CA3AF] bg-white px-3.5 py-2 text-[12.5px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer">
                <ImagePlus className="h-4 w-4 text-[#2F45C5]" />
                <span>{vi ? `Đính kèm ảnh thực tế (${revPhotos.length}/3)` : `Attach photos (${revPhotos.length}/3)`}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []).slice(0, 3 - revPhotos.length);
                    files.forEach((file) => {
                      const reader = new FileReader();
                      reader.onload = () => {
                        const img = new Image();
                        img.onload = () => {
                          const maxDim = 720;
                          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                          const canvas = document.createElement('canvas');
                          canvas.width = Math.round(img.width * scale);
                          canvas.height = Math.round(img.height * scale);
                          const ctx = canvas.getContext('2d');
                          if (ctx) {
                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                            const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
                            setRevPhotos((prev) => [...prev, dataUrl].slice(0, 3));
                          }
                        };
                        img.src = String(reader.result || '');
                      };
                      reader.readAsDataURL(file);
                    });
                    e.target.value = '';
                  }}
                />
              </label>
              <button type="submit" disabled={submittingReview} className="btn-primary px-6 text-[14px] cursor-pointer">
                {submittingReview ? 'Đang gửi...' : vi ? 'Gửi đánh giá' : 'Submit Review'}
              </button>
            </div>

            {revPhotos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {revPhotos.map((src, idx) => (
                  <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-xl border border-[#E5E7EB]">
                    <img src={src} alt={`Ảnh đánh giá ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setRevPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      )}

      {/* Filter Chips: Star / Fit / Photos + Purchased Size */}
      {reviews.length > 0 && (() => {
        const fitTwinCount = reviews.filter(isFitTwin).length;

        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: vi ? `Tất cả (${reviews.length})` : `All (${reviews.length})` },
                  {
                    id: 'similar',
                    label: `${vi ? 'Vóc dáng giống tôi' : 'My Fit-Twins'}${knowsMySize ? ` (${fitTwinCount})` : ''}`,
                  },
                  {
                    id: 'photos',
                    label: vi
                      ? `Có ảnh thật (${reviews.filter((r) => (r.photos?.length || 0) > 0).length})`
                      : `With Photos (${reviews.filter((r) => (r.photos?.length || 0) > 0).length})`,
                  },
                  { id: 'perfect', label: vi ? 'Mặc chuẩn size' : 'True to size' },
                  { id: 'loose', label: vi ? 'Hơi rộng' : 'Runs loose' },
                  { id: 'tight', label: vi ? 'Hơi chật' : 'Runs snug' },
                  { id: '5', label: '5 Sao' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReviewFilter(f.id as any)}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition cursor-pointer ${
                      reviewFilter === f.id
                        ? f.id === 'similar'
                          ? 'bg-[#2F45C5] text-white'
                          : 'bg-[#141722] text-white'
                        : f.id === 'similar'
                        ? 'border border-[#C7D4FF] bg-[#F5F8FF] text-[#2F45C5] hover:border-[#2F45C5]'
                        : 'border border-[#E5E7EB] bg-[#FAFAFB] text-[#596070] hover:border-[#141722]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="font-semibold text-[#596070] mr-1">{vi ? 'Lọc theo size mua:' : 'Filter by size:'}</span>
                {['all', ...Array.from(new Set(activeVariants.map((v) => v.size)))].map((sz) => (
                  <button
                    key={`rev-sz-${sz}`}
                    type="button"
                    onClick={() => setReviewSizeFilter(sz)}
                    className={`rounded-lg border px-2.5 py-1 font-bold transition cursor-pointer ${
                      reviewSizeFilter === sz
                        ? 'border-[#2F45C5] bg-[#EEF3FF] text-[#2F45C5]'
                        : 'border-[#E5E7EB] bg-white text-[#596070] hover:border-[#141722]'
                    }`}
                  >
                    {sz === 'all' ? (vi ? 'Mọi size' : 'All') : `Size ${sz}`}
                  </button>
                ))}
              </div>
            </div>

            {reviewFilter === 'similar' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4FF] bg-[#F8FAFF] px-4 py-2.5 text-[12.5px]">
                <span className="font-semibold text-[#1E3A8A]">
                  {!heightCm || !weightKg
                    ? vi
                      ? 'Nhập chiều cao và cân nặng của bạn để lọc đánh giá:'
                      : 'Enter your height and weight to filter reviews:'
                    : vi
                    ? `Đang lọc khách có chiều cao ${heightCm - 5}–${heightCm + 5}cm & cân nặng ${weightKg - 5}–${weightKg + 5}kg (chênh ±5cm / ±5kg):`
                    : `Filtering buyers within ${heightCm - 5}–${heightCm + 5}cm & ${weightKg - 5}–${weightKg + 5}kg (±5cm / ±5kg):`}
                </span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 font-bold text-[#141722]">
                    <span>Cao</span>
                    <input
                      type="number"
                      min={140}
                      max={200}
                      value={heightCm ?? ''}
                      onChange={(e) => setHeightCm(Number(e.target.value) || null)}
                      className="h-7 w-16 rounded-lg border border-[#C7D4FF] bg-white px-2 text-center text-[12px] font-bold"
                    />
                    <span className="text-[#596070]">cm</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-bold text-[#141722]">
                    <span>Nặng</span>
                    <input
                      type="number"
                      min={38}
                      max={120}
                      value={weightKg ?? ''}
                      onChange={(e) => setWeightKg(Number(e.target.value) || null)}
                      className="h-7 w-16 rounded-lg border border-[#C7D4FF] bg-white px-2 text-center text-[12px] font-bold"
                    />
                    <span className="text-[#596070]">kg</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Reviews List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {reviews
          .filter((r) => {
            if (reviewFilter === '5' && Math.round(r.rating) !== 5) return false;
            if (reviewFilter === '4' && Math.round(r.rating) !== 4) return false;
            if (reviewFilter === 'perfect' && r.fit !== 'perfect') return false;
            if (reviewFilter === 'loose' && r.fit !== 'loose') return false;
            if (reviewFilter === 'tight' && r.fit !== 'tight') return false;
            if (reviewFilter === 'photos' && (!r.photos || r.photos.length === 0)) return false;
            if (reviewFilter === 'similar' && knowsMySize) {
              if (!isFitTwin(r)) return false;
            }
            if (reviewSizeFilter !== 'all' && r.purchasedSize !== reviewSizeFilter) return false;
            return true;
          })
          .map((r) => {
            const matchedTwin = isFitTwin(r);
            return (
            <div
              key={r.id}
              className={`rounded-2xl border p-4 space-y-2.5 ${
                matchedTwin ? 'border-[#C7D4FF] bg-[#F8FAFF]' : 'border-[#E4E7F1] bg-[#FAFAFC]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-[14.5px] font-bold text-[#222637]">{r.author}</span>
                    {r.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        {vi ? 'Đã mua tại FitMate' : 'Verified Buyer'}
                      </span>
                    )}
                    {matchedTwin && (
                      <span className="rounded-full bg-[#EEF3FF] px-2 py-0.5 text-[11px] font-extrabold text-[#2F45C5]">
                        {vi ? 'Vóc dáng giống bạn' : 'Fit-Twin'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-amber-400">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-amber-400" />
                    ))}
                  </div>
                </div>
                <span className="text-[11.5px] text-[#8A90A6]">{formatDateVi(r.createdAt).split(' ')[0]}</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="rounded-lg bg-[#EEF3FF] px-2.5 py-0.5 font-bold text-[#4658CF]">
                  Size {r.purchasedSize}
                </span>
                {r.heightCm && r.weightKg && (
                  <span className="rounded-lg border border-[#E4E7F1] bg-white px-2.5 py-0.5 font-medium text-[#5A6075]">
                    {r.heightCm}cm · {r.weightKg}kg
                  </span>
                )}
                <span className="rounded-lg border border-[#E4E7F1] bg-white px-2.5 py-0.5 font-medium text-[#222637]">
                  {r.fit === 'perfect'
                    ? vi ? 'Mặc chuẩn size' : 'True to size'
                    : r.fit === 'loose'
                    ? vi ? 'Rộng thoải mái' : 'Relaxed fit'
                    : vi ? 'Hơi ôm' : 'Slightly snug'}
                </span>
              </div>

              <p className="text-[14px] leading-relaxed text-[#222637]">{r.comment}</p>

              {r.photos && r.photos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {r.photos.map((photoSrc, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => setReviewLightboxSrc(photoSrc)}
                      className="h-18 w-18 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white cursor-zoom-in hover:opacity-90 transition"
                    >
                      <img src={photoSrc} alt={`Ảnh thực tế từ ${r.author}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {r.adminReply && (
                <div className="mt-2 rounded-r-xl border-l-2 border-[#141722] bg-white px-3.5 py-2.5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#141722]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2F45C5]" />
                      <span>{vi ? 'Phản hồi từ FitMate' : 'Official reply from FitMate'}</span>
                      <span className="font-medium text-[#7C839B]">· {r.adminReply.repliedBy}</span>
                    </span>
                    <span className="text-[11px] text-[#8A90A6]">
                      {formatDateVi(r.adminReply.repliedAt).split(' ')[0]}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#4E566A]">{r.adminReply.text}</p>
                </div>
              )}
            </div>
            );
          })}
      </div>

      {/* Review Photo Lightbox */}
      {reviewLightboxSrc && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setReviewLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setReviewLightboxSrc(null)}
            aria-label="Đóng ảnh đánh giá"
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={reviewLightboxSrc}
            alt="Ảnh đánh giá khách hàng"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </section>
  );
}
