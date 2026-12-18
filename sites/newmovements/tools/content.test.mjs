import assert from "node:assert/strict";
import test from "node:test";
import { CONTENT_PAGES, JOURNAL_ENTRIES, JOURNAL_PAGE, MATERIALS_PAGE, STORY_PAGE } from "../content.mjs";
import * as norwegian from "../content.nb.mjs";
import {
  localizeStorefront, renderCollectionPage, renderCollectionsPage, renderHomePage, renderPage, renderProductPage,
} from "../storefront.mjs";

const fields = (record) => Object.keys(record).filter((key) => key !== "nb").sort();

test("every page, journal entry and guide is written in both languages", () => {
  assert.deepEqual(Object.keys(norwegian.CONTENT_PAGES).sort(), Object.keys(CONTENT_PAGES).sort());
  for (const [handle, page] of Object.entries(CONTENT_PAGES)) {
    assert.deepEqual(fields(norwegian.CONTENT_PAGES[handle]), fields(page), handle);
  }
  assert.deepEqual(Object.keys(norwegian.JOURNAL_ENTRIES).sort(), JOURNAL_ENTRIES.map((entry) => entry.slug).sort());
  for (const entry of JOURNAL_ENTRIES) {
    const translated = norwegian.JOURNAL_ENTRIES[entry.slug];
    for (const field of ["title", "metaTitle", "summary", "imageAlt", "copy", "date"]) {
      assert.ok(translated[field], `${entry.slug} is missing ${field}`);
    }
  }
  assert.deepEqual(fields(norwegian.STORY_PAGE), fields(STORY_PAGE));
  assert.deepEqual(fields(norwegian.MATERIALS_PAGE), fields(MATERIALS_PAGE));
  assert.deepEqual(fields(norwegian.JOURNAL_PAGE), fields(JOURNAL_PAGE));
});

const image = { url: "https://app.reai.no/media/p.avif", alt: "Hvit skinnsneaker", width: 1600, height: 2000, renditions: [] };
const product = {
  id: "00000000-0000-4000-8000-000000000001", handle: "allrounder-y-white", title: "Allrounder Y (hvitt skinn)",
  brand: "New Movements", productType: "Allrounder Y", description: "<p>En vannavvisende unisex-sneaker designet i Oslo.</p>",
  attributes: [
    // Taxonomy values are the labels the filter facets use, so they belong in the fixture.
    { key: "color", name: "Color", values: [{ id: "c1", label: "White", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/3", name: "White" }], colors: ["#ffffff"], aliases: [] }] },
    { key: "shoe-features", name: "Shoe features", values: [{ id: "f1", label: "Recycled materials", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/22936", name: "Recycled materials" }], colors: [], aliases: [] }] },
    { key: "footwear-material", name: "Footwear material", values: [{ id: "m1", label: "Leather", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/9169", name: "Leather" }], colors: [], aliases: [] }] },
  ],
  images: [image, { ...image, alt: null }],
  variants: [
    { id: "11111111-1111-4111-8111-111111111111", price: 2595, sku: "A-40", options: [{ name: "Size", value: "40" }] },
    { id: "22222222-2222-4222-8222-222222222222", price: 2595, sku: "A-41", options: [{ name: "Size", value: "41" }] },
  ],
};
const catalog = {
  currency: "NOK", locale: "nb-NO", pathPrefix: "/nb", marketHandle: "default", countryCode: "NO",
  markets: [{ handle: "default", currency: "NOK", countries: ["NO", "SE"] }],
  products: [product, { ...product, id: "00000000-0000-4000-8000-000000000002", handle: "zen-black", title: "Zen (svart)", productType: "Zen" }],
  collections: [
    { id: "c1", handle: "new-in", title: "Nyheter", products: [{ handle: product.handle }] },
    { id: "c2", handle: "sneakers", title: "Sneakers", products: [{ handle: product.handle }] },
    { id: "c3", handle: "women", title: "Dame", products: [{ handle: product.handle }] },
    { id: "c4", handle: "shoe-care", title: "Skopleie", products: [{ handle: "zen-black" }] },
  ],
};

const STATIC_PATHS = [
  "/pages/evensen-story", "/pages/our-philosophy", "/pages/recycle", "/pages/materials", "/pages/shoe-care",
  "/pages/contact-us", "/pages/returns", "/pages/terms-and-conditions", "/pages/join", "/pages/career-opportunities",
  "/pages/warranty-policy", "/policies/privacy-policy", "/policies/refund-policy", "/pages/gift-cards",
  "/policies/shipping-policy", "/pages/size-guide", "/blogs/news", "/cart", "/search", "/order/complete",
  ...JOURNAL_ENTRIES.map((entry) => `/blogs/news/${entry.slug}`),
];

// Words that only appear in English sentences. Norwegian keeps "for", "men" and "av", so they
// cannot be used here; everything below is either absent from Norwegian or a word this
// storefront would have left untranslated.
const ENGLISH = /\b(the|and|with|your|our|you|their|they|than|about|which|when|how|what|been|were|shop|search|close|women|choose|price|sort|filter|items|details|features|materials|returns|delivery|email|address|notify|quantity|select|sold|available|availability|read|view|join|discover|story|philosophy|recycle|careers|learn|change|menu|home|product|products|collection|collections|stock|image|guide|previous|next|bag|cart|checkout|shoes|shoe|care|gift|card|white|black|blue|brown|green|grey|gray|yellow|silver|leather|rubber|polyester|wool|suede|synthetic|waterproof|lightweight|cushioned|breathable|vegan|recycled|sustainable|eco)\b/i;

const norwegianText = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  // Customer reviews and brand model names stay in the language they were written in.
  .replace(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi, " ")
  .replace(/<p class="sg-models">[\s\S]*?<\/p>/gi, " ")
  .replace(/(?:href|src|datetime|content)="[^"]*"/g, " ")
  .replace(/<(?:link|meta)[^>]*>/gi, " ");

const englishPhrases = (html) => {
  const body = norwegianText(html);
  const found = [];
  for (const chunk of body.replace(/<[^>]+>/g, "\u0000").split("\u0000")) {
    const text = chunk.replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    if (text.length > 2 && ENGLISH.test(text)) found.push(text);
  }
  for (const attribute of body.matchAll(/\b(?:alt|aria-label|placeholder|title)="([^"]{3,})"/g)) {
    if (ENGLISH.test(attribute[1])) found.push(attribute[1]);
  }
  return [...new Set(found)];
};

test("the Norwegian storefront renders no English interface copy", () => {
  const store = localizeStorefront(catalog, { locale: "nb-NO" });
  const context = { locale: "nb-NO", pathPrefix: "/nb" };
  const url = (path) => new URL(`https://newmovements.com/nb${path}`);
  const pages = new Map([
    ["/", renderHomePage(store, context)],
    ["/collections", renderCollectionsPage(store, { ...context, url: url("/collections") })],
    ["/collections/all", renderCollectionPage(store, "all", { ...context, url: url("/collections/all") })],
    ["/collections/women", renderCollectionPage(store, "women", { ...context, url: url("/collections/women") })],
    ["/products/allrounder-y-white", renderProductPage(store, store.products[0],
      { [product.variants[0].id]: true, [product.variants[1].id]: false },
      { ...context, url: url("/products/allrounder-y-white") })],
  ]);
  for (const path of STATIC_PATHS) {
    const html = renderPage(store, path, { ...context, url: url(path) });
    assert.ok(html, `${path} did not render`);
    pages.set(path, html);
  }
  for (const [path, html] of pages) {
    assert.deepEqual(englishPhrases(html), [], `English copy on /nb${path}`);
  }
});

test("the Christmas bands change by date, and DHL shows only when ReAI offers it in Norway", async () => {
  const { promoMarquee } = await import("../storefront.mjs");
  const { translator } = await import("../locales.mjs");
  const t = translator("nb-NO");
  const store = (carriers) => ({
    locale: "nb-NO", currency: "NOK", countryCode: "NO", marketHandle: "default",
    markets: [{ handle: "default", currency: "NOK", shippingMethods: carriers.map((carrier) => ({ carrier, countries: ["NO"], amount: carrier === "dhl-300" ? 300 : 0 })).map((m) => ({ ...m, carrier: m.carrier.replace("-300", "") })) }],
  });
  const lines = (html) => [...new Set([...html.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]))];
  const at = (iso) => Date.parse(iso);

  assert.deepEqual(lines(promoMarquee(store(["postnord"]), t, "footer", at("2026-12-14T12:00:00Z"))), [
    "Bestill innen 18. desember for levering før jul", "Impregneringsspray på kjøpet med hvert par sko",
  ]);
  assert.deepEqual(lines(promoMarquee(store(["postnord"]), t, "footer", at("2026-12-18T12:00:00Z"))), [
    "Bestill innen 18. desember for levering før jul", "Impregneringsspray på kjøpet med hvert par sko",
  ]);
  const germany = { locale: "de-DE", currency: "EUR", countryCode: "DE", marketHandle: "de", markets: [{ handle: "de", currency: "EUR", shippingMethods: [{ carrier: "dhl", countries: ["DE"], amount: 0 }] }] };
  assert.deepEqual(lines(promoMarquee(germany, translator("en"), "footer", at("2026-12-21T12:00:00Z"))), ["Order by 21 December for worldwide delivery before Christmas"]);
  assert.equal(promoMarquee(germany, translator("en"), "footer", at("2026-12-22T12:00:00Z")), "");
  const late = ["Gavekort på e-post rett etter betaling – rekker frem til jul", "Handle julegaven i butikken vår på Steen &amp; Strøm i Oslo"];
  // The spray gift runs through 21 December, like free DHL Express (Martin, 2026-12-18).
  const spray = "Impregneringsspray på kjøpet med hvert par sko";
  assert.deepEqual(lines(promoMarquee(store(["postnord"]), t, "footer", at("2026-12-19T12:00:00Z"))), [...late, spray]);
  assert.deepEqual(lines(promoMarquee(store(["postnord", "dhl"]), t, "footer", at("2026-12-19T12:00:00Z"))), ["Gratis levering med DHL Express – bestill innen 21. desember for levering før jul", ...late, spray]);
  assert.deepEqual(lines(promoMarquee(store(["postnord", "dhl"]), t, "footer", at("2026-12-18T12:00:00Z"))), ["Gratis levering med DHL Express – bestill innen 21. desember for levering før jul", "Impregneringsspray på kjøpet med hvert par sko"]);
  assert.deepEqual(lines(promoMarquee(store(["postnord", "dhl-300"]), t, "footer", at("2026-12-18T12:00:00Z"))), ["Bestill innen 18. desember for levering før jul", "Bestill med DHL Express innen 21. desember for levering før jul", "Impregneringsspray på kjøpet med hvert par sko"]);
  assert.deepEqual(lines(promoMarquee(store(["postnord", "dhl-300"]), t, "footer", at("2026-12-19T12:00:00Z"))), ["Bestill med DHL Express innen 21. desember for levering før jul", ...late, spray]);
  assert.deepEqual(lines(promoMarquee(store(["postnord", "dhl"]), t, "footer", at("2026-12-22T12:00:00Z"))), late);
  assert.equal(promoMarquee(store(["postnord"]), t, "footer", at("2026-12-25T12:00:00Z")), "");
  assert.match(promoMarquee(store(["postnord"]), t, "top", at("2026-12-19T12:00:00Z")), /Avgifter og toll inkludert/);
  assert.match(promoMarquee(store(["postnord"]), t, "top", at("2026-12-19T12:00:00Z")), /Gratis levering, retur og bytte til 31\. januar/);
  assert.match(promoMarquee(store(["postnord"]), t, "top", at("2026-12-26T12:00:00Z")), /Gratis levering, retur og bytte innen 30 dager/);
});

test("Christmas offer card follows free DHL and each offer's own end", async () => {
  const { christmasOfferPopup } = await import("../storefront.mjs");
  const market = (amount) => ({ handle: "nok", shippingMethods: [{ carrier: "dhl", amount, countries: [] }, { carrier: "postnord", amount: 0 }] });
  const norway = (amount) => ({ locale: "nb", currency: "NOK", countryCode: "NO", marketHandle: "nok", markets: [market(amount)] });
  const text = (html) => html.replace(/<[^>]+>/g, "|");
  const before = text(christmasOfferPopup(norway(0), Date.parse("2026-12-18T12:00:00Z")));
  assert.match(before, /DHL Express, levert på døren før julaften/);
  assert.match(before, /Impregneringsspray med hvert par sko/);
  assert.match(before, /Gratis julefordeler hos oss.*Retur og bytte til 31. januar/);
  assert.match(text(christmasOfferPopup(norway(0), Date.parse("2026-12-21T22:00:00Z"))), /Impregneringsspray/);
  assert.equal(christmasOfferPopup(norway(300), Date.parse("2026-12-18T12:00:00Z")), "");
  assert.equal(christmasOfferPopup(norway(0), Date.parse("2026-12-21T23:00:00Z")), "");
  const germany = { locale: "de", currency: "EUR", countryCode: "DE", marketHandle: "de", markets: [{ handle: "de", shippingMethods: [{ carrier: "dhl", amount: 0 }] }] };
  const abroad = text(christmasOfferPopup(germany, Date.parse("2026-12-18T12:00:00Z")));
  assert.match(abroad, /DHL Express, vor Heiligabend bis an die Haustür/);
  assert.match(abroad, /Steuern &amp; Zoll inklusive/);
  assert.doesNotMatch(abroad, /Imprägnierspray/);
});

test("the first-order pop-up is paused until 27 December", async () => {
  const { newsletterPopupPaused } = await import("../storefront.mjs");
  assert.equal(newsletterPopupPaused(Date.parse("2026-12-13T12:00:00Z")), true);
  assert.equal(newsletterPopupPaused(Date.parse("2026-12-26T22:59:00Z")), true);
  assert.equal(newsletterPopupPaused(Date.parse("2026-12-26T23:00:00Z")), false);
});

test("the winter sneaker rail alternates Allrounder Y and Norwegian Sneaker from the winter-sneakers collection", async () => {
  const { winterSneakerProducts } = await import("../storefront.mjs");
  const product = (handle) => ({ handle, title: handle, variants: [{ id: `${handle}-v` }] });
  const handles = ["allrounder-y-white", "allrounder-y-dark-blue", "norwegian-sneaker-dark-blue", "cloud-boot-black", "loafer-polished"];
  const store = { products: handles.map(product), collections: [{ handle: "winter-sneakers", products: handles.map((handle) => ({ handle })) }] };
  assert.deepEqual(winterSneakerProducts(store).map((item) => item.handle), ["allrounder-y-white", "norwegian-sneaker-dark-blue", "allrounder-y-dark-blue"]);
});

test("home cards show the model's other colours that are in stock, and link to the rest", async () => {
  const { renderHomePage, homeAvailabilityVariants } = await import("../storefront.mjs");
  const colors = ["Dark Grey", "Macchiato Brown", "Black", "Night Blue", "Camel", "White", "Sold Out"];
  const product = (color) => {
    const handle = `cloud-boot-${color.toLowerCase().replaceAll(" ", "-")}`;
    return { id: handle, handle, title: `Cloud Boot (${color})`, productType: "Cloud Boot", variants: [{ id: `${handle}-40`, price: 4195, options: [{ name: "Size", value: "40" }] }], images: [{ url: `https://app.reai.no/media/product-images/${handle}.jpg` }] };
  };
  const store = { currency: "NOK", locale: "en", products: colors.map(product), collections: [] };
  const variants = homeAvailabilityVariants(store);
  assert.equal(variants.length, colors.length, "stock is checked for every colour once");
  const availability = Object.fromEntries(variants.map((variant) => [variant.id, variant.id !== "cloud-boot-sold-out-40"]));
  const html = renderHomePage(store, { availability });
  const row = html.match(/<ul class="card-colors"[\s\S]*?<\/ul>/)[0];
  assert.match(row, /card-color is-current" title="Dark Grey"/);
  assert.equal((row.match(/<a class="card-color"/g) || []).length, 3);
  assert.match(row, />\+2<\/a>/);
  assert.doesNotMatch(html, /Sold Out/);
  const { renderCollectionPage } = await import("../storefront.mjs");
  const collection = renderCollectionPage({ ...store, collections: [{ handle: "boots", title: "Boots", products: store.products.map(({ handle }) => ({ handle })) }] }, "boots", { url: new URL("https://newmovements.com/collections/boots?filter.v.option.size=40"), availability });
  const collectionRow = collection.match(/<ul class="card-colors"[\s\S]*?<\/ul>/)[0];
  assert.match(collectionRow, /href="[^"]*\?variant=cloud-boot-[a-z-]+-40"/, "the filtered size follows to the other colour");
});

test("delivery texts name DHL Express first, then PostNord, then Bring", async () => {
  const { shippingCopy } = await import("../shipping.mjs");
  const methods = [["bring", 89], ["postnord", 0], ["postnord", 0], ["bring", 89], ["dhl", 0]]
    .map(([carrier, amount]) => ({ carrier, amount, countries: ["NO"], freeFromAmount: null, weightThresholdGrams: null }));
  const copy = shippingCopy({ locale: "nb-NO", countryCode: "NO", marketHandle: "default", markets: [{ handle: "default", currency: "NOK", shippingMethods: methods }] });
  assert.equal(copy.detail.replace(/\s/g, " "), "DHL Express: gratis levering på døren. PostNord: gratis levering. Bring: 89 kr.");
  assert.deepEqual(copy.rates.map(([carrier]) => carrier), ["DHL Express", "PostNord", "Bring"]);
  assert.equal(copy.rates[0][1], "Gratis, levert på døren");
});

test("High Space Boot is offered up to EU 42 only", async () => {
  const { capModelSizes } = await import("../merchandising.mjs");
  const sized = (handle) => ({ handle, variants: [38, 42, 43, 47].map((size) => ({ id: String(size), options: [{ name: "Size", value: String(size) }] })) });
  assert.deepEqual(capModelSizes(sized("high-space-boot-black")).variants.map((variant) => variant.id), ["38", "42"]);
  assert.deepEqual(capModelSizes(sized("space-boot-black")).variants.map((variant) => variant.id), ["38", "42", "43", "47"]);
});
