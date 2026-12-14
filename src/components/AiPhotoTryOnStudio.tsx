import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Wand2,
  Upload,
  Camera,
  Download,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Columns2,
  Zap,
  Shirt,
  History,
  X,
  KeyRound,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import type { FittingSelection, Product, ClosetItem } from '../types';
import { api, analyzeClothingImage } from '../lib/api';
import { useApp } from '../context/AppContext';

interface AiPhotoTryOnStudioProps {
  selection: FittingSelection;
  capturedPersonPhoto: string | null;
  onClearCapturedPhoto: () => void;
  onSwitchToCamera: () => void;
  autoTryOnMount?: boolean;
  onAutoTryConsumed?: () => void;
}

interface CustomUploadedGarment {
  id: string;
  name: string;
  category: 'top' | 'outerwear' | 'bottom';
  image: string;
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
  { id: 'male', gender: 'nam', label: 'Mẫu Nam', meta: '1m76 · 68kg', src: '/images/model-studio-male.jpg' },
  { id: 'female', gender: 'nu', label: 'Mẫu Nữ', meta: '1m64 · 49kg', src: '/images/model-studio-female.jpg' },
  { id: 'outdoor', gender: 'nu', label: 'Dạo Phố', meta: '1m66 · 50kg', src: '/images/look-model.jpg' },
];

const LOADING_STAGES_GEMINI = [
  'Đang gửi ảnh mẫu và trang phục tới Google Gemini Nano Banana...',
  'Đang dựng phom dáng, độ rủ chất vải, tay áo và bóng đổ tự nhiên...',
  'Đang giữ nguyên khuôn mặt & ánh sáng studio sắc nét...',
];

const LOADING_STAGES_INSTANT = [
  'Đang căn chỉnh ướm nhanh 2D theo dáng người...',
  'Đang hoàn thiện ảnh mặc thử 2D...',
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
  capturedPersonPhoto,
  onClearCapturedPhoto,
  onSwitchToCamera,
  autoTryOnMount,
  onAutoTryConsumed,
}: AiPhotoTryOnStudioProps) {
  const { user, openAuthModal, refreshProductsAndCloset, notify } = useApp();
  const isAdmin = user?.role === 'admin';

  const [personSrc, setPersonSrc] = useState<string>('/images/model-studio-male.jpg');
  const [personLabel, setPersonLabel] = useState<string>('Mẫu Nam');
  const [userChoseCustomModel, setUserChoseCustomModel] = useState<boolean>(false);
  const [quality, setQuality] = useState<'instant' | 'gemini'>('gemini');
  const [autoTryEnabled, setAutoTryEnabled] = useState<boolean>(false);
  const [generating, setGenerating] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [result, setResult] = useState<TryOnResultData | null>(null);
  const [historyItems, setHistoryItems] = useState<TryOnResultData[]>([]);
  const [customGarments, setCustomGarments] = useState<CustomUploadedGarment[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'split' | 'after' | 'before'>('after');
  const [splitPct, setSplitPct] = useState<number>(50);
  const [geminiCfg, setGeminiCfg] = useState<{
    hasKey: boolean;
    maskedKey: string | null;
    source: string;
    model: string;
    models: Array<{ id: string; label: string; badge: string }>;
  } | null>(null);
  const [showGeminiPanel, setShowGeminiPanel] = useState<boolean>(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState<string>('');
  const [geminiModelChoice, setGeminiModelChoice] = useState<string>('gemini-2.5-flash-image');
  const [savingGeminiCfg, setSavingGeminiCfg] = useState<boolean>(false);
  const [geminiProbeMsg, setGeminiProbeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastAutoRunKeyRef = useRef<string>('');
  const didAutoMountRef = useRef(false);

  // Load Google Gemini Nano Banana config status on mount
  useEffect(() => {
    api
      .getGeminiConfig()
      .then((cfg) => {
        setGeminiCfg(cfg);
        setGeminiModelChoice(cfg.model);
      })
      .catch(() => {});
  }, []);

  // Pick up snapshot sent from Live Camera
  useEffect(() => {
    if (capturedPersonPhoto) {
      setPersonSrc(capturedPersonPhoto);
      setPersonLabel('Ảnh từ Camera');
      setUserChoseCustomModel(true);
      setResult(null);
      setErrorMsg(null);
      setErrorCode(null);
      onClearCapturedPhoto();
    }
  }, [capturedPersonPhoto, onClearCapturedPhoto]);

  const customUpper =
    customGarments.find((g) => g.category === 'outerwear') || customGarments.find((g) => g.category === 'top');
  const customLower = customGarments.find((g) => g.category === 'bottom');

  const upperActive = selection.outerwear || selection.top;
  const lowerActive = selection.bottom;

  // Gemini Nano Banana supports FULL head-to-toe outfits (top + outerwear + bottom + footwear + accessory) in 1 pass!
  const effectiveProductItems: Array<Product | ClosetItem> = (
    quality === 'gemini'
      ? [
          customUpper ? null : selection.top,
          customUpper ? null : selection.outerwear,
          customLower ? null : selection.bottom,
          selection.footwear,
          selection.accessory,
        ]
      : [customUpper ? null : upperActive, customLower ? null : lowerActive]
  ).filter((x): x is Product | ClosetItem => Boolean(x));

  const totalActiveCount = effectiveProductItems.length + customGarments.length;

  // Smart gender sync for studio preset model
  useEffect(() => {
    if (userChoseCustomModel) return;
    const primary = (upperActive || lowerActive) as Product | undefined;
    if (!primary || !('gender' in primary)) return;
    if (primary.gender === 'nu' && personSrc === '/images/model-studio-male.jpg') {
      setPersonSrc('/images/model-studio-female.jpg');
      setPersonLabel('Mẫu Nữ');
      setResult(null);
    } else if (primary.gender === 'nam' && personSrc === '/images/model-studio-female.jpg') {
      setPersonSrc('/images/model-studio-male.jpg');
      setPersonLabel('Mẫu Nam');
      setResult(null);
    }
  }, [upperActive, lowerActive, userChoseCustomModel, personSrc]);

  const currentRunSignature = [
    personSrc.slice(0, 64),
    ...effectiveProductItems.map((g) => `${g.id}:${g.colorLabel}`),
    ...customGarments.map((c) => c.id),
  ].join('|');

  useEffect(() => {
    if (!generating) {
      setStageIdx(0);
      return;
    }
    if (quality === 'instant') {
      const t1 = setTimeout(() => setStageIdx(1), 1000);
      return () => clearTimeout(t1);
    }
    const t1 = setTimeout(() => setStageIdx(1), 4000);
    const t2 = setTimeout(() => setStageIdx(2), 14000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [generating, quality]);

  const handleSaveGeminiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGeminiCfg(true);
    setGeminiProbeMsg(null);
    try {
      const res = await api.saveGeminiConfig({
        apiKey: geminiKeyInput.trim() || undefined,
        model: geminiModelChoice,
      });
      setGeminiCfg({
        hasKey: res.hasKey,
        maskedKey: res.maskedKey,
        source: res.source,
        model: res.model,
        models: res.models,
      });
      setGeminiKeyInput('');
      setGeminiProbeMsg({ ok: res.probe.ok, text: res.probe.message });
      if (res.probe.ok) {
        setErrorMsg(null);
        setErrorCode(null);
        notify('Đã lưu cấu hình Google Gemini Nano Banana!');
      }
    } catch (err: any) {
      setGeminiProbeMsg({ ok: false, text: err.message || 'Không thể lưu cấu hình Gemini.' });
    } finally {
      setSavingGeminiCfg(false);
    }
  };

  const handleGenerateTryOn = useCallback(
    async (overrideMode?: 'instant' | 'gemini', silent?: boolean) => {
      if (totalActiveCount === 0) {
        if (!silent) setErrorMsg('Chạm chọn ít nhất 1 món Áo, Áo khoác hoặc Quần bên phải để mặc thử ngay.');
        return;
      }

      const runMode = overrideMode || quality;
      if (overrideMode) setQuality(overrideMode);

      setGenerating(true);
      setErrorMsg(null);
      setErrorCode(null);
      try {
        const itemsToUse =
          runMode === 'gemini'
            ? [
                customUpper ? null : selection.top,
                customUpper ? null : selection.outerwear,
                customLower ? null : selection.bottom,
                selection.footwear,
                selection.accessory,
              ].filter((x): x is Product | ClosetItem => Boolean(x))
            : [customUpper ? null : upperActive, customLower ? null : lowerActive].filter(
                (x): x is Product | ClosetItem => Boolean(x)
              );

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
          customItems: customGarments.map((cg) => ({
            id: cg.id,
            name: cg.name,
            category: cg.category,
            image: cg.image,
          })),
          quality: runMode,
          geminiModel: runMode === 'gemini' ? geminiModelChoice : undefined,
        });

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

        lastAutoRunKeyRef.current = currentRunSignature;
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
          notify(`Đã mặc thử xong (${res.cached ? 'tức thì' : `${(res.latencyMs / 1000).toFixed(1)}s`})!`);
        }
      } catch (err: any) {
        setErrorMsg(err.message || 'Không thể xử lý ảnh thử đồ lúc này, vui lòng thử lại.');
        if (err.code) {
          setErrorCode(err.code);
          if (isAdmin && ['GEMINI_KEY_REQUIRED', 'GEMINI_KEY_INVALID', 'GEMINI_QUOTA_ZERO'].includes(err.code)) {
            setShowGeminiPanel(true);
          }
        }
      } finally {
        setGenerating(false);
      }
    },
    [
      totalActiveCount,
      quality,
      notify,
      selection,
      customUpper,
      customLower,
      upperActive,
      lowerActive,
      personSrc,
      customGarments,
      geminiModelChoice,
      currentRunSignature,
      refreshProductsAndCloset,
    ]
  );

  // Effortless 1-Click Auto-Try:
  // 1) Runs automatically when arriving from Phối đồ (?autoTry=1)
  // 2) Runs automatically whenever user switches garments/model in Instant mode!
  useEffect(() => {
    if (totalActiveCount === 0 || generating) return;
    if (autoTryOnMount && !didAutoMountRef.current) {
      didAutoMountRef.current = true;
      onAutoTryConsumed?.();
      handleGenerateTryOn(quality, true);
      return;
    }
    if (!autoTryEnabled || quality !== 'instant') return;
    if (currentRunSignature === lastAutoRunKeyRef.current) return;
    const t = window.setTimeout(() => {
      handleGenerateTryOn('instant', true);
    }, 320);
    return () => window.clearTimeout(t);
  }, [
    autoTryOnMount,
    autoTryEnabled,
    quality,
    currentRunSignature,
    totalActiveCount,
    generating,
    handleGenerateTryOn,
    onAutoTryConsumed,
  ]);

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUserImage(file);
      setPersonSrc(compressed);
      setPersonLabel('Ảnh của bạn');
      setUserChoseCustomModel(true);
      setResult(null);
      lastAutoRunKeyRef.current = '';
      setErrorMsg(null);
      notify('Đã tải ảnh của bạn lên! Đang tự động mặc thử...');
    } catch {
      notify('Không thể đọc tệp ảnh này, hãy thử JPG hoặc PNG.', 'warning');
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadCustomGarment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const analyzed = await analyzeClothingImage(file);
      const compressed = await compressUserImage(file);
      const detectedCat: 'top' | 'outerwear' | 'bottom' =
        analyzed.suggestedCategory === 'bottom'
          ? 'bottom'
          : analyzed.suggestedCategory === 'outerwear'
          ? 'outerwear'
          : 'top';
      const item: CustomUploadedGarment = {
        id: `custom-${Date.now().toString(36)}`,
        name: `${analyzed.suggestedSubCategory} ${analyzed.primaryColor.label}`,
        category: detectedCat,
        image: compressed,
      };
      setCustomGarments((prev) => {
        const filtered = prev.filter((x) =>
          detectedCat === 'bottom' ? x.category !== 'bottom' : x.category === 'bottom'
        );
        return [...filtered, item];
      });
      lastAutoRunKeyRef.current = '';
      notify(`Đã nhận diện "${item.name}" — đang mặc thử ngay!`);
    } catch {
      notify('Không thể đọc ảnh trang phục này, vui lòng chọn tệp JPG/PNG.', 'warning');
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

  const stages = quality === 'instant' ? LOADING_STAGES_INSTANT : LOADING_STAGES_GEMINI;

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
                  setUserChoseCustomModel(true);
                  lastAutoRunKeyRef.current = '';
                  setErrorMsg(null);
                }}
                className="group flex shrink-0 items-center gap-2 text-left cursor-pointer"
              >
                <div
                  className={`h-10 w-10 rounded-full p-[2px] transition ${
                    active ? 'ring-2 ring-[#2F45C5]' : 'ring-1 ring-[#D4D4D8] group-hover:ring-[#141722]'
                  }`}
                >
                  <img src={preset.src} alt={preset.label} className="h-full w-full rounded-full object-cover" />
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
          <button
            type="button"
            onClick={onSwitchToCamera}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-3 text-[12px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Camera</span>
          </button>
        </div>
      </div>

      {/* Main Clean Try-On Mirror */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9]">
        {/* Compact Top Mirror Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-4 py-2.5">
          <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#374151] cursor-pointer">
            <input
              type="checkbox"
              checked={autoTryEnabled}
              onChange={(e) => setAutoTryEnabled(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#2F45C5]"
            />
            <span>Tự động thử khi chạm đổi đồ</span>
          </label>

          {result && (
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
          )}
        </div>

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
                <p className="mt-3 font-heading text-[16px] font-bold">
                  {quality === 'instant' ? 'Đang ướm nhanh 2D lên dáng...' : 'Gemini Nano Banana đang mặc thử...'}
                </p>
                <p className="mt-1 text-[12.5px] text-white/80">
                  {stages[Math.min(stageIdx, stages.length - 1)]}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Clean Control Bar */}
        <div className="border-t border-[#E5E7EB] bg-white px-4 py-3.5 space-y-3">
          {errorMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-[12.5px] text-amber-950">
              <span className="inline-flex items-start gap-1.5 leading-relaxed">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                <span>{errorMsg}</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {isAdmin && errorCode && errorCode.startsWith('GEMINI_') && (
                  <button
                    type="button"
                    onClick={() => setShowGeminiPanel(true)}
                    className="rounded-full bg-[#2F45C5] px-3 py-1 text-[11.5px] font-bold text-white cursor-pointer"
                  >
                    Cài đặt Gemini Key
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleGenerateTryOn('instant')}
                  className="rounded-full bg-[#141722] px-3 py-1 text-[11.5px] font-bold text-white cursor-pointer"
                >
                  Ướm nhanh 2D
                </button>
              </div>
            </div>
          )}

          {customGarments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {customGarments.map((cg) => (
                <span
                  key={cg.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] px-3 py-1 text-[11.5px] font-bold text-[#2F45C5]"
                >
                  <span>Đồ tải lên: {cg.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomGarments((prev) => prev.filter((x) => x.id !== cg.id));
                      lastAutoRunKeyRef.current = '';
                    }}
                    className="hover:text-red-600 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQuality('gemini')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                  quality === 'gemini'
                    ? 'bg-[#2F45C5] text-white shadow-xs'
                    : 'bg-[#F4F5F7] text-[#4B5563] hover:text-[#141722]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Gemini Nano Banana</span>
              </button>
              <button
                type="button"
                onClick={() => setQuality('instant')}
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                  quality === 'instant'
                    ? 'bg-[#141722] text-white'
                    : 'bg-[#F4F5F7] text-[#4B5563] hover:text-[#141722]'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Ướm nhanh 2D</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowGeminiPanel((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                    showGeminiPanel
                      ? 'border-[#2F45C5] bg-[#EEF3FF] text-[#2F45C5]'
                      : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#141722]'
                  }`}
                  title="Cấu hình Google Gemini Nano Banana API Key & Model (Quản trị viên)"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cài đặt Gemini</span>
                  <span
                    className={`h-2 w-2 rounded-full ${geminiCfg?.hasKey ? 'bg-emerald-500' : 'bg-amber-400'}`}
                  />
                </button>
              )}
              <label
                className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#374151] hover:border-[#141722] transition cursor-pointer"
                title="Tải ảnh 1 món áo/quần bất kỳ từ máy để thử"
              >
                <Shirt className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">+ Đồ riêng</span>
                <input type="file" accept="image/*" onChange={handleUploadCustomGarment} className="hidden" />
              </label>
            </div>

            <button
              type="button"
              disabled={generating || totalActiveCount === 0}
              onClick={() => handleGenerateTryOn()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#2F45C5] px-5 text-[13px] font-bold text-white hover:bg-[#2336A3] disabled:opacity-50 transition cursor-pointer"
            >
              {generating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              <span>
                {generating
                  ? 'Đang ghép ảnh...'
                  : quality === 'gemini'
                  ? `Ghép bằng Gemini (${totalActiveCount} món)`
                  : `Mặc thử (${totalActiveCount} món)`}
              </span>
            </button>
          </div>

          {/* Inline Google Gemini Nano Banana Configuration Drawer (Admin only) */}
          {isAdmin && showGeminiPanel && (
            <form
              onSubmit={handleSaveGeminiConfig}
              className="rounded-xl border border-[#DCE4FF] bg-[#F7F9FF] p-3.5 space-y-3 text-[12px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#2F45C5]" />
                  <span className="font-bold text-[#141722]">Kết nối Google Gemini Nano Banana</span>
                  {geminiCfg?.hasKey && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      {geminiCfg.maskedKey}
                    </span>
                  )}
                </div>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#2F45C5] hover:underline"
                >
                  <span>Lấy / bật Billing API Key</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Model Nano Banana
                  </label>
                  <select
                    value={geminiModelChoice}
                    onChange={(e) => setGeminiModelChoice(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-[12px] font-medium text-[#141722] outline-none focus:border-[#2F45C5]"
                  >
                    {(geminiCfg?.models || [
                      { id: 'gemini-2.5-flash-image', label: 'Nano Banana (Gemini 2.5 Flash Image)', badge: 'Nhanh' },
                      { id: 'gemini-3.1-flash-image-preview', label: 'Nano Banana 2 (Gemini 3.1 Flash Image)', badge: 'Sắc nét' },
                      { id: 'gemini-3-pro-image-preview', label: 'Nano Banana Pro (Gemini 3 Pro Image)', badge: 'Studio HD' },
                    ]).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} · {m.badge}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Google Gemini API Key (để trống nếu giữ key hiện tại)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      placeholder="Dán AIzaSy... đã bật Pay-as-you-go"
                      className="flex-1 h-9 rounded-lg border border-[#D4D4D8] bg-white px-2.5 text-[12px] text-[#141722] outline-none focus:border-[#2F45C5]"
                    />
                    <button
                      type="submit"
                      disabled={savingGeminiCfg}
                      className="h-9 shrink-0 rounded-lg bg-[#141722] px-3.5 text-[12px] font-bold text-white hover:bg-[#2F45C5] disabled:opacity-50 transition cursor-pointer"
                    >
                      {savingGeminiCfg ? 'Đang lưu...' : 'Lưu & Kiểm tra'}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-[#5C6274] leading-relaxed">
                Google Gemini Nano Banana ghép trọn bộ <strong>Áo + Áo khoác + Quần + Giày + Phụ kiện</strong> thật như chụp studio (~950đ/ảnh, tự lưu cache 30 phút). Lưu ý: API Key gói miễn phí bị Google đặt <code>limit = 0</code> cho model tạo ảnh — bạn chỉ cần bật thanh toán <strong>Pay-as-you-go</strong> trên Google AI Studio là chạy ngay.
              </p>

              {geminiProbeMsg && (
                <div
                  className={`rounded-lg px-3 py-2 text-[11.5px] font-semibold ${
                    geminiProbeMsg.ok
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}
                >
                  {geminiProbeMsg.text}
                </div>
              )}
            </form>
          )}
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
