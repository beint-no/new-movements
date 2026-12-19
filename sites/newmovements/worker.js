// @ts-check

import { createReaiMarketStorefrontWorker } from "../../packages/reai-cloudflare-storefront/markets.mjs";
import { SPECULATION_RULES_PATH, buildEarlyHintsLink, handleSpeculationRulesRoute } from "../../reai/sdk/index.mjs";
import * as storefront from "./storefront.mjs";
import { handleAdminRequest } from "./admin.mjs";
import { handleRecyclingRequest, runRecyclingSchedule } from "./recycling.mjs";
import { handleStorefrontRequest } from "./routes.mjs";
import { firstLanguageCookie, firstLanguageRedirect, needsFirstLanguageCookie } from "./first-language.mjs";

const liveHosts = ["newmovements.com", "www.newmovements.com"];

const worker = createReaiMarketStorefrontWorker({
  cacheKey: "newmovements-v19",
  storefront,
  market: "default",
  locale: "en",
  locales: [
    { pathPrefix: "", locale: "en" },
    { pathPrefix: "/nb", locale: "nb-NO" },
    // German is offered only where the ReAI market lists "de" (EUR and CHF, English stays
    // their default). The shared router sends /de in any other market to its default language.
    { pathPrefix: "/de", locale: "de" },
    { pathPrefix: "/fr", locale: "fr" },
  ],
  countryLocales: { NO: "nb-NO" },
  imageOrigins: ["https://cdn.shopify.com"],
  marketingUserAgentHosts: liveHosts,
  merchantCheckoutPath: "/checkout",
  checkoutReturnPath: "/order/complete",
  beforeRequest: handleStorefrontRequest,
  // Root documents are dynamic catalog renders. Keep an upstream failure from
  // being cached as the static unavailable shell in a browser or edge cache.
  noStorePaths: ["/", "/cart/", "/search/", "/order/complete/"],
});

// The review hostname must never compete with the eventual production storefront.
export default {
  async fetch(request, env, context) {
    const adminResponse = await handleAdminRequest(request, env);
    if (adminResponse) return adminResponse;
    const recyclingResponse = await handleRecyclingRequest(request, env);
    if (recyclingResponse) return recyclingResponse;
    const requestUrl = new URL(request.url);
    const review = !liveHosts.includes(requestUrl.hostname);
    const hsts = requestUrl.protocol === "https:" ? { "Strict-Transport-Security": "max-age=31536000" } : {};
    if (review && /^(?:\/(?:nb|de|fr))?\/robots\.txt$/.test(requestUrl.pathname)) return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex, nofollow", ...hsts } });
    if (!review && /^(?:\/(?:nb|de|fr))?\/robots\.txt$/.test(requestUrl.pathname)) return new Response("User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: https://newmovements.com/sitemap.xml\nSitemap: https://newmovements.com/nb/sitemap.xml\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600", ...hsts } });
    const speculation = handleSpeculationRulesRoute(request, {
      exclude: [
        "/admin*",
        "/*/admin*",
        "/reai/*",
        "/api/*",
        "/checkout*",
        "/cart*",
        "/search*",
        "/order/*",
        "/*/checkout*",
        "/*/cart*",
        "/*/search*",
        "/*/order/*",
        "/pages/returns*",
        "/*/pages/returns*",
      ],
    });
    if (speculation) return speculation;
    const firstLanguage = review && !requestUrl.searchParams.has("nm-first-visit") ? null : firstLanguageRedirect(request);
    if (firstLanguage) return firstLanguage;
    const response = await worker.fetch(request, env, context);
    const headers = new Headers(response.headers);
    // Only this storefront opts into advertising measurement.
    const csp = headers.get('Content-Security-Policy');
    const google = 'https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com';
    const transport = `${google} https://www.google.no https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://ad.doubleclick.net`;
    const customerPage = /^\/(?:(?:nb|de|fr)\/)?pages\/returns\/?$/.test(requestUrl.pathname);
    if (customerPage) {
      headers.set("Cache-Control", "no-store");
      headers.set("Referrer-Policy", "no-referrer");
    }
    if (csp && !customerPage) headers.set('Content-Security-Policy', csp
      .replace(/img-src ([^;]+)/, `img-src $1 https://www.facebook.com ${transport}`)
      .replace(/script-src ([^;]+)/, `script-src $1 ${google}`)
      .replace(/frame-src ([^;]+)/, 'frame-src $1 https://www.googletagmanager.com')
      + `; connect-src 'self' ${transport}`);
    if (requestUrl.protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000");
    if (response.status === 200 && !customerPage && (headers.get("Content-Type") || "").includes("text/html")) {
      if (needsFirstLanguageCookie(request)) headers.append("Set-Cookie", firstLanguageCookie());
      if (!headers.has("Speculation-Rules")) headers.set("Speculation-Rules", `"${SPECULATION_RULES_PATH}"`);
      if (!headers.has("Link")) {
        const preload = buildEarlyHintsLink([
          { href: storefront.STORE_STYLE, as: "style" },
          { href: "/brand-assets/instrument-sans-regular.woff2", as: "font", crossorigin: true },
        ]);
        if (preload) headers.set("Link", preload);
      }
    }
    if (review) headers.set("X-Robots-Tag", "noindex, nofollow");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
  // Recycling: refresh PostNord/DHL tracking, issue the discount code once a parcel is scanned,
  // expire unused labels after 30 days and delete old photos.
  async scheduled(_controller, env, context) {
    context.waitUntil(runRecyclingSchedule(env));
  },
};
