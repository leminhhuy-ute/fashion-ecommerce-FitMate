import type { Product, ProductVariant } from '../types';

export function initialSize(variants: ProductVariant[]) {
  return variants.length === 1 && variants[0].stock > 0 ? variants[0].size : '';
}

export function hasBuyableVariant(product: Product) {
  const options = product.colorOptions?.filter((option) => !option.linkedProductId || option.linkedProductId === product.id);
  return options?.length
    ? options.some((option) => (option.variants.length ? option.variants : product.variants).some((variant) => variant.stock > 0))
    : product.variants.some((variant) => variant.stock > 0);
}
