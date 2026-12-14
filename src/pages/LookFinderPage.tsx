import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, ShoppingBag, Wand2 } from 'lucide-react';
import { api, analyzeClothingImage, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';

export function LookFinderPage() {
  const navigate = useNavigate();
  const { meta, products, addToCart, addManyToCart, loadOutfitIntoFitting, notify } = useApp();

  const [previewUrl, setPreviewUrl] = useState('/images/lookbook-campus.jpg');
  const [budget, setBudget] = useState(1200000);
  const [useBudgetCap, setUseBudgetCap] = useState(true);
  const [detectedColors, setDetectedColors] = useState<string[]>(['beige', 'indigo', 'black']);
  const [detectedHexes, setDetectedHexes] = useState<string[]>(['#D8C7B2', '#3B5478', '#222637']);
  const [style, setStyle] = useState('minimalist');
  const [categories, setCategories] = useState<string[]>(['outerwear', 'top', 'bottom', 'accessory']);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = async (params?: {
    colors?: string[];
    hexes?: string[];
    styleVal?: string;
    cats?: string[];
    budgetVal?: number | null;
  }) => {
    setLoading(true);
    try {
      const res = await api.runLookFinder({
        detectedColors: params?.colors ?? detectedColors,
        detectedHexes: params?.hexes ?? detectedHexes,
        style: params?.styleVal ?? style,
        categories: params?.cats ?? categories,
        budget: params?.budgetVal !== undefined ? params.budgetVal : useBudgetCap ? budget : null,
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadInspiration = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const cv = await analyzeClothingImage(file);
      setPreviewUrl(cv.dataUrl);
      setDetectedColors(cv.detectedColors);
      setDetectedHexes(cv.detectedHexes);
      await runSearch({ colors: cv.detectedColors, hexes: cv.detectedHexes });
      notify('Đã nhận diện bảng màu và tìm sản phẩm tương tự trong shop!');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleSelectPreset = async (preset: any) => {
    setPreviewUrl(preset.image);
    setDetectedColors(preset.detectedColors);
    setDetectedHexes([]);
    setStyle(preset.detectedStyle);
    setCategories(preset.detectedCategories);
    await runSearch({
      colors: preset.detectedColors,
      hexes: [],
      styleVal: preset.detectedStyle,
      cats: preset.detectedCategories,
    });
  };

  const presets = meta?.lookFinderPresets || [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5E7EB] pb-6">
        <h1 className="font-heading text-[28px] leading-[36px] font-extrabold text-[#141722] lg:text-[36px] lg:leading-[44px]">
          Tìm Trang Phục Qua Hình Ảnh
        </h1>
        <p className="mt-1 text-[15px] text-[#596070]">
          Tải lên bức ảnh outfit bạn yêu thích — cửa hàng sẽ tự động tìm kiếm các thiết kế có phom dáng và tông màu tương đồng nhất đang sẵn hàng.
        </p>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-[#E4E7F1] bg-white p-5 space-y-4">
            <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[#F4F2EE]">
              <img src={previewUrl} alt="Ảnh cảm hứng" className="h-full w-full object-cover" />
              <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl bg-white/95 px-3 py-2 shadow-xs">
                <span className="text-[12px] font-semibold text-[#222637]">Màu nhận diện</span>
                <div className="flex gap-1.5">
                  {(result?.detectedAttributes?.colors || []).map((c: any) => (
                    <span
                      key={c.key}
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: c.hex }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>
            </div>

            <label className="btn-primary flex w-full items-center justify-center gap-2 text-[14px] cursor-pointer">
              <Upload className="h-4 w-4" />
              <span>Tải ảnh cảm hứng từ máy</span>
              <input type="file" accept="image/*" onChange={handleUploadInspiration} className="hidden" />
            </label>

            <div className="border-t border-[#E4E7F1] pt-4 space-y-2.5">
              <label className="flex items-center justify-between text-[14px] cursor-pointer">
                <span className="flex items-center gap-2 font-medium text-[#222637]">
                  <input
                    type="checkbox"
                    checked={useBudgetCap}
                    onChange={(e) => setUseBudgetCap(e.target.checked)}
                    className="h-4 w-4 accent-[#4658CF]"
                  />
                  Giới hạn ngân sách bộ ghép
                </span>
                <span className="price-num font-bold text-[#4658CF]">{formatVnd(budget)}</span>
              </label>
              {useBudgetCap && (
                <input
                  type="range"
                  min={400000}
                  max={2500000}
                  step={100000}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="fm-range w-full"
                />
              )}
              <button
                onClick={() => runSearch()}
                className="btn-secondary w-full text-[13.5px] cursor-pointer"
              >
                Cập nhật kết quả
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E7F1] bg-white p-5 space-y-3">
            <span className="font-heading text-[14px] font-bold text-[#222637]">Thử nhanh với ảnh mẫu:</span>
            {presets.map((preset: any) => (
              <button
                key={preset.id}
                onClick={() => handleSelectPreset(preset)}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E4E7F1] bg-[#FAFAFC] p-2.5 text-left hover:border-[#4658CF] transition cursor-pointer"
              >
                <img src={preset.image} alt={preset.title} className="h-14 w-12 rounded-lg object-cover shrink-0" />
                <div className="min-w-0">
                  <p className="truncate font-heading text-[13.5px] font-bold text-[#222637]">{preset.title}</p>
                  <p className="mt-0.5 text-[12px] text-[#5A6075] line-clamp-1">{preset.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-5">
          {loading || !result ? (
            <div className="rounded-2xl border border-[#E4E7F1] bg-white p-14 text-center text-[15px] text-[#5A6075]">
              Đang tìm sản phẩm tương tự trong danh mục FitMate...
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-[#C5D5FF] bg-[#EEF3FF] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-[12px] font-bold uppercase text-[#4658CF]">Bộ phối gợi ý từ shop</span>
                    <h2 className="mt-0.5 font-heading text-[21px] font-extrabold text-[#222637]">
                      {result.assembledOutfit.items.length} sản phẩm tương tự còn hàng
                    </h2>
                  </div>
                  <div className="text-right">
                    <span className="block text-[12px] text-[#5A6075]">Tổng bộ ghép</span>
                    <span className="price-num font-heading text-[22px] font-extrabold text-[#4658CF]">
                      {formatVnd(result.assembledOutfit.totalPrice)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => {
                      const realItems = result.assembledOutfit.items
                        .map((i: any) => products.find((p) => p.id === i.id))
                        .filter(Boolean);
                      addManyToCart(realItems, 'look-finder');
                    }}
                    className="btn-primary inline-flex items-center gap-2 px-5 text-[14px] cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Thêm bộ gợi ý vào giỏ
                  </button>
                  <button
                    onClick={() => {
                      const realItems = result.assembledOutfit.items
                        .map((i: any) => products.find((p) => p.id === i.id))
                        .filter(Boolean);
                      loadOutfitIntoFitting(realItems);
                      navigate('/fitting-room?mode=ai-photo');
                    }}
                    className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[14px] cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4" />
                    Ướm thử trực tuyến
                  </button>
                </div>
              </div>

              <div className="space-y-3.5">
                {result.slotMatches.map((slot: any) => {
                  const full = slot.match ? products.find((p) => p.id === slot.match.id) : null;
                  return (
                    <div key={slot.category} className="rounded-2xl border border-[#E4E7F1] bg-white p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7F1] pb-2.5">
                        <span className="font-heading text-[14.5px] font-bold text-[#222637]">
                          Hạng mục: {slot.categoryLabel}
                        </span>
                        <span
                          className={`rounded-lg px-2.5 py-0.5 text-[12px] font-bold ${
                            slot.exactMatch
                              ? 'bg-[#EEF3FF] text-[#4658CF]'
                              : 'bg-[#FFF1EC] text-[#222637]'
                          }`}
                        >
                          {slot.exactMatch ? 'Tương đồng cao' : 'Gợi ý gần nhất'}
                        </span>
                      </div>

                      <p className="mt-2 text-[13.5px] text-[#5A6075]">{slot.note}</p>

                      {slot.match && (
                        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                          <img
                            src={slot.match.image}
                            alt={slot.match.name}
                            className="h-24 w-20 rounded-xl object-cover bg-[#F4F2EE] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h3 className="font-heading text-[16px] font-bold text-[#222637]">{slot.match.name}</h3>
                            <p className="text-[13.5px] text-[#5A6075]">{slot.match.colorLabel} · {slot.match.material}</p>
                            <p className="price-num mt-1 font-heading text-[16px] font-extrabold text-[#4658CF]">
                              {formatVnd(slot.match.price)}
                            </p>
                          </div>
                          {full && (
                            <button
                              onClick={() => addToCart(full, undefined, 1, 'look-finder')}
                              className="btn-secondary px-4 text-[13.5px] shrink-0 cursor-pointer"
                            >
                              + Mua riêng món này
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
