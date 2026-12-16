import assert from "node:assert/strict";
import test from "node:test";
import { sizeConversion } from "../size-guide.mjs";
import { galleryTiles, renderProductPage, safeDescription } from "../storefront.mjs";

test("US and UK sizes come straight from the size chart, never calculated", () => {
  assert.deepEqual(sizeConversion("boots", "43", "men"), { us: "9.5", uk: "9", audience: "men" });
  assert.deepEqual(sizeConversion("boots", "38", "women"), { us: "7", uk: "5", audience: "women" });
  // The chart converts EU 40 for women only, so the men's view is told whose size it is.
  assert.equal(sizeConversion("boots", "40", "men").audience, "women");
  assert.equal(sizeConversion("boots", "47", "men"), null);
  assert.equal(sizeConversion("", "43", "men"), null);
});

const variant = (size) => ({ id: `v-${size}`, price: 4495, options: [{ name: "Size", value: size }] });
const product = (handle, values) => ({ id: handle, handle, title: handle.startsWith("space") ? "Space Boot (Black)" : "Leather Wax", productType: handle.startsWith("space") ? "Space Boot" : "Shoe Care", description: "<p>About it.</p>", images: [], variants: values.map(variant), category: { id: "1", name: handle.startsWith("space") ? "Boots" : "Shoe care" } });
const render = (item, search = "", soldOut = []) => {
  const store = { currency: "NOK", locale: "en", products: [item], collections: [] };
  const url = new URL(`https://newmovements.com/products/${item.handle}${search}`);
  return renderProductPage(store, item, Object.fromEntries(item.variants.map((entry) => [entry.id, !soldOut.includes(entry.id)])), { url });
};

test("the product page has the size switch and the information tabs", () => {
  const html = render(product("space-boot-black", ["40", "43", "47"]), "?view=men");
  assert.match(html, /data-size-unit="eu" aria-pressed="true">EU<.*data-size-unit="us" aria-pressed="false">US<.*data-size-unit="uk"/);
  assert.match(html, /data-eu="EU 43" data-us="US 9.5" data-uk="UK 9">EU 43</);
  assert.match(html, /data-us="US 9" data-uk="UK 7">EU 40</);
  assert.doesNotMatch(html, /data-eu="EU 47"/);
  assert.match(html, /data-size-audience-note hidden>EU 40: women’s sizes · EU 43: men’s sizes</);
  assert.doesNotMatch(render(product("space-boot-black", ["42", "43"]), "?view=men"), /data-size-audience-note/);
  const tabs = [...html.matchAll(/role="tab" id="tab-([a-z]+)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, ["description", "details", "fit", "care", "delivery"]);
  assert.deepEqual([...html.matchAll(/role="tabpanel" id="panel-([a-z]+)"[^>]*?( hidden)?>/g)].map((match) => [match[1], Boolean(match[2])]), tabs.map((id, index) => [id, index > 0]));
});

test("the Fit tab sends shoppers to the size guide before the store's email", () => {
  const fit = render(product("space-boot-black", ["42", "43"]), "?view=men").split('id="panel-fit"')[1].split('id="panel-care"')[0];
  assert.match(fit, /href="\/pages\/size-guide\?style=boots&amp;view=men" data-size-guide-fit/);
  assert.ok(fit.indexOf("data-size-guide-fit") < fit.indexOf("mailto:"));
});

test("care products keep only the tabs that apply", () => {
  const html = render(product("organotex-leather-wax", ["Default"]));
  assert.doesNotMatch(html, /data-size-unit|product-size-button/);
  assert.deepEqual([...html.matchAll(/role="tab" id="tab-([a-z]+)"/g)].map((match) => match[1]), ["description", "delivery"]);
});

test("the two-by-two image grid never leaves a hole", () => {
  const square = { width: 1000, height: 1000 }, upright = { width: 1280, height: 1920 }, landscape = { width: 1920, height: 1280 };
  assert.deepEqual(galleryTiles([square]), [" is-wide"]);
  assert.deepEqual(galleryTiles([square, square]), ["", ""]);
  assert.deepEqual(galleryTiles([square, square, upright]), ["", "", " is-wide is-upright"]);
  // A landscape photo takes a whole row only when it starts one.
  assert.deepEqual(galleryTiles([square, square, landscape, upright, square]), ["", "", " is-wide is-landscape", " is-upright", ""]);
  assert.deepEqual(galleryTiles([square, landscape]), ["", " is-landscape"]);
});

test("sold-out sizes open a waitlist that asks for the size only without JavaScript", () => {
  const html = render(product("space-boot-black", ["42", "43"]), "?view=men", ["v-43"]);
  const dialog = html.match(/<dialog class="waitlist".*?<\/dialog>/s)[0];
  assert.match(dialog, /Space Boot \(Black\)<span data-waitlist-choice>/);
  assert.match(dialog, /<label class="waitlist-size">.*<option value="v-43">43<\/option>/);
  assert.doesNotMatch(dialog, /v-42/);
  assert.doesNotMatch(render(product("space-boot-black", ["42", "43"])), /class="waitlist"/);
});

test("recommendations show four different models, in stock", () => {
  const item = (handle, productType) => ({ ...product(handle, ["42"]), title: productType, productType, category: { id: "1", name: "Boots" }, variants: [{ ...variant("42"), id: `${handle}-42` }] });
  const main = item("space-boot-black", "Space Boot");
  const others = [["cloud-boot-a", "Cloud Boot"], ["cloud-boot-b", "Cloud Boot"], ["cloud-boot-c", "Cloud Boot"], ["cloud-boot-d", "Cloud Boot"], ["flow-boot-a", "Flow Boot"], ["low-cloud-a", "Low Cloud"], ["low-cloud-b", "Low Cloud"], ["zipper-boot-a", "Zipper Boot"]].map(([handle, type]) => item(handle, type));
  const shown = (soldOut) => {
    const html = renderProductPage({ currency: "NOK", locale: "en", products: [main, ...others], collections: [] }, main, Object.fromEntries(others.map(({ handle }) => [`${handle}-42`, handle !== soldOut])), { url: new URL("https://newmovements.com/products/space-boot-black") });
    return [...html.matchAll(/class="product-slides" href="\/products\/([a-z-]+)/g)].map((match) => match[1]);
  };
  assert.deepEqual(shown(""), ["cloud-boot-a", "flow-boot-a", "low-cloud-a", "zipper-boot-a"]);
  // A sold-out colour gives its place to another colour of the same model.
  assert.deepEqual([...shown("low-cloud-a")].sort(), ["cloud-boot-a", "flow-boot-a", "low-cloud-b", "zipper-boot-a"]);
});

const shoe = (handle, productType, title = "Shoe") => ({ ...product(handle, ["42", "43"]), title, productType });
const panel = (html, id) => html.split(`id="panel-${id}"`)[1].split('role="tabpanel"')[0];


test("the Details tab says what the shoe is made of and where", () => {
  const item = { ...shoe("space-boot-black", "Space Boot"), attributes: [{ key: "footwear-material", values: [{ label: "Wool", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/17020" }] }] }] };
  const details = panel(render(item), "details");
  for (const fact of ["<dt>Upper</dt><dd>Premium suede, European cow leather</dd>", "<dt>Edge</dt><dd>Durable rubber rand</dd>", "<dt>Lining</dt><dd>100% wool", "<dt>Sole</dt><dd>Natural and recycled rubber with good grip", "<dt>Handmade in</dt><dd>Felgueiras, Portugal</dd>"]) assert.ok(details.includes(fact), fact);
  // Without Wool in ReAI the badge is gone, and so is the lining.
  assert.doesNotMatch(panel(render(shoe("space-boot-black", "Space Boot")), "details"), /Lining/);
});

test("a shoe the site does not know yet claims nothing beyond ReAI", () => {
  const details = panel(render({ ...shoe("brand-new-shoe", "Brand New"), material: "Cork" }), "details");
  assert.match(details, /<dt>Materials<\/dt><dd>Cork<\/dd>/);
  assert.doesNotMatch(details, /Felgueiras|Upper/);
});

test("the Care tab follows the upper, in every language", () => {
  const care = (handle, type) => panel(render(shoe(handle, type)), "care");
  // Winter boots are proofed at the factory; other shoes are proofed before the first wear.
  assert.match(care("space-boot-black", "Space Boot"), /proofed at the factory.*suede brush.*leather-wax.*again after cleaning/s);
  assert.doesNotMatch(care("space-boot-black", "Space Boot"), /first wear/);
  assert.match(care("moss-leather-black", "Moss"), /before the first wear/);
  assert.match(care("high-flow-boot-black", "High Flow Boot"), /organotex-leather-wax/);
  assert.match(care("allrounder-y-full-black", "Allrounder Y"), /washing machine/);
  assert.match(care("norwegian-wool-insole", "Insole"), /40 °C/);
  for (const [locale, word] of [["nb", /semsket børste/], ["de", /Velourslederbürste/], ["fr", /brosse à daim/]]) {
    const item = shoe("space-boot-black", "Space Boot");
    const html = renderProductPage({ currency: "NOK", locale, products: [item], collections: [] }, item, {}, { url: new URL("https://newmovements.com/products/space-boot-black") });
    assert.match(panel(html, "care"), word);
  }
});

test("waterproof comes first in Details, only when ReAI says so", () => {
  const waterproof = [{ key: "shoe-features", values: [{ label: "Waterproof", taxonomyValues: [{ id: "gid://shopify/TaxonomyValue/22940" }] }] }];
  const details = (item) => panel(render(item), "details").match(/<dt>[^<]+/)[0];
  assert.equal(details({ ...shoe("space-boot-black", "Space Boot"), attributes: waterproof }), "<dt>Protection");
  assert.equal(details(shoe("space-boot-black", "Space Boot")), "<dt>Upper");
});

test("the Fit tab opens with how the model fits, when the merchant has said so", () => {
  const fit = (handle, type) => panel(render(shoe(handle, type)), "fit");
  assert.match(fit("space-boot-black", "Space Boot"), /^[^>]*><p><strong>True to size\./);
  assert.match(fit("flow-boot-black", "Flow Boot"), /Runs large\.<\/strong> We recommend going down one full size/);
  assert.match(fit("high-flow-boot-black", "High Flow Boot"), /True to size/);
  assert.doesNotMatch(fit("moss-leather-black", "Moss"), /True to size|Runs large/);
});

test("descriptions keep the paragraphs and lists from ReAI, as plain text", () => {
  assert.equal(safeDescription("<p>One &amp; two.</p>\n<p>Three\nfour.<br></p>"), "<p>One &amp; two.</p><p>Three four.</p>");
  assert.equal(safeDescription("<p>Intro.</p><p> <strong>〜 A <br>〜 B</strong><br></p>"), "<p>Intro.</p><ul><li>A</li><li>B</li></ul>");
  assert.equal(safeDescription("<ul>\n<li>A</li>\n<li>B</li>\n</ul>"), "<ul><li>A</li><li>B</li></ul>");
  assert.equal(safeDescription('<p>Hi<script>alert(1)</script><img src=x onerror="y"></p>'), "<p>Hi</p>");
  assert.equal(safeDescription(""), "");
  // ReAI delivers the formatted text as descriptionHtml; description is the same text in one block.
  const item = { ...shoe("space-boot-black", "Space Boot"), description: "One. Two.", descriptionHtml: "<p>One.</p><p>Two.</p>" };
  assert.match(panel(render(item), "description"), /<p>One\.<\/p><p>Two\.<\/p>/);
});

test("Allrounder says leather or technical textile, the same in the badge and in Details", () => {
  const page = (handle, title) => render(shoe(handle, "Allrounder", title));
  const textile = page("allrounder-white-black", "Allrounder (White & Black)");
  assert.match(panel(textile, "details"), /<dt>Upper<\/dt><dd>Vegan technical textile/);
  assert.doesNotMatch(textile, /Gold-certified Italian leather/);
  const leather = page("allrounder-leather-white-grey", "Allrounder Leather (White & Grey)");
  assert.match(panel(leather, "details"), /<dt>Upper<\/dt><dd>Gold-certified Italian leather/);
  assert.doesNotMatch(leather, /Vegan technical textile/);
});

test("Flow Boot: the elastic at the sides is waterproof", () => {
  for (const handle of ["flow-boot-black", "flow-boot-smooth-black", "high-flow-boot-black"]) assert.match(panel(render(shoe(handle, "Flow Boot")), "details"), /<dd>Waterproof elastic at the sides<\/dd>/);
});

test("High Flow Boot is Napa leather, with the care for smooth leather", () => {
  const html = render(shoe("high-flow-boot-black", "Flow Boot"));
  assert.match(panel(html, "details"), /<dt>Upper<\/dt><dd>Durable Napa leather/);
  assert.doesNotMatch(panel(html, "care"), /suede/i);
});

test("a model for women only has no Men tab and is no colour choice for men", () => {
  const moss = ["moss-leather-azure", "moss-leather-black"].map((handle) => ({ ...product(handle, ["39", "40", "41"]), title: "Moss", productType: "Moss" }));
  const page = (item, view) => renderProductPage({ currency: "NOK", locale: "en", products: moss, collections: [] }, item, { "v-39": true, "v-40": true, "v-41": true },
    { url: new URL(`https://newmovements.com/products/${item.handle}${view ? `?view=${view}` : ""}`) });
  const tabs = (html) => [...html.split('class="merchandising-views"')[1].split("</nav>")[0].matchAll(/view=(\w+)/g)].map((match) => match[1]);
  for (const view of ["", "women", "men"]) assert.deepEqual(tabs(page(moss[0], view)), ["women"]);
  assert.deepEqual(tabs(page(moss[1], "men")), ["women", "men"]);
  assert.doesNotMatch(page(moss[1], "men"), /moss-leather-azure\?view=men|data-color-link[^>]*moss-leather-azure/);
  assert.match(page(moss[1], "women"), /data-color-link[^>]*moss-leather-azure/);
});
