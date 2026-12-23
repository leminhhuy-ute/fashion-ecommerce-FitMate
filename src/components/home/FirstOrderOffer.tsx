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
    <section className="flex flex-wrap items-center justify-between gap-x-12 gap-y-4 px-5 py-8 text-[#141722] lg:px-[3vw]">
      <div>
        <h2 className="font-heading text-[21px] font-extrabold leading-tight tracking-tight">{vi ? 'Nhận ưu đãi từ FitMate' : 'Get FitMate offers'}</h2>
        <p className="mt-1 text-[15px] text-[#565E70]">
          {vi ? 'Đăng ký để nhận mã và thông báo ưu đãi qua thông tin bạn cung cấp.' : 'Sign up for offers using your email or phone number.'}
        </p>
      </div>
      <div className="w-full sm:w-[460px]">
        {!code && (
          <form onSubmit={subscribe} className="flex gap-2">
            <input
              aria-label={vi ? 'Email hoặc số điện thoại' : 'Email or phone number'}
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              placeholder={vi ? 'Email hoặc số điện thoại' : 'Email or phone number'}
              className="h-12 min-w-0 flex-1 rounded-full border border-[#AEB6CB] px-5 text-base"
            />
            <button type="submit" disabled={saving} data-snow className="h-12 shrink-0 cursor-pointer rounded-full bg-[#141722] px-6 text-[15px] font-bold text-white transition-colors hover:bg-[#2F45C5] disabled:opacity-60">
              {saving ? (vi ? 'Đang gửi…' : 'Sending…') : vi ? 'Đăng ký' : 'Subscribe'}
            </button>
          </form>
        )}
        {message && (
          <p role="status" className="mt-2 text-[15px]">
            {message} {code && <strong>{code}</strong>}
          </p>
        )}
      </div>
    </section>
  );
}
