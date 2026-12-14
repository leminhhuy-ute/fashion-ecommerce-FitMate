import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Truck,
  CreditCard,
  QrCode,
  Shirt,
  Star,
  ArrowRight,
  AlertCircle,
  Store,
  Ticket,
  X,
  ShoppingBag,
  MapPin,
  Check,
  Zap,
  Gift,
  FileText,
  Coins,
  BookUser,
  Mail,
} from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';
import { SandboxPaymentGatewayModal } from '../components/checkout/SandboxPaymentGatewayModal';
import { OrderTrackingSection } from '../components/checkout/OrderTrackingSection';
import type { Order, Voucher, SavedAddress } from '../types';

const VN_LOCATIONS: Record<string, Record<string, string[]>> = {
  'TP. Hồ Chí Minh': {
    'Quận 1': ['Phường Bến Thành', 'Phường Bến Nghé', 'Phường Nguyễn Thái Bình', 'Phường Đa Kao'],
    'Quận 3': ['Phường Võ Thị Sáu', 'Phường 9', 'Phường 11', 'Phường 14'],
    'Quận 7': ['Phường Tân Phong', 'Phường Tân Phú', 'Phường Phú Mỹ', 'Phường Tân Hưng'],
    'Quận 10': ['Phường 14', 'Phường 12', 'Phường 15', 'Phường 10'],
    'Quận Bình Thạnh': ['Phường 25', 'Phường 22', 'Phường 19', 'Phường 14'],
    'TP. Thủ Đức': ['Phường Thảo Điền', 'Phường An Phú', 'Phường Linh Trung', 'Phường Hiệp Bình Chánh'],
  },
  'Hà Nội': {
    'Quận Cầu Giấy': ['Phường Dịch Vọng Hậu', 'Phường Dịch Vọng', 'Phường Trung Hòa', 'Phường Mai Dịch'],
    'Quận Đống Đa': ['Phường Láng Hạ', 'Phường Trung Liệt', 'Phường Ô Chợ Dừa', 'Phường Quang Trung'],
    'Quận Hoàn Kiếm': ['Phường Hàng Bạc', 'Phường Tràng Tiền', 'Phường Hàng Bài', 'Phường Cửa Đông'],
    'Quận Ba Đình': ['Phường Kim Mã', 'Phường Liễu Giai', 'Phường Ngọc Khánh', 'Phường Điện Biên'],
    'Quận Hai Bà Trưng': ['Phường Bùi Thị Xuân', 'Phường Lê Đại Hành', 'Phường Bách Khoa', 'Phường Minh Khai'],
  },
  'Đà Nẵng': {
    'Quận Hải Châu': ['Phường Hải Châu 1', 'Phường Thạch Thang', 'Phường Hòa Thuận Đông', 'Phường Bình Hiên'],
    'Quận Sơn Trà': ['Phường An Hải Bắc', 'Phường Phước Mỹ', 'Phường Mân Thái'],
    'Quận Ngũ Hành Sơn': ['Phường Mỹ An', 'Phường Khuê Mỹ', 'Phường Hòa Hải'],
  },
  'Cần Thơ': {
    'Quận Ninh Kiều': ['Phường Xuân Khánh', 'Phường An Khánh', 'Phường Tân An', 'Phường Cái Khế'],
    'Quận Cái Răng': ['Phường Hưng Phú', 'Phường Lê Bình', 'Phường Thường Thạnh'],
  },
  'Hải Phòng': {
    'Quận Ngô Quyền': ['Phường Cầu Đất', 'Phường Lạch Tray', 'Phường Đằng Giang'],
    'Quận Lê Chân': ['Phường Kênh Dương', 'Phường Hồ Nam', 'Phường An Biên'],
  },
  'Bình Dương': {
    'TP. Thủ Dầu Một': ['Phường Phú Cường', 'Phường Hiệp Thành', 'Phường Chánh Nghĩa'],
    'TP. Dĩ An': ['Phường Đông Hòa', 'Phường Dĩ An', 'Phường An Bình'],
  },
  'Đồng Nai': {
    'TP. Biên Hòa': ['Phường Trung Dũng', 'Phường Thống Nhất', 'Phường Tân Tiến'],
  },
  'Khánh Hòa': {
    'TP. Nha Trang': ['Phường Lộc Thọ', 'Phường Tân Lập', 'Phường Phước Tiến'],
  },
};

const SAIGON_PICKUP_STORE = {
  id: 'hcm-q1',
  name: 'FitMate Store Sài Gòn — 124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP.HCM',
  eta: 'Nhận đồ miễn phí sau 2 giờ · Mở cửa 09:00 – 22:00 · Có 4 phòng thử đồ & giữ đơn 48h',
};

const VOUCHER_CARDS = [
  {
    code: 'FITCLUB50K',
    title: 'Giảm 50.000đ',
    desc: 'Đơn từ 399K (FitClub)',
  },
  {
    code: 'OUTFITCOMBO',
    title: 'Giảm 12%',
    desc: 'Khi mua từ 2 món trở lên',
  },
  {
    code: 'FITMATE10',
    title: 'Giảm 10%',
    desc: 'Áp dụng mọi giá trị đơn',
  },
  {
    code: 'FREESHIP',
    title: 'Freeship 0đ',
    desc: 'Miễn phí giao hàng toàn quốc',
  },
];

/**
 * FitMate Checkout & Order Tracking Page
 * - Delivery toggle: Doorstep Shipping vs Click & Collect at Flagship Q.1 (0đ shipping)
 * - 1-Click Interactive FitClub Voucher Selector
 * - Interactive VNPay / MoMo Sandbox Payment Gateway (OTP + Test Card) & Confirmation Email Viewer
 */
export function CheckoutPage() {
  const {
    cart,
    setCartOpen,
    profile,
    credits,
    user,
    openAuthModal,
    setProfileModalOpen,
    orders,
    clearCart,
    refreshAll,
    refreshProductsAndCloset,
    pickupIntent,
    setPickupIntent,
    appliedVoucher,
    setAppliedVoucher,
    notify,
  } = useApp();

  const [customerName, setCustomerName] = useState(user?.name || profile?.name || 'Minh Khôi');
  const [phone, setPhone] = useState(user?.phone || '0908662418');
  const [email, setEmail] = useState(user?.email || 'minhkhoi@fitmate.vn');
  const [province, setProvince] = useState<string>('TP. Hồ Chí Minh');
  const [district, setDistrict] = useState<string>('Quận 1');
  const [ward, setWard] = useState<string>('Phường Bến Thành');
  const [streetLine, setStreetLine] = useState<string>('124 Nguyễn Trãi');
  const [deliveryNote, setDeliveryNote] = useState<string>('');
  const [address, setAddress] = useState(user?.address || '124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh');
  const [deliveryMethod, setDeliveryMethod] = useState<'shipping' | 'pickup'>(pickupIntent ? 'pickup' : 'shipping');
  const [shippingSpeed, setShippingSpeed] = useState<'standard' | 'express_2h'>('standard');
  const [pickupStore] = useState<string>(SAIGON_PICKUP_STORE.name);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'SANDBOX_VNPAY' | 'SANDBOX_MOMO'>('COD');
  const [promoCode, setPromoCode] = useState(appliedVoucher || '');
  const [liveVouchers, setLiveVouchers] = useState<Voucher[]>([]);
  const [redeemPoints, setRedeemPoints] = useState<boolean>(false);
  const [giftWrap, setGiftWrap] = useState<boolean>(false);
  const [giftMessage, setGiftMessage] = useState<string>('');
  const [wantVat, setWantVat] = useState<boolean>(false);
  const [vatCompany, setVatCompany] = useState<string>('');
  const [vatTaxId, setVatTaxId] = useState<string>('');
  const [vatEmail, setVatEmail] = useState<string>(user?.email || 'minhkhoi@fitmate.vn');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [bannerEmailPreview, setBannerEmailPreview] = useState<{
    id: string;
    orderId: string;
    recipientEmail: string;
    subject: string;
    htmlBody: string;
    transport: string;
    status: string;
    createdAt: string;
  } | null>(null);
  const [bannerEmailLoading, setBannerEmailLoading] = useState(false);

  useEffect(() => {
    if (pickupIntent) {
      setDeliveryMethod('pickup');
      setPickupIntent(false);
    }
  }, [pickupIntent]);

  useEffect(() => {
    if (appliedVoucher) {
      setPromoCode(appliedVoucher);
      setAppliedVoucher('');
    }
  }, [appliedVoucher]);

  // Sandbox Payment Gateway Modal state for VNPay / MoMo Sandbox
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const syncFullAddress = (
    nextStreet: string,
    nextWard: string,
    nextDistrict: string,
    nextProvince: string,
    nextNote: string
  ) => {
    const core = [nextStreet.trim(), nextWard, nextDistrict, nextProvince].filter(Boolean).join(', ');
    const composed = nextNote.trim() ? `${core} (${nextNote.trim()})` : core;
    setAddress(composed);
  };

  useEffect(() => {
    if (user) {
      setCustomerName(user.name);
      if (user.phone) setPhone(user.phone);
      if (user.email) setEmail(user.email);
      if (user.address) {
        const raw = user.address;
        const matchedProv =
          Object.keys(VN_LOCATIONS).find((p) => raw.includes(p)) ||
          (raw.toUpperCase().includes('HCM') ? 'TP. Hồ Chí Minh' : null);
        if (matchedProv) {
          const distMap = VN_LOCATIONS[matchedProv];
          const matchedDist = Object.keys(distMap).find((d) => raw.includes(d)) || Object.keys(distMap)[0];
          const matchedWard = (distMap[matchedDist] || []).find((w) => raw.includes(w)) || (distMap[matchedDist] || [])[0];
          const firstPart = raw.split(',')[0]?.trim() || '268 Lý Thường Kiệt';
          setProvince(matchedProv);
          setDistrict(matchedDist);
          setWard(matchedWard);
          setStreetLine(firstPart);
          syncFullAddress(firstPart, matchedWard, matchedDist, matchedProv, '');
        } else {
          setAddress(raw);
          const firstPart = raw.split(',')[0]?.trim();
          if (firstPart) setStreetLine(firstPart);
        }
      }
    }
  }, [user]);

  useEffect(() => {
    api
      .getVouchers()
      .then((res) => setLiveVouchers(res.vouchers || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (province !== 'TP. Hồ Chí Minh' && shippingSpeed === 'express_2h') {
      setShippingSpeed('standard');
    }
  }, [province, shippingSpeed]);

  const applySavedAddress = (saved: SavedAddress) => {
    setCustomerName(saved.recipientName || customerName);
    setPhone(saved.phone || phone);
    const nextProv = VN_LOCATIONS[saved.province] ? saved.province : 'TP. Hồ Chí Minh';
    const nextDist = VN_LOCATIONS[nextProv]?.[saved.district]
      ? saved.district
      : Object.keys(VN_LOCATIONS[nextProv])[0];
    const nextWard = (VN_LOCATIONS[nextProv]?.[nextDist] || []).includes(saved.ward)
      ? saved.ward
      : (VN_LOCATIONS[nextProv]?.[nextDist] || [])[0];
    setProvince(nextProv);
    setDistrict(nextDist);
    setWard(nextWard);
    setStreetLine(saved.streetLine);
    syncFullAddress(saved.streetLine, nextWard, nextDist, nextProv, deliveryNote);
    notify(`Đã chọn địa chỉ "${saved.label}"`, 'info');
  };

  const voucherPool: Voucher[] =
    liveVouchers.length > 0
      ? liveVouchers
      : VOUCHER_CARDS.map((v) => ({
          id: v.code,
          code: v.code,
          title: v.title,
          description: v.desc,
          type: v.code === 'FREESHIP' ? 'freeship' : v.code === 'FITCLUB50K' ? 'fixed' : 'percent',
          value: v.code === 'FITCLUB50K' ? 50000 : v.code === 'OUTFITCOMBO' ? 12 : v.code === 'FITMATE10' ? 10 : 0,
          minSubtotal: v.code === 'FITCLUB50K' ? 399000 : 0,
          minItems: v.code === 'OUTFITCOMBO' ? 2 : 1,
          memberOnly: v.code === 'FITCLUB50K',
          active: true,
        }));

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const code = promoCode.trim().toUpperCase();
  const matchedVoucher = code ? voucherPool.find((v) => v.code === code) : null;
  const isReferralCode = Boolean(code && !matchedVoucher && code.startsWith('REF-') && code.length >= 6);
  const promoInvalid = Boolean(code && !matchedVoucher && !isReferralCode);
  const promoConditionHint =
    matchedVoucher && matchedVoucher.minSubtotal > 0 && subtotal < matchedVoucher.minSubtotal
      ? `Mã ${matchedVoucher.code} áp dụng cho đơn từ ${formatVnd(matchedVoucher.minSubtotal)} (cần thêm ${formatVnd(matchedVoucher.minSubtotal - subtotal)}).`
      : matchedVoucher && matchedVoucher.minItems > 1 && cart.length < matchedVoucher.minItems
      ? `Mã ${matchedVoucher.code} áp dụng khi mua từ ${matchedVoucher.minItems} dòng sản phẩm trở lên.`
      : null;

  let discount = 0;
  if (matchedVoucher) {
    if (subtotal >= (matchedVoucher.minSubtotal || 0) && cart.length >= (matchedVoucher.minItems || 1)) {
      if (matchedVoucher.type === 'fixed') discount = matchedVoucher.value;
      else if (matchedVoucher.type === 'percent') discount = Math.round((subtotal * matchedVoucher.value) / 100);
    }
  } else if (isReferralCode) {
    discount = 50000;
  } else if (cart.length >= 2) {
    discount = Math.round(subtotal * 0.05);
  }

  const availFitPoints = user ? Math.max(0, Number(credits?.loyaltyPoints) || 0) : 0;
  const maxRedeemablePoints = Math.min(availFitPoints, Math.floor((subtotal * 0.2) / 100));
  const pointsUsed = redeemPoints && maxRedeemablePoints > 0 ? maxRedeemablePoints : 0;
  const pointsDiscount = pointsUsed * 100;

  const isExpress2h = deliveryMethod === 'shipping' && province === 'TP. Hồ Chí Minh' && shippingSpeed === 'express_2h';
  const shippingFee =
    cart.length === 0 || deliveryMethod === 'pickup'
      ? 0
      : isExpress2h
      ? 35000
      : matchedVoucher?.type === 'freeship' || subtotal >= 399000
      ? 0
      : 25000;
  const giftFee = giftWrap ? (availFitPoints >= 250 ? 0 : 25000) : 0;
  const total = Math.max(0, subtotal - discount - pointsDiscount + shippingFee + giftFee);

  const validateFields = () => {
    const errs: Record<string, string> = {};
    if (customerName.trim().length < 2) errs.name = 'Vui lòng nhập họ và tên người nhận (tối thiểu 2 ký tự).';
    if (!/^[0-9\s+]{9,13}$/.test(phone.trim())) errs.phone = 'Số điện thoại cần gồm 9–11 chữ số hợp lệ.';
    if (deliveryMethod === 'shipping' && (streetLine.trim().length < 3 || address.trim().length < 8)) {
      errs.address = 'Vui lòng nhập số nhà, tên đường và chọn đầy đủ Tỉnh/Thành, Quận/Huyện, Phường/Xã.';
    }
    if (promoInvalid) errs.promo = `Mã "${promoCode}" không hợp lệ. Hãy chọn nhanh mã bên trên hoặc xóa trống.`;
    if (wantVat && (vatCompany.trim().length < 3 || vatTaxId.trim().length < 8)) {
      errs.vat = 'Vui lòng nhập đầy đủ Tên công ty và Mã số thuế (tối thiểu 8 ký tự) để xuất hóa đơn VAT.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const executeOrderCreation = async (transactionRef?: string) => {
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await api.createOrder({
        customer: { name: customerName, phone, email, address },
        items: cart,
        paymentMethod,
        ...(transactionRef ? { transactionRef } : {}),
        promoCode,
        deliveryMethod,
        shippingSpeed: isExpress2h ? 'express_2h' : 'standard',
        pickupStore: deliveryMethod === 'pickup' ? pickupStore : null,
        usePoints: pointsUsed,
        giftWrap,
        giftMessage: giftWrap ? giftMessage : '',
        vatInvoice: wantVat ? { companyName: vatCompany, taxId: vatTaxId, email: vatEmail || email } : null,
        source: cart[0]?.source || 'storefront',
      });
      setQrModalOpen(false);
      setPlacedOrder(res.order);
      clearCart();
      setRedeemPoints(false);
      await refreshAll();
      notify(`Đặt đơn thành công! Mã đơn ${res.order.id}`);
    } catch (err: any) {
      setQrModalOpen(false);
      setServerError(err.message || 'Không thể tạo đơn hàng, dữ liệu bạn nhập vẫn được giữ nguyên.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    setServerError(null);
    if (!validateFields()) return;

    // For VNPay / MoMo Sandbox, open realistic interactive QR Payment Modal first!
    if (paymentMethod === 'SANDBOX_VNPAY' || paymentMethod === 'SANDBOX_MOMO') {
      setQrModalOpen(true);
      return;
    }

    await executeOrderCreation();
  };

  const handleAddOrderToCloset = async (orderId: string) => {
    if (!user) {
      openAuthModal('login');
      notify('Vui lòng đăng nhập FitClub để đồng bộ đơn đã mua vào Tủ đồ cá nhân.', 'info');
      return;
    }
    await api.addOrderToCloset(orderId);
    await refreshProductsAndCloset();
    if (placedOrder?.id === orderId) {
      setPlacedOrder((prev) => (prev ? { ...prev, addedToCloset: true } : prev));
    }
    notify('Đã lưu các món đã mua vào Tủ đồ của bạn!');
  };

  const handleFitFeedback = async (orderId: string, fit: 'tight' | 'perfect' | 'loose') => {
    if (!user) {
      openAuthModal('login');
      notify('Vui lòng đăng nhập tài khoản để lưu phản hồi độ vừa vặn.', 'info');
      return;
    }
    await api.updateOrder(orderId, {
      fitFeedback: {
        rating: 5,
        fit,
        comment: fit === 'perfect' ? 'Vừa chuẩn theo bảng size.' : fit === 'tight' ? 'Hơi ôm.' : 'Rộng thoải mái.',
      },
    });
    await refreshProductsAndCloset();
    notify('Đã ghi nhận phản hồi kích cỡ!');
  };

  const transferMemo = `FITMATE ${phone.replace(/\s+/g, '').slice(-6)}`;

  const currentStep = placedOrder ? 3 : cart.length > 0 ? 2 : 1;
  const availableDistricts = Object.keys(VN_LOCATIONS[province] || VN_LOCATIONS['TP. Hồ Chí Minh']);
  const availableWards = (VN_LOCATIONS[province]?.[district] || VN_LOCATIONS['TP. Hồ Chí Minh']['Quận 10']);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header + 3-Step Checkout Progress Bar */}
      <div className="border-b border-[#E5E7EB] pb-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-wider text-[#6B7280]">
              <Link to="/" className="hover:text-[#141722]">Trang chủ</Link>
              <span>/</span>
              <span className="text-[#141722]">Thanh toán &amp; Đơn hàng</span>
            </div>
            <h1 className="mt-1 font-heading text-[26px] leading-[34px] font-extrabold text-[#141722] lg:text-[34px] lg:leading-[42px]">
              {placedOrder ? 'Đặt hàng hoàn tất' : cart.length > 0 ? 'Thanh toán đơn hàng' : 'Theo dõi & Lịch sử đơn hàng'}
            </h1>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#FAFAFB] px-3.5 py-1.5 text-[12px] font-semibold text-[#596070]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>Đổi trả miễn phí 15 ngày · Kiểm tra hàng trước khi nhận</span>
          </div>
        </div>

        {/* 3-Step Visual Progress Header */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            {/* Step 1: Giỏ hàng */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12.5px] font-extrabold transition ${
                  currentStep > 1
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#141722] text-white ring-4 ring-[#141722]/10'
                }`}
              >
                {currentStep > 1 ? <Check className="h-4 w-4 stroke-[2.5]" /> : '1'}
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A90A6]">Bước 1</p>
                <p className="font-heading text-[13.5px] sm:text-[14.5px] font-bold text-[#141722] group-hover:underline">
                  Giỏ hàng ({cart.reduce((s, i) => s + i.quantity, 0)})
                </p>
              </div>
            </button>

            <div
              className={`h-[2px] flex-1 max-w-[180px] rounded-full transition-colors ${
                currentStep >= 2 ? 'bg-[#141722]' : 'bg-[#E5E7EB]'
              }`}
            />

            {/* Step 2: Giao hàng & Thanh toán */}
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12.5px] font-extrabold transition ${
                  currentStep > 2
                    ? 'bg-emerald-600 text-white'
                    : currentStep === 2
                    ? 'bg-[#141722] text-white ring-4 ring-[#141722]/10'
                    : 'border border-[#D1D5DB] bg-[#F9FAFB] text-[#9CA3AF]'
                }`}
              >
                {currentStep > 2 ? <Check className="h-4 w-4 stroke-[2.5]" /> : '2'}
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A90A6]">Bước 2</p>
                <p
                  className={`font-heading text-[13.5px] sm:text-[14.5px] font-bold ${
                    currentStep >= 2 ? 'text-[#141722]' : 'text-[#8A90A6]'
                  }`}
                >
                  Giao hàng &amp; Thanh toán
                </p>
              </div>
            </div>

            <div
              className={`h-[2px] flex-1 max-w-[180px] rounded-full transition-colors ${
                currentStep >= 3 ? 'bg-emerald-600' : 'bg-[#E5E7EB]'
              }`}
            />

            {/* Step 3: Hoàn tất đơn */}
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12.5px] font-extrabold transition ${
                  currentStep === 3
                    ? 'bg-emerald-600 text-white ring-4 ring-emerald-600/15'
                    : 'border border-[#D1D5DB] bg-[#F9FAFB] text-[#9CA3AF]'
                }`}
              >
                {currentStep === 3 ? <Check className="h-4 w-4 stroke-[2.5]" /> : '3'}
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A90A6]">Bước 3</p>
                <p
                  className={`font-heading text-[13.5px] sm:text-[14.5px] font-bold ${
                    currentStep === 3 ? 'text-emerald-700' : 'text-[#8A90A6]'
                  }`}
                >
                  Hoàn tất đơn hàng
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Empty Cart Prompt when visiting /checkout directly */}
      {cart.length === 0 && !placedOrder && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] px-6 py-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#141722] text-white">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-[16px] font-bold text-[#141722]">
                Giỏ hàng của bạn hiện chưa có sản phẩm nào
              </p>
              <p className="text-[13.5px] text-[#596070]">
                Chọn sản phẩm yêu thích để thanh toán nhanh hoặc tra cứu hành trình đơn hàng đã đặt ngay bên dưới.
              </p>
            </div>
          </div>
          <Link to="/shop" className="btn-primary inline-flex items-center gap-2 px-5 text-[13.5px]">
            <span>Mua sắm ngay</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Order Success Banner */}
      {placedOrder && (
        <div className="rounded-2xl border-2 border-[#4658CF] bg-[#EEF3FF] p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-7 w-7 shrink-0 text-[#4658CF]" />
              <div>
                <h2 className="font-heading text-[21px] font-extrabold text-[#222637]">
                  Đặt đơn thành công — Mã {placedOrder.id}
                </h2>
                <p className="mt-0.5 text-[14px] text-[#596070]">
                  {placedOrder.deliveryMethod === 'pickup'
                    ? `Đơn hàng giữ tại: ${placedOrder.pickupStore}. Cửa hàng sẽ gửi tin nhắn xác nhận ngay khi chuẩn bị xong (trong 2 giờ).`
                    : 'Cảm ơn bạn đã mua sắm tại FitMate! Đơn hàng đang được đóng gói và bạn có thể theo dõi hành trình giao hàng ngay bên dưới.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bannerEmailLoading}
                onClick={async () => {
                  setBannerEmailLoading(true);
                  try {
                    const res = await api.getOrderConfirmationEmail(placedOrder.id, placedOrder.customer.phone);
                    setBannerEmailPreview(res.email);
                  } catch (err: any) {
                    notify(err.message || 'Chưa có email xác nhận.', 'info');
                  } finally {
                    setBannerEmailLoading(false);
                  }
                }}
                className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13.5px] cursor-pointer"
              >
                <Mail className="h-4 w-4 text-[#2F45C5]" />
                <span>{bannerEmailLoading ? 'Đang mở...' : 'Xem Email xác nhận'}</span>
              </button>
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13.5px]"
                >
                  <span>Xem trong Quản trị</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>

          {!placedOrder.addedToCloset ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 border border-[#C5D5FF]">
              <div>
                <p className="font-heading text-[15px] font-bold text-[#222637]">
                  Thêm các món vừa mua vào Tủ đồ cá nhân?
                </p>
                <p className="text-[13px] text-[#5A6075]">
                  Chỉ lưu khi bạn đồng ý — giúp gợi ý cách phối lại với quần áo sẵn có.
                </p>
              </div>
              <button
                onClick={() => handleAddOrderToCloset(placedOrder.id)}
                className="btn-primary inline-flex items-center gap-2 px-5 text-[13.5px] cursor-pointer"
              >
                <Shirt className="h-4 w-4" />
                Đồng ý thêm vào Tủ đồ
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-white p-3.5 text-[13.5px] font-semibold text-[#15803D] flex items-center justify-between border border-[#C5D5FF]">
              <span>✓ Đã lưu vào Tủ đồ cá nhân.</span>
              <Link to="/closet" className="text-[#4658CF] underline">Xem Tủ đồ →</Link>
            </div>
          )}
        </div>
      )}

      {/* Checkout Form */}
      {cart.length > 0 && (
        <form onSubmit={handlePlaceOrder} noValidate className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Delivery Method + Recipient */}
            <div className="rounded-2xl border border-[#E4E7F1] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-heading text-[19px] font-extrabold text-[#222637]">
                  1. Hình thức nhận hàng
                </h2>
                <div className="inline-flex rounded-xl border border-[#DCE5FF] bg-[#F6F8FE] p-1 text-[13px] font-bold">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('shipping')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition cursor-pointer ${
                      deliveryMethod === 'shipping' ? 'bg-[#4658CF] text-white shadow-2xs' : 'text-[#5A6075]'
                    }`}
                  >
                    <Truck className="h-4 w-4" />
                    <span>Giao tận nơi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('pickup')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition cursor-pointer ${
                      deliveryMethod === 'pickup' ? 'bg-[#4658CF] text-white shadow-2xs' : 'text-[#5A6075]'
                    }`}
                  >
                    <Store className="h-4 w-4" />
                    <span>Nhận tại cửa hàng (0đ)</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="co-name" className="text-[14px] font-semibold text-[#222637]">
                    Họ và tên *
                  </label>
                  <input
                    id="co-name"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className={`mt-1.5 h-12 w-full rounded-xl border px-3.5 text-[16px] text-[#222637] ${
                      fieldErrors.name ? 'border-red-500 bg-red-50/30' : 'border-[#D5DCF0] bg-white'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 flex items-center gap-1 text-[12.5px] font-medium text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="co-phone" className="text-[14px] font-semibold text-[#222637]">
                    Số điện thoại *
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`mt-1.5 h-12 w-full rounded-xl border px-3.5 text-[16px] text-[#222637] ${
                      fieldErrors.phone ? 'border-red-500 bg-red-50/30' : 'border-[#D5DCF0] bg-white'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 flex items-center gap-1 text-[12.5px] font-medium text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="co-email" className="text-[14px] font-semibold text-[#222637]">
                    Email nhận thông báo đơn
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 h-12 w-full rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[16px] text-[#222637]"
                  />
                </div>

                {deliveryMethod === 'shipping' ? (
                  <div className="sm:col-span-2 space-y-3.5 rounded-2xl border border-[#EAECF0] bg-[#FAFAFB] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#141722]">
                        <MapPin className="h-4 w-4 text-[#141722]" />
                        Địa chỉ giao hàng tận nơi *
                      </span>
                      <span className="text-[11.5px] font-medium text-[#6B7280]">
                        {province === 'TP. Hồ Chí Minh' ? 'Có giao hỏa tốc 2h từ Q.1' : 'Giao toàn quốc 2–4 ngày'}
                      </span>
                    </div>

                    {/* 1-Click Saved Address Book Picker (FitClub Members) */}
                    {user && (profile?.savedAddresses?.length || 0) > 0 && (
                      <div className="space-y-2 border-b border-[#E5E7EB] pb-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#596070]">
                            <BookUser className="h-3.5 w-3.5 text-[#2F45C5]" />
                            Chọn nhanh từ Sổ địa chỉ FitClub:
                          </span>
                          <button
                            type="button"
                            onClick={() => setProfileModalOpen(true)}
                            className="text-[11.5px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
                          >
                            Quản lý sổ địa chỉ →
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {profile!.savedAddresses!.map((sa) => (
                            <button
                              key={sa.id}
                              type="button"
                              onClick={() => applySavedAddress(sa)}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                                address.startsWith(sa.streetLine)
                                  ? 'border-[#141722] bg-[#141722] text-white'
                                  : 'border-[#D1D5DB] bg-white text-[#141722] hover:border-[#141722]'
                              }`}
                            >
                              <span>{sa.label}</span>
                              {sa.isDefault && <span className="text-[10px] opacity-80">· Mặc định</span>}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label htmlFor="co-province" className="text-[12.5px] font-semibold text-[#596070]">
                          Tỉnh / Thành phố
                        </label>
                        <select
                          id="co-province"
                          value={province}
                          onChange={(e) => {
                            const nextProv = e.target.value;
                            const nextDistricts = Object.keys(VN_LOCATIONS[nextProv] || {});
                            const nextDist = nextDistricts[0] || '';
                            const nextWard = (VN_LOCATIONS[nextProv]?.[nextDist] || [])[0] || '';
                            setProvince(nextProv);
                            setDistrict(nextDist);
                            setWard(nextWard);
                            syncFullAddress(streetLine, nextWard, nextDist, nextProv, deliveryNote);
                          }}
                          className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px] font-medium text-[#141722] focus:border-[#141722] focus:outline-none cursor-pointer"
                        >
                          {Object.keys(VN_LOCATIONS).map((prov) => (
                            <option key={prov} value={prov}>
                              {prov}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="co-district" className="text-[12.5px] font-semibold text-[#596070]">
                          Quận / Huyện
                        </label>
                        <select
                          id="co-district"
                          value={district}
                          onChange={(e) => {
                            const nextDist = e.target.value;
                            const nextWard = (VN_LOCATIONS[province]?.[nextDist] || [])[0] || '';
                            setDistrict(nextDist);
                            setWard(nextWard);
                            syncFullAddress(streetLine, nextWard, nextDist, province, deliveryNote);
                          }}
                          className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px] font-medium text-[#141722] focus:border-[#141722] focus:outline-none cursor-pointer"
                        >
                          {availableDistricts.map((dist) => (
                            <option key={dist} value={dist}>
                              {dist}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="co-ward" className="text-[12.5px] font-semibold text-[#596070]">
                          Phường / Xã
                        </label>
                        <select
                          id="co-ward"
                          value={ward}
                          onChange={(e) => {
                            const nextWard = e.target.value;
                            setWard(nextWard);
                            syncFullAddress(streetLine, nextWard, district, province, deliveryNote);
                          }}
                          className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px] font-medium text-[#141722] focus:border-[#141722] focus:outline-none cursor-pointer"
                        >
                          {availableWards.map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="co-addr" className="text-[12.5px] font-semibold text-[#596070]">
                          Số nhà, tên đường / tòa nhà *
                        </label>
                        <input
                          id="co-addr"
                          autoComplete="street-address"
                          placeholder="VD: 124 Nguyễn Trãi"
                          value={streetLine}
                          onChange={(e) => {
                            const nextStreet = e.target.value;
                            setStreetLine(nextStreet);
                            syncFullAddress(nextStreet, ward, district, province, deliveryNote);
                          }}
                          className={`mt-1 h-11 w-full rounded-xl border px-3.5 text-[14.5px] text-[#141722] focus:border-[#141722] focus:outline-none ${
                            fieldErrors.address ? 'border-red-500 bg-red-50/30' : 'border-[#D5DCF0] bg-white'
                          }`}
                        />
                      </div>

                      <div>
                        <label htmlFor="co-note" className="text-[12.5px] font-semibold text-[#596070]">
                          Ghi chú cho bưu tá (tuỳ chọn)
                        </label>
                        <input
                          id="co-note"
                          placeholder="VD: Giao giờ hành chính, gọi trước khi giao..."
                          value={deliveryNote}
                          onChange={(e) => {
                            const nextNote = e.target.value;
                            setDeliveryNote(nextNote);
                            syncFullAddress(streetLine, ward, district, province, nextNote);
                          }}
                          className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[14px] text-[#141722] focus:border-[#141722] focus:outline-none"
                        />
                      </div>
                    </div>

                    <p className="text-[12px] text-[#596070]">
                      Nhận tại: <strong className="text-[#141722]">{address}</strong>
                    </p>

                    {/* Saigon 2-Hour Express Shipping Selector when Province is TP. Hồ Chí Minh */}
                    {province === 'TP. Hồ Chí Minh' && (
                      <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-[#E5E7EB] sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setShippingSpeed('standard')}
                          className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                            shippingSpeed === 'standard'
                              ? 'border-2 border-[#141722] bg-white shadow-2xs'
                              : 'border-[#E5E7EB] bg-white/70 hover:border-[#9CA3AF]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[13px] font-bold text-[#141722]">
                            <span>Giao tiêu chuẩn nội thành</span>
                            <span className="text-emerald-700">{subtotal >= 399000 ? '0đ' : '25.000đ'}</span>
                          </div>
                          <p className="mt-0.5 text-[11.5px] text-[#596070]">Nhận hàng trong 1–2 ngày · Freeship từ 399K</p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShippingSpeed('express_2h')}
                          className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                            shippingSpeed === 'express_2h'
                              ? 'border-2 border-[#2F45C5] bg-[#EEF3FF]/60 shadow-2xs'
                              : 'border-[#E5E7EB] bg-white/70 hover:border-[#2F45C5]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[13px] font-bold text-[#141722]">
                            <span className="inline-flex items-center gap-1 text-[#2F45C5]">
                              <Zap className="h-3.5 w-3.5 fill-[#2F45C5]" />
                              Hỏa tốc 2 giờ Sài Gòn
                            </span>
                            <span className="price-num text-[#141722]">35.000đ</span>
                          </div>
                          <p className="mt-0.5 text-[11.5px] text-[#596070]">Giao thẳng từ Cửa hàng 124 Nguyễn Trãi, Q.1</p>
                        </button>
                      </div>
                    )}

                    {fieldErrors.address && (
                      <p className="flex items-center gap-1 text-[12.5px] font-medium text-red-600">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        {fieldErrors.address}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="sm:col-span-2 space-y-2.5">
                    <span className="text-[14px] font-bold text-[#141722] block">
                      Nhận đồ tại Cửa hàng duy nhất của FitMate tại Sài Gòn (Phí ship 0đ):
                    </span>
                    <div className="flex items-start gap-3.5 rounded-2xl border-2 border-[#141722] bg-[#F8F9FB] p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#141722] text-white">
                        <Store className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-heading text-[14.5px] font-bold text-[#141722]">
                          {SAIGON_PICKUP_STORE.name}
                        </p>
                        <p className="text-[12.5px] font-semibold text-emerald-700">
                          ✓ {SAIGON_PICKUP_STORE.eta}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <h2 className="font-heading text-[19px] font-extrabold text-[#141722]">
                2. Phương thức thanh toán
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { id: 'COD', label: 'Thanh toán khi nhận hàng', sub: 'Kiểm tra hàng trước khi thanh toán', icon: Truck },
                  { id: 'SANDBOX_VNPAY', label: 'Chuyển khoản VietQR / VNPay', sub: 'Quét mã QR ngân hàng 24/7', icon: QrCode },
                  { id: 'SANDBOX_MOMO', label: 'Ví điện tử MoMo', sub: 'Thanh toán nhanh qua ứng dụng MoMo', icon: CreditCard },
                ].map((pm) => (
                  <button
                    type="button"
                    key={pm.id}
                    onClick={() => setPaymentMethod(pm.id as any)}
                    className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                      paymentMethod === pm.id
                        ? 'border-2 border-[#4658CF] bg-[#EEF3FF]'
                        : 'border-[#E4E7F1] bg-white hover:border-[#C5D5FF]'
                    }`}
                  >
                    <pm.icon className="h-5 w-5 text-[#4658CF]" />
                    <p className="mt-2 font-heading text-[14px] font-bold text-[#222637]">{pm.label}</p>
                    <p className="mt-0.5 text-[12px] text-[#5A6075]">{pm.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Optional Services — Gift Box & Company VAT Invoice */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <h2 className="font-heading text-[18px] font-extrabold text-[#141722]">
                3. Tiện ích bổ sung (Tuỳ chọn)
              </h2>

              <div className="space-y-3">
                {/* Gift Wrap Option */}
                <div className={`rounded-xl border p-4 transition ${giftWrap ? 'border-[#141722] bg-[#FAFAFB]' : 'border-[#E5E7EB]'}`}>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={giftWrap}
                        onChange={(e) => setGiftWrap(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#141722]"
                      />
                      <div className="flex items-center gap-2">
                        <Gift className="h-4.5 w-4.5 text-[#2F45C5]" />
                        <div>
                          <p className="text-[14px] font-bold text-[#141722]">Hộp quà tặng cao cấp &amp; Thiệp viết tay</p>
                          <p className="text-[12px] text-[#596070]">Gói hộp giấy cứng kèm ruy băng, không in giá trên phiếu giao</p>
                        </div>
                      </div>
                    </div>
                    <span className="price-num text-[13px] font-extrabold text-[#141722]">
                      {availFitPoints >= 250 ? 'Miễn phí (Gold/VIP)' : '+25.000đ'}
                    </span>
                  </label>

                  {giftWrap && (
                    <div className="mt-3 pl-7">
                      <input
                        value={giftMessage}
                        onChange={(e) => setGiftMessage(e.target.value)}
                        placeholder="Nhập lời chúc in lên thiệp tặng (VD: Chúc mừng sinh nhật bạn nhé!)..."
                        className="h-10 w-full rounded-xl border border-[#D1D5DB] bg-white px-3.5 text-[13.5px] text-[#141722]"
                      />
                    </div>
                  )}
                </div>

                {/* Company VAT Invoice Option */}
                <div className={`rounded-xl border p-4 transition ${wantVat ? 'border-[#141722] bg-[#FAFAFB]' : 'border-[#E5E7EB]'}`}>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={wantVat}
                        onChange={(e) => setWantVat(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#141722]"
                      />
                      <div className="flex items-center gap-2">
                        <FileText className="h-4.5 w-4.5 text-[#141722]" />
                        <div>
                          <p className="text-[14px] font-bold text-[#141722]">Xuất hóa đơn điện tử VAT công ty</p>
                          <p className="text-[12px] text-[#596070]">Gửi hóa đơn đỏ PDF hợp lệ qua Email sau khi giao thành công</p>
                        </div>
                      </div>
                    </div>
                  </label>

                  {wantVat && (
                    <div className="mt-3 grid grid-cols-1 gap-3 pl-7 sm:grid-cols-3">
                      <input
                        value={vatCompany}
                        onChange={(e) => setVatCompany(e.target.value)}
                        placeholder="Tên công ty *"
                        className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                      />
                      <input
                        value={vatTaxId}
                        onChange={(e) => setVatTaxId(e.target.value)}
                        placeholder="Mã số thuế (MST) *"
                        className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                      />
                      <input
                        value={vatEmail}
                        onChange={(e) => setVatEmail(e.target.value)}
                        placeholder="Email nhận hóa đơn"
                        className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px]"
                      />
                    </div>
                  )}
                  {fieldErrors.vat && (
                    <p className="mt-2 pl-7 flex items-center gap-1 text-[12px] font-medium text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {fieldErrors.vat}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="sticky top-36 rounded-2xl border border-[#E4E7F1] bg-white p-6 space-y-5">
              <h2 className="font-heading text-[19px] font-extrabold text-[#222637]">
                Tóm tắt đơn hàng ({cart.length} dòng)
              </h2>

              <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={`${item.productId}-${item.colorSlug || item.color}-${item.size}`} className="flex items-center gap-3">
                    <img src={item.image} alt={item.name} className="h-16 w-13 rounded-xl object-cover bg-[#F4F2EE] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-heading text-[14px] font-bold text-[#222637]">{item.name}</p>
                      <p className="text-[12.5px] text-[#5A6075]">
                        {item.color} · Size {item.size} × {item.quantity}
                      </p>
                    </div>
                    <span className="price-num font-heading text-[14.5px] font-bold text-[#222637]">
                      {formatVnd(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* 1-Click FitClub Voucher Selector */}
              <div className="border-t border-[#E4E7F1] pt-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#222637]">
                    <Ticket className="h-4 w-4 text-[#4658CF]" />
                    Chọn nhanh Voucher ưu đãi:
                  </span>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="text-[11.5px] font-bold text-[#4658CF] hover:underline cursor-pointer"
                    >
                      Đăng ký FitClub →
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {voucherPool.map((vc) => {
                    const selected = code === vc.code;
                    const lockedForGuest = vc.memberOnly && !user;
                    return (
                      <button
                        key={vc.code}
                        type="button"
                        onClick={() => {
                          if (lockedForGuest) {
                            openAuthModal('register');
                            notify(`Mã ${vc.code} dành riêng cho thành viên FitClub — Đăng ký/Đăng nhập miễn phí để mở khóa!`, 'info');
                            return;
                          }
                          setPromoCode(selected ? '' : vc.code);
                          setFieldErrors((prev) => ({ ...prev, promo: '' }));
                        }}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          selected
                            ? 'border-[#141722] bg-[#F4F5F7] ring-1 ring-[#141722]'
                            : 'border-dashed border-[#C7CEDB] bg-[#FAFAFB] hover:border-[#141722]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-heading text-[12px] font-extrabold text-[#2F45C5]">{vc.code}</span>
                          {selected ? (
                            <span className="text-[10.5px] font-bold text-[#15803D]">✓ Đã chọn</span>
                          ) : lockedForGuest ? (
                            <span className="text-[10px] font-bold text-amber-700">Cần FitClub</span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[12.5px] font-bold text-[#141722]">{vc.title}</p>
                        <p className="text-[11px] text-[#596070] truncate">{vc.description}</p>
                      </button>
                    );
                  })}
                </div>

                <input
                  id="co-promo"
                  value={promoCode}
                  onChange={(e) => {
                    setPromoCode(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, promo: '' }));
                  }}
                  placeholder="Hoặc nhập mã ưu đãi khác..."
                  className={`mt-1 h-10 w-full rounded-xl border px-3.5 text-[13.5px] uppercase text-[#222637] ${
                    fieldErrors.promo || promoInvalid ? 'border-red-500 bg-red-50/30' : 'border-[#D5DCF0]'
                  }`}
                />
                {(fieldErrors.promo || promoInvalid) && (
                  <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {fieldErrors.promo || `Mã "${promoCode}" không tồn tại hoặc đã tạm ngưng.`}
                  </p>
                )}
                {!promoInvalid && promoConditionHint && (
                  <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-amber-700">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {promoConditionHint}
                  </p>
                )}
              </div>

              {/* FitPoint Cashback Redemption Switch */}
              {user && maxRedeemablePoints > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Coins className="h-4.5 w-4.5 text-amber-600 shrink-0" />
                      <div>
                        <p className="text-[13px] font-bold text-[#141722]">
                          Dùng {maxRedeemablePoints} điểm FitPoint
                        </p>
                        <p className="text-[11.5px] text-[#596070]">
                          Bạn có {availFitPoints} điểm · Quy đổi giảm ngay <strong className="text-emerald-700">-{formatVnd(maxRedeemablePoints * 100)}</strong>
                        </p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={redeemPoints}
                      onChange={(e) => setRedeemPoints(e.target.checked)}
                      className="h-4.5 w-4.5 rounded accent-[#141722] cursor-pointer"
                    />
                  </label>
                </div>
              )}

              <div className="space-y-2 border-t border-[#E4E7F1] pt-4 text-[14.5px]">
                <div className="flex justify-between text-[#5A6075]">
                  <span>Sản phẩm</span>
                  <span className="price-num font-medium text-[#222637]">{formatVnd(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between font-medium text-[#15803D]">
                    <span>Ưu đãi giảm giá {code ? `(${code})` : '(Combo ≥ 2 món -5%)'}</span>
                    <span className="price-num">-{formatVnd(discount)}</span>
                  </div>
                )}
                {pointsDiscount > 0 && (
                  <div className="flex justify-between font-medium text-amber-700">
                    <span>Đổi {pointsUsed} điểm FitPoint</span>
                    <span className="price-num">-{formatVnd(pointsDiscount)}</span>
                  </div>
                )}
                {giftWrap && (
                  <div className="flex justify-between text-[#5A6075]">
                    <span>Hộp quà tặng &amp; Thiệp</span>
                    <span className="price-num font-medium text-[#222637]">
                      {giftFee === 0 ? '0đ (Đặc quyền)' : formatVnd(giftFee)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#5A6075]">
                  <span>
                    {deliveryMethod === 'pickup'
                      ? 'Nhận tại Cửa hàng Quận 1, Sài Gòn'
                      : isExpress2h
                      ? 'Giao hỏa tốc 2 giờ Sài Gòn'
                      : 'Phí giao hàng (Miễn phí ≥ 399K)'}
                  </span>
                  <span className="price-num font-medium text-[#222637]">
                    {shippingFee === 0 ? '0đ (Miễn phí)' : formatVnd(shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#E4E7F1] pt-3 font-heading text-[18px] font-extrabold text-[#141722]">
                  <span>Tổng cộng</span>
                  <span className="price-num text-[22px]">{formatVnd(total)}</span>
                </div>
              </div>

              {serverError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[13.5px] text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full text-[16px] cursor-pointer"
              >
                {submitting
                  ? 'Đang xử lý đơn hàng...'
                  : paymentMethod === 'COD'
                  ? `Hoàn tất đặt hàng · ${formatVnd(total)}`
                  : `Thanh toán qua mã QR · ${formatVnd(total)}`}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* =====================================================================
          INTERACTIVE VNPAY / MOMO SANDBOX PAYMENT GATEWAY MODAL
      ===================================================================== */}
      <SandboxPaymentGatewayModal
        open={qrModalOpen}
        paymentMethod={paymentMethod === 'SANDBOX_MOMO' ? 'SANDBOX_MOMO' : 'SANDBOX_VNPAY'}
        amount={total}
        transferMemo={transferMemo}
        submittingOrder={submitting}
        onClose={() => setQrModalOpen(false)}
        onSuccess={(txRef) => executeOrderCreation(txRef)}
        notify={notify}
      />

      {/* Order History (Authenticated Member/Admin) OR Private Order Lookup (Guest) */}
      <OrderTrackingSection
        user={user}
        orders={orders}
        placedOrder={placedOrder}
        setPlacedOrder={setPlacedOrder}
        openAuthModal={openAuthModal}
        refreshAll={refreshAll}
        handleAddOrderToCloset={handleAddOrderToCloset}
        handleFitFeedback={handleFitFeedback}
        notify={notify}
        externalEmailPreview={bannerEmailPreview}
        onClearExternalEmailPreview={() => setBannerEmailPreview(null)}
      />
    </div>
  );
}