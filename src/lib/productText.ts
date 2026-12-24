/**
 * Imported descriptions were cut at a fixed length and end in "...". Shows them up to their last whole sentence,
 * or nothing when they hold no whole sentence.
 */
export function wholeSentences(text: string): string {
  const clean = (text || '').trim();
  if (!/(\.\.\.|…)$/.test(clean)) return clean;
  const body = clean.replace(/(\.\.\.|…)$/, '');
  const end = Math.max(...['. ', '! ', '? '].map((mark) => body.lastIndexOf(mark)));
  return end >= 40 ? body.slice(0, end + 1) : '';
}
