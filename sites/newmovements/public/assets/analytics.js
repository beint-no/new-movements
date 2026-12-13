import {allowed, onConsent} from './consent.js';
let session;
let attribution;
const pathPrefix = document.body?.dataset.pathPrefix || '';
const sitePath = (path) => `${pathPrefix}${path === '/' ? '/' : path}`;
let timer;
let inFlight;
const queue = [];
const kinds = new Set(['page_view', 'product_view', 'add_to_cart', 'remove_from_cart', 'checkout_view']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Statistics wait for the shopper's cookie consent (consent.js).
const enabled = () => !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && !location.hostname.endsWith('.workers.dev') && navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1' && allowed('statistics');
const marketingAllowed = () => ['newmovements.com', 'www.newmovements.com'].includes(location.hostname) && navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1' && allowed('marketing');
const cleanTag = (value, max) => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().slice(0, max).trim();
  return trimmed || undefined;
};
const cleanHost = (value) => {
  if (typeof value !== 'string' || !value) return undefined;
  try {
    const host = new URL(value).hostname.toLowerCase().replace(/^www\./, '');
    const own = location.hostname.toLowerCase().replace(/^www\./, '');
    return host && host !== own && host.length <= 253 ? host : undefined;
  } catch { return undefined; }
};

function currentLandingAttribution(includeReferrer) {
  const params = new URL(location.href).searchParams;
  const result = {};
  const utmSource = cleanTag(params.get('utm_source'), 100);
  const utmMedium = cleanTag(params.get('utm_medium'), 100);
  const utmCampaign = cleanTag(params.get('utm_campaign'), 150);
  const utmId = cleanTag(params.get('utm_id'), 100);
  const utmContent = cleanTag(params.get('utm_content'), 150);
  const utmTerm = cleanTag(params.get('utm_term'), 150);
  const referrerHost = includeReferrer ? cleanHost(document.referrer) : undefined;
  if (utmSource) result.utmSource = utmSource;
  if (utmMedium) result.utmMedium = utmMedium;
  if (utmCampaign) result.utmCampaign = utmCampaign;
  if (utmId) result.utmId = utmId;
  if (utmContent) result.utmContent = utmContent;
  if (utmTerm) result.utmTerm = utmTerm;
  if (referrerHost) result.referrerHost = referrerHost;
  return result;
}

function initSession() {
  if (session) return;
  session = crypto.randomUUID();
  let existingSession = false;
  let savedAttr;
  try {
    const saved = JSON.parse(sessionStorage.getItem('nm-analytics-session') || 'null');
    if (saved && uuid.test(saved.id) && Date.now() - saved.at < 30 * 60 * 1000 && saved.at <= Date.now()) {
      session = saved.id;
      existingSession = true;
      if (saved.attr && typeof saved.attr === 'object' && Object.keys(saved.attr).length) savedAttr = saved.attr;
    }
    const landing = currentLandingAttribution(!existingSession);
    attribution = savedAttr || landing;
    sessionStorage.setItem('nm-analytics-session', JSON.stringify({
      id: session,
      at: Date.now(),
      ...(Object.keys(attribution).length ? {attr: attribution} : {}),
    }));
  } catch {
    attribution = currentLandingAttribution(true);
  }
}

function sessionId() {
  initSession();
  return session;
}

function sessionAttribution() {
  initSession();
  return attribution || {};
}

function schedule(delay = 5000) {
  if (timer || inFlight || !queue.length || document.readyState !== 'complete' || document.visibilityState === 'hidden' || navigator.onLine === false) return;
  timer = setTimeout(() => {
    timer = undefined;
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => void flush(), {timeout: 2000});
    else void flush();
  }, delay);
}

function flush() {
  clearTimeout(timer);
  timer = undefined;
  if (!enabled()) { queue.length = 0; return Promise.resolve(false); }
  if (inFlight) return inFlight;
  if (!queue.length) return Promise.resolve(true);
  if (navigator.onLine === false) return Promise.resolve(false);
  const batch = queue.splice(0, 25);
  batch.forEach(item => item.attempts++);
  inFlight = (async () => {
    let retry = false;
    try {
      const response = await fetch(sitePath('/reai/analytics/events'), {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({events: batch.map(item => item.event), emailVisitTracking: true, ...(marketingAllowed() ? {marketingConsent: true} : {})}), keepalive: true,
      });
      retry = response.status >= 500;
      return response.ok;
    } catch { retry = true; return false; }
    finally {
      inFlight = undefined;
      // Retry transient failures once, retaining UUIDs for server deduplication.
      if (retry && enabled()) queue.unshift(...batch.filter(item => item.attempts < 2));
      queue.splice(25);
      schedule(retry ? 15000 : 5000);
    }
  })();
  return inFlight;
}

export async function checkoutAnalytics() {
  try {
    const marketing = marketingAllowed() ? {marketingConsent: true} : {};
    if (!enabled()) return marketing;
    // Record queued cart events before linking checkout; never wait on slow tracking.
    const acknowledged = await Promise.race([flush().then(ok => ok && queue.length ? flush() : ok), new Promise(resolve => setTimeout(() => resolve(false), 200))]);
    const attr = sessionAttribution();
    return {...marketing, ...(enabled() ? {...attr, ...(acknowledged && !queue.length ? {analyticsSessionId: sessionId()} : {})} : {})};
  } catch { return {}; }
}

export function track(kind, details = {}) {
  // Analytics is best-effort and must not interrupt cart or checkout code.
  try {
    if (!enabled() || !kinds.has(kind)) return;
    const event = {id: crypto.randomUUID(), sessionId: sessionId(), kind, path: location.pathname};
    if (kind === 'page_view') {
      const recipient = new URL(location.href).searchParams.get('campaign_recipient');
      if (uuid.test(recipient)) event.campaignRecipient = recipient;
      Object.assign(event, sessionAttribution());
    }
    if (uuid.test(details.productId)) event.productId = details.productId;
    if (uuid.test(details.variantId)) event.variantId = details.variantId;
    if (Number.isFinite(details.quantity)) event.quantity = Math.min(100, Math.max(1, Math.trunc(details.quantity)));
    queue.push({event, attempts: 0});
    queue.splice(25);
    if (kind === 'add_to_cart') void flush();
    else schedule();
    return event.id;
  } catch { /* Unsupported browser APIs must not affect the storefront. */ }
}

let pageTracked = false;
function trackPage() {
  if (pageTracked || !enabled()) return;
  pageTracked = true;
  track('page_view');
  if (location.pathname.replace(new RegExp(`^${pathPrefix}(?=\\/)`), '') === '/checkout') track('checkout_view');
  schedule();
}

trackPage();
onConsent(trackPage);
window.addEventListener('load', () => schedule(), {once: true});
window.addEventListener('online', () => schedule());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flush();
  else schedule();
});
window.addEventListener('pagehide', () => void flush());
