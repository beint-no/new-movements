import { shippingCopy } from "./shipping.mjs";
import { renderProductHighlights, renderCardHighlights } from "./product-highlights.mjs";
import { renderFitAdvice, renderProductCare, renderProductDetails } from "./product-details.mjs";
import { GIFT_OFFER, giftOfferActive, giftOfferAttribute } from "./gift-offer.mjs";
import { searchProducts } from "../../packages/reai-cloudflare-storefront/search.mjs";
export { renderCheckoutPage } from "./checkout.mjs";
import { STORE_SCRIPT, STORE_STYLE, RETURNS_SCRIPT, RECYCLE_SCRIPT, FAVICON_SVG, FAVICON_ICO, TOUCH_ICON } from "./dist/assets.mjs";
import { renderPaymentMarks, renderSocialLinks } from "./footer-icons.mjs";
import { CART_UPSELL_HANDLES, SHOE_CARE_HANDLES, upsellHandlesFor, sortProductSizes, sizeValue, capModelSizes, VIEWS, selectedView, productView, productsForView, isProductShot, viewUrl } from "./merchandising.mjs";
import { NEW_ARRIVALS, NEW_ARRIVAL_DAYS } from "./new-arrivals.mjs";
import { ARCHIVE_HANDLE, LIMITED_EDITION_HANDLES, isLimitedEdition } from "./limited-edition.mjs";
import { FEATURED_MODELS, WINTER_COLLECTION_HANDLE, isWinterSeason, rankForWinter, spreadModels } from "./seasonal-ranking.mjs";
import { WINTER_SALES } from "./winter-sales.mjs";
import { navigationMenus, desktopNavigation, navigationPanels, mobileNavigation, footerLinkColumns } from "./navigation.mjs";
import { GOOGLE_REVIEW_COUNT, GOOGLE_REVIEW_RATING, GOOGLE_REVIEWS_URL, reviewsForView } from "./reviews.mjs";
import { isFootwearProduct, productMetaTitle, collectionMetaTitle, localizeMetaTitle, metaDescription, curatedMetaTitle, curatedMetaDescription } from "./metadata.mjs";
import { canonicalPath } from "./routes.mjs";
import { renderHelp, renderHelpWidget } from "./help.mjs";
import { renderSizeGuide, renderSizeGuideDialog, sizeChartForProduct, sizeConversion, sizeGuideUrl } from "./size-guide.mjs";
import { renderCompactLegalFooter } from "../../packages/reai-cloudflare-storefront/footer.mjs";
import { filterCollection, parseCollectionFilters } from "../../packages/reai-cloudflare-storefront/filtering.mjs";
import { intlLocale, isFrench, isGerman, isNorwegian, localizeStorefront as localizeData, translator } from "./locales.mjs";
import { CONTENT_PAGES, JOURNAL_ENTRIES, JOURNAL_PAGE, MATERIALS_PAGE, STORY_PAGE } from "./content.mjs";
import * as norwegian from "./content.nb.mjs";
import * as german from "./content.de.mjs";
import * as french from "./content.fr.mjs";
import { optimizeEditorialImages } from "./editorial-images.mjs";
import { cookieBanner } from "./cookie-banner.mjs";
import { recyclingModels, renderRecycleRegisterBody, renderRecycleStatusBody } from "./recycle-page.mjs";

export const SITE_ORIGIN = "https://newmovements.com";
export const HANDLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export { STORE_SCRIPT, STORE_STYLE, RETURNS_SCRIPT };
const capStoreSizes = (store) => store?.products ? {
  ...store,
  products: store.products.map(capModelSizes),
  collections: (store.collections || []).map((collection) => collection?.products ? { ...collection, products: collection.products.map(capModelSizes) } : collection),
} : store;
export const localizeStorefront = (store, context = {}) => localizeData(capStoreSizes(store), context.locale || store?.locale);
// Long-form copy is written per locale in content.mjs / content.nb.mjs. A missing Norwegian
// field falls back to English rather than hiding the section.
const copyFor = (english, nb, locale, de, fr) => (isFrench(locale) ? { ...english, ...fr } : isGerman(locale) ? { ...english, ...de } : isNorwegian(locale) ? { ...english, ...nb } : english);
// Leads the "taxes & duties included" line with the delivery offer.
const shippingLead = (store) => `${escapeHtml(shippingCopy(store).summary)} · `;
const BRAND_LOGO = "/brand-assets/logo.svg";
// Christmas: the announcement bar and a second band above the footer turn red and scroll the store's
// promises (Martin, 2026-12-13, after Amundsen). Every line is a fact the store already states; the
// Christmas lines change by themselves, and the red goes at New Year (Martin, 2026-12-13):
// - to 18 December: order by 18 December (Posten); outside Norway, order by 21 December (Martin, 2026-12-18);
// - to 21 December: order with DHL Express by 21 December, only while ReAI offers DHL in Norway, and
//   "free" while that method costs nothing (free DHL Express in every market from 18 December, Martin);
// - from 18 December to Christmas Eve: gift cards by email, and the store at Steen & Strøm.
const CHRISTMAS_DEADLINE = "2026-12-18T23:00:00Z";
// The last day to order for delivery before Christmas is 21 December in every market (Martin, 2026-12-18).
const CHRISTMAS_DEADLINE_ABROAD = "2026-12-21T23:00:00Z";
const CHRISTMAS_DHL_DEADLINE = "2026-12-21T23:00:00Z";
const CHRISTMAS_EVE_ENDS = "2026-12-24T23:00:00Z";
const CHRISTMAS_SEASON_ENDS = "2026-12-31T23:00:00Z";
export function promoMarquee(store, t, place, now = Date.now()) {
  const norway = (store?.customer?.countryCode || store?.countryCode || "NO") === "NO";
  // In Norway the band says "free" once: delivery, returns and exchanges (30 days) share a line and
  // the spray is "på kjøpet". Taxes & duties stay in every market (Martin, 2026-12-13).
  const shipping = shippingCopy(store).summary;
  const freeDelivery = norway && shipping === t("Free delivery", "Gratis levering", "Kostenlose Lieferung", "Livraison gratuite");
  // Christmas orders (1–24 December) can be returned until 31 January (Martin, 2026-12-13).
  const extendedReturns = now < Date.parse(CHRISTMAS_EVE_ENDS);
  const returns = extendedReturns
    ? t("Free returns & exchanges until 31 January", "Gratis retur og bytte til 31. januar", "Kostenlose Rückgabe & Umtausch bis 31. Januar", "Retours et échanges gratuits jusqu’au 31 janvier")
    : t("Free returns & exchanges within 30 days", "Gratis retur og bytte innen 30 dager", "Kostenlose Rückgabe & Umtausch innerhalb von 30 Tagen", "Retours et échanges gratuits sous 30 jours");
  const market = store?.markets?.find((item) => item.handle === store?.marketHandle);
  const norwayDhl = (market?.shippingMethods || []).filter((method) => method.carrier === "dhl" && (!method.countries?.length || method.countries.includes("NO")));
  const dhlInNorway = norwayDhl.length > 0;
  const dhlFree = dhlInNorway && norwayDhl.every((method) => Number(method.amount) === 0);
  const late = now >= Date.parse(CHRISTMAS_DEADLINE) && now < Date.parse(CHRISTMAS_EVE_ENDS);
  const christmas = [
    // While DHL Express is free in Norway, its 21 December line replaces the 18 December one (Martin, 2026-12-18).
    norway && !(dhlFree && now < Date.parse(CHRISTMAS_DHL_DEADLINE)) && now < Date.parse(CHRISTMAS_DEADLINE) ? t("Order by 18 December for delivery before Christmas", "Bestill innen 18. desember for levering før jul", "Bis 18. Dezember bestellen, Lieferung vor Weihnachten", "Commandez jusqu’au 18 décembre pour une livraison avant Noël") : "",
    // Only customers outside Norway see "worldwide"; DHL Express takes 2–4 business days abroad (Martin, 2026-12-15).
    !norway && now < Date.parse(CHRISTMAS_DEADLINE_ABROAD) ? t("Order by 21 December for worldwide delivery before Christmas", "Bestill innen 21. desember for levering i hele verden før jul", "Bis 21. Dezember bestellen, weltweite Lieferung vor Weihnachten", "Commandez jusqu’au 21 décembre pour une livraison dans le monde entier avant Noël") : "",
    norway && dhlInNorway && now < Date.parse(CHRISTMAS_DHL_DEADLINE) ? (dhlFree
      ? t("Free delivery with DHL Express – order by 21 December for delivery before Christmas", "Gratis levering med DHL Express – bestill innen 21. desember for levering før jul", "Kostenlose Lieferung mit DHL Express – bis 21. Dezember bestellen, Lieferung vor Weihnachten", "Livraison offerte avec DHL Express – commandez avant le 21 décembre pour une livraison avant Noël")
      : t("Order with DHL Express by 21 December for delivery before Christmas", "Bestill med DHL Express innen 21. desember for levering før jul", "Mit DHL Express bis 21. Dezember bestellen, Lieferung vor Weihnachten", "Commandez en DHL Express avant le 21 décembre pour une livraison avant Noël")) : "",
    norway && late ? t("Gift cards by email right after payment – in time for Christmas", "Gavekort på e-post rett etter betaling – rekker frem til jul", "Geschenkkarten per E-Mail direkt nach der Zahlung – rechtzeitig zu Weihnachten", "Cartes cadeaux par e-mail juste après le paiement – à temps pour Noël") : "",
    norway && late ? t("Shop your Christmas gifts in our store at Steen & Strøm in Oslo", "Handle julegaven i butikken vår på Steen & Strøm i Oslo", "Weihnachtsgeschenke in unserem Store bei Steen & Strøm in Oslo kaufen", "Achetez vos cadeaux dans notre boutique chez Steen & Strøm à Oslo") : "",
    giftOfferActive(store?.currency || "NOK", now) ? t("Waterproofing spray included with every pair of shoes", "Impregneringsspray på kjøpet med hvert par sko", "Imprägnierspray zu jedem Paar Schuhe dazu", "Spray imperméabilisant offert avec chaque paire") : "",
  ].filter(Boolean);
  // The band above the footer carries only the Christmas lines: the promises are in the box right
  // below it (Martin, 2026-12-13). With no Christmas line left, it is not shown.
  if (place === "footer" && !christmas.length) return "";
  const items = place === "footer" ? christmas : [
    freeDelivery
      ? extendedReturns
        ? t("Free delivery, returns & exchanges until 31 January", "Gratis levering, retur og bytte til 31. januar", "Kostenlose Lieferung, Rückgabe & Umtausch bis 31. Januar", "Livraison, retours et échanges gratuits jusqu’au 31 janvier")
        : t("Free delivery, returns & exchanges within 30 days", "Gratis levering, retur og bytte innen 30 dager", "Kostenlose Lieferung, Rückgabe & Umtausch innerhalb von 30 Tagen", "Livraison, retours et échanges gratuits sous 30 jours")
      : shipping,
    ...christmas,
    t("Taxes & duties included", "Avgifter og toll inkludert", "Steuern & Zoll inklusive", "Taxes et droits de douane inclus"),
    freeDelivery ? "" : returns,
  ].filter(Boolean);
  // Each list repeats the lines to at least eight, so even one line fills a wide screen, and the list
  // is doubled so the loop has no gap. Screen readers get the lines once.
  const entry = (line, hidden) => `<li${hidden ? ' aria-hidden="true"' : ""}>${escapeHtml(line)}</li>`;
  const repeats = Math.ceil(8 / items.length);
  const list = (hidden) => `<ul${hidden ? ' aria-hidden="true"' : ""}>${Array.from({ length: repeats }, (_, round) => items.map((line) => entry(line, hidden || round > 0)).join("")).join("")}</ul>`;
  const season = now < Date.parse(CHRISTMAS_SEASON_ENDS) ? " promo-marquee--christmas" : "";
  return `<div class="promo-marquee promo-marquee--${place}${season}"><div class="promo-marquee-track">${list(false)}${list(true)}</div></div>`;
}
// Public Turnstile site key for newmovements.com signup forms; the Worker holds the secret.
const TURNSTILE_SITE_KEY = "0x4AAAAAAGUIHnXM8Gc2-J-f";
// The logo inherits the surrounding text colour: black on light surfaces, white on dark ones.
const brandLogo = () => `<svg class="brand-logo" viewBox="120 619 1379 218" width="400" height="63" role="img" aria-label="New Movements – Oslo"><use href="${BRAND_LOGO}#logo"></use></svg>`;
const HOME_HERO_IMAGES = [
  "/brand-assets/hero-women.jpg",
  "/brand-assets/hero-men.jpg",
];
const COMMUNITY_IMAGE = "/brand-assets/community-center.jpg";
const DIRECTIONS_URL = "https://maps.app.goo.gl/JyTiyQNqa8r14vX38";

const NAV_HINTS = [
  ["new", "New arrivals"], ["sneaker", "Sneakers"], ["loafer", "Loafers"],
  ["boot", "Boots"], ["spring", "Spring & summer"], ["winter", "Autumn & winter"],
];
const NON_INDEXABLE_PATHS = new Set(["/cart", "/search", "/checkout", "/order/complete", "/404.html", "/pages/recycle/status"]);
// The newsletter pop-up must never cover the bag or checkout buttons.
const NO_POPUP_PATHS = new Set(["/pages/join", "/cart", "/checkout", "/order/complete"]);
// The recycling form and status pages keep the help button but not the newsletter popup, which covered the form.
// The 5 % first-order pop-up is paused over Christmas and returns on 27 December (Martin, 2026-12-13).
const NEWSLETTER_POPUP_PAUSED_UNTIL = "2026-12-26T23:00:00Z";
export const newsletterPopupPaused = (now = Date.now()) => now < Date.parse(NEWSLETTER_POPUP_PAUSED_UNTIL);
const NO_NEWSLETTER_POPUP_PATHS = new Set(["/pages/recycle/register", "/pages/recycle/status"]);
const STATIC_PATHS = [
  "/", "/collections", "/cart", "/search", "/pages/evensen-story", "/pages/our-philosophy",
  "/pages/recycle", "/pages/recycle/register", "/pages/recycle/status", "/pages/materials", "/pages/contact-us", "/pages/returns",
  "/pages/shoe-care", "/pages/gift-cards",
  "/pages/size-guide", "/pages/help", "/pages/terms-and-conditions", "/policies/privacy-policy",
  "/pages/join", "/pages/career-opportunities", "/pages/warranty-policy", "/pages/reviews",
  "/policies/refund-policy", "/policies/shipping-policy", "/order/complete", "/blogs/news",
  "/blogs/news/an-update-from-our-founder-and-designer", "/blogs/news/opening-of-our-flagship-store",
  "/blogs/news/the-nm-loafer-a-modern-classic-reimagined",
  "/blogs/news/product-story-zen-mindful-design-for-modern-movement",
  "/blogs/news/shaping-the-future-of-footwear-together-with-sintef",
  "/blogs/news/finansavisen-wrote-about-us", "/blogs/news/new-movements-sneakers-and-fashion", "/blogs/news/allrounder", "/blogs/news/circularity",
];

export const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

export const stripHtml = (value = "") => String(value)
  .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();

// Creating ICU formatters for every product/variant is expensive in a Worker.
const moneyFormatters = new Map();
export const formatMoney = (value, currency = "NOK") => {
  const digits = Number(value) % 1 ? 2 : 0;
  const key = `${currency}:${digits}`;
  if (!moneyFormatters.has(key)) moneyFormatters.set(key, new Intl.NumberFormat("en-NO", {
    style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: digits,
  }));
  return moneyFormatters.get(key).format(Number(value));
};
const plainFormatters = [0, 2].map((digits) => new Intl.NumberFormat("nb-NO", { maximumFractionDigits: digits }));

export const imageCandidates = (image) => {
  if (!image) return [];
  const candidates = [...(image.renditions || []), image].filter((item) => item?.url && Number(item.width) > 0);
  return [...new Map(candidates.map((item) => [Number(item.width), item])).values()]
    .sort((left, right) => Number(left.width) - Number(right.width));
};

export const imageUrl = (image, preferredWidth = 960) => {
  const candidates = imageCandidates(image);
  return candidates.find((item) => Number(item.width) >= preferredWidth)?.url || candidates.at(-1)?.url || image?.url || "";
};

// ReAI delivers alt text per locale; this only describes an image that has none yet.
const IMAGE_VIEW_HINTS = [
  [/(?:^|[-_])side2?(?:[-_.]|$)/i, "side view", "sett fra siden", "Seitenansicht", "vue de côté"],
  [/(?:^|[-_])front(?:[-_.]|$)/i, "front view", "sett forfra", "Vorderansicht", "vue de face"],
  [/(?:^|[-_])back(?:[-_.]|$)/i, "rear view", "sett bakfra", "Rückansicht", "vue de dos"],
  [/(?:^|[-_])top(?:[-_.]|$)/i, "top view", "sett ovenfra", "Ansicht von oben", "vue de dessus"],
  [/(?:^|[-_])detail|close[-_]?up/i, "detail view", "detaljbilde", "Detailansicht", "vue détaillée"],
  [/(?:^|[-_])model|on[-_]?foot|lifestyle/i, "lifestyle view", "brukt i hverdagen", "Im Alltag getragen", "portée au quotidien"],
];

export const imageAltText = (image, productTitle, index = 0, locale = "") => {
  if (image?.alt?.trim()) return image.alt.trim();
  const t = translator(locale);
  const source = String(image?.filename || image?.url || "").split("?")[0].split("/").pop() || "";
  const view = IMAGE_VIEW_HINTS.find(([pattern]) => pattern.test(source));
  const hint = view ? t(view[1], view[2], view[3], view[4]) : t(`product image ${index + 1}`, `produktbilde ${index + 1}`, "Produktbild " + (index + 1) + "", `image du produit ${index + 1}`);
  return `${productTitle} – ${hint}`;
};

export const responsiveImage = (image, { alt = "", width = 960, sizes = "100vw", loading, priority = false } = {}) => {
  const candidates = imageCandidates(image);
  const src = imageUrl(image, width);
  if (!src) return "";
  const srcset = candidates.map((item) => `${item.url} ${item.width}w`).join(", ");
  const intrinsicWidth = Number(image.width) > 0 ? ` width="${Number(image.width)}"` : "";
  const intrinsicHeight = Number(image.height) > 0 ? ` height="${Number(image.height)}"` : "";
  return `<picture>${srcset ? `<source type="image/avif" srcset="${escapeHtml(srcset)}" sizes="${escapeHtml(sizes)}">` : ""}<img src="${escapeHtml(src)}"${srcset ? ` srcset="${escapeHtml(srcset)}" sizes="${escapeHtml(sizes)}"` : ""} alt="${escapeHtml(alt)}"${intrinsicWidth}${intrinsicHeight}${loading ? ` loading="${loading}"` : ""}${priority ? ' fetchpriority="high"' : ""} decoding="async"></picture>`;
};

const imageSrcset = (image) => imageCandidates(image).map((item) => `${item.url} ${item.width}w`).join(", ");

export const priceRange = (variants = [], currency = "NOK", includeCurrency = true) => {
  const values = variants.map((variant) => Number(variant.price)).filter(Number.isFinite);
  const formatPrice = (value) => includeCurrency
    ? formatMoney(value, currency)
    : plainFormatters[Number(value) % 1 ? 1 : 0].format(Number(value));
  if (!values.length) return formatPrice(0);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  return minimum === maximum ? formatPrice(minimum) : `${formatPrice(minimum)} – ${formatPrice(maximum)}`;
};

export function matchRoute(pathname) {
  const path = pathname === "/index.html" ? "/" : pathname;
  if (path === "/checkout") return { type: "checkout" };
  if (path === "/") return { type: "home" };
  if (path === "/sitemap.xml") return { type: "sitemap" };
  const staticPath = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  if (STATIC_PATHS.includes(staticPath)) return { type: "page", handle: staticPath, canonicalPath: staticPath, needsSlash: path.endsWith("/") };
  const product = path.match(/^\/products\/([^/]+)\/?$/);
  if (product) return { type: "product", handle: product[1], canonicalPath: `/products/${product[1]}`, needsSlash: path.endsWith("/"), valid: HANDLE.test(product[1]) };
  const collection = path.match(/^\/collections\/([^/]+)\/?$/);
  if (collection) return { type: "collection", handle: collection[1], canonicalPath: `/collections/${collection[1]}`, needsSlash: path.endsWith("/"), valid: collection[1] === "all" || HANDLE.test(collection[1]) };
  return null;
}

export const collectionByHandle = (store, handle) => (store?.collections || []).find((item) => item.handle === handle) || (handle === ARCHIVE_HANDLE ? archiveCollection(store) : null);
// The Archive is defined here rather than in ReAI: the Limited Edition styles, in the order listed.
function archiveCollection(store) {
  const t = translator(store?.locale);
  return {
    handle: ARCHIVE_HANDLE,
    title: t("The Archive", "Arkivet", "Das Archiv", "Les Archives"),
    description: t(
      "Limited Edition styles from our small production runs. Once a size is gone, it won’t be made again.",
      "Limited Edition-modeller fra små produksjonsserier. Når en størrelse er utsolgt, kommer den ikke tilbake.",
      "Limited-Edition-Modelle aus kleinen Produktionsserien. Ist eine Größe ausverkauft, wird sie nicht nachproduziert.",
      "Des modèles Limited Edition issus de petites séries. Une fois une pointure épuisée, elle ne sera pas refabriquée."),
    products: LIMITED_EDITION_HANDLES.map((handle) => ({ handle })),
  };
}
const limitedFlag = (product) => (isLimitedEdition(product) ? '<p class="limited-flag">Limited Edition</p>' : "");
export const productByHandle = (store, handle) => (store?.products || []).find((item) => item.handle === handle) || null;
// The gift card is a ReAI gift-card product sold only from /pages/gift-cards. It stays in the
// catalog so bag prices refresh per market and shoppers can find it via search (linking to
// /pages/gift-cards), while collections, recommendations, home rails and the sitemap list
// `shopProducts` instead of `store.products` so it never appears among shoes.
export const isGiftCardProduct = (product) => /^gift ?cards?$/i.test(String(product?.productType || "").trim()) || product?.handle === "gift-card";
export const giftCardProduct = (store) => (store?.products || []).find(isGiftCardProduct) || null;
export const shopProducts = (store) => (store?.products || []).filter((item) => !isGiftCardProduct(item));
export const publishedCollections = (store) => store?.collections || [];

function collectionProducts(store, collection) {
  return (collection?.products || []).map((member) => productByHandle(store, member.handle) || member).filter((item) => item?.handle && !isGiftCardProduct(item));
}

function featuredCollections(store) {
  const collections = publishedCollections(store);
  const used = new Set();
  return NAV_HINTS.map(([needle, label]) => {
    const collection = collections.find((item) => !used.has(item.handle) && (item.handle.includes(needle) || item.title.toLowerCase().includes(needle)));
    if (collection) used.add(collection.handle);
    return collection ? { ...collection, label } : null;
  }).filter(Boolean);
}

function giftOfferNote(store, t) {
  if (!giftOfferActive(store.currency || "NOK")) return "";
  const spray = (store.products || []).find((product) => product.handle === GIFT_OFFER.handle);
  const price = spray?.variants?.length === 1 ? Number(spray.variants[0].price) : NaN;
  const value = Number.isFinite(price) && price > 0 ? formatMoney(price, store.currency || "NOK") : "";
  return `<div class="gift-offer-note"><p class="gift-offer-eyebrow">${t("Gift for a limited time · through 21 December", "Gave i en begrenset periode · t.o.m. 21. desember", "Geschenk für kurze Zeit · bis 21. Dezember", "Cadeau pour une durée limitée · jusqu'au 21 décembre")}</p><p><strong>${t("Free waterproofing spray with every pair", "Gratis impregneringsspray med alle sko", "Gratis Imprägnierspray zu jedem Paar", "Un spray imperméabilisant offert pour chaque paire")}</strong>${value ? ` <span>(${t("worth", "verdi", "im Wert von", "d'une valeur de")} ${value})</span>` : ""}</p><p class="gift-offer-small">${t("Added to your bag automatically while stock lasts.", "Legges automatisk i handlekurven så lenge lageret rekker.", "Wird automatisch hinzugefügt, solange der Vorrat reicht.", "Ajouté automatiquement à votre panier dans la limite des stocks disponibles.")}</p></div>`;
}

function cartUpsells(store) {
  const t = translator(store?.locale);
  const products = upsellHandlesFor(store?.currency || "NOK").map((handle) => (store.products || []).find((product) => product.handle === handle))
    .filter((product) => product?.variants?.length === 1 && product.variants[0].price != null && Number.isFinite(Number(product.variants[0].price)));
  if (!products.length) return "";
  const rows = products.map((product) => {
    const variant = product.variants[0];
    const selection = {
      product: { id: product.id, handle: product.handle, title: product.title, url: `/products/${product.handle}`, image: imageUrl(product.images?.[0], 320) },
      variant: { id: variant.id, price: variant.price },
    };
    const gift = product.handle === GIFT_OFFER.handle && giftOfferActive(store.currency || "NOK");
    const price = gift
      ? `<s>${formatMoney(variant.price, store.currency || "NOK")}</s> ${formatMoney(0, store.currency || "NOK")} <span class="gift-badge">${t("Gift", "Gave", "Geschenk", "Cadeau")}</span>`
      : formatMoney(variant.price, store.currency || "NOK");
    return `<label class="cart-upsell${gift ? " cart-upsell--gift" : ""}" data-cart-upsell-row${gift ? " data-gift-row" : ""}><input type="checkbox" disabled data-cart-upsell="${escapeHtml(JSON.stringify(selection))}" aria-label="${escapeHtml(t(`Include ${product.title} in your bag`, `Legg ${product.title} i handlekurven`, "Füge " + (product.title) + " dem Warenkorb hinzu", `Ajouter ${product.title} à votre panier`))}">${responsiveImage(product.images?.[0], { alt: product.title, width: 320, sizes: "80px", loading: "lazy" })}<span><span class="cart-upsell-title">${escapeHtml(product.title)}</span><span class="cart-upsell-price">${price}</span></span></label>`;
  }).join("");
  return `<section class="cart-upsells" data-cart-upsells hidden aria-labelledby="cart-upsells-heading"><h3 id="cart-upsells-heading">${t("Take care of your shoes", "Ta vare på skoene dine", "Pflege deine Schuhe", "Prenez soin de vos chaussures")}</h3>${rows}<p class="cart-upsell-status" data-cart-upsell-status role="status"></p></section>`;
}

// Country names are shown in the shopper's language, and both the display names and the
// resolved labels are cached because a Worker renders the selector on every page.
const regionNames = new Map();
const regionLabels = new Map();
const countryNames = (language) => {
  if (!regionNames.has(language)) regionNames.set(language, new Intl.DisplayNames([language], { type: 'region' }));
  if (!regionLabels.has(language)) regionLabels.set(language, new Map());
  const labels = regionLabels.get(language);
  return { of(code) {
    if (!labels.has(code)) labels.set(code, regionNames.get(language).of(code));
    return labels.get(code);
  } };
};
// Language links, shown only when the shopper's market offers more than one language
// (Norway: Norwegian/English; EUR and CHF: English/German). The href is single-quoted on
// purpose: documentHtml prefixes double-quoted root-relative links with the current locale,
// and these links must point at another locale.
const LANGUAGE_LABELS = { "": ["EN", "English"], "/fr": ["FR", "Français"], "/de": ["DE", "Deutsch"], "/nb": ["NO", "Norsk"] };
function languageLinks(store, variant) {
  const order = Object.keys(LANGUAGE_LABELS);
  const routes = (store?.localeRoutes || []).filter((route) => LANGUAGE_LABELS[route.pathPrefix || ""])
    .sort((a, b) => order.indexOf(a.pathPrefix || "") - order.indexOf(b.pathPrefix || ""));
  if (routes.length < 2) return "";
  const t = translator(store?.locale);
  const prefix = store?.pathPrefix || "";
  // Drop the one-off market/country parameters; the saved market cookie already applies.
  const returnUrl = new URL(store?.marketReturnTo || "/", SITE_ORIGIN);
  returnUrl.searchParams.delete("market");
  returnUrl.searchParams.delete("country");
  const current = returnUrl.pathname + returnUrl.search;
  const path = prefix && (current === prefix || current.startsWith(`${prefix}/`) || current.startsWith(`${prefix}?`)) ? current.slice(prefix.length) || "/" : current;
  const links = routes.map((route) => {
    const routePrefix = route.pathPrefix || "";
    const [code, name] = LANGUAGE_LABELS[routePrefix];
    const href = `${routePrefix}${path.startsWith("/") ? path : `/${path}`}`;
    const active = routePrefix === prefix;
    return `<a href='${escapeHtml(href)}' hreflang="${escapeHtml(route.locale)}" lang="${escapeHtml(route.locale)}" data-language-choice="${escapeHtml(routePrefix)}"${active ? ' aria-current="true"' : ""}>${variant === "full" ? escapeHtml(name) : `<span aria-hidden="true">${code}</span><span class="sr-only">${escapeHtml(name)}</span>`}</a>`;
  }).join(variant === "full" ? "" : '<span class="language-sep" aria-hidden="true">|</span>');
  return variant === "full"
    ? `<nav class="language-options" aria-label="${t("Language", "Språk", "Sprache", "Langue")}"><h3>${t("Language", "Språk", "Sprache", "Langue")}</h3>${links}</nav>`
    : `<nav class="language-switch" aria-label="${t("Language", "Språk", "Sprache", "Langue")}">${links}</nav>`;
}

// Name of the delivery country and its currency for the "Ship to" buttons in the mobile menu
// and the footer; they open the same country dialog as the header selector.
function currentCountryName(store) {
  const language = isFrench(store?.locale) ? 'fr' : isGerman(store?.locale) ? 'de' : isNorwegian(store?.locale) ? 'nb' : 'en';
  return `${countryNames(language).of(store?.countryCode || 'NO')} · ${store?.currency || 'NOK'}`;
}

function countrySelector(store) {
  const t = translator(store?.locale);
  const language = isFrench(store?.locale) ? 'fr' : isGerman(store?.locale) ? 'de' : isNorwegian(store?.locale) ? 'nb' : 'en';
  const names = countryNames(language);
  const countries = (store.markets || [{ handle: 'default', currency: 'NOK', countries: ['NO'] }])
    .flatMap((market) => (market.countries?.length ? market.countries : ['NO']).map((code) => ({ code, name: names.of(code), currency: market.currency })))
    .sort((a, b) => a.name.localeCompare(b.name, language));
  const current = countries.find((country) => country.code === store.countryCode) || countries[0];
  const returnTo = `<input type="hidden" name="returnTo" value="${escapeHtml(store.marketReturnTo || '/')}" data-country-return>`;
  // Language comes first, then where we deliver and in which currency (Martin, 2026-12-19): the phone
  // button reads "NO · NOK", the desktop one "Ship to: Norway (NOK)", and the dialog offers the
  // languages above the countries.
  const languageCode = (LANGUAGE_LABELS[store.pathPrefix || ""] || LANGUAGE_LABELS[""])[0];
  const languages = languageLinks(store, "full");
  const dialogTitle = languages ? t('Language and country', 'Språk og land', "Sprache und Land", 'Langue et pays') : t('Delivery country', 'Leveringsland', "Lieferland", 'Pays de livraison');
  return `<div class="country-switcher"><form class="market-selector country-fallback" action="/reai/market" method="post" data-market-form>${returnTo}<label class="sr-only" for="store-country">${t('Delivery country and currency', 'Leveringsland og valuta', "Lieferland und Währung", 'Pays de livraison et devise')}</label><select id="store-country" name="country" data-market-select>${countries.map((country) => `<option value="${country.code}"${country === current ? ' selected' : ''}>${escapeHtml(country.name)} · ${country.currency}</option>`).join('')}</select><noscript><button type="submit">${t('Change', 'Endre', "Ändern", 'Modifier')}</button></noscript></form><button type="button" data-country-open hidden aria-label="${dialogTitle}: ${languageCode}, ${escapeHtml(current.name)} · ${current.currency}" aria-haspopup="dialog" aria-controls="country-dialog"><span class="ship-label">${t("Ship to:", "Lever til:", "Lieferung nach:", "Livraison :")}</span> <span class="country-name">${escapeHtml(current.name)} (${current.currency})</span><span class="country-code">${languageCode} · ${current.currency}</span></button><dialog id="country-dialog" class="country-dialog" aria-labelledby="country-dialog-title"><header><h2 id="country-dialog-title">${dialogTitle}</h2><button type="button" data-country-close aria-label="${t('Close country selector', 'Lukk landvelgeren', "Länderauswahl schließen", 'Fermer le sélecteur de pays')}">×</button></header><p>${t("Prices and checkout use your country's currency.", 'Priser og betaling vises i valutaen til landet ditt.', "Preise und Checkout verwenden die Währung deines Landes.", "Les prix et le paiement s'affichent dans la devise de votre pays.")}</p>${languages}${languages ? `<h3 class="country-heading">${t("Ship to", "Lever til", "Lieferung nach", "Livraison")}</h3>` : ""}<label class="sr-only" for="country-search">${t('Search countries', 'Søk etter land', "Länder suchen", 'Rechercher un pays')}</label><input id="country-search" type="search" placeholder="${t('Search countries', 'Søk etter land', "Länder suchen", 'Rechercher un pays')}" autocomplete="off" data-country-search><form action="/reai/market" method="post" data-market-form>${returnTo}<div class="country-options">${countries.map((country) => `<button type="submit" name="country" value="${country.code}" data-country-option data-search="${escapeHtml(`${country.name} ${country.code} ${country.currency}`.toLowerCase())}"${country === current ? ' aria-current="true"' : ''}><span>${escapeHtml(country.name)}</span><span>${country.currency}${country === current ? ' ✓' : ''}</span></button>`).join('')}</div></form><p data-country-empty hidden>${t('No countries found.', 'Fant ingen land.', "Keine Länder gefunden.", 'Aucun pays trouvé.')}</p></dialog></div>`;
}

function chrome(store, active = "") {
  store ||= {};
  const t = translator(store.locale);
  const legal = renderCompactLegalFooter({
    owner: t("New Movements AS. All rights reserved.", "New Movements AS. Alle rettigheter forbeholdt.", "New Movements AS. Alle Rechte vorbehalten.", "New Movements AS. Tous droits réservés."),
    refundHref: "/policies/refund-policy",
    privacyHref: "/policies/privacy-policy",
    termsHref: "/pages/terms-and-conditions",
    locale: store.locale || "en",
    // No platform credit in the footer (Martin, 2026-12-08), as on the old Shopify store.
    showAttribution: false,
    // The shared footer has no French copy; the storefront supplies it.
    labels: isFrench(store.locale) ? { label: "Informations légales et plateforme", poweredBy: "Propulsé par ReAI", refund: "Retours", privacy: "Confidentialité", terms: "Conditions générales de vente" } : {},
  });
  const menus = navigationMenus(t, store);
  const shipTo = `<button type="button" class="ship-to-link" data-country-proxy>${t("Ship to:", "Lever til:", "Lieferung nach:", "Livraison :")} <strong>${escapeHtml(currentCountryName(store))}</strong></button>`;
  const mobileLocaleTools = `<div class="mnav-locale">${shipTo}${languageLinks(store, "compact")}</div>`;
  const cookieSettings = `<button type="button" class="cookie-settings-link" data-cookie-settings>${t("Cookies", "Informasjonskapsler", "Cookies", "Cookies")}</button>`;
  const legalBar = legal.replace(/<\/nav><\/div>$/, `${cookieSettings}</nav></div>`);
  // Footer promises: a heading and one line each, like the reference layout (Martin, 2026-12-08).
  const perks = [
    [escapeHtml(shippingCopy(store).summary), t("Fast, tracked delivery with trusted carriers", "Rask levering med sporing", "Schnelle Lieferung mit Sendungsverfolgung", "Livraison rapide et suivie")],
    [t("Free returns &amp; exchanges", "Gratis retur og bytte", "Kostenlose Rückgabe &amp; Umtausch", "Retours et échanges gratuits"), (Date.now() < Date.parse(CHRISTMAS_EVE_ENDS) ? t("Until 31 January for Christmas orders", "Til 31. januar for julehandel", "Bis 31. Januar für Weihnachtsbestellungen", "Jusqu’au 31 janvier pour les commandes de Noël") : t("Within 30 days of delivery", "Innen 30 dager etter levering", "Innerhalb von 30 Tagen nach Lieferung", "Sous 30 jours après la livraison"))],
    [t("Taxes &amp; duties included", "Avgifter og toll inkludert", "Steuern &amp; Zoll inklusive", "Taxes et droits de douane inclus"), t("No extra fees on delivery", "Ingen ekstra kostnader ved levering", "Keine zusätzlichen Gebühren bei der Lieferung", "Aucun frais supplémentaire à la livraison")],
  ];
  return {
    header: `<a class="skip-link" href="#main">${t("Skip to content", "Hopp til innhold", "Zum Inhalt springen", "Aller au contenu")}</a><div class="announcement"><span class="announcement-spacer" aria-hidden="true"></span>${promoMarquee(store, t, "top")}<div class="announcement-tools">${languageLinks(store, "compact")}${countrySelector(store)}</div></div><header class="site-header"><div class="site-nav"><div class="mobile-header-start"><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-nav"><span></span><span></span><span class="sr-only">${t("Menu", "Meny", "Menü", "Menu")}</span></button><button type="button" data-search-open aria-label="${t("Search", "Søk", "Suche", "Rechercher")}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4 4"></path></svg></button></div>${desktopNavigation(t, menus)}<a class="wordmark" href="/" aria-label="${t("New Movements home", "New Movements – hjem", "New Movements Startseite", "Accueil New Movements")}">${brandLogo()}</a><nav class="utility-nav" aria-label="${t("Store utilities", "Butikkvalg", "Shop-Funktionen", "Outils de la boutique")}"><a class="utility-text" href="/pages/size-guide" data-size-guide-header>${t("Size guide", "Størrelsesguide", "Größenratgeber", "Guide des tailles")}</a><a class="utility-text" href="/pages/help">${t("Help", "Hjelp", "Hilfe", "Aide")}</a><a class="account-link" href="/pages/returns" aria-label="${t("My account: orders, returns, gift cards and discount codes", "Min side: bestillinger, retur, gavekort og rabattkoder", "Mein Konto: Bestellungen, Rücksendungen, Geschenkkarten und Rabattcodes", "Mon compte : commandes, retours, cartes cadeaux et codes de réduction")}" title="${t("My account", "Min side", "Mein Konto", "Mon compte")}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.5"></circle><path d="M5.5 21c.5-5 2.6-7.5 6.5-7.5s6 2.5 6.5 7.5"></path></svg></a><button type="button" data-search-open aria-label="${t("Search", "Søk", "Suche", "Rechercher")}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4 4"></path></svg></button><button type="button" data-cart-open aria-label="${t("Shopping bag", "Handlekurv", "Warenkorb", "Panier")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8Z"></path><path d="M9 8V6a3 3 0 0 1 6 0v2"></path></svg><span class="cart-badge" data-cart-count>0</span></button></nav></div>${navigationPanels(menus)}${mobileNavigation(t, menus, { active, localeTools: mobileLocaleTools })}</header><div class="mega-menu-backdrop" data-mega-backdrop aria-hidden="true"></div><div class="drawer-backdrop" data-drawer-backdrop hidden></div><dialog class="store-drawer search-drawer" aria-label="${t("Search", "Søk", "Suche", "Rechercher")}" data-search-drawer><header><h2>${t("Search", "Søk", "Suche", "Rechercher")}</h2><button type="button" data-drawer-close aria-label="${t("Close search", "Lukk søk", "Suche schließen", "Fermer la recherche")}">${t("Close", "Lukk", "Schließen", "Fermer")}</button></header><form role="search" data-predictive-search><label class="sr-only" for="predictive-query">${t("Search products", "Søk etter produkter", "Produkte suchen", "Rechercher des produits")}</label><input id="predictive-query" name="q" type="search" autocomplete="off" placeholder="${t("Search shoes, styles, materials", "Søk etter sko, stiler og materialer", "Schuhe, Styles, Materialien suchen", "Chaussures, styles, matériaux")}"><button type="submit">${t("View all", "Se alle", "Alle ansehen", "Tout voir")}</button></form><p data-predictive-status role="status" aria-live="polite">${t("Start typing to search the live catalog.", "Skriv for å søke i den oppdaterte katalogen.", "Beginne zu tippen, um den Live-Katalog zu durchsuchen.", "Commencez à saisir pour rechercher dans le catalogue.")}</p><div class="predictive-results" data-predictive-results></div></dialog><dialog class="store-drawer cart-drawer" aria-label="${t("Shopping bag", "Handlekurv", "Warenkorb", "Panier")}" data-cart-drawer><header><h2>${t("Your bag", "Handlekurven din", "Dein Warenkorb", "Votre panier")}</h2><button type="button" data-drawer-close aria-label="${t("Close bag", "Lukk handlekurven", "Warenkorb schließen", "Fermer le panier")}">${t("Close", "Lukk", "Schließen", "Fermer")}</button></header><div class="cart-drawer-content"><div data-drawer-cart-items></div><a class="bag-edit-link" href="/cart">${t("Edit bag &amp; quantities ↗", "Rediger handlekurv og antall ↗", "Warenkorb &amp; Mengen bearbeiten ↗", "Modifier le panier et les quantités ↗")}</a>${cartUpsells(store)}</div><footer><p><span>${t("Subtotal", "Delsum", "Zwischensumme", "Sous-total")}</span><strong data-drawer-subtotal>${escapeHtml(store.currency || "NOK")} 0</strong></p><button type="button" data-checkout-start disabled>${t("Check out", "Gå til kassen", "Zur Kasse", "Commander")}</button><p class="checkout-reassurance">${shippingLead(store)}${t("Taxes &amp; duties included", "Avgifter og toll inkludert", "Steuern &amp; Abgaben inbegriffen", "Taxes et droits de douane inclus")}<br><a href="/pages/returns">${t("Free returns within 30 days", "Gratis retur innen 30 dager", "Kostenlose Rückgabe innerhalb von 30 Tagen", "Retours gratuits sous 30 jours")}</a></p><p class="checkout-error" data-checkout-error role="alert" hidden></p></footer></dialog>`,
    footer: `${promoMarquee(store, t, "footer")}<footer class="site-footer"><ul class="footer-perks">${perks.map(([heading, line]) => `<li><strong>${heading}</strong><span>${line}</span></li>`).join("")}</ul><section class="footer-brand-story" data-nosnippet><h2>${t("Made to last, Oslo", "Laget for å vare, Oslo", "Gemacht, um zu bleiben, Oslo", "Fait pour durer, Oslo")}<span class="dot-sep" aria-hidden="true"></span>${"1916"}</h2><p>${t("New Movements builds on a family tradition that started in 1916, when Johnny Evensen set out to create quality products that could withstand the Nordic seasons and last for generations.", "New Movements bygger på en familietradisjon som begynte i 1916, da Johnny Evensen satte seg fore å lage kvalitetsprodukter som tålte de nordiske årstidene og kunne vare i generasjoner.", "New Movements baut auf einer Familientradition auf, die 1916 begann, als Johnny Evensen sich zum Ziel setzte, Qualitätsprodukte zu schaffen, die den nordischen Jahreszeiten standhalten und Generationen überdauern können.", "New Movements s'inscrit dans une tradition familiale née en 1916, lorsque Johnny Evensen entreprit de créer des produits de qualité capables de résister aux saisons nordiques et de durer des générations.")}</p><a href="/pages/evensen-story">${t("Our story", "Vår historie", "Unsere Geschichte", "Notre histoire")}</a></section><div class="footer-main">${footerLinkColumns(t, newsletterForm(t))}<div class="footer-utilities">${renderPaymentMarks(!store.countryCode || store.countryCode === "NO")}${renderSocialLinks()}</div></div>${legalBar}</footer><dialog class="quick-add-modal" data-quick-add-dialog aria-labelledby="quick-add-title"><button class="quick-add-close" type="button" aria-label="${t("Close quick add", "Lukk hurtigkjøp", "Quick Add schließen", "Fermer l'ajout rapide")}" data-quick-add-close>×</button><div class="quick-add-layout"><div class="quick-add-media" data-quick-add-media></div><form class="quick-add-details" data-quick-add-form><a id="quick-add-title" class="quick-add-title" data-quick-add-title></a><p class="quick-add-price" data-quick-add-price></p><fieldset class="quick-add-sizes"><legend>${t("Size", "Størrelse", "Größe", "Pointure")}</legend><div data-quick-add-sizes></div></fieldset><p class="quick-add-status" data-quick-add-status aria-live="polite"></p><button class="quick-add-submit" type="submit" disabled data-quick-add-submit>${t("Add to cart", "Legg i handlekurv", "In den Warenkorb", "Ajouter au panier")}</button></form></div></dialog><div class="toast" role="status" aria-live="polite" data-cart-toast hidden></div>`,
  };
}


function documentHtml({ title, description, path, body, store, schema = "", image = "", type = "website", view = "", noindex = false, localizeTitle = true }) {
  title = `${localizeTitle ? localizeMetaTitle(title, store?.locale) : title} | New Movements`;
  description = metaDescription(description);
  const { header, footer } = chrome(store, view);
  const prefix = store?.pathPrefix || "";
  const publicPath = `${prefix}${path === "/" ? "/" : path}`;
  // One address per page for search engines. Googlebot visits from the USA, so a market here would
  // present every page as its ?market=usd copy, against the hreflang links and the sitemap.
  const canonical = new URL(publicPath, SITE_ORIGIN).href;
  const robots = (noindex || NON_INDEXABLE_PATHS.has(path)) ? '<meta name="robots" content="noindex,follow">' : "";
  const alternateLinks = (store?.localeRoutes || []).map((route) => {
    const href = new URL(`${route.pathPrefix || ""}${path === "/" ? "/" : path}`, SITE_ORIGIN).href;
    return `<link rel="alternate" hreflang="${escapeHtml(route.locale)}" href="${escapeHtml(href)}">`;
  }).join("");
  const html = `<!doctype html><html lang="${escapeHtml(isFrench(store?.locale) ? "fr" : isGerman(store?.locale) ? "de" : isNorwegian(store?.locale) ? "nb" : "en")}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><meta name="theme-color" content="#ffffff">${robots}<link rel="canonical" href="${escapeHtml(canonical)}">${alternateLinks}<link rel="icon" href="${FAVICON_ICO}" sizes="16x16 32x32 48x48"><link rel="icon" href="${FAVICON_SVG}" type="image/svg+xml"><link rel="apple-touch-icon" href="${TOUCH_ICON}" sizes="180x180"><link rel="preconnect" href="https://app.reai.no" crossorigin><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}"><meta property="og:type" content="${type}">${image ? `<meta property="og:image" content="${escapeHtml(image)}">` : ""}<link rel="preload" href="/brand-assets/instrument-sans-regular.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${STORE_STYLE}"><script type="module" src="${STORE_SCRIPT}"></script>${schema}</head><body data-view="${view}" data-market="${escapeHtml(store?.marketHandle || "default")}" data-currency="${escapeHtml(store?.currency || "NOK")}"${giftOfferAttribute(store?.currency || "NOK", escapeHtml, SHOE_CARE_HANDLES)} data-path-prefix="${escapeHtml(prefix)}">${header}<main id="main">${body}</main>${footer}${cookieBanner(translator(store?.locale))}${NO_POPUP_PATHS.has(path) ? "" : (NO_NEWSLETTER_POPUP_PATHS.has(path) ? "" : newsletterPopupPaused() ? christmasOfferPopup(store) : newsletterPopup(translator(store?.locale))) + renderHelpWidget(store?.locale)}</body></html>`;
  // Renderers intentionally keep canonical paths and assets root-relative. The
  // shared locale router owns the public prefix, so apply it once at the
  // document boundary and keep component code locale-agnostic.
  const optimized = optimizeEditorialImages(html);
  const localized = prefix ? optimized.replace(/\b(href|action)="\/(?!\/)([^"]*)"/g, (attribute, name, path) =>
    /^(?:assets\/|brand-assets\/|favicon\.ico(?:\?|$)|apple-touch-icon\.png(?:\?|$))/.test(path)
      ? attribute : `${name}="${prefix}/${path}"`) : optimized;
  return localized;
}

// The other colours of the same model, as on the product page.
const colorSiblings = (store, product, view = "") => {
  const family = productFamily(product);
  return shopProducts(store).filter((item) => item.handle !== product.handle && productFamily(item) === family && productView(item, view));
};
// Small swatches under every shoe card: the same model in its other colours (Martin, 2026-12-15).
const CARD_COLORS = 4;
function cardColors(store, product, availability, t) {
  // Care products share a product type too, but they are different products, not colours.
  if (!store || !isFootwearProduct(product)) return "";
  const view = product.view || "";
  const inStock = (item) => !availability || (productView(item, view)?.variants || []).some((variant) => availability[variant.id] === true);
  const siblings = colorSiblings(store, product, view).filter(inStock);
  if (!siblings.length) return "";
  // A size picked in the filter follows along to the other colour.
  const selected = product.variants?.find((variant) => variant.id === product.selectedVariantId);
  const swatch = (item, current) => {
    const image = shoppingImages(productView(item, view) || item)[0];
    const picture = image ? `<img src="${escapeHtml(imageUrl(image, 160))}" alt="" width="48" height="48" loading="lazy" decoding="async">` : "";
    const name = escapeHtml(productColor(item));
    return current
      ? `<li><span class="card-color is-current" title="${name}">${picture}</span></li>`
      : `<li><a class="card-color" href="${escapeHtml(colorProductUrl(item, view, selected))}" title="${name}" aria-label="${escapeHtml(item.title)}">${picture}</a></li>`;
  };
  const shown = siblings.slice(0, CARD_COLORS - 1);
  const more = siblings.length - shown.length;
  const all = siblings.length + 1;
  return `<ul class="card-colors" aria-label="${t("Colors", "Farger", "Farben", "Couleurs")}">${swatch(product, true)}${shown.map((item) => swatch(item)).join("")}${more ? `<li><a class="card-colors-more" href="${escapeHtml(colorProductUrl(product, view, selected))}" aria-label="${escapeHtml(`${product.title}: ${t(`see all ${all} colors`, `se alle ${all} farger`, `alle ${all} Farben ansehen`, `voir les ${all} couleurs`)}`)}">+${more}</a></li>` : ""}</ul>`;
}

function productCard(product, currency = "NOK", priority = false, includeCurrency = true, locale = "", colors = null) {
  const t = translator(locale);
  const giftCard = isGiftCardProduct(product);
  product = sortProductSizes(product);
  const selectedUrl = new URL(giftCard ? "/pages/gift-cards" : viewUrl(`/products/${product.handle}`, product.view), SITE_ORIGIN);
  if (!giftCard && product.selectedVariantId) selectedUrl.searchParams.set("variant", product.selectedVariantId);
  const productUrl = selectedUrl.pathname + selectedUrl.search;
  const images = shoppingImages(product).slice(0, 3);
  const image = images[0];
  const slides = images.map((entry, index) => {
    const image = responsiveImage(entry, { alt: imageAltText(entry, product.title, index, locale), width: 640, sizes: "(max-width: 700px) 50vw, 25vw", loading: priority && index === 0 ? undefined : "lazy", priority: priority && index === 0 });
    // Opacity-hidden images still download. Templates keep alternate card
    // photos inert until the shopper hovers or uses the carousel controls.
    return `<span class="product-slide${isProductShot(entry) ? " product-shot" : ""}${index === 0 ? " is-active" : ""}" data-card-slide aria-hidden="${index === 0 ? "false" : "true"}">${index ? `<template data-card-image>${image}</template>` : image}</span>`;
  }).join("");
  if (giftCard) {
    return `<article class="product-card"><div class="product-media"><a class="product-slides" href="${escapeHtml(productUrl)}" aria-label="${escapeHtml(product.title)}">${slides}</a></div><div class="product-card-copy"><div><h3><a href="${escapeHtml(productUrl)}">${escapeHtml(product.title)}</a></h3>${renderCardHighlights(product, translator(locale), escapeHtml)}</div><p>${priceRange(product.variants, currency, includeCurrency)}</p></div></article>`;
  }
  const hasCarousel = images.length > 1;
  const carouselControls = hasCarousel ? `<button class="product-carousel-control product-carousel-control--previous" type="button" aria-label="${t("Previous image", "Forrige bilde", "Vorheriges Bild", "Image précédente")}" data-card-previous><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"></path></svg></button><button class="product-carousel-control product-carousel-control--next" type="button" aria-label="${t("Next image", "Neste bilde", "Nächstes Bild", "Image suivante")}" data-card-next><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"></path></svg></button>` : "";
  const hasSize = (product.variants || []).some((variant) => (variant.options || []).some((option) => option.name.toLowerCase().includes("size")));
  const actionLabel = hasSize ? t("Choose", "Velg", "Wählen", "Choisir") : t("Add", "Legg til", "Hinzufügen", "Ajouter");
  const modalProduct = {
    id: product.id,
    handle: product.handle,
    url: productUrl,
    title: product.title,
    image: imageUrl(image, 960),
    images: images.map((entry) => imageUrl(entry, 960)),
    imageAlt: imageAltText(image, product.title, 0, locale),
    imageAlts: images.map((entry, index) => imageAltText(entry, product.title, index, locale)),
    currency,
    selectedVariantId: product.selectedVariantId,
    variants: (product.variants || []).map((variant) => ({
      id: variant.id,
      price: Number(variant.price),
      halfSize: isFootwearProduct(product) && isHalfSize(variant),
      available: variant.available !== false && (variant.inventoryQuantity === undefined || Number(variant.inventoryQuantity) > 0),
      label: variant.options?.find((option) => option.name.toLowerCase().includes("size"))?.value || variant.options?.map((option) => option.value).join(" / ") || t("One size", "Én størrelse", "Einheitsgröße", "Taille unique"),
    })),
  };
  const productJson = JSON.stringify(modalProduct).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
  return `<article class="product-card"><div class="product-media" data-card-carousel><a class="product-slides" href="${escapeHtml(productUrl)}" aria-label="${escapeHtml(product.title)}">${slides}</a>${carouselControls}<button class="card-quick-add" type="button" aria-label="${actionLabel} ${escapeHtml(product.title)}" data-card-quick-add><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z"></path><path d="M9 8V6a3 3 0 0 1 6 0v2"></path><path d="M12 11v6M9 14h6"></path></svg><span>${actionLabel}</span></button></div><div class="product-card-copy"><div>${limitedFlag(product)}<h3><a href="${escapeHtml(productUrl)}">${escapeHtml(product.title)}</a></h3>${renderCardHighlights(product, translator(locale), escapeHtml)}</div><p>${priceRange(product.variants, currency, includeCurrency)}</p></div>${colors ? cardColors(colors.store, product, colors.availability, t) : ""}<script type="application/json" data-card-product>${productJson}</script></article>`;
}

function productGrid(products, currency, limit, { className = "", includeCurrency = true, priorityCards = 2, locale = "", colors = null } = {}) {
  const entries = typeof limit === "number" ? products.slice(0, limit) : products;
  if (!entries.length) return `<p class="empty-state">${translator(locale)("No published products are available yet.", "Ingen produkter er publisert ennå.", "Es sind noch keine veröffentlichten Produkte verfügbar.")}</p>`;
  return `<div class="product-grid${className ? ` ${className}` : ""}">${entries.map((item, index) => productCard(item, currency, index < priorityCards, includeCurrency, locale, colors)).join("")}</div>`;
}

function findCollection(store, needles) {
  return publishedCollections(store).find((item) => needles.some((needle) => item.handle.includes(needle) || item.title.toLowerCase().includes(needle)));
}

const optionCollator = new Intl.Collator(undefined, { numeric: true });
const isHalfSize = (variant) => /^\d+(?:[.,]5|½)$/.test(String(sizeValue(variant)).trim());
function hideSoldOutHalfSizes(product, availability) {
  if (!isFootwearProduct(product)) return product;
  return { ...product, variants: (product.variants || []).filter((variant) => !isHalfSize(variant) || availability[variant.id] !== false) };
}

function facetValues(products, optionName) {
  return [...new Set(products.flatMap((product) => (product.variants || []).flatMap((variant) => variant.options || []))
    .filter((option) => option.name.toLowerCase().includes(optionName))
    .map((option) => option.value).filter(Boolean))]
    .sort(optionCollator.compare);
}

const COLOR_SWATCHES = {
  beige: "#ead8ab", black: "#000000", blue: "#0d5dcc", brown: "#955731",
  gray: "#8e8e8e", grey: "#8e8e8e", green: "#08a73d", navy: "#30238f",
  olive: "#6f7040", orange: "#ff8200", pink: "#f6b8c6", turquoise: "#43a9aa",
  white: "#ffffff",
  // Norwegian labels, because a swatch is matched on the displayed colour name.
  svart: "#000000", blå: "#0d5dcc", brun: "#955731", grå: "#8e8e8e", grønn: "#08a73d",
  marineblå: "#30238f", oliven: "#6f7040", olivengrønn: "#6f7040", oransje: "#ff8200",
  rosa: "#f6b8c6", turkis: "#43a9aa", hvit: "#ffffff", sølv: "#c0c0c0", gul: "#f5c542",
};
// Store-wide Google rating under the product name, linking to the review strip further down.
// It always says "Google" so it reads as a rating of New Movements, not of this shoe, and it
// adds no Product rating markup (Google does not allow store reviews as product ratings).
function googleRatingRow(locale = "") {
  const t = translator(locale);
  const rating = new Intl.NumberFormat(intlLocale(locale, "en-US"), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(GOOGLE_REVIEW_RATING);
  const label = t(`Rated ${rating} out of 5 in ${GOOGLE_REVIEW_COUNT} Google reviews of New Movements. Go to reviews.`, `Vurdert til ${rating} av 5 i ${GOOGLE_REVIEW_COUNT} Google-anmeldelser av New Movements. Gå til anmeldelsene.`, `Mit ${rating} von 5 bewertet in ${GOOGLE_REVIEW_COUNT} Google-Bewertungen von New Movements. Zu den Bewertungen.`, `Noté ${rating} sur 5 dans ${GOOGLE_REVIEW_COUNT} avis Google sur New Movements. Voir les avis.`);
  return `<a class="product-rating" href="#reviews" aria-label="${label}"><span class="product-rating-stars" aria-hidden="true">★★★★★</span><span aria-hidden="true">${rating} · ${GOOGLE_REVIEW_COUNT} ${t("Google reviews", "Google-anmeldelser", "Google-Bewertungen", "Avis Google")}</span></a>`;
}

// The review excerpts stay in the language the customer wrote them in; everything around
// them is localized. Shown on the homepage and, since 2026-12-07, on every product page; the
// summary names New Movements so the reviews read as store reviews, not product ratings.
function renderReviews(locale = "", view = "") {
  const t = translator(locale);
  // Google reports review age in weeks, so the snapshot keeps year and month only.
  const reviewDate = new Intl.DateTimeFormat(intlLocale(locale, "en-US"), { month: "long", year: "numeric", timeZone: "UTC" });
  const stars = `<span class="review-stars" aria-label="${t("5 out of 5 stars", "5 av 5 stjerner", "5 von 5 Sternen", "5 étoiles sur 5")}"><span aria-hidden="true">★★★★★</span></span>`;
  const cards = reviewsForView(view).map((review) => `<li><a class="review-card" href="${GOOGLE_REVIEWS_URL}" target="_blank" rel="noopener noreferrer external" aria-label="${t(`Read ${escapeHtml(review.name)}’s review and all reviews on Google (opens in a new tab)`, `Les anmeldelsen fra ${escapeHtml(review.name)} og alle anmeldelsene på Google (åpnes i ny fane)`, "Lies die Bewertung von " + (escapeHtml(review.name)) + " und alle Bewertungen auf Google (öffnet in einem neuen Tab)", `Lire l’avis de ${escapeHtml(review.name)} et tous les avis sur Google (s’ouvre dans un nouvel onglet)`)}"><header><div><strong>${escapeHtml(review.name)}</strong><time datetime="${review.date}">${reviewDate.format(new Date(`${review.date}-01T00:00:00Z`))}</time></div><svg class="review-google" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.73-.06-1.42-.19-2.09H12v3.96h5.92c-.26 1.28-1.03 2.37-2.17 3.1v2.58h3.52c2.06-1.9 3.29-4.7 3.29-7.55Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.52-2.58c-.98.66-2.23 1.06-3.76 1.06-2.87 0-5.3-1.94-6.17-4.54H2.2v2.66A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.83 14.28A6.6 6.6 0 0 1 5.48 12c0-.79.14-1.55.35-2.28V7.06H2.2A11 11 0 0 0 1 12c0 1.78.43 3.46 1.2 4.94l3.63-2.66Z"/><path fill="#EA4335" d="M12 5.18c1.62 0 3.07.56 4.21 1.65l3.16-3.16C17.46 1.89 14.97 1 12 1a11 11 0 0 0-9.8 6.06l3.63 2.66C6.7 7.12 9.13 5.18 12 5.18Z"/></svg></header>${stars}<blockquote>${escapeHtml(review.excerpt)}</blockquote></a></li>`).join("");
  return `<section class="review-strip" id="reviews" aria-label="${t("Featured Google reviews", "Utvalgte Google-anmeldelser", "Ausgewählte Google-Bewertungen", "Avis Google à la une")}"><a class="review-summary" href="${GOOGLE_REVIEWS_URL}" target="_blank" rel="noopener noreferrer external" aria-label="${t("Read all New Movements reviews on Google (opens in a new tab)", "Les alle anmeldelsene av New Movements på Google (åpnes i ny fane)", "Lies alle New Movements Bewertungen auf Google (öffnet in einem neuen Tab)", "Lire tous les avis New Movements sur Google (s'ouvre dans un nouvel onglet)")}"><strong>New Movements</strong>${stars}<span>${GOOGLE_REVIEW_COUNT} ${t("Google Reviews", "Google-anmeldelser", "Google Bewertungen", "Avis Google")}</span><small>${t("Read all reviews ↗", "Les alle anmeldelsene ↗", "Alle Bewertungen lesen ↗", "Lire tous les avis ↗")}</small></a><ul class="review-cards" tabindex="0" aria-label="${t("Featured reviews; scroll to see more", "Utvalgte anmeldelser – bla for å se mer", "Ausgewählte Bewertungen; scrolle, um mehr zu sehen", "Avis à la une ; faites défiler pour en voir plus")}">${cards}</ul></section>`;
}

// Homepage: a slim trust strip instead of the full review carousel (Martin, 2026-12-09).
// Rating, two short quotes and a link to the reviews page; product pages keep the full strip.
const HOME_REVIEW_QUOTES = [
  { name: "Ashal Kaya", text: "The shoes are very beautiful and unique. The customer service is outstanding." },
  { name: "Melenie Broyles", text: "Beautiful handmade shoes. Very cool and comfortable." },
];
function renderReviewTeaser(locale = "") {
  const t = translator(locale);
  const rating = new Intl.NumberFormat(intlLocale(locale, "en-US"), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(GOOGLE_REVIEW_RATING);
  const quotes = HOME_REVIEW_QUOTES.map((quote) => `<figure><blockquote lang="en">“${escapeHtml(quote.text)}”</blockquote><figcaption>${escapeHtml(quote.name)}</figcaption></figure>`).join("");
  return `<section class="review-teaser" aria-label="${t("Customer reviews", "Kundeanmeldelser", "Kundenbewertungen", "Avis clients")}"><p class="review-teaser-score"><span class="review-teaser-stars" aria-hidden="true">★★★★★</span><span>${t(`${rating} out of 5 · ${GOOGLE_REVIEW_COUNT} Google reviews`, `${rating} av 5 · ${GOOGLE_REVIEW_COUNT} Google-anmeldelser`, `${rating} von 5 · ${GOOGLE_REVIEW_COUNT} Google-Bewertungen`, `${rating} sur 5 · ${GOOGLE_REVIEW_COUNT} avis Google`)}</span></p><div class="review-teaser-quotes">${quotes}</div><a href="/pages/reviews">${t("Read the reviews", "Les anmeldelsene", "Bewertungen lesen", "Lire les avis")}</a></section>`;
}

// The boots rail: Low Cloud black leads and Cloud Boot grey takes the third card (Martin, 2026-12-18). Cloud Boot
// macchiato would then sit too close to the grey one, so Low Cloud macchiato fills the fifth card. Other models sit
// in between (Martin, 2026-12-16). Later handles fill in when an earlier one is sold out.
const AUTUMN_WINTER_HANDLES = ["low-cloud-black", "space-boot-camel-brown", "cloud-boot-dark-grey", "high-flow-boot-black", "low-cloud-macchiato-brown", "cloud-boot-macchiato-brown", "flow-boot-smooth-black", "space-boot-black", "flow-boot-macchiato-brown", "zipper-boot-black", "space-boot-macchiato-brown", "cloud-boot-black", "cloud-boot-camel-brown", "norwegian-sneaker-leather-forest-green", "norwegian-sneaker-leather-full-black", "norwegian-sneaker-technical-smooth-forest-wool"];
const seasonalProducts = (store) => AUTUMN_WINTER_HANDLES.map((handle) => productByHandle(store, handle)).filter(Boolean);
// The homepage rail under the boots shows the winter sneakers: Allrounder Y and Norwegian Sneaker, alternating (Martin, 2026-12-13).
const WINTER_SNEAKER_PREFIXES = ["allrounder-y-", "norwegian-sneaker-"];
export function winterSneakerProducts(store) {
  const members = collectionProducts(store, collectionByHandle(store, "winter-sneakers"));
  const lines = WINTER_SNEAKER_PREFIXES.map((prefix) => members.filter((product) => product.handle.startsWith(prefix)));
  const longest = Math.max(0, ...lines.map((line) => line.length));
  return Array.from({ length: longest }, (_, index) => lines.map((line) => line[index])).flat().filter(Boolean);
}
// Includes the other colours of each model, so the swatches on the cards only show colours in stock.
export const homeAvailabilityVariants = (store) => {
  const featured = [...seasonalProducts(store), ...winterSneakerProducts(store)];
  return [...new Set([...featured, ...featured.flatMap((product) => colorSiblings(store, product))])].flatMap((product) => product.variants || []);
};

export function renderHomePage(store, context = {}) {
  const t = translator(store?.locale);
  const currency = store.currency || "NOK";
  const stock = context.availability || {};
  const products = spreadModels(seasonalProducts(store).filter((product) => product.variants.some((variant) => stock[variant.id] === true)), productFamily, 3).map((product, index) => {
    const preferredView = index % 2 ? "men" : "women";
    const composed = productView(product, preferredView);
    return composed?.variants.some((variant) => stock[variant.id] === true) ? { ...composed, view: preferredView } : product;
  });
  const winterSneakers = winterSneakerProducts(store).filter((product) => product.variants?.some((variant) => stock[variant.id] === true)).map((product, index) => {
    const preferredView = index % 2 ? "men" : "women";
    const composed = productView(product, preferredView);
    return composed?.variants.some((variant) => stock[variant.id] === true) ? { ...composed, view: preferredView } : product;
  });
  // The homepage tile leads to the winter sneakers (Martin, 2026-12-05); plain sneakers stay in the menu.
  const sneakers = collectionByHandle(store, "winter-sneakers") || collectionByHandle(store, "sneakers") || findCollection(store, ["sneaker"]);
  const loafers = collectionByHandle(store, "loafers-low-tops") || findCollection(store, ["loafer", "low-hiker"]);
  // The season heading follows the language like the rest of the page (Martin, 2026-12-18).
  // Google names the page after its first heading, so that says what the shop sells; the season stays the visible one.
  const homeTitle = t("Women’s & Men’s Shoes", "Dame- og herresko", "Damen- & Herrenschuhe", "Chaussures femme et homme");
  const hero = `<section class="home-hero"><div class="season-hero-copy"><h1 class="sr-only">New Movements – ${homeTitle}</h1><h2>${t("WINTER ARRIVALS", "VINTERNYHETER", "WINTER-NEUHEITEN", "NOUVEAUTÉS D’HIVER")}</h2></div><a class="home-hero-panel home-hero-panel--women" href="/collections/women"><img src="${HOME_HERO_IMAGES[0]}" alt="${t("New Movements brown footwear styled in Oslo", "Brune sko fra New Movements stylet i Oslo", "Braunes Schuhwerk von New Movements in Oslo gestylt", "Chaussures New Movements marron photographiées à Oslo")}" width="1116" height="1626" fetchpriority="high"><span>${t("Explore women's", "Utforsk dame", "Damen entdecken", "Collection femme")}</span></a><a class="home-hero-panel home-hero-panel--men" href="/collections/men"><img src="${HOME_HERO_IMAGES[1]}" alt="${t("Brown New Movements Cloud Boots worn with a grey wool coat on granite steps", "Brune New Movements Cloud Boots med grå ullfrakk på en granittrapp", "Braune New Movements Cloud Boots zu einem grauen Wollmantel auf einer Granittreppe", "Cloud Boots New Movements marron portées avec un manteau en laine gris sur des marches en granit")}" width="1200" height="1749" fetchpriority="high"><span>${t("Explore men's", "Utforsk herre", "Herren entdecken", "Collection homme")}</span></a></section>`;
  const promises = `<section class="promise-grid"><a href="/pages/evensen-story"><strong>${t("Four generations of shoemakers", "Fire generasjoner skomakere", "Vier Generationen von Schuhmachern", "Quatre générations de cordonniers")}</strong><span>${t("Read the Evensen story", "Les historien om Evensen", "Lies die Geschichte der Evensens", "Lire l'histoire des Evensen")}</span></a><a href="/pages/our-philosophy"><strong>${t("Designed in Oslo", "Designet i Oslo", "In Oslo entworfen", "Conçu à Oslo")}</strong><span>${t("Handcrafted in Portugal", "Håndlaget i Portugal", "Handgefertigt in Portugal", "Fabriqué à la main au Portugal")}</span></a><a href="/pages/materials"><strong>${t("First-class materials", "Førsteklasses materialer", "Hochwertige Materialien", "Matériaux haut de gamme")}</strong><span>${t("Built to last, and to be recycled", "Laget for å vare og for å gjenvinnes", "Gemacht, um lange zu halten und recycelt zu werden", "Conçues pour durer, et pour être recyclées")}</span></a></section>`;
  const categoryCards = [[sneakers, sneakers?.handle === "winter-sneakers" ? t("Winter Sneakers", "Vinter Sneakers", "Wintersneaker", "Sneakers d'hiver") : "Sneakers"], [loafers, "Loafers"]].filter(([collection]) => Boolean(collection)).map(([collection, label]) => {
    const product = collectionProducts(store, collection).find((item) => item.images?.[0]);
    const sizes = facetValues(collectionProducts(store, collection), "size").map(Number).filter(Number.isFinite);
    const sizeLabel = sizes.length ? `<small>${t("Sizes", "Størrelse", "Größen", "Pointures")} ${Math.min(...sizes)}–${Math.max(...sizes)}</small>` : "";
    return `<a class="category-card" href="/collections/${escapeHtml(collection.handle)}">${product ? responsiveImage(product.images[0], { alt: product.images[0].alt || label, width: 960, sizes: "(max-width: 900px) 100vw, 50vw", loading: "lazy" }) : ""}<span>${sizeLabel}<strong>${escapeHtml(label)}</strong><em>${t("Explore now", "Utforsk nå", "Jetzt entdecken", "Découvrir")}</em></span></a>`;
  }).join("");
  const community = `<section class="community"><img src="${COMMUNITY_IMAGE}" alt="${t("New Movements Community Center storefront at Steen & Strøm in Oslo", "Fasaden til New Movements Community Center på Steen & Strøm i Oslo", "New Movements Community Center Storefront bei Steen & Strøm in Oslo", "Boutique NM Community Center de New Movements chez Steen & Strøm à Oslo")}" width="1440" height="1000" loading="lazy"><div><p class="eyebrow">NM Community Center</p><h2>${t("Store in Oslo", "Butikk i Oslo", "Store in Oslo", "Boutique à Oslo")}</h2><p>${t("Visit our NM Community Center in Steen & Strøm, the world's oldest department store, to experience our products and be part of the journey towards a circular future.", "Besøk NM Community Center på Steen & Strøm, verdens eldste varehus, for å oppleve produktene våre og bli en del av reisen mot en sirkulær fremtid.", "Besuche unser NM Community Center bei Steen &amp; Strøm, dem ältesten Kaufhaus der Welt, um unsere Produkte zu erleben und Teil der Reise in eine zirkuläre Zukunft zu sein.", "Rendez-vous au NM Community Center, chez Steen & Strøm, le plus ancien grand magasin du monde, pour découvrir nos produits et prendre part au chemin vers un avenir circulaire.")}</p><p>${t("We're looking forward to welcoming you!", "Vi gleder oss til å se deg!", "Wir freuen uns darauf, dich willkommen zu heißen!", "Nous avons hâte de vous accueillir !")}</p><nav><a href="${DIRECTIONS_URL}" rel="external">⌖ ${t("Get directions", "Finn veien", "Route planen", "Itinéraire")}</a><a href="/pages/contact-us">◌ ${t("Get in touch", "Ta kontakt", "Kontakt aufnehmen", "Nous contacter")}</a></nav></div></section>`;
  const body = `${hero}${promises}${products.length ? `<section class="catalog-section"><header class="season-products-header"><div><p class="eyebrow">${t("Autumn / Winter", "Høst / vinter", "Herbst / Winter", "Automne / Hiver")}</p><h2>${t("For colder days", "For kaldere dager", "Für kältere Tage", "Pour les jours plus froids")}</h2></div><a href="/collections/boots">${t("Explore boots", "Se boots", "Boots entdecken", "Découvrir les boots")} <span aria-hidden="true">→</span></a></header>${productGrid(products, currency, 6, { className: "home-product-strip", priorityCards: 0, locale: store?.locale, colors: { store, availability: stock } })}</section>${renderReviewTeaser(store?.locale)}${winterSneakers.length ? `<section class="catalog-section"><header class="season-products-header"><div><h2>${t("Winter sneakers", "Vintersneakers", "Wintersneaker", "Sneakers d’hiver")}</h2></div><a href="/collections/winter-sneakers">${t("See all", "Se alle", "Alle ansehen", "Tout voir")} <span aria-hidden="true">→</span></a></header>${productGrid(winterSneakers, currency, 8, { className: "home-product-strip", priorityCards: 0, locale: store?.locale, colors: { store, availability: stock } })}</section>` : ""}` : `<section class="season-shop-links"><h2>${t("Shoes for every season", "Sko for alle sesonger", "Schuhe für jede Saison", "Des chaussures pour chaque saison")}</h2><a href="/collections/women">${t("Explore women’s shoes", "Se damesko", "Damenschuhe entdecken", "Découvrir les chaussures femme")}</a><a href="/collections/men">${t("Explore men’s shoes", "Se herresko", "Herrenschuhe entdecken", "Découvrir les chaussures homme")}</a></section>${renderReviewTeaser(store?.locale)}`}${community}`; // The Winter Sneakers / Loafers tiles were removed now that the sneakers have their own rail (Martin, 2026-12-13).
  return documentHtml({ title: homeTitle, localizeTitle: false, description: t("Sneakers, boots and loafers for women and men. Designed in Oslo and handcrafted in Portugal, made to last and to be recycled.", "Sneakers, boots og loafers til dame og herre. Designet i Oslo og håndlaget i Portugal, for å vare og for å resirkuleres.", "Sneaker, Boots und Loafer für Damen und Herren. In Oslo entworfen und in Portugal handgefertigt, langlebig und recycelbar.", "Sneakers, boots et mocassins femme et homme. Conçus à Oslo et fabriqués à la main au Portugal, durables et recyclables."), path: "/", body, store, image: HOME_HERO_IMAGES[0] });
}

// The "New arrivals" rails on the story and materials pages (Martin, 2026-12-09): the products in
// new-arrivals.mjs, newest first, topped up from the "new-in" collection in ReAI. No fixed handles,
// so the rail follows what is actually new.
function newArrivalProducts(store, collection) {
  const cutoff = new Date(Date.now() - NEW_ARRIVAL_DAYS * 86400000).toISOString().slice(0, 10);
  const listed = NEW_ARRIVALS.filter((entry) => entry.since >= cutoff).sort((a, b) => b.since.localeCompare(a.since)).map((entry) => productByHandle(store, entry.handle));
  const seen = new Set();
  const products = [...listed, ...collectionProducts(store, collection)].filter((product) => product && !seen.has(product.handle) && seen.add(product.handle));
  return spreadModels(products.length ? products : shopProducts(store), productFamily);
}

export function renderStoryPage(store) {
  const t = translator(store?.locale);
  const copy = copyFor(STORY_PAGE, norwegian.STORY_PAGE, store?.locale, german.STORY_PAGE, french.STORY_PAGE);
  const arrivals = findCollection(store, ["new-arrival", "new"]);
  const products = newArrivalProducts(store, arrivals);
  const storyImage = (src, alt) => `<figure class="story-image"><img src="${src}" alt="${escapeHtml(alt)}" width="672" loading="lazy" decoding="async"></figure>`;
  const story = copy.article(storyImage);
  const rail = `<section class="story-products" aria-labelledby="story-products-title"><header><h2 id="story-products-title">${escapeHtml(copy.railHeading)}</h2><a href="${arrivals ? `/collections/${arrivals.handle}` : "/collections/all"}">${t("View all", "Se alle", "Alle ansehen", "Tout voir")}</a></header>${productGrid(products, store.currency || "NOK", 8, { className: "story-product-rail", includeCurrency: false, priorityCards: 0, locale: store?.locale, colors: { store } })}</section>`;
  return documentHtml({ title: copy.title, localizeTitle: false, description: copy.description, path: "/pages/evensen-story", body: `${story}${rail}`, store, image: products[0]?.images?.[0]?.url || "" });
}

function renderMaterialsPage(store) {
  const t = translator(store?.locale);
  const copy = copyFor(MATERIALS_PAGE, norwegian.MATERIALS_PAGE, store?.locale, german.MATERIALS_PAGE, french.MATERIALS_PAGE);
  const currency = store.currency || "NOK";
  const careCollection = collectionByHandle(store, "shoe-care") || collectionByHandle(store, "shoe-care-1") || findCollection(store, ["shoe care"]);
  const preferredCareHandles = [
    "fiber-protector-impregnering-500ml",
    "organotex-shoe-cleaner",
    "organotex-waterproofing-spray",
    "organotex-leather-wax",
    "norwegian-wool-insole",
  ];
  const preferredCareProducts = preferredCareHandles.map((handle) => productByHandle(store, handle)).filter(Boolean);
  const careProducts = preferredCareProducts.length >= 4 ? preferredCareProducts : collectionProducts(store, careCollection);
  const arrivals = findCollection(store, ["new-arrival", "new"]);
  const arrivalProducts = newArrivalProducts(store, arrivals);
  const guide = copy.guide;
  const careRail = `<section class="story-products materials-products" aria-labelledby="care-products-title"><header><h2 id="care-products-title">${escapeHtml(copy.careHeading)}</h2></header>${productGrid(careProducts, currency, 8, { className: "story-product-rail", includeCurrency: false, priorityCards: 0, locale: store?.locale })}</section>`;
  const arrivalsRail = `<section class="story-products materials-products" aria-labelledby="materials-arrivals-title"><header><h2 id="materials-arrivals-title">${escapeHtml(copy.railHeading)}</h2><a href="${arrivals ? `/collections/${arrivals.handle}` : "/collections/all"}">${t("View all", "Se alle", "Alle ansehen", "Tout voir")}</a></header>${productGrid(arrivalProducts, currency, 8, { className: "story-product-rail", includeCurrency: false, priorityCards: 0, locale: store?.locale, colors: { store } })}</section>`;
  return documentHtml({ title: copy.title, localizeTitle: false, description: copy.description, path: "/pages/materials", body: `${guide}${careRail}${arrivalsRail}`, store, image: "/brand-assets/materials-recycled-rubber.webp" });
}


// The journal keeps its English dates, slugs and images; the Norwegian entry supplies the
// title, summary, alt text, date label and article body.
const journalEntry = (entry, locale) => copyFor(entry, norwegian.JOURNAL_ENTRIES[entry.slug], locale, german.JOURNAL_ENTRIES.find(item => item.slug === entry.slug), french.JOURNAL_ENTRIES.find(item => item.slug === entry.slug));

function renderJournalPage(store) {
  const t = translator(store?.locale);
  const copy = copyFor(JOURNAL_PAGE, norwegian.JOURNAL_PAGE, store?.locale, german.JOURNAL_PAGE, french.JOURNAL_PAGE);
  const cards = JOURNAL_ENTRIES.filter((item) => !item.archived).map((item) => journalEntry(item, store?.locale)).map((entry, index) => `<article class="journal-card journal-card--${index + 1}"><a class="journal-card-media" href="/blogs/news/${entry.slug}"><img src="${entry.image}" alt="${escapeHtml(entry.imageAlt)}" width="${entry.width}" height="${entry.height}" ${index < 3 ? "" : 'loading="lazy" '}decoding="async"></a><div class="journal-card-copy"><h2><a href="/blogs/news/${entry.slug}">${escapeHtml(entry.title)}</a></h2><p class="journal-meta"><time datetime="${entry.isoDate}">${entry.date}</time></p><p>${entry.summary}</p><a class="journal-read-more" href="/blogs/news/${entry.slug}">${t("Read more...", "Les mer ...", "Mehr lesen...", "Lire la suite...")}</a></div></article>`).join("");
  return documentHtml({ title: copy.title, localizeTitle: false, description: copy.description, path: "/blogs/news", store, body: `<section class="journal-page"><header><h1>${escapeHtml(copy.heading)}</h1></header><div class="journal-grid">${cards}</div></section>`, image: JOURNAL_ENTRIES[0].image });
}

function renderJournalArticle(store, source) {
  const t = translator(store?.locale);
  const entry = journalEntry(source, store?.locale);
  const path = `/blogs/news/${entry.slug}`;
  const body = `<article class="journal-article journal-article--${entry.slug}"><header><h1>${escapeHtml(entry.title)}</h1><time datetime="${entry.isoDate}">${entry.date}</time></header><div class="journal-article-content">${entry.copy}</div><footer><a href="/collections/women">${t("Explore women's", "Utforsk dame", "Damen entdecken", "Collection femme")}</a><a href="/collections/men">${t("Explore men's", "Utforsk herre", "Herren entdecken", "Collection homme")}</a><a href="/pages/size-guide">${t("Find your size", "Finn størrelsen din", "Finde deine Größe", "Trouver votre pointure")}</a></footer></article>`;
  return documentHtml({ title: entry.metaTitle, localizeTitle: false, description: entry.summary, path, store, body, type: "article", image: entry.image });
}

function renderUtilityPage(store, path, context = {}) {
  const t = translator(store?.locale);
  if (path === "/cart") return documentHtml({ title: t("Your Shopping Bag", "Handlekurven din", "Dein Warenkorb", "Votre panier"), localizeTitle: false, description: t("Review your New Movements bag and continue to secure checkout.", "Se over handlekurven din og gå videre til sikker betaling.", "Prüfe deinen New Movements Warenkorb und fahre mit dem sicheren Checkout fort.", "Vérifiez votre panier New Movements et passez au paiement sécurisé."), path, store, body: `<header class="collection-header"><h1>${t("Your bag", "Handlekurven din", "Dein Warenkorb", "Votre panier")}</h1></header><section class="cart-layout" data-cart-root><div class="cart-items" data-cart-items></div><aside class="cart-summary"><h2>${t("Order summary", "Ordreoversikt", "Bestellübersicht", "Récapitulatif de la commande")}</h2><p><span>${t("Subtotal", "Delsum", "Zwischensumme", "Sous-total")}</span><strong data-cart-subtotal>${escapeHtml(store.currency || "NOK")} 0</strong></p><p>${escapeHtml(shippingCopy(store).detail)} ${t("Taxes and duties included. Choose your delivery service in checkout.", "Avgifter og toll inkludert. Du velger leveringsmåte i kassen.", "Steuern und Abgaben inbegriffen. Wähle deinen Lieferdienst im Checkout.", "Taxes et droits de douane inclus. Choisissez votre mode de livraison lors du paiement.")}</p><p class="checkout-error" data-checkout-error hidden tabindex="-1"></p><button type="button" data-checkout-start disabled>${t("Secure checkout", "Sikker betaling", "Sicherer Checkout", "Paiement sécurisé")}</button><p class="checkout-reassurance"><a href="/pages/returns">${t("Free returns within 30 days", "Gratis retur innen 30 dager", "Kostenlose Rückgabe innerhalb von 30 Tagen", "Retours gratuits sous 30 jours")}</a></p></aside></section>` });
  if (path === "/search") {
    const view = selectedView(context);
    const query = (context.url?.searchParams.get("q") || "").trim().slice(0, 200);
    const products = query ? searchProducts(catalogProductsForRequest(store.products || [], { ...context, locale: context.locale || store?.locale, collections: store.collections }), query) : [];
    const status = query
      ? t(`${products.length} result${products.length === 1 ? "" : "s"} for “${query}”`, `${products.length} treff for «${query}»`, "" + (products.length) + " Ergebnis" + (products.length === 1 ? "" : "se") + " für „" + (query) + "“", `${products.length} résultat${products.length === 1 ? "" : "s"} pour « ${query} »`)
      : t("Enter a product name, style or material.", "Skriv inn et produktnavn, en stil eller et materiale.", "Gib einen Produktnamen, Style oder ein Material ein.", "Saisissez un nom de produit, un style ou une matière.");
    const searchTitle = view
      ? t(`${view === "women" ? "Women’s" : "Men’s"} Shoe Search`, view === "women" ? "Søk etter damesko" : "Søk etter herresko", (view === "women" ? "Damen" : "Herren") + " Schuhsuche", `Recherche de chaussures ${view === "women" ? "femme" : "homme"}`)
      : t("Search Shoes", "Søk etter sko", "Schuhe suchen", "Rechercher des chaussures");
    return documentHtml({ title: searchTitle, localizeTitle: false, description: t("Search the live New Movements footwear catalog.", "Søk i den oppdaterte skokatalogen til New Movements.", "Durchsuche den Live-Katalog für Schuhwerk von New Movements.", "Recherchez dans le catalogue de chaussures New Movements."), path, store, view,
      body: `<section class="static-page search-page"><h1>${t("Search", "Søk", "Suche", "Rechercher")}</h1>${viewSelector(path, view, { query, locale: store?.locale })}<form class="search-form" role="search" action="/search" method="get" data-search-form><label class="sr-only" for="search-input">${t("Search products", "Søk etter produkter", "Produkte suchen", "Rechercher des produits")}</label><input id="search-input" name="q" type="search" value="${escapeHtml(query)}" maxlength="200" autocomplete="off" placeholder="${t("Search shoes, styles, materials", "Søk etter sko, stiler og materialer", "Schuhe, Styles, Materialien suchen", "Chaussures, styles, matériaux")}">${view ? `<input type="hidden" name="view" value="${view}">` : ""}<button type="submit">${t("Search", "Søk", "Suche", "Rechercher")}</button></form><p class="search-status" data-search-status>${escapeHtml(status)}</p><div data-search-results>${query && products.length ? productGrid(products, store.currency || "NOK", undefined, { locale: store?.locale, colors: { store } }) : ""}</div></section>` });
  }
  if (path === "/order/complete") return documentHtml({ title: t("Thank You for Your Order", "Takk for bestillingen", "Danke für deine Bestellung", "Merci pour votre commande"), localizeTitle: false, description: t("Your New Movements order has been received.", "Vi har mottatt bestillingen din.", "Deine New Movements Bestellung ist eingegangen.", "Votre commande New Movements a bien été reçue."), path, store, body: `<section class="message-page" data-order-complete><p class="eyebrow">${t("Order confirmed", "Ordre bekreftet", "Bestellung bestätigt", "Commande confirmée")}</p><h1>${t("Thank you.", "Takk.", "Danke.", "Merci.")}</h1><p>${t("Your order has been received. Confirmation and delivery details will be sent to the email used at checkout.", "Vi har mottatt bestillingen din. Bekreftelse og leveringsdetaljer sendes til e-postadressen du brukte i kassen.", "Deine Bestellung ist eingegangen. Bestätigung und Lieferdetails werden an die im Checkout verwendete E-Mail-Adresse gesendet.", "Votre commande a bien été reçue. La confirmation et les informations de livraison seront envoyées à l'adresse e-mail utilisée lors du paiement.")}</p><a class="outline-button" href="/collections/all">${t("Continue shopping", "Fortsett å handle", "Weiter einkaufen", "Continuer mes achats")}</a></section>` });
  return null;
}

// Gift cards are bought from this page only. Amount choices show the market price (the
// variant names are NOK labels from ReAI). After payment ReAI emails the code to the buyer.
function renderGiftCardPage(store, product) {
  const t = translator(store?.locale);
  const currency = store?.currency || "NOK";
  const variants = [...(product.variants || [])].filter((item) => Number(item.price) > 0).sort((left, right) => Number(left.price) - Number(right.price));
  const image = product.images?.[0];
  const title = t("Gift card", "Gavekort", "Geschenkkarte", "Carte cadeau");
  // The card shows the NOK 3 000 step by default (Martin, 2026-12-01). Variant names are NOK labels,
  // so the same step resolves to the market's own amount: EUR/USD/CHF/GBP 300, SEK 3 000, and so on.
  const shownVariant = variants.find((item) => (item.options || []).some((option) => /^NOK\s*3\s?000$/i.test(String(option.value).trim()))) || variants[0];
  const choices = variants.map((item) => `<button type="button" class="gift-card-amount" data-variant-choice="${escapeHtml(item.id)}" aria-pressed="false">${escapeHtml(formatMoney(item.price, currency))}</button>`).join("");
  const options = `<option value="">${t("Choose an amount", "Velg beløp", "Betrag wählen", "Choisissez un montant")}</option>${variants.map((item) => `<option value="${escapeHtml(item.id)}" data-price="${escapeHtml(item.price)}" data-label="${escapeHtml(formatMoney(item.price, currency))}" data-available="true">${escapeHtml(formatMoney(item.price, currency))}</option>`).join("")}`;
  const body = `<section class="gift-card-page"><div class="gift-card-media"><div class="gift-card-visual" aria-hidden="true"><span class="gift-card-ribbon gift-card-ribbon--v"></span><span class="gift-card-ribbon gift-card-ribbon--h"></span><svg class="gift-card-bow" viewBox="0 0 120 84" aria-hidden="true"><path class="gift-card-bow-tail" d="M55 44 41 82l9-5 7 7 4-38Z"/><path class="gift-card-bow-tail" d="M65 44 79 82l-9-5-7 7-4-38Z"/><path d="M60 40C44 8 8 4 12 30c3 20 30 18 48 10Z"/><path d="M60 40C76 8 112 4 108 30c-3 20-30 18-48 10Z"/><path class="gift-card-bow-shade" d="M60 40C48 22 26 16 22 28c-2 8 16 14 38 12Z"/><path class="gift-card-bow-shade" d="M60 40C72 22 94 16 98 28c2 8-16 14-38 12Z"/><rect x="51" y="31" width="18" height="18" rx="6"/></svg><span class="gift-card-visual-logo">${brandLogo()}</span><span class="gift-card-visual-label">${title}</span><strong class="gift-card-visual-amount" data-product-price>${escapeHtml(formatMoney(shownVariant?.price ?? 0, currency))}</strong></div></div><div class="gift-card-details"><p class="eyebrow">New Movements</p><h1>${title}</h1><p class="gift-card-intro">${t("Give shoes made to last. Choose an amount and we email the gift card code to you right after payment, ready to pass on.", "Gi bort sko som varer. Velg beløp, så sender vi gavekortkoden til deg på e-post rett etter betaling – klar til å gi videre.", "Verschenke Schuhe, die bleiben. Wähle einen Betrag, und wir senden dir den Geschenkkartencode direkt nach der Zahlung per E-Mail – bereit zum Weitergeben.", "Offrez des chaussures faites pour durer. Choisissez un montant : nous vous envoyons le code de la carte cadeau par e-mail juste après le paiement, prêt à être offert.")}</p><fieldset class="gift-card-amounts"><legend>${t("Amount", "Beløp", "Betrag", "Montant")} · ${escapeHtml(currency)}</legend><div>${choices}</div></fieldset><select class="variant-fallback" aria-label="${t("Gift card amount", "Gavekortbeløp", "Geschenkkartenbetrag", "Montant de la carte cadeau")}" data-product-variant>${options}</select><button type="button" class="gift-card-add" data-add-to-cart data-choose-label="${t("Choose an amount", "Velg beløp", "Betrag wählen", "Choisissez un montant")}" data-id="${escapeHtml(product.id)}" data-handle="${escapeHtml(product.handle)}" data-title="${escapeHtml(title)}" data-url="/pages/gift-cards" data-image="${escapeHtml(image ? imageUrl(image, 480) : "")}" data-image-alt="${escapeHtml(title)}" data-variant="" data-price="" disabled>${t("Choose an amount", "Velg beløp", "Betrag wählen", "Choisissez un montant")}</button><ul class="gift-card-facts"><li>${t("Delivered by email right after payment – no shipping.", "Sendes på e-post rett etter betaling – ingen frakt.", "Versand per E-Mail direkt nach der Zahlung – kein Versand.", "Envoyée par e-mail juste après le paiement – sans livraison.")}</li><li>${t(`Issued in ${escapeHtml(currency)} and redeemed with the code at checkout on newmovements.com.`, `Utstedes i ${escapeHtml(currency)} og brukes med koden i kassen på newmovements.com.`, `Ausgestellt in ${escapeHtml(currency)} und mit dem Code an der Kasse auf newmovements.com einlösbar.`, `Émise en ${escapeHtml(currency)} et utilisable avec le code lors du paiement sur newmovements.com.`)}</li><li><a href="/pages/returns#customer-portal">${t("View your gift cards", "Se gavekortene dine", "Deine Geschenkkarten ansehen", "Voir vos cartes cadeaux")}</a></li><li>${t("Questions about an existing gift card?", "Spørsmål om et gavekort du allerede har?", "Fragen zu einer vorhandenen Geschenkkarte?", "Une question sur une carte cadeau existante ?")} <a href="mailto:store@newmovements.com">store@newmovements.com</a></li></ul></div></section>`;
  return documentHtml({ title: t("Gift Cards", "Gavekort", "Geschenkkarten", "Cartes cadeaux"), localizeTitle: false, description: t("Buy a New Movements gift card online. Choose an amount and receive the code by email right after payment.", "Kjøp et gavekort fra New Movements på nett. Velg beløp og få koden på e-post rett etter betaling.", "Kaufe online eine New Movements Geschenkkarte. Wähle einen Betrag und erhalte den Code direkt nach der Zahlung per E-Mail.", "Achetez une carte cadeau New Movements en ligne. Choisissez un montant et recevez le code par e-mail juste après le paiement."), path: "/pages/gift-cards", body, store, image: image?.url || "" });
}

// Newsletter signup with the 5% welcome discount (code CC, sent by ReAI's welcome email) and optional
// Men's / Women's / Both topic choice mapped to ReAI email marketing lists (`men`, `women`). Shared by
// the footer, the Join page and the welcome pop-up; the browser script binds every [data-newsletter-form].
const newsletterForm = (t, id = "newsletter-email", { button = t("Sign up", "Meld deg på", "Anmelden", "S'inscrire"), interest = true } = {}) => `<form data-newsletter-form data-turnstile="${TURNSTILE_SITE_KEY}" data-turnstile-action="newsletter" action="/reai/newsletter/subscribe" method="post"><input type="hidden" name="consent" value="true"><input type="hidden" name="welcomeDiscount" value="true">${interest ? `<fieldset class="newsletter-interest"><legend class="sr-only">${t("I am interested in", "Jeg er interessert i", "Ich interessiere mich für", "Je m'intéresse aux modèles")}</legend>${[["men", t("Men's", "Herre", "Herren", "Homme")], ["women", t("Women's", "Dame", "Damen", "Femme")], ["men,women", t("Both", "Begge", "Beides", "Les deux")]].map(([value, label]) => `<label><input type="radio" name="lists" value="${value}"><span>${label}</span></label>`).join("")}</fieldset>` : ""}<label class="sr-only" for="${id}">${t("Email address", "E-postadresse", "E-Mail-Adresse", "Adresse e-mail")}</label><div><input id="${id}" name="email" type="email" autocomplete="email" maxlength="254" placeholder="${t("Email address", "E-postadresse", "E-Mail-Adresse", "Adresse e-mail")}" required><button type="submit" data-label="${button}">${button}</button></div><p class="newsletter-consent">${t("By signing up, you agree to receive emails from New Movements. You can unsubscribe at any time.", "Når du melder deg på, samtykker du til å motta e-post fra New Movements. Du kan melde deg av når som helst.", "Mit deiner Anmeldung erklärst du dich damit einverstanden, E-Mails von New Movements zu erhalten. Du kannst dich jederzeit abmelden.", "En vous inscrivant, vous acceptez de recevoir des e-mails de New Movements. Vous pouvez vous désinscrire à tout moment.")} <a href="/policies/privacy-policy">${t("Privacy policy", "Personvernerklæring", "Datenschutzerklärung", "Politique de confidentialité")}</a></p><p data-newsletter-status role="status" hidden></p></form>`;
// Welcome-offer pop-up (Martin, 2026-12-07): a small card in the bottom-right corner, not a
// wall. store.js shows it once the cookie choice is made, after 12 seconds or half a page of
// scrolling, and keeps it away for 30 days after it is closed or for good after a signup.
// The Join page already carries the same form, so it never shows there.
const newsletterPopup = (t) => `<aside class="nm-popup" data-newsletter-popup role="dialog" aria-modal="false" aria-labelledby="nm-popup-title" hidden><button type="button" class="nm-popup-close" data-popup-close aria-label="${t("Close", "Lukk", "Schließen", "Fermer")}"><span aria-hidden="true">×</span></button><p id="nm-popup-title" class="nm-popup-title">${t("5% off your first order", "5 % rabatt på din første bestilling", "5 % Rabatt auf deine erste Bestellung", "5 % de réduction sur votre première commande")}</p><p class="nm-popup-text">${t("Join the newsletter for the first word on new releases and events.", "Meld deg på nyhetsbrevet og bli først ute med nye slipp og arrangementer.", "Melde dich für den Newsletter an und erfahre als Erstes von neuen Releases und Events.", "Inscrivez-vous à la newsletter pour être informé(e) en avant-première des nouveautés et des événements.")}</p>${newsletterForm(t, "popup-email", { button: t("Subscribe", "Meld deg på", "Abonnieren", "S'abonner"), interest: true })}</aside>`;

// Christmas offer card (Martin, 2026-12-18): while DHL Express is free, the corner card the paused
// newsletter offer uses tells every customer what they get through 21 December, the last order day
// before Christmas everywhere. Norway also hears about the spray; other countries about taxes included.
// Each line follows its own offer, and the card goes away when free DHL ends.
export function christmasOfferPopup(store, now = Date.now()) {
  if (now >= Date.parse(CHRISTMAS_DHL_DEADLINE)) return "";
  const t = translator(store?.locale);
  const norway = (store?.customer?.countryCode || store?.countryCode || "NO") === "NO";
  const market = store?.markets?.find((item) => item.handle === store?.marketHandle);
  const dhl = (market?.shippingMethods || []).filter((method) => method.carrier === "dhl" && (!norway || !method.countries?.length || method.countries.includes("NO")));
  const dhlFree = dhl.length > 0 && dhl.every((method) => Number(method.amount) === 0 && (method.amountAboveWeight == null || Number(method.amountAboveWeight) === 0));
  if (!dhlFree) return "";
  const lines = [
    t("DHL Express, delivered to your door before Christmas Eve", "DHL Express, levert på døren før julaften", "DHL Express, vor Heiligabend bis an die Haustür", "DHL Express, livré à votre porte avant le réveillon"),
    norway && giftOfferActive(store?.currency || "NOK", now) ? t("Waterproofing spray with every pair of shoes", "Impregneringsspray med hvert par sko", "Imprägnierspray zu jedem Paar Schuhe", "Spray imperméabilisant avec chaque paire") : "",
    norway ? "" : t("Taxes & duties included", "Avgifter og toll inkludert", "Steuern & Zoll inklusive", "Taxes et droits de douane inclus"),
    now < Date.parse(CHRISTMAS_EVE_ENDS) ? t("Returns & exchanges until 31 January", "Retur og bytte til 31. januar", "Rückgabe & Umtausch bis 31. Januar", "Retours et échanges jusqu’au 31 janvier") : "",
  ].filter(Boolean);
  // 21 December is the last order day before Christmas at home and abroad (Martin, 2026-12-18).
  const eyebrow = t("Order by 21 December", "Bestill innen 21. desember", "Bis 21. Dezember bestellen", "Commandez d’ici le 21 décembre");
  return `<aside class="nm-popup nm-offer-popup" data-offer-popup role="dialog" aria-modal="false" aria-labelledby="nm-offer-title" hidden><button type="button" class="nm-popup-close" data-popup-close aria-label="${t("Close", "Lukk", "Schließen", "Fermer")}"><span aria-hidden="true">×</span></button><p class="nm-offer-eyebrow">${escapeHtml(eyebrow)}</p><p id="nm-offer-title" class="nm-popup-title">${t("Free Christmas perks", "Gratis julefordeler hos oss", "Kostenlose Weihnachtsvorteile", "Nos avantages de Noël offerts")}</p><ul class="nm-offer-list">${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul><div class="nm-offer-actions"><a href="/collections/women">${t("Shop women", "Handle dame", "Damen shoppen", "Femme")}</a><a href="/collections/men">${t("Shop men", "Handle herre", "Herren shoppen", "Homme")}</a></div></aside>`;
}

// Join page (Martin, 2026-12-05): a signup box with the 5% welcome offer sits below the
// introduction and the store/career links.
const joinSignup = (t) => `<section class="newsletter join-signup" aria-labelledby="join-signup-heading"><h2 id="join-signup-heading">${t("Get 5% off your first purchase", "Få 5 % rabatt på ditt første kjøp", "5 % Rabatt auf deinen ersten Einkauf", "Profitez de 5 % de réduction sur votre premier achat")}</h2><p>${t("Sign up for our newsletter and get news about drops, products, our recycling programme and events.", "Meld deg på nyhetsbrevet vårt og få nyheter om slipp, produkter, resirkuleringsprogrammet og arrangementer.", "Melde dich für unseren Newsletter an und erhalte Neuigkeiten zu Drops, Produkten, unserem Recyclingprogramm und Events.", "Inscrivez-vous à notre newsletter pour suivre nos sorties, nos produits, notre programme de recyclage et nos événements.")}</p>${newsletterForm(t, "join-newsletter-email")}</section>`;

function renderContentPage(store, handle, page) {
  if (handle === '/policies/shipping-policy') {
    const lead = shippingCopy(store).detail;
    const t = translator(store?.locale);
    // While DHL Express is free in every market, the policy says so until the campaign ends (Martin, 2026-12-18).
    const dhl = (store?.markets || []).flatMap((market) => market.shippingMethods || []).filter((method) => method.carrier === "dhl");
    const dhlFree = dhl.length > 0 && dhl.every((method) => Number(method.amount) === 0 && (method.amountAboveWeight == null || Number(method.amountAboveWeight) === 0));
    const price = dhlFree && Date.now() < Date.parse(CHRISTMAS_DHL_DEADLINE)
      ? t("Until 21 December, DHL Express is free to every country, Norway included.", "Frem til 21. desember er DHL Express gratis til alle land, også Norge.", "Bis zum 21. Dezember ist DHL Express in alle Länder kostenlos, auch nach Norwegen.", "Jusqu’au 21 décembre, DHL Express est offert vers tous les pays, Norvège comprise.")
      : t("Shipping rates and free delivery thresholds vary by destination.", "Fraktprisen og grensen for gratis frakt avhenger av leveringslandet.", "Die Versandkosten und der Mindestbestellwert für kostenlosen Versand hängen vom Lieferland ab.", "Les frais de livraison et le seuil de livraison gratuite varient selon le pays de destination.");
    page = { ...page, copy: `<p class="policy-lead">${escapeHtml(lead)}</p>${page.copy.replace("%DHL_PRICE%", price)}` };
  }
  const t = translator(store?.locale);
  const philosophy = handle === "/pages/our-philosophy";
  const recycle = handle === "/pages/recycle";
  // The philosophy page breaks after its introduction, which ends at the first heading
  // in every language.
  const introEnd = philosophy ? page.copy.indexOf("<h2>") : -1;
  const intro = introEnd > -1 ? page.copy.slice(0, introEnd) : page.copy;
  const remainder = introEnd > -1 ? page.copy.slice(introEnd) : "";
  const body = philosophy
    ? `<section class="static-page static-page--about"><div class="static-reading"><p class="eyebrow">${t("About", "Om oss", "Über uns", "À propos")}</p><h1>${t("About", "Om oss", "Über uns", "À propos")}</h1><div class="static-copy static-copy--intro">${intro}</div><figure class="static-feature-image"><img src="/brand-assets/about-history.jpg" alt="${t("New Movements history and community", "New Movements’ historie og fellesskap", "Geschichte und Community von New Movements", "Histoire et communauté New Movements")}" width="1200" loading="lazy" decoding="async"></figure><div class="static-copy">${remainder}</div></div></section>`
    : recycle
      ? `<section class="static-page static-page--recycle"><div class="static-reading static-reading--recycle"><h1>${page.heading}</h1><p class="recycle-cta"><a class="returns-primary-btn" href="/pages/recycle/register">${t("Recycle your shoes", "Resirkuler skoene dine", "Recycle deine Schuhe", "Recyclez vos chaussures")}</a></p><div class="static-copy">${page.copy}</div></div></section>`
      : handle === "/pages/join"
        ? `<section class="static-page static-page--join"><p class="eyebrow">${page.eyebrow}</p><h1>${page.heading}</h1><div class="static-copy">${page.copy}</div>${joinSignup(t)}</section>`
        : `<section class="static-page${handle === "/pages/contact-us" ? " static-page--contact" : ""}"><p class="eyebrow">${page.eyebrow}</p><h1>${page.heading}</h1><div class="static-copy">${page.copy}</div></section>`;
  return documentHtml({ title: page.title, localizeTitle: false, description: page.description || stripHtml(page.copy), path: handle, store, body });
}

function renderReturnsPage(store, page) {
  const t = translator(store?.locale);
  const body = `<section class="static-page returns-page">
    <div class="returns-intro">
      ${page.eyebrow ? `<p class="eyebrow">${page.eyebrow}</p>` : ""}
      <h1>${page.heading}</h1>
      <div class="static-copy">${page.copy}</div>
    </div>
    <div class="returns-portal" id="customer-portal" data-returns-portal>
      <section class="returns-auth-card" data-returns-auth aria-labelledby="returns-auth-heading">
        <h2 id="returns-auth-heading">${t("What can we help with?", "Hva gjelder det?", "Wobei können wir helfen?", "Que pouvons-nous faire pour vous ?")}</h2>
        <div class="returns-choice" role="group" aria-labelledby="returns-auth-heading">
          <button type="button" data-returns-choice="online" aria-pressed="true">${t("Bought online", "Kjøpt på nett", "Online gekauft", "Acheté en ligne")}</button>
          <button type="button" data-returns-choice="store" aria-pressed="false">${t("Bought in store", "Kjøpt i butikken", "Im Laden gekauft", "Acheté en boutique")}</button>
          <button type="button" data-returns-choice="recycle" aria-pressed="false">${t("Recycle shoes", "Resirkulere sko", "Schuhe recyceln", "Recycler des chaussures")}</button>
        </div>
        <div class="returns-choice-panel" data-returns-choice-panel="online">
        <form class="returns-auth-form" data-returns-link-form>
          <p class="returns-auth-lead">${t("Enter your email and we’ll send you a sign-in link. It gives you everything: orders, returns, gift cards and discount codes.", "Skriv inn e-postadressen din, så sender vi deg en innloggingslenke. Den gir deg alt: bestillinger, retur, gavekort og rabattkoder.", "Gib deine E-Mail-Adresse ein, und wir senden dir einen Anmeldelink. Damit siehst du alles: Bestellungen, Rücksendungen, Geschenkkarten und Rabattcodes.", "Saisissez votre adresse e-mail et nous vous enverrons un lien de connexion. Il vous donne accès à tout : commandes, retours, cartes cadeaux et codes de réduction.")}</p>
          <label>
            <span>${t("Email address", "E-postadresse", "E-Mail-Adresse", "Adresse e-mail")}</span>
            <input type="email" name="email" autocomplete="email" maxlength="254" required>
          </label>
          <button type="submit" class="returns-primary-btn">${t("Send sign-in link", "Send innloggingslenke", "Anmeldelink senden", "Envoyer le lien de connexion")}</button>
          <button type="button" class="returns-mode-toggle" data-returns-show-order>${t("Have your order number? Sign in with it to return or exchange", "Har du ordrenummeret? Logg inn med det for retur og bytte", "Bestellnummer zur Hand? Damit anmelden für Rückgabe und Umtausch", "Vous avez votre numéro de commande ? Connectez-vous avec pour un retour ou un échange")}</button>
        </form>
        <form class="returns-auth-form" data-returns-order-form hidden>
          <p class="returns-auth-lead">${t("Enter the email address and order number from your order confirmation.", "Skriv inn e-postadressen og ordrenummeret fra ordrebekreftelsen.", "Gib die E-Mail-Adresse und Bestellnummer aus deiner Bestellbestätigung ein.", "Saisissez l'adresse e-mail et le numéro de commande indiqués dans votre confirmation de commande.")}</p>
          <label>
            <span>${t("Email address", "E-postadresse", "E-Mail-Adresse", "Adresse e-mail")}</span>
            <input type="email" name="email" autocomplete="email" maxlength="254" required>
          </label>
          <label>
            <span>${t("Order number", "Ordrenummer", "Bestellnummer", "Numéro de commande")}</span>
            <input type="text" name="orderNumber" autocomplete="off" maxlength="64" placeholder="${t("e.g. #1042", "f.eks. #1042", "z. B. #1042", "ex. #1042")}" required>
          </label>
          <button type="submit" class="returns-primary-btn">${t("Continue", "Fortsett", "Weiter", "Continuer")}</button>
          <button type="button" class="returns-mode-toggle" data-returns-show-link>${t("Sign in with an email link instead (shows gift cards and discount codes too)", "Logg inn med lenke på e-post i stedet (viser også gavekort og rabattkoder)", "Stattdessen mit E-Mail-Link anmelden (zeigt auch Geschenkkarten und Rabattcodes)", "Se connecter plutôt avec un lien par e-mail (affiche aussi cartes cadeaux et codes de réduction)")}</button>
        </form>
        <p class="returns-auth-status" data-returns-auth-status role="status" aria-live="polite" hidden></p>
        </div>
        <div class="returns-choice-panel" data-returns-choice-panel="store" hidden>
          <p>${t("You don’t need to sign in. Bring the shoes and your receipt to NM Community Center at Steen & Strøm in Oslo and we’ll sort out the return or exchange there.", "Du trenger ikke logge inn. Ta med skoene og kvitteringen til NM Community Center på Steen & Strøm i Oslo, så ordner vi retur eller bytte der.", "Du musst dich nicht anmelden. Bring die Schuhe und den Kassenbon ins NM Community Center bei Steen & Strøm in Oslo, dort kümmern wir uns um Rückgabe oder Umtausch.", "Pas besoin de vous connecter. Apportez les chaussures et votre ticket de caisse au NM Community Center chez Steen & Strøm à Oslo, et nous nous occupons du retour ou de l’échange sur place.")}</p>
          <p>${t("Can’t come by? Email the receipt number or a photo of the receipt to <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a> and we’ll help you.", "Kan du ikke komme innom? Send kvitteringsnummeret eller et bilde av kvitteringen til <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a>, så hjelper vi deg.", "Du kannst nicht vorbeikommen? Schick die Bonnummer oder ein Foto des Kassenbons an <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a>, und wir helfen dir.", "Vous ne pouvez pas passer ? Envoyez le numéro du ticket ou une photo à <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a> et nous vous aiderons.")}</p>
        </div>
        <div class="returns-choice-panel" data-returns-choice-panel="recycle" hidden>
          <p>${t("Worn out your New Movements shoes? Send them back for free, wherever you live. Each pair gives you 20% off new shoes, up to 100%. You don’t need to sign in to register.", "Har du slitt ut New Movements-skoene? Send dem gratis tilbake, uansett hvor du bor. Hvert par gir deg 20 % rabatt på nye sko, opptil 100 %. Du trenger ikke logge inn for å registrere.", "Deine New Movements-Schuhe sind durchgelaufen? Schick sie kostenlos zurück, egal wo du wohnst. Jedes Paar gibt dir 20 % Rabatt auf neue Schuhe, bis zu 100 %. Zum Registrieren musst du dich nicht anmelden.", "Vos New Movements sont usées ? Renvoyez-les gratuitement, où que vous habitiez. Chaque paire vous donne 20 % de réduction sur des chaussures neuves, jusqu’à 100 %. Pas besoin de vous connecter pour les enregistrer.")}</p>
          <a class="returns-primary-btn" href="${store?.pathPrefix || ""}/pages/recycle/register">${t("Register your shoes", "Registrer skoene", "Schuhe registrieren", "Enregistrer vos chaussures")}</a>
          <button type="button" class="returns-mode-toggle" data-returns-choice-go="online">${t("Already sent shoes? Sign in to follow the status and find your discount code", "Har du allerede sendt sko? Logg inn for å følge status og finne rabattkoden", "Schon Schuhe geschickt? Melde dich an, um den Status und deinen Rabattcode zu sehen", "Chaussures déjà envoyées ? Connectez-vous pour suivre le statut et trouver votre code")}</button>
        </div>
        <noscript><p class="returns-auth-status is-error">${t("JavaScript is required to submit a return online. You can also write to store@newmovements.com with your order number.", "JavaScript kreves for å registrere retur på nett. Du kan også skrive til store@newmovements.com med ordrenummeret ditt.", "Für Online-Rückgaben ist JavaScript erforderlich. Du kannst auch an store@newmovements.com schreiben.", "JavaScript est requis pour effectuer un retour en ligne. Vous pouvez aussi écrire à store@newmovements.com en indiquant votre numéro de commande.")}</p></noscript>
      </section>
      <aside class="returns-terms" data-returns-terms>
        <h2 class="returns-section-heading">${t("Returns and exchanges", "Retur og bytte", "Rückgabe und Umtausch", "Retours et échanges")}</h2>
        <p>${t("Free returns within 30 days and free exchanges. Try your shoes indoors and keep them in new condition with the original packaging until you are sure about the size. Norwegian orders get a PostNord QR code right away, no printer needed.", "Gratis retur innen 30 dager og gratis bytte. Prøv skoene innendørs, og behold dem i ny stand med originalemballasjen til du er sikker på størrelsen. Norske bestillinger får en PostNord QR-kode med én gang, uten behov for skriver.", "Kostenlose Rückgabe innerhalb von 30 Tagen und kostenloser Umtausch. Probiere die Schuhe drinnen an und lass sie mit der Originalverpackung im Neuzustand, bis du dir mit der Größe sicher bist. Norwegische Bestellungen bekommen sofort einen PostNord-QR-Code, ohne Drucker.", "Retours gratuits sous 30 jours et échanges gratuits. Essayez vos chaussures à l’intérieur et gardez-les à l’état neuf, dans leur emballage d’origine, jusqu’à être sûr de la pointure. Les commandes norvégiennes reçoivent tout de suite un code QR PostNord, sans imprimante.")}</p>
        <p><a href="${store?.pathPrefix || ""}/policies/refund-policy">${t("Read the refund policy →", "Les returvilkårene →", "Rückgaberichtlinie lesen →", "Lire la politique de retour →")}</a></p>
      </aside>
      <section class="returns-signed-in" data-returns-signed-in hidden aria-label="${t("Your account", "Din konto", "Dein Konto", "Votre compte")}">
        <div class="returns-signed-in-bar">
          <div>
            <p class="returns-signed-in-label">${t("Signed in as", "Logget inn som", "Angemeldet als", "Connecté(e) en tant que")}</p>
            <strong data-returns-customer-email></strong>
          </div>
          <button type="button" class="returns-ghost-btn" data-returns-logout>${t("Sign out", "Logg ut", "Abmelden", "Se déconnecter")}</button>
        </div>
        <section class="returns-overview" data-overview aria-label="${t("Overview", "Oversikt", "Überblick", "Aperçu")}" hidden></section>
        <section class="returns-orders-section" aria-labelledby="returns-orders-heading">
          <h2 id="returns-orders-heading" class="returns-section-heading">${t("Your orders", "Bestillingene dine", "Deine Bestellungen", "Vos commandes")}</h2>
        <div class="returns-orders" data-returns-orders></div>
        </section>
        <section class="returns-gifts returns-recycling" data-recycling aria-labelledby="returns-recycling-heading">
          <h2 id="returns-recycling-heading" class="returns-section-heading">${t("Discount codes and recycling", "Rabattkoder og resirkulering", "Rabattcodes und Recycling", "Codes de réduction et recyclage")}</h2>
          <p class="returns-gift-status" data-recycling-status role="status" hidden></p>
          <div class="returns-orders" data-recycling-list></div>
          <a class="returns-ghost-btn" href="${store?.pathPrefix || ""}/pages/recycle/register" data-recycling-new hidden>${t("Recycle a pair", "Resirkuler et par", "Ein Paar recyceln", "Recycler une paire")}</a>
        </section>
        <section class="returns-gifts" data-gifts data-gifts-site-key="${TURNSTILE_SITE_KEY}" aria-labelledby="returns-gifts-heading">
          <h2 id="returns-gifts-heading" class="returns-section-heading">${t("Your gift cards", "Gavekortene dine", "Deine Geschenkkarten", "Vos cartes cadeaux")}</h2>
          <p class="returns-gift-status" data-gifts-status role="status" hidden></p>
          <div class="returns-orders" data-gifts-list></div>
          <button type="button" class="returns-ghost-btn" data-gifts-login hidden>${t("Send me a sign-in link", "Send meg en innloggingslenke", "Anmeldelink senden", "M'envoyer un lien de connexion")}</button>
          <button type="button" class="returns-ghost-btn" data-gifts-more hidden></button>
        </section>
      </section>
    </div>
  </section><script type="module" src="${RETURNS_SCRIPT}"></script>`;
  return documentHtml({ title: page.title, localizeTitle: false, description: stripHtml(page.copy), path: "/pages/returns", store, body });
}


// Reviews page (Martin, 2026-12-08), linked from the main menu: the Google rating, a short stat
// band and every review excerpt from reviews.mjs. Excerpts stay in the language they were written in.
function renderReviewsPage(store) {
  const locale = store?.locale;
  const t = translator(locale);
  const rating = new Intl.NumberFormat(intlLocale(locale, "en-US"), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(GOOGLE_REVIEW_RATING);
  const reviewDate = new Intl.DateTimeFormat(intlLocale(locale, "en-US"), { month: "long", year: "numeric", timeZone: "UTC" });
  const stars = `<span class="review-stars" aria-label="${t("5 out of 5 stars", "5 av 5 stjerner", "5 von 5 Sternen", "5 étoiles sur 5")}"><span aria-hidden="true">★★★★★</span></span>`;
  const items = reviewsForView("").map((review) => `<li class="reviews-item"><header><strong>${escapeHtml(review.name)}</strong><span>${t("Google review", "Google-anmeldelse", "Google-Bewertung", "Avis Google")}</span></header>${stars}<blockquote>${escapeHtml(review.excerpt)}</blockquote><time datetime="${review.date}">${reviewDate.format(new Date(`${review.date}-01T00:00:00Z`))}</time></li>`).join("");
  const allReviews = `<a class="outline-button" href="${GOOGLE_REVIEWS_URL}" target="_blank" rel="noopener noreferrer external">${t(`Read all ${GOOGLE_REVIEW_COUNT} reviews on Google ↗`, `Les alle ${GOOGLE_REVIEW_COUNT} anmeldelsene på Google ↗`, `Alle ${GOOGLE_REVIEW_COUNT} Bewertungen auf Google lesen ↗`, `Lire les ${GOOGLE_REVIEW_COUNT} avis sur Google ↗`)}</a>`;
  const body = `<section class="reviews-page"><header class="reviews-hero"><p class="eyebrow">${t("Reviews", "Anmeldelser", "Bewertungen", "Avis")}</p><h1>${t("What our customers say", "Hva kundene våre sier", "Was unsere Kundinnen und Kunden sagen", "Ce que disent nos clients")}</h1><p>${t("Real reviews from customers who have visited our store in Oslo or shopped online, collected on Google.", "Ekte anmeldelser fra kunder som har besøkt butikken vår i Oslo eller handlet på nett, samlet på Google.", "Echte Bewertungen von Kundinnen und Kunden, die unseren Store in Oslo besucht oder online eingekauft haben, gesammelt auf Google.", "De vrais avis de clients qui ont visité notre boutique d’Oslo ou acheté en ligne, recueillis sur Google.")}</p></header><dl class="reviews-stats"><div><dt>${t("Average rating", "Gjennomsnittlig vurdering", "Durchschnittliche Bewertung", "Note moyenne")}</dt><dd>${rating} ★</dd></div><div><dt>${t("Google reviews", "Google-anmeldelser", "Google-Bewertungen", "Avis Google")}</dt><dd>${GOOGLE_REVIEW_COUNT}</dd></div></dl><div class="reviews-layout"><aside class="reviews-score"><p class="reviews-score-number">${rating}</p>${stars}<p>${t(`Based on ${GOOGLE_REVIEW_COUNT} Google reviews`, `Basert på ${GOOGLE_REVIEW_COUNT} Google-anmeldelser`, `Basierend auf ${GOOGLE_REVIEW_COUNT} Google-Bewertungen`, `Sur la base de ${GOOGLE_REVIEW_COUNT} avis Google`)}</p>${allReviews}</aside><ol class="reviews-list">${items}</ol></div></section>`;
  return documentHtml({ title: t("Customer Reviews", "Kundeanmeldelser", "Kundenbewertungen", "Avis clients"), localizeTitle: false, description: t(`New Movements is rated ${rating} out of 5 in ${GOOGLE_REVIEW_COUNT} Google reviews. Read what customers say about our shoes and our store in Oslo.`, `New Movements har ${rating} av 5 i ${GOOGLE_REVIEW_COUNT} Google-anmeldelser. Les hva kundene sier om skoene og butikken vår i Oslo.`, `New Movements ist mit ${rating} von 5 in ${GOOGLE_REVIEW_COUNT} Google-Bewertungen bewertet. Lies, was Kundinnen und Kunden über unsere Schuhe und unseren Store in Oslo sagen.`, `New Movements est noté ${rating} sur 5 dans ${GOOGLE_REVIEW_COUNT} avis Google. Découvrez ce que nos clients disent de nos chaussures et de notre boutique d’Oslo.`), path: "/pages/reviews", store, body });
}

export function renderPage(store, handle, context = {}) {
  const t = translator(store?.locale);
  if (handle === "/pages/help") return documentHtml({ title: t("Help & FAQ – Sizing, Delivery and Returns", "Hjelp og vanlige spørsmål – størrelser, levering og retur", "Hilfe & FAQ – Größen, Lieferung und Rückgabe", "Aide et FAQ – Pointures, livraison et retours"), localizeTitle: false, description: t("Answers about sizing, orders, delivery, taxes, returns, exchanges, shoe care and claims at New Movements.", "Svar om størrelser, bestilling, levering, toll, retur, bytte, skopleie og reklamasjon hos New Movements.", "Antworten zu Größen, Bestellung, Lieferung, Zoll, Rückgabe, Umtausch, Schuhpflege und Reklamation bei New Movements.", "Réponses sur les pointures, les commandes, la livraison, les taxes, les retours, les échanges, l'entretien des chaussures et les réclamations chez New Movements."), path: handle, store, body: renderHelp(store?.locale) });
  if (handle === "/pages/size-guide") return documentHtml({ title: t("Shoe Size Guide – EU, US & UK", "Størrelsesguide for sko – EU, US og UK", "Schuhgrößenratgeber – EU, US & UK", "Guide des tailles – EU, US et UK"), localizeTitle: false, description: t("Find your New Movements size with style-specific EU, US and UK charts, measuring advice and help from our Oslo team.", "Finn størrelsen din i New Movements med egne tabeller for EU, US og UK, råd om måling og hjelp fra teamet i Oslo.", "Finde deine New Movements Größe mit style-spezifischen EU-, US- und UK-Tabellen, Messtipps und Hilfe von unserem Team in Oslo.", "Trouvez votre pointure New Movements grâce aux tableaux EU, US et UK propres à chaque modèle, à nos conseils de mesure et à l'aide de notre équipe à Oslo."), path: handle, store, body: `<section class="size-guide-page">${renderSizeGuide({ ...context, locale: store?.locale })}</section>` });
  if (handle === "/pages/reviews") return renderReviewsPage(store);
  // Self-service recycling (Martin, 2026-12-11): register pairs, get a return label, get the code
  // once the parcel is scanned. recycle.js and recycling.mjs do the work.
  if (handle === "/pages/recycle/register") {
    // The same ReAI "footwear" collection the recycling code applies to, so insoles and care
    // products are not offered as models.
    const footwear = collectionByHandle(store, "footwear");
    const shoes = footwear ? collectionProducts(store, footwear) : shopProducts(store).filter((product) => isFootwearProduct(product));
    const models = recyclingModels(shoes, imageUrl);
    const body = `${renderRecycleRegisterBody(store, models, TURNSTILE_SITE_KEY)}<script type="module" src="${RECYCLE_SCRIPT}"></script>`;
    return documentHtml({ title: t("Recycle Your Shoes – Free Return Label", "Resirkuler skoene dine – gratis returlapp", "Schuhe recyceln – kostenloses Rücksendeetikett", "Recyclez vos chaussures – étiquette de retour gratuite"), localizeTitle: false, description: t("Send worn-out New Movements shoes back for free and get 20% off shoes for every pair.", "Send utslitte New Movements-sko tilbake gratis og få 20 % rabatt på sko for hvert par.", "Schicke abgetragene New Movements Schuhe kostenlos zurück und erhalte 20 % Rabatt auf Schuhe pro Paar.", "Renvoyez gratuitement vos chaussures New Movements usées et obtenez 20 % de réduction sur les chaussures par paire."), path: handle, store, body });
  }
  if (handle === "/pages/recycle/status") {
    const body = `${renderRecycleStatusBody(store)}<script type="module" src="${RECYCLE_SCRIPT}"></script>`;
    return documentHtml({ title: t("Your Recycling", "Resirkuleringen din", "Dein Recycling", "Votre recyclage"), localizeTitle: false, description: t("Your return label and recycling code.", "Returlappen og resirkuleringskoden din.", "Dein Rücksendeetikett und Recycling-Code.", "Votre étiquette de retour et votre code de recyclage."), path: handle, store, body, noindex: true });
  }
  if (handle === "/collections") return renderCollectionsPage(store, context);
  if (handle === "/pages/evensen-story" || handle === "evensen-story") return renderStoryPage(store);
  if (handle === "/pages/materials") return renderMaterialsPage(store);
  if (handle === "/blogs/news") return renderJournalPage(store);
  if (handle.startsWith("/blogs/news/")) {
    const entry = JOURNAL_ENTRIES.find((item) => `/blogs/news/${item.slug}` === handle);
    return entry ? renderJournalArticle(store, entry) : null;
  }
  if (handle === "/pages/gift-cards" && giftCardProduct(store)) return renderGiftCardPage(store, giftCardProduct(store));
  const utility = renderUtilityPage(store, handle, context);
  if (utility) return utility;
  const page = CONTENT_PAGES[handle];
  if (handle === "/pages/returns" && page) return renderReturnsPage(store, copyFor(page, norwegian.CONTENT_PAGES[handle], store?.locale, german.CONTENT_PAGES[handle], french.CONTENT_PAGES[handle]));
  if (page) return renderContentPage(store, handle, copyFor(page, norwegian.CONTENT_PAGES[handle], store?.locale, german.CONTENT_PAGES[handle], french.CONTENT_PAGES[handle]));
  return null;
}

// The merchandising views keep canonical keys; only their labels are localized.
const viewLabel = (key, t) => (key === "women" ? t("Women", "Dame", "Damen", "Femme") : t("Men", "Herre", "Herren", "Homme"));

// Only Women and Men are offered (Martin, 2026-12-05: an "All sizes" tab was confusing). A page
// without `?view=` still shows every size and photo, with neither tab selected.
function viewSelector(path, view, { collection = false, query = "", locale = "", views = Object.keys(VIEWS) } = {}) {
  const t = translator(locale);
  const pathFor = (key) => collection && ["women", "men"].some((name) => path === `/collections/${name}`)
    ? `/collections/${key || "all"}` : viewUrl(path, key);
  const href = (key) => escapeHtml(`${pathFor(key)}${query ? `${pathFor(key).includes("?") ? "&" : "?"}q=${encodeURIComponent(query)}` : ""}`);
  return `<nav class="merchandising-views" aria-label="${t("Shop by size", "Handle etter størrelse", "Nach Größe shoppen", "Acheter par pointure")}">${views.map((key) => `<a href="${href(key)}"${view === key ? ' aria-current="page"' : ""}>${viewLabel(key, t)}</a>`).join("")}</nav>`;
}

// Footwear categories shown above the women/men collections and their category pages, so
// shoppers who arrive from "Explore women's"/"Explore men's" can narrow to one kind of shoe. Each link
// is an existing ReAI collection; the women/men size view is kept as `?view=`.
// Same names and order as the Shop menu. "Winter Boots" is the full ReAI Boots collection;
// Winter Sneakers (Norwegian Sneaker and Allrounder Y) is its own collection, and those models
// also stay in Sneakers. Low hikers (Moss) has its own collection since 2026-12-07; Moss is
// neither a winter boot nor a loafer (Martin).
const CATEGORY_COLLECTIONS = [
  { handle: "boots", label: ["Winter Boots", "Vinterboots", "Winterboots", "Boots d’hiver"] },
  { handle: "winter-sneakers", label: ["Winter Sneakers", "Vintersneakers", "Wintersneaker", "Sneakers d’hiver"] },
  { handle: "loafers-low-tops", label: ["Loafers", "Loafers", "Loafer", "Mocassins"] },
  { handle: "low-hikers", label: ["Low hikers", "Low hikers", "Low Hiker", "Chaussures de randonnée basses"] },
  { handle: "sneakers", label: ["Sneakers", "Sneakers", "Sneaker", "Sneakers"] },
];

function categorySelector(store, handle, view, t) {
  const categories = CATEGORY_COLLECTIONS.filter((category) => {
    const collection = collectionByHandle(store, category.handle);
    return collection && collectionProducts(store, collection).length;
  });
  const onCategory = categories.some((category) => category.handle === handle);
  if (!categories.length || !(onCategory || handle === "all" || Object.hasOwn(VIEWS, handle))) return "";
  const allHref = view ? `/collections/${view}` : "/collections/all";
  const link = (href, label, current) => `<a href="${escapeHtml(href)}"${current ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<nav class="category-views" aria-labelledby="category-views-heading"><h2 id="category-views-heading" class="sr-only">${t("Shoes by category", "Sko per kategori", "Schuhe nach Kategorie", "Chaussures par catégorie")}</h2><div data-category-row>${link(allHref, t("All shoes", "Alle sko", "Alle Schuhe", "Toutes les chaussures"), !onCategory)}${categories.map((category) => link(viewUrl(`/collections/${category.handle}`, view), t(...category.label), handle === category.handle)).join("")}</div></nav>`;
}

// `label` is the canonical facet name the filtering package reports; `labelNb` is what the
// Norwegian storefront shows.
const COLLECTION_FACETS = [
  { key: "availability", label: "Availability", labelNb: "Tilgjengelighet", labelDe: "Verfügbarkeit", labelFr: "Disponibilité", parameter: "filter.v.availability", kind: "availability" },
  { key: "size", label: "Size", labelNb: "Størrelse", labelDe: "Größe", labelFr: "Pointure", parameter: "filter.v.option.size", kind: "option", optionName: "Size" },
  { key: "product-type", label: "Product type", labelNb: "Produkttype", labelDe: "Produkttyp", labelFr: "Type de produit", parameter: "filter.p.product_type", kind: "product", productField: "productType" },
  { key: "color", label: "Color", labelNb: "Farge", labelDe: "Farbe", labelFr: "Couleur", parameter: "filter.v.t.shopify.color-pattern", kind: "attribute", attributeKey: "color" },
  { key: "footwear-material", label: "Material", labelNb: "Materiale", labelDe: "Material", labelFr: "Matière", parameter: "filter.v.t.shopify.footwear-material", kind: "attribute", attributeKey: "footwear-material" },
  { key: "shoe-features", label: "Shoe features", labelNb: "Egenskaper", labelDe: "Eigenschaften", labelFr: "Caractéristiques", parameter: "filter.v.t.shopify.shoe-features", kind: "attribute", attributeKey: "shoe-features" },
];
const facetLabel = (facet, t) => t(facet.label, facet.labelNb, facet.labelDe, facet.labelFr);

function collectionSourceProducts(store, handle, context) {
  const view = selectedView(context, Object.hasOwn(VIEWS, handle) ? handle : "");
  const collection = handle === "all" ? null : collectionByHandle(store, handle);
  const source = handle === "all" ? shopProducts(store) : collectionProducts(store, collection);
  const products = productsForView(source, view);
  if (!Object.hasOwn(VIEWS, handle) || view !== handle) return products;
  const winterHandles = collectionProducts(store, collectionByHandle(store, WINTER_COLLECTION_HANDLE)).map((product) => product.handle);
  return rankForWinter(products, view, { winterHandles, now: context?.now, sales: context?.winterSales, newArrivals: context?.newArrivals, featuredModels: context?.featuredModels ?? FEATURED_MODELS });
}

export function collectionAvailabilityVariants(store, handle, context = {}) {
  const allSizes = context.url?.searchParams.has("filter.v.availability") || context.url?.searchParams.has("filter.v.option.size");
  const variants = collectionSourceProducts(store, handle, context).flatMap((product) =>
    allSizes ? product.variants || [] : isFootwearProduct(product) ? (product.variants || []).filter(isHalfSize) : []);
  return [...new Map(variants.map((variant) => [variant.id, variant])).values()];
}

// The availability facet reports English labels with stable ids, so its display label comes
// from the id rather than the delivered text.
const facetValueLabel = (facet, value, t) => (facet.key === "availability"
  ? (value.inputValue === "1" ? t("In stock", "På lager", "Auf Lager", "En stock") : t("Out of stock", "Utsolgt", "Nicht auf Lager", "Épuisé"))
  : value.label);

function structuredFilterGroup(facet, t) {
  const colors = facet.key === "color";
  const options = facet.values.map((value) => {
    const count = value.count === null ? "" : `<small class="facet-count">${value.count}</small>`;
    const swatchColor = COLOR_SWATCHES[value.label.toLowerCase()] || value.colors.find((color) => /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(color)) || "#ddd";
    const swatch = colors ? `<span class="color-swatch" style="--swatch-color:${swatchColor}" aria-hidden="true"></span>` : "";
    return `<label${colors ? ' class="color-option"' : ""}><input type="checkbox" name="${escapeHtml(facet.parameter)}" value="${escapeHtml(value.inputValue)}"${value.selected ? " checked" : ""}${value.count === 0 && !value.selected ? " disabled" : ""}>${swatch}<span>${escapeHtml(facetValueLabel(facet, value, t))}</span>${count}</label>`;
  }).join("");
  return `<details name="collection-facet"${facet.values.some((value) => value.selected) ? " open" : ""}><summary>${escapeHtml(facetLabel(facet, t))}</summary><div class="facet-options${colors ? " color-options" : ""}">${options}</div></details>`;
}

export function renderCollectionsPage(store, context = {}) {
  const t = translator(store?.locale);
  const view = selectedView(context);
  const cards = publishedCollections(store).filter((collection) => collection.handle !== "shoe-care-1" && collectionProducts(store, collection).length).map((collection) => {
    const products = collectionProducts(store, collection);
    const image = products[0]?.images?.[0];
    const title = collection.handle === "women" ? t("Women’s Shoes", "Damesko", "Damenschuhe", "Chaussures femme") : collection.handle === "men" ? t("Men’s Shoes", "Herresko", "Herrenschuhe", "Chaussures homme") : collection.title;
    const picture = collection.imageUrl
      ? `<img src="${escapeHtml(collection.imageUrl)}" alt="${escapeHtml(t(`${title} collection`, `Kolleksjonen ${title}`, "" + (title) + " Kollektion", `Collection ${title}`))}" width="640" height="800" loading="lazy" decoding="async">`
      : responsiveImage(image, { alt: imageAltText(image, title, 0, store?.locale), width: 640, sizes: "(max-width: 700px) 50vw, 25vw", loading: "lazy" });
    return `<a class="collection-tile" href="${viewUrl(`/collections/${collection.handle}`, Object.hasOwn(VIEWS, collection.handle) ? "" : view)}"><div class="product-media">${picture || '<span class="collection-tile-empty">New Movements</span>'}</div><h2>${escapeHtml(title)}</h2><p>${products.length} ${t(products.length === 1 ? "product" : "products", products.length === 1 ? "produkt" : "produkter", products.length === 1 ? "Produkt" : "Produkte", products.length === 1 ? "produit" : "produits")}</p></a>`;
  }).join("");
  return documentHtml({ title: t("Shoe Collections", "Skokolleksjoner", "Schuhkollektionen", "Collections de chaussures"), localizeTitle: false, description: t("Explore New Movements shoe collections: sneakers, boots, loafers and shoe care, designed in Oslo.", "Se skokolleksjonene til New Movements: sneakers, boots, loafers og skopleie, designet i Oslo.", "Entdecke die Schuhkollektionen von New Movements: Sneaker, Boots, Loafer und Schuhpflege, entworfen in Oslo.", "Découvrez les collections de chaussures New Movements : sneakers, boots, mocassins et produits d'entretien, conçus à Oslo."), path: "/collections", body: `<section class="catalog-section collection-directory"><header><h1>${t("Our collections", "Våre kolleksjoner", "Unsere Kollektionen", "Nos collections")}</h1></header><div class="collection-directory-grid">${cards || `<p>${t("No collections are published yet.", "Ingen kolleksjoner er publisert ennå.", "Es sind noch keine Kollektionen veröffentlicht.", "Aucune collection n'est encore publiée.")}</p>`}</div></section>`, store, view });
}

export function renderCollectionPage(store, handle, context = {}) {
  const locale = context.locale || store?.locale;
  const t = translator(locale);
  const view = selectedView(context, Object.hasOwn(VIEWS, handle) ? handle : "");
  const collection = handle === "all" ? null : collectionByHandle(store, handle);
  if (handle !== "all" && !collection) return null;
  const sourceProducts = collectionSourceProducts(store, handle, context).map((product) => hideSoldOutHalfSizes(product, context.availability || {}));
  const parameters = context.url?.searchParams || new URLSearchParams();
  const request = parseCollectionFilters(parameters, COLLECTION_FACETS);
  const selectedSizes = request.values.get("size") || [];
  const availableInSize = selectedSizes.length && parameters.get("include_sold_out") !== "1" && !parameters.has("filter.v.availability");
  if (availableInSize) request.values.set("availability", ["1"]);
  const { products: matchedProducts, facets, warnings } = filterCollection(sourceProducts, COLLECTION_FACETS, request, context.availability || {});
  // The default order mixes the models; a sort the shopper picked stays exactly as picked.
  const ordered = /^(title|price)-/.test(request.sort || "") ? matchedProducts : spreadModels(matchedProducts, productFamily);
  const products = ordered.map((product) => ({ ...product, selectedVariantId: selectedSizes.length === 1 ? product.variants.find((variant) => variant.options?.some((option) => option.name.toLowerCase() === "size" && option.value === selectedSizes[0]))?.id : undefined }));
  // The women and men collections are their own view, so their curated metadata still describes the
  // page; a view applied on top of another collection is a filtered variant and keeps generated copy.
  const ownView = !view || Object.hasOwn(VIEWS, handle);
  const curatedTitle = ownView ? curatedMetaTitle(collection) : "";
  // The page heading is the collection's own name. A size view names its audience instead,
  // because "Women" and "Sneakers" alone would not say which shoes are listed.
  const heading = view
    ? collectionMetaTitle(collection?.title || "All Shoes", view, locale)
    : collection?.title || t("All Shoes", "Alle sko", "Alle Schuhe", "Toutes les chaussures");
  const title = curatedTitle || heading;
  const curatedDescription = ownView ? curatedMetaDescription(collection) : "";
  const description = curatedDescription || (view
    ? t(`Shop ${title.toLowerCase()} in EU sizes ${VIEWS[view].minSize}–${VIEWS[view].maxSize}. Unisex styles designed in Oslo and handcrafted in Portugal.`,
      `Handle ${title.toLowerCase()} i EU-størrelse ${VIEWS[view].minSize}–${VIEWS[view].maxSize}. Unisex-modeller designet i Oslo og håndlaget i Portugal.`, "Shoppe " + (title.toLowerCase()) + " in EU-Größen " + (VIEWS[view].minSize) + "–" + (VIEWS[view].maxSize) + ". Unisex-Styles, in Oslo entworfen und in Portugal handgefertigt.", `Découvrez nos ${title.toLowerCase()} en pointures EU ${VIEWS[view].minSize}–${VIEWS[view].maxSize}. Des modèles unisexes conçus à Oslo et fabriqués à la main au Portugal.`)
    : stripHtml(collection?.description) || t("Shop unisex shoes designed in Oslo and handcrafted in Portugal. Explore sneakers, boots and loafers from New Movements.", "Handle unisex-sko designet i Oslo og håndlaget i Portugal. Se sneakers, boots og loafers fra New Movements.", "Shoppe Unisex-Schuhe, die in Oslo entworfen und in Portugal handgefertigt werden. Entdecke Sneaker, Boots und Loafer von New Movements.", "Achetez des chaussures unisexes conçues à Oslo et fabriquées à la main au Portugal. Découvrez les sneakers, boots et mocassins New Movements."));
  const maxPrice = Math.ceil(Math.max(0, ...sourceProducts.flatMap((product) => (product.variants || []).map((variant) => Number(variant.price) || 0))));
  const highestPrice = plainFormatters[0].format(maxPrice);
  const priceFacet = maxPrice ? `<details name="collection-facet"><summary>${t("Price", "Pris", "Preis", "Prix")}</summary><div class="price-filter"><div class="price-fields"><label><span>${escapeHtml(store.currency || "NOK")}</span><input type="number" min="0" value="${request.minimum ?? ""}" step="any" inputmode="decimal" aria-label="${t("Minimum price", "Laveste pris", "Mindestpreis", "Prix minimum")}" name="filter.v.price.gte" placeholder="0"></label><span>${t("to", "til", "bis", "à")}</span><label><span>${escapeHtml(store.currency || "NOK")}</span><input type="number" min="0" value="${request.maximum ?? ""}" step="any" inputmode="decimal" aria-label="${t("Maximum price", "Høyeste pris", "Höchstpreis", "Prix maximum")}" name="filter.v.price.lte" placeholder="${maxPrice}"></label></div><p>${t("The highest price is", "Høyeste pris er", "Der höchste Preis ist", "Le prix le plus élevé est de")} ${highestPrice}</p><div class="price-sort" role="group" aria-label="${t("Sort by price", "Sorter etter pris", "Nach Preis sortieren", "Trier par prix")}">${[["price-ascending", t("Lowest price first", "Lavest pris først", "Niedrigster Preis zuerst", "Prix croissant")], ["price-descending", t("Highest price first", "Høyest pris først", "Höchster Preis zuerst", "Prix décroissant")]].map(([value, label]) => `<button type="submit" name="sort_by" value="${value}" aria-pressed="${request.sort === value}">${label}</button>`).join("")}</div></div></details>` : "";
  const sortOptions = [
    ["manual", t("Featured", "Anbefalt", "Empfohlen", "En vedette")],
    ["title-ascending", t("Alphabetically, A-Z", "Alfabetisk, A–Å", "Alphabetisch, A-Z", "Alphabétique, de A à Z")],
    ["title-descending", t("Alphabetically, Z-A", "Alfabetisk, Å–A", "Alphabetisch, Z-A", "Alphabétique, de Z à A")],
    ["price-ascending", t("Price, low to high", "Pris, lav til høy", "Preis, aufsteigend", "Prix croissant")],
    ["price-descending", t("Price, high to low", "Pris, høy til lav", "Preis, absteigend", "Prix décroissant")],
  ];
  const sort = sortOptions.some(([value]) => value === request.sort) ? request.sort : "manual";
  const sortMenu = `<details class="catalog-sort" data-sort-menu><summary>${t("Sort", "Sorter", "Sortieren", "Trier")}</summary><div class="catalog-sort-options" role="listbox" aria-label="${t("Sort products", "Sorter produkter", "Produkte sortieren", "Trier les produits")}">${sortOptions.map(([value, label]) => `<button type="submit" form="collection-filter-form" name="sort_by" value="${value}" role="option" aria-selected="${value === sort}" data-collection-sort><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.75 10.75 2.94 3.84L15.25 5.75"></path></svg><span>${label}</span></button>`).join("")}</div></details>`;
  const linkForParameters = (query) => `/collections/${handle}${query.size ? `?${query}` : ""}`;
  const clearParameters = new URLSearchParams(parameters);
  [...clearParameters.keys()].filter((key) => key.startsWith("filter.")).forEach((key) => clearParameters.delete(key));
  clearParameters.delete("include_sold_out");
  const clearUrl = linkForParameters(clearParameters);
  const chips = facets.filter((facet) => !(availableInSize && facet.key === "availability")).flatMap((facet) => facet.values.filter((value) => value.selected).map((value) => {
    const query = new URLSearchParams(parameters);
    const removed = value.inputValue.split(",");
    const remaining = query.getAll(facet.parameter).flatMap((item) => item.split(",")).filter((item) => !removed.includes(item));
    query.delete(facet.parameter);
    remaining.forEach((item) => query.append(facet.parameter, item));
    return `<a class="active-filter-chip" data-remove-filter href="${escapeHtml(linkForParameters(query))}" aria-label="${escapeHtml(`${t("Remove", "Fjern", "Entfernen", "Supprimer")} ${facetLabel(facet, t)}: ${facetValueLabel(facet, value, t)}`)}">${escapeHtml(facetValueLabel(facet, value, t))} <span aria-hidden="true">×</span></a>`;
  }));
  if (request.minimum !== undefined || request.maximum !== undefined) {
    const query = new URLSearchParams(parameters);
    query.delete("filter.v.price.gte"); query.delete("filter.v.price.lte");
    chips.push(`<a class="active-filter-chip" data-remove-filter href="${escapeHtml(linkForParameters(query))}" aria-label="${t("Remove price filter", "Fjern prisfilteret", "Preisfilter entfernen", "Supprimer le filtre de prix")}">${escapeHtml(request.minimum ?? 0)}–${escapeHtml(request.maximum ?? maxPrice)} ${escapeHtml(store.currency || "NOK")} <span aria-hidden="true">×</span></a>`);
  }
  const hasFilters = chips.length > 0;
  const filterNotice = {
    "invalid-price": t("Enter a valid price of zero or more.", "Oppgi en gyldig pris på null eller mer.", "Gib einen gültigen Preis von null oder mehr ein.", "Saisissez un prix valide, égal ou supérieur à zéro."),
    "stock-unchecked": t("Some live stock could not be checked. Retry or clear the availability filter.", "Vi klarte ikke å sjekke all lagerstatus. Prøv igjen, eller fjern filteret for tilgjengelighet.", "Einige Live-Bestände konnten nicht geprüft werden. Versuche es erneut oder entferne den Verfügbarkeitsfilter.", "Le stock en temps réel n'a pas pu être vérifié pour certains articles. Réessayez ou supprimez le filtre de disponibilité."),
    "sort-unavailable": t("This sort order is not available. Showing featured order.", "Denne sorteringen er ikke tilgjengelig. Viser anbefalt rekkefølge.", "Diese Sortierreihenfolge ist nicht verfügbar. Es wird die empfohlene Reihenfolge angezeigt.", "Cet ordre de tri n'est pas disponible. Tri « En vedette » appliqué."),
  };
  const notices = warnings.map((warning) => `<p class="collection-filter-notice" role="status">${escapeHtml(filterNotice[warning] || warning)} <a data-clear-filters href="${escapeHtml(clearUrl)}">${t("Clear filters", "Nullstill filtrene", "Filter löschen", "Effacer les filtres")}</a></p>`).join("");
  const active = hasFilters ? `<div class="active-filter-summary">${chips.join("")}<a data-clear-filters href="${escapeHtml(clearUrl)}">${t("Clear all", "Nullstill alle", "Alle löschen", "Tout effacer")}</a></div>` : "";
  // Title and size view share one line, categories and size guide the next, so the shoes start high up
  // on the page (Martin, 2026-12-16).
  const body = `<header class="collection-header"><div class="collection-title"><h1>${escapeHtml(heading)}</h1>${viewSelector(`/collections/${handle}`, view, { collection: true, locale })}</div>${handle === ARCHIVE_HANDLE ? `<p class="archive-intro">${escapeHtml(collection.description)}</p>` : ""}<div class="collection-subnav">${categorySelector(store, handle, view, t)}<p class="collection-help">${view ? `EU ${VIEWS[view].minSize}–${VIEWS[view].maxSize} · ` : ""}<a href="/pages/size-guide">${t("Size guide ↗", "Størrelsesguide ↗", "Größenratgeber ↗", "Guide des tailles ↗")}</a></p></div></header><p class="sr-only" data-filter-status role="status" aria-live="polite"></p><section class="collection-layout"><div class="catalog-toolbar"><button type="button" data-mobile-filter aria-expanded="false" aria-controls="collection-filters">${t("Filter", "Filtrer", "Filter", "Filtrer")}</button><aside id="collection-filters" class="collection-filters" data-filters><form id="collection-filter-form" method="get" action="/collections/${handle}" data-collection-filter-form>${view && !Object.hasOwn(VIEWS, handle) ? `<input type="hidden" name="view" value="${view}">` : ""}<input type="hidden" name="sort_by" value="${sort}"><div class="filter-heading"><strong>${t("Filters", "Filtre", "Filter", "Filtres")}</strong><span><a data-clear-filters href="${escapeHtml(clearUrl)}">${t("Clear all", "Nullstill alle", "Alle löschen", "Tout effacer")}</a><button type="button" data-close-filters>${t("Close", "Lukk", "Schließen", "Fermer")}</button></span></div>${selectedSizes.length ? `<label class="include-sold-out"><input type="checkbox" name="include_sold_out" value="1"${parameters.get("include_sold_out") === "1" ? " checked" : ""}>${t("Include sold-out sizes", "Ta med utsolgte størrelser", "Ausverkaufte Größen einschließen", "Inclure les pointures épuisées")}</label>` : ""}${facets.filter((facet) => !selectedSizes.length && facet.key === "availability").map((facet) => structuredFilterGroup(facet, t)).join("")}${priceFacet}${facets.filter((facet) => facet.key !== "availability").map((facet) => structuredFilterGroup(facet, t)).join("")}<noscript><button class="apply-collection-filters" type="submit">${t("Apply filters", "Bruk filtre", "Filter anwenden", "Appliquer les filtres")}</button></noscript></form></aside><span class="catalog-count"><b data-filter-count>${products.length}</b> ${t("items", "produkter", "Artikel", "articles")}</span>${sortMenu}</div>${notices}${active}<div data-collection-grid>${products.length ? productGrid(products, store.currency || "NOK", undefined, { locale, colors: { store } }) : `<p class="empty-state" data-filter-empty>${t("No products match those filters. Try another size or clear the filters.", "Ingen produkter passer med filtrene. Prøv en annen størrelse, eller nullstill filtrene.", "Keine Produkte passen zu diesen Filtern. Versuche eine andere Größe oder lösche die Filter.", "Aucun produit ne correspond à ces filtres. Essayez une autre pointure ou effacez les filtres.")}</p>`}</div></section>`;
  const indexableParameters = new Set(["market"]);
  const hasNonCanonicalQuery = [...parameters.keys()].some((key) => !indexableParameters.has(key));
  return documentHtml({ title, description, path: `/collections/${handle}`, body, store, view, noindex: hasNonCanonicalQuery, image: products[0]?.images?.[0]?.url || "", localizeTitle: !curatedTitle });
}

// Keeps the paragraphs and lists the merchant wrote in ReAI, as plain text. The "〜" lines are lists too.
export function safeDescription(value) {
  const lines = String(value || "").replace(/\s+/g, " ").replace(/<li[^>]*>/gi, "\n〜").replace(/〜/g, "\n〜")
    .replace(/<br\s*\/?>|<\/(?:p|li|ul|ol|div|h[1-6])>/gi, "\n").split("\n").map(stripHtml).filter((line) => line.replace("〜", "").trim());
  return lines.map((line, index) => {
    if (!line.startsWith("〜")) return `<p>${escapeHtml(line)}</p>`;
    return `${lines[index - 1]?.startsWith("〜") ? "" : "<ul>"}<li>${escapeHtml(line.slice(1).trim())}</li>${lines[index + 1]?.startsWith("〜") ? "" : "</ul>"}`;
  }).join("");
}

function productSchema(product, availability, currency, market = "default", countries = ["NO"], pathPrefix = "") {
  const publicUrl = (path) => `${SITE_ORIGIN}${pathPrefix}${path}`;
  const productUrl = publicUrl(`/products/${product.handle}`);
  const returnPolicy = {
    "@type": "MerchantReturnPolicy",
    applicableCountry: countries,
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 30,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/FreeReturn",
    merchantReturnLink: publicUrl("/pages/returns"),
  };
  const offers = (product.variants || []).flatMap((variant) => {
    const price = Number(variant.price);
    if (!Number.isFinite(price) || price < 0 || !variant.id) return [];
    const variantUrl = `${productUrl}?${market !== "default" ? `market=${encodeURIComponent(market)}&` : ""}variant=${encodeURIComponent(variant.id)}`;
    const size = variant.options?.find((option) => /size/i.test(option.name))?.value;
    return [{
      "@type": "Offer",
      url: variantUrl,
      price,
      priceCurrency: currency,
      ...(variant.sku ? { sku: variant.sku } : {}),
      ...(availability[variant.id] == null ? {} : {
        availability: availability[variant.id] ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      }),
      itemCondition: "https://schema.org/NewCondition",
      name: [product.title, size].filter(Boolean).join(" · "),
      ...(size ? { size } : {}),
      ...(productColor(product) ? { color: productColor(product) } : {}),
      hasMerchantReturnPolicy: returnPolicy,
    }];
  });
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}#product`,
    url: productUrl,
    name: product.title,
    image: (product.images || []).map((item) => item.url).filter(Boolean),
    description: stripHtml(product.description || product.seoDescription || ""),
    brand: { "@type": "Brand", name: product.brand || "New Movements" },
    ...(product.productType ? { category: product.productType } : {}),
    offers,
  };
  return `<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>`;
}

function breadcrumbSchema(trail, pathPrefix = "") {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: `${SITE_ORIGIN}${pathPrefix}${item.path}` })),
  };
  return `<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>`;
}

export function renderProductPage(store, product, availability = {}, context = {}) {
  const locale = context.locale || store?.locale;
  const t = translator(locale);
  product = capModelSizes(product);
  const sourceProduct = product;
  const footwear = isFootwearProduct(product);
  const requestedView = selectedView(context);
  const composed = productView(product, requestedView);
  const view = composed ? requestedView : "";
  product = hideSoldOutHalfSizes(composed || product, availability);
  const productUrl = viewUrl(`/products/${product.handle}`, view);
  const currency = store.currency || product.currency || "NOK";
  const variants = product.variants || [];
  const images = product.images || [];
  const first = variants[0];
  const initialVariant = variants.find((variant) => variant.id === context.url?.searchParams.get("variant")) || (footwear && variants.length > 1 ? null : variants.find((variant) => availability[variant.id] === true) || first);
  const initialSize = initialVariant?.options?.find((option) => /size/i.test(option.name))?.value || "";
  const options = (footwear && variants.length > 1 ? `<option value=""${initialVariant ? "" : " selected"}>${t("Select your size", "Velg størrelse", "Wähle deine Größe", "Sélectionnez votre pointure")}</option>` : "") + variants.map((variant) => {
    const label = variant.options?.map((item) => item.value).filter(Boolean).join(" / ") || variant.sku || t("Default", "Standard", "Standard", "Par défaut");
    return `<option value="${escapeHtml(variant.id)}" data-label="${escapeHtml(label)}" data-price="${escapeHtml(variant.price)}" data-available="${availability[variant.id] === true ? "true" : availability[variant.id] === false ? "false" : "unknown"}"${variant.id === initialVariant?.id ? " selected" : ""}>${escapeHtml(label)}${availability[variant.id] === true ? "" : availability[variant.id] === false ? t(" — Sold out", " — utsolgt", " — Ausverkauft", " — Épuisé") : t(" — Check availability", " — sjekk tilgjengelighet", " — Verfügbarkeit prüfen", " — Vérifier la disponibilité")}</option>`;
  }).join("");
  const unavailableVariants = variants.filter((variant) => availability[variant.id] === false);
  // Opens when a shopper picks a sold-out size (Martin, 2026-12-16). Without JavaScript it shows on the page.
  const notifyForm = unavailableVariants.length ? `<dialog class="waitlist" data-stock-notification aria-labelledby="waitlist-title"><button type="button" class="waitlist-close" data-waitlist-close aria-label="${t("Close", "Lukk", "Schließen", "Fermer")}">×</button><h2 id="waitlist-title">${t("Notify me when my size is back", "Varsle meg når størrelsen er tilbake", "Benachrichtige mich, wenn meine Größe wieder da ist", "Me prévenir quand ma pointure est de retour")}</h2><p class="waitlist-item">${escapeHtml(product.title)}<span data-waitlist-choice></span></p><form method="post" action="/reai/stock/subscribe" data-stock-form data-turnstile="${TURNSTILE_SITE_KEY}" data-turnstile-action="stock"><label class="waitlist-size">${t("Size", "Størrelse", "Größe", "Pointure")}<select name="variantId" required>${unavailableVariants.map((variant) => `<option value="${escapeHtml(variant.id)}"${variant.id === initialVariant?.id ? " selected" : ""}>${escapeHtml(variant.options?.map((option) => option.value).join(" / ") || variant.sku)}</option>`).join("")}</select></label><label>${t("Email address", "E-postadresse", "E-Mail-Adresse", "Adresse e-mail")}<input type="email" name="email" autocomplete="email" maxlength="254" required></label><label class="stock-consent"><input type="checkbox" name="consent" value="true" checked required><span>${t("Email me once when this size is back in stock. This doesn’t sign me up for the newsletter.", "Send meg én e-post når denne størrelsen er tilbake på lager. Det melder meg ikke på nyhetsbrevet.", "Sende mir einmalig eine E-Mail, wenn diese Größe wieder auf Lager ist. Dadurch melde ich mich nicht für den Newsletter an.", "Me prévenir une seule fois par e-mail quand cette pointure est de nouveau en stock. Cela ne m’inscrit pas à la newsletter.")}</span></label><input type="hidden" name="returnTo" value="${escapeHtml(productUrl)}"><button type="submit">${t("Notify me", "Varsle meg", "Benachrichtige mich", "Me prévenir")}</button><p class="stock-status" data-stock-status role="status" aria-live="polite">${context.url?.searchParams.get("notification") === "requested" ? t("You’re on the list. We’ll email you once when this size is available.", "Du står på listen. Vi sender deg én e-post når størrelsen er tilgjengelig.", "Du stehst auf der Liste. Wir senden dir einmalig eine E-Mail, sobald diese Größe verfügbar ist.", "C’est noté. Nous vous enverrons un seul e-mail dès que cette pointure sera disponible.") : ""}</p><small>${t("One notification for this item and size. Requests expire after 180 days.", "Én varsling for dette produktet og denne størrelsen. Forespørsler utløper etter 180 dager.", "Eine Benachrichtigung für diesen Artikel und diese Größe. Anfragen verfallen nach 180 Tagen.", "Une seule notification pour cet article et cette pointure. Les demandes expirent après 180 jours.")} <a href="/policies/privacy-policy">${t("Privacy policy", "Personvernerklæring", "Datenschutzerklärung", "Politique de confidentialité")}</a></small></form></dialog>` : "";
  // Wide screens show every image two by two; phones keep one large image with thumbnails (Martin, 2026-12-16).
  const tiles = galleryTiles(images);
  const tileSizes = (index) => tiles[index].includes("is-wide") ? "(min-width: 1540px) 890px, 58vw" : "(min-width: 1540px) 441px, 29vw";
  const gallery = images.length ? `<section class="product-gallery${images.length > 1 ? " has-thumbs" : ""}"><button type="button" class="product-main${tiles[0]}" data-gallery-main data-zoom-open aria-label="${t("Enlarge product image", "Vis produktbildet større", "Produktbild vergrößern", "Agrandir l'image du produit")}">${responsiveImage(images[0], { alt: imageAltText(images[0], product.title, 0, locale), width: 1280, sizes: `(max-width: 900px) 100vw, ${tileSizes(0)}`, priority: true })}</button>${images.length > 1 ? `<div class="product-thumbs">${images.map((image, index) => `<button type="button" class="product-tile${tiles[index]}" data-gallery-url="${escapeHtml(imageUrl(image, 1280))}" data-gallery-srcset="${escapeHtml(imageSrcset(image))}" data-gallery-alt="${escapeHtml(imageAltText(image, product.title, index, locale))}" aria-label="${t(`Show image ${index + 1}`, `Vis bilde ${index + 1}`, "Bild " + (index + 1) + " anzeigen", `Afficher l'image ${index + 1}`)}" aria-current="${index === 0}">${responsiveImage(image, { alt: "", width: 320, sizes: `(max-width: 900px) 96px, ${tileSizes(index)}`, loading: index === 1 ? "" : "lazy" })}</button>`).join("")}</div>` : ""}</section>` : '<section class="product-gallery product-placeholder">New Movements</section>';
  const colorProducts = colorSiblings(store, product, view);
  const colorSwatches = [product, ...colorProducts].map((item) => `<a class="product-color-swatch${item.handle === product.handle ? " is-selected" : ""}" data-color-link data-color-variants="${escapeHtml(JSON.stringify(item.variants.map((variant) => ({ id: variant.id, options: variant.options }))))}" href="${escapeHtml(colorProductUrl(item, view, initialVariant))}" aria-label="${escapeHtml(item.title)}"${item.handle === product.handle ? ' aria-current="page"' : ""}>${shoppingImages(productView(item, view))[0] ? responsiveImage(shoppingImages(productView(item, view))[0], { alt: "", width: 160, sizes: "88px", loading: "lazy" }) : ""}</a>`).join("");
  // US and UK come from the size chart for this model. The EU size stays on the button, because that is
  // what the shopper orders. A line below says which sizes are women's and men's when the view mixes them.
  const sizeChart = footwear ? sizeChartForProduct(sourceProduct) : "";
  const audienceSizes = { women: [], men: [] };
  const sizeUnitData = (size) => {
    const converted = sizeConversion(sizeChart, size, view);
    if (!converted) return "";
    audienceSizes[converted.audience].push(size);
    return ` data-eu="EU ${escapeHtml(size)}" data-us="US ${escapeHtml(converted.us)}" data-uk="UK ${escapeHtml(converted.uk)}"`;
  };
  const sizeButtons = variants.map((item) => {
    const size = item.options?.find((option) => /size/i.test(option.name))?.value || item.options?.[0]?.value || item.sku || "Default";
    const inStock = availability[item.id] === true;
    return `<button type="button" class="product-size-button${item.id === initialVariant?.id ? " is-selected" : ""}${availability[item.id] === false ? " is-sold-out" : ""}" data-variant-choice="${escapeHtml(item.id)}" data-price="${escapeHtml(item.price)}" data-available="${inStock}"${inStock ? "" : ' aria-label="' + escapeHtml(availability[item.id] === false ? t(`EU ${size} — Sold out. Get notified when available.`, `EU ${size} – utsolgt. Få varsel når den er tilbake.`, "EU " + (size) + " — Ausverkauft. Benachrichtige mich, wenn verfügbar.", `EU ${size} — Épuisé. Recevez une alerte dès son retour.`) : t(`EU ${size} — Live availability could not be checked.`, `EU ${size} – vi klarte ikke å sjekke lagerstatus.`, "EU " + (size) + " — Live-Verfügbarkeit konnte nicht geprüft werden.", `EU ${size} — Impossible de vérifier la disponibilité en temps réel.`)) + '"'} aria-pressed="${item.id === initialVariant?.id}"${sizeUnitData(size)}>${escapeHtml(/^\d+(?:\.\d+)?$/.test(String(size)) ? `EU ${size}` : size)}</button>`;
  }).join("");
  const sizeUnits = sizeButtons.includes(" data-us=") ? `<div class="size-units" role="group" aria-label="${t("Show sizes in", "Vis størrelser i", "Größen anzeigen in", "Afficher les pointures en")}" data-size-units>${["EU", "US", "UK"].map((unit) => `<button type="button" data-size-unit="${unit.toLowerCase()}" aria-pressed="${unit === "EU"}">${unit}</button>`).join("")}</div>` : "";
  const sizeRange = (sizes) => `EU ${sizes.length > 1 ? `${sizes[0]}–${sizes.at(-1)}` : sizes[0]}`;
  const mixedAudience = Object.entries(audienceSizes).some(([audience, sizes]) => sizes.length && audience !== view);
  const audienceNote = sizeUnits && mixedAudience ? `<p class="size-audience-note" data-size-audience-note hidden>${[
    audienceSizes.women.length && `${sizeRange(audienceSizes.women)}: ${t("women’s sizes", "damestørrelser", "Damengrößen", "pointures femme")}`,
    audienceSizes.men.length && `${sizeRange(audienceSizes.men)}: ${t("men’s sizes", "herrestørrelser", "Herrengrößen", "pointures homme")}`,
  ].filter(Boolean).map(escapeHtml).join(" · ")}</p>` : "";
  const recommendations = spreadModels(recommendationCandidates(store, product, view).flatMap((item) => {
    const matching = initialSize ? item.variants.filter((variant) => variant.options?.some((option) => option.name.toLowerCase() === "size" && option.value === initialSize)) : item.variants;
    const stocked = matching.filter((variant) => availability[variant.id] === true);
    return stocked.length ? [{ ...item, variants: item.variants.map((variant) => ({ ...variant, available: availability[variant.id] === true })), view, selectedVariantId: initialSize ? stocked[0].id : undefined }] : [];
  }), productFamily).slice(0, 4);
  const promises = footwear ? `<section class="product-promises"><div><strong>${t("Four generations of shoemakers", "Fire generasjoner skomakere", "Vier Generationen von Schuhmachern", "Quatre générations de cordonniers")}</strong><span>Oslo<span class="dot-sep" aria-hidden="true"></span>1916</span></div><div><strong>${t("Designed in Oslo", "Designet i Oslo", "In Oslo entworfen", "Conçu à Oslo")}</strong><span>${t("Handcrafted in Portugal", "Håndlaget i Portugal", "Handgefertigt in Portugal", "Fabriqué à la main au Portugal")}</span></div><div><strong>${t("First-class materials", "Førsteklasses materialer", "Hochwertige Materialien", "Matériaux haut de gamme")}</strong><span>${t("Built to last, and to be recycled", "Laget for å vare og for å gjenvinnes", "Gemacht, um lange zu halten und recycelt zu werden", "Conçues pour durer, et pour être recyclées")}</span></div></section>` : "";
  const parentCollections = publishedCollections(store).filter((item) => item.handle !== "all" && (item.products || []).some((member) => member.handle === product.handle));
  // Collection memberships are parallel, not ancestors. Show one relevant
  // route back, preferring the audience the shopper explicitly selected.
  const parentCollection = parentCollections.find((item) => item.handle === view) || parentCollections[0];
  // No visible breadcrumb: the product name sits right below it and the
  // space is worth more for price and buy options. Search engines still get
  // the trail as BreadcrumbList data.
  const breadcrumbTrail = [
    { name: t("Shop", "Handle", "Shop", "Boutique"), path: "/collections" },
    ...(parentCollection ? [{ name: parentCollection.title, path: `/collections/${parentCollection.handle}` }] : []),
    { name: product.title, path: `/products/${product.handle}` },
  ];
  // A product sold in one variant has nothing to choose; its stock code is not a size.
  const sizePicker = footwear || variants.length > 1 ? `<div class="product-size-heading">${sizeUnits ? `<span class="sr-only">${t("Select size", "Velg størrelse", "Größe auswählen", "Choisir la pointure")}</span>` : `<span>${footwear ? t("Select size · EU", "Velg størrelse · EU", "Größe auswählen · EU", "Choisir la pointure · EU") : t("Choose an option", "Velg et alternativ", "Wähle eine Option", "Choisir une option")}</span>`}${footwear ? `<a class="size-guide-link" href="${escapeHtml(sizeGuideUrl(sizeChartForProduct(sourceProduct), view, initialSize))}"${sizeChartForProduct(sourceProduct) ? " data-size-guide-open" : ""}>${t("Size guide ↗", "Størrelsesguide ↗", "Größenratgeber ↗", "Guide des tailles ↗")}</a>` : ""}${sizeUnits}</div><div class="product-size-grid">${sizeButtons}</div>${audienceNote}` : "";
  // Tabs on wide screens, sections to unfold on phones (Martin, 2026-12-16).
  const tabs = [
    { id: "description", label: t("Description", "Beskrivelse", "Beschreibung", "Description"), html: safeDescription(product.descriptionHtml || product.description || product.seoDescription) },
    ...(footwear ? [
      { id: "details", label: t("Details", "Detaljer", "Details", "Détails"), html: renderProductDetails(product, t, escapeHtml) },
      { id: "fit", label: t("Fit", "Passform", "Passform", "Taille"), html: renderFitAdvice(product, t) + productFit(sizeGuideUrl(sizeChart, view), Boolean(sizeUnits), t) },
      { id: "care", label: t("Care", "Pleie", "Pflege", "Entretien"), html: renderProductCare(product, t) },
    ] : []),
    { id: "delivery", label: t("Delivery", "Levering", "Versand", "Livraison"), html: productDelivery(store, t) },
  ].filter((tab) => tab.html);
  const body = `<section class="product-layout">${gallery}<div class="product-details"><div class="product-heading"><h1>${escapeHtml(product.title)}</h1>${limitedFlag(product)}<p class="product-price" data-product-price>${priceRange(variants, currency)}</p></div>${googleRatingRow(locale)}${footwear ? renderProductHighlights(product, t, escapeHtml) : ""}<div class="product-view">${viewSelector(`/products/${product.handle}`, view, { locale, views: Object.keys(VIEWS).filter((key) => productView(sourceProduct, key)) })}${view ? `<p class="size-view-note">EU ${VIEWS[view].minSize}–${VIEWS[view].maxSize}</p>` : ""}</div>${colorSwatches ? `<div class="product-color-picker"><span>${t("Color", "Farge", "Farbe", "Couleur")}: ${escapeHtml(productColor(product))}</span><div class="product-color-grid">${colorSwatches}</div></div>` : ""}<div class="product-size-picker">${sizePicker}<select class="variant-fallback" aria-label="${t("Size / variant", "Størrelse / variant", "Größe / Variante", "Pointure / variante")}" data-product-variant>${options}</select><p class="product-size-status" data-size-status role="status" aria-live="polite"></p></div><div class="purchase-row"><label>${t("Quantity", "Antall", "Menge", "Quantité")}<input type="number" value="1" min="1" max="20" inputmode="numeric" data-quantity></label><button type="button" data-add-to-cart data-id="${escapeHtml(product.id)}" data-handle="${escapeHtml(product.handle)}" data-title="${escapeHtml(product.title)}" data-url="${escapeHtml(productUrl)}" data-image="${escapeHtml(imageUrl(images[0], 480))}" data-image-alt="${escapeHtml(imageAltText(images[0], product.title, 0, locale))}" data-variant="${escapeHtml(initialVariant?.id || "")}" data-price="${escapeHtml(initialVariant?.price ?? "")}"${availability[initialVariant?.id] === true ? "" : " disabled"}>${!initialVariant ? t("Select your size", "Velg størrelse", "Wähle deine Größe", "Choisissez votre pointure") : availability[initialVariant?.id] === true ? t("Add to cart", "Legg i handlekurv", "In den Warenkorb", "Ajouter au panier") : availability[initialVariant?.id] === false ? t("Sold out", "Utsolgt", "Ausverkauft", "Épuisé") : t("Check availability", "Sjekk tilgjengelighet", "Verfügbarkeit prüfen", "Vérifier la disponibilité")}</button></div>${footwear ? giftOfferNote(store, t) : ""}<div class="purchase-assurance"><p>${shippingLead(store)}${t("Taxes &amp; duties included", "Avgifter og toll inkludert", "Steuern &amp; Abgaben inbegriffen", "Taxes et droits de douane inclus")}</p><a href="/pages/returns">${t("Free returns within 30 days · Free exchanges ↗", "Gratis retur innen 30 dager · Gratis bytte ↗", "Kostenlose Rückgabe innerhalb von 30 Tagen · Kostenloser Umtausch ↗", "Retours gratuits sous 30 jours · Échanges gratuits ↗")}</a></div>${notifyForm}${productTabs(tabs, t)}</div></section>${renderReviews(locale, view)}${recommendations.length ? `<section class="recommendations"><header><h2>${t("You may also like", "Du vil kanskje også like", "Das könnte dir auch gefallen", "Vous aimerez aussi")}</h2></header>${productGrid(recommendations, currency, 4, { priorityCards: 0, locale, colors: { store } })}</section>` : ""}${promises}${footwear ? renderSizeGuideDialog(locale) : ""}<dialog class="product-zoom" data-product-zoom aria-label="${t("Product image", "Produktbilde", "Produktbild", "Image du produit")}">${images.length > 1 ? `<button type="button" class="zoom-step" data-zoom-step="-1" aria-label="${t("Previous image", "Forrige bilde", "Vorheriges Bild", "Image précédente")}">‹</button><button type="button" class="zoom-step" data-zoom-step="1" aria-label="${t("Next image", "Neste bilde", "Nächstes Bild", "Image suivante")}">›</button>` : ""}<button type="button" data-zoom-close aria-label="${t("Close enlarged image", "Lukk det store bildet", "Vergrößertes Bild schließen", "Fermer l’image agrandie")}">${t("Close", "Lukk", "Schließen", "Fermer")} ×</button><img alt=""></dialog><div class="mobile-purchase" data-mobile-purchase><span>${escapeHtml(product.title)}</span><button type="button" data-mobile-purchase-action>${t("Choose size", "Velg størrelse", "Größe wählen", "Choisir la pointure")}</button></div>`;
  const curatedTitle = view ? "" : curatedMetaTitle(product);
  return documentHtml({ title: curatedTitle || productMetaTitle(product, view, locale), localizeTitle: !curatedTitle, description: curatedMetaDescription(product) || stripHtml(product.description) || product.title, path: `/products/${product.handle}`, body, store, view, noindex: Boolean(view), schema: productSchema(hideSoldOutHalfSizes(sourceProduct, availability), availability, currency, store.marketHandle, store.markets?.flatMap((market) => market.countries || []), context.pathPrefix || store?.pathPrefix || "") + breadcrumbSchema(breadcrumbTrail, context.pathPrefix || store?.pathPrefix || ""), image: images[0]?.url || "", type: "product" });
}

export function renderMessagePage(store, { title, heading, text }) {
  const t = translator(store?.locale);
  return documentHtml({ title, localizeTitle: false, description: text, path: "/404.html", store, body: `<section class="message-page"><p class="eyebrow">New Movements</p><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(text)}</p><a class="outline-button" href="/collections/all">${t("Continue shopping", "Fortsett å handle", "Weiter einkaufen", "Continuer mes achats")}</a></section>` });
}

export const renderNotFoundPage = (store) => {
  const t = translator(store?.locale);
  return renderMessagePage(store, { title: t("Page Not Found", "Siden ble ikke funnet", "Seite nicht gefunden", "Page introuvable"), heading: t("Page not found", "Siden ble ikke funnet", "Seite nicht gefunden", "Page introuvable"), text: t("The page may have moved, or the product is no longer published.", "Siden kan ha blitt flyttet, eller produktet er ikke lenger publisert.", "Die Seite wurde möglicherweise verschoben oder das Produkt ist nicht mehr veröffentlicht.", "La page a peut-être été déplacée, ou le produit n’est plus publié.") });
};
export const renderUnavailablePage = (store) => {
  const t = translator(store?.locale);
  return renderMessagePage(store, { title: t("Shoe Store Temporarily Unavailable", "Skobutikken er midlertidig utilgjengelig", "Shoe Store vorübergehend nicht verfügbar", "Boutique de chaussures temporairement indisponible"), heading: t("We’ll be right back", "Vi er snart tilbake", "Wir sind gleich zurück", "Nous revenons très vite"), text: t("We could not load the live catalog. Please try again shortly.", "Vi klarte ikke å laste katalogen. Prøv igjen om litt.", "Wir konnten den Live-Katalog nicht laden. Bitte versuche es in Kürze erneut.", "Nous n’avons pas pu charger le catalogue en direct. Veuillez réessayer dans quelques instants.") });
};

export function renderSitemap(store) {
  const paths = [...STATIC_PATHS, "/collections/all", ...publishedCollections(store).map((item) => `/collections/${item.handle}`), ...shopProducts(store).map((item) => `/products/${item.handle}`)];
  const prefix = store?.pathPrefix || "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(paths.map(canonicalPath))].filter((path) => !NON_INDEXABLE_PATHS.has(path)).map((path) => `  <url><loc>${SITE_ORIGIN}${prefix}${path === "/" ? "/" : path}</loc></url>`).join("\n")}\n</urlset>\n`;
}

export const catalogProductsForRequest = (products, context = {}) => {
  const allProducts = products || [];
  const regularProducts = allProducts.filter((item) => !isGiftCardProduct(item));
  const giftCards = allProducts.filter(isGiftCardProduct);
  const membership = new Map();
  for (const collection of context.collections || []) {
    for (const member of collection.products || []) {
      const titles = membership.get(member.handle) || [];
      titles.push(collection.title);
      membership.set(member.handle, titles);
    }
  }
  const t = translator(context.locale);
  const projected = productsForView(regularProducts, selectedView(context)).map((product) => ({
    ...product, searchTerms: (membership.get(product.handle) || []).join(" "),
  }));
  for (const item of giftCards) {
    projected.push({
      ...item,
      title: t("Gift card", "Gavekort", "Geschenkkarte", "Carte cadeau"),
      url: "/pages/gift-cards",
      searchTerms: "gift card giftcard gavekort",
    });
  }
  return projected;
};

// Shoe photos are square and stay whole. Upright photos get a taller tile. A landscape photo that starts a
// row, or a last image without a neighbour, takes the full width, so the grid never has a hole.
export function galleryTiles(images) {
  let column = 0;
  return images.map((image, index) => {
    const ratio = Number(image.width) > 0 && Number(image.height) > 0 ? image.width / image.height : 1;
    const wide = column === 0 && (ratio > 1.2 || index === images.length - 1);
    column = wide ? 0 : 1 - column;
    return `${wide ? " is-wide" : ""}${ratio < 0.95 ? " is-upright" : ratio > 1.2 ? " is-landscape" : ""}`;
  });
}
function shoppingImages(product) {
  const images = (product.images || []).filter((image) => image?.url);
  return [...images.filter(isProductShot), ...images.filter((image) => !isProductShot(image))];
}
export const searchImage = (product) => shoppingImages(product)[0];

function productFamily(product) {
  return ((!/^(shoes?|footwear|sneakers?|boots?|loafers?)$/i.test(product.productType || "") && product.productType) || product.title.replace(/\s*\([^)]*\)\s*$/, "")).trim().toLowerCase();
}
function productColor(product) {
  return product.attributes?.find((attribute) => attribute.key === "color")?.values.map((value) => value.label).join(" / ") || product.title.match(/\(([^)]+)\)\s*$/)?.[1] || product.title;
}
function colorProductUrl(product, view, selected) {
  const url = new URL(viewUrl(`/products/${product.handle}`, view), SITE_ORIGIN);
  const match = selected?.options?.length && product.variants.find((variant) => selected.options.every((option) => variant.options?.some((entry) => entry.name === option.name && entry.value === option.value)));
  if (match) url.searchParams.set("variant", match.id);
  return url.pathname + url.search;
}
// The price first, then what the shopper does not have to pay (Martin, 2026-12-16).
function productDelivery(store, t) {
  const { detail, rates } = shippingCopy(store);
  const abroad = rates?.some(([carrier]) => carrier !== "DHL Express");
  // While DHL Express costs nothing in every other market, say so instead of sending the shopper to the country picker (Martin, 2026-12-18).
  const abroadDhl = (store?.markets || []).filter((market) => market.handle !== store?.marketHandle).flatMap((market) => market.shippingMethods || []).filter((method) => method.carrier === "dhl");
  const abroadFree = abroadDhl.length > 0 && abroadDhl.every((method) => Number(method.amount) === 0 && (method.amountAboveWeight == null || Number(method.amountAboveWeight) === 0));
  const rows = [
    ...(rates || []),
    [t("Taxes and duties", "Avgifter og toll", "Steuern und Zoll", "Taxes et douane"), t("Included", "Inkludert", "Inbegriffen", "Inclus")],
    ...(abroad ? [[t("Other countries", "Andre land", "Andere Länder", "Autres pays"), abroadFree
      ? (Date.now() < Date.parse(CHRISTMAS_DHL_DEADLINE)
        ? t("Free DHL Express to every country until 21 December.", "Gratis DHL Express til alle land frem til 21. desember.", "Kostenloser DHL Express in alle Länder bis zum 21. Dezember.", "DHL Express offert vers tous les pays jusqu’au 21 décembre.")
        : t("Free DHL Express to every country.", "Gratis DHL Express til alle land.", "Kostenloser DHL Express in alle Länder.", "DHL Express offert vers tous les pays."))
      : t("Select your country at the top of the page for DHL Express rates.", "Velg land øverst på siden for å se prisen for DHL Express.", "Wähle oben auf der Seite dein Land, um die Preise für DHL Express zu sehen.", "Choisissez votre pays en haut de la page pour voir les tarifs DHL Express.")]] : []),
  ];
  return `${rates ? "" : `<p>${escapeHtml(detail)}</p>`}<dl class="product-facts">${rows.map(([name, value]) => `<div><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl><p>${t("Free returns within 30 days, and free exchanges.", "Gratis retur innen 30 dager, og gratis bytte.", "Kostenlose Rückgabe innerhalb von 30 Tagen und kostenloser Umtausch.", "Retours gratuits sous 30 jours, et échanges gratuits.")} <a href="/pages/returns">${t("Read the terms ↗", "Les vilkårene ↗", "Bedingungen lesen ↗", "Lire les conditions ↗")}</a></p>`;
}

// Only what holds for every model; how each model fits is the merchant's to say. The size guide comes
// first, because it answers at once; writing to the store is for those still in doubt (Martin, 2026-12-16).
function productFit(guideUrl, hasUnits, t) {
  const mail = '<a href="mailto:store@newmovements.com">store@newmovements.com</a>';
  return `<p>${t("Start with the size guide. It has the size charts and shows you how to measure your foot.", "Start med størrelsesguiden. Der finner du størrelsestabellene og ser hvordan du måler foten.", "Beginne mit dem Größenratgeber. Dort findest du die Größentabellen und siehst, wie du deinen Fuß misst.", "Commencez par le guide des tailles. Vous y trouverez les tableaux des pointures et verrez comment mesurer votre pied.")}</p><p><a href="${escapeHtml(guideUrl)}" data-size-guide-fit>${t("Find your size ↗", "Finn størrelsen din ↗", "Finde deine Größe ↗", "Trouvez votre pointure ↗")}</a></p><p>${hasUnits
    ? t("You order in EU sizes. Choose US or UK above the sizes to see the conversion.", "Du bestiller i EU-størrelse. Velg US eller UK over størrelsene for å se omregningen.", "Du bestellst in EU-Größen. Wähle US oder UK über den Größen, um die Umrechnung zu sehen.", "Vous commandez en pointure EU. Choisissez US ou UK au-dessus des pointures pour voir la conversion.")
    : t("You order in EU sizes.", "Du bestiller i EU-størrelse.", "Du bestellst in EU-Größen.", "Vous commandez en pointure EU.")}</p><p>${t(`Still unsure? We are happy to help at ${mail} or in our store in Oslo. If the size is wrong, exchanges are free.`, `Fortsatt usikker? Vi hjelper deg gjerne på ${mail} eller i butikken vår i Oslo. Passer ikke størrelsen, er bytte gratis.`, `Noch unsicher? Wir helfen dir gern unter ${mail} oder in unserem Laden in Oslo. Passt die Größe nicht, ist der Umtausch kostenlos.`, `Encore un doute ? Nous vous aidons avec plaisir à l’adresse ${mail} ou dans notre boutique à Oslo. Si la pointure ne convient pas, l’échange est gratuit.`)}</p>`;
}

// Each panel has its own toggle for phones. Without JavaScript every panel shows and the toggles are
// its headings (store.css, scripting: none).
function productTabs(tabs, t) {
  return `<div class="product-tabs" data-product-tabs><div class="product-tab-list" role="tablist" aria-label="${t("About this product", "Om produktet", "Über dieses Produkt", "À propos de ce produit")}">${tabs.map((tab, index) => `<button type="button" role="tab" id="tab-${tab.id}" aria-controls="panel-${tab.id}" aria-selected="${index === 0}"${index ? ' tabindex="-1"' : ""}>${tab.label}</button>`).join("")}</div>${tabs.map((tab, index) => `<button type="button" class="product-tab-toggle" aria-controls="panel-${tab.id}" aria-expanded="${index === 0}">${tab.label}</button><div class="product-tab-panel" role="tabpanel" id="panel-${tab.id}" aria-labelledby="tab-${tab.id}"${index ? " hidden" : ""}>${tab.html}</div>`).join("")}</div>`;
}

// Other models only, one of each before any repeats (Martin, 2026-12-16): the same category first, then
// what sells most this winter for the chosen audience.
function recommendationCandidates(store, product, view) {
  const sales = isWinterSeason() ? (VIEWS[view] ? [view] : Object.keys(VIEWS)).map((key) => WINTER_SALES[key] || {}) : [];
  const sold = (item) => sales.reduce((total, units) => total + (units[item.handle] || 0), 0);
  const related = (item) => Number(item.category?.id === product.category?.id);
  const ranked = productsForView(shopProducts(store), view)
    .filter((item) => item.handle !== product.handle && productFamily(item) !== productFamily(product) && isFootwearProduct(item) === isFootwearProduct(product))
    .sort((left, right) => related(right) - related(left) || sold(right) - sold(left));
  return spreadModels(ranked, productFamily).slice(0, 12);
}
export function productAvailabilityVariants(store, product, context) {
  const selected = product.variants.find((variant) => variant.id === context.url?.searchParams.get("variant"));
  const size = selected?.options?.find((option) => option.name.toLowerCase() === "size")?.value;
  const alternatives = recommendationCandidates(store, product, productView(product, selectedView(context)) ? selectedView(context) : "");
  return [...product.variants, ...alternatives.flatMap((item) => item.variants.filter((variant) => !size || variant.options?.some((option) => option.name.toLowerCase() === "size" && option.value === size)))];
}
