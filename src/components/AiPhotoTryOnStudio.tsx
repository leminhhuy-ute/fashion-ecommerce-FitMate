import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Wand2,
  Upload,
  Download,
  RefreshCw,
  AlertCircle,
  Columns2,
  History,
} from 'lucide-react';
import type { FittingSelection, Product, ClosetItem } from '../types';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

interface AiPhotoTryOnStudioProps {
  selection: FittingSelection;
  autoTryOnMount?: boolean;
  onAutoTryConsumed?: () => void;
  onTryOnResultChange?: (imageDataUrl: string | null, itemIds: string[]) => void;
  /** Main gender of an outfit opened from a shared link, used only to pick the starting model */
  linkedOutfitGender?: Product['gender'];
}

interface TryOnResultData {
  id: string;
  personSrc: string;
  imageDataUrl: string;
  modelUsed: string;
  latencyMs: number;
  cached: boolean;
  creditUsed: number;
  fallbackUsed?: boolean;
  garmentsApplied: Array<{ id: string; name: string; category: string }>;
  disclaimer: string;
  createdAt: string;
}

const MODEL_PRESETS = [
  { id: 'male', gender: 'nam', label: 'Mẫu Nam', meta: '1m76 · 68kg', src: '/images/model-studio-male-full.jpg' },
  { id: 'female', gender: 'nu', label: 'Mẫu Nữ', meta: '1m64 · 49kg', src: '/images/model-studio-female-full.jpg' },
];

// The studio model the shopper picked or already tried clothes on, kept while they browse other pages
let keptModelSrc: string | null = null;
// The shopper's own photo, held in memory only, so the next outfit is tried on them as well
let keptPhoto: { src: string; userId?: string } | null = null;

function getOutfitGender(selection: FittingSelection): Product['gender'] | undefined {
  const primary = selection.outerwear || selection.top || selection.bottom;
  return primary && 'gender' in primary ? primary.gender : undefined;
}

function getModelForGender(gender?: Product['gender']) {
  return MODEL_PRESETS.find((m) => m.gender === gender) || MODEL_PRESETS[0];
}

const LOADING_STAGES = [
  'Đang xử lý ảnh mẫu và trang phục bạn chọn...',
  'Đang dựng phom dáng, độ rủ chất vải, tay áo và bóng đổ tự nhiên...',
  'Đang giữ nguyên khuôn mặt & ánh sáng studio sắc nét...',
];

function compressUserImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const maxSide = 1080;
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (Math.max(w, h) > maxSide) {
          const s = maxSide / Math.max(w, h);
          w = Math.round(w * s);
          h = Math.round(h * s);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function getPreviewCutoutOrImage(item: Product | ClosetItem): string {
  if (item.image?.startsWith('/images/catalog/') && item.image.endsWith('.jpg')) {
    return item.image.replace('/images/catalog/', '/images/cutouts/').replace('.jpg', '.png');
  }
  return item.image;
}

export default function AiPhotoTryOnStudio({
  selection,
  autoTryOnMount,
  onAutoTryConsumed,
  onTryOnResultChange,
  linkedOutfitGender,
}: AiPhotoTryOnStudioProps) {
  const { refreshProductsAndCloset, notify, user } = useApp();
  const [ownPhoto] = useState(() => (keptPhoto && keptPhoto.userId === user?.id ? keptPhoto.src : null));

  const [startModel] = useState(
    () => MODEL_PRESETS.find((m) => m.src === keptModelSrc) || getModelForGender(getOutfitGender(selection))
  );
  const [personSrc, setPersonSrc] = useState<string>(ownPhoto || startModel.src);
  const [personLabel, setPersonLabel] = useState<string>(ownPhoto ? 'Ảnh của bạn' : startModel.label);
  const modelLockedRef = useRef(Boolean(ownPhoto || keptModelSrc));
  const [generating, setGenerating] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [result, setResult] = useState<TryOnResultData | null>(null);
  const [historyItems, setHistoryItems] = useState<TryOnResultData[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'split' | 'after' | 'before'>('after');
  const [splitPct, setSplitPct] = useState<number>(50);
  const [geminiModelChoice, setGeminiModelChoice] = useState<string>('gemini-2.5-flash-image');
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const didAutoMountRef = useRef(false);

  // Load active server model preference on mount
  useEffect(() => {
    api
      .getGeminiConfig()
      .then((cfg) => {
        if (cfg?.model) setGeminiModelChoice(cfg.model);
      })
      .catch(() => {});
  }, []);

  // Notify parent when try-on preview photo changes (used for instant QR outfit sharing)
  useEffect(() => {
    onTryOnResultChange?.(result?.imageDataUrl || null, result?.garmentsApplied.map((garment) => garment.id) || []);
  }, [result, onTryOnResultChange]);

  const effectiveProductItems: Array<Product | ClosetItem> = [
    selection.top,
    selection.outerwear,
    selection.bottom,
    selection.footwear,
    selection.accessory,
  ].filter((x): x is Product | ClosetItem => Boolean(x));

  const totalActiveCount = effectiveProductItems.length;

  // A shared outfit link loads after this screen opens, so its starting model is set here.
  // Clothes picked in the fitting room never change the model.
  useEffect(() => {
    if (!linkedOutfitGender || linkedOutfitGender === 'unisex' || modelLockedRef.current) return;
    const model = getModelForGender(linkedOutfitGender);
    setPersonSrc(model.src);
    setPersonLabel(model.label);
  }, [linkedOutfitGender]);

  useEffect(() => {
    if (!generating) {
      setStageIdx(0);
      return;
    }
    const t1 = setTimeout(() => setStageIdx(1), 4000);
    const t2 = setTimeout(() => setStageIdx(2), 14000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [generating]);

  const handleGenerateTryOn = useCallback(
    async (silent?: boolean) => {
      if (totalActiveCount === 0) {
        if (!silent) setErrorMsg('Chạm chọn ít nhất 1 món Áo, Áo khoác hoặc Quần bên phải để mặc thử ngay.');
        return;
      }

      if (!silent) {
        modelLockedRef.current = true;
        if (MODEL_PRESETS.some((m) => m.src === personSrc)) keptModelSrc = personSrc;
      }
      setGenerating(true);
      setErrorMsg(null);
      try {
        const itemsToUse = [
          selection.top,
          selection.outerwear,
          selection.bottom,
          selection.footwear,
          selection.accessory,
        ].filter((x): x is Product | ClosetItem => Boolean(x));

        const productIds = itemsToUse.map((it) => it.id);
        const garmentImageOverrides: Record<string, string> = {};
        const garmentNameOverrides: Record<string, string> = {};
        for (const it of itemsToUse) {
          if (it.image) garmentImageOverrides[it.id] = it.image;
          garmentNameOverrides[it.id] = `${it.name.replace(' (Đồ của tôi)', '')} (${it.colorLabel})`;
        }
        const res = await api.runPhotoTryOn({
          personImage: personSrc,
          productIds,
          garmentImageOverrides,
          garmentNameOverrides,
          customItems: [],
          quality: 'gemini',
          geminiModel: geminiModelChoice,
        });

        api.trackStorefront('ai_tryon');
        const entry: TryOnResultData = {
          id: `try-${Date.now().toString(36)}`,
          personSrc,
          imageDataUrl: res.imageDataUrl,
          modelUsed: res.modelUsed,
          latencyMs: res.latencyMs,
          cached: res.cached,
          creditUsed: res.creditUsed,
          fallbackUsed: res.fallbackUsed,
          garmentsApplied: res.garmentsApplied,
          disclaimer: res.disclaimer,
          createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        };

        setResult(entry);
        setHistoryItems((prev) => {
          const deduped = prev.filter(
            (h) =>
              h.garmentsApplied.map((g) => g.id).join('|') !== entry.garmentsApplied.map((g) => g.id).join('|') ||
              h.personSrc !== entry.personSrc
          );
          return [entry, ...deduped].slice(0, 6);
        });
        setViewMode('after');
        setSplitPct(50);
        await refreshProductsAndCloset();
        if (!silent) {
          notify(`Đã ghép ảnh xong (${res.cached ? 'tức thì' : `${(res.latencyMs / 1000).toFixed(1)}s`})!`);
        }
      } catch (err: any) {
        setErrorMsg(err.message || 'Không thể xử lý ảnh thử đồ lúc này, vui lòng thử lại.');
        // A photo that can't be used is not brought back on the next visit
        if (err.code === 'NO_PERSON' || err.code === 'MANY_PEOPLE') keptPhoto = null;
      } finally {
        setGenerating(false);
      }
    },
    [totalActiveCount, notify, selection, personSrc, geminiModelChoice, refreshProductsAndCloset]
  );

  // Auto-run once when arriving from Phối đồ (?autoTry=1)
  useEffect(() => {
    if (!autoTryOnMount) didAutoMountRef.current = false;
    if (totalActiveCount === 0 || generating) return;
    if (autoTryOnMount && !didAutoMountRef.current) {
      didAutoMountRef.current = true;
      onAutoTryConsumed?.();
      handleGenerateTryOn(true);
    }
  }, [autoTryOnMount, totalActiveCount, generating, handleGenerateTryOn, onAutoTryConsumed]);

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUserImage(file);
      setPersonSrc(compressed);
      keptPhoto = { src: compressed, userId: user?.id };
      setPersonLabel('Ảnh của bạn');
      modelLockedRef.current = true;
      setResult(null);
      setErrorMsg(null);
      notify('Đã tải ảnh của bạn lên! Bấm "Ghép ảnh" để xem kết quả.');
    } catch {
      notify('Không thể đọc tệp ảnh này, hãy thử JPG hoặc PNG.', 'warning');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadResult = () => {
    if (!result?.imageDataUrl) return;
    const link = document.createElement('a');
    link.download = `fitmate-thu-do-${Date.now()}.jpg`;
    link.href = result.imageDataUrl;
    link.click();
  };

  const updateSplitFromClientX = (clientX: number) => {
    const box = sliderBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(4, Math.min(96, pct)));
  };

  return (
    <div className="space-y-4">
      {/* Clean Horizontal Avatar Model Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3">
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
          {MODEL_PRESETS.map((preset) => {
            const active = personSrc === preset.src;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setPersonSrc(preset.src);
                  setPersonLabel(preset.label);
                  modelLockedRef.current = true;
                  keptModelSrc = preset.src;
                  keptPhoto = null;
                  if (!active) setResult(null);
                  setErrorMsg(null);
                }}
                className="group flex shrink-0 items-center gap-2 text-left cursor-pointer"
              >
                <div
                  className={`h-10 w-10 rounded-full p-[2px] transition ${
                    active ? 'ring-2 ring-[#2F45C5]' : 'ring-1 ring-[#D4D4D8] group-hover:ring-[#141722]'
                  }`}
                >
                  <img src={preset.src} alt={preset.label} className="h-full w-full rounded-full object-cover object-top" />
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className={`text-[12px] font-bold ${active ? 'text-[#2F45C5]' : 'text-[#141722]'}`}>{preset.label}</p>
                  <p className="text-[10.5px] text-[#6B7280]">{preset.meta}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#141722] px-3.5 text-[12px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>Ảnh của bạn</span>
            <input type="file" accept="image/*" onChange={handleUploadPhoto} className="hidden" />
          </label>
        </div>
      </div>

      {/* Main Clean Try-On Mirror */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9]">
        {/* Compact Top Mirror Bar (shown when result is ready) */}
        {result && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-b border-[#E5E7EB] bg-white px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-full bg-[#F4F5F7] p-0.5 text-[11.5px] font-bold">
                {[
                  { id: 'after', label: 'Đã mặc' },
                  { id: 'split', label: 'So sánh' },
                  { id: 'before', label: 'Ảnh gốc' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id as any)}
                    className={`rounded-full px-3 py-1 cursor-pointer transition ${
                      viewMode === m.id ? 'bg-[#141722] text-white' : 'text-[#5C6274] hover:text-[#141722]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleDownloadResult}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722] cursor-pointer"
                title="Tải ảnh mặc thử"
                aria-label="Tải ảnh mặc thử"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Mirror Canvas */}
        <div className="relative flex min-h-[470px] items-center justify-center p-4 sm:p-5">
          <div
            ref={sliderBoxRef}
            onPointerMove={(e) => {
              if (draggingRef.current && result && viewMode === 'split') {
                updateSplitFromClientX(e.clientX);
              }
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerLeave={() => {
              draggingRef.current = false;
            }}
            className="relative aspect-[3/4] w-full max-w-[400px] overflow-hidden rounded-2xl bg-white shadow-sm select-none"
          >
            {result ? (
              viewMode === 'split' ? (
                <>
                  <img
                    src={result.imageDataUrl}
                    alt="Kết quả mặc thử"
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                  >
                    <img
                      src={result.personSrc || personSrc}
                      alt="Ảnh gốc"
                      className="h-full w-full object-cover"
                      draggable={false}
                    />
                  </div>
                  <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                    Ảnh gốc
                  </span>
                  <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-[#2F45C5]/90 px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                    Đã mặc thử
                  </span>
                  <div
                    onPointerDown={(e) => {
                      draggingRef.current = true;
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      updateSplitFromClientX(e.clientX);
                    }}
                    style={{ left: `${splitPct}%` }}
                    className="absolute inset-y-0 -ml-0.5 w-1 bg-white shadow-md cursor-ew-resize"
                  >
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#141722] text-white shadow-lg">
                      <Columns2 className="h-4 w-4" />
                    </div>
                  </div>
                </>
              ) : viewMode === 'after' ? (
                <img src={result.imageDataUrl} alt="Ảnh đã mặc thử" className="h-full w-full object-cover" />
              ) : (
                <img src={result.personSrc || personSrc} alt="Ảnh gốc" className="h-full w-full object-cover" />
              )
            ) : (
              <>
                <img src={personSrc} alt={personLabel} className="h-full w-full object-cover" />
                {totalActiveCount > 0 && !generating && (
                  <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/95 p-2.5 shadow-sm backdrop-blur-xs">
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                      {effectiveProductItems.map((it) => (
                        <div key={it.id} className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#F4F5F7] px-2 py-1">
                          <img
                            src={getPreviewCutoutOrImage(it)}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = it.image;
                            }}
                            alt={it.name}
                            className="h-7 w-6 rounded object-contain bg-white"
                          />
                          <span className="max-w-[130px] truncate text-[11px] font-semibold text-[#141722]">
                            {it.name.replace(' (Đồ của tôi)', '')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Subtle Clean Loading Overlay */}
            {generating && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#141722]/65 p-6 text-center text-white backdrop-blur-[2px]">
                <RefreshCw className="h-8 w-8 animate-spin text-white" />
                <p className="mt-3 font-heading text-[16px] font-bold">Đang ghép ảnh mặc thử...</p>
                <p className="mt-1 text-[12.5px] text-white/80">
                  {LOADING_STAGES[Math.min(stageIdx, LOADING_STAGES.length - 1)]}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Clean Control Bar — Single Button */}
        <div className="border-t border-[#E5E7EB] bg-white px-4 py-3.5 space-y-3">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-[12.5px] text-amber-950 leading-relaxed">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex justify-center">
            <button
              type="button"
              disabled={generating || totalActiveCount === 0}
              onClick={() => handleGenerateTryOn()}
              className="inline-flex min-h-[44px] w-full sm:w-auto sm:min-w-[200px] items-center justify-center gap-2 rounded-full bg-[#2F45C5] px-7 text-[14px] font-bold text-white hover:bg-[#2336A3] disabled:opacity-50 transition cursor-pointer shadow-xs"
            >
              {generating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              <span>{generating ? 'Đang ghép ảnh...' : 'Ghép ảnh'}</span>
            </button>
          </div>
        </div>

        {/* Comparison History Thumbnails */}
        {historyItems.length > 1 && (
          <div className="border-t border-[#E5E7EB] bg-[#F8F9FB] px-4 py-2.5">
            <div className="flex items-center justify-between mb-1.5 text-[11.5px] font-bold text-[#4B5563]">
              <span className="inline-flex items-center gap-1">
                <History className="h-3.5 w-3.5" />
                So sánh nhanh các bộ vừa thử ({historyItems.length})
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {historyItems.map((h, idx) => {
                const active = result?.id === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setResult(h);
                      setPersonSrc(h.personSrc);
                      setViewMode('after');
                    }}
                    className={`flex shrink-0 items-center gap-2 rounded-xl border p-1 pr-2.5 text-left transition cursor-pointer ${
                      active ? 'border-[#2F45C5] bg-white' : 'border-[#E5E7EB] bg-white/75 hover:border-[#141722]'
                    }`}
                  >
                    <img src={h.imageDataUrl} alt={`Bộ #${historyItems.length - idx}`} className="h-10 w-8 rounded-lg object-cover" />
                    <span className="text-[11px] font-bold text-[#141722]">Bộ #{historyItems.length - idx}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
