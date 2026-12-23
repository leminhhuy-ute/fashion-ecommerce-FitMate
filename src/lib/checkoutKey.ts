const STORAGE_KEY = 'fitmate_checkout_key_v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * One key per purchase. Sending the same purchase again, after a lost connection or a page reload, returns the same
 * key, so the server answers with the order it already created instead of making a second one.
 */
export function getCheckoutKey(purchase: unknown): string {
  const signature = JSON.stringify(purchase);
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.signature === signature && Date.now() - saved.createdAt < MAX_AGE_MS) return saved.key;
  } catch {}
  // randomUUID is missing on plain-http addresses, such as a phone opening the shop over the local network
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ signature, key, createdAt: Date.now() }));
  } catch {}
  return key;
}

export function clearCheckoutKey() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {}
}
