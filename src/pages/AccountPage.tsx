import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Package,
  BookUser,
  Crown,
  Heart,
  Lock,
  Copy,
  Gift,
  Coins,
  Plus,
  Trash2,
  ArrowRight,
  Share2,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  FileText,
  Bookmark,
  Wand2,
  ShoppingBag,
} from 'lucide-react';
import { api, formatVnd, formatDateVi } from '../lib/api';
import { printFitMateInvoice } from '../lib/invoicePrint';
import { useApp } from '../context/AppContext';
import { ProductCard } from '../components/ProductCard';
import type { SavedOutfit } from '../types';

const REWARD_ITEMS = [
  {
    id: 'rw-30k',
    cost: 100,
    title: 'Voucher giảm thẳng 30.000đ',
    desc: 'Áp dụng cho mọi đơn hàng từ 199.000đ',
    tag: 'PHỔ BIẾN',
  },
  {
    id: 'rw-75k',
    cost: 200,
    title: 'Voucher giảm thẳng 75.000đ',
    desc: 'Áp dụng cho đơn hàng từ 399.000đ',
    tag: 'TIẾT KIỆM',
  },
  {
    id: 'rw-150k',
    cost: 350,
    title: 'Voucher VIP giảm 150.000đ',
    desc: 'Áp dụng cho đơn hàng từ 599.000đ',
    tag: 'ĐẶC QUYỀN',
  },
];

export function AccountPage() {
  const navigate = useNavigate();
  const {
    user,
    profile,
    credits,
    orders,
    products,
    wishlistIds,
    recentlyViewedIds,
    openAuthModal,
    logoutAccount,
    updateProfile,
    setAppliedVoucher,
    addManyToCart,
    loadOutfitIntoFitting,
    refreshAll,
    notify,
  } = useApp();

  const [tab, setTab] = useState<'profile' | 'orders' | 'addresses' | 'fitclub' | 'saved'>('fitclub');
  const [pointsHistory, setPointsHistory] = useState<any[]>([]);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);

  // Profile & Change Password state
  const [displayName, setDisplayName] = useState(user?.name || profile?.name || '');
  const [heightCm, setHeightCm] = useState(profile?.measurements?.heightCm || 172);
  const [weightKg, setWeightKg] = useState(profile?.measurements?.weightKg || 64);
  const [fitPref, setFitPref] = useState<'slim' | 'regular' | 'relaxed'>(
    profile?.measurements?.fitPreference || 'relaxed'
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Address Book state
  const [addrLabel, setAddrLabel] = useState('Nhà riêng');
  const [addrName, setAddrName] = useState(user?.name || '');
  const [addrPhone, setAddrPhone] = useState(user?.phone || '');
  const [addrProvince, setAddrProvince] = useState('TP. Hồ Chí Minh');
  const [addrDistrict, setAddrDistrict] = useState('Quận 1');
  const [addrWard, setAddrWard] = useState('Phường Bến Thành');
  const [addrStreet, setAddrStreet] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  const [redeemingId, setRedeemingId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.name);
      setAddrName(user.name);
      setAddrPhone(user.phone || '');
      api
        .getNotifications()
        .then((res) => setPointsHistory(res.pointsHistory || []))
        .catch(() => {});
      api
        .getSavedOutfits()
        .then((res) => setSavedOutfits(res.outfits || []))
        .catch(() => {});
    }
  }, [user, credits?.loyaltyPoints]);

  useEffect(() => {
    if (profile?.measurements) {
      setHeightCm(profile.measurements.heightCm);
      setWeightKg(profile.measurements.weightKg);
      setFitPref(profile.measurements.fitPreference);
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#141722] text-white">
          <User className="h-7 w-7" />
        </div>
        <h1 className="font-heading text-[26px] font-extrabold text-[#141722]">
          Trung tâm Tài khoản &amp; Hội viên FitClub
        </h1>
        <p className="text-[14.5px] text-[#596070]">
          Đăng nhập để quản lý đơn hàng, sổ địa chỉ, tích điểm FitPoint, giới thiệu bạn bè nhận 50K và đổi quà ưu đãi.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="btn-primary px-6 text-[14px] cursor-pointer"
          >
            Đăng nhập ngay
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="btn-secondary px-6 text-[14px] cursor-pointer"
          >
            Đăng ký FitClub
          </button>
        </div>
      </div>
    );
  }

  const points = credits?.loyaltyPoints ?? 120;
  const referralCode = user.referralCode || 'REF-MINHKHOI';
  const wishlistProducts = wishlistIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const recentProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Account Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl bg-[#141722] p-5 text-white space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[18px] font-extrabold text-[#141722]">
                {user.name.trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-heading text-[16px] font-extrabold truncate">{user.name}</p>
                <p className="text-[12px] font-semibold text-amber-300">{user.tier}</p>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-white/10 px-3.5 py-2 text-[12.5px]">
              <span className="text-white/80">Điểm thưởng</span>
              <strong className="price-num text-amber-300">{points} FitPoint</strong>
            </div>
          </div>

          <nav className="rounded-2xl border border-[#E5E7EB] bg-white p-2 space-y-1">
            {[
              { id: 'fitclub', label: 'FitClub, Giới thiệu & Đổi quà', icon: Crown },
              { id: 'orders', label: `Đơn hàng của tôi (${orders.length})`, icon: Package },
              { id: 'addresses', label: `Sổ địa chỉ (${profile?.savedAddresses?.length || 0})`, icon: BookUser },
              { id: 'profile', label: 'Hồ sơ & Đổi mật khẩu', icon: User },
              { id: 'saved', label: `Yêu thích & Vừa xem (${wishlistProducts.length})`, icon: Heart },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as any)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-bold transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#141722] text-white'
                    : 'text-[#596070] hover:bg-[#F4F5F7] hover:text-[#141722]'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            ))}

            {(user.role === 'admin' || user.role === 'staff') && (
              <Link
                to="/admin"
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13.5px] font-bold text-[#2F45C5] hover:bg-[#EEF3FF]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>{user.role === 'admin' ? 'Seller Center (Admin)' : 'Khu vực Nhân viên Q.1'}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                logoutAccount();
                navigate('/');
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Đăng xuất</span>
            </button>
          </nav>
        </aside>

        {/* Right Content Area */}
        <div className="lg:col-span-9 space-y-6">
          {/* TAB 1: FITCLUB + REFERRAL + REWARDS STORE + POINTS HISTORY */}
          {tab === 'fitclub' && (
            <div className="space-y-6">
              {/* Referral Program Banner ("Mời bạn nhận 50K") */}
              <div className="rounded-3xl border border-[#DCE5FF] bg-gradient-to-br from-[#F6F9FF] via-white to-[#EEF3FF] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2F45C5] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                      <Share2 className="h-3.5 w-3.5" />
                      CHƯƠNG TRÌNH GIỚI THIỆU BẠN BÈ
                    </span>
                    <h2 className="font-heading text-[22px] font-extrabold text-[#141722]">
                      Mời bạn cùng mặc đẹp — Nhận ngay 50.000đ &amp; 500 FitPoint
                    </h2>
                    <p className="text-[13.5px] text-[#596070]">
                      Chia sẻ mã riêng của bạn bên dưới: bạn bè nhập mã khi thanh toán được <strong>giảm thẳng 50.000đ</strong>, tài khoản bạn tự động cộng <strong>+500 FitPoint</strong>!
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-2xl border-2 border-dashed border-[#2F45C5] bg-white px-4 py-3">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase text-[#596070]">Mã giới thiệu của bạn</p>
                      <p className="font-heading text-[19px] font-extrabold tracking-wider text-[#2F45C5]">
                        {referralCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(referralCode).catch(() => {});
                        notify(`Đã sao chép mã giới thiệu ${referralCode}! Gửi ngay cho bạn bè nhé.`);
                      }}
                      className="btn-primary inline-flex items-center gap-1.5 px-4 text-[12.5px] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Sao chép</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* FitPoint Rewards Store */}
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-heading text-[20px] font-extrabold text-[#141722]">
                      <Gift className="h-5 w-5 text-[#2F45C5]" />
                      Cửa hàng Đổi điểm FitPoint (Rewards Store)
                    </h3>
                    <p className="text-[13px] text-[#596070]">
                      Dùng điểm tích lũy đổi lấy mã giảm giá mệnh giá cao, áp dụng ngay lập tức tại trang Thanh toán.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3.5 py-1.5 text-[13px] font-extrabold text-amber-900">
                    <Coins className="h-4 w-4 text-amber-600" />
                    Khả dụng: {points} FitPoint
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {REWARD_ITEMS.map((rw) => {
                    const canAfford = points >= rw.cost;
                    return (
                      <div
                        key={rw.id}
                        className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-4 space-y-4"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="rounded-md bg-[#141722] px-2 py-0.5 text-[10px] font-extrabold text-white">
                              {rw.tag}
                            </span>
                            <span className="price-num font-heading text-[14px] font-extrabold text-amber-700">
                              {rw.cost} điểm
                            </span>
                          </div>
                          <p className="mt-2.5 font-heading text-[16px] font-extrabold text-[#141722]">{rw.title}</p>
                          <p className="mt-1 text-[12.5px] text-[#596070]">{rw.desc}</p>
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford || redeemingId === rw.id}
                          onClick={async () => {
                            setRedeemingId(rw.id);
                            try {
                              const res = await api.redeemReward(rw.id);
                              setAppliedVoucher(res.voucher.code);
                              await refreshAll();
                              notify(res.message);
                            } catch (err: any) {
                              notify(err.message || 'Không thể đổi thưởng.', 'warning');
                            } finally {
                              setRedeemingId(null);
                            }
                          }}
                          className={`h-10 w-full rounded-xl text-[13px] font-bold transition ${
                            canAfford
                              ? 'bg-[#141722] text-white hover:bg-[#2F45C5] cursor-pointer'
                              : 'bg-[#E5E7EB] text-[#8A92A6] cursor-not-allowed'
                          }`}
                        >
                          {redeemingId === rw.id
                            ? 'Đang đổi...'
                            : canAfford
                            ? `Đổi ngay (${rw.cost} điểm)`
                            : `Thiếu ${rw.cost - points} điểm`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Points Ledger History */}
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4">
                <h3 className="font-heading text-[18px] font-extrabold text-[#141722]">Lịch sử tích &amp; tiêu FitPoint</h3>
                <div className="divide-y divide-[#EAECF0]">
                  {pointsHistory.length === 0 ? (
                    <p className="py-4 text-[13.5px] text-[#596070]">Chưa có giao dịch điểm thưởng nào.</p>
                  ) : (
                    pointsHistory.map((ph) => (
                      <div key={ph.id} className="flex items-center justify-between gap-3 py-3 text-[13.5px]">
                        <div>
                          <p className="font-semibold text-[#141722]">{ph.reason}</p>
                          <p className="text-[11.5px] text-[#8A92A6]">{formatDateVi(ph.createdAt)}</p>
                        </div>
                        <span
                          className={`price-num font-heading text-[15px] font-extrabold ${
                            ph.delta >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {ph.delta >= 0 ? `+${ph.delta}` : ph.delta} điểm
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MY ORDERS */}
          {tab === 'orders' && (
            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-[20px] font-extrabold text-[#141722]">
                  Đơn hàng của tôi ({orders.length})
                </h2>
                <Link to="/checkout" className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2F45C5] hover:underline">
                  <span>Xem timeline &amp; In hóa đơn</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="space-y-3">
                {orders.length === 0 ? (
                  <p className="py-6 text-center text-[14px] text-[#596070]">Bạn chưa có đơn hàng nào.</p>
                ) : (
                  orders.map((ord) => (
                    <div key={ord.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-4">
                      <div>
                        <p className="font-heading text-[15px] font-extrabold text-[#141722]">
                          {ord.id} · <span className="text-[#2F45C5]">{ord.status}</span>
                        </p>
                        <p className="text-[12.5px] text-[#596070]">
                          {formatDateVi(ord.createdAt)} · {ord.items.length} dòng sản phẩm
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="price-num font-heading text-[16px] font-extrabold text-[#141722]">
                          {formatVnd(ord.total)}
                        </span>
                        <button
                          type="button"
                          onClick={() => printFitMateInvoice(ord)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#D1D5DB] bg-white px-3 py-1.5 text-[12px] font-bold text-[#141722] hover:border-[#2F45C5] hover:text-[#2F45C5] cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>In PDF</span>
                        </button>
                        <Link
                          to="/checkout"
                          className="rounded-xl border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-[#141722] hover:border-[#141722]"
                        >
                          Chi tiết →
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ADDRESS BOOK */}
          {tab === 'addresses' && (
            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-5">
              <h2 className="font-heading text-[20px] font-extrabold text-[#141722]">Sổ địa chỉ nhận hàng</h2>

              <div className="space-y-3">
                {(profile?.savedAddresses || []).map((sa) => (
                  <div
                    key={sa.id}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 ${
                      sa.isDefault ? 'border-2 border-[#141722] bg-[#FAFAFB]' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-heading text-[15px] font-extrabold text-[#141722]">{sa.label}</span>
                        {sa.isDefault && (
                          <span className="rounded-full bg-[#141722] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                            Mặc định
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[13.5px] font-semibold text-[#141722]">
                        {sa.recipientName} · {sa.phone}
                      </p>
                      <p className="text-[13px] text-[#596070]">{sa.fullAddress}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!sa.isDefault && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.setDefaultAddress(sa.id);
                            await refreshAll();
                            notify(`Đã đặt "${sa.label}" làm mặc định.`);
                          }}
                          className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-[12px] font-bold text-[#141722] cursor-pointer"
                        >
                          Đặt mặc định
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteSavedAddress(sa.id);
                          await refreshAll();
                          notify('Đã xóa địa chỉ.', 'info');
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#8A92A6] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (addrStreet.trim().length < 3) {
                    notify('Vui lòng nhập số nhà & tên đường.', 'warning');
                    return;
                  }
                  setSavingAddr(true);
                  try {
                    await api.addSavedAddress({
                      label: addrLabel,
                      recipientName: addrName,
                      phone: addrPhone,
                      province: addrProvince,
                      district: addrDistrict,
                      ward: addrWard,
                      streetLine: addrStreet,
                      isDefault: false,
                    });
                    setAddrStreet('');
                    await refreshAll();
                    notify(`Đã lưu "${addrLabel}" vào Sổ địa chỉ!`);
                  } finally {
                    setSavingAddr(false);
                  }
                }}
                className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-4 space-y-3"
              >
                <p className="inline-flex items-center gap-1.5 font-heading text-[15px] font-bold text-[#141722]">
                  <Plus className="h-4 w-4 text-[#2F45C5]" />
                  Thêm địa chỉ mới
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Nhãn (Nhà riêng / Công ty)" className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]" />
                  <input value={addrName} onChange={(e) => setAddrName(e.target.value)} placeholder="Họ tên người nhận" className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]" />
                  <input value={addrPhone} onChange={(e) => setAddrPhone(e.target.value)} placeholder="Số điện thoại" className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]" />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select value={addrProvince} onChange={(e) => setAddrProvince(e.target.value)} className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]">
                    <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                    <option value="Hà Nội">Hà Nội</option>
                    <option value="Đà Nẵng">Đà Nẵng</option>
                    <option value="Bình Dương">Bình Dương</option>
                    <option value="Cần Thơ">Cần Thơ</option>
                  </select>
                  <input value={addrDistrict} onChange={(e) => setAddrDistrict(e.target.value)} placeholder="Quận / Huyện" className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]" />
                  <input value={addrWard} onChange={(e) => setAddrWard(e.target.value)} placeholder="Phường / Xã" className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]" />
                </div>
                <div className="flex gap-2">
                  <input value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} placeholder="Số nhà, tên đường / tòa nhà *" className="h-10 flex-1 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13.5px]" />
                  <button type="submit" disabled={savingAddr} className="btn-primary h-10 px-5 text-[13.5px] cursor-pointer">
                    {savingAddr ? 'Đang lưu...' : 'Lưu địa chỉ'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 4: PROFILE & CHANGE PASSWORD */}
          {tab === 'profile' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingProfile(true);
                  try {
                    await updateProfile({
                      name: displayName,
                      measurements: { heightCm, weightKg, fitPreference: fitPref },
                    });
                    notify('Đã cập nhật hồ sơ & số đo cơ thể!');
                  } finally {
                    setSavingProfile(false);
                  }
                }}
                className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4"
              >
                <h2 className="font-heading text-[18px] font-extrabold text-[#141722]">Thông tin &amp; Số đo cá nhân</h2>
                <div>
                  <label className="text-[12.5px] font-bold text-[#596070]">Họ và tên</label>
                  <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] px-3.5 text-[14px]" />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[12px] font-bold text-[#596070]">Cao (cm)</label>
                    <input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] px-3 text-[14px]" />
                  </div>
                  <div>
                    <label className="text-[12px] font-bold text-[#596070]">Nặng (kg)</label>
                    <input type="number" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] px-3 text-[14px]" />
                  </div>
                  <div>
                    <label className="text-[12px] font-bold text-[#596070]">Phom thích</label>
                    <select value={fitPref} onChange={(e) => setFitPref(e.target.value as any)} className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-2 text-[13px]">
                      <option value="slim">Ôm gọn</option>
                      <option value="regular">Vừa vặn</option>
                      <option value="relaxed">Rộng</option>
                    </select>
                  </div>
                </div>
                <button type="submit" disabled={savingProfile} className="btn-primary w-full h-11 text-[14px] cursor-pointer">
                  {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setChangingPass(true);
                  try {
                    const res = await api.changePassword({ currentPassword: curPass, newPassword: newPass });
                    setCurPass('');
                    setNewPass('');
                    notify(res.message);
                  } catch (err: any) {
                    notify(err.message || 'Không thể đổi mật khẩu.', 'warning');
                  } finally {
                    setChangingPass(false);
                  }
                }}
                className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4"
              >
                <h2 className="flex items-center gap-2 font-heading text-[18px] font-extrabold text-[#141722]">
                  <Lock className="h-4.5 w-4.5 text-[#2F45C5]" />
                  Đổi mật khẩu đăng nhập
                </h2>
                <div>
                  <label className="text-[12.5px] font-bold text-[#596070]">Mật khẩu hiện tại</label>
                  <input type="password" required value={curPass} onChange={(e) => setCurPass(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] px-3.5 text-[14px]" />
                </div>
                <div>
                  <label className="text-[12.5px] font-bold text-[#596070]">Mật khẩu mới (tối thiểu 6 ký tự)</label>
                  <input type="password" required minLength={6} value={newPass} onChange={(e) => setNewPass(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#D1D5DB] px-3.5 text-[14px]" />
                </div>
                <button type="submit" disabled={changingPass} className="btn-secondary w-full h-11 text-[14px] cursor-pointer">
                  {changingPass ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                </button>
                <p className="inline-flex items-center gap-1.5 text-[12px] text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mật khẩu được mã hóa an toàn bằng chuẩn Scrypt.
                </p>
              </form>
            </div>
          )}

          {/* TAB 5: SAVED OUTFITS (SỔ TAY PHỐI ĐỒ) + WISHLIST & RECENTLY VIEWED */}
          {tab === 'saved' && (
            <div className="space-y-6">
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="inline-flex items-center gap-2 font-heading text-[20px] font-extrabold text-[#141722]">
                      <Bookmark className="h-5 w-5 text-[#2F45C5]" />
                      Sổ Tay Phối Đồ ({savedOutfits.length})
                    </h2>
                    <p className="text-[13px] text-[#596070]">
                      Các bộ đồ FITMATE bạn đã lưu từ Phối đồ &amp; Phòng Thử Đồ — mở lại mặc thử hoặc chia sẻ link trong 1 chạm.
                    </p>
                  </div>
                  <Link
                    to="/stylist"
                    className="rounded-full bg-[#141722] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#2F45C5] transition"
                  >
                    + Phối thêm bộ mới
                  </Link>
                </div>

                {savedOutfits.length === 0 ? (
                  <p className="rounded-2xl bg-[#F8F9FB] p-6 text-center text-[13.5px] text-[#596070]">
                    Chưa có bộ phối nào được lưu. Hãy ghé trang Phối đồ hoặc Phòng Thử Đồ và bấm &ldquo;Lưu Sổ Tay&rdquo; nhé!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {savedOutfits.map((outfit) => {
                      const hydratedProds = (outfit.itemIds || [])
                        .map((id) => products.find((p) => p.id === id))
                        .filter((p): p is NonNullable<typeof p> => Boolean(p));
                      return (
                        <div key={outfit.id} className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="rounded-full bg-[#EEF3FF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#2F45C5]">
                                {outfit.occasion}
                              </span>
                              <h3 className="mt-1 font-heading text-[15.5px] font-extrabold text-[#141722]">
                                {outfit.title}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.deleteSavedOutfit(outfit.id);
                                setSavedOutfits((prev) => prev.filter((x) => x.id !== outfit.id));
                                notify('Đã xóa bộ phối khỏi Sổ Tay.', 'info');
                              }}
                              className="p-1.5 text-[#8A92A6] hover:text-red-600 cursor-pointer"
                              aria-label="Xóa bộ phối"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2 overflow-x-auto pb-1">
                            {(outfit.items || []).map((it) => (
                              <Link
                                key={it.id}
                                to={`/product/${it.id}`}
                                className="flex w-24 shrink-0 flex-col rounded-xl border border-[#E5E7EB] bg-white p-1.5 hover:border-[#141722]"
                              >
                                <img src={it.image} alt={it.name} className="h-24 w-full rounded-lg object-cover bg-[#F4F5F7]" />
                                <p className="mt-1 truncate text-[11px] font-bold text-[#141722]">{it.name}</p>
                                <p className="price-num text-[11px] font-extrabold text-[#2F45C5]">{formatVnd(it.price)}</p>
                              </Link>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#EAECF0]">
                            <button
                              type="button"
                              onClick={() => {
                                if (hydratedProds.length) loadOutfitIntoFitting(hydratedProds);
                                navigate(`/fitting-room?mode=ai-photo&items=${encodeURIComponent(outfit.itemIds.join(','))}`);
                              }}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#2F45C5] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#2336A3] cursor-pointer"
                            >
                              <Wand2 className="h-3.5 w-3.5" />
                              <span>Mặc thử lại</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (hydratedProds.length) addManyToCart(hydratedProds, 'saved-outfit');
                              }}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#141722] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#2B3144] cursor-pointer"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>Mua ({formatVnd(outfit.totalPrice || 0)})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const url = `${window.location.origin}/fitting-room?mode=ai-photo&items=${encodeURIComponent(
                                  outfit.itemIds.join(',')
                                )}`;
                                navigator.clipboard?.writeText(url).catch(() => {});
                                notify('Đã sao chép link chia sẻ bộ phối!');
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D1D5DB] bg-white text-[#141722] hover:border-[#141722] cursor-pointer"
                              title="Sao chép link chia sẻ"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4">
                <h2 className="font-heading text-[20px] font-extrabold text-[#141722]">
                  Sản phẩm đã yêu thích ({wishlistProducts.length})
                </h2>
                {wishlistProducts.length === 0 ? (
                  <p className="text-[14px] text-[#596070]">Bạn chưa lưu sản phẩm yêu thích nào.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {wishlistProducts.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                )}
              </div>

              {recentProducts.length > 0 && (
                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-4">
                  <h2 className="font-heading text-[18px] font-extrabold text-[#141722]">Sản phẩm vừa xem gần đây</h2>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {recentProducts.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
