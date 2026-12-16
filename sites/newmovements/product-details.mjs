// The Details and Care tabs on the product page (Martin, 2026-12-16).
//
// Details says what the shoe is made of and where, instead of repeating the badges above it.
// Every fact comes from the model's own ReAI description, its badges or the merchant; what they
// leave out is left out here too. The care steps are the care guide's (/pages/shoe-care), picked by upper.
// A product without an entry keeps its ReAI badges and materials, and gets the care for textile.
import { productHighlightLabels, productHighlights } from "./product-highlights.mjs";

// [English, Norwegian, German, French]
const ROWS = {
  protection: ["Protection", "Beskyttelse", "Schutz", "Protection"],
  upper: ["Upper", "Overdel", "Obermaterial", "Tige"],
  edge: ["Edge", "Kant", "Rand", "Bordure"],
  lining: ["Lining", "Fôr", "Futter", "Doublure"],
  insole: ["Insole", "Innleggssåle", "Einlegesohle", "Semelle intérieure"],
  sole: ["Sole", "Såle", "Sohle", "Semelle"],
  closure: ["Closure", "Lukking", "Verschluss", "Fermeture"],
  build: ["Construction", "Konstruksjon", "Konstruktion", "Construction"],
  made: ["Handmade in", "Håndlaget i", "Handgefertigt in", "Fait main"],
  developed: ["Designed in", "Designet i", "Entworfen in", "Conçu à"],
};
const FACTS = {
  "waterproof": ["Waterproof, keeps your feet dry", "Vanntett, holder føttene tørre", "Wasserdicht, hält deine Füße trocken", "Imperméable, garde vos pieds au sec"],
  // Martin, 2026-12-16: every winter boot is European cow leather.
  "thick-suede": ["Thick, premium suede, European cow leather", "Tykt, førsteklasses semsket skinn, europeisk kuskinn", "Dickes, hochwertiges Veloursleder, europäisches Rindsleder", "Daim épais de première qualité, cuir de vache européen"],
  "premium-suede": ["Premium suede, European cow leather", "Førsteklasses semsket skinn, europeisk kuskinn", "Hochwertiges Veloursleder, europäisches Rindsleder", "Daim de première qualité, cuir de vache européen"],
  "durable-suede": ["Durable suede, European cow leather", "Slitesterkt semsket skinn, europeisk kuskinn", "Strapazierfähiges Veloursleder, europäisches Rindsleder", "Daim résistant, cuir de vache européen"],
  "cow-suede": ["Cow suede", "Semsket kuskinn", "Rindsveloursleder", "Daim de vache"],
  "italian-suede": ["Gold-certified Italian suede", "Gullsertifisert italiensk semsket skinn", "Gold-zertifiziertes italienisches Veloursleder", "Daim italien certifié Gold"],
  "perforated-suede": ["Perforated Italian suede", "Perforert italiensk semsket skinn", "Perforiertes italienisches Veloursleder", "Daim italien perforé"],
  "italian-nubuck": ["Gold-certified Italian nubuck", "Gullsertifisert italiensk nubuck", "Gold-zertifiziertes italienisches Nubukleder", "Nubuck italien certifié Gold"],
  "italian-leather": ["Gold-certified Italian leather", "Gullsertifisert italiensk skinn", "Gold-zertifiziertes italienisches Leder", "Cuir italien certifié Gold"],
  "smooth-leather": ["Smooth, premium European cow leather", "Glatt, førsteklasses europeisk kuskinn", "Glattes, hochwertiges europäisches Rindsleder", "Cuir de vache européen lisse, de première qualité"],
  // High Flow Boot (Martin, 2026-12-16).
  "durable-napa": ["Durable Napa leather, European cow leather", "Slitesterkt nappaskinn, europeisk kuskinn", "Strapazierfähiges Nappaleder, europäisches Rindsleder", "Cuir nappa résistant, cuir de vache européen"],
  "full-grain-leather": ["Full-grain leather", "Fullnarvet skinn", "Vollnarbenleder", "Cuir pleine fleur"],
  "polido-leather": ["Polido leather with a high shine", "Polido-skinn med høyglans", "Polido-Leder mit Hochglanz", "Cuir Polido très brillant"],
  "water-repellent-leather": ["Water-repellent leather", "Vannavvisende skinn", "Wasserabweisendes Leder", "Cuir déperlant"],
  "rubberised-leather": ["Rubberised, water-repellent leather", "Gummiert, vannavvisende skinn", "Gummiertes, wasserabweisendes Leder", "Cuir caoutchouté et déperlant"],
  "rubberised-textile": ["Rubberised, water-repellent technical textile", "Gummiert, vannavvisende teknisk tekstil", "Gummiertes, wasserabweisendes Technik-Textil", "Textile technique caoutchouté et déperlant"],
  "rubberised": ["Rubberised and water-repellent", "Gummiert og vannavvisende", "Gummiert und wasserabweisend", "Caoutchoutée et déperlante"],
  "spanish-textile": ["Spanish technical textile", "Spansk teknisk tekstil", "Spanisches Technik-Textil", "Textile technique espagnol"],
  "vegan-textile": ["Vegan technical textile", "Vegansk teknisk tekstil", "Veganes Technik-Textil", "Textile technique vegan"],
  "technical-suede": ["Spanish technical suede", "Spansk teknisk semsket tekstil", "Spanisches technisches Velours", "Daim technique espagnol"],
  "technical-nubuck": ["Spanish technical nubuck", "Spansk teknisk nubuck", "Spanisches technisches Nubuk", "Nubuck technique espagnol"],
  "rubber-rand": ["Durable rubber rand", "Slitesterk gummikant", "Robuster Gummirand", "Bande de caoutchouc robuste"],
  "rubber-rand-around": ["Rubber rand all the way around", "Gummikant rundt hele støvelen", "Umlaufender Gummirand", "Bande de caoutchouc sur tout le pourtour"],
  "rubber-heel": ["Rubber at the back of the heel", "Gummi bak på hælen", "Gummi hinten an der Ferse", "Caoutchouc à l’arrière du talon"],
  "wool": ["100% wool, warm and breathable", "100 % ull, varmt og pustende", "100 % Wolle, warm und atmungsaktiv", "100 % laine, chaude et respirante"],
  "cow-leather": ["Soft cow leather", "Mykt kuskinn", "Weiches Rindsleder", "Cuir de vache souple"],
  "memory-foam": ["Memory foam", "Memory foam", "Memory Foam", "Mousse à mémoire de forme"],
  // Every winter boot (Martin, 2026-12-16).
  "boot-rubber": ["Natural and recycled rubber with good grip", "Naturlig og resirkulert gummi med godt grep", "Natur- und Recyclinggummi mit gutem Grip", "Caoutchouc naturel et recyclé, bonne adhérence"],
  "natural-recycled-rubber": ["Natural and recycled rubber", "Naturlig og resirkulert gummi", "Natur- und Recyclinggummi", "Caoutchouc naturel et recyclé"],
  "rubber": ["Rubber with good grip", "Gummi med godt grep", "Gummi mit gutem Grip", "Caoutchouc, bonne adhérence"],
  "anti-slip": ["Anti-slip rubber", "Sklisikker gummi", "Rutschfester Gummi", "Caoutchouc antidérapant"],
  "recycled-anti-slip": ["Recycled anti-slip rubber", "Resirkulert, sklisikker gummi", "Recycelter, rutschfester Gummi", "Caoutchouc recyclé antidérapant"],
  "light-anti-slip": ["Lightweight anti-slip rubber", "Lett, sklisikker gummi", "Leichter, rutschfester Gummi", "Caoutchouc léger antidérapant"],
  "side-zip": ["Side zipper", "Glidelås på siden", "Seitlicher Reißverschluss", "Zip latéral"],
  // The elastic is waterproof too (Martin, 2026-12-16).
  "elastic-sides": ["Waterproof elastic at the sides", "Vanntett strikk på sidene", "Wasserdichter Gummizug an den Seiten", "Élastique imperméable sur les côtés"],
  "elastic-plain": ["Elastic at the sides", "Strikk på sidene", "Gummizug an den Seiten", "Élastique sur les côtés"],
  "elastic-sides-tab": ["Waterproof elastic at the sides and a pull tab at the heel", "Vanntett strikk på sidene og hempe bak på hælen", "Wasserdichter Gummizug an den Seiten und Zuglasche an der Ferse", "Élastique imperméable sur les côtés et tirette au talon"],
  "flexible-laces": ["Flexible NM lace system", "Fleksibelt NM-lissesystem", "Flexibles NM-Schnürsystem", "Système de lacets NM flexible"],
  "extra-laces": ["Flexible NM lace system, with an extra set of laces", "Fleksibelt NM-lissesystem, med et ekstra sett lisser", "Flexibles NM-Schnürsystem, mit einem zusätzlichen Paar Schnürsenkel", "Système de lacets NM flexible, avec une paire de lacets supplémentaire"],
  "two-laces": ["Two sets of laces: classic and elastic rubber", "To sett lisser: klassiske og i elastisk gummi", "Zwei Paar Schnürsenkel: klassisch und aus elastischem Gummi", "Deux paires de lacets : classiques et en caoutchouc élastique"],
  "recycled-laces": ["Recycled laces", "Resirkulerte lisser", "Recycelte Schnürsenkel", "Lacets recyclés"],
  "running": ["Built like a running shoe", "Bygget som en løpesko", "Gebaut wie ein Laufschuh", "Conçue comme une chaussure de running"],
  "running-stitched": ["Built like a running shoe, with a stitched and glued sole", "Bygget som en løpesko, med sydd og limt såle", "Gebaut wie ein Laufschuh, mit genähter und geklebter Sohle", "Conçue comme une chaussure de running, avec semelle cousue et collée"],
  "strobel": ["Strobel, for lasting cushioning", "Strobel, for demping som varer", "Strobel, für langanhaltende Dämpfung", "Strobel, pour un amorti durable"],
  "felgueiras": ["Felgueiras, Portugal", "Felgueiras i Portugal", "Felgueiras, Portugal", "Felgueiras, au Portugal"],
  "portugal": ["Portugal", "Portugal", "Portugal", "Portugal"],
  "oslo": ["Oslo, by Martin Evensen, fourth-generation shoemaker", "Oslo, av Martin Evensen, skomaker i fjerde generasjon", "Oslo, von Martin Evensen, Schuhmacher in vierter Generation", "Oslo, par Martin Evensen, cordonnier de quatrième génération"],
};

// The first match wins, so exceptions stand above their family.
const WINTER_SNEAKER = { lining: "wool", insole: "memory-foam", sole: "anti-slip", build: "strobel" };
const SUEDE_BOOT = { upper: "premium-suede", edge: "rubber-rand", lining: "wool", sole: "boot-rubber" };
const LOAFER = { sole: "natural-recycled-rubber" };
const ZEN = { sole: "light-anti-slip", closure: "flexible-laces", build: "running" };
const MODELS = [
  [/^allrounder-e-/, { edge: "rubber-rand", build: "running" }],
  [/^allrounder-(leather|s)-/, { upper: "italian-leather", build: "running" }],
  // SKU B1…: the technical version of the Allrounder; A1… and A3… are leather (Martin, 2026-12-16).
  [/^allrounder-white-/, { upper: "vegan-textile", build: "running" }],
  [/^allrounder-y-white$/, { ...WINTER_SNEAKER, upper: "rubberised-leather" }],
  [/^(allrounder-y|norwegian-sneaker)-dark-blue$/, { upper: "rubberised-textile", lining: "wool", insole: "memory-foam", sole: "recycled-anti-slip", closure: "recycled-laces" }],
  [/^norwegian-sneaker-leather-(?!full-black)/, { ...WINTER_SNEAKER, upper: "water-repellent-leather" }],
  [/^(allrounder-y|norwegian-sneaker)-/, { ...WINTER_SNEAKER, upper: "rubberised" }],
  [/^classic-leather-/, { upper: "italian-leather", build: "running-stitched", made: "portugal" }],
  [/^classic-vegan-/, { upper: "spanish-textile", made: "portugal" }],
  [/^cloud-boot-camel-brown$/, { ...SUEDE_BOOT, closure: "flexible-laces" }],
  [/^cloud-boot-night-blue$/, { ...SUEDE_BOOT, upper: "thick-suede", closure: "extra-laces" }],
  [/^(cloud-boot|low-cloud)-/, { ...SUEDE_BOOT, upper: "thick-suede" }],
  [/^flow-boot-smooth-/, { upper: "smooth-leather", edge: "rubber-rand-around", lining: "wool", sole: "boot-rubber", closure: "elastic-sides-tab", made: "portugal" }],
  [/^flow-boot-/, { ...SUEDE_BOOT, upper: "durable-suede", closure: "elastic-sides" }],
  [/^high-flow-boot-/, { ...SUEDE_BOOT, upper: "durable-napa", closure: "elastic-plain" }],
  [/^(high-)?space-boot-/, { ...SUEDE_BOOT, closure: "side-zip" }],
  [/^zipper-boot-/, { ...SUEDE_BOOT, edge: "rubber-heel", closure: "side-zip" }],
  [/^loafer-polished$/, { ...LOAFER, upper: "polido-leather", lining: "cow-leather" }],
  [/^raw-loafer-full-grain-/, { ...LOAFER, upper: "full-grain-leather" }],
  [/^loafer-/, { ...LOAFER, upper: "italian-suede" }],
  [/^moss-leather-/, { upper: "cow-suede", lining: "cow-leather", sole: "rubber", closure: "two-laces" }],
  [/^original-leather-/, { upper: "italian-leather", made: "portugal" }],
  [/^original-vegan-/, { upper: "vegan-textile", made: "portugal" }],
  [/^original-/, { upper: "italian-nubuck", build: "running", made: "portugal" }],
  [/^zen-air-/, { ...ZEN, upper: "perforated-suede", closure: "extra-laces", build: "running-stitched", made: "portugal" }],
  [/^zen-suede-cognac-brown$/, { ...ZEN, upper: "italian-suede", closure: "extra-laces", build: "running-stitched", made: "portugal" }],
  [/^zen-suede-/, { ...ZEN, upper: "italian-suede" }],
  [/^zen-technical-nobuck-/, { ...ZEN, upper: "technical-nubuck" }],
  [/^zen-/, { ...ZEN, upper: "technical-suede", closure: undefined }],
];

/** The facts shown for a product, in display order: [row, fact] pairs. */
export function productDetailFacts(product) {
  const model = MODELS.find(([handle]) => handle.test(product?.handle || ""))?.[1];
  if (!model) return [];
  // Waterproof and wool lining need their ReAI attribute, exactly like their badges, so the two never disagree.
  const badges = productHighlights(product);
  const facts = { protection: badges.includes("waterproof") && "waterproof", made: "felgueiras", developed: "oslo", ...model };
  return Object.keys(ROWS).filter((row) => facts[row] && (facts[row] !== "wool" || badges.includes("wool-lining"))).map((row) => [row, facts[row]]);
}

export function renderProductDetails(product, t, escapeHtml) {
  const rows = productDetailFacts(product).map(([row, fact]) => [t(...ROWS[row]), t(...FACTS[fact])]);
  const values = (key) => product.attributes?.find((attribute) => attribute.key === key)?.values.map((value) => value.label) || [];
  const material = values("footwear-material").join(" / ") || product.material || "";
  if (material && !productDetailFacts(product).some(([row]) => row === "upper")) rows.unshift([t("Materials", "Materialer", "Materialien", "Matériaux"), material]);
  const badges = productHighlightLabels(product, t);
  const features = productDetailFacts(product).length ? [] : badges.length ? badges : values("shoe-features").filter((value) => !/unisex/i.test(value));
  return `${features.length ? `<ul>${features.map((value) => `<li>${escapeHtml(value)}</li>`).join("")}</ul>` : ""}${rows.length ? `<dl class="product-facts">${rows.map(([name, value]) => `<div><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>` : ""}`;
}

const CARE_BY_UPPER = {
  // The winter boots: proofed at the factory, and fed with grease or wax (Martin, 2026-12-16).
  "thick-suede": "suedeBoot", "premium-suede": "suedeBoot", "durable-suede": "suedeBoot", "smooth-leather": "leatherBoot", "durable-napa": "leatherBoot",
  "cow-suede": "suede", "italian-suede": "suede", "perforated-suede": "suede", "italian-nubuck": "suede",
  "italian-leather": "leather", "full-grain-leather": "leather", "water-repellent-leather": "leather",
  "polido-leather": "polished",
  "rubberised-leather": "rubberised", "rubberised-textile": "rubberised", "rubberised": "rubberised",
  "technical-suede": "technical", "technical-nubuck": "technical",
};
const SPRAY = "/products/organotex-waterproofing-spray";
const WAX = "/products/organotex-leather-wax";
const STEPS = {
  proofed: ["The boots are proofed at the factory.", "Støvlene er impregnert fra fabrikken.", "Die Boots sind ab Werk imprägniert.", "Les boots sont imperméabilisées en usine."],
  respray: [`<a href="${SPRAY}">Proof them</a> again after cleaning.`, `<a href="${SPRAY}">Impregner</a> dem på nytt etter rengjøring.`, `<a href="${SPRAY}">Imprägniere</a> sie nach der Reinigung erneut.`, `<a href="${SPRAY}">Imperméabilisez-les</a> de nouveau après le nettoyage.`],
  suedeGrease: [`Protect the leather with shoe grease or <a href="${WAX}">leather wax</a>. Suede may turn darker and smoother.`, `Beskytt skinnet med skofett eller <a href="${WAX}">lærvoks</a>. Semsket skinn kan bli mørkere og glattere.`, `Schütze das Leder mit Schuhfett oder <a href="${WAX}">Lederwachs</a>. Veloursleder kann dunkler und glatter werden.`, `Protégez le cuir avec de la graisse ou de la <a href="${WAX}">cire pour cuir</a>. Le daim peut foncer et devenir plus lisse.`],
  leatherGrease: [`Feed and protect the leather with shoe grease or <a href="${WAX}">leather wax</a>, and let it sink in.`, `Gi skinnet næring og beskyttelse med skofett eller <a href="${WAX}">lærvoks</a>, og la det trekke inn.`, `Pflege und schütze das Leder mit Schuhfett oder <a href="${WAX}">Lederwachs</a> und lass es einziehen.`, `Nourrissez et protégez le cuir avec de la graisse ou de la <a href="${WAX}">cire pour cuir</a>, et laissez pénétrer.`],
  bootBrush: ["Brush off dry dirt with a suede brush, and wipe the rubber with a damp cloth.", "Børst bort tørt smuss med en semsket børste, og tørk gummien med en fuktig klut.", "Bürste trockenen Schmutz mit einer Velourslederbürste ab und wische den Gummi feucht ab.", "Retirez la saleté sèche avec une brosse à daim, et essuyez le caoutchouc avec un chiffon humide."],
  spray: [`<a href="${SPRAY}">Proof the shoes</a> before the first wear and after cleaning.`, `<a href="${SPRAY}">Impregner</a> skoene før første bruk og etter rengjøring.`, `<a href="${SPRAY}">Imprägniere</a> die Schuhe vor dem ersten Tragen und nach der Reinigung.`, `<a href="${SPRAY}">Imperméabilisez</a> vos chaussures avant de les porter et après chaque nettoyage.`],
  suedeBrush: ["Brush off dry dirt with a suede brush.", "Børst bort tørt smuss med en semsket børste.", "Bürste trockenen Schmutz mit einer Velourslederbürste ab.", "Retirez la saleté sèche avec une brosse à daim."],
  suedeWash: ["Remove marks with lukewarm water and a little mild soap. Don’t scrub.", "Fjern flekker med lunkent vann og litt mild såpe. Ikke skrubb.", "Entferne Flecken mit lauwarmem Wasser und etwas milder Seife. Nicht schrubben.", "Retirez les taches à l’eau tiède avec un peu de savon doux. Ne frottez pas."],
  leatherWash: ["Wipe with a damp cloth and a little mild soap. Don’t soak the leather.", "Tørk av med en fuktig klut og litt mild såpe. Ikke bløtlegg skinnet.", "Wische sie mit einem feuchten Tuch und etwas milder Seife ab. Das Leder nicht durchnässen.", "Essuyez avec un chiffon humide et un peu de savon doux. Ne détrempez pas le cuir."],
  wax: [`Rub in a little neutral <a href="${WAX}">leather wax</a>, and let it sink in before you polish.`, `Gni inn litt nøytral <a href="${WAX}">lærvoks</a>, og la den trekke inn før du polerer.`, `Reibe etwas neutrales <a href="${WAX}">Lederwachs</a> ein und lass es vor dem Polieren einziehen.`, `Appliquez un peu de <a href="${WAX}">cire neutre pour cuir</a>, et laissez pénétrer avant de lustrer.`],
  shine: ["Bring back the shine with a dry polishing cloth.", "Få tilbake glansen med en tørr poleringsklut.", "Bringe den Glanz mit einem trockenen Poliertuch zurück.", "Ravivez la brillance avec un chiffon de lustrage sec."],
  rubberisedWash: ["Wipe off mud and road salt with a damp cloth.", "Tørk av gjørme og veisalt med en fuktig klut.", "Wische Schlamm und Streusalz mit einem feuchten Tuch ab.", "Essuyez la boue et le sel avec un chiffon humide."],
  soap: ["Wash if needed with lukewarm water and a little mild soap.", "Vask ved behov med lunkent vann og litt mild såpe.", "Wasche sie bei Bedarf mit lauwarmem Wasser und etwas milder Seife.", "Lavez-les si besoin à l’eau tiède avec un peu de savon doux."],
  dust: ["Wipe off dust with a soft, dry cloth.", "Tørk av støv med en myk, tørr klut.", "Wische Staub mit einem weichen, trockenen Tuch ab.", "Essuyez la poussière avec un chiffon doux et sec."],
  textileWash: ["Remove marks with a damp cloth and mild soap.", "Fjern flekker med en fuktig klut og mild såpe.", "Entferne Flecken mit einem feuchten Tuch und milder Seife.", "Retirez les taches avec un chiffon humide et un savon doux."],
  noMachine: ["Don’t use bleach, solvents or a washing machine.", "Ikke bruk blekemiddel, løsemidler eller vaskemaskin.", "Verwende keine Bleichmittel, Lösungsmittel oder Waschmaschine.", "N’utilisez ni eau de Javel, ni solvants, ni lave-linge."],
  dry: ["Let them dry at room temperature, away from radiators.", "La dem tørke i romtemperatur, unna radiator og ovn.", "Lass sie bei Raumtemperatur trocknen, fern von Heizungen.", "Laissez-les sécher à température ambiante, loin des radiateurs."],
  rubber: ["Wipe mud and road salt off the rubber with a damp cloth.", "Tørk gjørme og veisalt av gummien med en fuktig klut.", "Wische Schlamm und Streusalz mit einem feuchten Tuch vom Gummi ab.", "Essuyez la boue et le sel sur le caoutchouc avec un chiffon humide."],
  rest: ["Keep their shape with paper or a shoe tree.", "Hold formen med papir eller skoblokk.", "Erhalte die Form mit Papier oder einem Schuhspanner.", "Conservez leur forme avec du papier ou un embauchoir."],
  woolWash: ["Wash by hand at 40 °C.", "Vask for hånd på 40 °C.", "Bei 40 °C von Hand waschen.", "Laver à la main à 40 °C."],
  woolDry: ["Let them dry at room temperature.", "La sålene tørke i romtemperatur.", "Bei Raumtemperatur trocknen lassen.", "Laisser sécher à température ambiante."],
};
// In the order you do it: clean, dry, feed, proof.
const CARE = {
  suedeBoot: ["proofed", "bootBrush", "suedeWash", "dry", "suedeGrease", "respray"],
  leatherBoot: ["proofed", "leatherWash", "dry", "leatherGrease", "respray", "rest"],
  suede: ["suedeBrush", "suedeWash", "rubber", "dry", "spray", "rest"],
  leather: ["leatherWash", "rubber", "dry", "wax", "spray", "rest"],
  polished: ["leatherWash", "rubber", "dry", "wax", "shine", "rest"],
  rubberised: ["rubberisedWash", "soap", "noMachine", "dry", "spray", "rest"],
  technical: ["dust", "textileWash", "noMachine", "dry", "spray", "rest"],
  textile: ["textileWash", "rubber", "noMachine", "dry", "spray", "rest"],
  insole: ["woolWash", "woolDry"],
};

export function productCareType(product) {
  if (/insole/.test(product?.handle || "")) return "insole";
  const upper = productDetailFacts(product).find(([row]) => row === "upper")?.[1];
  return CARE_BY_UPPER[upper] || "textile";
}

export function renderProductCare(product, t) {
  const type = productCareType(product);
  return `<ul>${CARE[type].map((step) => `<li>${t(...STEPS[step])}</li>`).join("")}</ul>${type === "insole" ? "" : `<p><a href="/pages/shoe-care">${t("Full care guide ↗", "Hele pleieguiden ↗", "Zum Pflegeguide ↗", "Guide d’entretien complet ↗")}</a></p>`}`;
}

// How the model fits, in the merchant's words (Martin, 2026-12-16). Models he has not described get none.
const FIT = [
  [/^flow-boot-/, ["Runs large.", "Stor i størrelsen.", "Fällt groß aus.", "Taille grand."], ["We recommend going down one full size. If you usually wear EU 42, choose EU 41.", "Vi anbefaler å gå ned én hel størrelse. Bruker du vanligvis EU 42, velger du EU 41.", "Wir empfehlen, eine ganze Größe kleiner zu nehmen. Trägst du sonst EU 42, wähle EU 41.", "Nous vous conseillons de prendre une pointure entière en dessous. Si vous portez du EU 42, choisissez EU 41."]],
  [/^(cloud-boot|low-cloud|space-boot|high-space-boot|high-flow-boot|zipper-boot)-/, ["True to size.", "Normal i størrelsen.", "Fällt größengerecht aus.", "Taille normalement."], ["Choose the size you usually wear.", "Velg størrelsen du vanligvis bruker.", "Wähle deine übliche Größe.", "Choisissez votre pointure habituelle."]],
];
export function renderFitAdvice(product, t) {
  const [, verdict, advice] = FIT.find(([handle]) => handle.test(product?.handle || "")) || [];
  return verdict ? `<p><strong>${t(...verdict)}</strong> ${t(...advice)}</p>` : "";
}
