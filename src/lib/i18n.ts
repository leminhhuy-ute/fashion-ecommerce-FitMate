export type AppLang = 'vi' | 'en';

export const LANG_STORAGE_KEY = 'fitmate_lang_v53';

/**
 * The English copy covers only part of the site, so the language switch is hidden and everyone gets Vietnamese.
 * Set this to true once every page is translated.
 */
export const ENGLISH_READY: boolean = false;

export function getInitialLang(): AppLang {
  if (!ENGLISH_READY) return 'vi';
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {}
  return 'vi';
}

export function saveLang(lang: AppLang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}
}

/**
 * Lightweight bilingual helper — returns Vietnamese or English copy cleanly without runtime overhead.
 */
export function pickLang(lang: AppLang, vi: string, en: string): string {
  return lang === 'en' ? en : vi;
}
