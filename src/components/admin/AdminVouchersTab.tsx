import React, { useState } from 'react';
import { Plus, Sparkles, X } from 'lucide-react';
import { api, formatDateVi, formatVnd } from '../../lib/api';
import type { FlashSaleConfig, Voucher, VoucherDraft } from '../../types';
import { Badge, Button, ConfirmDialog, EmptyState, Field, Modal, PageHead, Panel, errorText, matchesSearch, searchWords, inputClass, type ConfirmRequest } from './adminUi';
import { isSoldOut, type AdminData } from './adminData';

const FLASH_LIMIT = 8;

/** datetime-local works in the browser's own time zone, without the zone in the text. */
const toLocalInput = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function FlashSale({ data }: { data: AdminData }) {
  const { products, analytics, notify, reload } = data;
  const saved = analytics.flashSaleConfig as FlashSaleConfig | null;
  const live = Boolean(saved?.enabled && Date.parse(saved.endsAt) > Date.now() && saved.productIds.length);
  const scheduled = live && Date.parse(saved!.startsAt || '') > Date.now();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [pct, setPct] = useState('');
  const [ids, setIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const open = () => {
    setStartsAt(scheduled ? toLocalInput(saved!.startsAt!) : '');
    setTitle(saved?.title || 'Ưu đãi giờ vàng');
    setEndsAt(toLocalInput(saved && Date.parse(saved.endsAt) > Date.now() ? saved.endsAt : new Date(Date.now() + 24 * 3600_000).toISOString()));
    setPct(saved?.discountPct ? String(saved.discountPct) : '10');
    setIds(saved?.productIds || []);
    setSearch('');
    setEditing(true);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!(Date.parse(endsAt) > Date.now())) return notify('Giờ kết thúc phải ở sau lúc này.', 'warning');
    if (startsAt && Date.parse(startsAt) >= Date.parse(endsAt)) return notify('Giờ bắt đầu phải trước giờ kết thúc.', 'warning');
    if (!ids.length) return notify('Hãy chọn ít nhất một sản phẩm.', 'warning');
    setBusy(true);
    try {
      await api.updateAdminFlashSale({ enabled: true, title: title.trim(), startsAt: startsAt ? new Date(startsAt).toISOString() : null, endsAt: new Date(endsAt).toISOString(), discountPct: Number(pct), productIds: ids });
      await reload();
      notify(Date.parse(startsAt) > Date.now() ? 'Đã hẹn giờ. Đến giờ, giá tự giảm.' : 'Đợt giảm giá đang chạy trên trang chủ.');
      setEditing(false);
    } catch (error) {
      notify(errorText(error, 'Chưa lưu được đợt giảm giá.'), 'warning');
    } finally { setBusy(false); }
  };

  const words = searchWords(search);
  const found = words.length
    ? products.filter((product) => !product.discontinued && !isSoldOut(product) && !ids.includes(product.id) && matchesSearch(`${product.name} ${product.sku}`, words)).slice(0, 6)
    : [];
  const chosen = (list: string[]) => list.flatMap((id) => products.find((product) => product.id === id) || []);

  return (
    <Panel title="Giảm giá theo giờ" hint="Các sản phẩm được chọn giảm giá thật khi thanh toán và nằm trong khung đếm ngược ở trang chủ."
      action={<div className="flex flex-wrap gap-2">
        {live && <Button onClick={() => setConfirm({
          title: scheduled ? 'Hủy đợt đã hẹn?' : 'Dừng đợt giảm giá?', body: scheduled ? 'Đợt này sẽ không chạy nữa. Giá đang bán giữ nguyên.' : 'Giá trở lại như cũ ngay. Đơn đã đặt vẫn giữ giá giảm.', confirmLabel: scheduled ? 'Hủy đợt này' : 'Dừng giảm giá', danger: true,
          action: async () => { await api.updateAdminFlashSale({ ...saved, enabled: false }); await reload(); notify('Đã dừng đợt giảm giá.'); },
        })}>{scheduled ? 'Hủy hẹn' : 'Dừng'}</Button>}
        <Button tone={live ? 'secondary' : 'primary'} onClick={open}>{live ? 'Sửa' : 'Mở đợt giảm giá'}</Button>
      </div>}>
      {live && saved ? (
        <div className="space-y-3 text-[14.5px]">
          <p><Badge tone={scheduled ? 'blue' : 'green'}>{scheduled ? 'Đã hẹn giờ' : 'Đang chạy'}</Badge> <strong className="ml-1">{saved.title}</strong>, {saved.discountPct ? `giảm ${saved.discountPct}%` : 'giữ giá đang bán'}{scheduled ? `, từ ${formatDateVi(saved.startsAt!)}` : ''}, đến {formatDateVi(saved.endsAt)}</p>
          <ul className="flex flex-wrap gap-2">{chosen(saved.productIds).map((product) => <li key={product.id}><img src={product.image} alt={product.name} title={product.name} className="h-18 w-14 rounded-md bg-[#F1F3F7] object-cover" /></li>)}</ul>
        </div>
      ) : <p className="text-[14.5px] text-[#5C6274]">Hiện không có đợt giảm giá nào.</p>}

      {editing && (
        <Modal title="Giảm giá theo giờ" wide locked onClose={() => setEditing(false)}
          footer={<><Button onClick={() => setEditing(false)}>Quay lại</Button><Button tone="primary" type="submit" form="flash-form" busy={busy}>{Date.parse(startsAt) > Date.now() ? 'Hẹn giờ chạy' : 'Chạy trên trang chủ'}</Button></>}>
          <form id="flash-form" onSubmit={save} className="space-y-4">
            <Field label="Tên đợt giảm giá">{(props) => <input {...props} required minLength={3} maxLength={60} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} />}</Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Giảm bao nhiêu phần trăm" hint="Từ 1 đến 70, tính trên giá đang bán">{(props) => <input {...props} required type="number" min={1} max={70} value={pct} onChange={(event) => setPct(event.target.value)} className={inputClass} />}</Field>
              <Field label="Bắt đầu lúc" hint="Để trống thì chạy ngay">{(props) => <input {...props} type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className={inputClass} />}</Field>
              <Field label="Kết thúc lúc">{(props) => <input {...props} required type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className={inputClass} />}</Field>
            </div>
            <Field label={`Thêm sản phẩm (${ids.length}/${FLASH_LIMIT})`}>{(props) => <input {...props} type="search" disabled={ids.length >= FLASH_LIMIT} placeholder="Gõ tên hoặc mã sản phẩm" value={search} onChange={(event) => setSearch(event.target.value)} className={inputClass} />}</Field>
            {words.length > 0 && (
              <ul className="divide-y divide-[#EEF0F4] rounded-lg border border-[#E1E4EC]">
                {found.map((product) => (
                  <li key={product.id}>
                    <button type="button" onClick={() => { setIds([...ids, product.id]); setSearch(''); }} className="flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left text-[14.5px] font-medium hover:bg-[#F7F8FC] cursor-pointer">
                      <img src={product.image} alt="" className="h-11 w-9 rounded object-cover" /><span className="flex-1">{product.name}</span><span className="price-num">{formatVnd(product.price)}</span><Plus className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
                {!found.length && <li className="px-3 py-3 text-[14.5px] text-[#5C6274]">Không có sản phẩm còn hàng nào khớp.</li>}
              </ul>
            )}
            <ul className="space-y-2">
              {chosen(ids).map((product) => (
                <li key={product.id} className="flex items-center gap-3 rounded-lg bg-[#F7F8FC] p-2 text-[14.5px]">
                  <img src={product.image} alt="" className="h-14 w-11 rounded object-cover" />
                  <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{product.name}</span>
                    <span className="price-num"><s className="text-[#5C6274]">{formatVnd(product.price)}</s> còn <strong>{formatVnd(Math.max(1000, Math.round((product.price * (100 - (Number(pct) || 0))) / 100 / 1000) * 1000))}</strong></span></span>
                  <button type="button" aria-label={`Bỏ ${product.name}`} onClick={() => setIds(ids.filter((id) => id !== product.id))} className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#E6E8EF] cursor-pointer"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </form>
        </Modal>
      )}
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </Panel>
  );
}

function CreateVoucher({ data, onClose }: { data: AdminData; onClose: () => void }) {
  const { notify, reload } = data;
  const [code, setCode] = useState('');
  const [type, setType] = useState<Voucher['type']>('percent');
  const [value, setValue] = useState('10');
  const [minimum, setMinimum] = useState('299000');
  const [memberOnly, setMemberOnly] = useState(false);
  const [maxUses, setMaxUses] = useState('');
  const [expires, setExpires] = useState('');
  const [busy, setBusy] = useState(false);
  const [goal, setGoal] = useState('');
  const [draft, setDraft] = useState<VoucherDraft | null>(null);
  const [drafting, setDrafting] = useState(false);
  const askAssistant = async () => {
    setDrafting(true);
    try {
      const next = await api.draftVoucher(goal.trim());
      const { voucher } = next;
      setDraft(next);
      setCode(voucher.code);
      setType(voucher.type);
      setValue(voucher.type === 'freeship' ? '10' : String(voucher.value));
      setMinimum(voucher.minSubtotal ? String(voucher.minSubtotal) : '');
      setMemberOnly(voucher.memberOnly);
      setMaxUses(voucher.maxUses ? String(voucher.maxUses) : '');
      setExpires(voucher.expiresOn);
    } catch (error) { notify(errorText(error, 'Chưa soạn được mã. Vui lòng thử lại.'), 'warning'); }
    finally { setDrafting(false); }
  };
  const digits = (set: (text: string) => void) => (event: React.ChangeEvent<HTMLInputElement>) => set(event.target.value.replace(/\D/g, '').slice(0, 8));
  const amount = Number(value) || 0;
  const reward = type === 'freeship' ? 'được miễn phí giao hàng' : type === 'percent' ? `được giảm ${amount}%` : `được giảm ${formatVnd(amount)}`;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (type === 'percent' && (amount < 1 || amount > 100)) return notify('Mức giảm từ 1 đến 100%.', 'warning');
    if (type === 'fixed' && amount < 1000) return notify('Số tiền giảm từ 1.000đ.', 'warning');
    // The code works until the end of the chosen day
    const expiresAt = expires ? new Date(`${expires}T23:59:59`).toISOString() : undefined;
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) return notify('Ngày hết hạn đã qua.', 'warning');
    setBusy(true);
    try {
      await api.createAdminVoucher({ code, type, value: amount, minSubtotal: Number(minimum) || 0, memberOnly, maxUses: Number(maxUses) || undefined, expiresAt });
      await reload();
      notify(`Mã ${code} đã dùng được.`);
      onClose();
    } catch (error) {
      notify(errorText(error, 'Chưa tạo được mã.'), 'warning');
      setBusy(false);
    }
  };
  return (
    <Modal title="Tạo mã giảm giá" locked onClose={onClose}
      footer={<><Button onClick={onClose}>Quay lại</Button><Button tone="primary" type="submit" form="voucher-form" busy={busy} disabled={code.length < 3}>Tạo mã</Button></>}>
      <form className="mb-5 space-y-2 rounded-lg bg-[#F7F8FC] p-3" onSubmit={(event) => { event.preventDefault(); askAssistant(); }}>
        <Field label="Nhờ trợ lý AI soạn" hint="Viết mục đích và con số bạn muốn, phần còn lại trợ lý điền giúp.">{(props) => (
          <input {...props} value={goal} maxLength={300} placeholder="VD: khuyến mãi Tết, giảm 15% trong 10 ngày" onChange={(event) => setGoal(event.target.value)} className={inputClass} />
        )}</Field>
        <Button type="submit" busy={drafting} disabled={goal.trim().length < 3}>{!drafting && <Sparkles className="h-4 w-4" aria-hidden />} Điền giúp tôi</Button>
        {draft && <div role="status" className="space-y-1 text-[14px]">
          <p className="font-semibold">Đã điền bên dưới. Bạn kiểm tra rồi bấm Tạo mã.</p>
          {draft.warning && <p className="font-semibold text-[#B42318]">{draft.warning}</p>}
          {draft.notes.map((note) => <p key={note}>{note}</p>)}
        </div>}
      </form>
      <form id="voucher-form" onSubmit={submit} className="space-y-4">
        <Field label="Mã khách nhập" hint="Ít nhất 3 ký tự, chỉ gồm chữ không dấu và số. VD: TET2027">{(props) => <input {...props} value={code} maxLength={20} onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} className={inputClass} />}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Kiểu giảm">{(props) => (
            <select {...props} value={type} onChange={(event) => { const next = event.target.value as Voucher['type']; setType(next); setValue(next === 'fixed' ? '30000' : '10'); }} className={inputClass}>
              <option value="percent">Theo phần trăm</option><option value="fixed">Số tiền</option><option value="freeship">Miễn phí giao</option>
            </select>
          )}</Field>
          {type !== 'freeship' && <Field label={type === 'percent' ? 'Giảm (%)' : 'Giảm (đ)'}>{(props) => <input {...props} inputMode="numeric" value={type === 'fixed' && value ? amount.toLocaleString('vi-VN') : value} onChange={digits(setValue)} className={`${inputClass} price-num`} />}</Field>}
          <Field label="Cho đơn từ (đ)">{(props) => <input {...props} inputMode="numeric" value={minimum ? Number(minimum).toLocaleString('vi-VN') : ''} placeholder="0" onChange={digits(setMinimum)} className={`${inputClass} price-num`} />}</Field>
          <Field label="Số lượt dùng" hint="Để trống là không giới hạn">{(props) => <input {...props} inputMode="numeric" value={maxUses} onChange={digits(setMaxUses)} className={`${inputClass} price-num`} />}</Field>
          <Field label="Ngày hết hạn" hint="Để trống là không hết hạn">{(props) => <input {...props} type="date" value={expires} onChange={(event) => setExpires(event.target.value)} className={inputClass} />}</Field>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]"><input type="checkbox" checked={memberOnly} onChange={(event) => setMemberOnly(event.target.checked)} className="h-5 w-5 accent-[#2F45C5]" /> Chỉ khách có tài khoản dùng được</label>
        <p className="rounded-lg bg-[#F1F3F7] px-3 py-2.5 text-[14.5px]">
          {memberOnly ? 'Khách có tài khoản' : 'Khách'} nhập <strong>{code || '...'}</strong> {reward}{Number(minimum) > 0 && ` cho đơn từ ${formatVnd(Number(minimum))}`}.
        </p>
      </form>
    </Modal>
  );
}

export function AdminVouchersTab({ data }: { data: AdminData }) {
  const { analytics, notify, reload } = data;
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const vouchers = (analytics.vouchers || []) as Voucher[];
  const ended = (voucher: Voucher) => Boolean((voucher.expiresAt && Date.parse(voucher.expiresAt) <= Date.now()) || (voucher.maxUses && (voucher.usedCount || 0) >= voucher.maxUses));
  const toggle = async (voucher: Voucher) => {
    try {
      await api.updateAdminVoucher(voucher.id, { active: !voucher.active });
      await reload();
      notify(voucher.active ? `Đã tạm dừng mã ${voucher.code}.` : `Mã ${voucher.code} dùng lại được.`);
    } catch (error) { notify(errorText(error, 'Chưa đổi được mã này.'), 'warning'); }
  };
  return (
    <div className="space-y-5">
      <PageHead title="Khuyến mãi" />
      <FlashSale data={data} />
      <Panel title="Mã giảm giá" hint="Khách nhập mã ở bước thanh toán." action={<Button tone="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Tạo mã</Button>}>
        {!vouchers.length && <EmptyState title="Chưa có mã giảm giá nào" />}
        <ul className="divide-y divide-[#E6E8EF]">
          {vouchers.map((voucher) => (
            <li key={voucher.id} className="flex flex-col gap-3 py-4 text-[14.5px] first:pt-0 last:pb-0 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2"><strong className="font-heading text-[16px]">{voucher.code}</strong>
                  {ended(voucher) ? <Badge>Đã hết hạn hoặc hết lượt</Badge> : voucher.active ? <Badge tone="green">Đang dùng được</Badge> : <Badge>Tạm dừng</Badge>}
                  {voucher.memberOnly && <Badge tone="blue">Khách có tài khoản</Badge>}</p>
                <p className="mt-0.5">{voucher.title}. <span className="text-[#5C6274]">{voucher.description}</span></p>
                <p className="text-[13.5px] text-[#5C6274]">
                  Đã dùng {voucher.usedCount || 0}{voucher.maxUses ? `/${voucher.maxUses}` : ''} lượt{voucher.expiresAt ? `, hết hạn ${formatDateVi(voucher.expiresAt)}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => toggle(voucher)} disabled={ended(voucher)}>{voucher.active ? 'Tạm dừng' : 'Dùng lại'}</Button>
                <Button onClick={() => setConfirm({
                  title: `Xóa mã ${voucher.code}?`, body: 'Khách đang giữ mã này sẽ không dùng được nữa. Nếu chỉ muốn ngưng một thời gian, hãy bấm Tạm dừng.', confirmLabel: 'Xóa mã', danger: true,
                  action: async () => { await api.deleteAdminVoucher(voucher.id); await reload(); notify(`Đã xóa mã ${voucher.code}.`); },
                })}>Xóa</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      {creating && <CreateVoucher data={data} onClose={() => setCreating(false)} />}
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </div>
  );
}
