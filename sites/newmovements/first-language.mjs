// @ts-check
// First visit from Norway with a Norwegian browser: send the shopper to the Norwegian store
// once (Martin, 2026-12-19). The address alone sets the language, so ads, typed addresses and
// shared links to newmovements.com otherwise open in English. After the first page view a
// cookie remembers that the visitor has been here, so a later choice of English sticks; search
// and link-preview robots always get the address they asked for.

export const FIRST_LANGUAGE_COOKIE = "nm-lang-seen";
const LOCALE_PREFIX = /^\/(?:nb|de|fr)(?:\/|$)/;
const SKIP_PREFIX = /^\/(?:reai|admin|api|assets|brand-assets|checkout|cart|order|newsletter|\.well-known)(?:\/|$)/;
const ROBOT = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|google-|adsbot|mediapartners|lighthouse|headless|preview/i;

const hasCookie = (request) => (request.headers.get("Cookie") || "").split(";").some((part) => part.trim().startsWith(`${FIRST_LANGUAGE_COOKIE}=`));

/** Whether the visitor's first language is Norwegian (nb, no or nn). */
export function prefersNorwegian(acceptLanguage) {
  const first = String(acceptLanguage || "").split(",").map((part) => {
    const [tag, ...params] = part.trim().split(";");
    const q = Number(params.find((param) => param.trim().startsWith("q="))?.trim().slice(2) ?? 1);
    return { tag: String(tag || "").toLowerCase(), q: Number.isFinite(q) ? q : 0 };
  }).filter((item) => item.tag && item.q > 0).sort((a, b) => b.q - a.q)[0];
  return !!first && /^(?:nb|no|nn)(?:-|$)/.test(first.tag);
}

/** A redirect to the Norwegian page for a first visit from Norway, or null. */
export function firstLanguageRedirect(request) {
  if (!["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  if (LOCALE_PREFIX.test(url.pathname) || SKIP_PREFIX.test(url.pathname) || /\.[a-z0-9]+$/i.test(url.pathname)) return null;
  if (hasCookie(request) || ROBOT.test(request.headers.get("User-Agent") || "")) return null;
  const country = /** @type {any} */ (request).cf?.country || request.headers.get("CF-IPCountry");
  if (country !== "NO" || !prefersNorwegian(request.headers.get("Accept-Language"))) return null;
  const destination = new URL(url.href);
  destination.pathname = `/nb${url.pathname === "/" ? "/" : url.pathname}`;
  return new Response(null, { status: 302, headers: {
    Location: destination.pathname + destination.search,
    "Set-Cookie": firstLanguageCookie(),
    "Cache-Control": "private, no-store",
    Vary: "Accept-Language, Cookie, CF-IPCountry",
  } });
}

export const firstLanguageCookie = () => `${FIRST_LANGUAGE_COOKIE}=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;

/** True when a page response should remember that the visitor has been here. */
export const needsFirstLanguageCookie = (request) => !hasCookie(request);
