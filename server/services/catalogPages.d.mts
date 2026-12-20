import type { Product } from '../../src/types';

export const DEFAULT_SITE_ORIGIN: string;
export const collections: Record<string, {
  title: string;
  titleEn: string;
  description: string;
  occasion: string;
  priceBelow?: number;
}>;
export function catalogDate(product: Product): number;
export function productMetadata(product: Product, origin: string, colorSlug?: string | null): {
  title: string;
  description: string;
  canonical: string;
  image: string;
  structuredData: object;
};
