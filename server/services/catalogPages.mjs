export const DEFAULT_SITE_ORIGIN = 'https://ct-thanhdo.tailc72a22.ts.net';

export const collections = {
  '/do-di-hoc-duoi-500k': {
    title: 'Đồ đi học dưới 500K', titleEn: 'Campus essentials under 500K',
    description: 'Áo, quần và phụ kiện đi học dưới 500.000đ đang có hàng.',
    occasion: 'di-hoc', priceBelow: 500000,
  },
  '/phoi-do-di-lam': {
    title: 'Phối đồ đi làm', titleEn: 'Workwear',
    description: 'Chọn áo, quần và phụ kiện đang có hàng phù hợp khi đi làm.',
    occasion: 'di-lam',
  },
};

export function catalogDate(product) {
  return Date.parse(product.releasedAt || '') || Date.parse(product.createdAt || '') || 0;
}

export function ownColorOptions(product) {
  return (product.colorOptions || []).filter((color) => !color.linkedProductId || color.linkedProductId === product.id);
}

export function productMetadata(product, origin, colorSlug) {
  const canonical = new URL('/product/' + encodeURIComponent(product.id), origin).href;
  const colors = ownColorOptions(product);
  const variants = (colors.length ? colors : [{
    label: product.colorLabel, image: product.image, variants: product.variants,
  }]).flatMap((color) => (color.variants?.length ? color.variants : product.variants).map((variant) => {
    const url = new URL(canonical);
    if (color.slug) url.searchParams.set('color', color.slug);
    return {
      '@type': 'Product',
      '@id': canonical + '#' + encodeURIComponent([color.slug || 'default', variant.size].join('-')),
      name: product.name + ' · ' + color.label + ' · ' + variant.size,
      color: color.label,
      size: variant.size,
      image: new URL(color.image || product.image, origin).href,
      offers: {
        '@type': 'Offer', price: product.price, priceCurrency: 'VND',
        availability: variant.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: url.href,
      },
    };
  }));
  const activeColor = colors.find((color) => color.slug === colorSlug || color.colorKey === colorSlug) || colors[0];
  const image = new URL(activeColor?.image || product.image, origin).href;
  const description = product.description || product.name;
  const base = {
    '@context': 'https://schema.org', name: product.name, description,
    image: new URL(product.image, origin).href, url: canonical,
    brand: { '@type': 'Brand', name: product.brand || 'FitMate' },
  };
  const structuredData = variants.length === 1 ? {
    ...variants[0], ...base, sku: product.sku,
  } : {
    ...base, '@type': 'ProductGroup', productGroupID: product.sku,
    variesBy: ['https://schema.org/color', 'https://schema.org/size'], hasVariant: variants,
  };
  return { title: product.name + ' | FitMate', description, canonical, image, structuredData };
}
