import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, formatVnd } from '../lib/api';
import { CATEGORY_NAMES, formatPct } from '../lib/affiliate';
import { useApp } from '../context/AppContext';
import { Button, EmptyState, errorText, Field, inputClass, Loading } from '../components/admin/adminUi';
import { BankFields, EMPTY_BANK, Payments, card, type RunAffiliate } from '../components/affiliate/Payments';
import { Overview, Report } from '../components/affiliate/Reports';
import { CustomLink, ProductOffers } from '../components/affiliate/Offers';
import type { AffiliateSettings, AffiliateView, Product } from '../types';

const TABS = [
  { key: 'overview', label: 'Tổng quan' },
  { key: 'products', label: 'Hoa hồng sản phẩm' },
  { key: 'link', label: 'Link tùy chỉnh' },
  { key: 'report', label: 'Báo cáo đơn hàng' },
  { key: 'payment', label: 'Thanh toán' },
] as const;

function Terms({ settings }: { settings: AffiliateSettings }) {
  return (
    <section className={card}>
      <h2 className="font-heading text-[18px] font-extrabold">Cách tính hoa hồng</h2>
      <div className="mt-3 grid gap-6 md:grid-cols-[260px_1fr]">
        <table className="h-fit w-full text-[14.5px]">
          <caption className="sr-only">Tỷ lệ hoa hồng theo ngành hàng</caption>
          <tbody className="divide-y divide-[#EAECF0]">
            {(Object.keys(settings.rates) as Array<Product['category']>).map((key) => (
              <tr key={key}><th scope="row" className="py-2 text-left font-medium">{CATEGORY_NAMES[key]}</th><td className="price-num py-2 text-right font-bold">{formatPct(settings.rates[key])}</td></tr>
            ))}
          </tbody>
        </table>
        <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] text-[#414757]">
          <li>Đơn được tính khi người mua đặt trong vòng 7 ngày sau khi bấm link. Nếu họ bấm link của nhiều người, link bấm sau cùng được tính.</li>
          <li>Người mua chọn sản phẩm khác với sản phẩm trong link, bạn vẫn có hoa hồng.</li>
          <li>Hoa hồng tính trên tiền hàng sau giảm giá, không gồm phí giao và phí gói quà{settings.maxPerOrder > 0 && `, tối đa ${formatVnd(settings.maxPerOrder)} mỗi đơn`}. Sản phẩm có nhãn Xtra được cộng thêm.</li>
          <li>Rút được khi đơn đã giao xong{settings.holdDays > 0 && ` và qua ${settings.holdDays} ngày kể từ ngày đặt`}. Đơn hủy hoặc hoàn hàng không được tính.</li>
          <li>Lần rút từ 250.000đ được khấu trừ 10% thuế thu nhập cá nhân.</li>
          <li>Không tính khi bạn tự mua qua link của mình, hoặc khi đơn đã dùng mã giới thiệu bạn bè.</li>
          <li>Khi đăng link, hãy ghi rõ đó là link tiếp thị.</li>
        </ul>
      </div>
    </section>
  );
}

function JoinForm({ view, run, busy }: { view: AffiliateView; run: RunAffiliate; busy: boolean }) {
  const [channel, setChannel] = useState(view.partner?.channel || '');
  const [bank, setBank] = useState(view.partner?.bank || EMPTY_BANK);
  const [acceptTerms, setAcceptTerms] = useState(false);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => api.joinAffiliate({ channel, bank, acceptTerms }), 'Đã gửi đăng ký. FitMate sẽ xem và báo lại cho bạn.');
      }}
      className={`${card} space-y-5`}
    >
      <h2 className="font-heading text-[18px] font-extrabold">Đăng ký tham gia</h2>
      {view.partner?.status === 'rejected' && (
        <p role="status" className="rounded-xl bg-[#FDE4E1] px-4 py-3 text-[14.5px] text-[#912018]">Lần đăng ký trước chưa được duyệt: {view.partner.note}. Bạn có thể sửa và gửi lại.</p>
      )}
      <Field label="Bạn sẽ chia sẻ link ở đâu?" hint="Ví dụ: đường dẫn trang TikTok, Facebook hoặc tên nhóm của bạn">
        {(props) => <input {...props} required minLength={3} maxLength={200} value={channel} onChange={(event) => setChannel(event.target.value)} className={inputClass} />}
      </Field>
      <BankFields bank={bank} onChange={setBank} />
      <label className="flex cursor-pointer items-start gap-3 text-[14.5px]">
        <input type="checkbox" required checked={acceptTerms} onChange={(event) => setAcceptTerms(event.target.checked)} className="mt-0.5 h-5 w-5 accent-[#2F45C5]" />
        Tôi đồng ý với cách tính hoa hồng và quy định ở trên
      </label>
      <button type="submit" disabled={busy} className="btn-primary cursor-pointer text-[14px]">Gửi đăng ký</button>
    </form>
  );
}

/** The affiliate programme: terms and sign-up for everyone, and the partner's own tools once approved. */
export function AffiliatePage() {
  const { user, openAuthModal, notify, refreshProductsAndCloset } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((entry) => entry.key === params.get('tab'))?.key || 'overview';
  const [view, setView] = useState<AffiliateView | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try { setView(await api.getAffiliate()); } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load, user?.id]);
  // Just approved: the rest of the shop learns the partner's code too
  const code = view?.partner?.status === 'active' && view.settings.enabled ? view.partner.code : undefined;
  useEffect(() => { if (user && code && user.affiliateCode !== code) refreshProductsAndCloset(); }, [user, code, refreshProductsAndCloset]);

  const run: RunAffiliate = async (work, message) => {
    setBusy(true);
    try {
      setView(await work());
      notify(message);
      return true;
    } catch (error) {
      notify(errorText(error, 'Chưa thực hiện được. Vui lòng thử lại.'), 'warning');
      return false;
    } finally { setBusy(false); }
  };

  const content = () => {
    if (failed) return <EmptyState title="Chưa tải được dữ liệu" action={<Button onClick={load}>Thử lại</Button>} />;
    if (!view) return <Loading />;
    const { settings, partner } = view;
    if (partner && partner.status !== 'pending' && partner.status !== 'rejected') {
      return (
        <>
          {(partner.status === 'paused' || !settings.enabled) && (
            <p role="status" className="rounded-2xl bg-[#FEF0C7] px-5 py-4 text-[14.5px] text-[#4A2F07]">
              {settings.enabled ? `Tài khoản tiếp thị của bạn đang tạm dừng${partner.note ? `: ${partner.note}` : ''}.` : 'Chương trình đang tạm dừng.'} Đơn mới qua link chưa được tính hoa hồng, hoa hồng đã có vẫn được giữ.
            </p>
          )}
          <nav aria-label="Tiếp thị liên kết" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-[#E5E7EB] px-4 sm:mx-0 sm:px-0">
            {TABS.map((entry) => (
              <button key={entry.key} type="button" aria-current={tab === entry.key ? 'page' : undefined}
                onClick={() => setParams({ tab: entry.key }, { replace: true })}
                className={`min-h-11 shrink-0 cursor-pointer border-b-2 px-3 text-[14.5px] font-bold ${tab === entry.key ? 'border-[#2F45C5] text-[#2F45C5]' : 'border-transparent text-[#596070] hover:text-[#141722]'}`}>
                {entry.label}
              </button>
            ))}
          </nav>
          {tab === 'overview' && <><Overview view={view} /><Terms settings={settings} /></>}
          {tab === 'products' && <ProductOffers settings={settings} code={partner.code} />}
          {tab === 'link' && <CustomLink code={partner.code} />}
          {tab === 'report' && <Report view={view} />}
          {tab === 'payment' && <Payments view={view} run={run} busy={busy} />}
        </>
      );
    }
    return (
      <>
        <Terms settings={settings} />
        {partner?.status === 'pending' ? (
          <EmptyState title="Đăng ký của bạn đang chờ duyệt">FitMate sẽ báo trong mục Thông báo khi có kết quả. Sau khi được duyệt, bạn lấy link ngay tại trang này.</EmptyState>
        ) : !settings.enabled ? (
          <EmptyState title="Chương trình đang tạm dừng nhận đăng ký">Vui lòng quay lại sau.</EmptyState>
        ) : !user ? (
          <EmptyState title="Đăng nhập để tham gia" action={(
            <div className="flex justify-center gap-3">
              <Button tone="primary" onClick={() => openAuthModal('login')}>Đăng nhập</Button>
              <Button onClick={() => openAuthModal('register')}>Tạo tài khoản</Button>
            </div>
          )} />
        ) : user.role !== 'member' ? (
          <EmptyState title="Chương trình dành cho khách hàng">Tài khoản nhân viên và quản trị viên không tham gia được.</EmptyState>
        ) : <JoinForm view={view} run={run} busy={busy} />}
      </>
    );
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-6 px-4 py-8 text-[#141722] sm:px-6">
      <header>
        <h1 className="font-heading text-[28px] font-extrabold leading-tight sm:text-[34px]">Tiếp thị liên kết FitMate</h1>
        <p className="mt-1 max-w-[65ch] text-[15px] text-[#596070]">Lấy link sản phẩm, chia sẻ cho mọi người và nhận hoa hồng khi có người mua qua link của bạn.</p>
      </header>
      {content()}
    </div>
  );
}
