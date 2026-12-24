import type { Bilingual } from '../../../server/data/brandStory.mjs';
import type { Product } from '../../types';

/** Reads the story in the page's language. A number stays on the same line as its unit. */
export const reader = (vi: boolean) => (text: Bilingual) => (vi ? text.vi : text.en).replace(/(\d) (cm|m|am)\b/g, '$1\u00a0$2');

/** Product names end in the shop's own name, which says nothing on a page about the shop. */
export const shortName = (product: Product) => product.name.replace(/\s*FitMate\b/, '');

/** Each person of the fitting team keeps one colour. */
export const TESTER_TONES: Record<string, string> = { may: '#A9E5CF', long: '#8FC1FF', na: '#FFC4D3', loc: '#FF6F4E' };
