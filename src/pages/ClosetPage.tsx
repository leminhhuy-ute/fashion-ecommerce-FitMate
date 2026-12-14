import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  Trash2,
  Check,
  Calendar,
  Shirt,
  Sun,
  CloudRain,
  Wind,
  RotateCcw,
  Pencil,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { api, analyzeClothingImage, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';
import type { ClosetItem } from '../types';

const COLOR_OPTIONS = [
  { key: 'beige', label: 'Be', hex: '#D8C7B2' },
  { key: 'black', label: 'Đen', hex: '#222637' },
  { key: 'white', label: 'Trắng', hex: '#F3EFE6' },
  { key: 'skyblue', label: 'Xanh pastel', hex: '#8FB2D9' },
  { key: 'indigo', label: 'Xanh denim', hex: '#3B5478' },
  { key: 'charcoal', label: 'Xám than', hex: '#383A40' },
  { key: 'khaki', label: 'Kaki cát', hex: '#C2B198' },
  { key: 'olive', label: 'Xanh olive', hex: '#555E47' },
  { key: 'camel', label: 'Nâu camel', hex: '#A4784F' },
  { key: 'espresso', label: 'Nâu đất', hex: '#4B372B' },
];

const WEEK_DAYS = [
  { day: 'Thứ 2', occasion: 'Đi học / Văn phòng', weather: 'Nắng nhẹ 28°C', icon: Sun },
  { day: 'Thứ 3', occasion: 'Đi học', weather: 'Mát mẻ 25°C', icon: Wind },
  { day: 'Thứ 4', occasion: 'Đi làm / Họp nhóm', weather: 'Phòng điều hòa 22°C', icon: Wind },
  { day: 'Thứ 5', occasion: 'Đi học & Cà phê', weather: 'Mưa chiều 24°C', icon: CloudRain },
  { day: 'Thứ 6', occasion: 'Đi làm / Gặp bạn bè', weather: 'Dịu mát 26°C', icon: Sun },
  { day: 'Thứ 7', occasion: 'Dạo phố cuối tuần', weather: 'Nắng đẹp 29°C', icon: Sun },
  { day: 'Chủ Nhật', occasion: 'Thư giãn cuối tuần', weather: 'Gió nhẹ 27°C', icon: Wind },
];

/**
 * FitMate 5.0 My Closet Page (Phần 23 Hình 4 Wireframe)
 * - Explicit consent before uploading personal clothing image
 * - One-time attribute recognition + user confirmation/edit
 * - "Gợi ý từ đồ bạn đã có" combinations box + 7-day Outfit Calendar
 */
export function ClosetPage() {
  const { closet, products, user, openAuthModal, refreshProductsAndCloset, notify } = useApp();
  const [activeTab, setActiveTab] = useState<'closet' | 'calendar'>('closet');
  const [uploadConsent, setUploadConsent] = useState(true);
  const [scanning, setScanning] = useState(false);

  const [draft, setDraft] = useState<{
    name: string;
    category: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory';
    subCategory: string;
    color: string;
    pattern: string;
    styles: string[];
    occasions: string[];
    image: string;
    confidence: number;
  } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);

  const requireMemberLogin = (msg: string) => {
    if (!user) {
      openAuthModal('login');
      notify(msg, 'info');
      return false;
    }
    return true;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!requireMemberLogin('Vui lòng đăng nhập FitClub miễn phí để lưu ảnh quần áo cá nhân vào Tủ đồ đồng bộ.')) {
      e.target.value = '';
      return;
    }
    if (!uploadConsent) {
      notify('Vui lòng tích xác nhận đồng ý mục đích sử dụng ảnh trước khi tải lên.', 'warning');
      e.target.value = '';
      return;
    }
    setScanning(true);
    try {
      const cv = await analyzeClothingImage(file);
      setDraft({
        name: `${cv.suggestedSubCategory} ${cv.primaryColor.label} (Đồ của tôi)`,
        category: cv.suggestedCategory,
        subCategory: cv.suggestedSubCategory,
        color: cv.primaryColor.key,
        pattern: cv.pattern,
        styles: ['minimalist', 'smart-casual'],
        occasions: ['di-hoc', 'di-choi'],
        image: cv.dataUrl,
        confidence: cv.confidence,
      });
      notify(`Đã nhận diện 1 lần: ${cv.suggestedSubCategory} · Màu ${cv.primaryColor.label}. Hãy xác nhận!`);
    } catch {
      notify('Không thể đọc tệp ảnh này.', 'warning');
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  };

  const handleConfirmDraft = async () => {
    if (!draft) return;
    if (!requireMemberLogin('Vui lòng đăng nhập FitClub để lưu món đồ vào Tủ đồ cá nhân.')) return;
    const colorMeta = COLOR_OPTIONS.find((c) => c.key === draft.color) || COLOR_OPTIONS[0];
    await api.addClosetItem({
      ...draft,
      colorLabel: colorMeta.label,
      colorHex: colorMeta.hex,
      source: 'uploaded',
    });
    setDraft(null);
    await refreshProductsAndCloset();
    notify('Đã lưu thuộc tính món đồ vào Tủ đồ của bạn!');
  };

  const handleQuickAddManual = () => {
    if (!requireMemberLogin('Vui lòng đăng nhập FitClub để thêm trang phục vào Tủ đồ cá nhân.')) return;
    setDraft({
      name: 'Áo Sơ Mi Oxford Sọc Xanh (Đồ của tôi)',
      category: 'top',
      subCategory: 'Áo sơ mi',
      color: 'skyblue',
      pattern: 'Sọc dọc',
      styles: ['minimalist', 'korean'],
      occasions: ['di-hoc', 'di-lam'],
      image: '/images/catalog/prod-03-1.jpg',
      confidence: 100,
    });
  };

  const handleDeleteOne = async (id: string) => {
    if (!requireMemberLogin('Vui lòng đăng nhập FitClub để chỉnh sửa hoặc xóa món đồ trong Tủ đồ.')) return;
    await api.deleteClosetItem(id);
    await refreshProductsAndCloset();
    notify('Đã xóa món đồ khỏi tủ đồ.', 'info');
  };

  const handleClearAll = async () => {
    if (!requireMemberLogin('Vui lòng đăng nhập FitClub để xóa toàn bộ dữ liệu Tủ đồ.')) return;
    await api.clearCloset();
    await refreshProductsAndCloset();
    notify('Đã xóa toàn bộ ảnh & dữ liệu tủ đồ.', 'info');
  };

  const handleRestoreDemo = async () => {
    if (!requireMemberLogin('Vui lòng đăng nhập FitClub để khôi phục tủ đồ mẫu.')) return;
    await api.restoreSampleCloset();
    await refreshProductsAndCloset();
    notify('Đã khôi phục tủ đồ mẫu!');
  };

  const handleUpdateColorQuick = async (item: ClosetItem, newColor: string) => {
    if (!requireMemberLogin('Vui lòng đăng nhập FitClub để chỉnh sửa thuộc tính trang phục.')) return;
    await api.updateClosetItem(item.id, { color: newColor });
    setEditingId(null);
    await refreshProductsAndCloset();
    notify('Đã cập nhật thuộc tính món đồ!');
  };

  // Existing-closet combinations (Hình 4 right-bottom panel!)
  const existingCombos = useMemo(() => {
    const tops = closet.filter((i) => i.category === 'top');
    const bottoms = closet.filter((i) => i.category === 'bottom');
    const shoes = closet.filter((i) => i.category === 'footwear');
    const list: string[] = [];
    for (const t of tops) {
      for (const b of bottoms) {
        const sh = shoes[0] ? ` + ${shoes[0].name.replace(' (Đồ của tôi)', '')}` : '';
        list.push(`${t.name.replace(' (Đồ của tôi)', '')} + ${b.name.replace(' (Đồ của tôi)', '')}${sh}`);
      }
    }
    return list.slice(0, 4);
  }, [closet]);

  const weeklyPlan = useMemo(() => {
    const tops = closet.filter((i) => i.category === 'top');
    const bottoms = closet.filter((i) => i.category === 'bottom');
    const shoes = closet.filter((i) => i.category === 'footwear');
    const outers = closet.filter((i) => i.category === 'outerwear');
    const shopTopSuggestion = products.find((p) => p.category === 'top' && p.inStock);
    const shopOuterSuggestion = products.find((p) => p.category === 'outerwear' && p.inStock);

    return WEEK_DAYS.map((w, idx) => {
      const top = tops.length ? tops[idx % tops.length] : null;
      const bot = bottoms.length ? bottoms[idx % bottoms.length] : null;
      const shoe = shoes.length ? shoes[idx % shoes.length] : null;
      const outer = outers.length && (idx === 2 || idx === 3) ? outers[idx % outers.length] : null;

      let missingHint: { text: string; product: any } | null = null;
      if (!outer && idx === 2 && shopOuterSuggestion) {
        missingHint = { text: 'Phòng điều hòa mát — có thể khoác thêm Cardigan', product: shopOuterSuggestion };
      } else if (tops.length <= 1 && idx % 2 === 1 && shopTopSuggestion) {
        missingHint = { text: 'Thêm 1 chiếc sơ mi be để xoay vòng cả tuần', product: shopTopSuggestion };
      }
      return { ...w, top, bot, shoe, outer, missingHint };
    });
  }, [closet, products]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E7F1] pb-6 md:flex-row md:items-end">
        <div>
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#4658CF]">
            <span>FitMate.</span>
            <span>/</span>
            <span>Tủ đồ của bạn</span>
          </div>
          <h1 className="mt-1 font-heading text-[28px] leading-[36px] font-extrabold text-[#222637] lg:text-[36px] lg:leading-[44px]">
            Trang phục đã lưu ({closet.length})
          </h1>
          <p className="mt-1 text-[15px] text-[#5A6075]">
            Nhận diện thuộc tính ảnh một lần, lưu riêng cho cá nhân bạn và có thể sửa hoặc xóa bất kỳ lúc nào.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-[#E4E7F1] bg-white p-1 self-start">
          <button
            onClick={() => setActiveTab('closet')}
            className={`flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition cursor-pointer ${
              activeTab === 'closet' ? 'bg-[#4658CF] text-white' : 'text-[#5A6075] hover:text-[#222637]'
            }`}
          >
            <Shirt className="h-4 w-4" />
            Tủ đồ ({closet.length})
          </button>
          <button
            onClick={() => setActiveTab('calendar')}
            className={`flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition cursor-pointer ${
              activeTab === 'calendar' ? 'bg-[#4658CF] text-white' : 'text-[#5A6075] hover:text-[#222637]'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Lịch phối đồ
          </button>
        </div>
      </div>

      {!user && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] px-5 py-3.5 text-[13.5px] text-[#141722]">
          <span>
            <strong>Gợi ý từ tủ đồ tham khảo:</strong> Đăng nhập hội viên FitClub miễn phí để lưu các trang phục bạn đang có, lên lịch mặc đẹp 7 ngày và nhận tư vấn phối đồ riêng biệt.
          </span>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="btn-primary px-4 text-[13px] cursor-pointer shrink-0"
          >
            Đăng nhập FitClub
          </button>
        </div>
      )}

      {activeTab === 'closet' ? (
        <div className="mt-7 space-y-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Upload + Explicit Consent */}
            <div className="lg:col-span-5 rounded-2xl border border-[#C5D5FF] bg-white p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-heading text-[19px] font-bold text-[#222637]">
                  Thêm trang phục bạn đang có
                </h2>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#596070]">
                  Tải ảnh trang phục bạn đang có để nhận gợi ý phối đồ ăn ý nhất. Hình ảnh được bảo mật riêng tư trong tài khoản cá nhân của bạn.
                </p>

                <label className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#EEF3FF] p-3 text-[13px] text-[#222637] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={uploadConsent}
                    onChange={(e) => setUploadConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#4658CF]"
                  />
                  <span>
                    Tôi đồng ý tải ảnh lên chỉ nhằm mục đích nhận diện màu/kiểu cho Tủ đồ cá nhân của tôi.
                  </span>
                </label>
              </div>

              <div className="mt-5 space-y-2.5">
                <label
                  className={`btn-primary flex w-full items-center justify-center gap-2 text-[14.5px] ${
                    uploadConsent ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                  <span>{scanning ? 'Đang nhận diện...' : '+ Thêm ảnh vào Tủ đồ'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!uploadConsent}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleQuickAddManual}
                  className="btn-secondary w-full text-[14px] cursor-pointer"
                >
                  Chọn mẫu thủ công (Không cần ảnh)
                </button>
              </div>
            </div>

            {/* Draft Confirmation OR "Gợi ý từ đồ bạn đã có" (Exact Hình 4!) */}
            <div className="lg:col-span-7">
              {draft ? (
                <div className="rounded-2xl border-2 border-[#4658CF] bg-white p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-[18px] font-bold text-[#222637]">
                      Xác nhận thuộc tính món đồ trước khi lưu
                    </h3>
                    <button
                      onClick={() => setDraft(null)}
                      className="text-[13.5px] font-semibold text-[#5A6075] hover:text-[#222637] cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <img
                        src={draft.image}
                        alt="Xem trước"
                        className="aspect-[4/5] w-full rounded-xl object-cover border border-[#E4E7F1]"
                      />
                    </div>
                    <div className="sm:col-span-8 space-y-3 text-[14px]">
                      <div>
                        <label className="font-semibold text-[#222637]">Tên món đồ</label>
                        <input
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] px-3 text-[#222637]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-semibold text-[#222637]">Loại đồ</label>
                          <select
                            value={draft.category}
                            onChange={(e) => setDraft({ ...draft, category: e.target.value as any })}
                            className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[#222637]"
                          >
                            <option value="top">Áo</option>
                            <option value="outerwear">Áo khoác</option>
                            <option value="bottom">Quần</option>
                            <option value="footwear">Giày</option>
                            <option value="accessory">Phụ kiện</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-semibold text-[#222637]">Kiểu / Họa tiết</label>
                          <input
                            value={draft.pattern}
                            onChange={(e) => setDraft({ ...draft, pattern: e.target.value })}
                            className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] px-3 text-[#222637]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="font-semibold text-[#222637]">Màu sắc</label>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {COLOR_OPTIONS.map((c) => (
                            <button
                              key={c.key}
                              type="button"
                              onClick={() => setDraft({ ...draft, color: c.key })}
                              className={`flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-[12.5px] cursor-pointer ${
                                draft.color === c.key
                                  ? 'border-[#4658CF] bg-[#EEF3FF] font-bold text-[#222637]'
                                  : 'border-[#E4E7F1] bg-white text-[#5A6075]'
                              }`}
                            >
                              <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                              {c.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleConfirmDraft}
                        className="btn-primary flex w-full items-center justify-center gap-2 text-[14.5px] cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                        Xác nhận &amp; Lưu vào Tủ đồ
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col justify-between rounded-2xl border border-[#C5D5FF] bg-[#EEF3FF] p-6">
                  <div>
                    <h3 className="font-heading text-[19px] font-extrabold text-[#4658CF]">
                      Gợi ý từ đồ bạn đã có
                    </h3>
                    {existingCombos.length > 0 ? (
                      <ul className="mt-3 space-y-2 text-[14.5px] font-medium text-[#222637]">
                        {existingCombos.map((combo, idx) => (
                          <li key={idx} className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 border border-[#DCE5FF]">
                            <span className="h-2 w-2 rounded-full bg-[#4658CF]" />
                            <span>{combo}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-[14px] text-[#5A6075]">
                        Thêm ít nhất 1 áo và 1 quần để xem các bộ phối sẵn từ đồ hiện có, hoặc tìm món còn thiếu.
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#C5D5FF] pt-4">
                    <Link
                      to="/stylist"
                      className="btn-secondary inline-flex items-center gap-1.5 px-5 text-[14px]"
                    >
                      <span>Xem outfit &amp; tìm món còn thiếu</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRestoreDemo}
                        className="btn-neutral inline-flex items-center gap-1.5 px-3 text-[12.5px] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Tủ đồ mặc định
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 text-[12.5px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa hết tủ đồ
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Closet Items Grid */}
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {closet.map((item) => (
              <div key={item.id} className="overflow-hidden rounded-2xl border border-[#E4E7F1] bg-white p-2.5">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[#F4F2EE]">
                  <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                  <span className="absolute left-2.5 top-2.5 rounded-lg bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#222637] shadow-2xs">
                    {item.source === 'purchased' ? 'Đã mua FitMate' : 'Đồ sẵn có'}
                  </span>
                </div>
                <div className="px-1 pt-3 pb-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading text-[14.5px] font-bold text-[#222637] line-clamp-1">
                      {item.name.replace(' (Đồ của tôi)', '')}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setEditingId(editingId === item.id ? null : item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6075] hover:bg-[#EEF3FF] hover:text-[#4658CF] cursor-pointer"
                        aria-label="Sửa màu"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteOne(item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6075] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        aria-label="Xóa món đồ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-[#5A6075]">
                    {item.colorLabel} · {item.subCategory}
                  </p>

                  {editingId === item.id && (
                    <div className="mt-2.5 border-t border-[#E4E7F1] pt-2">
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_OPTIONS.slice(0, 8).map((c) => (
                          <button
                            key={c.key}
                            onClick={() => handleUpdateColorQuick(item, c.key)}
                            className="h-5 w-5 rounded-full border border-black/20 cursor-pointer"
                            style={{ backgroundColor: c.hex }}
                            title={c.label}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* CALENDAR TAB */
        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {weeklyPlan.map((d) => (
            <div key={d.day} className="flex flex-col justify-between rounded-2xl border border-[#E4E7F1] bg-white p-5">
              <div>
                <div className="flex items-center justify-between border-b border-[#E4E7F1] pb-3">
                  <div>
                    <span className="font-heading text-[17px] font-bold text-[#222637]">{d.day}</span>
                    <p className="text-[12px] text-[#5A6075]">{d.occasion}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#EEF3FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#4658CF]">
                    <d.icon className="h-3.5 w-3.5" />
                    {d.weather}
                  </span>
                </div>

                <div className="mt-3.5 space-y-2 text-[13.5px]">
                  {[d.outer, d.top, d.bot, d.shoe].filter(Boolean).map((it: any) => (
                    <div key={it.id} className="flex items-center gap-2.5 rounded-xl bg-[#FAFAFC] p-2 border border-[#E4E7F1]">
                      <img src={it.image} alt={it.name} className="h-10 w-8 rounded object-cover" />
                      <span className="truncate font-medium text-[#222637]">
                        {it.name.replace(' (Đồ của tôi)', '')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {d.missingHint && (
                <Link
                  to={`/product/${d.missingHint.product.id}`}
                  className="mt-4 block rounded-xl bg-[#FFF1EC] p-3 text-[12.5px] text-[#222637] hover:opacity-95"
                >
                  <p className="font-bold">Gợi ý món còn thiếu:</p>
                  <p className="mt-0.5 text-[#5A6075]">{d.missingHint.text}</p>
                  <p className="price-num mt-1 font-bold text-[#4658CF]">
                    {d.missingHint.product.name} · {formatVnd(d.missingHint.product.price)} →
                  </p>
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
