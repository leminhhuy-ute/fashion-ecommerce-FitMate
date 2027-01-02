import React, { useState } from 'react';
import { api } from '../../lib/api';
import { Button, Field, Modal, inputClass, matchesSearch, searchWords } from './adminUi';
import { dayText } from './KolChart';
import type { AdminKolView, KolCampaign, KolPlatform, KolPost, KolProfile, Product } from '../../types';

/** Sends a change. Answers false when it was refused; the reason is already on screen. */
export type Save = (work: Promise<AdminKolView>, message: string) => Promise<boolean>;

export const PLATFORM_NAMES: Record<KolPlatform, string> = { youtube: 'YouTube', tiktok: 'TikTok', facebook: 'Facebook', instagram: 'Instagram', other: 'Kênh khác' };
const digits = (value: string, length = 10) => value.replace(/\D/g, '').slice(0, length);
/** Shows 1500000 as 1.500.000 while it is typed. */
const grouped = (value: string) => (value ? Number(value).toLocaleString('vi-VN') : '');

function FormModal({ title, subtitle, submitLabel, onClose, onSubmit, children, wide }: {
  title: string; subtitle?: React.ReactNode; submitLabel: string; onClose: () => void; onSubmit: () => Promise<boolean>; children: React.ReactNode; wide?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    if (await onSubmit()) onClose();
    else setBusy(false);
  };
  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose} locked wide={wide}
      footer={<><Button onClick={onClose}>Quay lại</Button><Button tone="primary" type="submit" form="kol-form" busy={busy}>{submitLabel}</Button></>}>
      <form id="kol-form" onSubmit={submit} className="space-y-4">{children}</form>
    </Modal>
  );
}

function NumberField({ label, hint, value, onChange, required }: { label: string; hint?: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  return (
    <Field label={label} hint={hint}>{(props) => (
      <input {...props} required={required} inputMode="numeric" value={grouped(value)} placeholder="0" onChange={(event) => onChange(digits(event.target.value))} className={`${inputClass} price-num`} />
    )}</Field>
  );
}

const PlatformSelect = ({ value, onChange }: { value: KolPlatform; onChange: (value: KolPlatform) => void }) => (
  <Field label="Kênh">{(props) => (
    <select {...props} value={value} onChange={(event) => onChange(event.target.value as KolPlatform)} className={inputClass}>
      {(Object.keys(PLATFORM_NAMES) as KolPlatform[]).map((key) => <option key={key} value={key}>{PLATFORM_NAMES[key]}</option>)}
    </select>
  )}</Field>
);

export function KolForm({ kol, view, save, onClose }: { kol?: KolProfile; view: AdminKolView; save: Save; onClose: () => void }) {
  const [form, setForm] = useState({
    name: kol?.name || '', platform: kol?.platform || 'tiktok' as KolPlatform, channelUrl: kol?.channelUrl || '', contact: kol?.contact || '', note: kol?.note || '', partnerId: kol?.partnerId || '', reference: kol?.reference || false,
  });
  const [followers, setFollowers] = useState(kol ? String(kol.followers) : '');
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: event.target.value });
  const taken = new Set(view.kols.filter((entry) => entry.id !== kol?.id).map((entry) => entry.partnerId));
  return (
    <FormModal title={kol ? 'Sửa hồ sơ KOL' : 'Thêm KOL'} submitLabel={kol ? 'Lưu hồ sơ' : 'Thêm KOL'} onClose={onClose}
      onSubmit={() => save(api.saveKolProfile({ ...form, followers: Number(followers) }, kol?.id), kol ? 'Đã lưu hồ sơ.' : `Đã thêm ${form.name}.`)}>
      <Field label="Tên KOL">{(props) => <input {...props} required minLength={2} maxLength={80} value={form.name} onChange={set('name')} className={inputClass} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <PlatformSelect value={form.platform} onChange={(platform) => setForm({ ...form, platform })} />
        <NumberField label="Số người theo dõi" value={followers} onChange={setFollowers} />
      </div>
      <Field label="Link kênh (nếu có)">{(props) => <input {...props} type="url" placeholder="https://" value={form.channelUrl} onChange={set('channelUrl')} className={inputClass} />}</Field>
      <label className="flex cursor-pointer items-start gap-3 text-[15px]">
        <input type="checkbox" checked={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.checked })} className="mt-0.5 h-5 w-5 accent-[#2F45C5]" />
        <span>Kênh tham khảo, chưa hợp tác<span className="block text-[13px] text-[#5C6274]">Chỉ theo dõi số liệu công khai. Không có phí, link mua và không bị xếp hạng.</span></span>
      </label>
      {!form.reference && <Field label="Mã tiếp thị liên kết" hint="Cần có để đếm đơn. KOL tự đăng ký ở trang Tiếp thị liên kết, bạn duyệt rồi chọn ở đây.">{(props) => (
        <select {...props} value={form.partnerId} onChange={set('partnerId')} className={inputClass}>
          <option value="">Chưa gắn mã</option>
          {view.partners.filter((partner) => !taken.has(partner.id)).map((partner) => <option key={partner.id} value={partner.id}>{partner.code}, {partner.name}</option>)}
        </select>
      )}</Field>}
      <Field label="Liên hệ (nếu có)">{(props) => <input {...props} maxLength={120} placeholder="Số điện thoại, email hoặc người quản lý" value={form.contact} onChange={set('contact')} className={inputClass} />}</Field>
      <Field label="Ghi chú">{(props) => <textarea {...props} rows={2} maxLength={300} value={form.note} onChange={set('note')} className={`${inputClass} h-auto py-2`} />}</Field>
    </FormModal>
  );
}

export function CampaignForm({ campaign, products, today, save, onClose }: {
  campaign?: KolCampaign; products: Product[]; today: string; save: Save; onClose: () => void;
}) {
  const [name, setName] = useState(campaign?.name || '');
  const [startDate, setStartDate] = useState(campaign?.startDate || today);
  const [endDate, setEndDate] = useState(campaign?.endDate || '');
  const [budget, setBudget] = useState(campaign ? String(campaign.budget) : '');
  const [note, setNote] = useState(campaign?.note || '');
  const [chosen, setChosen] = useState(campaign?.productIds || []);
  const [query, setQuery] = useState('');
  const words = searchWords(query);
  const found = words.length ? products.filter((product) => !product.discontinued && !chosen.includes(product.id) && matchesSearch(`${product.name} ${product.sku}`, words)).slice(0, 6) : [];
  return (
    <FormModal title={campaign ? 'Sửa chiến dịch' : 'Tạo chiến dịch'} submitLabel={campaign ? 'Lưu chiến dịch' : 'Tạo chiến dịch'} onClose={onClose}
      onSubmit={() => save(api.saveKolCampaign({ name, startDate, endDate, budget: Number(budget), productIds: chosen, note }, campaign?.id), campaign ? 'Đã lưu chiến dịch.' : 'Đã tạo chiến dịch. Bấm vào để thêm KOL.')}>
      <Field label="Tên chiến dịch">{(props) => <input {...props} required minLength={3} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />}</Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Bắt đầu">{(props) => <input {...props} required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={inputClass} />}</Field>
        <Field label="Kết thúc">{(props) => <input {...props} required type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} className={inputClass} />}</Field>
      </div>
      <NumberField label="Ngân sách (đồng)" hint="Gồm phí thuê, hàng tặng và hoa hồng. Để 0 nếu chưa đặt mức." value={budget} onChange={setBudget} />
      <div>
        <Field label="Sản phẩm quảng bá" hint="Gõ tên hoặc mã để tìm">{(props) => <input {...props} type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} className={inputClass} />}</Field>
        {words.length > 0 && !found.length && <p className="mt-2 text-[14px] text-[#5C6274]">Không thấy sản phẩm nào.</p>}
        {found.length > 0 && (
          <ul className="mt-2 divide-y divide-[#EEF0F4] rounded-lg border border-[#E1E4EC]">
            {found.map((product) => (
              <li key={product.id}><button type="button" onClick={() => { setChosen([...chosen, product.id]); setQuery(''); }}
                className="flex min-h-11 w-full items-center gap-3 px-3 py-1.5 text-left text-[14.5px] hover:bg-[#F1F3F7] cursor-pointer"><img src={product.image} alt="" className="h-9 w-7 rounded object-cover" />{product.name}</button></li>
            ))}
          </ul>
        )}
        {chosen.length > 0 && (
          <ul className="mt-2 space-y-1">
            {chosen.map((id) => {
              const product = products.find((entry) => entry.id === id);
              return (
                <li key={id} className="flex items-center gap-3 text-[14.5px]">
                  {product && <img src={product.image} alt="" className="h-9 w-7 rounded object-cover" />}<span className="min-w-0 flex-1 truncate">{product?.name || 'Sản phẩm đã xóa'}</span>
                  <Button tone="quiet" aria-label={`Bỏ ${product?.name || id}`} onClick={() => setChosen(chosen.filter((entry) => entry !== id))}>Bỏ</Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <Field label="Ghi chú">{(props) => <textarea {...props} rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} className={`${inputClass} h-auto py-2`} />}</Field>
    </FormModal>
  );
}

export function MemberForm({ campaign, kolId, view, save, onClose }: { campaign: KolCampaign; kolId?: string; view: AdminKolView; save: Save; onClose: () => void }) {
  const member = campaign.members.find((entry) => entry.kolId === kolId);
  const [chosen, setChosen] = useState(kolId || '');
  const [fee, setFee] = useState(member ? String(member.fee) : '');
  const [giftCost, setGiftCost] = useState(member ? String(member.giftCost) : '');
  const [query, setQuery] = useState('');
  const free = view.kols.filter((kol) => !campaign.members.some((entry) => entry.kolId === kol.id)).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const words = searchWords(query);
  const found = words.length ? free.filter((kol) => matchesSearch(kol.name, words)) : free;
  const picked = view.kols.find((kol) => kol.id === chosen);
  return (
    <FormModal title={member ? 'Sửa chi phí' : 'Thêm KOL vào chiến dịch'} subtitle={member && view.kols.find((kol) => kol.id === kolId)?.name}
      submitLabel={member ? 'Lưu chi phí' : 'Thêm vào chiến dịch'} onClose={onClose}
      onSubmit={() => save(api.saveKolMember(campaign.id, chosen, picked?.reference ? { fee: 0, giftCost: 0 } : { fee: Number(fee), giftCost: Number(giftCost) }), member ? 'Đã lưu chi phí.' : 'Đã thêm KOL vào chiến dịch.')}>
      {!member && free.length > 8 && (
        <Field label="Tìm KOL">{(props) => <input {...props} type="search" value={query} onChange={(event) => { setQuery(event.target.value); setChosen(''); }}
          onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} className={inputClass} />}</Field>
      )}
      {!member && (
        <Field label="KOL" hint={!free.length ? 'Mọi KOL đã có trong chiến dịch. Thêm người mới ở mục Hồ sơ KOL.' : words.length ? `${found.length} KOL khớp` : undefined}>{(props) => (
          <select {...props} required value={chosen} onChange={(event) => setChosen(event.target.value)} className={inputClass}>
            <option value="">Chọn KOL</option>{found.map((kol) => <option key={kol.id} value={kol.id}>{kol.name}, {PLATFORM_NAMES[kol.platform]}</option>)}
          </select>
        )}</Field>
      )}
      {picked?.reference ? <p className="text-[14px] text-[#5C6274]">Kênh tham khảo không có phí thuê và hàng tặng.</p> : <>
      <NumberField label="Phí thuê (đồng)" hint="Trọn gói cho chiến dịch này" value={fee} onChange={setFee} />
      <NumberField label="Giá trị hàng tặng (đồng)" hint="Tính theo giá vốn" value={giftCost} onChange={setGiftCost} />
      <p className="text-[14px] text-[#5C6274]">Hoa hồng được cộng tự động từ các đơn mua qua link của KOL.</p>
      </>}
    </FormModal>
  );
}

export function PostForm({ campaign, post, view, products, save, onClose }: {
  campaign: KolCampaign; post?: KolPost; view: AdminKolView; products: Product[]; save: Save; onClose: () => void;
}) {
  const names = new Map(view.kols.map((kol) => [kol.id, kol]));
  const only = campaign.members.length === 1 ? campaign.members[0].kolId : '';
  const [kolId, setKolId] = useState(post?.kolId || only);
  const [form, setForm] = useState({
    title: post?.title || '', platform: post?.platform || names.get(only)?.platform || 'tiktok' as KolPlatform, productId: post?.productId || campaign.productIds[0] || '',
    deadline: post?.deadline || '', url: post?.url || '', postedAt: post?.postedAt || view.today, subId: post?.subId || '',
  });
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: event.target.value });
  const options = [...new Set([...campaign.productIds, ...(post?.productId ? [post.productId] : [])])];
  return (
    <FormModal title={post ? 'Sửa bài đăng' : 'Thêm bài đăng'} submitLabel={post ? 'Lưu bài đăng' : 'Thêm bài đăng'} onClose={onClose}
      onSubmit={() => save(post ? api.updateKolPost(post.id, form) : api.addKolPost({ ...form, campaignId: campaign.id, kolId }), post ? 'Đã lưu bài đăng.' : 'Đã thêm bài. Sao chép link mua để gửi KOL.')}>
      {!post && (
        <Field label="KOL">{(props) => (
          <select {...props} required value={kolId} className={inputClass}
            onChange={(event) => { setKolId(event.target.value); setForm({ ...form, platform: names.get(event.target.value)?.platform || form.platform }); }}>
            <option value="">Chọn KOL</option>{campaign.members.map((member) => <option key={member.kolId} value={member.kolId}>{names.get(member.kolId)?.name}</option>)}
          </select>
        )}</Field>
      )}
      <Field label="Nội dung bài">{(props) => <input {...props} required minLength={3} maxLength={120} placeholder="Ví dụ: Ba set đồ công sở" value={form.title} onChange={set('title')} className={inputClass} />}</Field>
      <Field label="Link mua mở sản phẩm">{(props) => (
        <select {...props} value={form.productId} onChange={set('productId')} className={inputClass}>
          <option value="">Trang Cửa hàng</option>
          {options.map((id) => <option key={id} value={id}>{products.find((product) => product.id === id)?.name || 'Sản phẩm đã xóa'}</option>)}
        </select>
      )}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <PlatformSelect value={form.platform} onChange={(platform) => setForm({ ...form, platform })} />
        <Field label="Hạn đăng (nếu có)">{(props) => <input {...props} type="date" value={form.deadline} onChange={set('deadline')} className={inputClass} />}</Field>
      </div>
      <Field label="Link bài đăng" hint="Để trống nếu KOL chưa đăng. Kênh được nhận ra từ link.">{(props) => <input {...props} type="url" placeholder="https://" value={form.url} onChange={set('url')} className={inputClass} />}</Field>
      {form.url && <Field label="Ngày đăng">{(props) => <input {...props} required type="date" max={view.today} value={form.postedAt} onChange={set('postedAt')} className={inputClass} />}</Field>}
      <Field label="Sub_id" hint="Nhãn trên link mua để biết đơn đến từ bài nào. Để trống để hệ thống tự tạo. Đổi nhãn thì link đã gửi không còn tính cho bài này.">{(props) => (
        <input {...props} maxLength={30} pattern="[A-Za-z0-9_\-]*" value={form.subId} onChange={set('subId')} className={inputClass} />
      )}</Field>
    </FormModal>
  );
}

const STATS = [['views', 'Lượt xem'], ['likes', 'Lượt thích'], ['comments', 'Bình luận'], ['shares', 'Chia sẻ']] as const;

type StatText = Record<typeof STATS[number][0], string>;
const NO_STATS: StatText = { views: '', likes: '', comments: '', shares: '' };
/** An empty box is a number the page does not show, which is not the same as zero. */
const optional = (value: string) => (value ? Number(value) : null);
const statValues = (form: StatText) => ({ views: Number(form.views), likes: optional(form.likes), comments: optional(form.comments), shares: optional(form.shares) });

/** One line per post, so a weekly update is done on one screen. Posts left empty are not changed. */
export function QuickStats({ posts, names, today, save, onClose }: { posts: KolPost[]; names: Map<string, string>; today: string; save: Save; onClose: () => void }) {
  const [rows, setRows] = useState<Record<string, StatText>>({});
  const filled = posts.filter((post) => STATS.some(([key]) => rows[post.id]?.[key]));
  const set = (id: string, key: keyof StatText, value: string) => setRows({ ...rows, [id]: { ...(rows[id] || NO_STATS), [key]: digits(value) } });
  return (
    <FormModal wide title="Nhập nhanh số liệu hôm nay" subtitle={`${dayText(today)}, ${posts.length} bài. Bài nào để trống thì giữ nguyên.`} submitLabel={filled.length ? `Lưu ${filled.length} bài` : 'Lưu'} onClose={onClose}
      onSubmit={() => save(api.saveManyKolStats(today, filled.map((post) => ({ id: post.id, ...statValues(rows[post.id]) }))), `Đã lưu số liệu ${filled.length} bài.`)}>
      <ul className="divide-y divide-[#E6E8EF]">
        {posts.map((post) => {
          const last = post.stats.at(-1);
          return (
            <li key={post.id} className="grid gap-2 py-3 first:pt-0 md:grid-cols-[1fr_400px] md:items-center">
              <div className="min-w-0 text-[14.5px]">
                <p className="truncate font-semibold">{post.sample ? post.title : <a href={post.url} target="_blank" rel="noopener noreferrer" className="text-[#2F45C5] hover:underline">{post.title}</a>}</p>
                <p className="price-num truncate text-[13px] text-[#5C6274]">{names.get(post.kolId)}{last && `, lần trước ${last.views.toLocaleString('vi-VN')} xem`}</p>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {STATS.map(([key, label]) => (
                  <label key={key} className="min-w-0"><span className="block truncate text-[12px] text-[#5C6274]">{label}</span>
                    <input inputMode="numeric" required={key === 'views' && filled.includes(post)} aria-label={`${label} của ${post.title}`} value={grouped(rows[post.id]?.[key] || '')}
                      onChange={(event) => set(post.id, key, event.target.value)} className={`${inputClass} price-num px-2`} /></label>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </FormModal>
  );
}

export function StatsForm({ post, today, save, onClose }: { post: KolPost; today: string; save: Save; onClose: () => void }) {
  const [date, setDate] = useState(today);
  const [form, setForm] = useState(() => {
    const now = post.stats.find((entry) => entry.date === today);
    return Object.fromEntries(STATS.map(([key]) => [key, String(now?.[key] ?? '')])) as StatText;
  });
  const last = post.stats.at(-1);
  const pick = (day: string) => {
    setDate(day);
    const entry = post.stats.find((item) => item.date === day);
    if (entry) setForm(Object.fromEntries(STATS.map(([key]) => [key, String(entry[key] ?? '')])) as typeof form);
  };
  return (
    <FormModal title="Nhập số liệu" subtitle={post.title} submitLabel="Lưu số liệu" onClose={onClose}
      onSubmit={() => save(api.saveKolStats(post.id, { date, ...statValues(form) }), 'Đã lưu số liệu.')}>
      <p className="text-[14.5px] text-[#5C6274]">Nhập tổng số đang hiện dưới bài, không phải phần tăng thêm. Số nào trang không hiện thì để trống.{last && ` Lần gần nhất ${dayText(last.date)}: ${last.views.toLocaleString('vi-VN')} lượt xem.`}</p>
      <Field label="Ngày xem số liệu">{(props) => <input {...props} required type="date" min={post.postedAt} max={today} value={date} onChange={(event) => pick(event.target.value)} className={inputClass} />}</Field>
      <div className="grid grid-cols-2 gap-4">
        {STATS.map(([key, label]) => <NumberField key={key} label={label} required={key === 'views'} value={form[key]} onChange={(value) => setForm({ ...form, [key]: value })} />)}
      </div>
      {post.stats.length > 0 && (
        <details className="text-[14.5px]">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-[#2F45C5]">Các lần đã nhập ({post.stats.length})</summary>
          <ul className="divide-y divide-[#EEF0F4]">
            {[...post.stats].reverse().map((entry) => (
              <li key={entry.date} className="flex items-center justify-between gap-3 py-1.5">
                <span className="price-num">{dayText(entry.date)}: {entry.views.toLocaleString('vi-VN')} lượt xem{entry.source === 'youtube' && ', lấy từ YouTube'}</span>
                <span className="flex"><Button tone="quiet" onClick={() => pick(entry.date)} aria-label={`Sửa số liệu ngày ${dayText(entry.date)}`}>Sửa</Button>
                  <Button tone="quiet" onClick={() => save(api.deleteKolStats(post.id, entry.date), 'Đã xóa số liệu.')} aria-label={`Xóa số liệu ngày ${dayText(entry.date)}`}>Xóa</Button></span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </FormModal>
  );
}
