import {consent, onConsent} from './consent.js';
import {humanCheck, humanToken, spendHumanToken} from './turnstile.js';
import {track, checkoutAnalytics} from './analytics.js';
import {trackCartAddition} from './marketing.js';
document.documentElement.classList.add('has-store-js');
const CART_KEY = 'newmovements-cart-v1';
const pathPrefix = document.body.dataset.pathPrefix || '';
// The document language decides the copy this script writes; the server renders the rest.
const norwegian = /^(?:nb|no|nn)\b/i.test(document.documentElement.lang || '');
const german = /^de(?:-|$)/i.test(document.documentElement.lang || "");
const french = /^fr(?:-|$)/i.test(document.documentElement.lang || "");
const t = (en, nb, de, fr) => (french && fr !== undefined ? fr : german && de !== undefined ? de : norwegian && nb !== undefined ? nb : en);
const sitePath = (path) => `${pathPrefix}${path === '/' ? '/' : path}`;
const localHref = (href) => typeof href === 'string' && href.startsWith('/') && !href.startsWith(`${pathPrefix}/`) ? sitePath(href) : href;
const activeCurrency = document.body.dataset.currency || 'NOK';
// A language the shopper picked is kept for later visits. The server only renders links for
// languages the current market supports, so a saved choice never points at an unsupported page.
const LANGUAGE_KEY = 'newmovements-language-v1';
// A personal code in the link (?code=…, from the recycling email or page) is kept on this device and added when checkout starts.
const SAVED_CODE_KEY = 'newmovements-saved-code-v1';
const SAVED_CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,39}$/;
(() => {
  const params = new URLSearchParams(location.search);
  if (!params.has('code')) return;
  const code = (params.get('code') || '').trim().toUpperCase();
  params.delete('code');
  const query = params.toString();
  history.replaceState(history.state, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`);
  if (!SAVED_CODE_PATTERN.test(code)) return;
  try { localStorage.setItem(SAVED_CODE_KEY, JSON.stringify({ code, expiresAt: Date.now() + 30 * 86_400_000 })); } catch { /* Storage can be disabled. */ }
})();
const savedCode = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_CODE_KEY) || 'null');
    return saved && saved.expiresAt > Date.now() && SAVED_CODE_PATTERN.test(saved.code) ? saved.code : undefined;
  } catch { return undefined; }
};
const forgetSavedCode = () => { try { localStorage.removeItem(SAVED_CODE_KEY); } catch { /* Storage can be disabled. */ } };
document.addEventListener('click', (event) => {
  const choice = event.target.closest?.('[data-language-choice]');
  if (choice) { try { localStorage.setItem(LANGUAGE_KEY, choice.dataset.languageChoice); } catch { /* Storage can be disabled. */ } }
});
(() => {
  let saved = null;
  try { saved = localStorage.getItem(LANGUAGE_KEY); } catch { return; }
  if (saved === null || saved === pathPrefix) return;
  const link = document.querySelector(`[data-language-choice="${CSS.escape(saved)}"]:not([aria-current])`);
  if (link) location.replace(link.href + location.hash);
})();
const activeMarket = document.body.dataset.market || 'default';
// Black Week gift (see sites/newmovements/gift-offer.mjs): one free waterproofing spray with shoes.
const giftOffer = (() => {
  try {
    const offer = JSON.parse(document.body.dataset.giftOffer || 'null');
    return offer && offer.currency === activeCurrency && Date.now() < Date.parse(offer.endsAt) ? offer : null;
  } catch { return null; }
})();
const GIFT_STATE_KEY = 'newmovements-gift-v1';
const giftState = () => { try { return JSON.parse(sessionStorage.getItem(GIFT_STATE_KEY) || '{}'); } catch { return {}; } };
const setGiftState = (next) => { try { sessionStorage.setItem(GIFT_STATE_KEY, JSON.stringify({ ...giftState(), ...next })); } catch { /* Storage can be disabled. */ } };
// Shoe care never qualifies for the gift: the server's list plus whatever the bag currently offers.
const careHandles = () => new Set([...(giftOffer?.careHandles || []), ...[...document.querySelectorAll('[data-cart-upsell]')].flatMap((input) => { try { return [JSON.parse(input.dataset.cartUpsell).product.handle]; } catch { return []; } })]);
const giftQualifies = (items) => !!giftOffer && items.some((item) => item.handle !== giftOffer.handle && !careHandles().has(item.handle) && !/gift-card|gavekort/i.test(item.handle || ''));
const giftItem = (items) => (giftQualifies(items) ? items.find((item) => item.handle === giftOffer.handle) || null : null);
const giftValue = (items) => Number(giftItem(items)?.price || 0);
const cartTotal = (items) => items.reduce((sum, item) => sum + item.price * item.quantity, 0) - giftValue(items);
const isGiftLine = (item, items) => giftItem(items)?.variant === item.variant;
const h = (tag, attrs, ...children) => {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'value' && (tag === 'input' || tag === 'option')) node.value = String(v);
      else node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const child of children) {
    if (child == null || child === false) continue;
    if (Array.isArray(child)) node.append(...child.filter((c) => c != null && c !== false));
    else node.append(child);
  }
  return node;
};
const giftBadgeNodes = (item, items) => (isGiftLine(item, items) ? [' ', h('span', { class: 'gift-badge' }, t('Gift', 'Gave', 'Geschenk', 'Cadeau'))] : []);
// The gift line shows its normal price struck through and one unit at zero.
const linePriceNodes = (item, items) => (isGiftLine(item, items)
  ? [item.quantity > 1 ? `${item.quantity} × ` : '', h('s', null, money(item.price, item.currency || 'NOK')), ` ${money(item.price * (item.quantity - 1), item.currency || 'NOK')}`]
  : [`${item.quantity} × ${money(item.price, item.currency || 'NOK')}`]);
let syncingGift = false;
let cartRepricing = false;
let cartPriceRequest = 0;
let cartPriceFailed = false;
let unavailableMarketVariants = new Set();
let cartPrices = new Map();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let checkoutStockIssues = new Map();
let cartRevision = 0;

const cartItems = (stored) => {
  try {
    const items = JSON.parse(stored || '[]');
    return Array.isArray(items) ? items : [];
  } catch { return []; }
};
const storedCart = () => cartItems(localStorage.getItem(CART_KEY));
const readCart = () => storedCart().map((item) => ({ ...item, ...cartPrices.get(item.variant) }));
const cartVariantKey = (items) => [...new Set(items.map((item) => item.variant))].sort().join(',');
const hasUnavailableCartItems = (items) => items.some((item) => unavailableMarketVariants.has(item.variant));
const writeCart = (items) => {
  const previous = storedCart();
  const previousByVariant = new Map(previous.map((item) => [item.variant, item]));
  const previousGift = giftItem(previous)?.variant;
  const nextGift = giftItem(items)?.variant;
  for(const item of items) {
    const delta=item.quantity-(previous.find(p=>p.variant===item.variant)?.quantity||0);
    if(delta>0) {
      const eventId=track('add_to_cart',{productId:item.id,variantId:item.variant,quantity:delta});
      const freeUnits = item.variant === nextGift && item.variant !== previousGift ? 1 : 0;
      trackCartAddition(item, delta, eventId, delta - freeUnits);
    }
  }
  for(const item of previous) {
    const delta=item.quantity-(items.find(p=>p.variant===item.variant)?.quantity||0);
    if(delta>0) track('remove_from_cart',{productId:item.id,variantId:item.variant,quantity:delta});
  }
  // Shared storage tracks cart edits. Live market prices belong to this page.
  const serialized = JSON.stringify(items.map((item) => ({
    ...(previousByVariant.get(item.variant) || item),
    quantity: item.quantity,
  })));
  if (localStorage.getItem(CART_KEY) !== serialized) localStorage.setItem(CART_KEY, serialized);
  cartRevision += 1;
  checkoutStockIssues.clear();
  document.querySelectorAll('[data-checkout-error]').forEach((node) => { node.hidden = true; });
  updateCount();
  renderDrawerCart();
  if (giftOffer && !syncingGift) { syncingGift = true; try { syncGift(); } catch { /* Bag still works without the gift. */ } finally { syncingGift = false; } }
};
const updateCount = () => {
  const count = readCart().reduce((total, item) => total + Number(item.quantity || 0), 0);
  document.querySelectorAll('[data-cart-count]').forEach((node) => {
    node.textContent = String(count);
    node.hidden = count === 0;
  });
};
const money = (value, currency = activeCurrency) => new Intl.NumberFormat(french ? 'fr-FR' : german ? 'de-DE' : norwegian ? 'nb-NO' : 'en-GB', {
  style: 'currency', currency, currencyDisplay: 'code', maximumFractionDigits: Number(value) % 1 ? 2 : 0,
}).format(Number(value));
const plainMoney = (value) => new Intl.NumberFormat('nb-NO', { maximumFractionDigits: Number(value) % 1 ? 2 : 0 }).format(Number(value));
const escapeHtml = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
// Option names come from ReAI in English; the cart shows them in the page language.
const OPTION_LABELS = { Size: ['Size', 'Størrelse', 'Größe', 'Pointure'], Color: ['Color', 'Farge', 'Farbe', 'Couleur'], Colour: ['Colour', 'Farge', 'Farbe', 'Couleur'] };
const cartOptions = (item) => Array.isArray(item.options)
  ? item.options.filter((option) => option.name && option.value && option.value !== 'Default Title').map((option) => `${OPTION_LABELS[option.name] ? t(...OPTION_LABELS[option.name]) : option.name}: ${option.value}`).join(' · ')
  : item.label ? t(`Size ${item.label}`, `Størrelse ${item.label}`, "Größe " + (item.label) + "", `Pointure ${item.label}`) : '';
const cartStockMessage = (issue) => issue.maximumQuantity === 0
  ? t('Sold out — remove this item to continue.', 'Utsolgt – fjern varen for å gå videre.', "Ausverkauft — entferne diesen Artikel, um fortzufahren.", 'Épuisé — supprimez cet article pour continuer.')
  : t(`Only ${issue.maximumQuantity} available for this bag. Reduce the quantity to continue.`, `Bare ${issue.maximumQuantity} på lager. Reduser antallet for å gå videre.`, "Nur " + (issue.maximumQuantity) + " für diesen Warenkorb verfügbar. Reduziere die Menge, um fortzufahren.", `Seulement ${issue.maximumQuantity} disponible(s) pour ce panier. Réduisez la quantité pour continuer.`);
const cartStockNoticeNodes = (item) => {
  if (unavailableMarketVariants.has(item.variant)) {
    return [h('p', { class: 'cart-stock-issue', role: 'alert' }, t('Unavailable for this delivery country — remove this item to continue.', 'Ikke tilgjengelig for dette leveringslandet – fjern varen for å gå videre.', "Für dieses Lieferland nicht verfügbar — entferne diesen Artikel, um fortzufahren.", 'Indisponible pour ce pays de livraison — supprimez cet article pour continuer.'))];
  }
  const issue = checkoutStockIssues.get(item.variant);
  if (!issue) return [];
  const hasSize = item.options?.some((option) => /^(size|størrelse)$/i.test(option.name)) || item.label;
  return [
    h('p', { class: 'cart-stock-notice' }, cartStockMessage(issue)),
    issue.maximumQuantity > 0
      ? h('button', { type: 'button', 'data-cart-stock-adjust': item.variant }, t(`Change quantity to ${issue.maximumQuantity}`, `Endre antallet til ${issue.maximumQuantity}`, "Menge auf " + (issue.maximumQuantity) + " ändern", `Passer la quantité à ${issue.maximumQuantity}`))
      : h('a', { class: 'cart-stock-action', href: localHref(item.url || `/products/${item.handle}`) }, hasSize ? t('Choose another size', 'Velg en annen størrelse', "Andere Größe wählen", 'Choisir une autre pointure') : t('View product', 'Se produktet', "Produkt ansehen", 'Voir le produit')),
  ];
};
if (!document.querySelector('[data-drawer-backdrop]')) {
  document.querySelector('.site-header')?.after(
    h('div', { class: 'drawer-backdrop', 'data-drawer-backdrop': '', hidden: true }),
    h('dialog', { class: 'store-drawer search-drawer', 'aria-label': t('Search', 'Søk', "Suche", 'Rechercher'), 'data-search-drawer': '' },
      h('header', null,
        h('h2', null, t('Search', 'Søk', "Suche", 'Rechercher')),
        h('button', { type: 'button', 'data-drawer-close': '' }, t('Close', 'Lukk', "Schließen", 'Fermer')),
      ),
      h('form', { role: 'search', 'data-predictive-search': '' },
        h('label', { class: 'sr-only', for: 'predictive-query' }, t('Search products', 'Søk etter produkter', "Produkte suchen", 'Rechercher des produits')),
        h('input', { id: 'predictive-query', name: 'q', type: 'search', autocomplete: 'off', placeholder: t('Search shoes, styles, materials', 'Søk etter sko, stiler og materialer', "Schuhe, Styles, Materialien suchen", 'Rechercher chaussures, modèles, matériaux') }),
        h('button', { type: 'submit' }, t('View all', 'Se alle', "Alle ansehen", 'Tout voir')),
      ),
      h('p', { 'data-predictive-status': '', role: 'status', 'aria-live': 'polite' }, t('Start typing to search the live catalog.', 'Skriv for å søke i den oppdaterte katalogen.', "Beginne zu tippen, um den Live-Katalog zu durchsuchen.", 'Commencez à taper pour rechercher dans le catalogue en direct.')),
      h('div', { class: 'predictive-results', 'data-predictive-results': '' }),
    ),
    h('dialog', { class: 'store-drawer cart-drawer', 'aria-label': t('Shopping bag', 'Handlekurv', "Warenkorb", 'Panier'), 'data-cart-drawer': '' },
      h('header', null,
        h('h2', null, t('Your bag', 'Handlekurven din', "Dein Warenkorb", 'Votre panier')),
        h('button', { type: 'button', 'data-drawer-close': '' }, t('Close', 'Lukk', "Schließen", 'Fermer')),
      ),
      h('div', { 'data-drawer-cart-items': '' }),
      h('footer', null,
        h('p', null, h('span', null, t('Subtotal', 'Delsum', "Zwischensumme", 'Sous-total')), h('strong', { 'data-drawer-subtotal': '' }, 'NOK 0')),
        h('a', { href: sitePath('/cart') }, t('View bag', 'Se handlekurven', "Warenkorb ansehen", 'Voir le panier')),
      ),
    ),
  );
}
const showToast = (message) => {
  const toast = document.querySelector('[data-cart-toast]');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 2600);
};
const addCartItem = (product, variant, quantity = 1) => {
  if (!UUID.test(variant?.id || '')) return false;
  const items = readCart();
  const safeQuantity = Math.max(1, Math.min(20, Number(quantity || 1)));
  const existing = items.find((item) => item.variant === variant.id);
  if (existing) existing.quantity = Math.min(20, existing.quantity + safeQuantity);
  else items.push({
    id: product.id,
    variant: variant.id,
    handle: product.handle,
    title: product.title,
    url: product.url || `/products/${product.handle}`,
    label: variant.label || '',
    image: product.image || '',
    imageAlt: product.imageAlt || product.title || t('New Movements product image', 'Produktbilde fra New Movements', "New Movements Produktbild", 'Image produit New Movements'),
    price: Number(variant.price),
    currency: activeCurrency,
    market: activeMarket,
    quantity: safeQuantity,
  });
  writeCart(items);
  if (cartDrawer?.getAttribute('aria-hidden') !== 'false') showToast(t(`${safeQuantity} × ${product.title} added to your bag.`, `${safeQuantity} × ${product.title} lagt i handlekurven.`, `${safeQuantity} × ${product.title} wurde dem Warenkorb hinzugefügt.`, `${safeQuantity} × ${product.title} ajouté à votre panier.`));
  return true;
};

const siteHeader = document.querySelector('.site-header');
const menuButton = document.querySelector('[data-menu-toggle], .menu-toggle');
const mobileNav = document.querySelector('[data-mobile-nav]');
const syncMobileNavTop = () => {
  if (!mobileNav || !siteHeader) return;
  const top = Math.max(0, Math.round(siteHeader.getBoundingClientRect().bottom));
  mobileNav.style.setProperty('--mobile-nav-top', `${top}px`);
};
const setMenu = (open) => {
  if (open) syncMobileNavTop();
  menuButton?.setAttribute('aria-expanded', String(open));
  mobileNav?.classList.toggle('is-open', open);
  document.documentElement.classList.toggle('menu-open', open);
  document.body.classList.toggle('menu-open', open);
  if (open && mobileNav) mobileNav.scrollTop = 0;
};
menuButton?.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
mobileNav?.addEventListener('click', (event) => { if (event.target.closest('a')) setMenu(false); });
window.addEventListener('resize', () => { if (mobileNav?.classList.contains('is-open')) syncMobileNavTop(); });

// Men, Women and About open wide panels on hover, focus or click; only one is open at a time.
const navToggles = [...document.querySelectorAll('[data-nav-toggle]')];
const megaBackdrop = document.querySelector('[data-mega-backdrop]');
const navPanelFor = (toggle) => document.getElementById(toggle.getAttribute('aria-controls'));
// Panel and mobile-menu images carry data-nav-src and load the first time they are shown.
const loadNavImages = (root) => root?.querySelectorAll('img[data-nav-src]').forEach((image) => {
  image.src = image.dataset.navSrc;
  image.removeAttribute('data-nav-src');
});
let navCloseTimer = 0;
const setNavPanel = (toggle, open) => {
  clearTimeout(navCloseTimer);
  for (const item of navToggles) {
    const isOpen = open && item === toggle;
    const panel = navPanelFor(item);
    item.setAttribute('aria-expanded', String(isOpen));
    if (!panel) continue;
    panel.setAttribute('aria-hidden', String(!isOpen));
    panel.dataset.open = String(isOpen);
    panel.inert = !isOpen;
    if (isOpen) loadNavImages(panel);
  }
  document.body.classList.toggle('mega-open', navToggles.some((item) => item.getAttribute('aria-expanded') === 'true'));
};
const closeNavPanels = () => setNavPanel(null, false);
const scheduleDropdownClose = () => {
  clearTimeout(navCloseTimer);
  navCloseTimer = setTimeout(closeNavPanels, 140);
};
const cancelDropdownClose = () => clearTimeout(navCloseTimer);
for (const toggle of navToggles) {
  const panel = navPanelFor(toggle);
  toggle.addEventListener('click', () => {
    const supportsHover = window.matchMedia('(hover: hover)').matches;
    setNavPanel(toggle, supportsHover || toggle.getAttribute('aria-expanded') !== 'true');
  });
  toggle.addEventListener('mouseenter', () => setNavPanel(toggle, true));
  toggle.addEventListener('mouseleave', scheduleDropdownClose);
  toggle.addEventListener('focus', () => setNavPanel(toggle, true));
  panel?.addEventListener('mouseenter', cancelDropdownClose);
  panel?.addEventListener('mouseleave', scheduleDropdownClose);
}
megaBackdrop?.addEventListener('click', closeNavPanels);
const insideNav = (target) => navToggles.some((toggle) => toggle.contains(target) || navPanelFor(toggle)?.contains(target));
document.addEventListener('focusin', (event) => { if (!insideNav(event.target)) closeNavPanels(); });
document.addEventListener('pointerdown', (event) => { if (!insideNav(event.target)) closeNavPanels(); });
document.addEventListener('keydown', (event) => {
  const open = navToggles.find((toggle) => toggle.getAttribute('aria-expanded') === 'true');
  if (event.key === 'Escape' && open) { closeNavPanels(); open.focus(); }
});
closeNavPanels();

// Mobile menu tabs (Men, Women, About); Reviews is a plain link.
const mobileTabs = [...document.querySelectorAll('[data-mnav-tab]')];
const selectMobileTab = (tab) => {
  for (const item of mobileTabs) {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    const panel = document.getElementById(item.getAttribute('aria-controls'));
    if (panel) panel.hidden = !selected;
  }
};
mobileTabs.forEach((tab) => tab.addEventListener('click', () => selectMobileTab(tab)));
menuButton?.addEventListener('click', () => loadNavImages(mobileNav));

// "Ship to" in the mobile menu and the footer opens the header's country dialog.
// On mobile the shoe categories scroll sideways: start with the current one in view.
const currentCategory = document.querySelector('[data-category-row] [aria-current]');
if (currentCategory) currentCategory.parentElement.scrollLeft = Math.max(0, currentCategory.offsetLeft - 48);

document.querySelectorAll('[data-country-proxy]').forEach((button) => button.addEventListener('click', () => {
  setMenu(false);
  const opener = document.querySelector('[data-country-open]');
  if (opener && !opener.hidden) opener.click();
  else document.querySelector('[data-market-select]')?.focus();
}));

const backdrop = document.querySelector('[data-drawer-backdrop]');
const searchDrawer = document.querySelector('[data-search-drawer]');
const cartDrawer = document.querySelector('[data-cart-drawer]');
const cartUpsells = cartDrawer?.querySelector('[data-cart-upsells]');
const upsellStatus = cartUpsells?.querySelector('[data-cart-upsell-status]');
const upsellChoices = [...(cartUpsells?.querySelectorAll('[data-cart-upsell]') || [])].flatMap((input) => {
  try {
    const selection = JSON.parse(input.dataset.cartUpsell);
    return UUID.test(selection.variant?.id || '') ? [{ ...selection, input, row: input.closest('[data-cart-upsell-row]') }] : [];
  } catch { return []; }
});
let upsellAvailability = null;
let checkingUpsellStock = false;
let upsellStockFailed = false;
let drawerOpener = null;
const closeDrawers = () => {
  [searchDrawer, cartDrawer].forEach((drawer) => { if (drawer?.open) drawer.close(); });
  if (backdrop) backdrop.hidden = true;
  document.body.classList.remove('drawer-open');
  drawerOpener?.focus();
  drawerOpener = null;
};
const openDrawer = (drawer, opener) => {
  [searchDrawer, cartDrawer].forEach((item) => { if (item?.open) item.close(); });
  const toast = document.querySelector('[data-cart-toast]');
  if (toast) toast.hidden = true;
  drawerOpener = opener;
  drawer?.showModal();
  if (backdrop) backdrop.hidden = false;
  document.body.classList.add('drawer-open');
  drawer?.querySelector('input,button,a')?.focus();
};
document.querySelectorAll('[data-search-open], .utility-nav a[href$="/search"]').forEach((button) => button.addEventListener('click', (event) => { event.preventDefault(); openDrawer(searchDrawer, button); }));
document.querySelectorAll('[data-cart-open], .utility-nav a[href$="/cart"], .site-nav>a[href$="/cart"]').forEach((button) => button.addEventListener('click', (event) => { event.preventDefault(); renderDrawerCart(); openDrawer(cartDrawer, button); refreshUpsellStock(); }));
[searchDrawer, cartDrawer].forEach((drawer) => {
  drawer?.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const choices = [...drawer.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href],select:not(:disabled),[tabindex="0"]')].filter((element) => element.getClientRects().length);
    const first = choices[0], last = choices.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  });
  drawer?.addEventListener('cancel', (event) => { event.preventDefault(); closeDrawers(); });
  drawer?.addEventListener('click', (event) => { if (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left) closeDrawers(); });
});
document.querySelectorAll('[data-drawer-close]').forEach((button) => button.addEventListener('click', closeDrawers));
backdrop?.addEventListener('click', closeDrawers);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { setMenu(false); closeNavPanels(); closeDrawers(); }
});

function renderDrawerCart() {
  const list = document.querySelector('[data-drawer-cart-items]');
  const subtotal = document.querySelector('[data-drawer-subtotal]');
  if (!list) return;
  const items = readCart();
  if (items.length) {
    list.replaceChildren(...items.map((item, index) => h('article', {
      class: `drawer-cart-line${checkoutStockIssues.has(item.variant) ? ' has-stock-issue' : ''}`,
      'data-drawer-cart-index': index,
    },
      item.image
        ? h('img', { src: item.image, alt: item.imageAlt || t(`${item.title} product image`, `Produktbilde av ${item.title}`, `${item.title} Produktbild`, `Image du produit ${item.title}`) })
        : h('div', { class: 'drawer-cart-placeholder' }),
      h('div', null,
        h('a', { href: localHref(item.url || `/products/${item.handle}`) }, item.title),
        h('span', null, cartOptions(item) ? `${cartOptions(item)} · ` : '', ...linePriceNodes(item, items), ...giftBadgeNodes(item, items)),
        ...cartStockNoticeNodes(item),
        h('label', { class: 'drawer-quantity' },
          t('Quantity', 'Antall', "Menge", 'Quantité'),
          h('input', {
            'data-drawer-quantity': '',
            type: 'number',
            min: 1,
            max: 20,
            inputmode: 'numeric',
            value: item.quantity,
            'aria-label': t(`Quantity for ${item.title}`, `Antall for ${item.title}`, `Menge für ${item.title}`, `Quantité pour ${item.title}`),
          }),
        ),
        h('button', { type: 'button', 'data-drawer-remove': '' }, t('Remove', 'Fjern', "Entfernen", 'Supprimer')),
      ),
    )));
  } else {
    list.replaceChildren(
      h('div', { class: 'drawer-empty' },
        h('p', null, t('Your bag is empty.', 'Handlekurven din er tom.', "Dein Warenkorb ist leer.", 'Votre panier est vide.')),
        h('a', { href: sitePath('/collections/all') }, t('Continue shopping', 'Fortsett å handle', "Weiter einkaufen", 'Continuer mes achats')),
      ),
    );
  }
  if (subtotal) subtotal.textContent = cartRepricing ? t('Updating prices…', 'Oppdaterer priser …', "Preise werden aktualisiert…", 'Mise à jour des prix…') : cartPriceFailed || hasUnavailableCartItems(items) ? t('Price unavailable', 'Pris utilgjengelig', "Preis nicht verfügbar", 'Prix indisponible') : money(cartTotal(items));
  syncCartUpsells(items);
  cartDrawer.querySelectorAll('[data-checkout-start]').forEach((button) => { button.disabled = !items.length || checkoutPending || cartRepricing || cartPriceFailed || hasUnavailableCartItems(items); });
}

function syncCartUpsells(items = readCart()) {
  const selected = new Set(items.map((item) => item.variant));
  let shown = 0;
  upsellChoices.forEach(({ input, row, variant }) => {
    const inCart = selected.has(variant.id);
    const available = upsellAvailability?.has(variant.id);
    input.checked = inCart;
    input.disabled = !inCart && (checkingUpsellStock || !available);
    row.hidden = !inCart && (upsellAvailability === null || !available || shown >= 2);
    if (!row.hidden) shown++;
  });
  if (cartUpsells) cartUpsells.hidden = !items.length || !upsellChoices.some(({ row }) => !row.hidden);
  if (upsellStatus) {
    upsellStatus.textContent = checkingUpsellStock
      ? t('Checking shoe-care availability…', 'Sjekker lagerstatus for skopleie …', "Verfügbarkeit der Schuhpflege wird geprüft…", 'Vérification de la disponibilité des produits d’entretien…')
      : upsellStockFailed ? t('We could not check shoe-care stock. Reopen your bag to try again.', 'Vi klarte ikke å sjekke lagerstatus for skopleie. Åpne handlekurven igjen for å prøve på nytt.', "Wir konnten den Bestand der Schuhpflege nicht prüfen. Öffne deinen Warenkorb erneut, um es noch einmal zu versuchen.", 'Nous n’avons pas pu vérifier le stock des produits d’entretien. Rouvrez votre panier pour réessayer.') : '';
    upsellStatus.hidden = !checkingUpsellStock && !upsellStockFailed;
  }
}

// Adds the gift once the spray is confirmed in stock, and removes an automatically added
// gift when no shoes remain. A shopper who unchecks the gift keeps that choice this session.
function syncGift() {
  if (!giftOffer) return false;
  const choice = upsellChoices.find(({ product }) => product.handle === giftOffer.handle);
  const items = readCart();
  const inCart = items.some((item) => item.handle === giftOffer.handle);
  const state = giftState();
  if (giftQualifies(items)) {
    if (!inCart && !state.declined && choice && upsellAvailability?.has(choice.variant.id)) {
      setGiftState({ auto: true });
      addCartItem(choice.product, choice.variant);
      return true;
    }
  } else if (inCart && state.auto) {
    setGiftState({ auto: false });
    writeCart(items.filter((item) => item.handle !== giftOffer.handle));
    return true;
  }
  return false;
}

async function refreshUpsellStock() {
  if (!upsellChoices.length || !readCart().length || checkingUpsellStock) return;
  checkingUpsellStock = true;
  upsellStockFailed = false;
  upsellAvailability = null;
  syncCartUpsells();
  try {
    const query = new URLSearchParams(upsellChoices.map(({ variant }) => ['variantId', variant.id]));
    const response = await fetch(sitePath(`/reai/availability?${query}`), { cache: 'no-store' });
    if (!response.ok) throw new Error('Availability unavailable');
    const result = await response.json();
    upsellAvailability = new Set((result.variants || []).filter((variant) => variant.status === 'AVAILABLE').map((variant) => variant.variantId));
  } catch {
    upsellStockFailed = true;
  } finally {
    checkingUpsellStock = false;
    syncCartUpsells();
    if (syncGift()) renderCart();
  }
}

cartUpsells?.addEventListener('change', (event) => {
  const choice = upsellChoices.find(({ input }) => input === event.target);
  if (!choice) return;
  if (giftOffer && choice.product.handle === giftOffer.handle) setGiftState(choice.input.checked ? { declined: false, auto: false } : { declined: true, auto: false });
  if (choice.input.checked) {
    if (checkingUpsellStock || !upsellAvailability?.has(choice.variant.id)) return syncCartUpsells();
    addCartItem(choice.product, choice.variant);
  } else {
    writeCart(readCart().filter((item) => item.variant !== choice.variant.id));
  }
  renderCart();
});
cartDrawer?.addEventListener('change', (event) => {
  if (!event.target.matches('[data-drawer-quantity]')) return;
  const input = event.target;
  const index = Number(input.closest('[data-drawer-cart-index]').dataset.drawerCartIndex);
  const quantity = Number(input.value);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return input.reportValidity();
  const items = readCart();
  if (!items[index]) return;
  items[index].quantity = quantity; writeCart(items); renderCart();
});
cartDrawer?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-drawer-remove]');
  if (!button) return;
  const index = Number(button.closest('[data-drawer-cart-index]')?.dataset.drawerCartIndex);
  const items = readCart();
  if (giftOffer && items[index]?.handle === giftOffer.handle) setGiftState({ declined: true, auto: false });
  items.splice(index, 1);
  writeCart(items);
  renderCart();
});

const variant = document.querySelector('[data-product-variant]');
const add = document.querySelector('[data-add-to-cart]');
const productPrice = document.querySelector('[data-product-price]');
const syncVariant = () => {
  if (!variant || !add) return;
  const option = variant.selectedOptions[0];
  add.dataset.variant = option?.value || '';
  const exactProductUrl = new URL(add.dataset.url, location.origin); exactProductUrl.searchParams.delete('variant');
  if (option?.value) exactProductUrl.searchParams.set('variant', option.value);
  add.dataset.url = exactProductUrl.pathname + exactProductUrl.search;
  add.dataset.label = option?.dataset.label || '';
  add.dataset.price = option?.dataset.price || '';
  add.disabled = option?.dataset.available !== 'true' || !UUID.test(add.dataset.variant);
  const unavailable = add.disabled;
  const unknown = option?.dataset.available === 'unknown';
  add.textContent = !option?.value ? (add.dataset.chooseLabel || t('Select your size', 'Velg størrelse', "Wähle deine Größe", 'Choisissez votre pointure')) : unknown ? t('Check availability', 'Sjekk tilgjengelighet', "Verfügbarkeit prüfen", 'Vérifier la disponibilité') : unavailable ? t('Notify me', 'Varsle meg', "Benachrichtige mich", 'Me prévenir') : t('Add to cart', 'Legg i handlekurv', "In den Warenkorb", 'Ajouter au panier');
  add.dataset.checkStock = String(unknown);
  add.disabled = !option?.value;
  add.dataset.notify = String(unavailable && !!option?.value);
  const mobileAction = document.querySelector('[data-mobile-purchase-action]');
  if (mobileAction) mobileAction.textContent = !option?.value ? t('Choose size', 'Velg størrelse', "Größe wählen", 'Choisir la pointure') : unknown ? t('Check availability', 'Sjekk tilgjengelighet', "Verfügbarkeit prüfen", 'Vérifier la disponibilité') : unavailable ? t('Notify me', 'Varsle meg', "Benachrichtige mich", 'Me prévenir') : t(`Add to bag · ${money(option.dataset.price)}`, `Legg i handlekurv · ${money(option.dataset.price)}`, "In den Warenkorb · " + (money(option.dataset.price)) + "", `Ajouter au panier · ${money(option.dataset.price)}`);
  document.querySelectorAll('[data-color-link]').forEach((link) => {
    try {
      const choices = JSON.parse(link.dataset.colorVariants);
      const match = choices.find((entry) => entry.options?.some((value) => value.name.toLowerCase() === 'size' && value.value === option?.dataset.label));
      const url = new URL(link.href); url.searchParams.delete('variant');
      if (match) url.searchParams.set('variant', match.id);
      link.href = url.href;
    } catch { /* The ordinary link remains usable. */ }
  });
  const sizeStatus = document.querySelector('[data-size-status]');
  const guideLink = document.querySelector('.product-size-picker .size-guide-link');
  if (guideLink) {
    const guideUrl = new URL(guideLink.href);
    const size = option?.dataset.label || '';
    if (/^\d+(?:\.\d+)?$/.test(size)) guideUrl.searchParams.set('size', size);
    else guideUrl.searchParams.delete('size');
    guideLink.href = guideUrl.href;
  }
  document.querySelectorAll('.recommendations .product-card').forEach((card) => {
    try {
      const data = JSON.parse(card.querySelector('[data-card-product]').textContent);
      const selectedSize = option?.dataset.label;
      const match = data.variants.find((variant) => variant.label === selectedSize && variant.available);
      card.hidden = !!selectedSize && !match;
      card.dataset.selectedVariant = match?.id || '';
      card.querySelectorAll('a').forEach((link) => { const url = new URL(link.href); url.searchParams.delete('variant'); if (match) url.searchParams.set('variant', match.id); link.href = url.href; });
    } catch { /* Static recommendations remain usable. */ }
  });
  const recommendations = document.querySelector('.recommendations');
  if (recommendations) recommendations.hidden = ![...recommendations.querySelectorAll('.product-card')].some((card) => !card.hidden);
  const notify = document.querySelector('[data-stock-notification]');
  const notifySize = notify?.querySelector('select[name="variantId"]');
  const canNotify = notifySize && [...notifySize.options].some(item => item.value === add.dataset.variant);
  if (sizeStatus) sizeStatus.textContent = unknown
    ? t('Live stock could not be checked. Please try again.', 'Vi klarte ikke å sjekke lagerstatus. Prøv igjen.', "Der Live-Bestand konnte nicht geprüft werden. Bitte versuche es erneut.", 'Impossible de vérifier le stock en direct. Veuillez réessayer.')
    : option?.dataset.available === 'false'
      ? canNotify ? t('This size is sold out. Press “Notify me” and we’ll email you once when it is back.', 'Denne størrelsen er utsolgt. Trykk «Varsle meg», så får du én e-post når den er tilbake.', "Diese Größe ist ausverkauft. Klicke auf „Benachrichtige mich“, und du bekommst eine E-Mail, sobald sie wieder da ist.", 'Cette pointure est épuisée. Cliquez sur « Me prévenir » pour recevoir un seul e-mail à son retour.') : t('This option is currently unavailable.', 'Dette alternativet er ikke tilgjengelig nå.', "Diese Option ist derzeit nicht verfügbar.", 'Cette option est actuellement indisponible.')
      : '';
  if (canNotify) notifySize.value = add.dataset.variant;
  if (productPrice && add.dataset.price) productPrice.textContent = money(add.dataset.price);
  document.querySelectorAll('[data-variant-choice]').forEach((button) => {
    const selected = button.dataset.variantChoice === add.dataset.variant;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
};
variant?.addEventListener('change', syncVariant);
document.querySelectorAll('[data-variant-choice]').forEach((button) => button.addEventListener('click', () => {
  if (!variant) return;
  variant.value = button.dataset.variantChoice || '';
  variant.dispatchEvent(new Event('change', { bubbles: true }));
  if (add?.dataset.notify === 'true') openWaitlist();
}));
syncVariant();

// The waitlist opens when a shopper picks a sold-out size, and again from "Notify me".
const waitlist = document.querySelector('[data-stock-notification]');
function openWaitlist() {
  const form = waitlist?.querySelector('form');
  if (!form || waitlist.open || form.elements.variantId.value !== add.dataset.variant) return;
  const size = document.querySelector('[data-variant-choice].is-selected');
  const label = size ? [...size.childNodes].map((node) => node.textContent.trim()).filter(Boolean).join(' · ') : add.dataset.label;
  waitlist.querySelector('[data-waitlist-choice]').textContent = ` · ${label}`;
  waitlist.querySelector('[data-stock-status]').textContent = '';
  form.elements.consent.checked = form.elements.consent.defaultChecked;
  waitlist.showModal();
  // On phones the keyboard would cover the form before it has been read.
  if (matchMedia('(pointer: fine)').matches) form.elements.email.focus();
}
waitlist?.querySelector('[data-waitlist-close]').addEventListener('click', () => waitlist.close());
waitlist?.addEventListener('click', (event) => { if (event.target === waitlist) waitlist.close(); });

// EU, US or UK on the size buttons. The choice lasts for this visit; the order is always in EU.
const sizeUnitButtons = [...document.querySelectorAll('[data-size-unit]')];
const showSizeUnit = (unit) => {
  sizeUnitButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.sizeUnit === unit)));
  document.querySelectorAll('[data-variant-choice][data-eu]').forEach((button) => {
    const label = button.dataset[unit];
    button.textContent = label;
    button.dataset.stockLabel ??= button.getAttribute('aria-label') || '';
    if (button.dataset.stockLabel) button.setAttribute('aria-label', unit === 'eu' ? button.dataset.stockLabel : `${label}, ${button.dataset.stockLabel}`);
    if (unit === 'eu') return;
    const note = document.createElement('small');
    note.textContent = button.dataset.eu;
    button.append(' ', note);
  });
  const audienceNote = document.querySelector('[data-size-audience-note]');
  if (audienceNote) audienceNote.hidden = unit === 'eu';
};
if (sizeUnitButtons.length) {
  sizeUnitButtons.forEach((button) => button.addEventListener('click', () => {
    showSizeUnit(button.dataset.sizeUnit);
    try { sessionStorage.setItem('nm-size-unit', button.dataset.sizeUnit); } catch { /* The switch still works on this page. */ }
  }));
  let savedUnit = '';
  try { savedUnit = sessionStorage.getItem('nm-size-unit') || ''; } catch { /* Start in EU. */ }
  if (savedUnit === 'us' || savedUnit === 'uk') showSizeUnit(savedUnit);
}

// Product information: tabs on wide screens, sections that open on their own on phones.
document.querySelectorAll('[data-product-tabs]').forEach((root) => {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const toggles = [...root.querySelectorAll('.product-tab-toggle')];
  const show = (toggle, open) => {
    toggle.setAttribute('aria-expanded', String(open));
    document.getElementById(toggle.getAttribute('aria-controls')).hidden = !open;
  };
  const select = (index, focus = false) => {
    tabs.forEach((tab, position) => {
      tab.setAttribute('aria-selected', String(position === index));
      tab.tabIndex = position === index ? 0 : -1;
      show(toggles[position], position === index);
    });
    if (focus) tabs[index].focus();
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next, true);
    });
  });
  toggles.forEach((toggle) => toggle.addEventListener('click', () => show(toggle, toggle.getAttribute('aria-expanded') !== 'true')));
  // Turning a tablet can switch the layout: the tab row always has exactly one open panel.
  matchMedia('(min-width: 901px)').addEventListener('change', (event) => {
    if (event.matches) select(Math.max(0, toggles.findIndex((toggle) => toggle.getAttribute('aria-expanded') === 'true')));
  });
});

add?.addEventListener('click', () => {
  if (add.dataset.checkStock === 'true') { location.assign(add.dataset.url); return; }
  if (add.dataset.notify === 'true') { openWaitlist(); return; }
  if (!UUID.test(add.dataset.variant || '')) return;
  const quantity = Math.max(1, Math.min(20, Number(document.querySelector('[data-quantity]')?.value || 1)));
  if (giftOffer && add.dataset.handle === giftOffer.handle) setGiftState({ declined: false, auto: false });
  addCartItem({ id: add.dataset.id, handle: add.dataset.handle, title: add.dataset.title, url: add.dataset.url, image: add.dataset.image, imageAlt: add.dataset.imageAlt }, { id: add.dataset.variant, price: Number(add.dataset.price), label: add.dataset.label }, quantity);
  // Add the gift straight away, so a shopper who checks out from the toast still gets it.
  if (giftOffer) refreshUpsellStock();
});

const setCardSlide = (card, requestedIndex) => {
  const slides = [...card.querySelectorAll('[data-card-slide]')];
  if (!slides.length) return;
  const index = (requestedIndex + slides.length) % slides.length;
  card.dataset.cardIndex = String(index);
  slides.forEach((slide, slideIndex) => {
    const active = slideIndex === index;
    const image = active && slide.querySelector('template[data-card-image]');
    if (image) image.replaceWith(image.content.cloneNode(true));
    slide.classList.toggle('is-active', active);
    slide.setAttribute('aria-hidden', String(!active));
  });
};
const initializeCardCarousels = (root = document) => root.querySelectorAll('[data-card-carousel]').forEach((carousel) => {
  const card = carousel.closest('.product-card');
  const slides = card?.querySelectorAll('[data-card-slide]') || [];
  if (!card || slides.length < 2) return;
  setCardSlide(card, 0);
  card.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch' && Number(card.dataset.cardIndex || 0) === 0) setCardSlide(card, 1);
  });
  card.addEventListener('pointerleave', () => setCardSlide(card, 0));
});
initializeCardCarousels();
document.addEventListener('click', (event) => {
  const control = event.target.closest('[data-card-previous],[data-card-next]');
  if (!control) return;
  event.preventDefault();
  event.stopPropagation();
  const card = control.closest('.product-card');
  const current = Number(card?.dataset.cardIndex || 0);
  setCardSlide(card, current + (control.matches('[data-card-previous]') ? -1 : 1));
});

const quickAddDialog = document.querySelector('[data-quick-add-dialog]');
const quickAddForm = document.querySelector('[data-quick-add-form]');
const quickAddTitle = document.querySelector('[data-quick-add-title]');
const quickAddPrice = document.querySelector('[data-quick-add-price]');
const quickAddMedia = document.querySelector('[data-quick-add-media]');
const quickAddSizes = document.querySelector('[data-quick-add-sizes]');
const quickAddStatus = document.querySelector('[data-quick-add-status]');
const quickAddSubmit = document.querySelector('[data-quick-add-submit]');
let quickAddProduct = null;
let quickAddVariant = null;
let quickAddOpener = null;
const selectQuickAddVariant = (variant, button = null) => {
  quickAddVariant = variant;
  quickAddSizes?.querySelectorAll('button').forEach((item) => {
    const selected = item === button;
    item.classList.toggle('is-selected', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  if (quickAddPrice) quickAddPrice.textContent = plainMoney(variant.price);
  if (quickAddSubmit) quickAddSubmit.disabled = !variant.available || !UUID.test(variant.id || '');
  if (quickAddStatus) quickAddStatus.textContent = variant.available ? '' : `${variant.label} is unavailable.`;
};
const closeQuickAdd = () => quickAddDialog?.open && quickAddDialog.close();
const openQuickAdd = async (button) => {
  const card = button.closest('.product-card');
  const data = card?.querySelector('[data-card-product]')?.textContent;
  if (!data) return;
  try { quickAddProduct = JSON.parse(data); if (card.dataset.selectedVariant) quickAddProduct.selectedVariantId = card.dataset.selectedVariant; } catch { return; }
  const variants = (quickAddProduct.variants || []).filter((variant) => UUID.test(variant.id || ''));
  if (!variants.length) return;
  const requestedProduct = quickAddProduct;
  variants.forEach((variant) => { variant.available = false; });
  quickAddOpener = button;
  quickAddVariant = null;
  if (quickAddTitle) {
    quickAddTitle.textContent = quickAddProduct.title;
    quickAddTitle.href = localHref(quickAddProduct.url || `/products/${quickAddProduct.handle}`);
  }
  if (quickAddPrice) quickAddPrice.textContent = plainMoney(Math.min(...variants.map((variant) => Number(variant.price))));
  if (quickAddMedia) {
    quickAddMedia.replaceChildren();
    (quickAddProduct.images?.length ? quickAddProduct.images : [quickAddProduct.image]).filter(Boolean).forEach((src, index) => {
      const image = document.createElement('img');
      image.src = src;
      image.alt = quickAddProduct.imageAlts?.[index] || (index === 0 ? (quickAddProduct.imageAlt || quickAddProduct.title) : `${quickAddProduct.title} product image ${index + 1}`);
      image.decoding = 'async';
      quickAddMedia.append(image);
    });
  }
  if (quickAddSizes) {
    quickAddSizes.replaceChildren();
    variants.forEach((variant) => {
      const size = document.createElement('button');
      size.type = 'button';
      size.dataset.quickVariant = variant.id;
      size.textContent = variant.label;
      size.disabled = !variant.available;
      size.setAttribute('aria-pressed', 'false');
      if (!variant.available) size.classList.add('is-unavailable');
      size.addEventListener('click', () => selectQuickAddVariant(variant, size));
      quickAddSizes.append(size);
    });
  }
  if (quickAddStatus) quickAddStatus.textContent = t('Checking available sizes…', 'Sjekker tilgjengelige størrelser …', "Verfügbare Größen werden geprüft…", 'Vérification des pointures disponibles…');
  if (quickAddSubmit) quickAddSubmit.disabled = true;
  quickAddDialog?.showModal();
  document.body.classList.add('quick-add-open');
  try {
    const query = new URLSearchParams(variants.map((variant) => ['variantId', variant.id]));
    const response = await fetch(sitePath(`/reai/availability?${query}`), { cache: 'no-store' });
    if (!response.ok) throw new Error('Availability unavailable');
    const result = await response.json();
    if (quickAddProduct !== requestedProduct || !quickAddDialog?.open) return;
    const available = new Set((result.variants || []).filter((variant) => variant.status === 'AVAILABLE').map((variant) => variant.variantId));
    const soldOut = new Set((result.variants || []).filter((variant) => variant.status === 'OUT_OF_STOCK').map((variant) => variant.variantId));
    variants.forEach((variant) => {
      variant.available = available.has(variant.id);
      const size = quickAddSizes?.querySelector(`[data-quick-variant="${variant.id}"]`);
      if (size) { size.hidden = variant.halfSize && soldOut.has(variant.id); size.disabled = !variant.available; size.classList.toggle('is-unavailable', !variant.available); }
    });
    if (quickAddProduct.selectedVariantId) {
      const selected = variants.find((variant) => variant.id === quickAddProduct.selectedVariantId);
      if (selected && !(selected.halfSize && soldOut.has(selected.id))) selectQuickAddVariant(selected, quickAddSizes?.querySelector(`[data-quick-variant="${selected.id}"]`));
    }
    if (quickAddStatus && !quickAddVariant) quickAddStatus.textContent = available.size ? '' : t('These sizes are currently sold out.', 'Disse størrelsene er utsolgt nå.', "Diese Größen sind derzeit ausverkauft.", 'Ces pointures sont actuellement épuisées.');
  } catch {
    if (quickAddProduct === requestedProduct && quickAddStatus) quickAddStatus.textContent = t('We could not check stock. Open the product page to try again.', 'Vi klarte ikke å sjekke lagerstatus. Åpne produktsiden for å prøve på nytt.', "Wir konnten den Bestand nicht prüfen. Öffne die Produktseite, um es erneut zu versuchen.", 'Nous n’avons pas pu vérifier le stock. Ouvrez la page produit pour réessayer.');
  }

  quickAddSizes?.querySelector('button:not(:disabled)')?.focus();
};
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-card-quick-add]');
  if (button) openQuickAdd(button);
});
document.querySelector('[data-quick-add-close]')?.addEventListener('click', closeQuickAdd);
quickAddDialog?.addEventListener('click', (event) => { if (event.target === quickAddDialog) closeQuickAdd(); });
quickAddDialog?.addEventListener('close', () => {
  document.body.classList.remove('quick-add-open');
  quickAddOpener?.focus();
  quickAddOpener = null;
  quickAddProduct = null;
  quickAddVariant = null;
});
quickAddForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!quickAddProduct || !quickAddVariant) return;
  if (addCartItem(quickAddProduct, quickAddVariant)) closeQuickAdd();
});

const galleryWide = matchMedia('(min-width: 901px)');
const selectImage = (button) => {
  const current = document.querySelector('[data-gallery-main] img');
  if (!button || !current) return;
  const source = current.closest('picture')?.querySelector('source');
  const srcset = button.dataset.gallerySrcset || '';
  if (source) source.srcset = srcset;
  current.srcset = srcset;
  current.src = button.dataset.galleryUrl;
  current.alt = button.dataset.galleryAlt || add?.dataset.title || '';
  document.querySelectorAll('[data-gallery-url]').forEach((item) => item.setAttribute('aria-current', String(item === button)));
};
// Two by two on wide screens, where an image opens enlarged; on phones a thumbnail fills the main image.
document.querySelector('.product-thumbs')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-gallery-url]');
  if (!button) return;
  if (galleryWide.matches) openZoom([...document.querySelectorAll('[data-gallery-url]')].indexOf(button));
  else selectImage(button);
});
galleryWide.addEventListener('change', () => { if (galleryWide.matches) selectImage(document.querySelector('[data-gallery-url]')); });

// Swipe between product images on touch screens (Martin, 2026-12-09): a horizontal swipe on the
// main image selects the next or previous thumbnail; a tap still opens the zoom.
const galleryMain = document.querySelector('[data-gallery-main]');
const galleryThumbs = [...document.querySelectorAll('[data-gallery-url]')];
if (galleryMain && galleryThumbs.length > 1) {
  let swipeStart = null;
  let swiped = false;
  const showImage = (step) => {
    const current = galleryThumbs.findIndex((item) => item.getAttribute('aria-current') === 'true');
    const next = galleryThumbs[(Math.max(current, 0) + step + galleryThumbs.length) % galleryThumbs.length];
    next.click();
    next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  };
  galleryMain.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    swipeStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  galleryMain.addEventListener('touchend', (event) => {
    if (!swipeStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipeStart.x;
    const dy = touch.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    swiped = true;
    showImage(dx < 0 ? 1 : -1);
  }, { passive: true });
  // A swipe must not also open the zoom dialog.
  galleryMain.addEventListener('click', (event) => {
    if (!swiped) return;
    swiped = false;
    event.stopImmediatePropagation();
    event.preventDefault();
  }, true);
  galleryMain.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); showImage(event.key === 'ArrowRight' ? 1 : -1); }
  });
}

const cartRoot = document.querySelector('[data-cart-root]');
const checkoutButtons = [...document.querySelectorAll('[data-checkout-start]')];
let checkoutPending = false;
const renderCart = () => {
  if (!cartRoot) return;
  const items = readCart();
  const list = cartRoot.querySelector('[data-cart-items]');
  const subtotal = cartRoot.querySelector('[data-cart-subtotal]');
  if (!items.length) {
    list.replaceChildren(
      h('div', { class: 'message-page' },
        h('h2', null, t('Your bag is empty', 'Handlekurven er tom', "Dein Warenkorb ist leer", 'Votre panier est vide')),
        h('p', null, t('Free returns within 30 days. Taxes and duties included.', 'Gratis retur innen 30 dager. Avgifter og toll er inkludert.', 'Kostenlose Rücksendung innerhalb von 30 Tagen. Steuern und Zölle inklusive.', 'Retours gratuits sous 30 jours. Taxes et droits inclus.')),
        h('p', { class: 'empty-cart-actions' },
          h('a', { class: 'outline-button', href: sitePath('/collections/women') }, t("Explore women's", 'Utforsk dame', 'Damen entdecken', 'Collection femme')),
          h('a', { class: 'outline-button', href: sitePath('/collections/men') }, t("Explore men's", 'Utforsk herre', 'Herren entdecken', 'Collection homme')),
        ),
      ),
    );
  } else {
    list.replaceChildren(...items.map((item, index) => h('article', {
      class: `cart-line${checkoutStockIssues.has(item.variant) ? ' has-stock-issue' : ''}`,
      'data-cart-index': index,
    },
      item.image ? h('img', { src: item.image, alt: item.imageAlt || `${item.title} product image` }) : h('div'),
      h('div', null,
        h('h2', null, h('a', { href: localHref(item.url || `/products/${item.handle}`) }, item.title)),
        cartOptions(item) ? h('p', null, cartOptions(item)) : null,
        h('p', null, money(item.price, item.currency || 'NOK'), ...giftBadgeNodes(item, items)),
        h('label', null, `${t('Qty', 'Antall', "Menge", 'Qté')} `, h('input', { type: 'number', min: 1, max: 20, value: item.quantity, 'data-cart-quantity': '' })),
        ...cartStockNoticeNodes(item),
        h('button', { type: 'button', 'data-cart-remove': '' }, t('Remove', 'Fjern', "Entfernen", 'Supprimer')),
      ),
      h('strong', null, money(item.price * item.quantity - (giftItem(items)?.variant === item.variant ? giftValue(items) : 0), item.currency || 'NOK')),
    )));
  }
  const total = cartTotal(items);
  if (subtotal) subtotal.textContent = cartRepricing ? t('Updating prices…', 'Oppdaterer priser …', "Preise werden aktualisiert…", 'Mise à jour des prix…') : cartPriceFailed || hasUnavailableCartItems(items) ? t('Price unavailable', 'Pris utilgjengelig', "Preis nicht verfügbar", 'Prix indisponible') : money(total);
  checkoutButtons.forEach((button) => { button.disabled = !items.length || checkoutPending || cartRepricing || cartPriceFailed || hasUnavailableCartItems(items); });
};
cartRoot?.addEventListener('change', (event) => {
  const input = event.target.closest('[data-cart-quantity]');
  if (!input) return;
  const index = Number(input.closest('[data-cart-index]')?.dataset.cartIndex);
  const items = readCart();
  if (items[index]) items[index].quantity = Math.max(1, Math.min(20, Number(input.value || 1)));
  writeCart(items); renderCart();
});
cartRoot?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-cart-remove]');
  if (!button) return;
  const index = Number(button.closest('[data-cart-index]')?.dataset.cartIndex);
  const items = readCart();
  if (giftOffer && items[index]?.handle === giftOffer.handle) setGiftState({ declined: true, auto: false });
  items.splice(index, 1); writeCart(items); renderCart();
});

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-cart-stock-adjust]');
  if (!button || checkoutPending) return;
  const id = button.dataset.cartStockAdjust;
  const maximum = checkoutStockIssues.get(id)?.maximumQuantity;
  if (!Number.isInteger(maximum) || maximum < 1) return;
  writeCart(readCart().map((item) => item.variant === id ? { ...item, quantity: maximum } : item));
  renderCart();
});

checkoutButtons.forEach((checkout) => checkout.addEventListener('click', async () => {
  if (checkoutPending || cartRepricing || cartPriceFailed || hasUnavailableCartItems(readCart())) return;
  const checkoutError = checkout.parentElement.querySelector('[data-checkout-error]');
  const items = readCart().filter((item) => UUID.test(item.variant) && item.quantity > 0);
  const lines = items.map((item) => ({ variantId: item.variant, quantity: item.quantity }));
  const personalCode = giftItem(items) ? undefined : savedCode();
  const initialDiscountCode = giftItem(items) ? giftOffer.code : personalCode;
  if (!lines.length) return;
  const submittedRevision = cartRevision;
  checkoutPending = true;
  const label = checkout.textContent;
  checkoutButtons.forEach((button) => { button.disabled = true; });
  checkout.textContent = t('Opening secure checkout…', 'Åpner sikker betaling …', "Sicherer Checkout wird geöffnet…", 'Ouverture du paiement sécurisé…');
  if (checkoutError) checkoutError.hidden = true;
  try {
    const startCheckout = async (code) => fetch(sitePath('/reai/checkout/start'), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ lines, initialDiscountCode: code, ...await checkoutAnalytics() }) });
    let response = await startCheckout(initialDiscountCode);
    let payload = await response.json().catch(() => ({}));
    // A saved personal code that is used up or expired must never block checkout: drop it and start without.
    if (personalCode && !response.ok && response.status !== 409) {
      forgetSavedCode();
      response = await startCheckout(undefined);
      payload = await response.json().catch(() => ({}));
    }
    if (submittedRevision !== cartRevision) throw new Error(t('Your bag changed. Please check out again.', 'Handlekurven ble endret. Gå til kassen på nytt.', "Dein Warenkorb wurde geändert. Bitte gehe erneut zur Kasse.", 'Votre panier a changé. Veuillez relancer la commande.'));
    if (response.status === 409 && payload.code === 'INSUFFICIENT_STOCK' && Array.isArray(payload.stockIssues)) {
      checkoutStockIssues = new Map(payload.stockIssues.filter((issue) => lines.some((line) => line.variantId === issue.variantId && line.quantity === issue.requestedQuantity) && Number.isInteger(issue.maximumQuantity) && issue.maximumQuantity >= 0 && issue.maximumQuantity < issue.requestedQuantity).map((issue) => [issue.variantId, issue]));
      const items = storedCart().map((item) => {
        const issue = checkoutStockIssues.get(item.variant);
        return issue ? { ...item, title: issue.title || item.title, ...(Array.isArray(issue.options) ? { options: issue.options } : {}) } : item;
      });
      const serialized = JSON.stringify(items);
      if (localStorage.getItem(CART_KEY) !== serialized) localStorage.setItem(CART_KEY, serialized);
      renderDrawerCart(); renderCart();
      const affected = items.filter((item) => checkoutStockIssues.has(item.variant));
      if (affected.length) {
        const names = affected.map((item) => `${item.title}${cartOptions(item) ? ` (${cartOptions(item)})` : ''}`).join('; ');
        throw new Error(t(`Please update your bag: ${names}. See the highlighted items above.`, `Oppdater handlekurven: ${names}. Se de markerte varene over.`, "Bitte aktualisiere deinen Warenkorb: " + (names) + ". Sieh dir die hervorgehobenen Artikel oben an.", `Veuillez mettre à jour votre panier : ${names}. Voir les articles signalés ci-dessus.`));
      }
    }
    if (!response.ok || !payload.checkoutUrl) throw new Error(payload.detail || payload.error || t('Checkout could not be started.', 'Vi klarte ikke å starte betalingen.', "Der Checkout konnte nicht gestartet werden.", 'Le paiement n’a pas pu être lancé.'));
    location.assign(payload.checkoutUrl);
  } catch (error) {
    if (checkoutError) { checkoutError.textContent = error.message; checkoutError.hidden = false; }
    checkoutPending = false;
    checkoutButtons.forEach((button) => { button.disabled = !readCart().length || cartRepricing || cartPriceFailed || hasUnavailableCartItems(readCart()); });
    checkout.textContent = label;
    const container = checkout.closest('[data-cart-drawer], [data-cart-root]');
    container?.querySelector('.has-stock-issue')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
}));

const activeView = document.body.dataset.view || '';
const searchUrl = (query) => sitePath(`/search?${new URLSearchParams({ q: query, ...(activeView ? { view: activeView } : {}) })}`);

const predictiveForm = document.querySelector('[data-predictive-search]');
const predictiveInput = predictiveForm?.querySelector('input[name="q"]');
const predictiveResults = document.querySelector('[data-predictive-results]');
const predictiveStatus = document.querySelector('[data-predictive-status]');
let predictiveSequence = 0;
let predictiveTimer;
let predictiveRequest;
const renderPredictiveSearch = async () => {
  const sequence = ++predictiveSequence;
  predictiveRequest?.abort();
  const controller = new AbortController();
  predictiveRequest = controller;
  const query = predictiveInput?.value.trim() || '';
  if (!query) {
    if (predictiveStatus) predictiveStatus.textContent = t('Start typing to search the live catalog.', 'Skriv for å søke i den oppdaterte katalogen.', "Beginne zu tippen, um den Live-Katalog zu durchsuchen.", 'Commencez à taper pour rechercher dans le catalogue en direct.');
    if (predictiveResults) predictiveResults.replaceChildren();
    return;
  }
  if (predictiveStatus) predictiveStatus.textContent = t('Searching…', 'Søker …', "Suche läuft…", 'Recherche…');
  try {
    // In the Women or Men view the matches for that view come first, with that view's photos and
    // sizes; models offered only to the other view follow, so a search by name always finds the
    // model (Martin, 2026-12-19: High Space Boot is listed for women only, but search finds it).
    const lookup = (view) => fetch(sitePath(`/reai/search?${new URLSearchParams({ q: query, ...(view ? { view } : {}) })}`), { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('Search unavailable'); return response.json(); });
    const [store, everything] = await Promise.all([lookup(activeView), activeView ? lookup('') : null]);
    if (sequence !== predictiveSequence) return;
    const path = (item) => String(item.url || `/products/${item.handle}`).split('?')[0];
    const shown = new Set(store.products.map(path));
    const products = [...store.products, ...(everything?.products || []).filter((item) => !shown.has(path(item)))];
    if (predictiveStatus) predictiveStatus.textContent = products.length
      ? t(`${products.length} suggested product${products.length === 1 ? '' : 's'}`, `${products.length} ${products.length === 1 ? 'foreslått produkt' : 'foreslåtte produkter'}`, "" + products.length + " Produktvorschläge", `${products.length} produit${products.length === 1 ? '' : 's'} suggéré${products.length === 1 ? '' : 's'}`)
      : t(`No results for “${query}”`, `Ingen treff for «${query}»`, "Keine Ergebnisse für „" + (query) + "“", `Aucun résultat pour « ${query} »`);
    if (predictiveResults) {
      predictiveResults.replaceChildren(...products.map((item) => h('a', {
        class: 'predictive-item',
        href: localHref(item.url || `/products/${item.handle}`),
      },
        item.image ? h('img', { src: item.image, alt: item.imageAlt || `${item.title} product image`, width: 80, height: 100 }) : h('span'),
        h('b', null, item.title),
        h('small', null, money(item.price, store.currency || 'NOK')),
      )));
    }
  } catch {
    if (sequence !== predictiveSequence || controller.signal.aborted) return;
    if (predictiveStatus) predictiveStatus.textContent = t('The live catalog is temporarily unavailable.', 'Katalogen er midlertidig utilgjengelig.', "Der Live-Katalog ist vorübergehend nicht verfügbar.", 'Le catalogue en direct est temporairement indisponible.');
  }
};
predictiveInput?.addEventListener('input', () => {
  ++predictiveSequence; predictiveRequest?.abort(); clearTimeout(predictiveTimer);
  predictiveTimer = setTimeout(renderPredictiveSearch, 180);
});
predictiveForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = predictiveInput?.value.trim() || '';
  if (query) location.assign(searchUrl(query));
});

document.querySelector('[data-order-complete]') && localStorage.removeItem(CART_KEY);
let sortMenu = document.querySelector('[data-sort-menu]');
let filters = document.querySelector('[data-filters]');
let facetDetails = [];
document.addEventListener('pointerdown', (event) => {
  if (filters && !event.target.closest('[data-filters]')) facetDetails.forEach((detail) => { detail.open = false; });
  if (sortMenu && !event.target.closest('[data-sort-menu]')) sortMenu.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  facetDetails.forEach((detail) => { detail.open = false; });
  if (sortMenu?.open) {
    sortMenu.open = false;
    sortMenu.querySelector('summary')?.focus();
  }
});
let mobileFilterButton = document.querySelector('[data-mobile-filter]');
const mobileFilterViewport = matchMedia('(max-width: 900px)');
const setFilters = (open) => {
  if (!filters) return;
  filters.classList.toggle('is-open', open);
  filters.inert = mobileFilterViewport.matches && !open;
  filters.setAttribute('aria-hidden', String(filters.inert));
  mobileFilterButton?.setAttribute('aria-expanded', String(open));
};
const bindCollectionControls = () => {
  filters = document.querySelector('[data-filters]');
  sortMenu = document.querySelector('[data-sort-menu]');
  mobileFilterButton = document.querySelector('[data-mobile-filter]');
  facetDetails = filters ? [...filters.querySelectorAll('details')] : [];
  facetDetails.forEach((detail) => detail.addEventListener('toggle', () => {
    if (detail.open) facetDetails.forEach((other) => { if (other !== detail) other.open = false; });
  }));
  mobileFilterButton?.addEventListener('click', () => setFilters(!filters?.classList.contains('is-open')));
  filters?.querySelector('[data-close-filters]')?.addEventListener('click', () => { setFilters(false); mobileFilterButton?.focus(); });
  setFilters(false);
};
bindCollectionControls();
let collectionRequest;
let priceFilterTimer;
const updateCollection = async (url, pushHistory = true) => {
  clearTimeout(priceFilterTimer);
  collectionRequest?.abort();
  const controller = new AbortController();
  collectionRequest = controller;
  const section = document.querySelector('.collection-layout');
  if (!section) { location.assign(url); return; }
  section.setAttribute('aria-busy', 'true');
  const status = document.querySelector('[data-filter-status]');
  if (status) status.textContent = t('Updating products…', 'Oppdaterer produkter …', "Produkte werden aktualisiert…", 'Mise à jour des produits…');
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'text/html' } });
    if (!response.ok) throw new Error('Collection unavailable');
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const next = page.querySelector('.collection-layout');
    if (!next) throw new Error('Collection unavailable');
    if (controller.signal.aborted) return;
    const drawerOpen = filters?.classList.contains('is-open');
    const drawerScroll = filters?.scrollTop || 0;
    const openFacet = facetDetails.find((detail) => detail.open)?.querySelector('summary')?.textContent;
    const focused = document.activeElement;
    const focusName = focused?.getAttribute('name');
    const focusValue = focused?.getAttribute('value');
    section.replaceWith(next);
    bindCollectionControls();
    facetDetails.forEach((detail) => { detail.open = detail.querySelector('summary')?.textContent === openFacet; });
    setFilters(Boolean(drawerOpen));
    if (filters) filters.scrollTop = drawerScroll;
    if (focusName) {
      const match = [...next.querySelectorAll('[name]')].find((node) => node.getAttribute('name') === focusName && (!focusValue || node.getAttribute('value') === focusValue));
      match?.focus({ preventScroll: true });
    }
    initializeCardCarousels(next);
    if (pushHistory) history.pushState(null, '', url);
    if (status) status.textContent = `${next.querySelector('[data-filter-count]')?.textContent || 0} matching products.`;
  } catch (error) {
    if (error.name !== 'AbortError') location.assign(url);
  } finally {
    if (collectionRequest === controller) {
      section.removeAttribute('aria-busy');
      if (controller.signal.aborted && status) status.textContent = '';
    }
  }
};
const submitCollectionFilters = (form, submitter) => {
  if (!form.reportValidity()) return;
  const url = new URL(form.action);
  const parameters = new URLSearchParams(new FormData(form));
  if (submitter?.name) parameters.set(submitter.name, submitter.value);
  [...parameters.keys()].forEach((key) => { if (!parameters.get(key)?.trim()) parameters.delete(key); });
  url.search = parameters.toString();
  updateCollection(url);
};
document.addEventListener('change', (event) => {
  const form = event.target.closest('[data-collection-filter-form]');
  if (form && event.target.matches('input')) { clearTimeout(priceFilterTimer); submitCollectionFilters(form); }
});
document.addEventListener('input', (event) => {
  const form = event.target.closest('[data-collection-filter-form]');
  if (form && event.target.matches('input[type="number"]')) {
    clearTimeout(priceFilterTimer);
    collectionRequest?.abort();
    priceFilterTimer = setTimeout(() => submitCollectionFilters(form), 600);
  }
});
document.addEventListener('submit', (event) => {
  if (!event.target.matches('[data-collection-filter-form]')) return;
  event.preventDefault(); clearTimeout(priceFilterTimer);
  submitCollectionFilters(event.target, event.submitter);
});
document.addEventListener('click', (event) => {
  const link = event.target.closest('[data-clear-filters],[data-remove-filter]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); clearTimeout(priceFilterTimer); updateCollection(link.href);
});
window.addEventListener('popstate', () => { if (document.querySelector('.collection-layout')) updateCollection(location.href, false); });
mobileFilterViewport.addEventListener('change', () => setFilters(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && mobileFilterViewport.matches && filters?.classList.contains('is-open')) {
    setFilters(false);
    mobileFilterButton?.focus();
  }
});
setFilters(false);
async function refreshCartPrices() {
  const requestId = ++cartPriceRequest;
  const items = storedCart();
  if (!items.length) { cartRepricing = false; cartPriceFailed = false; unavailableMarketVariants.clear(); cartPrices.clear(); return; }
  cartRepricing = true;
  renderCart(); renderDrawerCart();
  try {
    const query = new URLSearchParams();
    for (const id of new Set(items.map((item) => item.variant))) query.append('variantId', id);
    const response = await fetch(sitePath(`/reai/cart?${query}`));
    if (!response.ok) throw new Error('Catalog unavailable');
    const store = await response.json();
    if (requestId !== cartPriceRequest) return;
    if (store.currency !== activeCurrency || store.marketHandle !== activeMarket) throw new Error('market-changed');
    const variants = new Map((store.products || []).flatMap((product) => (product.variants || []).map((variant) => [variant.id, { product, variant }])));
    unavailableMarketVariants = new Set();
    cartPrices = new Map();
    for (const item of items) {
      const current = variants.get(item.variant);
      if (!current) { unavailableMarketVariants.add(item.variant); continue; }
      cartPrices.set(item.variant, { title: current.product.title, imageAlt: current.product.imageAlt || item.imageAlt || current.product.title, price: Number(current.variant.price), options: current.variant.options, currency: activeCurrency, market: activeMarket });
    }
    cartPriceFailed = false;
  } catch {
    if (requestId !== cartPriceRequest) return;
    cartPriceFailed = true;
    document.querySelectorAll('[data-checkout-error]').forEach((node) => { node.hidden = false; node.textContent = t('We could not update prices for your delivery country. Refresh the page to try again.', 'Vi klarte ikke å oppdatere prisene for leveringslandet ditt. Last siden på nytt for å prøve igjen.', "Wir konnten die Preise für dein Lieferland nicht aktualisieren. Aktualisiere die Seite, um es erneut zu versuchen.", 'Nous n’avons pas pu mettre à jour les prix pour votre pays de livraison. Actualisez la page pour réessayer.'); });
  } finally { if (requestId === cartPriceRequest) { cartRepricing = false; renderCart(); renderDrawerCart(); } }
}
const updateCountryReturn = (form) => {
  const returnTo = form.querySelector('[name="returnTo"]');
  if (returnTo) returnTo.value = location.pathname + location.search;
};
document.querySelectorAll('[data-market-form]').forEach((form) => {
  form.addEventListener('submit', () => updateCountryReturn(form));
  form.querySelector('[data-market-select]')?.addEventListener('change', () => {
    updateCountryReturn(form);
    form.requestSubmit();
  });
});
const countryDialog = document.querySelector('#country-dialog');
const countryOpen = document.querySelector('[data-country-open]');
const countrySearch = document.querySelector('[data-country-search]');
if (countryDialog && countryOpen && countrySearch) {
  const filterCountries = () => {
    const query = countrySearch.value.trim().toLowerCase();
    let matches = 0;
    countryDialog.querySelectorAll('[data-country-option]').forEach((option) => {
      option.hidden = !option.dataset.search.includes(query);
      if (!option.hidden) matches++;
    });
    countryDialog.querySelector('[data-country-empty]').hidden = matches > 0;
  };
  countryOpen.hidden = false;
  countryOpen.addEventListener('click', () => {
    countrySearch.value = '';
    filterCountries();
    countryDialog.showModal();
    countrySearch.focus();
  });
  countryDialog.querySelector('[data-country-close]')?.addEventListener('click', () => countryDialog.close());
  countryDialog.addEventListener('close', () => countryOpen.focus());
  countryDialog.addEventListener('click', (event) => { if (event.target === countryDialog) countryDialog.close(); });
  countrySearch.addEventListener('input', filterCountries);
  countrySearch.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter') {
      const first = countryDialog.querySelector('[data-country-option]:not([hidden])');
      if (first) { event.preventDefault(); event.key === 'Enter' ? first.click() : first.focus(); }
    }
  });
}

window.addEventListener('storage', (event) => {
  if (event.key !== CART_KEY) return;
  cartRevision += 1;
  checkoutStockIssues.clear();
  updateCount();
  if (cartVariantKey(cartItems(event.oldValue)) !== cartVariantKey(cartItems(event.newValue))) refreshCartPrices();
  renderCart();
  renderDrawerCart();
});
updateCount();
refreshCartPrices();
renderCart();
renderDrawerCart();

document.querySelectorAll('[data-turnstile]').forEach((form) => form.addEventListener('focusin', () => humanCheck(form), { once: true }));

document.querySelectorAll('[data-newsletter-form]').forEach((newsletterForm) => newsletterForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!newsletterForm.reportValidity()) return;
  const button = newsletterForm.querySelector('button');
  const status = newsletterForm.querySelector('[data-newsletter-status]');
  if (button.disabled) return;
  const data = new FormData(newsletterForm);
  const name = String(data.get('name') || '').trim();
  const welcomeDiscount = data.get('welcomeDiscount') === 'true';
  const listValue = String(data.get('lists') || '').trim();
  const listUpdate = listValue === 'men'
    ? { lists: ['men'], removeLists: ['women'] }
    : listValue === 'women'
      ? { lists: ['women'], removeLists: ['men'] }
      : listValue === 'men,women'
        ? { lists: ['men', 'women'] }
        : {};
  button.disabled = true;
  button.textContent = t('Signing up…', 'Melder deg på …', "Anmeldung läuft…", 'Inscription…');
  status.hidden = true;
  try {
    const turnstileToken = await humanToken(newsletterForm);
    const response = await fetch(sitePath('/reai/newsletter/subscribe'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(data.get('email') || '').trim(), ...(name ? { name } : {}), consent: true, ...(welcomeDiscount ? { welcomeDiscount: true } : {}), ...listUpdate, ...(turnstileToken ? { turnstileToken } : {}) }),
    });
    spendHumanToken(newsletterForm);
    if (!response.ok) throw new Error('Signup unavailable');
    status.textContent = welcomeDiscount
      ? t("You're on the list. Check your email for your 5% welcome discount. If you've already requested it, you can use the code in your earlier email.", 'Du er påmeldt. Sjekk e-posten din for velkomstrabatten på 5 %. Har du bedt om den før, kan du bruke koden fra den forrige e-posten.', 'Du bist dabei. In deinem Postfach wartet dein Willkommensrabatt von 5 %. Hast du ihn schon einmal angefordert, kannst du den Code aus der früheren E-Mail verwenden.', "Votre inscription est confirmée. Consultez vos e-mails pour recevoir votre réduction de bienvenue de 5 %. Si vous l'avez déjà demandée, vous pouvez utiliser le code reçu dans votre précédent e-mail.")
      : t("You're on the list. Thanks for joining the New Movements community.", 'Du er påmeldt. Takk for at du ble med i New Movements-fellesskapet.', 'Du bist dabei. Danke, dass du Teil der New Movements Community bist.', "Votre inscription est confirmée. Merci d'avoir rejoint la communauté New Movements.");
    newsletterForm.reset();
    newsletterForm.dispatchEvent(new CustomEvent('nm:newsletter-subscribed', { bubbles: true }));
  } catch {
    status.textContent = t('We could not save your signup. Please try again in a moment.', 'Vi klarte ikke å lagre påmeldingen. Prøv igjen om litt.', "Wir konnten deine Anmeldung nicht speichern. Bitte versuche es gleich noch einmal.", 'Nous n’avons pas pu enregistrer votre inscription. Veuillez réessayer dans un instant.');
  } finally {
    status.hidden = false;
    button.disabled = false;
    button.textContent = button.dataset.label || t('Sign up', 'Meld deg på', "Anmelden", 'S’inscrire');
  }
}));

// Welcome-offer pop-up: waits for the cookie choice so the two cards never compete, then
// appears after 12 seconds or half a page of scrolling. Closing it keeps it away for 30 days;
// signing up anywhere keeps it away for good. ?popup shows it at once for review.
const newsletterPopup = document.querySelector('[data-newsletter-popup]');
if (newsletterPopup) {
  const POPUP_KEY = 'nm-newsletter-popup';
  const remember = (state) => { try { localStorage.setItem(POPUP_KEY, JSON.stringify({ state, at: Date.now() })); } catch { /* Storage is optional. */ } };
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(POPUP_KEY) || 'null'); } catch { /* Storage is optional. */ }
  const quiet = saved && (saved.state === 'subscribed' || Date.now() - saved.at < 30 * 24 * 60 * 60 * 1000);
  const forced = new URLSearchParams(location.search).has('popup');
  let armed = false;
  let shown = false;
  let timer;
  const escape = (event) => { if (event.key === 'Escape' && !newsletterPopup.hidden) close(); };
  const onScroll = () => { if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight * 0.5) show(); };
  function show() {
    if (shown) return;
    const banner = document.querySelector('[data-cookie-banner]');
    if (!forced && banner && !banner.hidden) return;
    shown = true;
    clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
    newsletterPopup.hidden = false;
    requestAnimationFrame(() => newsletterPopup.classList.add('is-open'));
    document.addEventListener('keydown', escape);
  }
  function close() {
    newsletterPopup.classList.remove('is-open');
    newsletterPopup.hidden = true;
    document.removeEventListener('keydown', escape);
    remember('dismissed');
  }
  // On a phone the pop-up would cover the size picker, so product pages skip it there.
  const mobileProductPage = document.querySelector('.product-layout') && window.matchMedia('(max-width: 700px)').matches;
  const arm = () => {
    if (armed || (mobileProductPage && !forced)) return;
    armed = true;
    timer = setTimeout(show, 12000);
    window.addEventListener('scroll', onScroll, { passive: true });
  };
  newsletterPopup.querySelector('[data-popup-close]').addEventListener('click', close);
  document.addEventListener('nm:newsletter-subscribed', (event) => {
    remember('subscribed');
    if (newsletterPopup.contains(event.target)) setTimeout(() => { newsletterPopup.classList.remove('is-open'); newsletterPopup.hidden = true; }, 6000);
    else { clearTimeout(timer); shown = true; }
  });
  if (forced) setTimeout(show, 400);
  else if (!quiet) {
    if (consent()) arm();
    else onConsent(arm);
  }
}

// Christmas offer card: the same corner and rules as the newsletter card, but it comes 9 seconds
// after the page opens (Martin, 2026-12-18), or right after the cookie choice if that takes longer.
// Closing it or following a link keeps it away. ?popup shows it at once for review.
const offerPopup = document.querySelector('[data-offer-popup]');
if (offerPopup) {
  const OFFER_KEY = 'nm-christmas-offer-popup';
  let seen = false;
  try { seen = localStorage.getItem(OFFER_KEY) === 'closed'; } catch { /* Storage is optional. */ }
  const remember = () => { try { localStorage.setItem(OFFER_KEY, 'closed'); } catch { /* Storage is optional. */ } };
  const forced = new URLSearchParams(location.search).has('popup');
  let shown = false;
  let timer;
  const escape = (event) => { if (event.key === 'Escape' && !offerPopup.hidden) close(); };
  function show() {
    if (shown) return;
    const banner = document.querySelector('[data-cookie-banner]');
    if (!forced && banner && !banner.hidden) return;
    shown = true;
    clearTimeout(timer);
    offerPopup.hidden = false;
    requestAnimationFrame(() => offerPopup.classList.add('is-open'));
    document.addEventListener('keydown', escape);
  }
  function close() {
    offerPopup.classList.remove('is-open');
    offerPopup.hidden = true;
    document.removeEventListener('keydown', escape);
    remember();
  }
  // On a phone the card would cover the size picker, so product pages skip it there.
  const mobileProductPage = document.querySelector('.product-layout') && window.matchMedia('(max-width: 700px)').matches;
  const arm = () => {
    if (mobileProductPage) return;
    timer = setTimeout(show, Math.max(0, 9000 - performance.now()));
  };
  offerPopup.querySelector('[data-popup-close]').addEventListener('click', close);
  offerPopup.querySelectorAll('a').forEach((link) => link.addEventListener('click', remember));
  if (forced) setTimeout(show, 400);
  else if (!seen) {
    if (consent()) arm();
    else onConsent(arm);
  }
}

// Stock requests have their own explicit, item-scoped consent.
document.querySelectorAll('[data-stock-form]').forEach((form) => form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('[data-stock-status]');
  const data = new FormData(form);
  button.disabled = true;
  status.textContent = t('Saving your request…', 'Lagrer forespørselen …', "Deine Anfrage wird gespeichert…", 'Enregistrement de votre demande…');
  try {
    const turnstileToken = await humanToken(form);
    const response = await fetch(sitePath('/reai/stock/subscribe'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ variantId: data.get('variantId'), email: data.get('email'), consent: data.get('consent') === 'true', ...(turnstileToken ? { turnstileToken } : {}) }) });
    spendHumanToken(form);
    if (!response.ok) throw new Error(response.status === 429
      ? t('Please wait a minute before trying again.', 'Vent et minutt før du prøver igjen.', "Bitte warte eine Minute, bevor du es erneut versuchst.", 'Veuillez patienter une minute avant de réessayer.')
      : t('We could not save your request. Refresh the page and try again.', 'Vi klarte ikke å lagre forespørselen. Last siden på nytt og prøv igjen.', "Wir konnten deine Anfrage nicht speichern. Aktualisiere die Seite und versuche es erneut.", 'Nous n’avons pas pu enregistrer votre demande. Actualisez la page et réessayez.'));
    status.textContent = t('You’re on the list. We’ll email you once when this size is available.', 'Du står på listen. Vi sender deg én e-post når størrelsen er tilgjengelig.', "Du stehst auf der Liste. Wir senden dir einmalig eine E-Mail, sobald diese Größe verfügbar ist.", 'C’est noté. Nous vous enverrons un seul e-mail dès que cette pointure sera disponible.');
    form.elements.email.value = '';
    form.elements.consent.checked = false;
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
}));

const viewed=document.querySelector('[data-add-to-cart][data-id]');
if(viewed) track('product_view',{productId:viewed.dataset.id});

// The guide is ordinary server-rendered content. Product pages progressively
// enhance its link into a native modal; it still works without JavaScript.
const sizeGuideDialog = document.querySelector('[data-size-guide-dialog]');
if (sizeGuideDialog && typeof sizeGuideDialog.showModal === 'function') {
  const body = sizeGuideDialog.querySelector('[data-size-guide-body]');
  const close = sizeGuideDialog.querySelector('[data-size-guide-close]');
  let controller;
  let trigger;
  let generation = 0;
  const load = async (href, focusLabel = '') => {
    const current = ++generation;
    controller?.abort();
    controller = new AbortController();
    const active = controller;
    const timeout = setTimeout(() => active.abort(), 8000);
    body.setAttribute('aria-busy', 'true');
    if (!body.querySelector('[data-size-guide-content]')) {
      body.replaceChildren(h('p', { class: 'sg-loading', role: 'status' }, t('Opening your size guide…', 'Åpner størrelsesguiden …', "Dein Größenratgeber wird geöffnet…", 'Ouverture du guide des tailles…')));
    }
    try {
      const response = await fetch(href, { signal: active.signal });
      if (!response.ok) throw new Error('Size guide unavailable');
      const content = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('[data-size-guide-content]');
      if (!content) throw new Error('Size guide unavailable');
      if (current !== generation || !sizeGuideDialog.open) return;
      body.replaceChildren(content);
      body.scrollTop = 0;
      if (focusLabel) [...body.querySelectorAll('nav a')].find(link => link.textContent.trim() === focusLabel)?.focus({ preventScroll: true });
    } catch {
      if (current === generation && sizeGuideDialog.open) window.location.assign(href);
    } finally {
      clearTimeout(timeout);
      if (current === generation) body.removeAttribute('aria-busy');
    }
  };
  // The size guide links in the header and under Fit open the same chart in place, with the chosen size.
  const productLink = document.querySelector('[data-size-guide-open]');
  if (productLink) document.querySelectorAll('[data-size-guide-header], [data-size-guide-open], [data-size-guide-fit]').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    trigger = link;
    sizeGuideDialog.showModal();
    document.body.classList.add('size-guide-open');
    close.focus();
    load(productLink.href);
  }));
  body.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || !link.closest('.sg-styles, .sg-audiences, .sg-units') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    load(link.href, link.textContent.trim());
  });
  close.addEventListener('click', () => sizeGuideDialog.close());
  sizeGuideDialog.addEventListener('click', event => {
    const box = sizeGuideDialog.getBoundingClientRect();
    if (event.target === sizeGuideDialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) sizeGuideDialog.close();
  });
  sizeGuideDialog.addEventListener('close', () => {
    generation++;
    controller?.abort();
    document.body.classList.remove('size-guide-open');
    body.removeAttribute('aria-busy');
    trigger?.focus({ preventScroll: true });
  });
}

const mobilePurchase = document.querySelector('[data-mobile-purchase]');
const purchaseRow = document.querySelector('.purchase-row');
if (mobilePurchase && purchaseRow && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => { mobilePurchase.hidden = entry.isIntersecting; }).observe(purchaseRow);
}
document.querySelector('[data-mobile-purchase-action]')?.addEventListener('click', () => {
  if (variant?.value) add?.click();
  else { document.querySelector('.product-size-picker')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); document.querySelector('[data-variant-choice]')?.focus({ preventScroll: true }); }
});
const zoom = document.querySelector('[data-product-zoom]');
let zoomIndex = 0;
function openZoom(index) {
  const main = document.querySelector('[data-gallery-main] img');
  const enlarged = zoom?.querySelector('img');
  if (!main || !enlarged) return;
  zoomIndex = galleryThumbs.length ? (index + galleryThumbs.length) % galleryThumbs.length : 0;
  const image = galleryThumbs[zoomIndex];
  enlarged.sizes = '100vw';
  enlarged.srcset = image ? image.dataset.gallerySrcset : main.srcset;
  enlarged.src = image ? image.dataset.galleryUrl : main.src;
  enlarged.alt = image ? image.dataset.galleryAlt : main.alt;
  if (!zoom.open) zoom.showModal();
}
document.querySelector('[data-zoom-open]')?.addEventListener('click', () => openZoom(Math.max(0, galleryThumbs.findIndex((item) => item.getAttribute('aria-current') === 'true'))));
document.querySelectorAll('[data-zoom-step]').forEach((button) => button.addEventListener('click', () => openZoom(zoomIndex + Number(button.dataset.zoomStep))));
zoom?.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
  event.preventDefault();
  openZoom(zoomIndex + (event.key === 'ArrowRight' ? 1 : -1));
});
document.querySelector('[data-zoom-close]')?.addEventListener('click', () => zoom?.close());

// The product text follows the images. When it is taller than the screen it stops at its end, so the
// tabs stay within reach beside a long row of images.
const productDetails = document.querySelector('.product-layout .product-details');
if (productDetails && 'ResizeObserver' in window) {
  const place = () => productDetails.style.setProperty('--details-top', `${Math.min(86, innerHeight - productDetails.offsetHeight)}px`);
  new ResizeObserver(place).observe(productDetails);
  addEventListener('resize', place);
}

// "Need help?" panel: topic tiles and search filter the questions; tabs switch to contact details.
const helpWidget = document.querySelector('[data-help-widget]');
const helpOpen = document.querySelector('[data-help-open]');
if (helpWidget && helpOpen) {
  const items = [...helpWidget.querySelectorAll('[data-help-item]')];
  const title = helpWidget.querySelector('[data-help-list-title]');
  const reset = helpWidget.querySelector('[data-help-reset]');
  const empty = helpWidget.querySelector('[data-help-empty]');
  const search = helpWidget.querySelector('[data-help-search]');
  const topics = [...helpWidget.querySelectorAll('[data-help-topic]')];
  const tabs = [...helpWidget.querySelectorAll('[data-help-tab]')];
  const panels = [...helpWidget.querySelectorAll('[data-help-panel]')];
  const showTab = (name) => {
    tabs.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.helpTab === name)));
    panels.forEach((panel) => { panel.hidden = panel.dataset.helpPanel !== name; });
  };
  const filter = (match, heading, custom) => {
    let shown = 0;
    items.forEach((item) => { item.hidden = !match(item); if (!item.hidden) shown += 1; else item.open = false; });
    title.textContent = heading;
    reset.hidden = !custom;
    empty.hidden = shown > 0;
  };
  const popular = () => {
    topics.forEach((button) => button.setAttribute('aria-pressed', 'false'));
    filter((item) => item.hasAttribute('data-popular'), title.dataset.defaultTitle, false);
  };
  const open = () => {
    helpWidget.hidden = false;
    helpOpen.setAttribute('aria-expanded', 'true');
    helpWidget.querySelector('[data-help-close]').focus();
  };
  const close = () => {
    helpWidget.hidden = true;
    helpOpen.setAttribute('aria-expanded', 'false');
    helpOpen.focus();
  };
  helpOpen.addEventListener('click', open);
  helpWidget.querySelector('[data-help-close]').addEventListener('click', close);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !helpWidget.hidden) close(); });
  tabs.forEach((tab) => tab.addEventListener('click', () => showTab(tab.dataset.helpTab)));
  topics.forEach((button) => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') { popular(); return; }
    search.value = '';
    topics.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
    filter((item) => item.dataset.topic === button.dataset.helpTopic, button.textContent.trim(), true);
  }));
  reset.addEventListener('click', () => { search.value = ''; popular(); });
  search.addEventListener('input', () => {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) { popular(); return; }
    showTab('faq');
    topics.forEach((button) => button.setAttribute('aria-pressed', 'false'));
    // Match word stems so "resirkulere" finds "resirkulering"; fall back to any word when nothing matches all.
    const stems = words.map((word) => (word.length > 5 ? word.slice(0, -2) : word));
    const haystack = (item) => `${item.textContent} ${item.dataset.keywords || ''}`.toLowerCase();
    const heading = t('Search results', 'Søkeresultater', 'Suchergebnisse', 'Résultats de recherche');
    filter((item) => stems.every((stem) => haystack(item).includes(stem)), heading, true);
    if (!items.some((item) => !item.hidden) && stems.length > 1) filter((item) => stems.some((stem) => stem.length > 3 && haystack(item).includes(stem)), heading, true);
  });
}
