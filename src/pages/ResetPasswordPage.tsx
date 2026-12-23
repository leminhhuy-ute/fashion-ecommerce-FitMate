import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

const inputClass =
  'mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] px-3.5 text-[14.5px] text-[#222637] focus:border-[#4658CF] focus:bg-white focus:outline-none';

/** Opened from the "forgot password" email. The token sits after "#", so it is never sent along with page requests. */
export function ResetPasswordPage() {
  const { openAuthModal } = useApp();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(token ? '' : 'Link này thiếu mã đặt lại mật khẩu. Bạn hãy mở lại link trong email.');
  const [done, setDone] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== repeat) {
      setError('Hai mật khẩu chưa giống nhau.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      setDone((await api.resetPassword(token, password)).message);
    } catch (err: any) {
      setError(err.message || 'Chưa đổi được mật khẩu. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[440px] px-4 py-14">
      <h1 className="font-heading text-[24px] font-extrabold text-[#141722]">Đặt lại mật khẩu</h1>
      {done ? (
        <div className="mt-5 space-y-4">
          <p role="status" className="text-[14.5px] text-[#222637]">{done}</p>
          <button type="button" onClick={() => openAuthModal('login')} className="btn-primary w-full text-[15px] cursor-pointer">
            Đăng nhập
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] font-medium text-red-700">{error}</p>
          )}
          <div>
            <label htmlFor="reset-pass" className="text-[13px] font-semibold text-[#222637]">Mật khẩu mới (tối thiểu 8 ký tự)</label>
            <input id="reset-pass" type="password" autoComplete="new-password" required minLength={8} value={password}
              onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="reset-repeat" className="text-[13px] font-semibold text-[#222637]">Nhập lại mật khẩu mới</label>
            <input id="reset-repeat" type="password" autoComplete="new-password" required minLength={8} value={repeat}
              onChange={(e) => setRepeat(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" disabled={submitting || !token} className="btn-primary w-full text-[15px] cursor-pointer">
            {submitting ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
          </button>
        </form>
      )}
    </div>
  );
}
