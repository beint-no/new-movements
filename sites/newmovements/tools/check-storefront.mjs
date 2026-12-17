import assert from "node:assert/strict";
import { sizeChartForProduct } from "../size-guide.mjs";
import { access } from "node:fs/promises";
import path from "node:path";
import {
  STORE_SCRIPT, STORE_STYLE, imageCandidates, imageUrl, matchRoute, priceRange,
  localizeStorefront, renderCollectionPage, renderHomePage, renderPage, renderProductPage, renderSitemap, renderStoryPage,
} from "../storefront.mjs";

const image = {
  url: "https://app.reai.no/media/product-images/allrounder.avif",
  alt: "White leather sneaker",
  width: 1600,
  height: 2000,
  renditions: [
    { url: "https://app.reai.no/media/product-images/allrounder-480.avif", width: 480, height: 600 },
    { url: "https://app.reai.no/media/product-images/allrounder-960.avif", width: 960, height: 1200 },
  ],
};
const product = {
  id: "00000000-0000-4000-8000-000000000001",
  handle: "allrounder-y-white",
  title: "Allrounder Y (White Leather)",
  brand: "New Movements",
  productType: "Sneakers",
  attributes: [{ key: "color", name: "Color", values: [{ id: "color-white", label: "White", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/3", name: "White" }], colors: ["#ffffff"], aliases: [] }] }],
  description: "A water-repellent unisex sneaker designed in Oslo.",
  seoTitle: "Wool-Lined Water-Resistant Sneakers \u2013 Allrounder Y White Leather",
  seoDescription: "Water-resistant White Leather winter sneakers with wool lining and an anti-slip rubber sole. Handcrafted in Portugal, designed in Oslo.",
  images: [image, { ...image, url: "https://app.reai.no/media/product-images/allrounder-side.avif", alt: null }],
  variants: [
    { id: "11111111-1111-4111-8111-111111111111", price: 2595, sku: "AY-W-40", options: [{ name: "Size", value: "40" }] },
    { id: "22222222-2222-4222-8222-222222222222", price: 2595, sku: "AY-W-41", options: [{ name: "Size", value: "41" }] },
  ],
};
const store = {
  currency: "NOK", catalogVersion: 1, products: [
    product,
    { ...product, id: "00000000-0000-4000-8000-000000000003", handle: "zen-white", title: "Zen (White)", productType: "Zen", seoTitle: null, seoDescription: null },
    { ...product, id: "00000000-0000-4000-8000-000000000002", handle: "allrounder-y-black", title: "Allrounder Y (Black)" },
  ],
  collections: [
    { id: "c1", handle: "new-arrivals", title: "New Arrivals", products: [{ handle: product.handle }] },
    { id: "c2", handle: "sneakers", title: "Sneakers", seoTitle: "Sneakers \u2013 Vegan, Leather and Suede Styles", seoDescription: "Every New Movements sneaker, handcrafted in Portugal.", products: [{ handle: product.handle }] },
    { id: "c3", handle: "loafers", title: "Loafers", products: [{ handle: product.handle }] },
    { id: "c4", handle: "women", title: "Women", products: [{ handle: product.handle }] },
    { id: "c5", handle: "men", title: "Men", seoTitle: "Men\u2019s Shoes \u2013 Vegan Sneakers, Boots and Loafers", seoDescription: "Men\u2019s shoes in EU sizes 35\u201347.", products: [{ handle: product.handle }] },
  ],
};

assert.equal(matchRoute("/products/allrounder-y-white").type, "product");
assert.equal(matchRoute("/collections/all").type, "collection");
assert.equal(matchRoute("/pages/evensen-story").type, "page");
assert.equal(matchRoute("/blogs/news").type, "page");
assert.equal(matchRoute("/cart").type, "page");
assert.equal(matchRoute("/sitemap.xml").type, "sitemap");
assert.equal(matchRoute("/pages/materials").type, "page");
assert.equal(matchRoute("/pages/shoe-care").type, "page");
assert.equal(imageCandidates(image).length, 3);
assert.match(imageUrl(image, 600), /960\.avif$/);
assert.match(priceRange(product.variants, "NOK"), /2\D595/);

const home = renderHomePage(store);
assert.match(renderHomePage({ ...store, marketHandle: "usd" }), /<link rel="canonical" href="https:\/\/newmovements\.com\/">/, "one canonical address in every market");
assert.match(home, /<footer[\s\S]*href="\/collections\/boots">Winter Boots<[\s\S]*href="\/collections\/winter-sneakers">Winter Sneakers</, "winter collections in the footer");
assert.match(home, /<h1 class="sr-only">New Movements – Women’s &(?:amp;)? Men’s Shoes<\/h1><h2>WINTER ARRIVALS<\/h2>/);
assert.match(home, /name="description" content="Sneakers, boots and loafers for women and men\. Designed in Oslo and handcrafted in Portugal/);
assert.match(home, /<section class="footer-brand-story" data-nosnippet>/);
assert.doesNotMatch(home, /Oslo 1916/);
assert.match(home, /<title>Women’s &amp; Men’s Shoes \| New Movements<\/title>/);
assert.match(home, /srcset=/);
assert.doesNotMatch(home, /class="category-grid"/);
assert.doesNotMatch(home, /cdn\.shopify\.com|assets\/products|catalog\.json/);
assert.match(home, new RegExp(STORE_SCRIPT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
assert.match(home, new RegExp(STORE_STYLE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
// Men, Women and About open panels with three lazily loaded image tiles; Join and Reviews are links.
for (const key of ["men", "women", "about"]) {
  assert.match(home, new RegExp(`data-nav-toggle aria-expanded="false" aria-controls="nav-${key}"`));
  assert.match(home, new RegExp(`id="nav-${key}" data-nav-panel data-open="false" aria-hidden="true" inert>`));
  assert.match(home, new RegExp(`id="mnav-${key}" role="tabpanel"`));
}
// Only About has image tiles (Martin, 2026-12-08); Men and Women are links only.
assert.equal(home.match(/class="nav-panel-tiles">(?:<a class="nav-tile[^]*?<\/a>){3}<\/div>/g)?.length, 1);
assert.match(home, /data-nav-src="\/brand-assets\/store-front\.jpg\.640\.[0-9a-f]+\.avif"/);
assert.match(home, /<footer class="site-footer"><ul class="footer-perks">/);
assert.doesNotMatch(home, /href="https:\/\/reai\.no"/);
assert.match(home, /class="nav-tile nav-tile--top" href="\/pages\/evensen-story"/);
assert.match(home, /<img alt="" data-nav-src="\/brand-assets\/story-johnny\.jpg\.640\.[0-9a-f]+\.avif"/);
assert.match(home, /class="desktop-nav"[^]*?href="\/pages\/join">Join<\/a><a href="\/pages\/reviews">Reviews<\/a><\/nav>/);
assert.match(home, /data-mega-backdrop aria-hidden="true"/);
const reviewsPage = renderPage(store, "/pages/reviews");
assert.match(reviewsPage, /<h1>What our customers say<\/h1>/);
assert.match(reviewsPage, /class="reviews-stats"/);
assert.doesNotMatch(reviewsPage, /1916<\/dd>/);
// The shipping policy always names free DHL Express abroad in its lead.
assert.match(renderPage(store, "/policies/shipping-policy"), /class="policy-lead">[^<]*DHL Express/);
assert.equal(reviewsPage.match(/class="reviews-item"/g)?.length, 6);
assert.match(home, /aria-label="Klarna"/);

const productPage = renderProductPage(store, product, {
  [product.variants[0].id]: true,
  [product.variants[1].id]: false,
});
const breadcrumbFor = (html) => {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
  return scripts.find((item) => item["@type"] === "BreadcrumbList")?.itemListElement.map((item) => item.item) || [];
};
assert.doesNotMatch(productPage, /class="breadcrumbs"/, "product pages have no visible breadcrumb");
const productBreadcrumb = breadcrumbFor(productPage);
assert.equal(productBreadcrumb.length, 3, "Parallel collections must not appear as ancestors");
assert.equal(productBreadcrumb.at(-1), "https://newmovements.com/products/allrounder-y-white");
const womenBreadcrumb = breadcrumbFor(renderProductPage(store, product, {}, { url: new URL("https://newmovements.com/products/allrounder-y-white?view=women") }));
assert.ok(womenBreadcrumb.includes("https://newmovements.com/collections/women"));
assert.ok(!womenBreadcrumb.includes("https://newmovements.com/collections/new-arrivals"));
const noCollectionBreadcrumb = breadcrumbFor(renderProductPage({ ...store, collections: [] }, product));
assert.equal(noCollectionBreadcrumb.length, 2);
const jsonLd = productPage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
assert.ok(jsonLd, "product pages expose JSON-LD");
const productSchema = JSON.parse(jsonLd);
assert.equal(productSchema["@type"], "Product");
assert.equal(productSchema.url, "https://newmovements.com/products/allrounder-y-white");
assert.equal(productSchema.offers.length, 2);
assert.equal(productSchema.offers[0].availability, "https://schema.org/InStock");
assert.equal(productSchema.offers[1].availability, "https://schema.org/OutOfStock");
assert.equal(productSchema.offers[0].hasMerchantReturnPolicy.merchantReturnDays, 30);
assert.doesNotMatch(productPage, /itemOffered/);

const story = renderStoryPage(store);
assert.match(story, /<h1>Our Story<\/h1>/);
assert.match(story, /Johnny Evensen/);
assert.match(story, /Rolf Johnny Evensen/);
assert.match(story, /Knut Evensen/);
assert.match(story, /Martin Evensen/);
assert.match(story, /<h2 id="(?:story-products|materials-arrivals)-title">New arrivals<\/h2>/);
assert.match(story, /<p>2(?:&nbsp;|\s)595<\/p>/);
assert.match(story, /id="nav-about" data-nav-panel/);

const journal = renderPage(store, "/blogs/news");
assert.match(journal, /<h1>Stories<\/h1>/);
assert.match(journal, /journal-card--1/);
assert.match(journal, /brand-assets\/journal\/finansavisen-card\.webp/);
assert.match(journal, /Norway's leading financial newspaper ran a piece/);
// Archived 2026-12-08 (Martin): still reachable by URL, no longer listed; cards show no author.
assert.doesNotMatch(journal, /blogs\/news\/(?:allrounder|circularity|product-story-zen-mindful-design-for-modern-movement|an-update-from-our-founder-and-designer)"/);
assert.doesNotMatch(journal, /Steve Tolo|Anita Amnzadeh/);
assert.match(renderPage(store, "/blogs/news/circularity"), /Thoughts on Circularity/);
assert.doesNotMatch(journal, /cdn\.shopify\.com|new-movements-sneakers-and-fashion/);
assert.match(journal, /aria-controls="nav-about"/);
assert.match(journal, /class="site-footer"/);
assert.match(journal, new RegExp(STORE_STYLE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

const journalRoutes = [
  ["finansavisen-wrote-about-us", "As seen in Finansavisen"],
  ["shaping-the-future-of-footwear-together-with-sintef", "Shaping the Future of Footwear"],
  ["product-story-zen-mindful-design-for-modern-movement", "Product Story: Zen"],
  ["the-nm-loafer-a-modern-classic-reimagined", "Product Story: The NM Loafer"],
  ["opening-of-our-flagship-store", "Opening our first store in Oslo"],
  ["an-update-from-our-founder-and-designer", "An update from our founder and designer"],
  ["allrounder", "Introducing the Allrounder sneaker"],
  ["circularity", "Thoughts on Circularity"],
];
for (const [slug, title] of journalRoutes) {
  const route = `/blogs/news/${slug}`;
  assert.equal(matchRoute(route).type, "page");
  const article = renderPage(store, route);
  assert.match(article, new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(article, /class="journal-article-content"/);
  assert.match(article, /<time datetime=/);
  assert.match(article, /href="\/collections\/women">Explore women&#39;s<|href="\/collections\/women">Explore women.s</);
  assert.doesNotMatch(article, /shopify-section|rte--/);
}

const sintefArticle = renderPage(store, "/blogs/news/shaping-the-future-of-footwear-together-with-sintef");
assert.match(sintefArticle, /around 1\.4%/);
assert.match(sintefArticle, /Musculoskeletal disorders/);
assert.match(sintefArticle, /journal-dash-list/);
assert.match(sintefArticle, /no glue, no stitching/);
assert.match(sintefArticle, /Want to get involved\?/);

const zenArticle = renderPage(store, "/blogs/news/product-story-zen-mindful-design-for-modern-movement");
assert.match(zenArticle, /Inspiration &amp; Design/);
assert.match(zenArticle, /Craftsmanship &amp; Materials/);
assert.match(zenArticle, /Comfort &amp; Versatility/);
assert.match(zenArticle, /journal-bullet-list/);
assert.match(zenArticle, /Gold-certified suede leather from Italy/);
assert.match(zenArticle, /zen-sand\.jpg/);
assert.match(zenArticle, /zen-cognac\.jpg/);

const loaferArticle = renderPage(store, "/blogs/news/the-nm-loafer-a-modern-classic-reimagined");
assert.match(loaferArticle, /Inspiration &amp; Design/);
assert.match(loaferArticle, /Craftsmanship &amp; Materials/);
assert.match(loaferArticle, /Comfort &amp; Versatility/);
assert.match(loaferArticle, /fourth-generation cobbler, Martin Evensen/);
assert.match(loaferArticle, /natural and recycled rubber/);
assert.match(loaferArticle, /loafer-polido-03\.jpg/);
assert.match(loaferArticle, /Loafer Polido Leather is available now[\s\S]*loafer-polido-06\.jpg/);

const founderArticle = renderPage(store, "/blogs/news/an-update-from-our-founder-and-designer");
assert.match(founderArticle, /Dear NM friends/);
assert.match(founderArticle, /started New Movements in 2018/);
assert.match(founderArticle, /Dapper Oslo/);
assert.match(founderArticle, /Retail’s Big Show/);
assert.match(founderArticle, /Norwegian Sneaker/);
assert.match(founderArticle, /SINTEF/);
assert.match(founderArticle, /founder-01\.jpg[\s\S]*founder-02\.jpg[\s\S]*founder-03\.jpg[\s\S]*founder-04\.png[\s\S]*founder-05\.png/);
assert.match(founderArticle, /Founder and Designer/);

const storeArticle = renderPage(store, "/blogs/news/opening-of-our-flagship-store");
assert.match(storeArticle, /Steen &amp; Strøm/);
assert.match(storeArticle, /What we'll be wearing this fall/);
assert.match(storeArticle, /collections\/allrounder-y/);
assert.match(storeArticle, /collections\/norwegian-sneaker/);
assert.match(storeArticle, /10-19 on weekdays/);
assert.match(storeArticle, /store-01\.jpg[\s\S]*store-02\.jpg[\s\S]*store-03\.jpg[\s\S]*store-04\.jpg[\s\S]*store-05\.jpg[\s\S]*store-06\.jpg[\s\S]*store-07\.jpg[\s\S]*store-08\.jpg/);

const allrounderArticle = renderPage(store, "/blogs/news/allrounder");
assert.match(allrounderArticle, /What if your next pair of sneakers were made from recycled materials\?/);
assert.match(allrounderArticle, /Become a <strong>zero-waste brand<\/strong>/);
assert.match(allrounderArticle, /The Allrounder is more than a sneaker\./);
assert.match(allrounderArticle, /Steve Tolo/);
assert.match(allrounderArticle, /journal-article--allrounder/);

const circularityArticle = renderPage(store, "/blogs/news/circularity");
assert.match(circularityArticle, /25 billion pairs of shoes/);
assert.match(circularityArticle, /Our eco-conscious approach/);
assert.match(circularityArticle, /Inspire new\.\.\. movements/);
assert.match(circularityArticle, /receive a 20% discount voucher/);
assert.match(circularityArticle, /Steve Tolo/);
assert.match(circularityArticle, /journal-article--circularity/);
assert.match(circularityArticle, /journal-section-title--break/);

const materials = renderPage(store, "/pages/materials");
assert.match(materials, /Master Your Materials/);
assert.match(materials, /materials-recycled-rubber\.webp/);
assert.match(materials, /materials-craft\.webp/);
assert.match(materials, /Shoe Care/);
assert.match(materials, /<h2 id="(?:story-products|materials-arrivals)-title">New arrivals<\/h2>/);
assert.match(materials, /story-product-rail/);
assert.match(materials, /data-nav-toggle/);

const recycle = renderPage(store, "/pages/recycle");
assert.match(recycle, /static-page--recycle/);
assert.match(recycle, /<h1>Made to last, made to come back<\/h1>/);
assert.match(recycle, /<ol><li>Bring your worn-out/);
assert.doesNotMatch(recycle, /20% recycle/);
assert.match(recycle, /maps\.app\.goo\.gl\/TheZsfUEc8qxNy2j8/);

assert.match(renderPage(store, "/pages/contact-us"), /<meta name="description" content="Visit the New Movements store at Steen &amp; Strøm/, "contact page has its own description");
const shoeCare = renderPage(store, "/pages/shoe-care");
assert.match(shoeCare, /<h1>Keep your pair moving<\/h1>/);
assert.match(shoeCare, /Suede and nubuck/);
assert.match(shoeCare, /href="\/pages\/materials"/);

const cart = renderPage(store, "/cart");
const helpPage = renderPage(store, "/pages/help");
assert.match(helpPage, /<h1>Help<\/h1>/);
for (const topic of ["sizing", "order", "shipping", "returns", "care", "claim", "contact"]) assert.match(helpPage, new RegExp(`id="${topic}"`), `help page has ${topic}`);
assert.match(home, /class="utility-text" href="\/pages\/size-guide" data-size-guide-header/, "header links the size guide");
assert.match(home, /class="utility-text" href="\/pages\/help"/, "header links help");
assert.match(home, /<div class="announcement">[\s\S]*?country-switcher/, "delivery country sits in the black bar");
assert.match(home, /data-help-widget/, "pages carry the help panel");
// Language switch: only when the market offers two languages, and links keep the page.
assert.doesNotMatch(home, /data-language-choice/, "one-language markets get no language switch");
const eurRoutes = [{ pathPrefix: "", locale: "en" }, { pathPrefix: "/de", locale: "de" }];
const eurEnglish = renderPage({ ...store, localeRoutes: eurRoutes, pathPrefix: "", marketReturnTo: "/pages/help?x=1" }, "/pages/help");
assert.match(eurEnglish, /<a href='\/de\/pages\/help\?x=1' hreflang="de" lang="de" data-language-choice="\/de">/, "English page links its German version");
assert.match(eurEnglish, /<a href='\/pages\/help\?x=1' hreflang="en" lang="en" data-language-choice="" aria-current="true">/, "current language is marked");
assert.match(eurEnglish, /class="language-options"[\s\S]*?Deutsch/, "the country dialog lists the languages");
const eurGerman = renderPage({ ...store, locale: "de", localeRoutes: eurRoutes, pathPrefix: "/de", marketReturnTo: "/de/" }, "/pages/help");
assert.match(eurGerman, /<a href='\/' hreflang="en"/, "German page links English without the /de prefix");
assert.match(eurGerman, /<a href='\/de\/' hreflang="de"[^>]*aria-current="true"/);
assert.match(eurGerman, /<html lang="de">/);
// French: every interface text has a French version, and the switch lists EN | FR | DE | NO.
const allRoutes = [{ pathPrefix: "", locale: "en" }, { pathPrefix: "/nb", locale: "nb-NO" }, { pathPrefix: "/de", locale: "de" }, { pathPrefix: "/fr", locale: "fr" }];
const frenchHelp = renderPage({ ...store, locale: "fr", localeRoutes: allRoutes, pathPrefix: "/fr", marketReturnTo: "/fr/pages/help" }, "/pages/help");
assert.match(frenchHelp, /<html lang="fr">/);
assert.match(frenchHelp, /<h1>Aide<\/h1>/, "help page in French");
assert.match(frenchHelp, /Guide des tailles/, "header in French");
assert.deepEqual([...frenchHelp.matchAll(/<nav class="language-switch"[\s\S]*?<\/nav>/g)][0][0].match(/data-language-choice="[^"]*"/g), ['data-language-choice=""', 'data-language-choice="/fr"', 'data-language-choice="/de"', 'data-language-choice="/nb"'], "language order EN | FR | DE | NO");
assert.match(frenchHelp, /<a href='\/de\/pages\/help' hreflang="de"/, "French page links German without the /fr prefix");
assert.doesNotMatch(cart, /data-help-widget/, "the cart keeps its checkout button clear");
assert.equal((home.match(/data-help-item/g) || []).length, (helpPage.match(/<details>/g) || []).length, "panel and page share the same questions");
assert.match(cart, /data-cart-root/);
assert.match(cart, /data-checkout-start/);
assert.match(story, /story-product-rail/);
assert.match(story, /data-nav-toggle/);

const collection = renderCollectionPage(store, "sneakers");
assert.match(collection, /data-filter-count>1<\/b> items/);
assert.match(collection, /allrounder-y-white/);
assert.match(collection, /class="collection-filters"/);
assert.match(collection, /<summary>Color<\/summary>/);
assert.match(collection, /class="facet-options color-options"/);
assert.match(collection, /class="color-swatch"/);
assert.match(collection, /data-card-slide/);
assert.match(collection, /data-card-next/);
assert.match(collection, /data-card-quick-add/);
assert.match(collection, /data-card-product/);
assert.match(collection, /data-quick-add-dialog/);
assert.match(collection, /data-sort-menu/);
assert.match(collection, /value="manual" role="option"/);
assert.doesNotMatch(collection, /value="most-relevant"|value="best-selling"/);
assert.match(collection, /value="title-descending" role="option"/);
assert.match(collection, /value="price-ascending" role="option"/);
assert.doesNotMatch(collection, /value="created-descending"/);
assert.doesNotMatch(collection, /<select data-sort>/);
assert.match(collection, /11111111-1111-4111-8111-111111111111/);
assert.doesNotMatch(collection, /cdn\.shopify\.com/);

const page = renderProductPage(store, product, {
  "11111111-1111-4111-8111-111111111111": true,
  "22222222-2222-4222-8222-222222222222": false,
});
assert.match(page, /data-add-to-cart/);
assert.match(page, /11111111-1111-4111-8111-111111111111/);
assert.match(page, /application\/ld\+json/);
assert.match(page, /schema\.org\/InStock/);
assert.match(page, /data-gallery-srcset/);
assert.match(page, /White leather sneaker/);
assert.match(page, /Allrounder Y \(White Leather\) – side view/);
assert.match(page, /You may also like/);
assert.match(page, /purchase-assurance/);
assert.match(page, /Four generations of shoemakers/);
assert.match(page, /Size guide/);

const sitemap = renderSitemap(store);
assert.match(sitemap, /products\/allrounder-y-white/);
assert.match(sitemap, /collections\/sneakers/);

const root = path.resolve(import.meta.dirname, "..");
for (const file of [
  "public/index.html", "public/assets/store.js", "public/assets/store.css",
]) await access(path.join(root, file));

console.log("New Movements storefront checks passed.");

const womenContext = { url: new URL("https://shop.example/search?q=white&view=women") };
const search = renderPage(store, "/search", womenContext);
assert.match(search, /3 results for/);
assert.match(search, /href="\/products\/allrounder-y-white\?view=women"/);
assert.match(search, /name="view" value="women"/);
assert.match(search, /href="\/search\?view=men&amp;q=white"/);
assert.match(search, /href="\/collections\/sneakers\?view=women"/);
assert.match(search, /data-card-quick-add/);
assert.match(search, /srcset=/);
assert.match(search, /data-newsletter-form/);
assert.match(search, /name="email" type="email"/);
assert.match(search, /aria-label="Instagram"/);

// Numeric ranges retain published half sizes and keep the overlapping variant identity.
const { productView } = await import("../merchandising.mjs");
const rangeProduct = { ...product, variants: [35, 39, 42, 46.5, 48, 49].map((size) => ({ id: String(size), price: 2595, options: [{ name: "Size", value: String(size) }] })) };
assert.deepEqual(productView(rangeProduct, "women").variants.map((variant) => variant.id), ["35", "39", "42"]);
assert.deepEqual(productView(rangeProduct, "men").variants.map((variant) => variant.id), ["39", "42", "46.5", "48"]);
assert.equal(productView(rangeProduct, "women").variants[1], productView(rangeProduct, "men").variants[0]);

// Curated ReAI metadata owns the title and description; the brand suffix is still appended once.
const productMetadata = renderProductPage(store, product);
assert.match(productMetadata, /<title>Wool-Lined Water-Resistant Sneakers \u2013 Allrounder Y White Leather \| New Movements<\/title>/);
assert.match(productMetadata, /name="description" content="Water-resistant White Leather winter sneakers with wool lining and an anti-slip rubber sole\. Handcrafted in Portugal, designed in Oslo\."/);
assert.match(renderCollectionPage(store, "sneakers"), /<title>Sneakers \u2013 Vegan, Leather and Suede Styles \| New Movements<\/title>/);
assert.match(renderCollectionPage(store, "sneakers"), /name="description" content="Every New Movements sneaker, handcrafted in Portugal\."/);
// Without curated metadata the published name still carries the page.
assert.match(renderProductPage(store, store.products[1]), /<title>Zen \(White\) Sneakers \| New Movements<\/title>/);
// The men and women collections are their own size view, so curated metadata still describes them.
assert.match(renderCollectionPage(store, "men"), /<title>Men\u2019s Shoes \u2013 Vegan Sneakers, Boots and Loafers \| New Movements<\/title>/);
assert.match(renderCollectionPage(store, "men"), /name="description" content="Men\u2019s shoes in EU sizes 35\u201347\."/);
// Curated metadata owns <title>; the page heading stays the collection's own name.
assert.match(renderCollectionPage(store, "men"), /<h1>Men&#39;s Shoes<\/h1>/);
assert.match(renderCollectionPage(store, "sneakers"), /<h1>Sneakers<\/h1>/);
assert.match(renderCollectionPage(store, "loafers"), /<h1>Loafers<\/h1>/);
// Women/men collections offer the footwear categories that exist, keeping the size view.
assert.match(renderCollectionPage(store, "women"), /<nav class="category-views"[^>]*><h2 id="category-views-heading" class="sr-only">Shoes by category<\/h2><div data-category-row><a href="\/collections\/women" aria-current="page">All shoes<\/a><a href="\/collections\/sneakers\?view=women">Sneakers<\/a><\/div><\/nav>/);
assert.match(renderCollectionPage(store, "sneakers", { url: new URL("https://newmovements.com/collections/sneakers?view=men") }), /<a href="\/collections\/men">All shoes<\/a><a href="\/collections\/sneakers\?view=men" aria-current="page">Sneakers<\/a>/);
assert.doesNotMatch(renderCollectionPage(store, "new-arrivals"), /class="category-views"/);
assert.match(renderCollectionPage(store, "women"), /<title>Women&#39;s Shoes \| New Movements<\/title>/);
// A view on top of another collection is a filtered variant and keeps the generated copy.
assert.match(renderCollectionPage(store, "sneakers", { url: new URL("https://newmovements.com/collections/sneakers?view=women") }), /<title>Women&#39;s Sneakers \| New Movements<\/title>/);
assert.match(renderPage(store, "/search"), /name="robots" content="noindex,follow"/);
assert.match(renderCollectionPage(store, "sneakers", { url: new URL("https://newmovements.com/collections/sneakers?filter.v.availability=1") }), /name="robots" content="noindex,follow"/);
assert.doesNotMatch(sitemap, /<loc>[^<]*\/(?:cart|search|order\/complete)<\/loc>/);

// Locale projections must preserve canonical machine fields while changing
// display copy, otherwise size views and collection filters silently empty.
const norwegianStore = localizeStorefront({ ...store, locale: "nb-NO", pathPrefix: "/nb" }, "nb-NO");
// Names and alt text are translated in ReAI, so the locale projection must leave them alone.
assert.equal(norwegianStore.products[0].title, product.title);
assert.equal(norwegianStore.collections.find((collection) => collection.handle === "women").title, "Women");
assert.equal(norwegianStore.products[0].variants[0].options[0].name, "Size");
assert.equal(norwegianStore.products[0].variants[0].options[0].displayName, "Størrelse");
assert.equal(norwegianStore.products[0].productType, product.productType);
assert.equal(norwegianStore.products[0].displayProductType, product.productType);
const norwegianCollection = renderCollectionPage(norwegianStore, "women", { locale: "nb-NO", pathPrefix: "/nb", url: new URL("https://newmovements.com/nb/collections/women") });
assert.match(norwegianCollection, /<title>Damesko \| New Movements<\/title>/);
// Curated metadata arrives already translated from the Site API and is rendered as delivered.
const norwegianCurated = { ...norwegianStore, collections: norwegianStore.collections.map((collection) => collection.handle === "men"
  ? { ...collection, seoTitle: "Herresko \u2013 veganske sneakers, st\u00f8vler og loafers" } : collection) };
assert.match(renderCollectionPage(norwegianCurated, "men", { locale: "nb-NO", pathPrefix: "/nb", url: new URL("https://newmovements.com/nb/collections/men") }),
  /<title>Herresko \u2013 veganske sneakers, st\u00f8vler og loafers \| New Movements<\/title>/);
assert.match(norwegianCollection, /class="product-card/);
assert.match(norwegianCollection, /href="\/nb\/products\//);
assert.match(norwegianCollection, /href="\/assets\/store\.css\?v=/);
assert.doesNotMatch(norwegianCollection, /(?:src|href)="\/nb\/(?:assets|brand-assets)\//);
assert.match(collection, /<template data-card-image><picture>/);
const seasonalHome = renderHomePage({ ...store, products: [...store.products, { ...product, handle: "cloud-boot-black" }] }, { availability: { [product.variants[0].id]: true } });
const seasonalRail = seasonalHome.match(/class="product-grid home-product-strip"[\s\S]*?<\/section>/)?.[0];
assert.ok(seasonalRail);
assert.doesNotMatch(seasonalRail, /fetchpriority="high"/);
assert.match(seasonalRail, /loading="lazy"/);
const norwegianProduct = renderProductPage(norwegianStore, norwegianStore.products[0], { [product.variants[0].id]: true }, { locale: "nb-NO", pathPrefix: "/nb", url: new URL("https://newmovements.com/nb/products/allrounder-y-white") });
assert.match(norwegianProduct, /https:\/\/newmovements\.com\/nb\/products\/allrounder-y-white\?variant=/);

const careProduct = { ...product, title: "Shoe Cleaner", variants: [{ ...product.variants[0], options: [{ name: "Size", value: "One size" }] }] };
const carePage = renderProductPage(store, careProduct);
assert.doesNotMatch(carePage, /Unisex footwear designed|class="product-promises"/);

// Publication and exact membership are authoritative; unavailable collections are never inferred from product names.
assert.equal(renderCollectionPage(store, "seasonal"), null);
const emptyCollectionStore = { ...store, collections: [...store.collections, { id: "empty", handle: "seasonal", title: "Seasonal", products: [] }] };
assert.doesNotMatch(renderCollectionPage(emptyCollectionStore, "seasonal"), /class="product-card"/);
assert.doesNotMatch(renderPage(emptyCollectionStore, "/collections"), /href="\/collections\/seasonal"/);
// An empty collection stays crawlable, but a retired one redirects and must leave the sitemap.
assert.match(renderSitemap(emptyCollectionStore), /<loc>https:\/\/newmovements.com\/collections\/seasonal<\/loc>/);
const retiredCollectionStore = { ...store, collections: [...store.collections, { id: "retired", handle: "home", title: "Home", products: [] }] };
assert.doesNotMatch(renderSitemap(retiredCollectionStore), /<loc>https:\/\/newmovements.com\/collections\/home<\/loc>/);

const unknownStockPage = renderProductPage(store, product, { [product.variants[0].id]: null });
assert.match(unknownStockPage, /Live availability could not be checked/);
assert.match(unknownStockPage, /data-available="unknown"/);
assert.doesNotMatch(unknownStockPage, /Sold out\. Get notified/);
// Classic uses the Sneakers chart (merchant-approved 2026-11-25); Allrounder S still has none.
assert.equal(sizeChartForProduct({ handle: "classic-vegan-black-white" }), "sneakers");
assert.equal(sizeChartForProduct({ handle: "allrounder-s-beige-black" }), "sneakers");
assert.equal(sizeChartForProduct({ handle: "high-flow-boot-black" }), "boots");
assert.equal(sizeChartForProduct({ handle: "zipper-boot-black" }), "boots");
assert.equal(sizeChartForProduct({ handle: "raw-loafer-full-grain-brown" }), "loafers");
assert.equal(sizeChartForProduct({ handle: "organotex-leather-wax" }), "");
// The Price filter offers one-click price sorting through the same sort_by parameter.
assert.match(renderCollectionPage(store, "sneakers"), /<button type="submit" name="sort_by" value="price-ascending" aria-pressed="false">Lowest price first<\/button><button type="submit" name="sort_by" value="price-descending" aria-pressed="false">Highest price first<\/button>/);
assert.match(renderCollectionPage(store, "sneakers", { url: new URL("https://newmovements.com/collections/sneakers?sort_by=price-descending") }), /value="price-descending" aria-pressed="true"/);

// Gift cards: sold only from /pages/gift-cards, priced in the market currency, never listed with shoes.
{
  const giftCard = {
    id: "00000000-0000-4000-8000-0000000000aa", handle: "gift-card", title: "Gift Card", productType: "Gift Cards", images: [],
    variants: [
      { id: "aaaaaaaa-0000-4000-8000-000000000002", price: 150, options: [{ name: "Value", value: "NOK 1 500" }] },
      { id: "aaaaaaaa-0000-4000-8000-000000000001", price: 100, options: [{ name: "Value", value: "NOK 1 000" }] },
    ],
  };
  const giftStore = { ...store, currency: "EUR", products: [...store.products, giftCard], collections: [...store.collections, { id: "cg", handle: "all-gifts", title: "Gifts", products: [{ handle: "gift-card" }] }] };
  const giftPage = renderPage(giftStore, "/pages/gift-cards");
  assert.match(giftPage, /class="gift-card-page"/);
  assert.match(giftPage, /data-variant-choice="aaaaaaaa-0000-4000-8000-000000000001" aria-pressed="false">EUR\s?100<\/button><button[^>]*data-variant-choice="aaaaaaaa-0000-4000-8000-000000000002"/);
  assert.doesNotMatch(giftPage, /NOK 1 000/);
  assert.match(giftPage, /data-add-to-cart data-choose-label="Choose an amount"/);
  assert.doesNotMatch(renderCollectionPage(giftStore, "all"), /products\/gift-card|Gift Card</);
  assert.equal(renderCollectionPage(giftStore, "all-gifts").includes('href="/products/gift-card'), false);
  assert.doesNotMatch(renderSitemap(giftStore), /products\/gift-card/);
  // Without a published gift card the page stays customer care.
  assert.doesNotMatch(renderPage(store, "/pages/gift-cards"), /class="gift-card-page"/);
  // The mobile menu and footer link the gift card page, like the desktop Men and Women menus.
  const allCollectionHtml = renderCollectionPage(giftStore, "all");
  assert.match(allCollectionHtml, /<nav class="mobile-nav"[^]*?href="\/pages\/gift-cards">Gift card<\/a>[^]*?<\/nav>/);
  assert.match(allCollectionHtml, /<footer class="site-footer"[^]*?href="\/pages\/gift-cards">Gift card<\/a>[^]*?<\/footer>/);
  // Gift cards are discoverable in search (EN, NB, and women/men views) and link to /pages/gift-cards.
  for (const q of ["gift", "gift card", "giftcard", "gavekort"]) {
    const searchHtml = renderPage(giftStore, "/search", { url: new URL(`https://newmovements.com/search?q=${encodeURIComponent(q)}&view=women`) });
    assert.match(searchHtml, /1 result for/);
    assert.match(searchHtml, /<article class="product-card">[^]*?href="\/pages\/gift-cards"[^]*?>Gift card<\/a>/);
    assert.doesNotMatch(searchHtml, /data-card-quick-add/);
  }
  const nbGiftStore = localizeStorefront({ ...giftStore, locale: "nb-NO", pathPrefix: "/nb" }, "nb-NO");
  const nbSearchHtml = renderPage(nbGiftStore, "/search", { locale: "nb-NO", pathPrefix: "/nb", url: new URL("https://newmovements.com/nb/search?q=gavekort") });
  assert.match(nbSearchHtml, /1 treff for/);
  assert.match(nbSearchHtml, /href="\/nb\/pages\/gift-cards"[^]*?>Gavekort<\/a>/);
  // Shoe-size searches do not match the gift card.
  const sizeSearchHtml = renderPage(giftStore, "/search", { url: new URL("https://newmovements.com/search?q=40") });
  const sizeResults = sizeSearchHtml.match(/<div data-search-results>([\s\S]*?)<\/div>/)?.[1] || "";
  assert.doesNotMatch(sizeResults, /pages\/gift-cards/);
}

// Women/men views keep the ReAI image order (studio shots first) and only hide the other audience.
{
  const { productView } = await import("../merchandising.mjs");
  const img = (name) => ({ url: `https://app.reai.no/media/product-images/x/${name}.avif`, alt: "" });
  const shoe = { handle: "low-cloud-camel-brown", variants: [{ id: "a", options: [{ name: "Size", value: "38" }] }, { id: "b", options: [{ name: "Size", value: "44" }] }],
    images: ["model-her-close", "lowcloud-side-camel", "bootsole-cognac", "street-women", "lowcloud-back-camel", "close-him"].map(img) };
  const names = (view) => productView(shoe, view).images.map((image) => image.url.split("/").pop().replace(".avif", ""));
  assert.deepEqual(names("women"), ["lowcloud-side-camel", "lowcloud-back-camel", "model-her-close", "bootsole-cognac", "street-women"]);
  assert.deepEqual(names("men"), ["lowcloud-side-camel", "lowcloud-back-camel", "bootsole-cognac", "close-him"]);
}

// Shoe Cleaner is no longer offered in the bag, but still counts as shoe care for the gift.
{
  const { CART_UPSELL_HANDLES, SHOE_CARE_HANDLES } = await import("../merchandising.mjs");
  assert.equal(CART_UPSELL_HANDLES.includes("organotex-shoe-cleaner"), false);
  assert.ok(SHOE_CARE_HANDLES.includes("organotex-shoe-cleaner"));
  assert.ok(CART_UPSELL_HANDLES.every((handle) => SHOE_CARE_HANDLES.includes(handle)));
}

// The gift card visual shows the NOK 3 000 step by default, in the market's currency.
{
  const steps = [[1000, 100], [3000, 300], [1500, 150]];
  const giftCard = { id: "gc", handle: "gift-card", title: "Gift Card", productType: "Gift Cards", images: [],
    variants: steps.map(([nok, eur], i) => ({ id: `bbbbbbbb-0000-4000-8000-00000000000${i}`, price: eur, options: [{ name: "Value", value: `NOK ${nok.toLocaleString("nb-NO")}` }] })) };
  const page = renderPage({ ...store, currency: "EUR", products: [...store.products, giftCard] }, "/pages/gift-cards");
  assert.match(page, /gift-card-visual-amount" data-product-price>EUR\s?300</);
}

// Waterproofing spray (aerosol) is Norway only: no gift and no bag suggestion outside NOK.
{
  const { giftOfferActive } = await import("../gift-offer.mjs");
  const { upsellHandlesFor } = await import("../merchandising.mjs");
  const before = Date.parse("2026-12-01T12:00:00Z");
  assert.equal(giftOfferActive("NOK", before), true);
  for (const currency of ["EUR", "USD", "SEK", "GBP"]) assert.equal(giftOfferActive(currency, before), false);
  assert.ok(upsellHandlesFor("NOK").includes("organotex-waterproofing-spray"));
  assert.equal(upsellHandlesFor("EUR").includes("organotex-waterproofing-spray"), false);
  assert.ok(upsellHandlesFor("EUR").includes("organotex-leather-wax"));
}

// Feature badges: wool and waterproof only when ReAI says so; variant badges follow the title.
{
  const { productHighlights } = await import("../product-highlights.mjs");
  const wool = { key: "footwear-material", values: [{ label: "Wool", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/17020" }] }] };
  const waterproof = { key: "shoe-features", values: [{ label: "Waterproof", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/22940" }] }] };
  assert.deepEqual(productHighlights({ productType: "Allrounder Y", attributes: [wool] }), ["water-repellent", "wool-lining", "memory-foam", "rubber-grip-sole"]);
  assert.deepEqual(productHighlights({ productType: "Norwegian Sneaker", attributes: [] }), ["water-repellent", "memory-foam", "rubber-grip-sole"]);
  assert.deepEqual(productHighlights({ productType: "Space Boot", attributes: [wool, waterproof] }), ["waterproof", "wool-lining", "side-zipper", "rubber-grip-sole"]);
  assert.deepEqual(productHighlights({ productType: "Cloud Boot", attributes: [wool, waterproof] }), ["waterproof", "wool-lining", "cowhide", "rubber-grip-sole"]);
  assert.deepEqual(productHighlights({ productType: "Moss", attributes: [] }), ["cow-suede", "cow-lining", "easy-slip-on", "rubber-grip-sole"]);
  assert.deepEqual(productHighlights({ productType: "Loafer", title: "Loafer Raw Suede (Black)" }), ["easy-slip-on", "natural-recycled-sole", "gold-italian-suede"]);
  assert.deepEqual(productHighlights({ productType: "Loafer", title: "Raw Loafer Suede (Black)" }), ["easy-slip-on", "natural-recycled-sole", "gold-italian-suede"]);
  assert.deepEqual(productHighlights({ productType: "Loafer", title: "Raw Loafer Full Grain (Brown)" }), ["easy-slip-on", "natural-recycled-sole"]);
  assert.deepEqual(productHighlights({ productType: "Loafer", title: "Loafer Polido Leather (Black)" }), ["easy-slip-on", "natural-recycled-sole"]);
  assert.deepEqual(productHighlights({ productType: "Zen", title: "Zen Air (Offwhite)", attributes: [wool] }), ["running-shoe", "light-anti-slip-sole", "gold-suede"]);
  assert.deepEqual(productHighlights({ productType: "Zen", title: "Zen (Black)" }), ["running-shoe", "light-anti-slip-sole", "water-resistant"]);
  assert.deepEqual(productHighlights({ productType: "Original", title: "Original Technical Textile (White)" }), ["wave-design", "natural-recycled", "vegan-textile"]);
  assert.deepEqual(productHighlights({ productType: "Original", title: "Original Leather (White)" }), ["wave-design", "natural-recycled", "gold-italian-leather"]);
  assert.deepEqual(productHighlights({ productType: "Classic", title: "Classic Leather (White)" }), ["gold-italian-leather", "stitched-glued", "running-shoe"]);
  assert.deepEqual(productHighlights({ productType: "Classic", title: "Classic Low Technical Textile (Nobuck Blue)" }), ["spanish-textile", "breathable", "water-resistant", "vegan"]);
  assert.deepEqual(productHighlights({ productType: "Shoe Care", title: "Leather wax" }), []);
  const { productHighlightLabels } = await import("../product-highlights.mjs");
  assert.deepEqual(productHighlightLabels({ productType: "Moss" }, (en, nb) => nb), ["Semsket kuskinn", "Fôr i kuskinn", "Lett å ta på", "Gummisåle med godt grep"]);
}
