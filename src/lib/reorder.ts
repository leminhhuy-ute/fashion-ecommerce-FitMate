import type { CartItem, Order, Product } from '../types';

/** The lines of an old order that can be bought again today, at today's price, and the names of those that cannot. */
export function reorderLines(order: Order, products: Product[], cart: CartItem[]) {
  const lines: CartItem[] = [];
  const missing: string[] = [];
  for (const item of order.items) {
    const product = products.find((entry) => entry.id === item.productId);
    const own = product?.colorOptions?.filter((option) => !option.linkedProductId || option.linkedProductId === product.id) || [];
    const option = own.find((entry) => (item.colorSlug ? entry.slug === item.colorSlug : entry.label === item.color));
    const sameColor = Boolean(option) || !own.length;
    const pool = option?.variants?.length ? option.variants : product?.variants;
    const stock = pool?.find((variant) => variant.size === item.size)?.stock || 0;
    const colorSlug = option?.slug;
    const inCart = cart.find((line) => line.productId === item.productId && line.size === item.size &&
      (line.colorSlug || line.color) === (colorSlug || item.color))?.quantity || 0;
    const quantity = Math.min(item.quantity, stock - inCart);
    if (!product || product.discontinued || !sameColor || quantity < 1) {
      if (!inCart) missing.push(item.name);
      continue;
    }
    lines.push({
      productId: product.id, sku: product.sku, name: product.name, size: item.size, color: option?.label || item.color,
      colorHex: option?.hex || product.colorHex, colorSlug, price: product.price, quantity,
      image: option?.image || product.image, source: 'reorder',
    });
  }
  return { lines, missing };
}
