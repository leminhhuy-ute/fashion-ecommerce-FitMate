import React, { useState, useMemo, useEffect } from 'react';
import { X, Ruler, CheckCircle2, Users, Sparkles } from 'lucide-react';
import type { Product, ProductVariant } from '../types';
import { useDismiss } from '../lib/useDismiss';

interface FitFinderModalProps {
  open: boolean;
  onClose: () => void;
  product: Product;
  variants?: ProductVariant[];
  initialHeight?: number | null;
  initialWeight?: number | null;
  initialFit?: 'slim' | 'regular' | 'relaxed' | null;
  onApplySize: (size: string, heightCm: number | null, weightKg: number | null, fit: 'slim' | 'regular' | 'relaxed' | null) => void;
}

export function FitFinderModal({
  open,
  onClose,
  product,
  variants,
  initialHeight = null,
  initialWeight = null,
  initialFit = null,
  onApplySize,
}: FitFinderModalProps) {
  // Empty until the shopper picks: a preset number would read as advice for their body
  const [heightCm, setHeightCm] = useState<number | null>(initialHeight);
  const [weightKg, setWeightKg] = useState<number | null>(initialWeight);
  const [bodyBuild, setBodyBuild] = useState<'lean' | 'average' | 'solid' | null>(null);
  const [fitPref, setFitPref] = useState<'slim' | 'regular' | 'relaxed' | null>(initialFit);

  // Saved measurements arrive after the first render and change on sign-in or sign-out
  useEffect(() => {
    setHeightCm(initialHeight);
    setWeightKg(initialWeight);
    setFitPref(initialFit);
  }, [initialHeight, initialWeight, initialFit]);

  const pool = variants?.length ? variants : product.variants;

  const recommendation = useMemo(() => {
    const chart = product.sizeChart || [];
    if (!chart.length || (chart.length === 1 && chart[0].size === 'Free')) {
      return {
        size: 'Free',
        inStock: pool.some((v) => v.size === 'Free' && v.stock > 0),
        confidence: 96,
        spec: chart[0] || null,
        note: 'Thiết kế Free Size dễ điều chỉnh, phù hợp với mọi vóc dáng.',
      };
    }

    if (heightCm === null || weightKg === null) return null;

    const effectiveWeight =
      bodyBuild === 'lean' ? weightKg - 2.5 : bodyBuild === 'solid' ? weightKg + 3 : weightKg;

    const scored = chart.map((row, idx) => {
      const minH = row.minHeight ?? 156 + idx * 5;
      const maxH = row.maxHeight ?? 163 + idx * 5;
      const minW = row.minWeight ?? 48 + idx * 6;
      const maxW = row.maxWeight ?? 56 + idx * 6;
      const midH = (minH + maxH) / 2;
      const midW = (minW + maxW) / 2;
      const dist = Math.abs(heightCm - midH) * 0.85 + Math.abs(effectiveWeight - midW) * 1.45;
      return { row, idx, dist };
    });

    scored.sort((a, b) => a.dist - b.dist);
    let chosenIdx = scored[0].idx;

    if (product.category !== 'footwear') {
      if (fitPref === 'relaxed' && chosenIdx < chart.length - 1 && scored[0].dist > 2.5) {
        chosenIdx += 1;
      } else if (fitPref === 'slim' && chosenIdx > 0 && scored[0].dist > 3.5) {
        chosenIdx -= 1;
      }
    }

    const chosen = chart[chosenIdx];
    const variant = pool.find((v) => v.size === chosen.size);
    const inStock = Boolean(variant && variant.stock > 0);
    const fallbackInStock = !inStock ? pool.find((v) => v.stock > 0) : null;
    const finalSize = inStock ? chosen.size : fallbackInStock?.size || chosen.size;
    const confidence = Math.max(86, Math.min(97, Math.round(96 - scored[0].dist * 0.45)));

    const fitLabelVi =
      fitPref === 'relaxed' ? 'rộng thoải mái' : fitPref === 'slim' ? 'ôm gọn gàng' : 'vừa vặn chuẩn phom';

    return {
      size: finalSize,
      originalIdealSize: chosen.size,
      inStock: inStock || Boolean(fallbackInStock),
      confidence,
      spec: chart.find((r) => r.size === finalSize) || chosen,
      note: inStock
        ? `Phù hợp chiều cao ${heightCm}cm · ${weightKg}kg${fitPref ? ` và sở thích mặc ${fitLabelVi}` : ''}.`
        : `Size ${chosen.size} tạm hết hàng, hệ thống gợi ý Size ${finalSize} gần nhất còn sẵn kho.`,
    };
  }, [product, pool, heightCm, weightKg, bodyBuild, fitPref]);

  useDismiss(open, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#141722]/55 backdrop-blur-xs" onClick={onClose} />

      <div className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
              <Ruler className="h-3.5 w-3.5" />
              FITMATE SIZE ADVISOR
            </span>
            <h2 className="mt-1 font-heading text-[20px] font-extrabold text-[#141722]">
              Tìm Size Chuẩn Trong 5 Giây
            </h2>
            <p className="text-[13px] text-[#596070] truncate">{product.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tư vấn size"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#596070] hover:text-[#141722] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sliders: Height & Weight */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5">
            <div className="flex items-baseline justify-between">
              <label className="text-[12.5px] font-bold text-[#141722]">Chiều cao</label>
              <span className="price-num font-heading text-[18px] font-extrabold text-[#2F45C5]">
                {heightCm === null ? 'Chưa chọn' : `${heightCm} cm`}
              </span>
            </div>
            <input
              type="range"
              min={148}
              max={192}
              step={1}
              aria-label="Chiều cao"
              value={heightCm ?? 170}
              onChange={(e) => setHeightCm(Number(e.target.value))}
              onClick={(e) => setHeightCm(Number(e.currentTarget.value))}
              className="fm-range mt-2.5 w-full"
            />
            <div className="mt-1 flex justify-between text-[10.5px] text-[#8A92A6]">
              <span>148cm</span>
              <span>170cm</span>
              <span>192cm</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5">
            <div className="flex items-baseline justify-between">
              <label className="text-[12.5px] font-bold text-[#141722]">Cân nặng</label>
              <span className="price-num font-heading text-[18px] font-extrabold text-[#2F45C5]">
                {weightKg === null ? 'Chưa chọn' : `${weightKg} kg`}
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={98}
              step={1}
              aria-label="Cân nặng"
              value={weightKg ?? 69}
              onChange={(e) => setWeightKg(Number(e.target.value))}
              onClick={(e) => setWeightKg(Number(e.currentTarget.value))}
              className="fm-range mt-2.5 w-full"
            />
            <div className="mt-1 flex justify-between text-[10.5px] text-[#8A92A6]">
              <span>40kg</span>
              <span>68kg</span>
              <span>98kg</span>
            </div>
          </div>
        </div>

        {/* Body Build Selector */}
        <div>
          <span className="text-[12.5px] font-bold text-[#141722] block mb-2">Dáng người của bạn</span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'lean', label: 'Mảnh khảnh', sub: 'Vai & eo nhỏ' },
              { id: 'average', label: 'Cân đối', sub: 'Tỷ lệ tiêu chuẩn' },
              { id: 'solid', label: 'Đậm người', sub: 'Vai rộng / đầy đặn' },
            ].map((b) => {
              const active = bodyBuild === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBodyBuild(b.id as any)}
                  className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
                    active
                      ? 'border-2 border-[#141722] bg-[#141722] text-white'
                      : 'border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722]'
                  }`}
                >
                  <p className="text-[13px] font-bold">{b.label}</p>
                  <p className={`text-[10.5px] ${active ? 'text-white/75' : 'text-[#596070]'}`}>{b.sub}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fit Preference Selector */}
        <div>
          <span className="text-[12.5px] font-bold text-[#141722] block mb-2">Sở thích độ rộng khi mặc</span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'slim', label: 'Ôm gọn', sub: 'Tôn dáng sát cơ thể' },
              { id: 'regular', label: 'Chuẩn phom', sub: 'Vừa vặn hằng ngày' },
              { id: 'relaxed', label: 'Thoải mái', sub: 'Dư nhẹ dễ vận động' },
            ].map((f) => {
              const active = fitPref === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFitPref(f.id as any)}
                  className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
                    active
                      ? 'border-2 border-[#2F45C5] bg-[#EEF3FF] text-[#141722]'
                      : 'border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722]'
                  }`}
                >
                  <p className="text-[13px] font-bold">{f.label}</p>
                  <p className="text-[10.5px] text-[#596070]">{f.sub}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Uniqlo-Style Instant Recommendation Box */}
        {recommendation ? (
        <div className="rounded-2xl border border-[#C5D5FF] bg-gradient-to-br from-[#F4F7FF] to-white p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#2F45C5]">
                <Sparkles className="h-3.5 w-3.5" />
                KẾT QUẢ ĐỀ XUẤT CHO BẠN
              </span>
              <p className="mt-0.5 font-heading text-[26px] font-extrabold text-[#141722] leading-tight">
                Size {recommendation.size}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-[#DCE5FF] px-3 py-2 text-right">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                <Users className="h-3.5 w-3.5" />
                Độ tương thích
              </span>
              <p className="price-num font-heading text-[18px] font-extrabold text-[#141722]">
                {recommendation.confidence}%
              </p>
            </div>
          </div>

          <p className="text-[13px] text-[#141722]">{recommendation.note}</p>

          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              Gợi ý dựa trên bảng số đo sản phẩm.
            </span>
          </p>

          {recommendation.spec && (
            <div className="flex flex-wrap gap-2 pt-1 text-[11.5px] text-[#596070]">
              {recommendation.spec.chest && (
                <span className="rounded-md bg-white border border-[#E5E7EB] px-2 py-0.5">
                  Vòng ngực: <strong className="text-[#141722]">{recommendation.spec.chest} cm</strong>
                </span>
              )}
              {recommendation.spec.waist && (
                <span className="rounded-md bg-white border border-[#E5E7EB] px-2 py-0.5">
                  Vòng eo: <strong className="text-[#141722]">{recommendation.spec.waist} cm</strong>
                </span>
              )}
              {recommendation.spec.length && (
                <span className="rounded-md bg-white border border-[#E5E7EB] px-2 py-0.5">
                  Chiều dài: <strong className="text-[#141722]">{recommendation.spec.length} cm</strong>
                </span>
              )}
            </div>
          )}
        </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-[#C5D5FF] bg-[#F8FAFF] p-4 text-center text-[13px] text-[#596070]">
            Kéo chọn chiều cao và cân nặng của bạn để xem size gợi ý.
          </p>
        )}

        {/* Apply CTA */}
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="btn-neutral px-5 text-[13.5px] cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={!recommendation?.inStock}
            onClick={() => {
              if (!recommendation) return;
              onApplySize(recommendation.size, heightCm, weightKg, fitPref);
              onClose();
            }}
            className="btn-primary flex-1 text-[14px] cursor-pointer"
          >
            {!recommendation ? 'Chọn số đo để xem size' : recommendation.inStock ? `Áp dụng Size ${recommendation.size}` : 'Tạm hết hàng'}
          </button>
        </div>
      </div>
    </div>
  );
}
