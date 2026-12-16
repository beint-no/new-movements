// The Details and Care tabs on the product page (Martin, 2026-12-16).
//
// Details says what the shoe is made of and where, instead of repeating the badges above it.
// Every fact comes from the model's own ReAI description, its badges or the merchant; what they
// leave out is left out here too. The care steps are the care guide's (/pages/shoe-care), picked by upper.
// A product without an entry keeps its ReAI badges and materials, and gets the care for textile.
import { productHighlightLabels, productHighlights } from "./product-highlights.mjs";

// [English, Norwegian, German, French]
const ROWS = {
  upper: ["Upper", "Overdel", "Obermaterial", "Tige"],
  edge: ["Edge", "Kant", "Rand", "Bordure"],
  lining: ["Lining", "Fôr", "Futter", "Doublure"],
  insole: ["Insole", "Innleggssåle", "Einlegesohle", "Semelle intérieure"],
  sole: ["Sole", "Såle", "Sohle", "Semelle"],
  closure: ["Closure", "Lukking", "Verschluss", "Fermeture"],
  build: ["Construction", "Konstruksjon", "Konstruktion", "Construction"],
  made: ["Handmade in", "Håndlaget i", "Handgefertigt in", "Fait main"],
  developed: ["Developed in", "Utviklet i", "Entwickelt in", "Conçu à"],
};
const FACTS = {
  "thick-suede": ["Thick, premium suede", "Tykt, førsteklasses semsket skinn", "Dickes, hochwertiges Veloursleder", "Daim épais de première qualité"],
  "premium-suede": ["Premium suede", "Førsteklasses semsket skinn", "Hochwertiges Veloursleder", "Daim de première qualité"],
  // Martin, 2026-12-16: the Space Boot is European cow leather.
  "european-suede": ["Premium suede, European cow leather", "Førsteklasses semsket skinn, europeisk kuskinn", "Hochwertiges Veloursleder, europäisches Rindsleder", "Daim de première qualité, cuir de vache européen"],
  "durable-suede": ["Durable suede", "Slitesterkt semsket skinn", "Strapazierfähiges Veloursleder", "Daim résistant"],
  "cow-suede": ["Cow suede", "Semsket kuskinn", "Rindsveloursleder", "Daim de vache"],
  "italian-suede": ["Gold-certified Italian suede", "Gullsertifisert italiensk semsket skinn", "Gold-zertifiziertes italienisches Veloursleder", "Daim italien certifié Gold"],
  "perforated-suede": ["Perforated Italian suede", "Perforert italiensk semsket skinn", "Perforiertes italienisches Veloursleder", "Daim italien perforé"],
  "italian-nubuck": ["Gold-certified Italian nubuck", "Gullsertifisert italiensk nubuck", "Gold-zertifiziertes italienisches Nubukleder", "Nubuck italien certifié Gold"],
  "italian-leather": ["Gold-certified Italian leather", "Gullsertifisert italiensk skinn", "Gold-zertifiziertes italienisches Leder", "Cuir italien certifié Gold"],
  "smooth-leather": ["Premium leather with a soft, smooth finish", "Førsteklasses skinn med myk, glatt overflate", "Hochwertiges Leder mit weicher, glatter Oberfläche", "Cuir de première qualité, doux et lisse"],
  "durable-leather": ["Durable leather", "Slitesterkt skinn", "Strapazierfähiges Leder", "Cuir résistant"],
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
  "recycled-rubber": ["Recycled rubber with good grip", "Resirkulert gummi med godt grep", "Recycelter Gummi mit gutem Grip", "Caoutchouc recyclé, bonne adhérence"],
  "natural-recycled-rubber": ["Natural and recycled rubber", "Naturlig og resirkulert gummi", "Natur- und Recyclinggummi", "Caoutchouc naturel et recyclé"],
  "rubber": ["Rubber with good grip", "Gummi med godt grep", "Gummi mit gutem Grip", "Caoutchouc, bonne adhérence"],
  "deep-tread": ["Sturdy rubber with a deep tread", "Solid gummi med dypt mønster", "Robuster Gummi mit tiefem Profil", "Caoutchouc robuste à crampons profonds"],
  "anti-slip": ["Anti-slip rubber", "Sklisikker gummi", "Rutschfester Gummi", "Caoutchouc antidérapant"],
  "recycled-anti-slip": ["Recycled anti-slip rubber", "Resirkulert, sklisikker gummi", "Recycelter, rutschfester Gummi", "Caoutchouc recyclé antidérapant"],
  "light-anti-slip": ["Lightweight anti-slip rubber", "Lett, sklisikker gummi", "Leichter, rutschfester Gummi", "Caoutchouc léger antidérapant"],
  "side-zip": ["Side zipper", "Glidelås på siden", "Seitlicher Reißverschluss", "Zip latéral"],
  "elastic-sides": ["Elastic side panels and a pull tab at the heel", "Elastisk i sidene og hempe bak på hælen", "Elastische Seiteneinsätze und Zuglasche an der Ferse", "Empiècements élastiques et tirette au talon"],
  "flexible-laces": ["Flexible NM lace system", "Fleksibelt NM-lissesystem", "Flexibles NM-Schnürsystem", "Système de lacets NM flexible"],
  "extra-laces": ["Flexible NM lace system, with an extra set of laces", "Fleksibelt NM-lissesystem, med et ekstra sett lisser", "Flexibles NM-Schnürsystem, mit einem zusätzlichen Paar Schnürsenkel", "Système de lacets NM flexible, avec une paire de lacets supplémentaire"],
  "two-laces": ["Two sets of laces: classic and elastic rubber", "To sett lisser: klassiske og i elastisk gummi", "Zwei Paar Schnürsenkel: klassisch und aus elastischem Gummi", "Deux paires de lacets : classiques et en caoutchouc élastique"],
  "recycled-laces": ["Recycled laces", "Resirkulerte lisser", "Recycelte Schnürsenkel", "Lacets recyclés"],
  "running": ["Built like a running shoe", "Bygget som en løpesko", "Gebaut wie ein Laufschuh", "Conçue comme une chaussure de running"],
  "running-stitched": ["Built like a running shoe, with a stitched and glued sole", "Bygget som en løpesko, med sydd og limt såle", "Gebaut wie ein Laufschuh, mit genähter und geklebter Sohle", "Conçue comme une chaussure de running, avec semelle cousue et collée"],
  "strobel": ["Strobel, for lasting cushioning", "Strobel, for demping som varer", "Strobel, für langanhaltende Dämpfung", "Strobel, pour un amorti durable"],
  "felgueiras": ["Felgueiras, Portugal", "Felgueiras i Portugal", "Felgueiras, Portugal", "Felgueiras, au Portugal"],
  "portugal": ["Portugal", "Portugal", "Portugal", "Portugal"],
  "oslo": ["Oslo, Norway", "Oslo", "Oslo, Norwegen", "Oslo, en Norvège"],
};

// The first match wins, so exceptions stand above their family.
const WINTER_SNEAKER = { lining: "wool", insole: "memory-foam", sole: "anti-slip", build: "strobel" };
const SUEDE_BOOT = { upper: "premium-suede", edge: "rubber-rand", lining: "wool", sole: "recycled-rubber" };
const LOAFER = { sole: "natural-recycled-rubber" };
const ZEN = { sole: "light-anti-slip", closure: "flexible-laces", build: "running" };
const MODELS = [
  [/^allrounder-e-/, { edge: "rubber-rand", build: "running" }],
  [/^allrounder-(leather|s)-/, { upper: "italian-leather", build: "running" }],
  [/^allrounder-y-white$/, { ...WINTER_SNEAKER, upper: "rubberised-leather" }],
  [/^(allrounder-y|norwegian-sneaker)-dark-blue$/, { upper: "rubberised-textile", lining: "wool", insole: "memory-foam", sole: "recycled-anti-slip", closure: "recycled-laces" }],
  [/^norwegian-sneaker-leather-(?!full-black)/, { ...WINTER_SNEAKER, upper: "water-repellent-leather" }],
  [/^(allrounder-y|norwegian-sneaker)-/, { ...WINTER_SNEAKER, upper: "rubberised" }],
  [/^classic-leather-/, { upper: "italian-leather", build: "running-stitched", made: "portugal" }],
  [/^classic-vegan-/, { upper: "spanish-textile", made: "portugal" }],
  [/^cloud-boot-camel-brown$/, { ...SUEDE_BOOT, closure: "flexible-laces" }],
  [/^cloud-boot-night-blue$/, { ...SUEDE_BOOT, upper: "thick-suede", sole: "rubber", closure: "extra-laces" }],
  [/^(cloud-boot|low-cloud)-/, { ...SUEDE_BOOT, upper: "thick-suede" }],
  [/^flow-boot-smooth-/, { upper: "smooth-leather", edge: "rubber-rand-around", lining: "wool", sole: "deep-tread", closure: "elastic-sides", made: "portugal" }],
  [/^flow-boot-/, { ...SUEDE_BOOT, upper: "durable-suede", sole: "rubber" }],
  [/^high-flow-boot-/, { ...SUEDE_BOOT, upper: "durable-leather", sole: "rubber" }],
  [/^space-boot-/, { ...SUEDE_BOOT, upper: "european-suede", closure: "side-zip" }],
  [/^high-space-boot-/, { ...SUEDE_BOOT, closure: "side-zip" }],
  [/^zipper-boot-/, { ...SUEDE_BOOT, edge: "rubber-heel", sole: "rubber", closure: "side-zip" }],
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
  // Wool lining needs Wool in ReAI, exactly like its badge, so the two never disagree.
  const wool = productHighlights(product).includes("wool-lining");
  const facts = { made: "felgueiras", developed: "oslo", ...model };
  return Object.keys(ROWS).filter((row) => facts[row] && (facts[row] !== "wool" || wool)).map((row) => [row, facts[row]]);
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
  "thick-suede": "suede", "premium-suede": "suede", "european-suede": "suede", "durable-suede": "suede", "cow-suede": "suede", "italian-suede": "suede", "perforated-suede": "suede", "italian-nubuck": "suede",
  "italian-leather": "leather", "smooth-leather": "leather", "durable-leather": "leather", "full-grain-leather": "leather", "water-repellent-leather": "leather",
  "polido-leather": "polished",
  "rubberised-leather": "rubberised", "rubberised-textile": "rubberised", "rubberised": "rubberised",
  "technical-suede": "technical", "technical-nubuck": "technical",
};
const SPRAY = "/products/organotex-waterproofing-spray";
const WAX = "/products/organotex-leather-wax";
const STEPS = {
  spray: [`Apply a <a href="${SPRAY}">waterproofing spray</a> before the first wear, and again after cleaning.`, `<a href="${SPRAY}">Impregner</a> skoene før første bruk, og igjen etter rengjøring.`, `<a href="${SPRAY}">Imprägniere</a> die Schuhe vor dem ersten Tragen und nach jeder Reinigung erneut.`, `Appliquez un <a href="${SPRAY}">spray imperméabilisant</a> avant de les porter pour la première fois, puis après chaque nettoyage.`],
  suedeBrush: ["Brush off dry dirt with a suede brush, which also restores the nap.", "Børst bort tørt smuss med en semsket børste. Den reiser også luggen igjen.", "Bürste trockenen Schmutz mit einer Velourslederbürste ab. Sie richtet auch den Flor wieder auf.", "Retirez la saleté sèche avec une brosse à daim, qui redresse aussi le velours."],
  suedeWash: ["Treat marks gently with lukewarm water and a little mild soap on a cloth. Don’t scrub.", "Fjern flekker forsiktig med lunkent vann og litt mild såpe på en klut. Ikke skrubb.", "Behandle Flecken vorsichtig mit lauwarmem Wasser und etwas milder Seife auf einem Tuch. Nicht schrubben.", "Traitez les taches avec délicatesse, à l’eau tiède avec un peu de savon doux sur un chiffon. Ne frottez pas."],
  leatherWash: ["Brush off dust, then wipe with a damp cloth and a little mild soap. Don’t soak the leather.", "Børst bort støv, og tørk av med en fuktig klut og litt mild såpe. Ikke bløtlegg skinnet.", "Bürste Staub ab und wische mit einem feuchten Tuch und etwas milder Seife nach. Das Leder nicht durchnässen.", "Brossez la poussière, puis essuyez avec un chiffon humide et un peu de savon doux. Ne détrempez pas le cuir."],
  wax: [`Apply a little neutral <a href="${WAX}">leather wax</a> with a clean cloth. Let it sink in before you polish.`, `Legg på litt nøytral <a href="${WAX}">lærvoks</a> med en ren klut. La den trekke inn før du polerer.`, `Trage mit einem sauberen Tuch etwas neutrales <a href="${WAX}">Lederwachs</a> auf. Lass es einziehen, bevor du polierst.`, `Appliquez un peu de <a href="${WAX}">cire neutre pour cuir</a> avec un chiffon propre. Laissez pénétrer avant de lustrer.`],
  shine: ["Bring back the shine with a dry polishing cloth, which won’t scratch the surface.", "Få tilbake glansen med en tørr poleringsklut, så unngår du riper.", "Bringe den Glanz mit einem trockenen Poliertuch zurück, so vermeidest du Kratzer.", "Ravivez la brillance avec un chiffon de lustrage sec, sans rayer la surface."],
  rubberisedWash: ["Wipe off mud and road salt with a damp cloth as soon as you can.", "Tørk av gjørme og veisalt med en fuktig klut så snart du kan.", "Wische Schlamm und Streusalz so bald wie möglich mit einem feuchten Tuch ab.", "Essuyez la boue et le sel avec un chiffon humide dès que possible."],
  soap: ["Wash with lukewarm water and a little mild soap, using a cloth or sponge.", "Vask ved behov med lunkent vann og litt mild såpe, med klut eller svamp.", "Wasche sie bei Bedarf mit lauwarmem Wasser und etwas milder Seife, mit Tuch oder Schwamm.", "Lavez-les si besoin à l’eau tiède avec un peu de savon doux, avec un chiffon ou une éponge."],
  dust: ["Wipe off dust with a soft, dry cloth.", "Tørk av støv med en myk, tørr klut.", "Wische Staub mit einem weichen, trockenen Tuch ab.", "Essuyez la poussière avec un chiffon doux et sec."],
  textileWash: ["Remove marks with a damp cloth and mild soap.", "Fjern flekker med en fuktig klut og mild såpe.", "Entferne Flecken mit einem feuchten Tuch und milder Seife.", "Retirez les taches avec un chiffon humide et un savon doux."],
  noMachine: ["Don’t use bleach, solvents or a washing machine.", "Ikke bruk blekemiddel, løsemidler eller vaskemaskin.", "Verwende keine Bleichmittel, Lösungsmittel oder Waschmaschine.", "N’utilisez ni eau de Javel, ni solvants, ni lave-linge."],
  dry: ["Let them dry at room temperature, away from radiators and ovens.", "La skoene tørke i romtemperatur, unna radiator og ovn.", "Lass sie bei Raumtemperatur trocknen, fern von Heizung und Ofen.", "Laissez-les sécher à température ambiante, loin des radiateurs et du chauffage."],
  rubber: ["Wipe mud and road salt off the rubber with a damp cloth as soon as you can.", "Tørk gjørme og veisalt av gummien med en fuktig klut så snart du kan.", "Wische Schlamm und Streusalz so bald wie möglich mit einem feuchten Tuch vom Gummi ab.", "Essuyez la boue et le sel sur le caoutchouc avec un chiffon humide dès que possible."],
  rest: ["Let them rest between wears, and keep their shape with paper or a shoe tree.", "La skoene hvile mellom hver bruk, og hold formen med papir eller skoblokk.", "Gönne ihnen zwischen dem Tragen eine Pause und erhalte die Form mit Papier oder einem Schuhspanner.", "Laissez-les reposer entre deux utilisations et conservez leur forme avec du papier ou un embauchoir."],
  woolWash: ["Wash by hand at 40 °C.", "Vask for hånd på 40 °C.", "Bei 40 °C von Hand waschen.", "Laver à la main à 40 °C."],
  woolDry: ["Let them dry at room temperature.", "La sålene tørke i romtemperatur.", "Bei Raumtemperatur trocknen lassen.", "Laisser sécher à température ambiante."],
};
const CARE = {
  suede: ["spray", "suedeBrush", "suedeWash", "rubber", "dry", "rest"],
  leather: ["leatherWash", "dry", "wax", "spray", "rubber", "rest"],
  polished: ["leatherWash", "dry", "wax", "shine", "rubber", "rest"],
  rubberised: ["spray", "rubberisedWash", "soap", "noMachine", "dry", "rest"],
  technical: ["spray", "dust", "textileWash", "noMachine", "dry", "rest"],
  textile: ["spray", "textileWash", "noMachine", "rubber", "dry", "rest"],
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
