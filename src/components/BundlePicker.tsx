import { SizeMeasurements } from './product/SizeMeasurements';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp, type BundleSelection } from '../context/AppContext';
import { api, formatVnd, type CheckoutQuote } from '../lib/api';
import { initialSize } from '../lib/variants';
import type { CartItem, Product } from '../types';

function optionsFor(product: Product) {
  const local = product.colorOptions?.filter((option) => !option.linkedProductId || option.linkedProductId === product.id);
  return local?.length ? local.map((option) => ({
    ...option, variants: option.variants.length ? option.variants : product.variants,
  })) : [{ slug: '', label: product.colorLabel, hex: product.colorHex, image: product.image, variants: product.variants }];
}

function BundleForm({ selection }: { selection: BundleSelection }) {
  const { cart, closeBundle, addConfirmedBundle, user, appliedVoucher } = useApp();
  const [choices, setChoices] = useState(() => selection.products.map((product) => {
    const options = optionsFor(product);
    const anchor = selection.anchor?.productId === product.id ? selection.anchor : undefined;
    const option = options.find((color) => anchor?.colorSlug === color.slug) ||
      options.find((color) => color.variants.some((variant) => variant.stock > 0)) || options[0];
    const available = option.variants.some((variant) => variant.stock > 0);
    const wantedSize = anchor?.size || selection.sizes?.[product.id];
    return {
      checked: available && (selection.source === 'pdp-bundle' ? Boolean(anchor) : selection.source !== 'cart-bundle'),
      colorSlug: option.slug,
      size: option.variants.some((variant) => variant.size === wantedSize && variant.stock > 0)
        ? wantedSize! : initialSize(option.variants),
    };
  }));
  const [quoteState, setQuoteState] = useState<{ key: string; quote?: CheckoutQuote; error?: string } | null>(null);
  const lines: CartItem[] = [];
  let subtotal = 0;
  let complete = true;
  for (const [index, product] of selection.products.entries()) {
    const choice = choices[index];
    if (!choice.checked) continue;
    subtotal += product.price;
    const option = optionsFor(product).find((color) => color.slug === choice.colorSlug);
    if (!option?.variants.some((variant) => variant.size === choice.size && variant.stock > 0)) {
      complete = false;
      continue;
    }
    lines.push({
      productId: product.id, sku: product.sku, name: product.name, price: product.price,
      size: choice.size, color: option.label, colorHex: option.hex, colorSlug: option.slug || undefined,
      image: option.image, quantity: 1, source: selection.source,
    });
  }

  const candidates = [...cart, ...lines].map(({ productId, size, quantity, color, colorSlug }) =>
    ({ productId, size, quantity, color, colorSlug }));
  const quoteInput = JSON.stringify(candidates);
  const ready = complete && lines.length > 0;
  const quoteKey = JSON.stringify([user?.id, quoteInput, appliedVoucher]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    const items = JSON.parse(quoteInput);
    async function checkQuote() {
      const promoCode = appliedVoucher || (items.length >= 2 ? 'OUTFITCOMBO' : '');
      const quote = await api.getCheckoutQuote({ items, promoCode });
      if (active) setQuoteState({ key: quoteKey, quote });
    }
    checkQuote().catch((error: Error) => {
      if (active) setQuoteState({ key: quoteKey, error: error.message });
    });
    return () => { active = false; };
  }, [ready, quoteInput, quoteKey, appliedVoucher]);

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') closeBundle(); };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [closeBundle]);

  const quote = ready && quoteState?.key === quoteKey ? quoteState.quote : undefined;
  const quoteError = ready && quoteState?.key === quoteKey ? quoteState.error : undefined;
  const combo = quote?.eligibleVouchers.some((voucher) => voucher.code === 'OUTFITCOMBO') && !quote.voucherError;

  return (
    <div className="fixed inset-0 z-[65] grid place-items-center bg-black/40 p-3" onClick={closeBundle}>
      <section role="dialog" aria-modal="true" aria-labelledby="bundle-title"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] p-4">
          <h2 id="bundle-title" className="font-heading text-xl font-bold">{selection.products.length > 1 ? 'Chọn món trong set' : 'Chọn màu và size'}</h2>
          <button type="button" autoFocus onClick={closeBundle} aria-label="Đóng chọn set" className="rounded-lg p-2 hover:bg-gray-100"><X /></button>
        </div>
        <div className="grid gap-3 overflow-y-auto p-4">
          {selection.products.map((product, index) => {
            const choice = choices[index];
            const options = optionsFor(product);
            const option = options.find((color) => color.slug === choice.colorSlug) || options[0];
            const canBuy = options.some((color) => color.variants.some((variant) => variant.stock > 0));
            const update = (patch: Partial<typeof choice>) => setChoices((current) =>
              current.map((entry, itemIndex) => itemIndex === index ? { ...entry, ...patch } : entry));
            return (
              <div key={product.id} className="flex gap-3 rounded-xl border border-[#E5E7EB] p-3">
                <img src={option.image} alt="" className="h-20 w-14 shrink-0 rounded-md object-cover" />
                <div className="min-w-0 flex-1 space-y-2">
                  <label className="flex items-start gap-2 text-sm font-bold">
                    {selection.products.length > 1 && <input type="checkbox" checked={choice.checked} disabled={!canBuy}
                      onChange={(event) => update({ checked: event.target.checked })} className="mt-1" />}
                    <span>{product.name}</span>
                  </label>
                  <p className="text-sm">{formatVnd(product.price)}</p>
                  {!canBuy && <p className="text-sm text-red-700">Tạm hết hàng</p>}
                  {choice.checked && (
                    <div className="flex flex-wrap gap-2">
                      {options.length > 1 ? (
                        <select aria-label={'Màu ' + product.name} value={choice.colorSlug}
                          onChange={(event) => {
                            const next = options.find((color) => color.slug === event.target.value);
                            if (!next) return;
                            const keep = next.variants.some((variant) => variant.size === choice.size && variant.stock > 0);
                            update({ colorSlug: next.slug, size: keep ? choice.size : initialSize(next.variants) });
                          }} className="max-w-full rounded-md border border-gray-300 p-2 text-sm">
                          {options.map((color) => <option key={color.slug} value={color.slug}
                            disabled={!color.variants.some((variant) => variant.stock > 0)}>{color.label}</option>)}
                        </select>
                      ) : <span className="self-center text-sm">{option.label}</span>}
                      <select aria-label={'Size ' + product.name} value={choice.size} onChange={(event) => update({ size: event.target.value })}
                        className="rounded-md border border-gray-300 p-2 text-sm">
                        <option value="">Chọn size</option>
                        {option.variants.filter((variant) => variant.stock > 0).map((variant) =>
                          <option key={variant.size} value={variant.size}>{variant.size}</option>)}
                      </select>
                    </div>
                  )}
                  {choice.checked && <SizeMeasurements product={product} />}
                </div>
              </div>
            );
          })}
        </div>
        <div className="space-y-2 border-t border-[#E5E7EB] p-4">
          <p className="text-sm">Tiền hàng đã chọn <strong>{formatVnd(subtotal)}</strong></p>
          {quote && <p className="text-sm">
            {cart.length ? 'Tổng giỏ sau khi thêm' : 'Tổng set gồm phí giao'} <strong>{formatVnd(quote.total)}</strong>
            {quote.discount > 0 && <span className="ml-2 text-green-800">Tiết kiệm {formatVnd(quote.discount)}</span>}
          </p>}
          {quoteError && <p role="alert" className="text-sm text-red-700">{quoteError}</p>}
          {ready && !quote && !quoteError && <p role="status" className="text-sm">Đang kiểm tra giá và tồn kho…</p>}
          <button type="button" className="btn-primary w-full disabled:opacity-50" disabled={!quote}
            onClick={() => addConfirmedBundle(lines, combo && !appliedVoucher ? 'OUTFITCOMBO' : undefined)}>
            Thêm món đã chọn vào giỏ
          </button>
        </div>
      </section>
    </div>
  );
}

export function BundlePicker() {
  const { bundleSelection } = useApp();
  return bundleSelection ? <BundleForm selection={bundleSelection} /> : null;
}
