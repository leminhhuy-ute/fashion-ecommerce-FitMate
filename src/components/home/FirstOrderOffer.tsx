import { useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

export function FirstOrderOffer({ vi }: { vi: boolean }) {
  const { user, setAppliedVoucher } = useApp();
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  if (user) return null;

  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = contact.trim();
    if (saving) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && !/^\+?\d{9,12}$/.test(value.replace(/\s/g, ''))) {
      setMessage(vi ? 'Nhập email hoặc số điện thoại hợp lệ.' : 'Enter a valid email or phone number.');
      return;
    }
    setMessage('');
    setSaving(true);
    try {
      const { voucherCode } = await api.subscribeNewsletter(value, 'home_offer');
      if (voucherCode) {
        setCode(voucherCode);
        setAppliedVoucher(voucherCode);
      }
      setContact('');
      setMessage(vi ? 'Đã đăng ký nhận ưu đãi.' : 'You’re subscribed.');
    } catch {
      setMessage(vi ? 'Chưa thể đăng ký. Vui lòng thử lại.' : 'Could not subscribe. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="rounded-xl border border-[#E6E8EF] px-4 py-3">
      <summary className="cursor-pointer text-sm font-bold">{vi ? 'Nhận ưu đãi từ FitMate' : 'Get FitMate offers'}</summary>
      {!code && (
        <form onSubmit={subscribe} className="mt-2 max-w-lg">
          <p className="text-xs text-[#596070]">
            {vi ? 'Đăng ký để nhận mã và thông báo ưu đãi qua thông tin bạn cung cấp.' : 'Sign up for offers using your email or phone number.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input aria-label={vi ? 'Email hoặc số điện thoại' : 'Email or phone number'} value={contact}
              onChange={(event) => setContact(event.target.value)}
              placeholder={vi ? 'Email hoặc số điện thoại' : 'Email or phone number'}
              className="min-w-0 flex-1 rounded-lg border border-[#D5DCF0] px-3 py-2 text-base" />
            <button type="submit" disabled={saving} className="btn-secondary">
              {saving ? (vi ? 'Đang gửi…' : 'Sending…') : (vi ? 'Đăng ký' : 'Subscribe')}
            </button>
          </div>
        </form>
      )}
      {message && <p role="status" className="mt-2 text-sm">{message} {code && <strong>{code}</strong>}</p>}
    </details>
  );
}
