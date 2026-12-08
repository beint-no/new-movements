import { searchProducts } from "./search.mjs";
// @ts-check

import { ReaiSiteClient } from "../../reai/client/index.mjs";

/** @typedef {import("../../reai/client/site-api.d.ts").components["schemas"]["SiteCheckoutSessionReq"]} SiteCheckoutSessionRequest */
/** @typedef {{ REAI_BASE_URL?: string, REAI_SITE_TOKEN?: string, TURNSTILE_SECRET_KEY?: string, CHECKOUT_ENABLED?: string, NEWSLETTER_RATE_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> }, CHECKOUT_RATE_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> }, ASSETS: { fetch(request: Request): Promise<Response> } }} WorkerEnv */
/** @typedef {{ request: Request, env: WorkerEnv, url: URL, renderContext: any }} BeforeRequestContext */

const STATIC_ASSET = /\.(?:avif|css|eot|gif|ico|jpe?g|js|json|map|mp4|ogg|otf|png|svg|ttf|webm|webp|woff2?)$/i;
const VARIANT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MARKET_HANDLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STOREFRONT_FRESH_MILLISECONDS = 60_000;
const STOREFRONT_STALE_WHILE_REVALIDATE_MILLISECONDS = 300_000;
const STOREFRONT_CACHE_RETENTION_SECONDS = 86_400;
const CUSTOMER_SESSION_COOKIE = "reai-customer-session";
const CUSTOMER_SESSION_MAX_AGE = 604_800;

const defaultMessages = {
  invalidJson: "Invalid JSON.",
  invalidNewsletter: "Provide a valid email and newsletter consent; name is optional (75 characters maximum).",
  signupRateLimited: "Please wait a moment before signing up again.",
  humanCheckFailed: "We could not verify this request. Refresh the page and try again.",
  invalidLineCount: "The cart must contain between 1 and 100 lines.",
  invalidLine: "The cart contains an invalid variant or quantity.",
  notConfigured: "The Site API is not configured.",
  invalidProductHandle: "Invalid product handle.",
  invalidCollectionHandle: "Invalid collection handle.",
  invalidVariantId: "Invalid variant ID.",
  routeNotFound: "API route not found.",
  methodNotAllowed: "Method not allowed.",
  temporarilyUnavailable: "The Site API is temporarily unavailable.",
};

export const norwegianMessages = {
  invalidJson: "Ugyldig JSON.",
  invalidNewsletter: "Oppgi en gyldig e-postadresse og samtykke til nyhetsbrev; navn er valgfritt (maks 75 tegn).",
  signupRateLimited: "Vent litt før du melder deg på igjen.",
  humanCheckFailed: "Vi klarte ikke å bekrefte forespørselen. Last inn siden på nytt og prøv igjen.",
  invalidLineCount: "Handlekurven må inneholde mellom 1 og 100 linjer.",
  invalidLine: "Handlekurven inneholder en ugyldig variant eller et ugyldig antall.",
  notConfigured: "Site API er ikke konfigurert.",
  invalidProductHandle: "Ugyldig produkthåndtak.",
  invalidCollectionHandle: "Ugyldig samlingshåndtak.",
  invalidVariantId: "Ugyldig variant-ID.",
  routeNotFound: "Fant ikke API-ruten.",
  methodNotAllowed: "Metoden er ikke tillatt.",
  temporarilyUnavailable: "Site API er midlertidig utilgjengelig.",
};

function siteBaseUrl(env) {
  return (env.REAI_BASE_URL || "https://app.reai.no").replace(/\/$/, "");
}

function siteOrigin(env) {
  try {
    return new URL(siteBaseUrl(env)).origin;
  } catch {
    return "https://app.reai.no";
  }
}

function baseSecurityHeaders(headers, env, extraImageOrigins) {
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set(
    "Content-Security-Policy",
    `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: ${siteOrigin(env)}${extraImageOrigins ? ` ${extraImageOrigins}` : ''}; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; form-action 'self' mailto:; base-uri 'self'; frame-ancestors 'none'; object-src 'none'`,
  );
  return headers;
}

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Signup forms send email to the address a visitor types, so bots use them for
 * subscription bombing. With TURNSTILE_SECRET_KEY set, a signup needs a Turnstile
 * token issued for this hostname and form action. Verification fails closed.
 * @param {Request} request @param {WorkerEnv} env @param {URL} url @param {unknown} token @param {string} action
 */
async function humanCheckFailed(request, env, url, token, action) {
  if (!env.TURNSTILE_SECRET_KEY) return false;
  if (typeof token !== "string" || !token || token.length > 2048) return true;
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET_KEY);
  body.append("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.append("remoteip", ip);
  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, { method: "POST", body });
    const result = await response.json();
    return !(result?.success === true && result.hostname === url.hostname && result.action === action);
  } catch {
    return true;
  }
}

function withHsts(response, url) {
  if (url.protocol !== "https:" || response.headers.has("Strict-Transport-Security")) return response;
  const headers = new Headers(response.headers);
  headers.set("Strict-Transport-Security", "max-age=31536000");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function cacheRequest(cacheKey) {
  return new Request(`https://reai-storefront-cache.invalid/${encodeURIComponent(cacheKey)}`);
}

function normalizePathPrefix(pathPrefix = "") {
  const value = String(pathPrefix).trim();
  if (!value || value === "/") return "";
  if (!value.startsWith("/") || value.endsWith("/") || value.includes("//") || value.includes("?") || value.includes("#")) {
    throw new TypeError(`Invalid pathPrefix: ${pathPrefix}`);
  }
  return value;
}

function stripPathPrefix(pathname, pathPrefix) {
  if (!pathPrefix) return pathname;
  if (pathname === pathPrefix) return "/";
  if (!pathname.startsWith(`${pathPrefix}/`)) return null;
  return pathname.slice(pathPrefix.length);
}

/**
 * @param {{
 *   cacheKey: string,
 *   storefront: any,
 *   checkoutReturnPath?: string, merchantCheckoutPath?: string, customerReturnsPath?: string,
 *   noStorePaths?: string[],
 *   messages?: Partial<typeof defaultMessages>,
 *   locale: string,
 *   market: string,
 *   countryCode?: string, imageOrigins?: string[], marketingUserAgentHosts?: string[],
 *   pathPrefix?: string,
 *   beforeRequest?: ((context: BeforeRequestContext) => Response | null | Promise<Response | null>) | null,
 * }} options
 */
export function createReaiStorefrontWorker({
  cacheKey,
  storefront,
  checkoutReturnPath = "/bestilling/fullfort/",
  merchantCheckoutPath = undefined,
  customerReturnsPath = "/pages/returns",
  noStorePaths = ["/handlekurv/", checkoutReturnPath],
  messages: messageOverrides = {},
  locale,
  market,
  pathPrefix: configuredPathPrefix = "",
  beforeRequest = null,
  countryCode = undefined,
  imageOrigins = [],
  marketingUserAgentHosts = [],
}) {
  if (!cacheKey) throw new TypeError("cacheKey is required");
  if (!storefront?.HANDLE || !storefront?.matchRoute) throw new TypeError("storefront helpers are required");
  if (typeof locale !== "string" || !locale.trim()) throw new TypeError("locale is required");
  if (typeof market !== "string" || !market.trim()) throw new TypeError("market is required");
  const extraImageOrigins = imageOrigins.map((value) => {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.origin !== value) throw new TypeError('imageOrigins must be HTTPS origins');
    return url.origin;
  }).join(' ');
  const securityHeaders = (headers, env) => baseSecurityHeaders(headers, env, extraImageOrigins);

  const messages = { ...defaultMessages, ...messageOverrides };
  const pathPrefix = normalizePathPrefix(configuredPathPrefix);
  let resolvedLocale;
  try {
    [resolvedLocale] = Intl.getCanonicalLocales(locale.trim());
  } catch {
    throw new TypeError(`Invalid locale: ${locale}`);
  }
  if (!resolvedLocale) throw new TypeError(`Invalid locale: ${locale}`);
  const canonicalLocale = resolvedLocale;
  const canonicalMarket = String(market).trim().toLowerCase();
  if (!MARKET_HANDLE.test(canonicalMarket)) throw new TypeError(`Invalid market: ${market}`);
  const storefrontCache = cacheRequest(`${cacheKey}:${canonicalMarket}:${canonicalLocale}`);
  const publicPath = (pathname) => {
    const value = pathname.startsWith("/") ? pathname : `/${pathname}`;
    return pathPrefix ? `${pathPrefix}${value === "/" ? "/" : value}` : value;
  };
  const renderContext = Object.freeze({
    locale: canonicalLocale,
    market: canonicalMarket,
    pathPrefix,
    messages: Object.freeze(messages),
    publicPath,
  });
  const deliveryContext = Object.freeze({
    market: canonicalMarket,
    locale: canonicalLocale,
  });

  const jsonResponse = (body, status, env) => new Response(JSON.stringify(body), {
    status,
    headers: securityHeaders(new Headers({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Language": canonicalLocale,
    }), env),
  });

  const htmlResponse = (html, env, status = 200, cacheControl = "public, max-age=60, stale-while-revalidate=300") => new Response(html, {
    status,
    headers: securityHeaders(new Headers({
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": status === 200 ? cacheControl : "no-store",
      "Content-Language": canonicalLocale,
    }), env),
  });

  const xmlResponse = (xml, env) => new Response(xml, {
    headers: securityHeaders(new Headers({
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      "Content-Language": canonicalLocale,
    }), env),
  });

  const FBP_PATTERN = /^fb\.1\.\d{10,16}\.\d{1,30}$/;
  const FBC_PATTERN = /^fb\.1\.\d{10,16}\.[A-Za-z0-9_-]{1,500}$/;

  /** @param {Request} request @param {string} name */
  function readCookie(request, name) {
    const raw = request.headers.get("Cookie")?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`));
    return raw ? raw.slice(name.length + 1).trim() : undefined;
  }

  /** @param {Request} request @param {URL} url @param {boolean} consented */
  function marketingContext(request, url, consented) {
    if (consented !== true || url.protocol !== "https:" || !marketingUserAgentHosts.includes(url.hostname)
        || request.headers.get("Sec-GPC") === "1" || request.headers.get("DNT") === "1") return undefined;
    const fbpRaw = readCookie(request, "_fbp");
    const fbcRaw = readCookie(request, "_fbc");
    const ipRaw = request.headers.get("CF-Connecting-IP")?.trim();
    const uaRaw = request.headers.get("User-Agent")?.trim();
    const fbp = fbpRaw && FBP_PATTERN.test(fbpRaw) ? fbpRaw : undefined;
    const fbc = fbcRaw && FBC_PATTERN.test(fbcRaw) ? fbcRaw : undefined;
    const clientIpAddress = ipRaw && ipRaw.length <= 64 && !/\s/.test(ipRaw) ? ipRaw : undefined;
    const clientUserAgent = uaRaw && uaRaw.length <= 512 && !/[\r\n]/.test(uaRaw) ? uaRaw : undefined;
    return {
      consent: true,
      ...(fbp ? { fbp } : {}),
      ...(fbc ? { fbc } : {}),
      ...(clientIpAddress ? { clientIpAddress } : {}),
      ...(clientUserAgent ? { clientUserAgent } : {}),
    };
  }

  async function checkoutRequest(request, url, env) {
    let body;
    try {
      body = await request.json();
    } catch {
      return { error: jsonResponse({ error: messages.invalidJson }, 400, env) };
    }

    if (!Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 100) {
      return { error: jsonResponse({ error: messages.invalidLineCount }, 400, env) };
    }

    const lines = body.lines.map((line) => ({
      variantId: line?.variantId,
      quantity: line?.quantity,
    }));
    if (lines.some((line) => !VARIANT_ID.test(line.variantId) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20)) {
      return { error: jsonResponse({ error: messages.invalidLine }, 400, env) };
    }

    const marketing = marketingContext(request, url, body.marketingConsent === true);
    const attribution = extractAttribution(body);
    /** @type {SiteCheckoutSessionRequest & { initialDiscountCode?: string }} */
    const checkoutBody = {
      lines,
      ...(typeof body.initialDiscountCode === "string" && body.initialDiscountCode.length <= 40
        ? { initialDiscountCode: body.initialDiscountCode }
        : {}),
      ...(marketing ? { marketingContext: marketing } : {}),
      ...(typeof body.analyticsSessionId === "string" && VARIANT_ID.test(body.analyticsSessionId) ? {analyticsSessionId: body.analyticsSessionId} : {}),
      ...attribution,
      returnUrl: new URL(publicPath(checkoutReturnPath), url.origin).href,
      ...(merchantCheckoutPath ? { merchantCheckoutUrl: new URL(publicPath(merchantCheckoutPath), url.origin).href } : {}),
    };
    return { body: checkoutBody };
  }

  function validOptionalString(value, maxLen) {
    return value == null || (typeof value === "string" && value.length <= maxLen);
  }

  function extractAttribution(obj) {
    if (!obj || typeof obj !== "object") return {};
    const fields = [
      ["utmSource", 100],
      ["utmMedium", 100],
      ["utmCampaign", 150],
      ["utmContent", 150],
      ["utmTerm", 150],
      ["referrerHost", 253],
    ];
    /** @type {Record<string, string>} */
    const out = {};
    for (const [key, maxLen] of fields) {
      if (typeof obj[key] === "string") {
        const trimmed = obj[key].trim();
        if (trimmed && trimmed.length <= maxLen) out[key] = trimmed;
      }
    }
    return out;
  }

  function siteClient(env) {
    if (!env.REAI_SITE_TOKEN) {
      throw Object.assign(new Error(messages.notConfigured), { status: 503 });
    }
    return new ReaiSiteClient({
      baseUrl: siteBaseUrl(env),
      token: env.REAI_SITE_TOKEN,
    });
  }

  /**
   * @template T
   * @param {import("../../reai/client/index.mjs").SiteApiResponse<T>} result
   * @returns {Promise<T>}
   */
  async function siteJson(result) {
    const response = result.response;
    if (!response.ok) {
      throw Object.assign(new Error(`Site API ${response.status}`), { status: response.status });
    }
    return result.json();
  }

  async function legacyStorefront(env, cached) {
    const client = siteClient(env);
    const catalogResult = await client.catalog(deliveryContext, cached?.etag);
    const catalogResponse = catalogResult.response;
    if (catalogResponse.status === 304 && cached) {
      return { store: cached.store, etag: cached.etag, revalidated: true };
    }
    if (!catalogResponse.ok) {
      throw Object.assign(new Error(`Site API ${catalogResponse.status}`), { status: catalogResponse.status });
    }
    const [catalog, list] = await Promise.all([
      catalogResult.json(),
      client.collections(deliveryContext).then(siteJson),
    ]);
    const collections = await Promise.all((list.collections || []).map(async (collection) => {
      if (!storefront.HANDLE.test(collection.handle)) return { ...collection, products: [] };
      try {
        return await siteJson(await client.collection(collection.handle, deliveryContext));
      } catch {
        return { ...collection, products: [] };
      }
    }));
    return {
      store: { ...catalog, products: catalog.products || [], collections },
      etag: catalogResponse.headers.get("ETag"),
      revalidated: false,
    };
  }

  async function buildStorefront(env, cached) {
    const result = await siteClient(env).storefront(deliveryContext, cached?.etag);
    const response = result.response;
    if (response.status === 404) return legacyStorefront(env, cached);
    if (response.status === 304 && cached) {
      return { store: cached.store, etag: cached.etag, revalidated: true };
    }
    if (!response.ok) {
      // The consolidated storefront endpoint can be briefly unavailable while
      // the catalog endpoints remain healthy. Keep cold requests renderable by
      // falling back to the older, independently served catalog projection on
      // upstream server errors; the fallback is only used for 5xx responses.
      if (response.status >= 500) {
        try { return await legacyStorefront(env, cached); } catch (error) { console.error("legacy storefront fallback failed", error); }
      }
      throw Object.assign(new Error(`Site API ${response.status}`), { status: response.status });
    }
    const store = await result.json();
    return {
      store: { ...store, products: store.products || [], collections: store.collections || [] },
      etag: response.headers.get("ETag"),
      revalidated: false,
    };
  }

  async function readCachedStorefront() {
    try {
      const cached = await caches.default.match(storefrontCache);
      if (!cached) return null;
      return {
        store: await cached.json(),
        etag: cached.headers.get("ETag"),
        cachedAt: Number(cached.headers.get("X-ReAI-Cached-At")) || 0,
      };
    } catch (error) { console.error("storefront cache read failed", error); }
    return null;
  }

  async function writeCachedStorefront(store, etag) {
    try {
      await caches.default.put(storefrontCache, new Response(JSON.stringify(store), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": `public, max-age=${STOREFRONT_CACHE_RETENTION_SECONDS}`,
          "X-ReAI-Cached-At": String(Date.now()),
          ...(etag ? { ETag: etag } : {}),
        },
      }));
    } catch (error) { console.error("storefront cache write failed", error); }
  }

  async function refreshStorefront(env, cached) {
    // Worker I/O belongs to the invoking request. Sharing an in-flight promise
    // can leave later visitors waiting on a canceled request's refresh forever.
    const refreshed = await buildStorefront(env, cached);
    await writeCachedStorefront(refreshed.store, refreshed.etag);
    return {
      store: refreshed.store,
      etag: refreshed.etag,
      cacheStatus: refreshed.revalidated ? "REVALIDATED" : cached ? "REFRESH" : "MISS",
    };
  }

  async function getStorefront(env, executionContext) {
    const cached = await readCachedStorefront();
    if (!cached) return refreshStorefront(env, null);
    const age = Date.now() - cached.cachedAt;
    if (age <= STOREFRONT_FRESH_MILLISECONDS) {
      return { store: cached.store, etag: cached.etag, cacheStatus: "HIT" };
    }
    if (
      age <= STOREFRONT_FRESH_MILLISECONDS + STOREFRONT_STALE_WHILE_REVALIDATE_MILLISECONDS &&
      executionContext?.waitUntil
    ) {
      executionContext.waitUntil(
        refreshStorefront(env, cached).catch((error) => console.error("Background storefront refresh failed", error)),
      );
      return { store: cached.store, etag: cached.etag, cacheStatus: "STALE" };
    }
    try {
      return await refreshStorefront(env, cached);
    } catch {
      return { store: cached.store, etag: cached.etag, cacheStatus: "STALE_IF_ERROR" };
    }
  }

  async function variantAvailability(env, variants) {
    const requested = variants || [];
    const batches = [];
    for (let index = 0; index < requested.length; index += 100) batches.push(requested.slice(index, index + 100));
    const batchEntries = await Promise.all(batches.map(async (batch) => {
      try {
        const payload = await siteJson(await siteClient(env).availabilities(
          batch.map((variant) => variant.id),
          deliveryContext,
        ));
        return payload.variants.map((variant) => [variant.variantId, variant.status === "AVAILABLE"]);
      } catch (error) {
        if (error.status !== 404) return batch.map((variant) => [variant.id, null]);
        return Promise.all(batch.map(async (variant) => {
          try {
            const payload = await siteJson(await siteClient(env).availability(variant.id, deliveryContext));
            return [variant.id, payload.status === "AVAILABLE"];
          } catch {
            return [variant.id, null];
          }
        }));
      }
    }));
    return Object.fromEntries(batchEntries.flat());
  }

  function catalogProducts(store, url) {
    return storefront.catalogProductsForRequest?.(store.products || [], { ...renderContext, url, collections: store.collections }) ?? store.products;
  }

  function cachedCommerceBody(route, store, url) {
    const context = {
      catalogVersion: store.catalogVersion,
      marketId: store.marketId,
      marketHandle: store.marketHandle,
      locale: store.locale,
      currency: store.currency,
    };
    if (route === "/reai/cart") {
      const ids = url.searchParams.getAll("variantId");
      const wanted = new Set(ids);
      return { key: `cart:${[...wanted].sort().join(",")}`, body: {
        ...context,
        products: store.products.flatMap((product) => {
          const variants = product.variants.filter((variant) => wanted.has(variant.id));
          return variants.length ? [{ id: product.id, title: product.title,
            variants: variants.map(({ id, price, options }) => ({ id, price, options })) }] : [];
        }),
      } };
    }
    if (route === "/reai/search") {
      const query = (url.searchParams.get("q") || "").slice(0, 200);
      const products = searchProducts(catalogProducts(store, url), query, 6).map((product) => {
        const image = storefront.searchImage?.(product) || product.images?.[0];
        const rendition = image?.renditions?.find((entry) => entry.width >= 160) || image;
        const productUrl = new URL(product.url || `/products/${product.handle}`, url.origin);
        if (pathPrefix && !productUrl.pathname.startsWith(`${pathPrefix}/`)) productUrl.pathname = publicPath(productUrl.pathname);
        if (product.selectedVariantId) productUrl.searchParams.set("variant", product.selectedVariantId);
        return { title: product.title, url: productUrl.pathname + productUrl.search, image: rendition?.url,
          price: Math.min(...product.variants.map((variant) => Number(variant.price))) };
      });
      return { key: `search:${encodeURIComponent(url.search)}`, body: { currency: store.currency, products } };
    }
    if (route === "/reai/catalog") {
      return {
        key: storefront.catalogProductsForRequest ? `catalog:${encodeURIComponent(url.search)}` : "catalog",
        body: { ...context, products: catalogProducts(store, url) },
      };
    }
    if (route === "/reai/collections") {
      return {
        key: "collections",
        body: {
          ...context,
          collections: store.collections.map(({ products, ...collection }) => collection),
        },
      };
    }
    if (route.startsWith("/reai/products/")) {
      const handle = route.slice("/reai/products/".length);
      const product = store.products.find((candidate) => candidate.handle === handle);
      return product ? { key: `product-${product.id}`, body: { ...context, ...product } } : null;
    }
    if (route.startsWith("/reai/collections/")) {
      const handle = route.slice("/reai/collections/".length);
      const collection = store.collections.find((candidate) => candidate.handle === handle);
      return collection ? { key: `collection-${collection.id}`, body: { ...context, ...collection } } : null;
    }
    return null;
  }

  function cacheEntityTag(key, store, snapshotEtag) {
    // Stock-driven collection order can change without a catalog edit.
    return `W/"${cacheKey}:${key}:${store.catalogVersion}:${store.marketId}:${store.locale}:${encodeURIComponent(snapshotEtag || "")}"`;
  }

  function matchesEntityTag(request, entityTag) {
    const strongForm = entityTag.replace(/^W\//, "");
    return (request.headers.get("If-None-Match") || "")
      .split(",")
      .some((candidate) => candidate.trim() === "*" || candidate.trim().replace(/^W\//, "") === strongForm);
  }

  async function cachedCommerceResponse(request, env, route, executionContext) {
    if (request.method !== "GET") return null;
    if (
      route !== "/reai/search"
      && route !== "/reai/cart"
      && route !== "/reai/catalog"
      && route !== "/reai/collections"
      && !route.startsWith("/reai/products/")
      && !route.startsWith("/reai/collections/")
    ) return null;
    const cached = await getStorefront(env, executionContext);
    const url = new URL(request.url);
    const store = storefront.localizeStorefront
      ? storefront.localizeStorefront(cached.store, { ...renderContext, url }) : cached.store;
    const resolved = cachedCommerceBody(route, store, url);
    if (!resolved) return null;
    const entityTag = cacheEntityTag(resolved.key, cached.store, cached.etag);
    const headers = securityHeaders(new Headers({
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      "Content-Language": canonicalLocale,
      ETag: entityTag,
      "X-ReAI-Storefront-Cache": cached.cacheStatus,
    }), env);
    if (matchesEntityTag(request, entityTag)) return new Response(null, { status: 304, headers });
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify(resolved.body), { headers });
  }

  async function siteApiResponse(request, env, url, executionContext) {
    if (!env.REAI_SITE_TOKEN) return jsonResponse({ error: messages.notConfigured }, 503, env);

    const route = stripPathPrefix(url.pathname, pathPrefix);
    if (route == null) return jsonResponse({ error: messages.routeNotFound }, 404, env);
    if (route === "/reai/cart") {
      const ids = url.searchParams.getAll("variantId");
      if (request.method !== "GET") return jsonResponse({ error: messages.methodNotAllowed }, 405, env);
      if (!ids.length || ids.length > 100 || ids.some((id) => !VARIANT_ID.test(id))) {
        return jsonResponse({ error: "Provide 1–100 valid variant IDs." }, 400, env);
      }
    }
    // Project the cached snapshot before serializing: localization must not
    // bypass compact search/cart responses or issue a second catalog fetch.
    const cachedResponse = await cachedCommerceResponse(request, env, route, executionContext).catch(() => null);
    if (cachedResponse) return cachedResponse;
    const client = siteClient(env);
    let upstreamResult;
    let cacheControl = "public, max-age=60, stale-while-revalidate=300";

    if (["/reai/search", "/reai/cart"].includes(route)) return jsonResponse({ error: messages.temporarilyUnavailable }, 503, env);

    if (request.method === "GET" && route === "/reai/site") {
      upstreamResult = client.site();
    } else if (request.method === "GET" && route === "/reai/catalog") {
      upstreamResult = client.catalog(deliveryContext);
    } else if (request.method === "GET" && route.startsWith("/reai/products/")) {
      const handle = route.slice("/reai/products/".length);
      if (!handle || handle.includes("/")) return jsonResponse({ error: messages.invalidProductHandle }, 400, env);
      upstreamResult = client.product(handle, deliveryContext);
    } else if (request.method === "GET" && route === "/reai/collections") {
      upstreamResult = client.collections(deliveryContext);
    } else if (request.method === "GET" && route.startsWith("/reai/collections/")) {
      const handle = route.slice("/reai/collections/".length);
      if (!handle || handle.includes("/") || !storefront.HANDLE.test(handle)) {
        return jsonResponse({ error: messages.invalidCollectionHandle }, 400, env);
      }
      upstreamResult = client.collection(handle, deliveryContext);
    } else if (request.method === "GET" && route === "/reai/availability") {
      const variantIds = [...new Set(url.searchParams.getAll("variantId"))];
      if (!variantIds.length || variantIds.length > 100 || variantIds.some((id) => !VARIANT_ID.test(id))) {
        return jsonResponse({ error: messages.invalidVariantId }, 400, env);
      }
      upstreamResult = client.availabilities(variantIds, deliveryContext);
      cacheControl = "no-store";
    } else if (request.method === "GET" && route.startsWith("/reai/availability/")) {
      const variantId = route.slice("/reai/availability/".length);
      if (!VARIANT_ID.test(variantId)) return jsonResponse({ error: messages.invalidVariantId }, 400, env);
      upstreamResult = client.availability(variantId, deliveryContext);
      cacheControl = "no-store";
    } else if (request.method === "POST" && route === "/reai/analytics/events") {
      if (env.CHECKOUT_ENABLED === "false") return new Response(null, {status: 204, headers: {"Cache-Control": "no-store"}});
      if (request.headers.get("Origin") !== url.origin) return jsonResponse({ error: "Invalid origin" }, 403, env);
      if (Number(request.headers.get("Content-Length")) > 16000) return jsonResponse({ error: "Batch too large" }, 413, env);
      if (env.ANALYTICS_RATE_LIMIT) {
        const { success } = await env.ANALYTICS_RATE_LIMIT.limit({ key: `analytics:${url.host}:${request.headers.get("CF-Connecting-IP") || "local"}` });
        if (!success) return jsonResponse({ error: "Rate limited" }, 429, env);
      }
      const text = await request.text();
      if (text.length>16000) return jsonResponse({ error: "Batch too large" }, 413, env);
      let batch;
      try { batch=JSON.parse(text); } catch { return jsonResponse({ error: "Invalid events" }, 400, env); }
      const kinds=new Set(["page_view","product_view","add_to_cart","remove_from_cart","checkout_view"]);
      if (!batch || !Array.isArray(batch.events) || batch.events.length<1 || batch.events.length>25 || batch.events.some((event) =>
          !event || typeof event!=="object" || !VARIANT_ID.test(event.id) || !VARIANT_ID.test(event.sessionId) || !kinds.has(event.kind) || typeof event.path!=="string" || event.path.length>500 || !/^\/[^?#\s]*$/.test(event.path) ||
          (event.productId!=null && !VARIANT_ID.test(event.productId)) || (event.variantId!=null && !VARIANT_ID.test(event.variantId)) ||
          (event.campaignRecipient!=null && !VARIANT_ID.test(event.campaignRecipient)) ||
          !validOptionalString(event.utmSource, 100) || !validOptionalString(event.utmMedium, 100) ||
          !validOptionalString(event.utmCampaign, 150) || !validOptionalString(event.utmContent, 150) ||
          !validOptionalString(event.utmTerm, 150) || !validOptionalString(event.referrerHost, 253) ||
          (event.quantity!=null && (!Number.isInteger(event.quantity) || event.quantity<1 || event.quantity>100)))) return jsonResponse({ error: "Invalid events" }, 400, env);
      const marketing = batch.marketingConsent === true && batch.events.some(event => event.kind === "add_to_cart")
        ? marketingContext(request, url, true)
        : undefined;
      // Forward allowlisted event fields and derive marketing context from the request headers.
      upstreamResult = client.analyticsEvents({
        origin: url.origin,
        emailVisitTracking: batch.emailVisitTracking === true,
        events: batch.events.map(({ id, sessionId, kind, path, productId, variantId, quantity, campaignRecipient, utmSource, utmMedium, utmCampaign, utmContent, utmTerm, referrerHost }) =>
          ({ id, sessionId, kind, path, productId, variantId, quantity, campaignRecipient, ...extractAttribution({ utmSource, utmMedium, utmCampaign, utmContent, utmTerm, referrerHost }) })),
        ...(marketing ? { marketingContext: marketing } : {}),
      });
      cacheControl="no-store";
    } else if (request.method === "POST" && ["/reai/newsletter/subscribe", "/reai/stock/subscribe"].includes(route)) {
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) return jsonResponse({ error: messages.invalidNewsletter }, 403, env);
      if (env.NEWSLETTER_RATE_LIMIT) {
        const { success } = await env.NEWSLETTER_RATE_LIMIT.limit({ key: `newsletter:${url.host}:${request.headers.get("CF-Connecting-IP") || "local"}` });
        if (!success) return jsonResponse({ error: messages.signupRateLimited }, 429, env);
      }
      let body;
      try {
        const text = await request.text();
        if (text.length > 4096) return jsonResponse({ error: messages.invalidNewsletter }, 400, env);
        if (request.headers.get("Content-Type")?.includes("application/x-www-form-urlencoded")) {
          const form = new URLSearchParams(text);
          body = Object.fromEntries(form);
          body.consent = body.consent === "true";
          if (body.welcomeDiscount != null) {
            if (!["true", "false"].includes(body.welcomeDiscount)) return jsonResponse({ error: messages.invalidNewsletter }, 400, env);
            body.welcomeDiscount = body.welcomeDiscount === "true";
          }
          const formLists = form.getAll("lists").flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
          const formRemoveLists = form.getAll("removeLists").flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
          body.lists = formLists.length ? formLists : undefined;
          body.removeLists = formRemoveLists.length ? formRemoveLists : undefined;
        } else body = JSON.parse(text);
      } catch { return jsonResponse({ error: messages.invalidJson }, 400, env); }
      const email = typeof body?.email === "string" ? body.email.trim() : "";
      const name = typeof body?.name === "string" ? body.name.trim() : body?.name;
      if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || body.consent !== true || (name != null && (typeof name !== "string" || name.length > 75))) {
        return jsonResponse({ error: messages.invalidNewsletter }, 400, env);
      }
      const formPost = request.headers.get("Content-Type")?.includes("application/x-www-form-urlencoded");
      const action = route === "/reai/stock/subscribe" ? "stock" : "newsletter";
      if (await humanCheckFailed(request, env, url, formPost ? body["cf-turnstile-response"] : body.turnstileToken, action)) {
        return formPost
          ? htmlResponse(storefront.renderMessagePage(null, { title: "Signup", heading: "Please try again", text: "We could not verify your request. Make sure JavaScript is enabled, refresh the page and try again." }), env, 403, "no-store")
          : jsonResponse({ error: messages.humanCheckFailed }, 403, env);
      }
      if (route === "/reai/stock/subscribe") {
        if (!VARIANT_ID.test(body.variantId)) return jsonResponse({ error: messages.invalidVariantId }, 400, env);
        upstreamResult = client.subscribeStock({ variantId: body.variantId, email, consent: true, locale: canonicalLocale, ...(name ? { name } : {}) });
        if (request.headers.get("Content-Type")?.includes("application/x-www-form-urlencoded")) {
          const upstream = (await upstreamResult).response;
          if (!upstream.ok) return htmlResponse(storefront.renderMessagePage(null, { title: "Stock notification", heading: "Please try again", text: "We could not save your request. Go back, refresh the product page and try again." }), env, upstream.status);
          const returnTo = typeof body.returnTo === "string" && /^\/products\/[a-z0-9-]+(?:\?view=(?:men|women))?$/.test(body.returnTo) ? body.returnTo : "/collections/all";
          return Response.redirect(new URL(`${returnTo}${returnTo.includes("?") ? "&" : "?"}notification=requested`,url.origin).href,303);
        }
      } else {
        if (body.welcomeDiscount != null && typeof body.welcomeDiscount !== "boolean") return jsonResponse({ error: messages.invalidNewsletter }, 400, env);
        const parseListHandles = (raw) => {
          if (raw == null) return [];
          if (!Array.isArray(raw) || raw.length > 50) return null;
          const seen = new Set();
          for (const entry of raw) {
            if (typeof entry !== "string") return null;
            const handle = entry.trim().toLowerCase();
            if (!handle || handle.length > 64 || !/^[a-z0-9]+([_-][a-z0-9]+)*$/.test(handle)) return null;
            seen.add(handle);
          }
          return [...seen];
        };
        const lists = parseListHandles(body.lists);
        const removeLists = parseListHandles(body.removeLists);
        if (!lists || !removeLists || lists.some((handle) => removeLists.includes(handle))) {
          return jsonResponse({ error: messages.invalidNewsletter }, 400, env);
        }
        // Only a Turnstile check this Worker actually passed vouches for a person; without it ReAI asks the address to confirm.
        const humanVerified = Boolean(env.TURNSTILE_SECRET_KEY);
        upstreamResult = client.subscribeNewsletter({
          email,
          consent: true,
          locale: canonicalLocale,
          ...(body.welcomeDiscount === true ? { welcomeDiscount: true } : {}),
          ...(name ? { name } : {}),
          ...(lists.length ? { lists } : {}),
          ...(removeLists.length ? { removeLists } : {}),
          ...(humanVerified ? { humanVerified: true } : {}),
        });
        if (request.headers.get("Content-Type")?.includes("application/x-www-form-urlencoded")) {
          const upstream = (await upstreamResult.catch(() => ({ response: new Response(null, { status: 503 }) }))).response;
          return htmlResponse(storefront.renderMessagePage(null, upstream.ok
            ? { title: "Newsletter signup", heading: "Thanks for joining", text: body.welcomeDiscount === true ? "Check your email for your welcome discount. If you have already requested it, use the code in your earlier email." : "You're on the list. Thanks for joining our community." }
            : { title: "Newsletter signup", heading: "Please try again", text: "We could not save your signup. Go back and try again in a moment." }), env, upstream.ok ? 200 : upstream.status);
        }
      }
      cacheControl = "no-store";
    } else if (request.method === "POST" && route === "/reai/checkout/start") {
      if (env.CHECKOUT_ENABLED === "false") return jsonResponse({ error: "Checkout is disabled in this preview." }, 403, env);
      if (merchantCheckoutPath && request.headers.get("Origin") !== url.origin) return jsonResponse({ error: "Invalid request origin." }, 403, env);
      if (merchantCheckoutPath && await checkoutRateLimited(request, env, url)) return jsonResponse({ error: "Too many checkout requests. Please wait a moment." }, 429, env);
      const checkout = await checkoutRequest(request, url, env);
      if (checkout.error) return checkout.error;
      upstreamResult = client.createCheckoutSession(
        { ...checkout.body, ...(countryCode ? { countryCode } : {}) },
        deliveryContext,
        request.headers.get("Idempotency-Key") || crypto.randomUUID(),
      );
      cacheControl = "no-store";
    } else if (["GET", "POST"].includes(request.method)) {
      return jsonResponse({ error: messages.routeNotFound }, 404, env);
    } else {
      return jsonResponse({ error: messages.methodNotAllowed }, 405, env);
    }

    try {
      const upstream = (await upstreamResult).response;
      const responseHeaders = securityHeaders(new Headers(), env);
      responseHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "application/json; charset=utf-8");
      responseHeaders.set("Cache-Control", upstream.ok ? cacheControl : "no-store");
      responseHeaders.set("Content-Language", canonicalLocale);
      let body = upstream.body;
      if (upstream.ok && ["/reai/catalog", "/reai/collections"].includes(route)) {
        let store = await upstream.json();
        if (storefront.localizeStorefront) store = storefront.localizeStorefront(store, { ...renderContext, url });
        if (route === "/reai/catalog" && storefront.catalogProductsForRequest) {
          body = JSON.stringify({ ...store, products: catalogProducts(store, url) });
        } else {
          body = JSON.stringify(store);
        }
      }
      return new Response(body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      console.error("Site API request failed", error);
      return jsonResponse({ error: messages.temporarilyUnavailable }, 502, env);
    }
  }

  async function checkoutRateLimited(request, env, url) {
    if (!env.CHECKOUT_RATE_LIMIT) return false;
    const result = await env.CHECKOUT_RATE_LIMIT.limit({ key: `checkout:${url.host}:${request.headers.get("CF-Connecting-IP") || "local"}` });
    return !result.success;
  }

  function customerCookieValue(request) {
    const raw = request.headers.get("Cookie")?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${CUSTOMER_SESSION_COOKIE}=`))
      ?.slice(CUSTOMER_SESSION_COOKIE.length + 1);
    if (!raw) return null;
    try {
      const value = decodeURIComponent(raw).trim();
      return value && value.length <= 200 ? value : null;
    } catch {
      return null;
    }
  }

  function customerSessionCookie(token, url, maxAge = CUSTOMER_SESSION_MAX_AGE) {
    const secure = url.protocol === "https:" ? "; Secure" : "";
    return `${CUSTOMER_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
  }

  async function customerPortal(request, env, url) {
    const path = stripPathPrefix(url.pathname, pathPrefix);
    if (!path?.startsWith("/reai/customer/")) return null;
    const privateHeaders = (extra = {}) => {
      const headers = securityHeaders(new Headers({
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Content-Language": canonicalLocale,
        ...extra,
      }), env);
      headers.set("Referrer-Policy", "no-referrer");
      return headers;
    };
    const privateJson = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
      status,
      headers: privateHeaders({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders }),
    });
    const isSameOriginMutation = () => request.headers.get("Origin") === url.origin && request.headers.get("Sec-Fetch-Site") !== "cross-site";
    const readJson = async (maxBytes = 8192) => {
      const text = await request.text();
      if (text.length > maxBytes) return { error: privateJson({ error: "Request too large." }, 413) };
      try { return { body: JSON.parse(text) }; } catch { return { error: privateJson({ error: messages.invalidJson }, 400) }; }
    };

    let client;
    try { client = siteClient(env); } catch (error) {
      return privateJson({ error: error.message || messages.notConfigured }, error.status || 503);
    }

    try {
      if (path === "/reai/customer/login") {
        if (request.method !== "POST") return privateJson({ error: messages.methodNotAllowed }, 405);
        if (!isSameOriginMutation()) return privateJson({ error: "Invalid request origin." }, 403);
        if (await checkoutRateLimited(request, env, url)) return privateJson({ error: "Too many attempts. Please wait a moment." }, 429);
        const parsed = await readJson(1024);
        if (parsed.error) return parsed.error;
        const email = typeof parsed.body?.email === "string" ? parsed.body.email.trim() : "";
        const orderNumber = typeof parsed.body?.orderNumber === "string" ? parsed.body.orderNumber.trim() : "";
        if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !orderNumber || orderNumber.length > 100) {
          return privateJson({ error: "Provide a valid email address and order number." }, 400);
        }
        const upstream = (await client.createCustomerSession({ email, orderNumber })).response;
        if (!upstream.ok) return new Response(upstream.body, { status: upstream.status, headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8" }) });
        const data = await upstream.json();
        return privateJson({ customer: data.customer, expiresAt: data.expiresAt }, 200, {
          "Set-Cookie": customerSessionCookie(data.token, url),
        });
      }

      if (path === "/reai/customer/login-link") {
        if (request.method !== "POST") return privateJson({ error: messages.methodNotAllowed }, 405);
        if (!isSameOriginMutation()) return privateJson({ error: "Invalid request origin." }, 403);
        if (env.NEWSLETTER_RATE_LIMIT) {
          const { success } = await env.NEWSLETTER_RATE_LIMIT.limit({ key: `customer-link:${url.host}:${request.headers.get("CF-Connecting-IP") || "local"}` });
          if (!success) return privateJson({ error: "Please wait a moment before requesting another link." }, 429);
        }
        const parsed = await readJson(1024);
        if (parsed.error) return parsed.error;
        const email = typeof parsed.body?.email === "string" ? parsed.body.email.trim() : "";
        if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return privateJson({ error: "Provide a valid email address." }, 400);
        }
        const returnUrl = new URL(publicPath("/reai/customer/verify"), url.origin).href;
        const upstream = (await client.requestCustomerLoginLink({ email, returnUrl, locale: canonicalLocale })).response;
        if (!upstream.ok) return new Response(upstream.body, { status: upstream.status, headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8" }) });
        return privateJson({ accepted: true }, 200);
      }

      if (path === "/reai/customer/verify") {
        if (request.method !== "GET") return privateJson({ error: messages.methodNotAllowed }, 405);
        const token = url.searchParams.get("token")?.trim() || "";
        const target = new URL(publicPath(customerReturnsPath), url.origin);
        if (!token || token.length > 200) {
          target.searchParams.set("loginError", "expired");
          return new Response(null, { status: 303, headers: privateHeaders({ Location: target.href }) });
        }
        const upstream = (await client.createCustomerSessionFromLink({ token })).response;
        if (!upstream.ok) {
          target.searchParams.set("loginError", "expired");
          return new Response(null, { status: 303, headers: privateHeaders({ Location: target.href }) });
        }
        const data = await upstream.json();
        return new Response(null, {
          status: 303,
          headers: privateHeaders({
            Location: target.href,
            "Set-Cookie": customerSessionCookie(data.token, url),
          }),
        });
      }

      if (path === "/reai/customer/logout") {
        if (request.method !== "POST") return privateJson({ error: messages.methodNotAllowed }, 405);
        if (!isSameOriginMutation()) return privateJson({ error: "Invalid request origin." }, 403);
        const token = customerCookieValue(request);
        if (token) await client.deleteCustomerSession(token).catch(() => null);
        return privateJson({ ok: true }, 200, { "Set-Cookie": customerSessionCookie("", url, 0) });
      }

      const sessionToken = customerCookieValue(request);
      if (!sessionToken) return privateJson({ error: "Customer sign-in required." }, 401);

      if (path === "/reai/customer/session" && request.method === "GET") {
        const upstream = (await client.customerSession(sessionToken)).response;
        const extra = upstream.status === 401 ? { "Set-Cookie": customerSessionCookie("", url, 0) } : {};
        return new Response(upstream.body, {
          status: upstream.status,
          headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8", ...extra }),
        });
      }

      if (path === "/reai/customer/orders" && request.method === "GET") {
        const upstream = (await client.customerOrders(sessionToken)).response;
        const extra = upstream.status === 401 ? { "Set-Cookie": customerSessionCookie("", url, 0) } : {};
        return new Response(upstream.body, {
          status: upstream.status,
          headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8", ...extra }),
        });
      }

      if (path === "/reai/customer/gift-cards" && request.method === "GET") {
        const value = url.searchParams.get("offset") ?? "0";
        const offset = Number(value);
        if (!/^\d{1,10}$/.test(value) || offset > 2147483597) {
          return privateJson({ error: "Invalid page offset." }, 400);
        }
        const upstream = (await client.customerGiftCards(sessionToken, offset)).response;
        const extra = upstream.status === 401 ? { "Set-Cookie": customerSessionCookie("", url, 0) } : {};
        return new Response(upstream.body, {
          status: upstream.status,
          headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8", ...extra }),
        });
      }

      if (path === "/reai/customer/gift-card-deliveries" && request.method === "POST") {
        if (env.CHECKOUT_ENABLED === "false" || !isSameOriginMutation()) return privateJson({}, 403);
        if (!env.TURNSTILE_SECRET_KEY || !env.NEWSLETTER_RATE_LIMIT) return privateJson({ error: messages.temporarilyUnavailable }, 503);
        const rate = await env.NEWSLETTER_RATE_LIMIT.limit({
          key: `gift-delivery:${url.host}:${request.headers.get("CF-Connecting-IP") || "local"}`,
        });
        if (!rate.success) return privateJson({ error: messages.signupRateLimited }, 429);
        const parsed = await readJson(8192);
        if (parsed.error) return parsed.error;
        const body = parsed.body;
        /** @param {unknown} value */
        const field = (value) => typeof value === "string" ? value.trim() : "";
        const code = field(body?.code);
        const recipientEmail = field(body?.recipientEmail);
        const recipientName = field(body?.recipientName);
        const senderName = field(body?.senderName);
        const message = field(body?.message);
        if (!code || code.length > 32 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipientEmail)
          || recipientEmail.length > 254 || recipientName.length > 100 || senderName.length > 100 || message.length > 500) {
          return privateJson({}, 400);
        }
        if (await humanCheckFailed(request, env, url, body?.turnstileToken, "gift-delivery")) {
          return privateJson({ error: messages.humanCheckFailed }, 403);
        }
        const upstream = (await client.emailCustomerGiftCard(sessionToken, {
          code, recipientEmail, recipientName, senderName, message, locale: canonicalLocale,
        })).response;
        const extra = upstream.status === 401 ? { "Set-Cookie": customerSessionCookie("", url, 0) } : {};
        return new Response(upstream.body, {
          status: upstream.status,
          headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8", ...extra }),
        });
      }

      if (path === "/reai/customer/returns" && request.method === "POST") {
        if (env.CHECKOUT_ENABLED === "false") return privateJson({ error: "Returns are disabled in this preview." }, 403);
        if (!isSameOriginMutation()) return privateJson({ error: "Invalid request origin." }, 403);
        if (await checkoutRateLimited(request, env, url)) return privateJson({ error: "Too many requests. Please wait a moment." }, 429);
        const parsed = await readJson(16384);
        if (parsed.error) return parsed.error;
        const body = parsed.body;
        const fallbackResolution = body?.type === "EXCHANGE" ? "EXCHANGE" : "REFUND";
        if (typeof body?.orderId !== "string" || !body.orderId.trim() || !Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 50) {
          return privateJson({ error: "Select at least one item to return." }, 400);
        }
        const items = body.items.map((item) => {
          /** @type {"REFUND" | "EXCHANGE" | "STORE_CREDIT"} */
          const resolution = item?.resolution === "EXCHANGE" || item?.resolution === "STORE_CREDIT" || item?.resolution === "REFUND"
            ? item.resolution
            : fallbackResolution;
          return {
            lineNumber: item?.lineNumber,
            quantity: item?.quantity,
            resolution,
            ...(typeof item?.reason === "string" && item.reason.trim() ? { reason: item.reason.trim().slice(0, 100) } : {}),
            ...(resolution === "EXCHANGE" && typeof item?.exchangeVariantId === "string" && VARIANT_ID.test(item.exchangeVariantId) ? { exchangeVariantId: item.exchangeVariantId } : {}),
          };
        });
        if (items.some((item) => !Number.isInteger(item.lineNumber) || item.lineNumber < 1 || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100)) {
          return privateJson({ error: "Invalid return item selection." }, 400);
        }
        const idempotencyKey = request.headers.get("Idempotency-Key") || crypto.randomUUID();
        const upstream = (await client.createCustomerReturn(sessionToken, {
          orderId: body.orderId.trim(),
          items,
          ...(typeof body.comment === "string" && body.comment.trim() ? { comment: body.comment.trim().slice(0, 500) } : {}),
          locale: canonicalLocale,
        }, idempotencyKey)).response;
        const extra = upstream.status === 401 ? { "Set-Cookie": customerSessionCookie("", url, 0) } : {};
        return new Response(upstream.body, {
          status: upstream.status,
          headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8", ...extra }),
        });
      }

      const cancelMatch = path.match(/^\/reai\/customer\/returns\/([0-9a-f-]{36})$/i);
      if (cancelMatch && request.method === "DELETE" && VARIANT_ID.test(cancelMatch[1])) {
        if (env.CHECKOUT_ENABLED === "false") return privateJson({ error: "Returns are disabled in this preview." }, 403);
        if (!isSameOriginMutation()) return privateJson({ error: "Invalid request origin." }, 403);
        if (await checkoutRateLimited(request, env, url)) return privateJson({ error: "Too many requests. Please wait a moment." }, 429);
        const upstream = (await client.cancelCustomerReturn(sessionToken, cancelMatch[1])).response;
        const extra = upstream.status === 401 ? { "Set-Cookie": customerSessionCookie("", url, 0) } : {};
        return new Response(upstream.body, {
          status: upstream.status,
          headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8", ...extra }),
        });
      }

      const labelMatch = path.match(/^\/reai\/customer\/returns\/([0-9a-f-]{36})\/label$/i);
      if (labelMatch && request.method === "GET" && VARIANT_ID.test(labelMatch[1])) {
        const upstream = (await client.customerReturnLabel(sessionToken, labelMatch[1], canonicalLocale)).response;
        if (!upstream.ok) {
          return new Response(upstream.body, {
            status: upstream.status,
            headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8" }),
          });
        }
        return new Response(upstream.body, {
          status: 200,
          headers: privateHeaders({
            "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
            "Content-Disposition": upstream.headers.get("Content-Disposition") || 'attachment; filename="return-label.pdf"',
          }),
        });
      }

      const customsMatch = path.match(/^\/reai\/customer\/returns\/([0-9a-f-]{36})\/customs-invoice$/i);
      if (customsMatch && request.method === "GET" && VARIANT_ID.test(customsMatch[1])) {
        const upstream = (await client.customerReturnCustomsInvoice(sessionToken, customsMatch[1])).response;
        if (!upstream.ok) {
          return new Response(upstream.body, {
            status: upstream.status,
            headers: privateHeaders({ "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8" }),
          });
        }
        return new Response(upstream.body, {
          status: 200,
          headers: privateHeaders({
            "Content-Type": upstream.headers.get("Content-Type") || "application/pdf",
            "Content-Disposition": upstream.headers.get("Content-Disposition") || 'attachment; filename="return-customs-invoice.pdf"',
          }),
        });
      }

      return privateJson({ error: messages.routeNotFound }, 404);
    } catch (error) {
      console.error("Customer Site API request failed", error);
      return privateJson({ error: messages.temporarilyUnavailable }, 502);
    }
  }

  async function merchantCheckout(request, env, url) {
    if (!merchantCheckoutPath) return null;
    const path = stripPathPrefix(url.pathname, pathPrefix);
    const api = path?.match(/^\/reai\/checkout\/([a-f0-9]{32})(?:\/(delivery-options|prepare-payment|change-country|address-suggestions))?$/);
    const isPage = path === merchantCheckoutPath || path === checkoutReturnPath;
    if (!api && !isPage) return null;
    const headers = securityHeaders(new Headers({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" }), env);
    headers.set("Content-Language", canonicalLocale);
    headers.set("Referrer-Policy", "no-referrer");
    try {
      const id = api?.[1] || url.searchParams.get("checkout");
      if (!id || !/^[a-f0-9]{32}$/.test(id)) return isPage ? Response.redirect(new URL("/cart", url.origin).href, 303) : jsonResponse({ error: "Checkout not found." }, 404, env);
      const client = siteClient(env);
      let result;
      if (["GET", "HEAD"].includes(request.method) && !api?.[2]) result = await client.checkoutDetails(id);
      else if (api?.[2] === "address-suggestions" && request.method === "GET") {
        if (request.headers.get("Sec-Fetch-Site") === "cross-site") return jsonResponse({ error: "Invalid request origin." }, 403, env);
        if (await checkoutRateLimited(request, env, url)) return jsonResponse({ error: "Too many checkout requests. Please wait a moment." }, 429, env);
        const query = url.searchParams.get("query") || "";
        if (query.length > 254) return jsonResponse({ error: "Address query too long." }, 400, env);
        result = await client.checkoutAddressSuggestions(id, query, url.searchParams.get("countryCode") || "NO");
      }
      else if (api && ["PATCH", "POST"].includes(request.method)) {
        if (env.CHECKOUT_ENABLED === "false") return jsonResponse({ error: "Checkout is disabled in this preview." }, 403, env);
        if (request.headers.get("Origin") !== url.origin || request.headers.get("Sec-Fetch-Site") === "cross-site") return jsonResponse({ error: "Invalid request origin." }, 403, env);
        if (await checkoutRateLimited(request, env, url)) return jsonResponse({ error: "Too many checkout requests. Please wait a moment." }, 429, env);
        const text = await request.text();
        if (text.length > 8192) return jsonResponse({ error: "Request too large." }, 413, env);
        let body;
        try { body = JSON.parse(text); } catch { return jsonResponse({ error: "Invalid JSON." }, 400, env); }
        if (request.method === "PATCH" && !api[2]) {
          const { marketingConsent, marketingContext: _ignored, ...updateBody } = body && typeof body === "object" ? body : {};
          if (typeof marketingConsent === "boolean") {
            updateBody.marketingContext = marketingConsent
              ? (marketingContext(request, url, true) || { consent: false })
              : { consent: false };
          }
          result = await client.updateCheckout(id, updateBody);
        }
        else if (request.method === "POST" && api[2] === "delivery-options") result = await client.checkoutDeliveryOptions(id, body);
        else if (request.method === "POST" && api[2] === "change-country") result = await client.changeCheckoutCountry(id, body, request.headers.get("Idempotency-Key") || crypto.randomUUID());
        else if (request.method === "POST" && api[2] === "prepare-payment") result = await client.prepareCheckoutPayment(id, body);
        else return jsonResponse({ error: "Method not allowed." }, 405, env);
      } else return jsonResponse({ error: "Method not allowed." }, 405, env);
      const upstream = result.response;
      if (!upstream.ok) {
        headers.set("Content-Type", "application/json; charset=utf-8");
        return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers });
      }
      const details = await upstream.json();
      if (details.marketHandle && details.customer?.countryCode) {
        headers.set("X-Reai-Checkout-Market", details.marketHandle);
        headers.set("X-Reai-Checkout-Country", details.customer.countryCode);
      }
      if (!isPage) {
        headers.set("Content-Type", "application/json; charset=utf-8");
        return new Response(request.method === "HEAD" ? null : JSON.stringify(details), { status: upstream.status, headers });
      }
      headers.set("Content-Type", "text/html; charset=utf-8");
      return new Response(request.method === "HEAD" ? null : storefront.renderCheckoutPage(details, { completed: path === checkoutReturnPath, pathPrefix }), { headers });
    } catch {
      return new Response("Checkout is temporarily unavailable. Please refresh to try again.", { status: 503, headers });
    }
  }

  async function renderCommerce(request, env, url, executionContext) {
    const pageContext = { ...renderContext, url };
    const storefrontPath = stripPathPrefix(url.pathname, pathPrefix);
    if (storefrontPath == null) return null;
    const route = storefront.matchRoute(storefrontPath);
    if (!route) return null;
    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ error: messages.methodNotAllowed }, 405, env);
    }
    if (route.needsSlash) {
      return Response.redirect(`${url.origin}${publicPath(route.canonicalPath)}${url.search}`, 301);
    }

    let store;
    let cacheStatus;
    try {
      const cached = await getStorefront(env, executionContext);
      store = cached.store;
      cacheStatus = cached.cacheStatus;
      if (storefront.localizeStorefront) store = storefront.localizeStorefront(store, pageContext);
    } catch (error) {
      console.error("Storefront snapshot failed", error);
      if (route.type === "home") return null;
      if (route.type === "sitemap") return jsonResponse({ error: messages.temporarilyUnavailable }, 502, env);
      return htmlResponse(storefront.renderUnavailablePage(null, pageContext, route.canonicalPath || "/"), env, 502);
    }

    if (route.type === "home") {
      const variants = storefront.homeAvailabilityVariants?.(store, pageContext) || [];
      const availability = variants.length ? await variantAvailability(env, variants) : {};
      const response = htmlResponse(storefront.renderHomePage(store, { ...pageContext, availability }), env);
      if (variants.length) response.headers.set("Cache-Control", "no-store");
      response.headers.set("X-ReAI-Storefront-Cache", cacheStatus);
      return response;
    }
    if (route.type === "sitemap") {
      const response = xmlResponse(storefront.renderSitemap(store, pageContext), env);
      response.headers.set("X-ReAI-Storefront-Cache", cacheStatus);
      return response;
    }

    if (route.type === "page" && typeof storefront.renderPage === "function") {
      const html = storefront.renderPage(store, route.handle, pageContext);
      if (!html) return htmlResponse(storefront.renderNotFoundPage(store, pageContext, route.canonicalPath), env, 404);
      const response = htmlResponse(html, env);
      response.headers.set("X-ReAI-Storefront-Cache", cacheStatus);
      return response;
    }

    if (route.type === "collection") {
      if (!route.valid) return htmlResponse(storefront.renderNotFoundPage(store, pageContext, route.canonicalPath), env, 404);
      if (route.handle !== "all" && !storefront.collectionByHandle(store, route.handle)) {
        try {
          const detail = await siteJson(await siteClient(env).collection(route.handle, deliveryContext));
          store = { ...store, collections: [...store.collections, detail] };
        } catch (error) {
          if (error.status === 404) {
            return htmlResponse(storefront.renderNotFoundPage(store, pageContext, route.canonicalPath), env, 404);
          }
          return htmlResponse(storefront.renderUnavailablePage(store, pageContext, route.canonicalPath), env, 502);
        }
      }
      const requestedVariants = storefront.collectionAvailabilityVariants?.(store, route.handle, pageContext) || [];
      const availability = requestedVariants.length ? await variantAvailability(env, requestedVariants) : {};
      const response = htmlResponse(
        storefront.renderCollectionPage(store, route.handle, { ...pageContext, availability }), env, 200,
        requestedVariants.length ? "no-store" : "public, max-age=60, stale-while-revalidate=300",
      );
      response.headers.set("X-ReAI-Storefront-Cache", cacheStatus);
      return response;
    }

    if (route.type === "product") {
      if (!route.valid) return htmlResponse(storefront.renderNotFoundPage(store, pageContext, route.canonicalPath), env, 404);
      let product = storefront.productByHandle(store, route.handle);
      if (!product) {
        try {
          product = await siteJson(await siteClient(env).product(route.handle, deliveryContext));
        } catch (error) {
          if (error.status === 404) {
            return htmlResponse(storefront.renderNotFoundPage(store, pageContext, route.canonicalPath), env, 404);
          }
          return htmlResponse(storefront.renderUnavailablePage(store, pageContext, route.canonicalPath), env, 502);
        }
      }
      const availability = await variantAvailability(env, storefront.productAvailabilityVariants?.(store, product, pageContext) || product.variants);
      const response = htmlResponse(storefront.renderProductPage(store, product, availability, pageContext), env);
      response.headers.set("X-ReAI-Storefront-Cache", cacheStatus);
      return response;
    }

    return null;
  }

  async function handleFetch(request, env, url, executionContext) {
    const earlyResponse = await beforeRequest?.({ request, env, url, renderContext });
    if (earlyResponse) return earlyResponse;
    const checkoutResponse = await merchantCheckout(request, env, url);
    if (checkoutResponse) return checkoutResponse;
    const customerResponse = await customerPortal(request, env, url);
    if (customerResponse) return customerResponse;
    const storefrontPath = stripPathPrefix(url.pathname, pathPrefix);
    if (storefrontPath?.startsWith("/reai/")) return siteApiResponse(request, env, url, executionContext);

    const rendered = await renderCommerce(request, env, url, executionContext);
    if (rendered) {
      if (request.method === "HEAD") return new Response(null, { status: rendered.status, headers: rendered.headers });
      return rendered;
    }

    // Locale-prefixed storefronts share the same static asset bundle. Strip
    // the public locale prefix before asking the Assets binding for a file.
    const assetRequest = storefrontPath !== url.pathname
      ? new Request(new URL(storefrontPath || "/", url.origin), request)
      : request;
    const response = await env.ASSETS.fetch(assetRequest);
    const headers = securityHeaders(new Headers(response.headers), env);
    const localPath = storefrontPath || url.pathname;
    const path = localPath.endsWith("/") ? localPath : `${localPath}/`;
    headers.set("Content-Language", canonicalLocale);
    headers.set(
      "Cache-Control",
      noStorePaths.includes(path)
        ? "no-store"
        : response.ok && /\.\d+\.[a-f0-9]{16}\.avif$/.test(url.pathname)
          ? "public, max-age=31536000, immutable"
        : STATIC_ASSET.test(url.pathname)
          ? "public, max-age=3600, stale-while-revalidate=86400"
          : "public, max-age=300, stale-while-revalidate=3600",
    );

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return {
    async fetch(request, env, executionContext) {
      const url = new URL(request.url);
      return withHsts(await handleFetch(request, env, url, executionContext), url);
    },
  };
}
