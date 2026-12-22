/** "Áo sơ-mi Đen" -> " ao so mi den": no accents, lower case, only letters and digits. */
function plain(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
}

const words = (text: string) => text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);

/**
 * True when every word of the query starts some word of the text. Shoppers often type without
 * accents, so "ao so mi" finds "Áo Sơ Mi"; a word typed with accents must match them.
 */
export function matchesSearch(text: string, query: string) {
  const accented = ' ' + words(text.normalize('NFC').toLowerCase()).join(' ');
  const bare = plain(accented);
  return words(query.normalize('NFC').toLowerCase()).every((word) =>
    (plain(word) === word ? bare : accented).includes(' ' + word));
}
