// Email forms carry a Turnstile site key. The widget loads on first interaction,
// stays invisible unless Cloudflare needs a visible check, and each token is single-use.
let turnstileLoader;
const loadTurnstile = () => turnstileLoader ||= new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.async = true;
  script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile unavailable')));
  script.onerror = () => { turnstileLoader = undefined; script.remove(); reject(new Error('Turnstile unavailable')); };
  document.head.append(script);
});
const humanChecks = new WeakMap();
export const humanCheck = (form) => {
  const sitekey = form.dataset.turnstile;
  if (!sitekey) return undefined;
  let check = humanChecks.get(form);
  if (check) return check;
  check = { token: '', waiters: [], widget: undefined };
  humanChecks.set(form, check);
  const settle = (token) => { check.token = token; if (token) check.waiters.splice(0).forEach((resolve) => resolve(token)); };
  check.ready = loadTurnstile().then((turnstile) => {
    const container = document.createElement('div');
    container.className = 'turnstile-widget';
    form.append(container);
    check.widget = turnstile.render(container, {
      sitekey, action: form.dataset.turnstileAction, appearance: 'interaction-only', 'response-field': false,
      language: document.documentElement.lang || 'en',
      callback: settle, 'expired-callback': () => settle(''), 'error-callback': () => settle(''),
    });
  }).catch(() => { humanChecks.delete(form); });
  return check;
};
export const humanToken = async (form) => {
  const check = humanCheck(form);
  if (!check) return undefined;
  await check.ready;
  if (check.token) return check.token;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(''), 20000);
    check.waiters.push((token) => { clearTimeout(timer); resolve(token); });
  });
};
export const spendHumanToken = (form) => {
  const check = humanChecks.get(form);
  if (check?.widget === undefined || !window.turnstile) return;
  check.token = '';
  window.turnstile.reset(check.widget);
};
