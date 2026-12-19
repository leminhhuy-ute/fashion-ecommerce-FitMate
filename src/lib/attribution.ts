const sessionKey = 'fitmate_storefront_session';
const sourceKey = 'fitmate_storefront_utm';
const allowedToken = /^[a-z][a-z0-9_-]{0,49}$/i;
let fallbackSessionId = '';

function cleanToken(value: string | null) {
  return value && allowedToken.test(value) && !/\d{7}/.test(value) ? value.toLowerCase() : undefined;
}

export function getStorefrontAttribution() {
  try {
    let sessionId = sessionStorage.getItem(sessionKey);
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem(sessionKey, sessionId);
    }
    const params = new URLSearchParams(location.search);
    const source = cleanToken(params.get('utm_source'));
    const medium = cleanToken(params.get('utm_medium'));
    const campaign = cleanToken(params.get('utm_campaign'));
    if (source || medium || campaign) sessionStorage.setItem(sourceKey, JSON.stringify({ source, medium, campaign }));
    return { sessionId, utm: JSON.parse(sessionStorage.getItem(sourceKey) || '{}') };
  } catch {
    fallbackSessionId ||= globalThis.crypto?.randomUUID?.() || '';
    return { sessionId: fallbackSessionId };
  }
}
