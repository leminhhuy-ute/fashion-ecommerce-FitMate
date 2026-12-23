import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Trash2, Check, Award, Ticket, Crown, MapPin, Copy, ArrowRight, Sliders, BookUser, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AreaFields } from './checkout/AreaFields';
import { HCM_PROVINCE_CODE } from '../lib/deliveryAreas';
import { api, formatVnd } from '../lib/api';
import type { Voucher } from '../types';

const STYLES = [
  { key: 'minimalist', label: 'Tối giản' },
  { key: 'smart-casual', label: 'Thanh lịch' },
  { key: 'korean', label: 'Trẻ trung Hàn Quốc' },
  { key: 'streetwear', label: 'Năng động đường phố' },
  { key: 'vintage', label: 'Cổ điển' },
];

const OCCASIONS = [
  { key: 'di-hoc', label: 'Đi học' },
  { key: 'di-lam', label: 'Đi làm' },
  { key: 'di-choi', label: 'Đi chơi' },
  { key: 'hen-ho', label: 'Hẹn hò' },
];

const COLORS = [
  { key: 'beige', label: 'Be', hex: '#D8C7B2' },
  { key: 'black', label: 'Đen', hex: '#1C1C1F' },
  { key: 'white', label: 'Trắng', hex: '#F3EFE6' },
  { key: 'indigo', label: 'Denim', hex: '#3B5478' },
  { key: 'skyblue', label: 'Xanh pastel', hex: '#8FB2D9' },
  { key: 'charcoal', label: 'Xám than', hex: '#383A40' },
  { key: 'camel', label: 'Camel', hex: '#A4784F' },
  { key: 'olive', label: 'Olive', hex: '#555E47' },
];

const BODY_TYPES = [
  { key: 'slim', label: 'Mảnh / Gầy', hint: 'Ưu tiên form đứng tạo độ đầy đặn vai ngực' },
  { key: 'balanced', label: 'Cân đối', hint: 'Hợp hầu hết phom Regular, Slim & Relaxed' },
  { key: 'athletic', label: 'Vai rộng / Thể thao', hint: 'Tôn vai ngực, thoáng cử động' },
  { key: 'curvy', label: 'Đầy đặn / Đồng hồ cát', hint: 'Tôn eo nhẹ, rủ vải tự nhiên' },
  { key: 'plus', label: 'Đậm người', hint: 'Form suông gọn gàng, che khuyết điểm tốt' },
];

const SKIN_TONES = [
  { key: 'fair_cool', label: 'Da sáng · Tông lạnh', hex: '#F4DDD1' },
  { key: 'medium_warm', label: 'Da trung bình · Tông ấm', hex: '#E2BA96' },
  { key: 'olive_neutral', label: 'Da trung tính · Olive', hex: '#CFA883' },
  { key: 'tan_warm', label: 'Da ngăm khỏe khoắn', hex: '#AD7D57' },
];

const PERSONAL_SEASONS = [
  {
    season: 'autumn',
    label: 'Warm Autumn — Tông ấm',
    desc: 'Hợp các gam be cát, nâu camel, xanh olive và trắng kem.',
    recommendedColors: ['beige', 'camel', 'olive', 'cream', 'espresso', 'khaki', 'white'],
    swatches: ['#D8C7B2', '#A4784F', '#555E47', '#4B372B', '#EBE2D0'],
  },
  {
    season: 'winter',
    label: 'Cool Winter — Tông lạnh sắc nét',
    desc: 'Hợp đen, trắng sáng, xám than và xanh denim đậm.',
    recommendedColors: ['black', 'white', 'charcoal', 'grey', 'indigo', 'skyblue'],
    swatches: ['#1C1C1F', '#F3EFE6', '#383A40', '#3B5478', '#8FB2D9'],
  },
  {
    season: 'spring',
    label: 'Clear Spring — Tông sáng tươi',
    desc: 'Hợp kem sáng, be, kaki cát và xanh da trời.',
    recommendedColors: ['cream', 'beige', 'white', 'khaki', 'skyblue', 'camel'],
    swatches: ['#EBE2D0', '#D8C7B2', '#C2B198', '#8FB2D9', '#A4784F'],
  },
  {
    season: 'summer',
    label: 'Soft Summer — Tông dịu mát',
    desc: 'Hợp xanh pastel, xám tro, trắng ngà và denim.',
    recommendedColors: ['grey', 'skyblue', 'white', 'indigo', 'charcoal', 'beige'],
    swatches: ['#7E8087', '#8FB2D9', '#F3EFE6', '#3B5478', '#D8C7B2'],
  },
];

const FITCLUB_VOUCHERS = [
  {
    code: 'FITCLUB50K',
    badge: 'ĐỘC QUYỀN THÀNH VIÊN',
    title: 'Giảm thẳng 50.000đ',
    condition: 'Áp dụng đơn hàng từ 399.000đ',
    exp: 'HSD: 31/12/2026',
  },
  {
    code: 'OUTFITCOMBO',
    badge: 'COMBO PHỐI ĐỒ',
    title: 'Giảm ngay 12%',
    condition: 'Áp dụng khi mua từ 2 sản phẩm trở lên',
    exp: 'HSD: 31/12/2026',
  },
  {
    code: 'FITMATE10',
    badge: 'ƯU ĐÃI MỌI ĐƠN',
    title: 'Giảm 10% tổng đơn',
    condition: 'Không yêu cầu giá trị đơn tối thiểu',
    exp: 'HSD: 31/12/2026',
  },
  {
    code: 'FREESHIP',
    badge: 'MIỄN PHÍ VẬN CHUYỂN',
    title: 'Freeship 0đ toàn quốc',
    condition: 'Giao nhanh từ kho Sài Gòn cho mọi đơn hàng',
    exp: 'HSD: 31/12/2026',
  },
];

export function StyleProfileModal() {
  const navigate = useNavigate();
  const {
    profile,
    credits,
    user,
    cart,
    openAuthModal,
    profileModalOpen,
    setProfileModalOpen,
    setAppliedVoucher,
    updateProfile,
    refreshAll,
    refreshProductsAndCloset,
    notify,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'membership' | 'addresses' | 'measurements'>('membership');
  const [liveVouchers, setLiveVouchers] = useState<Voucher[]>([]);
  const [addrLabel, setAddrLabel] = useState('Nhà riêng');
  const [addrRecipient, setAddrRecipient] = useState(user?.name || '');
  const [addrPhone, setAddrPhone] = useState(user?.phone || '');
  const [addrProvinceCode, setAddrProvinceCode] = useState(HCM_PROVINCE_CODE);
  const [addrWardCode, setAddrWardCode] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrSaving, setAddrSaving] = useState(false);

  useEffect(() => {
    if (!profileModalOpen) return;
    api
      .getVouchers()
      .then((res) => setLiveVouchers(res.vouchers || []))
      .catch(() => {});
  }, [profileModalOpen]);
  const [name, setName] = useState('');
  const [styles, setStyles] = useState<string[]>(['minimalist']);
  const [occasions, setOccasions] = useState<string[]>(['di-hoc']);
  const [favoriteColors, setFavoriteColors] = useState<string[]>(['beige', 'black']);
  const [defaultBudget, setDefaultBudget] = useState(500000);
  const [heightCm, setHeightCm] = useState<number | ''>('');
  const [weightKg, setWeightKg] = useState<number | ''>('');
  const [fitPreference, setFitPreference] = useState<'slim' | 'regular' | 'relaxed'>('relaxed');
  const [bodyType, setBodyType] = useState<string>('balanced');
  const [skinTone, setSkinTone] = useState<string>('medium_warm');
  const [selectedSeason, setSelectedSeason] = useState<string | null>('autumn');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || '');
    setStyles(profile.styles || ['minimalist']);
    setOccasions(profile.occasions || ['di-hoc']);
    setFavoriteColors(profile.favoriteColors || ['beige', 'black']);
    setDefaultBudget(profile.defaultBudget || 500000);
    setHeightCm(profile.measurements?.heightCm || '');
    setWeightKg(profile.measurements?.weightKg || '');
    setFitPreference(profile.measurements?.fitPreference || 'relaxed');
    setBodyType((profile as any).bodyType || '');
    setSkinTone((profile as any).skinTone || '');
    setSelectedSeason(profile.personalColor?.season || null);
  }, [profile, profileModalOpen]);

  if (!profileModalOpen) return null;

  const points = credits?.loyaltyPoints ?? 0;
  const tierMeta =
    points >= 500
      ? { name: 'FitClub VIP', nextName: 'Hạng cao nhất', cashback: '7%', progress: 100, needed: 0 }
      : points >= 250
      ? { name: 'FitClub Gold', nextName: 'FitClub VIP', cashback: '5%', progress: Math.round(((points - 250) / 250) * 100), needed: 500 - points }
      : points >= 100
      ? { name: 'FitClub Silver', nextName: 'FitClub Gold', cashback: '4%', progress: Math.round(((points - 100) / 150) * 100), needed: 250 - points }
      : { name: 'FitClub Member', nextName: 'FitClub Silver', cashback: '3%', progress: Math.round((points / 100) * 100), needed: 100 - points };

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    if (list.includes(value)) {
      if (list.length > 1) setter(list.filter((i) => i !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleSave = async () => {
    if (!user) {
      setProfileModalOpen(false);
      openAuthModal('login');
      notify('Vui lòng đăng nhập FitClub để lưu đồng bộ Hồ sơ phong cách & số đo.', 'info');
      return;
    }
    if ((heightCm === '') !== (weightKg === '')) {
      notify('Vui lòng nhập cả chiều cao và cân nặng, hoặc để trống cả hai.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const seasonMeta = PERSONAL_SEASONS.find((s) => s.season === selectedSeason);
      await updateProfile({
        name,
        styles,
        occasions,
        favoriteColors,
        defaultBudget,
        bodyType,
        skinTone,
        measurements: heightCm === '' || weightKg === '' ? null : { heightCm, weightKg, fitPreference },
        personalColor: seasonMeta
          ? {
              season: seasonMeta.season,
              label: seasonMeta.label,
              recommendedColors: seasonMeta.recommendedColors,
              confirmed: true,
            }
          : null,
      });
      setProfileModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePrivacyData = async () => {
    if (!user) {
      setProfileModalOpen(false);
      openAuthModal('login');
      return;
    }
    await api.deleteMeasurements();
    setSelectedSeason(null);
    await refreshProductsAndCloset();
    notify('Đã xóa số đo cơ thể & bảng màu cá nhân.', 'info');
  };

  const handleApplyVoucher = (code: string) => {
    if (code === 'FITCLUB50K' && !user) {
      setProfileModalOpen(false);
      openAuthModal('register');
      notify('Đăng ký thành viên FitClub miễn phí để mở khóa Voucher FITCLUB50K (-50.000đ)!', 'info');
      return;
    }
    setAppliedVoucher(code);
    navigator.clipboard?.writeText(code).catch(() => {});
    setProfileModalOpen(false);
    if (cart.length > 0) {
      notify(`Đã áp dụng mã ${code} vào giỏ thanh toán của bạn!`);
      navigate('/checkout');
    } else {
      notify(`Đã lưu & sao chép mã ${code} — sẽ tự động áp dụng khi bạn thanh toán!`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#141722]/55 backdrop-blur-[2px]" onClick={() => setProfileModalOpen(false)} />
      <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E5E7EB] bg-white p-6 sm:p-7 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
              <Crown className="h-3.5 w-3.5 text-amber-500" />
              CHƯƠNG TRÌNH THÀNH VIÊN FITCLUB
            </span>
            <h2 className="mt-1 font-heading text-[22px] font-extrabold text-[#141722]">
              {user ? `Xin chào, ${user.name}` : 'Đặc quyền Hội viên FitClub'}
            </h2>
          </div>
          <button
            onClick={() => setProfileModalOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#596070] hover:text-[#141722] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* 3 Clean Tabs */}
        <div className="mt-4 flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('membership')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-bold transition cursor-pointer ${
              activeTab === 'membership'
                ? 'bg-[#141722] text-white'
                : 'bg-[#F4F5F7] text-[#596070] hover:text-[#141722]'
            }`}
          >
            <Ticket className="h-4 w-4" />
            <span>Hạng thẻ &amp; Ví Voucher ({liveVouchers.length || FITCLUB_VOUCHERS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('addresses')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-bold transition cursor-pointer ${
              activeTab === 'addresses'
                ? 'bg-[#141722] text-white'
                : 'bg-[#F4F5F7] text-[#596070] hover:text-[#141722]'
            }`}
          >
            <BookUser className="h-4 w-4" />
            <span>Sổ địa chỉ ({profile?.savedAddresses?.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('measurements')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-bold transition cursor-pointer ${
              activeTab === 'measurements'
                ? 'bg-[#141722] text-white'
                : 'bg-[#F4F5F7] text-[#596070] hover:text-[#141722]'
            }`}
          >
            <Sliders className="h-4 w-4" />
            <span>Số đo &amp; Gu thời trang</span>
          </button>
        </div>

        {activeTab === 'membership' ? (
          <div className="mt-5 space-y-6">
            {/* Obsidian Membership Card with Tier Progress */}
            <div className="rounded-2xl bg-[#141722] p-5 text-white space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                    <Award className="h-3.5 w-3.5" />
                    {user?.tier || tierMeta.name}
                  </span>
                  <p className="mt-2 font-heading text-[24px] font-extrabold">
                    {points} <span className="text-[14px] font-semibold text-white/75">điểm thưởng FitPoint</span>
                  </p>
                  <p className="text-[12.5px] text-white/70">
                    Hoàn điểm {tierMeta.cashback} trên mọi đơn hàng hoàn tất · Quy đổi trực tiếp thành ưu đãi
                  </p>
                </div>

                {!user && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileModalOpen(false);
                      openAuthModal('register');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[12.5px] font-bold text-[#141722] hover:bg-white/90 cursor-pointer"
                  >
                    <span>Đăng ký miễn phí</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Tier Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-semibold text-white/85">Tiến trình thăng hạng</span>
                  <span className="font-bold text-amber-300">
                    {tierMeta.needed > 0
                      ? `Còn ${tierMeta.needed} điểm lên ${tierMeta.nextName}`
                      : 'Đã đạt hạng cao nhất FitClub VIP'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500 transition-all"
                    style={{ width: `${Math.max(8, tierMeta.progress)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10.5px] text-white/55">
                  <span>Member</span>
                  <span>Silver (100đ)</span>
                  <span>Gold (250đ)</span>
                  <span>VIP (500đ)</span>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-white/8 px-3.5 py-2.5 text-[12px] text-white/85">
                <MapPin className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Thành viên FitClub có thể xem ưu đãi đủ điều kiện và dùng điểm khi thanh toán.
                </span>
              </div>
            </div>

            {/* Personal Voucher Wallet */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-[16px] font-extrabold text-[#141722]">
                  Ví Voucher FitClub của bạn
                </h3>
                <span className="text-[12px] text-[#596070]">Chạm &ldquo;Dùng ngay&rdquo; để tự áp khi thanh toán</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(liveVouchers.length > 0
                  ? liveVouchers.map((v) => ({
                      code: v.code,
                      badge: v.badge || 'FITMATE',
                      title: v.title,
                      condition: v.description,
                      exp: 'HSD: 31/12/2026',
                    }))
                  : FITCLUB_VOUCHERS
                ).map((vc) => (
                  <div
                    key={vc.code}
                    className="flex flex-col justify-between rounded-2xl border border-dashed border-[#C7CEDB] bg-[#FAFAFB] p-4 space-y-3 hover:border-[#141722] transition"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#EEF3FF] px-2 py-0.5 text-[10px] font-extrabold text-[#2F45C5]">
                          {vc.badge}
                        </span>
                        <span className="text-[11px] text-[#8A92A6]">{vc.exp}</span>
                      </div>
                      <p className="mt-2 font-heading text-[16px] font-extrabold text-[#141722]">{vc.title}</p>
                      <p className="mt-0.5 text-[12px] text-[#596070]">{vc.condition}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(vc.code).catch(() => {});
                          notify(`Đã sao chép mã ${vc.code}`, 'info');
                        }}
                        className="inline-flex items-center gap-1 text-[12px] font-extrabold text-[#141722] hover:text-[#2F45C5] cursor-pointer"
                      >
                        <span>{vc.code}</span>
                        <Copy className="h-3 w-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApplyVoucher(vc.code)}
                        className="rounded-full bg-[#141722] px-3.5 py-1.5 text-[11.5px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
                      >
                        Dùng ngay
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : activeTab === 'addresses' ? (
          <div className="mt-5 space-y-5">
            {!user && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-950 flex items-center justify-between gap-3">
                <span>Đăng nhập thành viên FitClub để lưu và dùng nhanh Sổ địa chỉ nhận hàng 1 chạm.</span>
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalOpen(false);
                    openAuthModal('login');
                  }}
                  className="rounded-full bg-[#141722] px-4 py-1.5 text-[12px] font-bold text-white shrink-0 cursor-pointer"
                >
                  Đăng nhập
                </button>
              </div>
            )}

            {/* Existing Saved Addresses */}
            <div className="space-y-2.5">
              {(profile?.savedAddresses || []).map((sa) => (
                <div
                  key={sa.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 ${
                    sa.isDefault ? 'border-2 border-[#141722] bg-[#FAFAFB]' : 'border-[#E5E7EB] bg-white'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-heading text-[14.5px] font-extrabold text-[#141722]">{sa.label}</span>
                      {sa.isDefault && (
                        <span className="rounded-full bg-[#141722] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                          Mặc định
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] font-semibold text-[#141722]">
                      {sa.recipientName} · {sa.phone}
                    </p>
                    <p className="text-[12.5px] text-[#596070]">{sa.fullAddress}</p>
                  </div>

                  {user && (
                    <div className="flex items-center gap-2">
                      {!sa.isDefault && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.setDefaultAddress(sa.id);
                            await refreshAll();
                            notify(`Đã đặt "${sa.label}" làm địa chỉ mặc định.`);
                          }}
                          className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                        >
                          Đặt mặc định
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteSavedAddress(sa.id);
                          await refreshAll();
                          notify('Đã xóa địa chỉ khỏi Sổ địa chỉ.', 'info');
                        }}
                        aria-label={`Xóa địa chỉ ${sa.label}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#8A92A6] hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add New Address Form */}
            {user && <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!user) {
                  setProfileModalOpen(false);
                  openAuthModal('login');
                  return;
                }
                if (!addrWardCode) {
                  notify('Vui lòng chọn phường/xã.', 'warning');
                  return;
                }
                if (addrStreet.trim().length < 3) {
                  notify('Vui lòng nhập số nhà & tên đường.', 'warning');
                  return;
                }
                setAddrSaving(true);
                try {
                  await api.addSavedAddress({
                    label: addrLabel,
                    recipientName: addrRecipient,
                    phone: addrPhone,
                    wardCode: addrWardCode,
                    streetLine: addrStreet,
                    isDefault: false,
                  });
                  setAddrStreet('');
                  await refreshAll();
                  notify(`Đã thêm "${addrLabel}" vào Sổ địa chỉ FitClub!`);
                } catch (err: any) {
                  notify(err.message || 'Không thể lưu địa chỉ.', 'warning');
                } finally {
                  setAddrSaving(false);
                }
              }}
              className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-4 space-y-3"
            >
              <p className="inline-flex items-center gap-1.5 font-heading text-[14.5px] font-bold text-[#141722]">
                <Plus className="h-4 w-4 text-[#2F45C5]" />
                Thêm địa chỉ nhận hàng mới
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Nhãn (VD: Công ty, Nhà ba mẹ)"
                  className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                />
                <input
                  value={addrRecipient}
                  onChange={(e) => setAddrRecipient(e.target.value)}
                  placeholder="Người nhận *"
                  className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                />
                <input
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="Số điện thoại *"
                  className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                />
              </div>

              <AreaFields idPrefix="book" provinceCode={addrProvinceCode} wardCode={addrWardCode}
                onChange={(provinceCode, wardCode) => { setAddrProvinceCode(provinceCode); setAddrWardCode(wardCode); }} />

              <div className="flex flex-wrap gap-2">
                <input
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  placeholder="Số nhà, tên đường / tòa nhà *"
                  className="h-10 flex-1 min-w-[200px] rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={addrSaving}
                  className="btn-primary h-10 px-5 text-[13px] cursor-pointer"
                >
                  {addrSaving ? 'Đang lưu...' : 'Lưu địa chỉ'}
                </button>
              </div>
            </form>}
          </div>
        ) : !user ? (
          <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-6 text-center space-y-3">
            <p className="font-heading text-[16px] font-extrabold text-[#141722]">Bạn chưa có hồ sơ số đo</p>
            <p className="mx-auto max-w-md text-[13px] text-[#596070]">
              Đăng nhập để lưu số đo, tông da và gu mặc của riêng bạn. FitMate dùng chúng để gợi ý size và phối đồ.
            </p>
            <button
              type="button"
              onClick={() => {
                setProfileModalOpen(false);
                openAuthModal('login');
              }}
              className="btn-primary px-6 text-[14px] cursor-pointer"
            >
              Đăng nhập
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[13px] font-semibold text-[#141722]">Tên hiển thị</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3.5 text-[14.5px] text-[#141722] focus:border-[#141722] focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-semibold text-[#141722]">Ngân sách mua sắm mặc định</span>
                  <span className="price-num font-bold text-[#2F45C5]">{formatVnd(defaultBudget)}</span>
                </div>
                <input
                  type="range"
                  min={200000}
                  max={3000000}
                  step={50000}
                  value={defaultBudget}
                  onChange={(e) => setDefaultBudget(Number(e.target.value))}
                  className="fm-range mt-3.5 w-full"
                />
              </div>
            </div>

            {/* Measurements */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-bold text-[#141722]">Số đo cơ thể tư vấn size chuẩn</span>
                <button
                  type="button"
                  onClick={handleDeletePrivacyData}
                  className="flex items-center gap-1 text-[12px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa số đo
                </button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[12px] text-[#596070]">Chiều cao (cm)</label>
                  <input
                    type="number"
                    value={heightCm}
                    placeholder="VD: 165"
                    onChange={(e) => setHeightCm(e.target.value ? Number(e.target.value) : '')}
                    className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[15px] text-[#141722]"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-[#596070]">Cân nặng (kg)</label>
                  <input
                    type="number"
                    value={weightKg}
                    placeholder="VD: 58"
                    onChange={(e) => setWeightKg(e.target.value ? Number(e.target.value) : '')}
                    className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[15px] text-[#141722]"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-[#596070]">Sở thích mặc</label>
                  <select
                    value={fitPreference}
                    onChange={(e) => setFitPreference(e.target.value as any)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[14px] text-[#141722]"
                  >
                    <option value="slim">Ôm gọn</option>
                    <option value="regular">Vừa vặn</option>
                    <option value="relaxed">Rộng thoải mái</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Styles & Occasions */}
            <div>
              <label className="text-[13px] font-semibold text-[#141722]">Phong cách yêu thích</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {STYLES.map((s) => {
                  const on = styles.includes(s.key);
                  return (
                    <button
                      type="button"
                      key={s.key}
                      onClick={() => toggleItem(styles, s.key, setStyles)}
                      className={`min-h-[38px] rounded-xl border px-3.5 text-[13px] font-medium transition cursor-pointer ${
                        on
                          ? 'border-[#141722] bg-[#141722] text-white font-semibold'
                          : 'border-[#E5E7EB] bg-white text-[#596070] hover:border-[#141722]'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[13px] font-semibold text-[#141722]">Dịp mặc thường xuyên</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {OCCASIONS.map((o) => {
                  const on = occasions.includes(o.key);
                  return (
                    <button
                      type="button"
                      key={o.key}
                      onClick={() => toggleItem(occasions, o.key, setOccasions)}
                      className={`min-h-[38px] rounded-xl border px-3.5 text-[13px] font-medium transition cursor-pointer ${
                        on
                          ? 'border-[#141722] bg-[#141722] text-white font-semibold'
                          : 'border-[#E5E7EB] bg-white text-[#596070] hover:border-[#141722]'
                      }`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[13px] font-semibold text-[#141722]">Gam màu ưu tiên</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {COLORS.map((c) => {
                  const on = favoriteColors.includes(c.key);
                  return (
                    <button
                      type="button"
                      key={c.key}
                      onClick={() => toggleItem(favoriteColors, c.key, setFavoriteColors)}
                      className={`flex min-h-[36px] items-center gap-2 rounded-xl border px-3 text-[13px] transition cursor-pointer ${
                        on
                          ? 'border-[#141722] bg-[#F4F5F7] font-bold text-[#141722]'
                          : 'border-[#E5E7EB] bg-white text-[#596070]'
                      }`}
                    >
                      <span className="h-3.5 w-3.5 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 30s Body Type & Skin Tone Quiz */}
            <div className="rounded-2xl border border-[#DCE4FF] bg-[#F7F9FF] p-4 space-y-3.5">
              <div>
                <p className="text-[13.5px] font-bold text-[#141722]">Trắc nghiệm 30s: Dáng người &amp; Tông da</p>
                <p className="text-[11.5px] text-[#596070]">
                  Giúp FITMATE chấm điểm <strong>&ldquo;Hợp dáng XX%&rdquo;</strong> trên từng sản phẩm toàn cửa hàng.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BODY_TYPES.map((bt) => {
                  const active = bodyType === bt.key;
                  return (
                    <button
                      type="button"
                      key={bt.key}
                      onClick={() => setBodyType(bt.key)}
                      className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        active ? 'border-[#2F45C5] bg-white ring-1 ring-[#2F45C5]' : 'border-[#E5E7EB] bg-white/80 hover:border-[#141722]'
                      }`}
                    >
                      <p className="text-[12.5px] font-bold text-[#141722]">{bt.label}</p>
                      <p className="mt-0.5 text-[10.5px] text-[#596070] leading-snug">{bt.hint}</p>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SKIN_TONES.map((st) => {
                  const active = skinTone === st.key;
                  return (
                    <button
                      type="button"
                      key={st.key}
                      onClick={() => setSkinTone(st.key)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                        active ? 'border-[#2F45C5] bg-white ring-1 ring-[#2F45C5]' : 'border-[#E5E7EB] bg-white/80 hover:border-[#141722]'
                      }`}
                    >
                      <span className="h-5 w-5 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: st.hex }} />
                      <span className="text-[12px] font-bold text-[#141722]">{st.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Personal Color */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-[#141722]">Tông màu cá nhân tham khảo</span>
                {selectedSeason && (
                  <button
                    type="button"
                    onClick={() => setSelectedSeason(null)}
                    className="text-[12px] text-[#2F45C5] hover:underline cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                )}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PERSONAL_SEASONS.map((ps) => {
                  const active = selectedSeason === ps.season;
                  return (
                    <button
                      type="button"
                      key={ps.season}
                      onClick={() => setSelectedSeason(ps.season)}
                      className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                        active ? 'border-[#141722] bg-white ring-1 ring-[#141722]' : 'border-[#E5E7EB] bg-white hover:border-[#9CA3AF]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-[#141722]">{ps.label}</span>
                        {active && <Check className="h-4 w-4 text-[#141722]" />}
                      </div>
                      <p className="mt-1 text-[11.5px] text-[#596070]">{ps.desc}</p>
                      <div className="mt-2 flex gap-1.5">
                        {ps.swatches.map((hex) => (
                          <span key={hex} className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#E5E7EB] pt-4">
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="btn-neutral px-5 text-[14px] cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="btn-primary px-6 text-[14px] cursor-pointer"
              >
                {saving ? 'Đang lưu...' : 'Lưu hồ sơ số đo'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
