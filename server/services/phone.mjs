/**
 * One spelling for each Vietnamese number: 0 followed by the national number, so 0901234567, 84901234567 and
 * +84 901 234 567 are the same. Returns null when the text is not a Vietnamese mobile or landline number.
 */
export function parseVnPhone(input) {
  const text = String(input ?? '').trim().replace(/[\s.()-]/g, '');
  const national = text.match(/^(?:\+?84|0)0?(\d{9,10})$/)?.[1];
  return national && /^(?:[35789]\d{8}|2\d{9})$/.test(national) ? `0${national}` : null;
}
