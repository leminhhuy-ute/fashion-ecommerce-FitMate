import React, { useState, useEffect } from 'react';
import {
  X,
  Eye,
  EyeOff,
  Ticket,
  Sparkles,
  Award,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { useDismiss } from '../lib/useDismiss';

/**
 * FitMate FitClub Auth Modal — inspired by Coolmate's clean CoolClub Login/Register Modal
 * - Single combined Email/SĐT login input + password eye toggle
 * - Quick social login (Google / Facebook, demo mode only)
 * - In-place switch between Login, Register (with FitClub perks + privacy consent), and Forgot Password
 * - Keeps FitMate 5.0 rule: Guest checkout is always allowed; sign-in unlocks FitClub voucher & sync!
 */
export function AuthModal() {
  const {
    authModalOpen,
    authModalTab,
    closeAuthModal,
    loginWithCredentials,
    registerAccount,
    loginWithSocialDemo,
    meta,
  } = useApp();
  // Demo shortcuts (shared demo accounts, fake social login) only exist when the server runs in demo mode
  const demoMode = meta?.demoMode === true;

  const [view, setView] = useState<'login' | 'register' | 'forgot'>('login');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [acceptPrivacy, setAcceptPrivacy] = useState(true);

  useEffect(() => {
    if (authModalOpen) {
      setView(authModalTab);
      setError(null);
      setInfoMsg(null);
    }
  }, [authModalOpen, authModalTab]);

  useDismiss(authModalOpen, closeAuthModal);

  if (!authModalOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await loginWithCredentials(identifier, password);
    } catch (err: any) {
      setError(err.message || 'Đăng nhập thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await registerAccount({
        name: regName,
        phone: regPhone,
        email: regEmail,
        password: regPass,
        acceptPrivacy,
      });
    } catch (err: any) {
      setError(err.message || 'Đăng ký thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(identifier);
      setInfoMsg(res.message);
    } catch (err: any) {
      setError(err.message || 'Không thể gửi yêu cầu khôi phục.');
    } finally {
      setSubmitting(false);
    }
  };

  const sampleLogins: { id: string; label: string; email: string; password: string }[] = meta?.sampleLogins || [];

  const handleQuickFillDemo = (type: 'member' | 'staff' | 'admin') => {
    setError(null);
    if (type === 'member') {
      setIdentifier('minhkhoi@fitmate.vn');
      setPassword('123456');
    } else if (type === 'staff') {
      setIdentifier('staff@fitmate.vn');
      setPassword('staff123');
    } else {
      setIdentifier('admin@fitmate.vn');
      setPassword('admin123');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#222637]/50 backdrop-blur-[2px]"
        onClick={closeAuthModal}
      />

      <div className="relative z-10 max-h-[92vh] w-full max-w-[490px] overflow-y-auto rounded-3xl border border-[#DCE5FF] bg-white p-6 sm:p-7 shadow-2xl">
        {/* Floating Close Button (Coolmate style) */}
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Đóng cửa sổ đăng nhập"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F5FC] text-[#222637] hover:bg-[#4658CF] hover:text-white transition cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* FitClub Membership Value Banner */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] p-4">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#141722] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
              FITCLUB
            </span>
            <span className="text-[12px] font-semibold text-[#596070]">Đặc quyền Hội viên FitMate</span>
          </div>
          <h2 className="mt-2 font-heading text-[18px] sm:text-[20px] font-extrabold leading-snug text-[#141722]">
            Đăng nhập để nhận ưu đãi thành viên &amp; quản lý đơn hàng
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              { icon: Ticket, title: 'Giảm 50.000đ', sub: 'Mã FITCLUB50K' },
              { icon: Sparkles, title: 'Phòng thử HD', sub: '10 lượt/tháng' },
              { icon: Award, title: 'Hoàn điểm', sub: 'Tích lũy mỗi đơn' },
            ].map((perk) => (
              <div key={perk.title} className="rounded-xl border border-[#E5E7EB] bg-white px-2 py-2">
                <perk.icon className="mx-auto h-4 w-4 text-[#2F45C5]" />
                <p className="mt-1 text-[11.5px] font-bold text-[#141722]">{perk.title}</p>
                <p className="text-[10.5px] text-[#596070]">{perk.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Social Quick Login Row (shown for Login & Register) */}
        {view !== 'forgot' && demoMode && (
          <div className="mt-5">
            <p className="text-center text-[12.5px] font-semibold text-[#596070]">
              Tiếp tục nhanh với tài khoản mạng xã hội
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => loginWithSocialDemo('google')}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D5DCF0] bg-white text-[13px] font-bold text-[#222637] hover:border-[#4658CF] hover:bg-[#F7F9FF] transition cursor-pointer"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EA4335] text-[11px] font-extrabold text-white">
                  G
                </span>
                Google
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => loginWithSocialDemo('facebook')}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D5DCF0] bg-white text-[13px] font-bold text-[#222637] hover:border-[#1877F2] hover:bg-[#EEF5FF] transition cursor-pointer"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1877F2] text-[11px] font-extrabold text-white">
                  f
                </span>
                Facebook
              </button>
            </div>

            <div className="my-4 flex items-center gap-3 text-[12px] text-[#8A90A6]">
              <span className="h-px flex-1 bg-[#E4E7F1]" />
              <span>Hoặc dùng Email / SĐT</span>
              <span className="h-px flex-1 bg-[#E4E7F1]" />
            </div>
          </div>
        )}

        {error && (
          <div className="mb-3.5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {infoMsg && (
          <div className="mb-3.5 flex items-start gap-2 rounded-xl border border-[#C5D5FF] bg-[#EEF3FF] p-3 text-[13px] font-medium text-[#222637]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#4658CF]" />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* VIEW 1: LOGIN */}
        {view === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="auth-id" className="text-[13px] font-semibold text-[#222637]">
                Email hoặc Số điện thoại
              </label>
              <input
                id="auth-id"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="VD: minhkhoi@fitmate.vn hoặc 0908662418"
                className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] px-3.5 text-[14.5px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-pass" className="text-[13px] font-semibold text-[#222637]">
                Mật khẩu
              </label>
              <div className="relative mt-1">
                <input
                  id="auth-pass"
                  required
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu của bạn"
                  className="h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] pl-3.5 pr-11 text-[14.5px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6075] hover:text-[#222637] cursor-pointer"
                  aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {demoMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F9FB] border border-[#E5E7EB] px-3 py-2 text-[11.5px]">
              <span className="text-[#596070]">Truy cập nhanh:</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickFillDemo('member')}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                >
                  Hội viên
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFillDemo('staff')}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 font-bold text-emerald-700 hover:border-emerald-700 cursor-pointer"
                >
                  Nhân viên Kho
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFillDemo('admin')}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 font-bold text-[#2F45C5] hover:border-[#2F45C5] cursor-pointer"
                >
                  Quản trị (Admin)
                </button>
              </div>
              {sampleLogins.length > 0 && (
                <div className="flex w-full flex-wrap items-center gap-1.5 border-t border-[#E5E7EB] pt-2">
                  <span className="mr-1 text-[#596070]">Khách có sẵn dữ liệu mẫu:</span>
                  {sampleLogins.map((login) => (
                    <button
                      key={login.id}
                      type="button"
                      onClick={() => {
                        setError(null);
                        setIdentifier(login.email);
                        setPassword(login.password);
                      }}
                      className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                    >
                      {login.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full text-[15px] cursor-pointer"
            >
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>

            <div className="flex items-center justify-between pt-1 text-[13px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setView('register');
                  setError(null);
                }}
                className="text-[#4658CF] hover:underline cursor-pointer"
              >
                Đăng ký tài khoản mới
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('forgot');
                  setError(null);
                }}
                className="text-[#5A6075] hover:text-[#222637] cursor-pointer"
              >
                Quên mật khẩu?
              </button>
            </div>
          </form>
        )}

        {/* VIEW 2: REGISTER */}
        {view === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="text-[13px] font-semibold text-[#222637]">
                  Họ và tên *
                </label>
                <input
                  id="reg-name"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Nguyễn Văn An"
                  className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] px-3.5 text-[14px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="text-[13px] font-semibold text-[#222637]">
                  Số điện thoại *
                </label>
                <input
                  id="reg-phone"
                  required
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="0909 123 456"
                  className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] px-3.5 text-[14px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="text-[13px] font-semibold text-[#222637]">
                Email của bạn *
              </label>
              <input
                id="reg-email"
                required
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="email@domain.com"
                className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] px-3.5 text-[14px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-pass" className="text-[13px] font-semibold text-[#222637]">
                Mật khẩu (tối thiểu 8 ký tự) *
              </label>
              <div className="relative mt-1">
                <input
                  id="reg-pass"
                  required
                  minLength={8}
                  type={showPass ? 'text' : 'password'}
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  placeholder="Tạo mật khẩu an toàn"
                  className="h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] pl-3.5 pr-11 text-[14px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6075] cursor-pointer"
                  aria-label="Hiện/ẩn mật khẩu"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2 text-[12.5px] text-[#5A6075] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptPrivacy}
                onChange={(e) => setAcceptPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#4658CF]"
              />
              <span>
                Tôi đã đọc và đồng ý với chính sách bảo mật &amp; điều khoản thành viên FitClub (không spam quảng cáo).
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full text-[15px] cursor-pointer"
            >
              {submitting ? 'Đang tạo tài khoản...' : 'ĐĂNG KÝ TÀI KHOẢN FITCLUB'}
            </button>

            <div className="flex items-center justify-between pt-1 text-[13px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setView('login');
                  setError(null);
                }}
                className="text-[#4658CF] hover:underline cursor-pointer"
              >
                ← Đã có tài khoản? Đăng nhập
              </button>
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#5A6075]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#4658CF]" />
                Mua không cần tài khoản vẫn được
              </span>
            </div>
          </form>
        )}

        {/* VIEW 3: FORGOT PASSWORD */}
        {view === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
            <div>
              <h3 className="font-heading text-[17px] font-bold text-[#222637]">Khôi phục mật khẩu</h3>
              <p className="mt-1 text-[13px] text-[#5A6075]">
                Nhập Email hoặc Số điện thoại đã đăng ký để nhận link đặt lại mật khẩu qua email.
              </p>
            </div>

            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email hoặc Số điện thoại..."
              className="h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] px-3.5 text-[14.5px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none"
            />

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full text-[14.5px] cursor-pointer"
            >
              {submitting ? 'Đang gửi...' : 'Gửi link đặt lại mật khẩu'}
            </button>

            <button
              type="button"
              onClick={() => {
                setView('login');
                setError(null);
                setInfoMsg(null);
              }}
              className="w-full text-center text-[13px] font-semibold text-[#4658CF] hover:underline cursor-pointer"
            >
              ← Quay lại đăng nhập
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
