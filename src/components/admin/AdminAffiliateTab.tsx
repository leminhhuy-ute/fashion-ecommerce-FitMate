import React, { useCallback, useEffect, useState } from 'react';
import { api, formatDateVi, formatVnd } from '../../lib/api';
import { CATEGORY_NAMES, COMMISSION_STATUS, formatPct, PAYOUT_STATUS } from '../../lib/affiliate';
import {
  Badge, Button, ConfirmDialog, EmptyState, errorText, Field, FilterTabs, inputClass, Loading, Modal, PageHead, Pager, Panel, usePaged,
  type BadgeTone, type ConfirmRequest, type Notify,
} from './adminUi';
import type { AdminAffiliateView, AffiliatePartner, AffiliateSettings, Product } from '../../types';

type Partner = AdminAffiliateView['partners'][number];

const PARTNER_STATUS: Record<AffiliatePartner['status'], { label: string; tone: BadgeTone }> = {
  pending: { label: 'Chờ duyệt', tone: 'amber' },
  active: { label: 'Đang hoạt động', tone: 'green' },
  paused: { label: 'Tạm dừng', tone: 'neutral' },
  rejected: { label: 'Đã từ chối', tone: 'red' },
};

const digits = (value: string, length: number) => value.replace(/\D/g, '').slice(0, length);

type Rates = AffiliateSettings['rates'];
const CATEGORIES = Object.keys(CATEGORY_NAMES) as Array<keyof Rates>;
const decimal = (value: string) => value.replace(/[^\d.,]/g, '').slice(0, 5);
const toNumber = (value: string) => (value.trim() ? Number(value.replace(',', '.')) : NaN);
const toText = (value: number) => String(value).replace('.', ',');

function SettingsForm({ settings, onClose, save }: {
  settings: AffiliateSettings; onClose: () => void; save: (body: Omit<AffiliateSettings, 'xtra'>) => Promise<boolean>;
}) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [rates, setRates] = useState(() => Object.fromEntries(CATEGORIES.map((key) => [key, toText(settings.rates[key])])) as Record<keyof Rates, string>);
  const [maxPerOrder, setMaxPerOrder] = useState(String(settings.maxPerOrder));
  const [holdDays, setHoldDays] = useState(String(settings.holdDays));
  const [minPayout, setMinPayout] = useState(String(settings.minPayout));
  const [busy, setBusy] = useState(false);
  const valid = CATEGORIES.every((key) => toNumber(rates[key]) <= 50);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const numbers = Object.fromEntries(CATEGORIES.map((key) => [key, toNumber(rates[key])])) as Rates;
    if (await save({ enabled, rates: numbers, maxPerOrder: Number(maxPerOrder), holdDays: Number(holdDays), minPayout: Number(minPayout) })) onClose();
    else setBusy(false);
  };
  return (
    <Modal title="Cài đặt chương trình" onClose={onClose} locked
      footer={<><Button onClick={onClose}>Quay lại</Button><Button tone="primary" type="submit" form="affiliate-settings" busy={busy} disabled={!valid}>Lưu cài đặt</Button></>}>
      <form id="affiliate-settings" onSubmit={submit} className="space-y-4">
        <label className="flex cursor-pointer items-start gap-3 text-[15px]">
          <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="mt-0.5 h-5 w-5 accent-[#2F45C5]" />
          <span>Chương trình đang chạy<span className="block text-[13px] text-[#5C6274]">Khi tắt, không nhận đăng ký mới và đơn mới không tính hoa hồng. Hoa hồng đã có vẫn giữ.</span></span>
        </label>
        <fieldset>
          <legend className="text-[14px] font-semibold">Hoa hồng theo ngành hàng (%)</legend>
          <p className="text-[13px] text-[#5C6274]">Từ 0 đến 50. Chỉ áp dụng cho đơn đặt sau khi lưu.</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {CATEGORIES.map((key) => (
              <Field key={key} label={CATEGORY_NAMES[key]}>{(props) => <input {...props} required inputMode="decimal" value={rates[key]} onChange={(event) => setRates({ ...rates, [key]: decimal(event.target.value) })} className={`${inputClass} price-num`} />}</Field>
            ))}
          </div>
        </fieldset>
        <Field label="Hoa hồng tối đa mỗi đơn (đồng)" hint="Đặt 0 nếu không giới hạn">{(props) => <input {...props} required inputMode="numeric" value={maxPerOrder} onChange={(event) => setMaxPerOrder(digits(event.target.value, 8))} className={`${inputClass} price-num`} />}</Field>
        <Field label="Số ngày chờ kể từ ngày đặt" hint="Nên để 15 ngày, bằng thời hạn đổi trả. Đặt 0 khi muốn thử rút tiền ngay lúc báo cáo.">{(props) => <input {...props} required inputMode="numeric" value={holdDays} onChange={(event) => setHoldDays(digits(event.target.value, 2))} className={`${inputClass} price-num`} />}</Field>
        <Field label="Rút tối thiểu (đồng)">{(props) => <input {...props} required inputMode="numeric" value={minPayout} onChange={(event) => setMinPayout(digits(event.target.value, 8))} className={`${inputClass} price-num`} />}</Field>
      </form>
    </Modal>
  );
}

/** Extra commission on chosen products, on top of the rate of their group. */
function XtraPanel({ settings, products, save }: { settings: AffiliateSettings; products: Product[]; save: (productId: string, pct: number, message: string) => Promise<boolean> }) {
  const [adding, setAdding] = useState(false);
  const [productId, setProductId] = useState('');
  const [pct, setPct] = useState('5');
  const [busy, setBusy] = useState(false);
  const chosen = products.filter((product) => settings.xtra[product.id]);
  const rest = products.filter((product) => !settings.xtra[product.id] && !product.discontinued).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const value = toNumber(pct);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    if (await save(productId, value, 'Đã thêm hoa hồng Xtra.')) {
      setAdding(false);
      setProductId('');
    }
    setBusy(false);
  };
  return (
    <Panel title="Hoa hồng Xtra" hint="Cộng thêm cho những sản phẩm bạn muốn đẩy, trên mức của ngành hàng."
      action={!adding && <Button onClick={() => setAdding(true)}>Thêm sản phẩm</Button>}>
      {adding && (
        <form onSubmit={submit} className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_120px_auto]">
          <Field label="Sản phẩm">{(props) => (
            <select {...props} required value={productId} onChange={(event) => setProductId(event.target.value)} className={inputClass}>
              <option value="">Chọn sản phẩm</option>
              {rest.map((product) => <option key={product.id} value={product.id}>{product.name} ({product.sku})</option>)}
            </select>
          )}</Field>
          <Field label="Cộng thêm (%)">{(props) => <input {...props} required inputMode="decimal" value={pct} onChange={(event) => setPct(decimal(event.target.value))} className={`${inputClass} price-num`} />}</Field>
          <div className="flex gap-2"><Button tone="primary" type="submit" busy={busy} disabled={!(value > 0 && value <= 50)}>Thêm</Button><Button onClick={() => setAdding(false)}>Quay lại</Button></div>
        </form>
      )}
      {chosen.length ? (
        <ul className="divide-y divide-[#EEF0F4] text-[14.5px]">
          {chosen.map((product) => (
            <li key={product.id} className="flex items-center gap-3 py-2.5">
              <img src={product.image} alt="" className="h-12 w-10 shrink-0 rounded-md object-cover" />
              <p className="min-w-0 flex-1"><strong>{product.name}</strong><span className="price-num block text-[#5C6274]">{formatPct(settings.rates[product.category])} + {formatPct(settings.xtra[product.id])} Xtra</span></p>
              <Button onClick={() => save(product.id, 0, 'Đã bỏ hoa hồng Xtra.')} aria-label={`Bỏ Xtra của ${product.name}`}>Bỏ</Button>
            </li>
          ))}
        </ul>
      ) : !adding && <p className="text-[14.5px] text-[#5C6274]">Chưa có sản phẩm nào được cộng thêm.</p>}
    </Panel>
  );
}

export function AdminAffiliateTab({ products, notify, onChange }: { products: Product[]; notify: Notify; onChange: () => void }) {
  const [view, setView] = useState<AdminAffiliateView | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<'all' | AffiliatePartner['status']>('all');
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const load = useCallback(async () => {
    try {
      setView(await api.getAdminAffiliate());
      setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const partners = (view?.partners || []).filter((partner) => filter === 'all' || partner.status === filter);
  const partnerPage = usePaged(partners, 10, filter);
  const orderPage = usePaged(view?.orders || [], 10, '');

  /** Applies a change and shows its result. Throws, so a confirm dialog stays open when the change fails. */
  const apply = async (work: Promise<AdminAffiliateView>, message: string) => {
    setView(await work);
    onChange();
    notify(message);
  };
  const save = async (work: Promise<AdminAffiliateView>, message: string) => {
    try {
      await apply(work, message);
      return true;
    } catch (error) {
      notify(errorText(error, 'Chưa lưu được. Vui lòng thử lại.'), 'warning');
      return false;
    }
  };

  if (!view) {
    return failed ? <EmptyState title="Chưa tải được dữ liệu tiếp thị" action={<Button onClick={load}>Thử lại</Button>} /> : <Loading />;
  }
  const { settings, payouts, orders } = view;
  const waiting = payouts.filter((payout) => payout.status === 'requested');
  const done = payouts.filter((payout) => payout.status !== 'requested');
  const count = (status: AffiliatePartner['status']) => view.partners.filter((partner) => partner.status === status).length;
  const sum = (key: 'revenue' | 'pending' | 'available' | 'requested' | 'paid') => view.partners.reduce((total, partner) => total + partner.summary[key], 0);

  const setStatus = (partner: Partner, status: 'active' | 'paused', message: string) =>
    save(api.updateAdminAffiliatePartner(partner.id, { status }), message);
  const reject = (partner: Partner) => setConfirm({
    title: `Từ chối ${partner.name}?`, body: 'Khách thấy lý do bên dưới và có thể sửa rồi gửi lại đăng ký.', confirmLabel: 'Từ chối', danger: true,
    reasonLabel: 'Lý do', action: (note) => apply(api.updateAdminAffiliatePartner(partner.id, { status: 'rejected', note }), `Đã từ chối ${partner.name}.`),
  });
  const pay = (payout: AdminAffiliateView['payouts'][number]) => setConfirm({
    title: `Đã chuyển ${formatVnd(payout.net)}?`,
    body: <>Trang này không tự chuyển tiền. Hãy chuyển đến {payout.bank.bankName}, số <strong className="price-num">{payout.bank.accountNo}</strong>, {payout.bank.accountName}, rồi nhập mã giao dịch.{payout.tax > 0 && ` Số này đã trừ ${formatVnd(payout.tax)} thuế thu nhập cá nhân.`}</>,
    confirmLabel: 'Đã chuyển tiền', reasonLabel: 'Mã giao dịch chuyển khoản',
    action: (note) => apply(api.resolveAdminAffiliatePayout(payout.id, { decision: 'paid', note }), 'Đã ghi nhận chuyển tiền.'),
  });
  const refuse = (payout: AdminAffiliateView['payouts'][number]) => setConfirm({
    title: 'Từ chối yêu cầu rút tiền?', body: `${formatVnd(payout.amount)} sẽ trở lại phần rút được của ${payout.partnerName}.`, confirmLabel: 'Từ chối', danger: true,
    reasonLabel: 'Lý do', action: (note) => apply(api.resolveAdminAffiliatePayout(payout.id, { decision: 'rejected', note }), 'Đã từ chối yêu cầu rút tiền.'),
  });

  return (
    <div className="space-y-4">
      <PageHead title="Tiếp thị liên kết"
        hint={`${settings.enabled ? 'Đang chạy' : 'Đang tạm dừng'}. ${CATEGORIES.map((key) => `${CATEGORY_NAMES[key]} ${formatPct(settings.rates[key])}`).join(', ')}${settings.maxPerOrder > 0 ? `, tối đa ${formatVnd(settings.maxPerOrder)} mỗi đơn` : ''}. Chờ ${settings.holdDays} ngày kể từ ngày đặt, rút từ ${formatVnd(settings.minPayout)}.`}>
        <Button onClick={() => setEditing(true)}>Cài đặt chương trình</Button>
      </PageHead>

      <Panel>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            ['Tiền hàng bán qua link', sum('revenue')],
            ['Hoa hồng đang chờ xử lý', sum('pending')],
            ['Còn phải trả', sum('available') + sum('requested')],
            ['Đã trả', sum('paid')],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13.5px] text-[#5C6274]">{label}</dt>
              <dd className="price-num font-heading text-[20px] font-bold">{formatVnd(value as number)}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      {waiting.length > 0 && (
        <Panel title={`Chờ chuyển tiền (${waiting.length})`}>
          <ul className="divide-y divide-[#EEF0F4]">
            {waiting.map((payout) => (
              <li key={payout.id} className="flex flex-col gap-3 py-3 text-[14.5px] sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p><strong className="price-num">{formatVnd(payout.net)}</strong> cho {payout.partnerName}{payout.tax > 0 && <span className="price-num text-[#5C6274]"> ({formatVnd(payout.amount)} trừ thuế {formatVnd(payout.tax)})</span>}</p>
                  <p className="text-[#5C6274]">{payout.bank.bankName}, số <span className="price-num">{payout.bank.accountNo}</span>, {payout.bank.accountName}. {payout.orderCount} đơn, gửi {formatDateVi(payout.createdAt)}</p>
                </div>
                <div className="flex gap-2"><Button onClick={() => refuse(payout)}>Từ chối</Button><Button tone="primary" onClick={() => pay(payout)}>Ghi nhận đã chuyển</Button></div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <XtraPanel settings={settings} products={products} save={(id, pct, message) => save(api.setAdminAffiliateXtra(id, pct), message)} />

      <FilterTabs label="Lọc đối tác" value={filter} onChange={setFilter} options={[
        { key: 'all', label: 'Tất cả đối tác', count: view.partners.length },
        ...(Object.keys(PARTNER_STATUS) as AffiliatePartner['status'][]).map((key) => ({ key, label: PARTNER_STATUS[key].label, count: count(key) })),
      ]} />
      {!partners.length && <EmptyState title={filter === 'all' ? 'Chưa có ai đăng ký' : 'Không có đối tác nào ở nhóm này'}>{filter === 'all' && 'Khách hàng đăng ký ở trang Tiếp thị liên kết, có đường dẫn ở cuối trang và trong Tài khoản.'}</EmptyState>}
      {partners.length > 0 && (
        <ul className="divide-y divide-[#E6E8EF] rounded-xl border border-[#E1E4EC] bg-white">
          {partnerPage.visible.map((partner) => (
            <li key={partner.id} className="flex flex-col gap-3 p-4 text-[14.5px] lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2"><strong>{partner.name}</strong> <Badge tone={PARTNER_STATUS[partner.status].tone}>{PARTNER_STATUS[partner.status].label}</Badge></p>
                <p className="break-words text-[#5C6274]">{partner.phone}, {partner.email}</p>
                <p className="break-words text-[#5C6274]">Kênh chia sẻ: {partner.channel}</p>
              </div>
              {partner.status !== 'pending' && partner.status !== 'rejected' && (
                <div className="price-num lg:w-[290px]">
                  <p>Mã {partner.code}</p>
                  <p className="text-[#5C6274]">{partner.summary.clicks} lượt bấm, {partner.summary.orders} đơn, {formatVnd(partner.summary.revenue)}</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {partner.status === 'pending' && <Button onClick={() => reject(partner)}>Từ chối</Button>}
                {partner.status === 'pending' && <Button tone="primary" onClick={() => setStatus(partner, 'active', `Đã duyệt ${partner.name}.`)}>Duyệt</Button>}
                {partner.status === 'rejected' && <Button onClick={() => setStatus(partner, 'active', `Đã duyệt ${partner.name}.`)}>Duyệt lại</Button>}
                {partner.status === 'active' && <Button onClick={() => setStatus(partner, 'paused', `Đã tạm dừng ${partner.name}.`)}>Tạm dừng</Button>}
                {partner.status === 'paused' && <Button onClick={() => setStatus(partner, 'active', `${partner.name} đã hoạt động lại.`)}>Mở lại</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={partnerPage.page} pages={partnerPage.pages} onChange={partnerPage.setPage} />

      {orders.length > 0 && (
        <Panel title="Đơn hàng qua link">
          <ul className="divide-y divide-[#EEF0F4] text-[14.5px]">
            {orderPage.visible.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                <div className="min-w-0 flex-1 basis-[230px]"><strong>{order.id}</strong> <span className="text-[#5C6274]">qua {order.partnerName}, {formatDateVi(order.createdAt)}</span></div>
                <p className="price-num"><strong>{formatVnd(order.commission)}</strong> <span className="text-[#5C6274]">({order.direct ? 'trực tiếp' : 'gián tiếp'}, đơn {formatVnd(order.base)})</span></p>
                <div className="sm:w-[160px] sm:text-right"><Badge tone={COMMISSION_STATUS[order.status].tone}>{COMMISSION_STATUS[order.status].label}</Badge></div>
              </li>
            ))}
          </ul>
          <Pager page={orderPage.page} pages={orderPage.pages} onChange={orderPage.setPage} />
        </Panel>
      )}

      {done.length > 0 && (
        <Panel title="Các lần rút tiền đã xử lý">
          <ul className="max-h-[320px] divide-y divide-[#EEF0F4] overflow-y-auto text-[14.5px]">
            {done.map((payout) => (
              <li key={payout.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="min-w-0 flex-1 basis-[230px]"><strong className="price-num">{formatVnd(payout.net)}</strong> cho {payout.partnerName}<span className="block text-[#5C6274]">{payout.status === 'paid' ? 'Mã giao dịch' : 'Lý do'}: {payout.note}. {payout.resolvedBy}, {formatDateVi(payout.resolvedAt || payout.createdAt)}</span></span>
                <Badge tone={PAYOUT_STATUS[payout.status].tone}>{PAYOUT_STATUS[payout.status].label}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {editing && <SettingsForm settings={settings} onClose={() => setEditing(false)} save={(body) => save(api.updateAdminAffiliateSettings(body), 'Đã lưu cài đặt chương trình.')} />}
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </div>
  );
}
