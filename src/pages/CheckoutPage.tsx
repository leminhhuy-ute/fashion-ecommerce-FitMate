import { getStorefrontAttribution } from '../lib/attribution';
import { getAffiliateClickId } from '../lib/affiliate';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Banknote,
  Shirt,
  ArrowRight,
  AlertCircle,
  Store,
  ShoppingBag,
  Gift,
  FileText,
  Coins,
  Mail,
} from 'lucide-react';
import { api, formatVnd, type CheckoutQuote } from '../lib/api';
import { clearCheckoutKey, getCheckoutKey } from '../lib/checkoutKey';
import { useApp } from '../context/AppContext';
import { BankTransferPanel, isAwaitingTransfer } from '../components/checkout/BankTransferPanel';
import { SandboxPaymentGatewayModal } from '../components/checkout/SandboxPaymentGatewayModal';
import { OrderTrackingSection } from '../components/checkout/OrderTrackingSection';
import { DeliveryAddressPicker } from '../components/checkout/DeliveryAddressPicker';
import { useProvinces } from '../components/checkout/AreaFields';
import { HCM_PROVINCE_CODE, parseAddressText, type DeliveryAddress } from '../lib/deliveryAreas';
import type { Order, SavedAddress } from '../types';

const EMPTY_ADDRESS: DeliveryAddress = { provinceCode: HCM_PROVINCE_CODE, wardCode: '', streetLine: '', pin: null };

export function CheckoutPage() {
  const {
    cart,
    meta,
    profile,
    credits,
    user,
    openAuthModal,
    orders,
    clearCart,
    refreshAll,
    refreshProductsAndCloset,
    appliedVoucher: promoCode,
    setAppliedVoucher: setPromoCode,
    notify,
  } = useApp();

  const sandboxPayments = meta?.checkoutPolicy?.sandboxPayments === true;
  const bankTransfer: 'live' | 'demo' | null = meta?.checkoutPolicy?.bankTransfer || null;
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const { provinces, failed: areasFailed } = useProvinces();
  const [address, setAddress] = useState<DeliveryAddress>(EMPTY_ADDRESS);
  // Remounts the picker when a whole address is filled in, so its map messages start fresh
  const [addressKey, setAddressKey] = useState(0);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'VIETQR' | 'SANDBOX_VNPAY' | 'SANDBOX_MOMO'>('COD');
  const [draftPromo, setDraftPromo] = useState('');
  const [priceAttempt, setPriceAttempt] = useState(0);
  const [priceState, setPriceState] = useState<{ key: string; quote?: CheckoutQuote; error?: string } | null>(null);

  const [redeemPoints, setRedeemPoints] = useState<boolean>(false);
  const [giftWrap, setGiftWrap] = useState<boolean>(false);
  const [giftMessage, setGiftMessage] = useState<string>('');
  const [wantVat, setWantVat] = useState<boolean>(false);
  const [vatCompany, setVatCompany] = useState<string>('');
  const [vatTaxId, setVatTaxId] = useState<string>('');
  const [vatEmail, setVatEmail] = useState<string>(user?.email || '');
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

  // The order button sits far down the page, so bring the confirmation and its QR code into view
  useEffect(() => {
    if (placedOrder?.id) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [placedOrder?.id]);

  // Sandbox Payment Gateway Modal state for VNPay / MoMo Sandbox
  const [qrModalOpen, setQrModalOpen] = useState(false);

  useEffect(() => {
    setCustomerName(user?.name || '');
    setPhone(user?.phone || '');
    setEmail(user?.email || '');
    setVatEmail(user?.email || '');
    setDeliveryNote('');
  }, [user?.id]);

  const fillAddress = (text: string, streetLine?: string) => {
    const parsed = parseAddressText(text, provinces);
    setAddress({ ...parsed, streetLine: streetLine || parsed.streetLine });
    setAddressKey((key) => key + 1);
  };

  const defaultAddress = profile?.savedAddresses?.find((saved) => saved.isDefault) || profile?.savedAddresses?.[0];
  useEffect(() => {
    if (!provinces.length) return;
    if (user && defaultAddress) applySavedAddress(defaultAddress);
    else if (user?.address) fillAddress(user.address);
    else setAddress(EMPTY_ADDRESS);
  }, [user?.id, provinces.length, defaultAddress?.id]);

  const applySavedAddress = (saved: SavedAddress) => {
    setCustomerName(saved.recipientName || customerName);
    setPhone(saved.phone || phone);
    fillAddress([saved.streetLine, saved.ward, saved.district, saved.province].filter(Boolean).join(', '), saved.streetLine);
  };

  const availFitPoints = user ? Math.max(0, Number(credits?.loyaltyPoints) || 0) : 0;
  const code = promoCode.trim().toUpperCase();
  const hasCartItems = cart.length > 0;
  useEffect(() => { if (hasCartItems) api.trackStorefront('begin_checkout'); }, [hasCartItems]);
  const quotePayload = JSON.stringify({
    items: cart.map(({ productId, size, quantity, colorSlug, color }) => ({ productId, size, quantity, colorSlug, color })),
    promoCode: code,
    usePoints: redeemPoints ? availFitPoints : 0,
    giftWrap,
    ...(address.wardCode ? { delivery: { wardCode: address.wardCode } } : {}),
  });
  const quoteKey = (user?.id || '') + quotePayload;
  useEffect(() => {
    if (!cart.length) return;
    let active = true;
    api.getCheckoutQuote(JSON.parse(quotePayload)).then(
      (quote) => { if (active) setPriceState({ key: quoteKey, quote }); },
      (error: Error) => { if (active) setPriceState({ key: quoteKey, error: error.message }); }
    );
    return () => { active = false; };
  }, [cart.length, quoteKey, quotePayload, priceAttempt]);

  const quote = priceState?.key === quoteKey ? priceState.quote : undefined;
  const quoteError = priceState?.key === quoteKey ? priceState.error : undefined;
  const { subtotal = 0, discount = 0, maxRedeemablePoints = 0, pointsUsed = 0,
    pointsDiscount = 0, shippingFee = 0, freeShippingReason = null, giftFee = 0, total = 0 } = quote || {};

  const validateFields = () => {
    const errs: Record<string, string> = {};
    if (customerName.trim().length < 2) errs.name = 'Vui lòng nhập họ và tên người nhận (tối thiểu 2 ký tự).';
    if (!/^\+?\d{9,12}$/.test(phone.trim().replace(/\s/g, ''))) errs.phone = 'Số điện thoại cần gồm 9–11 chữ số hợp lệ.';
    if (!address.wardCode) errs.ward = 'Vui lòng chọn phường/xã giao hàng.';
    if (address.streetLine.trim().length < 3) errs.street = 'Vui lòng nhập số nhà và tên đường.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Vui lòng kiểm tra địa chỉ email.';
    }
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
      const purchase = {
        customer: { name: customerName, phone, email },
        delivery: {
          wardCode: address.wardCode,
          streetLine: address.streetLine,
          note: deliveryNote,
          ...(address.pin?.confirmed ? { lat: address.pin.lat, lng: address.pin.lng } : {}),
        },
        paymentMethod,
        promoCode,
        giftWrap,
        giftMessage: giftWrap ? giftMessage : '',
        vatInvoice: wantVat ? { companyName: vatCompany, taxId: vatTaxId, email: vatEmail || email } : null,
      };
      const lines = cart.map(({ productId, size, quantity, colorSlug, color }) => [productId, size, quantity, colorSlug, color]);
      const res = await api.createOrder({
        ...purchase,
        items: cart,
        expectedTotal: total,
        attribution: getStorefrontAttribution(),
        affiliateClickId: getAffiliateClickId(),
        ...(transactionRef ? { transactionRef } : {}),
        usePoints: pointsUsed,
        source: cart[0]?.source || 'storefront',
      }, getCheckoutKey([user?.id, purchase, lines]));
      clearCheckoutKey();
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
    if (!cart.length || !quote || quote.voucherError || submitting) return;
    setServerError(null);
    if (!validateFields()) return;

    // VNPAY / MoMo simulation: confirm in the gateway window before the order is created
    if (sandboxPayments && paymentMethod.startsWith('SANDBOX_')) {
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

  const transferMemo = `FITMATE DEMO`;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 lg:px-8 space-y-5 sm:space-y-8">
      <h1 className="font-heading text-2xl font-extrabold text-[#141722] sm:text-3xl">
        {placedOrder ? 'Đặt hàng hoàn tất' : cart.length > 0 ? 'Thanh toán đơn hàng' : 'Giỏ hàng trống'}
      </h1>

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
                Chọn sản phẩm để tiếp tục, hoặc mở mục Tra cứu đơn hàng.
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
                  Theo dõi trạng thái đơn vừa đặt.
                  <Link to="/orders" className="ml-1 font-semibold underline">Tra cứu đơn hàng</Link>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {placedOrder.customer.email && <button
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
              </button>}
              {user?.role === 'admin' && (
                <Link
                  to="/admin/orders"
                  className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13.5px]"
                >
                  <span>Xem trong Quản trị</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>

          {isAwaitingTransfer(placedOrder) && (
            <BankTransferPanel order={placedOrder} notify={notify} onPaid={async (paid) => {
              setPlacedOrder(paid);
              await refreshAll();
            }} />
          )}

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
              <Link to="/stylist" className="text-[#4658CF] underline">Phối đồ AI với món vừa mua →</Link>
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
                    Email nhận thông báo đơn (tùy chọn)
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

                {fieldErrors.email && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{fieldErrors.email}</p>}
                  <div className="sm:col-span-2 grid grid-cols-1 gap-3">
                    {user && Boolean(profile?.savedAddresses?.length) && (
                      <div className="flex flex-wrap gap-2">
                        {profile?.savedAddresses?.map((saved) => (
                          <button type="button" key={saved.id} onClick={() => applySavedAddress(saved)}
                            className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm">{saved.label}</button>
                        ))}
                      </div>
                    )}
                    {areasFailed && (
                      <p role="alert" className="text-sm text-red-700">Không tải được danh sách phường/xã. Vui lòng tải lại trang.</p>
                    )}
                    <DeliveryAddressPicker key={addressKey} provinces={provinces} value={address} onChange={setAddress}
                      errors={{ street: fieldErrors.street, ward: fieldErrors.ward }}
                      freeInnerCity={meta?.checkoutPolicy?.freeInnerCityHcm === true}
                      freeFrom={meta?.checkoutPolicy?.freeShippingThreshold} />
                    <div>
                      <label htmlFor="co-note" className="block text-sm font-bold">Ghi chú giao hàng (tùy chọn)</label>
                      <input id="co-note" value={deliveryNote} onChange={(event) => setDeliveryNote(event.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D1D5DB] px-3 py-2 text-base" />
                    </div>
                  </div>

              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <h2 className="font-heading text-[19px] font-extrabold text-[#141722]">
                2. Phương thức thanh toán
              </h2>
              <div className={`grid grid-cols-1 gap-3 ${bankTransfer || sandboxPayments ? 'sm:grid-cols-2' : ''}`}>
                {[
                  { id: 'COD', label: 'Thanh toán khi nhận hàng', sub: 'Trả tiền khi nhận đơn', logo: null, logoClass: '' },
                  ...(bankTransfer ? [
                    { id: 'VIETQR', label: 'Chuyển khoản VietQR', logo: '/images/payments/vietqr.svg', logoClass: 'h-6',
                      sub: bankTransfer === 'demo' ? 'Bản demo, không cần chuyển tiền' : 'Quét mã bằng ứng dụng ngân hàng' },
                  ] : []),
                  ...(sandboxPayments ? [
                    { id: 'SANDBOX_VNPAY', label: 'VNPAY', sub: 'Mô phỏng thẻ và QR, không trừ tiền', logo: '/images/payments/vnpay.svg', logoClass: 'h-7' },
                    { id: 'SANDBOX_MOMO', label: 'Ví MoMo', sub: 'Mô phỏng ví, không trừ tiền', logo: '/images/payments/momo.svg', logoClass: 'h-8' },
                  ] : []),
                ].map((pm) => (
                  <button
                    type="button"
                    key={pm.id}
                    aria-pressed={paymentMethod === pm.id}
                    onClick={() => setPaymentMethod(pm.id as any)}
                    className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                      paymentMethod === pm.id
                        ? 'border-2 border-[#4658CF] bg-[#EEF3FF]'
                        : 'border-[#E4E7F1] bg-white hover:border-[#C5D5FF]'
                    }`}
                  >
                    <span className="flex h-8 items-center">
                      {pm.logo
                        ? <img src={pm.logo} alt="" className={`${pm.logoClass} w-auto`} />
                        : <Banknote className="h-8 w-8 text-[#15803D]" strokeWidth={1.8} aria-hidden="true" />}
                    </span>
                    <p className="mt-2 font-heading text-[14px] font-bold text-[#222637]">{pm.label}</p>
                    <p className="mt-0.5 text-[12px] text-[#5A6075]">{pm.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Optional Services — Gift Box & Company VAT Invoice */}
            <details className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <summary className="cursor-pointer font-semibold text-[#141722]">Gói quà và hóa đơn (tùy chọn)</summary>

              <div className="mt-4 space-y-3">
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
            </details>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E4E7F1] bg-white p-4 space-y-4 sm:p-6 lg:sticky lg:top-5">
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

              <div className="space-y-3 border-t border-[#E4E7F1] pt-4">
                {Boolean(quote?.eligibleVouchers.length) && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {quote?.eligibleVouchers.map((voucher, index) => (
                      <button key={voucher.code} type="button" aria-pressed={code === voucher.code}
                        onClick={() => setPromoCode(code === voucher.code ? '' : voucher.code)}
                        className="rounded-lg border border-[#D5DCF0] p-2 text-left text-sm aria-pressed:bg-[#EEF3FF]">
                        <span className="flex flex-wrap items-center justify-between gap-x-2">
                          <strong>{voucher.code}</strong>
                          {voucher.saving > 0 && <span className="price-num font-bold text-[#15803D]">Giảm {formatVnd(voucher.saving)}</span>}
                        </span>
                        {index === 0 && voucher.saving > 0 && quote.eligibleVouchers.length > 1 && <span className="block font-semibold text-[#15803D]">Lợi nhất cho đơn này</span>}
                        {voucher.saving <= 0 && <span className="block font-semibold text-[#92400E]">Không giảm thêm cho đơn này</span>}
                        <span className="block text-[#596070]">{voucher.type === 'freeship' ? 'Miễn phí giao tiêu chuẩn khi đủ điều kiện' : voucher.description}</span>
                      </button>
                    ))}
                  </div>
                )}
                {code && (
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <strong>{code}</strong>
                    <button type="button" onClick={() => setPromoCode('')} className="underline">Bỏ mã</button>
                  </p>
                )}
                {quote?.voucherError && <p role="alert" className="text-sm text-red-700">{quote.voucherError}</p>}
                <div>
                  <label htmlFor="co-promo" className="text-sm font-semibold">Mã ưu đãi</label>
                  <div className="mt-1 flex gap-2">
                    <input id="co-promo" value={draftPromo} placeholder="Nhập mã nếu có"
                      onChange={(event) => setDraftPromo(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') { event.preventDefault(); setPromoCode(draftPromo); }
                      }}
                      className="min-w-0 flex-1 rounded-lg border border-[#D5DCF0] px-3 py-2 text-[16px] uppercase placeholder:normal-case" />
                    <button type="button" onClick={() => setPromoCode(draftPromo)} className="btn-secondary">Áp dụng</button>
                  </div>
                </div>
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

              {quote && <div className="space-y-2 border-t border-[#E4E7F1] pt-4 text-[14.5px]">
                <div className="flex justify-between text-[#5A6075]">
                  <span>Sản phẩm</span>
                  <span className="price-num font-medium text-[#222637]">{formatVnd(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between font-medium text-[#15803D]">
                    <span>Ưu đãi giảm giá {code && !quote.voucherError ? `(${code})` : '(Combo ≥ 2 món -5%)'}</span>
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
                    Phí giao hàng
                    {freeShippingReason === 'inner_city' && ' (nội thành TP.HCM)'}
                    {!address.wardCode && shippingFee > 0 && ' (tạm tính)'}
                  </span>
                  <span className="price-num font-medium text-[#222637]">
                    {shippingFee === 0 ? '0đ (Miễn phí)' : formatVnd(shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#E4E7F1] pt-3 font-heading text-[18px] font-extrabold text-[#141722]">
                  <span>Tổng cộng</span>
                  <span className="price-num text-[22px]">{formatVnd(total)}</span>
                </div>
              </div>}
              {!quote && !quoteError && <p role="status" className="text-sm">Đang tính tổng tiền…</p>}
              {quoteError && (
                <p role="alert" className="text-sm text-red-700">{quoteError}{' '}
                  <button type="button" onClick={() => { setPriceState(null); setPriceAttempt(priceAttempt + 1); }} className="min-h-9 font-bold underline cursor-pointer">Tính lại</button>
                </p>
              )}

              {serverError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[13.5px] text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !quote || Boolean(quote.voucherError)}
                className="btn-primary w-full text-[16px] cursor-pointer"
              >
                {submitting
                  ? 'Đang xử lý đơn hàng...'
                  : !quote ? (quoteError ? 'Hoàn tất đặt hàng' : 'Đang tính tổng tiền…') : paymentMethod === 'COD'
                  ? `Hoàn tất đặt hàng · ${formatVnd(total)}`
                  : paymentMethod === 'VIETQR'
                  ? `Đặt hàng và lấy mã QR · ${formatVnd(total)}`
                  : `Thanh toán qua ${paymentMethod === 'SANDBOX_MOMO' ? 'MoMo' : 'VNPAY'} · ${formatVnd(total)}`}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* =====================================================================
          INTERACTIVE VNPAY / MOMO SANDBOX PAYMENT GATEWAY MODAL
      ===================================================================== */}
      <SandboxPaymentGatewayModal
        open={sandboxPayments && qrModalOpen}
        paymentMethod={paymentMethod === 'SANDBOX_MOMO' ? 'SANDBOX_MOMO' : 'SANDBOX_VNPAY'}
        amount={total}
        transferMemo={transferMemo}
        submittingOrder={submitting}
        onClose={() => setQrModalOpen(false)}
        onSuccess={(txRef) => executeOrderCreation(txRef)}
        notify={notify}
      />

      {/* Order History (Authenticated Member/Admin) OR Private Order Lookup (Guest) */}
      {placedOrder && <OrderTrackingSection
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
        onlyPlacedOrder
      />}
    </div>
  );
}