import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, Layers, Search, ShoppingBag, Sparkles, Trash2, X, MousePointerClick } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVnd } from '../lib/api';
import type { CartItem, ColorOption, Product } from '../types';
import { estimateBody } from '../lib/fit3d/body';
import { buildMannequinScene } from '../lib/fit3d/compose';
import { recommendSizeLocal } from '../lib/fit3d/fit';
import { Fit3DCanvas, type Fit3DCanvasHandle } from '../components/fit3d/Fit3DCanvas';
import { BodyControls, type BodyState } from '../components/fit3d/BodyControls';

type Slot = 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory';

const SLOTS: Array<{ key: Slot; vi: string; en: string }> = [
  { key: 'top', vi: 'Áo', en: 'Tops' },
  { key: 'outerwear', vi: 'Áo khoác', en: 'Outerwear' },
  { key: 'bottom', vi: 'Quần', en: 'Bottoms' },
  { key: 'footwear', vi: 'Giày', en: 'Shoes' },
  { key: 'accessory', vi: 'Phụ kiện', en: 'Accessories' },
];

interface WornItem {
  productId: string;
  colorSlug: string;
  size?: string;
}

/** Colours that belong to this product itself (linked colours are separate products with their own card). */
function ownColors(p: Product): ColorOption[] {
  const local = (p.colorOptions || []).filter((o) => !o.linkedProductId || o.linkedProductId === p.id);
  if (local.length) return local;
  return [{ slug: '', colorKey: p.color, label: p.colorLabel, hex: p.colorHex, image: p.image, images: [], variants: p.variants }];
}

function variantsFor(p: Product, opt: ColorOption) {
  return opt.variants?.length ? opt.variants : p.variants;
}

const DRAG_MIME = 'application/x-fitmate-product';

export function Wardrobe3DPage() {
  const { products, profile, lang, addConfirmedBundle, notify } = useApp();
  const vi = lang !== 'en';
  const [params] = useSearchParams();
  const canvasRef = useRef<Fit3DCanvasHandle>(null);
  const [body, setBody] = useState<BodyState>(() => ({
    gender: 'nam',
    heightCm: profile?.measurements?.heightCm || 172,
    weightKg: profile?.measurements?.weightKg || 64,
    fitPreference: profile?.measurements?.fitPreference || 'regular',
  }));
  const [worn, setWorn] = useState<Partial<Record<Slot, WornItem>>>({});
  const [tab, setTab] = useState<Slot>('top');
  const [query, setQuery] = useState('');
  const [matchGender, setMatchGender] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [initialised, setInitialised] = useState(false);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const wear = (p: Product, colorSlug?: string) => {
    const opt = ownColors(p).find((o) => o.slug === colorSlug) || ownColors(p).find((o) => variantsFor(p, o).some((v) => v.stock > 0)) || ownColors(p)[0];
    setWorn((w) => ({ ...w, [p.category]: { productId: p.id, colorSlug: opt.slug } }));
    setTab(p.category);
  };

  // Preload: ?items=prod-01:den,prod-68 (from the 3D viewer) or a starter outfit for the mannequin's gender.
  useEffect(() => {
    if (initialised || !products.length) return;
    const next: Partial<Record<Slot, WornItem>> = {};
    const fromUrl = (params.get('items') || '').split(',').filter(Boolean);
    let gender: BodyState['gender'] = body.gender;
    for (const token of fromUrl) {
      const [id, slug] = token.split(':');
      const p = byId.get(id);
      if (!p) continue;
      const opt = ownColors(p).find((o) => o.slug === slug) || ownColors(p)[0];
      next[p.category] = { productId: p.id, colorSlug: opt.slug };
      if (p.gender === 'nu') gender = 'nu';
    }
    if (!fromUrl.length) {
      const inStock = (p: Product) => (p.totalStock ?? 1) > 0 && p.inStock !== false;
      const pick = (cat: Slot) =>
        products.find((p) => p.category === cat && (p.gender === 'nam' || p.gender === 'unisex') && p.featured && inStock(p)) ||
        products.find((p) => p.category === cat && (p.gender === 'nam' || p.gender === 'unisex') && inStock(p));
      for (const cat of ['top', 'bottom', 'footwear'] as Slot[]) {
        const p = pick(cat);
        if (p) next[cat] = { productId: p.id, colorSlug: ownColors(p)[0].slug };
      }
    } else if (!next.bottom) {
      const p = products.find((x) => x.category === 'bottom' && (x.gender === gender || x.gender === 'unisex'));
      if (p) next.bottom = { productId: p.id, colorSlug: ownColors(p)[0].slug };
    }
    setWorn(next);
    if (gender !== body.gender) setBody((b) => ({ ...b, gender, heightCm: gender === 'nu' ? 160 : b.heightCm, weightKg: gender === 'nu' ? 50 : b.weightKg }));
    setInitialised(true);
  }, [products, byId, params, initialised, body.gender]);

  const metrics = useMemo(() => estimateBody(body), [body]);

  const outfit = useMemo(() => {
    return SLOTS.flatMap(({ key }) => {
      const w = worn[key];
      const p = w && byId.get(w.productId);
      if (!w || !p) return [];
      const opt = ownColors(p).find((o) => o.slug === w.colorSlug) || ownColors(p)[0];
      const recommended = recommendSizeLocal(p, body.heightCm, body.weightKg, body.fitPreference);
      const size = w.size || recommended || variantsFor(p, opt)[0]?.size;
      return [{ slot: key, product: p, option: opt, size, recommended }];
    });
  }, [worn, byId, body.heightCm, body.weightKg, body.fitPreference]);

  const scene = useMemo(
    () => buildMannequinScene(metrics, outfit.map((o) => ({ product: o.product, colorHex: o.option.hex, size: o.size }))),
    [metrics, outfit]
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) =>
        p.category === tab &&
        (!matchGender || p.gender === body.gender || p.gender === 'unisex' || !p.gender) &&
        (!q || p.name.toLowerCase().includes(q) || p.subCategory.toLowerCase().includes(q))
    );
  }, [products, tab, query, matchGender, body.gender]);

  const total = outfit.reduce((s, o) => s + o.product.price, 0);

  const addAll = () => {
    const lines: CartItem[] = [];
    const skipped: string[] = [];
    for (const o of outfit) {
      const pool = variantsFor(o.product, o.option);
      const order = (o.product.sizeChart?.map((r) => r.size) || pool.map((v) => v.size)).filter((s, i, a) => a.indexOf(s) === i);
      let size = pool.find((v) => v.size === o.size && v.stock > 0)?.size;
      if (!size) {
        // Nearest in-stock size to the one shown on the mannequin.
        const idx = Math.max(0, order.indexOf(o.size || ''));
        const ranked = pool.filter((v) => v.stock > 0).sort((a, b) => Math.abs(order.indexOf(a.size) - idx) - Math.abs(order.indexOf(b.size) - idx));
        size = ranked[0]?.size;
      }
      if (!size) {
        skipped.push(o.product.name);
        continue;
      }
      lines.push({
        productId: o.product.id,
        sku: o.product.sku,
        name: o.product.name,
        size,
        color: o.option.label,
        colorHex: o.option.hex,
        colorSlug: o.option.slug || undefined,
        price: o.product.price,
        quantity: 1,
        image: o.option.image || o.product.image,
        source: 'wardrobe-3d',
      });
      if (size !== o.size) notify(`${o.product.name}: size ${o.size} hết hàng, đã chọn size ${size} gần nhất.`, 'info');
    }
    if (skipped.length) notify(`Đã bỏ qua món hết hàng: ${skipped.join(', ')}`, 'warning');
    if (lines.length) addConfirmedBundle(lines);
  };

  const saveImage = () => {
    const url = canvasRef.current?.snapshot();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fitmate-bo-phoi-3d.png';
    a.click();
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const id = e.dataTransfer.getData(DRAG_MIME) || e.dataTransfer.getData('text/plain');
    const p = byId.get(id);
    if (p) wear(p);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-[#2F45C5]">
            <Layers className="h-3.5 w-3.5" />
            {vi ? 'Tủ đồ 3D' : '3D Wardrobe'}
          </p>
          <h1 className="font-heading text-[24px] font-extrabold text-[#141722] sm:text-[28px]">
            {vi ? 'Phối cả bộ trên người mẫu 3D' : 'Style a full outfit in 3D'}
          </h1>
          <p className="mt-1 max-w-2xl text-[13.5px] text-[#5C6274]">
            {vi
              ? 'Kéo áo, quần, giày từ danh sách thả lên người mẫu (hoặc bấm vào món đồ). Người mẫu dựng theo chiều cao, cân nặng của bạn, size được gợi ý tự động.'
              : 'Drag pieces onto the mannequin (or tap them). The mannequin follows your height and weight, and sizes are suggested automatically.'}
          </p>
        </div>
        <button type="button" onClick={saveImage} className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E4EC] px-3.5 py-2 text-[12.5px] font-bold text-[#141722] hover:bg-[#F4F4F2] cursor-pointer">
          <Camera className="h-4 w-4" />
          {vi ? 'Lưu ảnh bộ phối' : 'Save image'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_480px]">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={`relative overflow-hidden rounded-2xl border lg:sticky lg:top-24 lg:h-[min(calc(100vh-7rem),760px)] ${dragOver ? 'border-[#2F45C5] ring-4 ring-[#C5D5FF]' : 'border-[#E6E8EF]'}`}
        >
          <Fit3DCanvas ref={canvasRef} scene={scene} vi={vi} autoRotateInitially={false} className="h-[62vh] lg:h-full" detailLabel={vi ? 'Xem cận' : 'Close-up'}>
            <div className="absolute left-3 top-12 flex max-w-[60%] flex-col gap-1.5">
              {outfit.map((o) => (
                <span key={o.slot} className="inline-flex items-center gap-1.5 self-start rounded-full bg-white/95 py-1 pl-1 pr-2.5 text-[11.5px] font-semibold text-[#141722] shadow-xs ring-1 ring-[#E6E8EF]">
                  <span className="h-4 w-4 rounded-full ring-1 ring-black/10" style={{ backgroundColor: o.option.hex }} />
                  <span className="max-w-[180px] truncate">{o.product.subCategory}</span>
                  <span className="text-[#2F45C5]">{o.size}</span>
                  <button
                    type="button"
                    aria-label={vi ? 'Cởi món này' : 'Remove'}
                    onClick={() => setWorn((w) => ({ ...w, [o.slot]: undefined }))}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-[#F4F4F2] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            {dragOver && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#2F45C5]/10 text-[15px] font-bold text-[#2F45C5]">
                {vi ? 'Thả vào đây để mặc lên người mẫu' : 'Drop to dress the mannequin'}
              </div>
            )}
          </Fit3DCanvas>
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-[#E6E8EF] p-4">
            <p className="mb-3 font-heading text-[14px] font-bold text-[#141722]">{vi ? 'Vóc dáng người mẫu' : 'Mannequin body'}</p>
            <BodyControls value={body} onChange={(b) => { setBody(b); setWorn((w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v && { ...v, size: undefined }]))); }} vi={vi} compact />
          </section>

          <section className="rounded-2xl border border-[#E6E8EF] p-4">
            <div className="flex gap-1 overflow-x-auto rounded-xl bg-[#F4F4F2] p-1">
              {SLOTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setTab(s.key)}
                  className={`relative shrink-0 rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition cursor-pointer ${tab === s.key ? 'bg-white text-[#141722] shadow-xs' : 'text-[#5C6274] hover:text-[#141722]'}`}
                >
                  {vi ? s.vi : s.en}
                  {worn[s.key] && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#2F45C5]" />}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <label className="flex flex-1 items-center gap-2 rounded-xl border border-[#E2E4EC] px-3 py-2">
                <Search className="h-4 w-4 text-[#5C6274]" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={vi ? 'Tìm áo, quần, giày...' : 'Search...'} className="w-full bg-transparent text-[13px] outline-none" />
              </label>
              <label className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-[#5C6274]">
                <input type="checkbox" checked={matchGender} onChange={(e) => setMatchGender(e.target.checked)} className="accent-[#2F45C5]" />
                {vi ? 'Theo dáng' : 'Match body'}
              </label>
            </div>
            <p className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-[#5C6274]">
              <MousePointerClick className="h-3.5 w-3.5" />
              {vi ? 'Kéo thả lên người mẫu hoặc bấm để mặc thử' : 'Drag onto the mannequin or tap to try on'}
            </p>
            <div className="mt-3 grid max-h-[420px] grid-cols-3 gap-2.5 overflow-y-auto pr-1">
              {list.map((p) => {
                const active = worn[p.category]?.productId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG_MIME, p.id);
                      e.dataTransfer.setData('text/plain', p.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => (active ? setWorn((w) => ({ ...w, [p.category]: undefined })) : wear(p))}
                    className={`group overflow-hidden rounded-xl border text-left transition cursor-grab ${active ? 'border-[#2F45C5] ring-2 ring-[#C5D5FF]' : 'border-[#E6E8EF] hover:border-[#9AA3C7]'}`}
                  >
                    <img src={p.image} alt="" loading="lazy" draggable={false} className="aspect-[4/5] w-full bg-[#F4F2EE] object-cover" />
                    <div className="p-2">
                      <p className="line-clamp-2 text-[11.5px] font-semibold leading-snug text-[#141722]">{p.name}</p>
                      <p className="mt-0.5 text-[12px] font-extrabold text-[#141722]">{formatVnd(p.price)}</p>
                    </div>
                  </button>
                );
              })}
              {!list.length && <p className="col-span-3 py-8 text-center text-[12.5px] text-[#5C6274]">{vi ? 'Không có món phù hợp.' : 'Nothing found.'}</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-[#141722] p-4">
            <p className="flex items-center gap-1.5 font-heading text-[14px] font-bold text-[#141722]">
              <Sparkles className="h-4 w-4 text-[#2F45C5]" />
              {vi ? `Bộ của bạn (${outfit.length} món)` : `Your outfit (${outfit.length})`}
            </p>
            <div className="mt-3 space-y-3">
              {outfit.map((o) => {
                const pool = variantsFor(o.product, o.option);
                const sizes = (o.product.sizeChart?.map((r) => r.size) || pool.map((v) => v.size)).filter((s, i, a) => a.indexOf(s) === i);
                return (
                  <div key={o.slot} className="flex gap-3">
                    <img src={o.option.image || o.product.image} alt="" className="h-16 w-13 shrink-0 rounded-lg bg-[#F4F2EE] object-cover" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/product/${o.product.id}`} className="line-clamp-1 text-[12.5px] font-bold text-[#141722] hover:underline">
                        {o.product.name}
                      </Link>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {ownColors(o.product).map((opt) => (
                          <button
                            key={opt.slug || opt.label}
                            type="button"
                            title={opt.label}
                            aria-label={opt.label}
                            onClick={() => setWorn((w) => ({ ...w, [o.slot]: { ...w[o.slot]!, colorSlug: opt.slug } }))}
                            className={`h-5 w-5 rounded-full border cursor-pointer ${opt.slug === o.option.slug ? 'ring-2 ring-[#2F45C5] ring-offset-1' : 'border-[#E2E4EC]'}`}
                            style={{ backgroundColor: opt.hex }}
                          />
                        ))}
                        <select
                          value={o.size}
                          onChange={(e) => setWorn((w) => ({ ...w, [o.slot]: { ...w[o.slot]!, size: e.target.value } }))}
                          className="ml-1 rounded-md border border-[#E2E4EC] px-1.5 py-0.5 text-[12px] font-bold"
                          aria-label={vi ? 'Chọn size' : 'Size'}
                        >
                          {sizes.map((s) => {
                            const stock = pool.find((v) => v.size === s)?.stock ?? 0;
                            return (
                              <option key={s} value={s}>
                                {s}
                                {s === o.recommended ? (vi ? ' (gợi ý)' : ' (suggested)') : ''}
                                {stock <= 0 ? (vi ? ' · hết' : ' · sold out') : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>
                    <div className="flex flex-col items-end justify-between">
                      <span className="text-[12.5px] font-extrabold text-[#141722]">{formatVnd(o.product.price)}</span>
                      <button type="button" aria-label={vi ? 'Bỏ món này' : 'Remove'} onClick={() => setWorn((w) => ({ ...w, [o.slot]: undefined }))} className="rounded-md p-1 text-[#5C6274] hover:bg-[#F4F4F2] hover:text-[#B42318] cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {!outfit.length && <p className="text-[12.5px] text-[#5C6274]">{vi ? 'Chưa có món nào trên người mẫu.' : 'The mannequin is empty.'}</p>}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#E6E8EF] pt-3">
              <span className="text-[13px] font-semibold text-[#5C6274]">{vi ? 'Tạm tính' : 'Subtotal'}</span>
              <span className="font-heading text-[18px] font-extrabold text-[#141722]">{formatVnd(total)}</span>
            </div>
            <button type="button" disabled={!outfit.length} onClick={addAll} className="btn-primary mt-3 inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-[14px] disabled:opacity-50">
              <ShoppingBag className="h-4 w-4" />
              {vi ? `Thêm cả bộ vào giỏ (${outfit.length} món)` : `Add the whole outfit (${outfit.length})`}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

export default Wardrobe3DPage;
