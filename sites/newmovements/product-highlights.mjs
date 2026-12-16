// Key features shown as badges under the product name and on product cards.
//
// Each model lists its badges in display order (Martin, 2026-12-08). A badge shows only
// when the product backs it up: waterproof and wool lining read the product's own ReAI
// attributes, so the site never claims more than the catalogue says; variant-specific
// badges read the product title; the rest hold for the whole model, as its ReAI
// description says. The merchant confirmed (2026-11-26) that every boot model except
// Moss is waterproof and wool-lined.
const WINTER_BOOT = ["waterproof", "wool-lining"];
const SIDE_ZIP_BOOT = [...WINTER_BOOT, "side-zipper", "rubber-grip-sole"];
const WINTER_SNEAKER = ["water-repellent", "wool-lining", "memory-foam", "rubber-grip-sole"];
const ALLROUNDER = ["gold-italian-leather", "vegan-textile", "running-shoe", "perforated"];
const ORIGINAL = ["wave-design", "natural-recycled"];

export const HIGHLIGHT_MODELS = Object.freeze({
  "Cloud Boot": [...WINTER_BOOT, "cowhide", "rubber-grip-sole"],
  "Low Cloud": [...WINTER_BOOT, "cowhide", "rubber-grip-sole"],
  "Space Boot": SIDE_ZIP_BOOT,
  "High Space Boot": SIDE_ZIP_BOOT,
  "Zipper Boot": SIDE_ZIP_BOOT,
  "Flow Boot": [...WINTER_BOOT, "easy-slip-on", "rubber-grip-sole"],
  "Allrounder Y": WINTER_SNEAKER,
  "Norwegian Sneaker": WINTER_SNEAKER,
  "Moss": ["cow-suede", "cow-lining", "easy-slip-on", "rubber-grip-sole"],
  "Loafer": ["easy-slip-on", "natural-recycled-sole", "gold-italian-suede"],
  "Allrounder": ALLROUNDER,
  "Allrounder S": ALLROUNDER,
  "Allrounder E": ["running-shoe", "perforated", "rubber-rand"],
  "Zen": ["running-shoe", "light-anti-slip-sole", "water-resistant", "gold-suede"],
  "Original": [...ORIGINAL, "gold-italian-leather", "vegan-textile"],
  "Original Nubuck": [...ORIGINAL, "gold-italian-nubuck"],
  // Classic Leather is Gold-certified Italian leather; Classic Technical Textile is a Spanish
  // polyester technical textile, breathable and water-resistant (Martin, 2026-12-08).
  "Classic": ["gold-italian-leather", "stitched-glued", "running-shoe", "spanish-textile", "breathable", "water-resistant", "vegan"],
});

const WAVE = '<path d="M3 14c3-4 6-4 9 0s6 4 9 0"/><path d="M3 9c3-4 6-4 9 0s6 4 9 0"/>';
const DROP = '<path d="M12 3.5s5.5 6 5.5 10.2a5.5 5.5 0 0 1-11 0C6.5 9.5 12 3.5 12 3.5Z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>';
const WOOL = '<circle cx="12" cy="12" r="7.5"/><path d="M6 9.5c3.5-1 8.5-.5 12 2M5.5 13c4-1 9-.3 12.5 2.2M8 18c1.5-2.5 5-4 9-3.5"/>';
const SOLE = '<path d="M3.5 13.5h10.5c2.8 0 5.2-1.2 6.5-3.2l.5 3.2v2.8H3.5Z"/><path d="M6 16.3v1.6M9 16.3v1.6M12 16.3v1.6M15 16.3v1.6M18 16.3v1.6"/>';
const LEATHER = '<path d="M7 4h10l2 4-2 12H7L5 8Z"/><path d="M9 9h6M9 13h6"/>';
const SEAL = '<circle cx="12" cy="10" r="5.5"/><path d="m9.5 15-1.5 5.5 4-2 4 2-1.5-5.5"/><path d="m10 10 1.5 1.5L14.5 8.5"/>';
const ZIP = '<path d="M12 3v18"/><path d="M10 6h4M10 9h4M10 12h4"/><rect x="9.5" y="14" width="5" height="5" rx="1"/>';
const ARROW = '<path d="M4 12h12"/><path d="m12 7 5 5-5 5"/><path d="M20 5v14"/>';
const RUN = '<path d="M3.5 15h8l3-4 3 1.5c1.5.7 3 1.5 3 3.5v1H3.5Z"/><path d="M8 11.5 10 9M11 12.5l2-2.5"/>';
const AIR = '<path d="M4 9h10a2.5 2.5 0 1 0-2.5-2.5"/><path d="M4 13h14a2.5 2.5 0 1 1-2.5 2.5"/><path d="M4 17h6"/>';
const LEAF = '<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14Z"/><path d="M5 19 13 11"/>';
const DOT = '<circle cx="12" cy="12" r="7.5"/>';

const BADGES = {
  "waterproof": [DROP, "Waterproof", "Vanntett", "Wasserdicht"],
  "water-repellent": [DROP, "Water-repellent", "Vannavvisende", "Wasserabweisend"],
  "water-resistant": [DROP, "Water-resistant", "Vannavvisende", "Wasserabweisend"],
  "wool-lining": [WOOL, "100% wool lining", "100 % ullfôr", "100 % Wollfutter"],
  // The badge stays short; the Features section spells out the grip.
  "rubber-grip-sole": [SOLE, "Rubber sole", "Gummisåle", "Gummisohle", ["Rubber grip sole", "Gummisåle med godt grep", "Griffige Gummisohle", "Semelle en caoutchouc adhérente"]],
  "cowhide": [LEATHER, "100% cowhide", "100 % kuskinn", "100 % Rindsleder"],
  "natural-recycled-sole": [SOLE, "Natural and recycled rubber sole", "Såle av naturlig og resirkulert gummi", "Sohle aus Natur- und Recyclinggummi"],
  "light-anti-slip-sole": [SOLE, "Lightweight anti-slip sole", "Lett, sklisikker såle", "Leichte, rutschfeste Sohle"],
  "rubber-rand": [SOLE, "Rubber rand", "Gummirand", "Gummirand"],
  "memory-foam": [DOT, "Memory foam insole", "Memory foam-såle", "Memory-Foam-Einlegesohle"],
  "side-zipper": [ZIP, "Side zipper", "Glidelås på siden", "Seitlicher Reißverschluss"],
  "easy-slip-on": [ARROW, "Easy slip-on", "Lett å ta på", "Leicht anzuziehen"],
  "cow-suede": [LEATHER, "Cow suede leather", "Semsket kuskinn", "Rindsveloursleder"],
  "cow-lining": [LEATHER, "Cow lining", "Fôr i kuskinn", "Rindslederfutter"],
  "gold-italian-leather": [SEAL, "Gold-certified Italian leather", "Gullsertifisert italiensk skinn", "Gold-zertifiziertes italienisches Leder"],
  "gold-italian-suede": [SEAL, "Gold-certified Italian suede", "Gullsertifisert italiensk semsket skinn", "Gold-zertifiziertes italienisches Veloursleder"],
  "gold-italian-nubuck": [SEAL, "Gold-certified Italian nubuck", "Gullsertifisert italiensk nubuck", "Gold-zertifiziertes italienisches Nubukleder"],
  "gold-suede": [SEAL, "Gold-certified suede", "Gullsertifisert semsket skinn", "Gold-zertifiziertes Veloursleder"],
  "running-shoe": [RUN, "Running-shoe construction", "Løpeskokonstruksjon", "Laufschuh-Konstruktion"],
  "perforated": [AIR, "Perforated, breathable", "Perforert og pustende", "Perforiert und atmungsaktiv"],
  "wave-design": [WAVE, "Signature wave design", "Signatur-bølgedesign", "Charakteristisches Wellendesign"],
  "natural-recycled": [LEAF, "Natural and recycled materials", "Naturlige og resirkulerte materialer", "Natürliche und recycelte Materialien"],
  "vegan-textile": [LEAF, "Vegan technical textile", "Vegansk teknisk tekstil", "Veganes Technik-Textil"],
  "vegan": [LEAF, "Vegan", "Vegansk", "Vegan"],
  "spanish-textile": [LEAF, "Spanish technical textile", "Spansk teknisk tekstil", "Spanisches Technik-Textil"],
  "breathable": [AIR, "Breathable", "Pustende", "Atmungsaktiv"],
    "stitched-glued": [DOT, "Stitched and glued", "Sydd og limt", "Genäht und geklebt"],
};

// Taxonomy value ids stay the same in every language; labels are localized.
const hasTaxonomyValue = (product, key, id) =>
  (product.attributes?.find((attribute) => attribute.key === key)?.values || [])
    .some((value) => (value.taxonomyValues || []).some((taxonomyValue) => taxonomyValue.id === id));
const titled = (product, pattern) => pattern.test(product?.title || "");

const technicalAllrounder = (product) => /^allrounder-white-/.test(product?.handle || "");

// Badges missing here hold for every product of the models that list them.
const BACKED_BY = {
  "waterproof": (product) => hasTaxonomyValue(product, "shoe-features", "gid://shopify/TaxonomyValue/22940"),
  // Wool lining needs Wool in ReAI: some Norwegian Sneaker Technical Textile variants have none.
  "wool-lining": (product) => hasTaxonomyValue(product, "footwear-material", "gid://shopify/TaxonomyValue/17020"),
  "gold-italian-suede": (product) => titled(product, /\bRaw (Loafer )?Suede\b/i),
  // Original and Classic: only the leather colours are Gold-certified Italian leather.
  // Allrounder comes in both: SKU B1… (allrounder-white-*) is technical textile, A1… and A3… are leather (Martin, 2026-12-16).
  "gold-italian-leather": (product) => !technicalAllrounder(product) && (!["Original", "Classic"].includes(product.productType) || titled(product, /\bLeather\b/i)),
  "vegan-textile": (product) => technicalAllrounder(product) || titled(product, /\bTechnical Textile\b/i),
  // Zen: plain and Technical Nubuck are water-resistant; Suede and Air are Gold-certified suede.
  // Classic: only the technical textile is water-resistant.
  "water-resistant": (product) => product.productType === "Classic" ? titled(product, /\bTechnical Textile\b/i) : !titled(product, /\bZen (Suede|Air)\b/i),
  "gold-suede": (product) => titled(product, /\bZen (Suede|Air)\b/i),
  // Classic: leather colours get Gold-certified Italian leather, stitched and glued and running-shoe
  // construction; technical textile colours get the textile, breathable, water-resistant and vegan.
  "stitched-glued": (product) => titled(product, /\bLeather\b/i),
  "running-shoe": (product) => product.productType !== "Classic" || titled(product, /\bLeather\b/i),
  "spanish-textile": (product) => titled(product, /\bTechnical Textile\b/i),
  "breathable": (product) => titled(product, /\bTechnical Textile\b/i),
  "vegan": (product) => titled(product, /\bTechnical Textile\b/i),
};

/** Returns the badge keys this product earns, in display order. */
export function productHighlights(product) {
  const keys = HIGHLIGHT_MODELS[product?.productType] || [];
  return keys.filter((key) => (BACKED_BY[key] || (() => true))(product));
}

// French badge labels, kept beside BADGES so the [icon, en, nb, de] rows stay unchanged.
const FRENCH_BADGES = {
 "waterproof": {
  "short": "Imperméable"
 },
 "water-repellent": {
  "short": "Déperlant"
 },
 "water-resistant": {
  "short": "Résistant à l’eau"
 },
 "wool-lining": {
  "short": "Doublure 100 % laine"
 },
 "rubber-grip-sole": {
  "short": "Semelle en caoutchouc",
  "long": "Semelle en caoutchouc adhérente"
 },
 "cowhide": {
  "short": "100 % cuir de vache"
 },
 "natural-recycled-sole": {
  "short": "Semelle en caoutchouc naturel et recyclé"
 },
 "light-anti-slip-sole": {
  "short": "Semelle légère antidérapante"
 },
 "rubber-rand": {
  "short": "Bande de caoutchouc"
 },
 "memory-foam": {
  "short": "Semelle intérieure à mémoire de forme"
 },
 "side-zipper": {
  "short": "Zip latéral"
 },
 "easy-slip-on": {
  "short": "Facile à enfiler"
 },
 "cow-suede": {
  "short": "Daim de vache"
 },
 "cow-lining": {
  "short": "Doublure en cuir de vache"
 },
 "gold-italian-leather": {
  "short": "Cuir italien certifié Gold"
 },
 "gold-italian-suede": {
  "short": "Daim italien certifié Gold"
 },
 "gold-italian-nubuck": {
  "short": "Nubuck italien certifié Gold"
 },
 "gold-suede": {
  "short": "Daim certifié Gold"
 },
 "running-shoe": {
  "short": "Construction de chaussure de running"
 },
 "perforated": {
  "short": "Perforé et respirant"
 },
 "wave-design": {
  "short": "Motif vague emblématique"
 },
 "natural-recycled": {
  "short": "Matériaux naturels et recyclés"
 },
 "vegan-textile": {
  "short": "Textile technique vegan"
 },
 "vegan": {
  "short": "Vegan"
 },
 "spanish-textile": {
  "short": "Textile technique espagnol"
 },
 "breathable": {
  "short": "Respirant"
 },
 "stitched-glued": {
  "short": "Cousu et collé"
 }
};

const label = (key, t) => t(...BADGES[key].slice(1, 4), FRENCH_BADGES[key]?.short);
// The Features section uses a badge's longer wording when it has one.
const longLabel = (key, t) => t(...(BADGES[key][4] || BADGES[key].slice(1, 4)), FRENCH_BADGES[key]?.long || FRENCH_BADGES[key]?.short);

/** Badge labels, for the Features section on the product page. */
export const productHighlightLabels = (product, t) => productHighlights(product).map((key) => longLabel(key, t));

/** Badges under the product name on the product page. */
export function renderProductHighlights(product, t, escapeHtml) {
  const keys = productHighlights(product);
  if (!keys.length) return "";
  return `<ul class="product-highlights" aria-label="${escapeHtml(t("Key features", "Viktige egenskaper", "Wichtige Eigenschaften", "Caractéristiques principales"))}">${keys.map((key) => `<li><svg viewBox="0 0 24 24" aria-hidden="true">${BADGES[key][0]}</svg><span>${escapeHtml(label(key, t))}</span></li>`).join("")}</ul>`;
}

/** One quiet line on product cards: the first three badges keep cards to one or two lines. */
export function renderCardHighlights(product, t, escapeHtml) {
  const keys = productHighlights(product).slice(0, 3);
  return keys.length ? `<p class="card-highlights">${keys.map((key) => escapeHtml(label(key, t))).join(" · ")}</p>` : "";
}
