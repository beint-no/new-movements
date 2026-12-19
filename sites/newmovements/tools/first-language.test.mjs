import assert from "node:assert/strict";
import test from "node:test";
import { firstLanguageRedirect, prefersNorwegian } from "../first-language.mjs";

const visit = (path, { country = "NO", language = "nb-NO,nb;q=0.9,en;q=0.8", cookie = "", agent = "Mozilla/5.0 (iPhone)" } = {}) =>
  new Request(`https://newmovements.com${path}`, { headers: { "CF-IPCountry": country, "Accept-Language": language, Cookie: cookie, "User-Agent": agent } });

test("Norwegian browser language", () => {
  assert.equal(prefersNorwegian("nb-NO,nb;q=0.9,en;q=0.8"), true);
  assert.equal(prefersNorwegian("no"), true);
  assert.equal(prefersNorwegian("nn-NO"), true);
  assert.equal(prefersNorwegian("en-GB,en;q=0.9,nb;q=0.8"), false);
  assert.equal(prefersNorwegian("en;q=0.5,nb;q=0.9"), true);
  assert.equal(prefersNorwegian(""), false);
});

test("first visit from Norway with a Norwegian browser goes to the Norwegian page once", () => {
  const response = firstLanguageRedirect(visit("/products/zipper-boot-black?gclid=abc"));
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("Location"), "/nb/products/zipper-boot-black?gclid=abc");
  assert.match(response.headers.get("Set-Cookie"), /^nm-lang-seen=1;/);
  assert.equal(firstLanguageRedirect(visit("/")).headers.get("Location"), "/nb/");
});

test("everyone else keeps the address they asked for", () => {
  assert.equal(firstLanguageRedirect(visit("/", { cookie: "nm-lang-seen=1" })), null);
  assert.equal(firstLanguageRedirect(visit("/", { country: "SE" })), null);
  assert.equal(firstLanguageRedirect(visit("/", { language: "en-US,en;q=0.9" })), null);
  assert.equal(firstLanguageRedirect(visit("/", { agent: "Mozilla/5.0 (compatible; Googlebot/2.1)" })), null);
  assert.equal(firstLanguageRedirect(visit("/", { agent: "facebookexternalhit/1.1" })), null);
  assert.equal(firstLanguageRedirect(visit("/nb/")), null);
  assert.equal(firstLanguageRedirect(visit("/de/")), null);
  assert.equal(firstLanguageRedirect(visit("/checkout")), null);
  assert.equal(firstLanguageRedirect(visit("/sitemap.xml")), null);
  assert.equal(firstLanguageRedirect(new Request("https://newmovements.com/cart", { method: "POST", headers: { "CF-IPCountry": "NO", "Accept-Language": "nb" } })), null);
});
