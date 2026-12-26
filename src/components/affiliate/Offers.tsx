import React, { useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import { affiliateLink, CATEGORY_NAMES, estimateCommission, formatPct, productRate } from '../../lib/affiliate';
import { useApp } from '../../context/AppContext';
import { Badge, Button, errorText, Field, FilterTabs, inputClass, matchesSearch, Modal, Pager, SearchBox, searchWords, usePaged } from '../admin/adminUi';
import { card } from './Payments';
import type { AffiliateSettings, Product } from '../../types';

const SUB_ID_HINT = 'Không bắt buộc. Đặt tên cho từng bài đăng, ví dụ tiktok-ao-thun, để biết bài nào ra đơn. Chỉ dùng chữ không dấu, số, gạch nối.';

function SubIdField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Field label="Sub_id" hint={SUB_ID_HINT}>
      {(props) => <input {...props} value={value} onChange={(event) => onChange(event.target.value.replace(/\s+/g, '-').replace(/[^\w-]/g, '').slice(0, 30))} className={inputClass} />}
    </Field>
  );
}

function LinkResult({ link }: { link: string }) {
  const { notify } = useApp();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      notify('Đã chép link. Bạn dán vào bài đăng hoặc tin nhắn nhé.');
    } catch { notify('Trình duyệt không cho chép tự động. Hãy bấm giữ vào link để chép.', 'warning'); }
  };
  return (
    <div className="space-y-3">
      <p className="select-all break-all rounded-lg bg-[#F1F3F7] px-3 py-2.5 text-[14px]" aria-label="Link tiếp thị">{link}</p>
      <Button tone="primary" onClick={copy}><Copy className="h-4 w-4" /> Sao chép link</Button>
    </div>
  );
}

const CHANNELS = ['Facebook', 'TikTok', 'Instagram'];

/** Drafts the text of a post. The partner edits it, and it is copied together with the link. */
function CaptionWriter({ product, link }: { product: Product; link: string }) {
  const { notify } = useApp();
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const write = async () => {
    setBusy(true);
    try { setText((await api.draftAffiliateCaption(product.id, channel)).text); }
    catch (error) { notify(errorText(error, 'Chưa viết được. Vui lòng thử lại.'), 'warning'); }
    finally { setBusy(false); }
  };
  const copy = () => navigator.clipboard.writeText(`${text.trim()}\n${link}`).then(() => notify('Đã chép bài và link.')).catch(() => notify('Trình duyệt không cho chép tự động. Hãy bôi đen để chép.', 'warning'));
  return (
    <div className="space-y-3 border-t border-[#EAECF0] pt-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Viết bài giúp tôi cho">{(props) => <select {...props} value={channel} onChange={(event) => setChannel(event.target.value)} className={inputClass}>{CHANNELS.map((name) => <option key={name}>{name}</option>)}</select>}</Field>
        <Button className="lg:min-h-11" busy={busy} onClick={write}>{!busy && <Sparkles className="h-4 w-4" aria-hidden />} {text ? 'Viết lại' : 'Viết bài'}</Button>
      </div>
      {text && <>
        <textarea aria-label="Nội dung bài đăng" rows={6} maxLength={1500} value={text} onChange={(event) => setText(event.target.value)} className={`${inputClass} h-auto py-2`} />
        <p className="text-[13.5px] text-[#596070]">Bạn đọc lại và sửa theo trải nghiệm thật của mình. Nhớ ghi rõ đây là link tiếp thị.</p>
        <Button tone="primary" onClick={copy}><Copy className="h-4 w-4" /> Chép bài và link</Button>
      </>}
    </div>
  );
}

export function ProductOffers({ settings, code }: { settings: AffiliateSettings; code: string }) {
  const { products } = useApp();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | 'xtra' | Product['category']>('all');
  const [sort, setSort] = useState<'sold' | 'rate' | 'earn'>('sold');
  const [picked, setPicked] = useState<Product | null>(null);
  const [subId, setSubId] = useState('');
  const words = searchWords(search);
  const onSale = products.filter((product) => product.inStock !== false && !product.discontinued && productRate(settings, product) > 0);
  const inGroup = (product: Product, key: typeof category) =>
    key === 'all' || (key === 'xtra' ? Boolean(settings.xtra[product.id]) : product.category === key);
  const value = { sold: (p: Product) => p.soldCount, rate: (p: Product) => productRate(settings, p), earn: (p: Product) => estimateCommission(settings, p) }[sort];
  const list = onSale.filter((product) => inGroup(product, category) && matchesSearch(`${product.name} ${product.sku}`, words))
    .sort((a, b) => value(b) - value(a));
  const { page, pages, setPage, visible } = usePaged(list, 12, `${search}|${category}|${sort}`);
  const hasXtra = onSale.some((product) => settings.xtra[product.id]);
  const groups = (['all', ...(hasXtra ? ['xtra'] : []), ...Object.keys(CATEGORY_NAMES)] as Array<typeof category>);

  return (
    <section className={`${card} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Tìm sản phẩm" />
        <label className="flex items-center gap-2 whitespace-nowrap text-[14px] font-semibold">Xếp theo
          <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className={`${inputClass} w-auto`}>
            <option value="sold">Bán chạy</option>
            <option value="rate">Tỷ lệ hoa hồng cao</option>
            <option value="earn">Số tiền nhận nhiều</option>
          </select>
        </label>
      </div>
      <FilterTabs label="Lọc ngành hàng" value={category} onChange={setCategory} options={groups.map((key) => ({
        key, label: key === 'all' ? 'Tất cả' : key === 'xtra' ? 'Xtra' : CATEGORY_NAMES[key], count: onSale.filter((product) => inGroup(product, key)).length,
      }))} />
      {visible.length ? (
        <ul className="grid gap-x-6 md:grid-cols-2">
          {visible.map((product) => (
            <li key={product.id} className="flex items-center gap-3 border-b border-[#EAECF0] py-3">
              <img src={product.image} alt="" loading="lazy" className="h-20 w-16 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1 text-[14px]">
                <p className="line-clamp-2 font-semibold leading-snug">{product.name}</p>
                <p className="price-num text-[#596070]">{formatVnd(product.price)}, đã bán {product.soldCount}</p>
                <p className="price-num flex flex-wrap items-center gap-x-2">
                  <span>Hoa hồng {formatPct(productRate(settings, product))}, <strong className="text-[#0B5B33]">{formatVnd(estimateCommission(settings, product))}</strong></span>
                  {settings.xtra[product.id] > 0 && <Badge tone="amber">Xtra +{formatPct(settings.xtra[product.id])}</Badge>}
                </p>
              </div>
              <Button aria-label={`Lấy link ${product.name}`} onClick={() => setPicked(product)}>Lấy link</Button>
            </li>
          ))}
        </ul>
      ) : <p className="text-[14.5px] text-[#596070]">Không tìm thấy sản phẩm nào.</p>}
      <Pager page={page} pages={pages} onChange={setPage} />
      {picked && (
        <Modal title="Lấy link sản phẩm" subtitle={picked.name} onClose={() => setPicked(null)}>
          <div className="space-y-4">
            <SubIdField value={subId} onChange={setSubId} />
            <LinkResult link={affiliateLink(`/product/${encodeURIComponent(picked.id)}`, code, subId)} />
            <CaptionWriter key={picked.id} product={picked} link={affiliateLink(`/product/${encodeURIComponent(picked.id)}`, code, subId)} />
          </div>
        </Modal>
      )}
    </section>
  );
}

/** Turns any page address of this shop into a partner link. */
export function CustomLink({ code }: { code: string }) {
  const [address, setAddress] = useState('');
  const [subId, setSubId] = useState('');
  let path: string | null = null;
  try {
    const typed = address.trim() || '/';
    const url = new URL(typed, typed.startsWith('/') ? window.location.origin : undefined);
    if (url.origin === window.location.origin) path = url.pathname + url.search + url.hash;
  } catch {}
  return (
    <section className={`${card} space-y-4`}>
      <Field label="Đường dẫn trang FitMate" hint="Dán địa chỉ trang bất kỳ của FitMate, ví dụ trang nhóm sản phẩm hoặc trang khuyến mãi. Để trống là trang chủ."
        error={path === null ? `Đường dẫn cần thuộc ${window.location.host}.` : undefined}>
        {(props) => <input {...props} inputMode="url" value={address} onChange={(event) => setAddress(event.target.value)} placeholder={`${window.location.origin}/shop?gender=nu`} className={inputClass} />}
      </Field>
      <SubIdField value={subId} onChange={setSubId} />
      {path !== null && <LinkResult link={affiliateLink(path, code, subId)} />}
    </section>
  );
}
