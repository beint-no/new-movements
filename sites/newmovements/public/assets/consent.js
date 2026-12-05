// Cookie consent (2026-12-05). Necessary storage (bag, market cookie, checkout draft,
// Turnstile) always works. Statistics (ReAI analytics) and marketing (Meta pixel, Google Ads)
// wait for an explicit choice; closing the banner counts as "necessary only".
// The choice is kept for 12 months and can be changed from the footer at any time.
const KEY = 'nm-consent';
const VERSION = 1;
const MAX_AGE = 365 * 24 * 60 * 60 * 1000;

export function consent() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.v === VERSION && Number.isFinite(saved.at) && saved.at <= Date.now() && Date.now() - saved.at < MAX_AGE) return saved;
  } catch { /* Without storage nothing optional runs. */ }
  return null;
}

export const allowed = (kind) => consent()?.[kind] === true;

export function onConsent(listener) {
  window.addEventListener('nm:consent', (event) => listener(event.detail));
}

function expireCookie(name) {
  for (const domain of ['', '; Domain=newmovements.com', `; Domain=${location.hostname}`]) {
    document.cookie = `${name}=; Path=/; Max-Age=0${domain}`;
  }
}

function forgetMarketing() {
  for (const name of document.cookie.split('; ').map((part) => part.split('=')[0])) {
    if (/^(_fbp|_fbc|_gcl_[a-z]+|_gac_.+)$/.test(name)) expireCookie(name);
  }
  try {
    localStorage.removeItem('nm-meta-purchases');
    localStorage.removeItem('nm-google-purchases');
  } catch { /* Storage is optional. */ }
}

function save(statistics, marketing) {
  const previous = consent();
  const choice = { v: VERSION, at: Date.now(), statistics, marketing };
  try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch { /* Choice then lasts for this page only. */ }
  if (!statistics) {
    try { sessionStorage.removeItem('nm-analytics-session'); } catch { /* Storage is optional. */ }
  }
  if (!marketing) forgetMarketing();
  // A loaded Google tag cannot be unloaded; reload so a withdrawal takes effect at once.
  if (previous?.marketing && !marketing) {
    location.reload();
    return;
  }
  window.dispatchEvent(new CustomEvent('nm:consent', { detail: choice }));
}

const banner = document.querySelector('[data-cookie-banner]');
if (banner) {
  const statistics = banner.querySelector('[data-cookie-statistics]');
  const marketing = banner.querySelector('[data-cookie-marketing]');
  const options = banner.querySelector('[data-cookie-options]');
  const customize = banner.querySelector('[data-cookie-customize]');
  const saveButton = banner.querySelector('[data-cookie-save]');
  let returnFocus;

  const close = () => {
    banner.hidden = true;
    document.removeEventListener('keydown', escape);
    if (returnFocus?.isConnected) returnFocus.focus();
    returnFocus = undefined;
  };
  const escape = (event) => {
    if (event.key === 'Escape' && !banner.hidden) {
      save(false, false);
      close();
    }
  };
  const open = ({ detailed = false, focus = false } = {}) => {
    const current = consent();
    statistics.checked = current?.statistics === true;
    marketing.checked = current?.marketing === true;
    options.hidden = !detailed;
    saveButton.hidden = !detailed;
    customize.hidden = detailed;
    banner.hidden = false;
    document.addEventListener('keydown', escape);
    if (focus) banner.querySelector(detailed ? '[data-cookie-statistics]' : '[data-cookie-accept]')?.focus();
  };

  banner.querySelectorAll('[data-cookie-reject]').forEach((button) => button.addEventListener('click', () => { save(false, false); close(); }));
  banner.querySelector('[data-cookie-accept]').addEventListener('click', () => { save(true, true); close(); });
  customize.addEventListener('click', () => open({ detailed: true, focus: true }));
  saveButton.addEventListener('click', () => { save(statistics.checked, marketing.checked); close(); });
  document.querySelectorAll('[data-cookie-settings]').forEach((button) => button.addEventListener('click', () => {
    returnFocus = button;
    open({ detailed: true, focus: true });
  }));

  if (!consent()) open();
}
