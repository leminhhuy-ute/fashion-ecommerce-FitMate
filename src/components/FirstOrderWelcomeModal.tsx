import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X, Gift, CheckCircle2, Copy } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

const WELCOME_STORAGE_KEY = 'fitmate_welcome_popup_v1';

export function FirstOrderWelcomeModal() {
  const { pathname } = useLocation();
  const { user, setAppliedVoucher, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [unlockedCode, setUnlockedCode] = useState<string | null>(null);

  useEffect(() => {
    if (user || pathname !== '/') return;
    try {
      if (localStorage.getItem(WELCOME_STORAGE_KEY)) return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      setOpen(true);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [user, pathname]);

  const handleClose = () => {
    setOpen(false);
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, 'seen');
    } catch {}
  };

  if (!open || user) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#141722]/60 backdrop-blur-xs" onClick={handleClose} />
      <div className="relative z-10 grid w-full max-w-2xl overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-2xl sm:grid-cols-12">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Đóng ưu đãi chào mừng"
          className="absolute right-3.5 top-3.5 z-20 flex h-8.5 w-8.5 items-center justify-center rounded-full bg-white/90 text-[#141722] shadow-sm hover:bg-[#141722] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Editorial Photo */}
        <div className="hidden sm:block sm:col-span-5 relative bg-[#141722]">
          <img
            src="/images/store-hcm.jpg"
            alt="FitMate Sài Gòn"
            className="h-full w-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-5 flex flex-col justify-end text-white">
            <span className="text-[10.5px] font-extrabold uppercase tracking-widest text-amber-300">
              FITMATE SÀI GÒN
            </span>
            <p className="mt-1 font-heading text-[18px] font-extrabold leading-snug">
              Mặc Đẹp Chuẩn Phom Ngay Từ Đơn Đầu Tiên
            </p>
          </div>
        </div>

        {/* Right Form */}
        <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-center space-y-4">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#EEF3FF] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
            <Gift className="h-3.5 w-3.5" />
            <span>QUÀ TẶNG KHÁCH HÀNG MỚI</span>
          </div>

          <div>
            <h2 className="font-heading text-[23px] font-extrabold leading-tight text-[#141722]">
              Nhận ngay Voucher giảm 10% cho đơn đầu tiên
            </h2>
            <p className="mt-1.5 text-[13.5px] text-[#596070]">
              Để lại Email hoặc Số điện thoại để mở khóa mã ưu đãi và nhận thông báo các đợt Flash Deal mới nhất từ Cửa hàng Quận 1.
            </p>
          </div>

          {unlockedCode ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-[13.5px]">
                <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                <span>Đã mở khóa ưu đãi thành công!</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-dashed border-emerald-400 bg-white px-4 py-2.5">
                <span className="font-heading text-[18px] font-extrabold tracking-wider text-[#141722]">
                  {unlockedCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(unlockedCode).catch(() => {});
                    setAppliedVoucher(unlockedCode);
                    notify(`Đã sao chép & lưu mã ${unlockedCode} cho giỏ hàng!`);
                    handleClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#141722] px-3.5 py-1.5 text-[12px] font-bold text-white cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Dùng ngay</span>
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (contact.trim().length < 5) {
                  notify('Vui lòng nhập Email hoặc SĐT hợp lệ.', 'warning');
                  return;
                }
                setSubmitting(true);
                try {
                  const res = await api.subscribeNewsletter(contact.trim(), 'welcome_popup');
                  setUnlockedCode(res.voucherCode || 'FITMATE10');
                  setAppliedVoucher(res.voucherCode || 'FITMATE10');
                } catch (err: any) {
                  notify(err.message || 'Không thể đăng ký lúc này.', 'warning');
                } finally {
                  setSubmitting(false);
                }
              }}
              className="space-y-3"
            >
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Nhập Email hoặc Số điện thoại của bạn..."
                className="h-11 w-full rounded-xl border border-[#D1D5DB] bg-white px-3.5 text-[14px] text-[#141722] focus:border-[#141722] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full h-11 text-[14px] cursor-pointer"
              >
                {submitting ? 'Đang mở khóa...' : 'Nhận mã giảm 10% ngay'}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="w-full text-center text-[12px] font-medium text-[#8A92A6] hover:text-[#141722] cursor-pointer"
              >
                Để sau, tôi muốn xem sản phẩm trước
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
