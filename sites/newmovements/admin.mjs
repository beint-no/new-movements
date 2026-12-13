// @ts-check

import {
  ReaiPublicApiError,
  createPublicApiClientFromEnv,
  escapeHtml,
  isSameOriginRequest,
  readBoundedJson,
  timingSafeEqual,
} from "../../reai/sdk/index.mjs";
import { createStoreDropoff, issueRecyclingDiscount, issueReturnLabel } from "./recycling.mjs";

const ADMIN_SESSION_COOKIE = "nm_admin_session";
const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;
const MAX_JSON_BODY_BYTES = 1_000_000;
const MAX_PHOTO_BYTES = 500_000;
const ALLOWED_PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export const RECYCLING_STATUSES = /** @type {const} */ ([
  "submitted",
  "photo_verified",
  "photo_rejected",
  "label_issued",
  "shipped",
  "received",
  "completed",
  "expired",
  "cancelled",
]);

/** @typedef {typeof RECYCLING_STATUSES[number]} RecyclingStatus */
const RECYCLING_STATUS_SET = new Set(/** @type {readonly string[]} */ (RECYCLING_STATUSES));

// The recycling overview groups cases by who has to act next. "photo_verified" only lasts
// while the return label is missing (a failed booking), so it needs staff too.
export const RECYCLING_VIEWS = /** @type {const} */ ([
  { key: "action", label: "Venter på deg", statuses: ["submitted", "photo_verified"] },
  { key: "customer", label: "Venter på kunden", statuses: ["label_issued"] },
  { key: "scanned", label: "Skannet", statuses: ["shipped", "received"] },
  { key: "closed", label: "Avsluttet", statuses: ["completed", "expired", "cancelled", "photo_rejected"] },
  { key: "all", label: "Alle", statuses: [] },
]);

/** Norwegian label and tone for each status, used by the overview. */
const RECYCLING_STATUS_LABELS = {
  submitted: ["Venter på godkjenning", "warn"],
  photo_verified: ["Godkjent, mangler returlapp", "err"],
  photo_rejected: ["Bildene avvist", ""],
  label_issued: ["Returlapp sendt", ""],
  shipped: ["Skannet", "ok"],
  received: ["Mottatt", "ok"],
  completed: ["Fullført", "ok"],
  expired: ["Utløpt, ikke levert", ""],
  cancelled: ["Avbrutt", ""],
};

const ADMIN_HTML_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join("; ");

const ADMIN_CSS = `
:root { color-scheme: light; --ink: #111; --muted: #555; --line: #e2e2e2; --bg: #fff; --soft: #f7f7f6; --ok: #14532d; --warn: #92400e; --err: #991b1b; }
* { box-sizing: border-box; }
body { margin: 0; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: var(--ink); background: var(--bg); }
a { color: inherit; }
header { border-bottom: 1px solid var(--line); padding: 16px 24px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
header h1 { margin: 0; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; font-weight: 600; }
main { max-width: 1180px; margin: 0 auto; padding: 24px; display: grid; gap: 28px; }
section { display: grid; gap: 14px; }
h2 { margin: 0; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; font-weight: 600; }
.bar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid var(--line); font-size: 12px; background: var(--soft); }
.pill.ok { border-color: #bbf7d0; background: #f0fdf4; color: var(--ok); }
.pill.warn { border-color: #fde68a; background: #fffbeb; color: var(--warn); }
.pill.err { border-color: #fecaca; background: #fef2f2; color: var(--err); }
.banner { padding: 10px 14px; border: 1px solid var(--line); background: var(--soft); font-size: 13px; }
.banner.ok { border-color: #bbf7d0; background: #f0fdf4; color: var(--ok); }
.banner.err { border-color: #fecaca; background: #fef2f2; color: var(--err); }
.card { border: 1px solid var(--line); padding: 16px; background: var(--bg); }
.grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
label { display: grid; gap: 4px; font-size: 12px; color: var(--muted); }
input, select, textarea { font: inherit; color: var(--ink); background: #fff; border: 1px solid #cfcfcf; padding: 7px 9px; width: 100%; }
textarea { min-height: 60px; resize: vertical; }
button, .btn { font: inherit; font-size: 12px; letter-spacing: 0.05em; text-transform: uppercase; padding: 8px 14px; border: 1px solid var(--ink); background: var(--ink); color: #fff; cursor: pointer; text-decoration: none; display: inline-block; }
button.secondary, .btn.secondary { background: #fff; color: var(--ink); }
button.danger { background: #fff; color: var(--err); border-color: #fca5a5; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: var(--soft); padding: 1px 4px; }
details { border: 1px solid var(--line); padding: 12px 16px; background: var(--soft); }
details summary { cursor: pointer; font-weight: 600; font-size: 13px; }
details[open] summary { margin-bottom: 12px; }
.muted { color: var(--muted); font-size: 12px; }
.inline-form { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.inline-form input, .inline-form select { width: auto; min-width: 120px; }
.checkbox-label { display: flex; align-items: center; gap: 8px; color: var(--ink); font-size: 13px; }
.checkbox-label input { width: auto; }
.login-wrap { max-width: 400px; margin: 72px auto; border: 1px solid var(--line); padding: 28px; display: grid; gap: 16px; }
.login-title { margin: 0; font-size: 15px; letter-spacing: 0.08em; text-transform: uppercase; }
.stack-sm { display: grid; gap: 12px; }
.no-margin { margin: 0; }
.inline-block { display: inline; }
.mb-xs { margin-bottom: 6px; }
.scroll-x { overflow-x: auto; }
.api-list { margin: 0; padding-left: 18px; display: grid; gap: 4px; }
.section-head { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
.search input[type=search] { min-width: 280px; }
.inline-form input[type=checkbox] { min-width: 0; }
.tabs { display: flex; flex-wrap: wrap; gap: 0; border-bottom: 1px solid var(--line); }
.section-nav { display: flex; gap: 20px; }
.section-nav a { color: var(--muted); text-decoration: none; padding: 6px 0; border-bottom: 2px solid transparent; font-size: 14px; }
.section-nav a[aria-current] { color: var(--ink); border-bottom-color: var(--ink); font-weight: 600; }
.summary { margin: 0 0 14px; color: var(--muted); font-size: 14px; }
.dropoff { margin-bottom: 18px; border-color: var(--ink); }
.dropoff-models { border: 0; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; }
.dropoff-models legend { font-size: 13px; margin-bottom: 6px; }
.dropoff-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: clamp(30px, 6vw, 48px); letter-spacing: .06em; font-weight: 700; margin: 6px 0; }
.summary strong { color: var(--ink); }
.more { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
.tab { padding: 10px 16px; text-decoration: none; color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; font-size: 13px; }
.tab .count { display: inline-block; min-width: 20px; padding: 0 6px; margin-left: 4px; border-radius: 10px; background: var(--soft); color: var(--ink); font-size: 11px; text-align: center; }
.tab.active { color: var(--ink); border-bottom-color: var(--ink); font-weight: 600; }
.tab.urgent .count { background: #fde68a; color: var(--warn); }
.cases { display: grid; gap: 12px; }
.empty { padding: 32px; text-align: center; color: var(--muted); border: 1px dashed var(--line); margin: 0; }
.case { border: 1px solid var(--line); padding: 16px; display: grid; grid-template-columns: 1fr auto; gap: 16px; }
.case-main { display: grid; gap: 10px; min-width: 0; }
.case-head { display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; align-items: baseline; }
.case-name { font-size: 15px; }
.case-line { margin: 0; }
.case-error { margin: 0; padding: 8px 12px; background: #fef2f2; color: var(--err); border: 1px solid #fecaca; font-size: 13px; }
.case-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.case-actions form { margin: 0; }
.case-more { background: none; padding: 8px 0 0; border: 0; border-top: 1px solid var(--line); }
.case-more summary { font-weight: 400; color: var(--muted); font-size: 12px; }
.case-contact { margin: 0; font-size: 13px; line-height: 1.5; }
.case-contact a { color: inherit; }
.small { font-size: 12px; }
.case-photos { display: flex; gap: 8px; align-items: flex-start; }
.case-photos img { width: 112px; height: 112px; object-fit: cover; border: 1px solid var(--line); background: var(--soft); display: block; }
.facts { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; font-size: 13px; }
.steps { display: flex; flex-wrap: wrap; gap: 0; margin: 0; padding: 0; list-style: none; font-size: 12px; }
.steps li { padding: 3px 10px 3px 0; color: #9a9a9a; }
.steps li::before { content: "○ "; }
.steps li.done { color: var(--ok); }
.steps li.done::before { content: "● "; }
.steps li.next { color: var(--ink); font-weight: 600; }
.steps li + li::after { content: none; }
.steps.stopped li:not(.done) { text-decoration: line-through; }
.warn-text { color: var(--warn); }
.err-text { color: var(--err); }
@media (max-width: 700px) { .case { grid-template-columns: 1fr; } .case-photos img { width: 88px; height: 88px; } .search input[type=search] { min-width: 0; } }
`;

/**
 * @param {string} str
 */
function trimOrEmpty(str) {
  return typeof str === "string" ? str.trim() : "";
}

/**
 * @param {unknown} value
 */
function optionalTrimmedString(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * @param {Request} request
 * @param {string} [contentType]
 */
function baseAdminHeaders(request, contentType) {
  const url = new URL(request.url);
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
    // Not "no-referrer": with it, browsers send `Origin: null` on the admin's own form
    // posts, and the same-origin CSRF check then blocks the login and every action.
    // "same-origin" still sends nothing to other sites.
    "Referrer-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  if (url.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  if (contentType) {
    headers.set("Content-Type", contentType);
  }
  return headers;
}

/**
 * @param {Request} request
 * @param {unknown} body
 * @param {number} [status]
 */
function adminJson(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: baseAdminHeaders(request, "application/json; charset=utf-8"),
  });
}

/**
 * @param {Request} request
 * @param {string} body
 * @param {number} [status]
 */
function adminHtml(request, body, status = 200) {
  const headers = baseAdminHeaders(request, "text/html; charset=utf-8");
  headers.set("Content-Security-Policy", ADMIN_HTML_CSP);
  return new Response(body, { status, headers });
}

/**
 * @param {Request} request
 * @param {string} location
 * @param {string} [setCookie]
 */
function adminRedirect(request, location, setCookie) {
  const headers = baseAdminHeaders(request);
  headers.set("Location", location);
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(null, { status: 303, headers });
}

/**
 * @param {string} prefix
 */
export function generateUniqueRecyclingCode(prefix = "RESIRK") {
  const cleanPrefix = prefix
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 16) || "RESIRK";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let part1 = "";
  let part2 = "";
  for (let i = 0; i < 4; i++) {
    part1 += CODE_ALPHABET[/** @type {number} */ (bytes[i]) % CODE_ALPHABET.length];
    part2 += CODE_ALPHABET[/** @type {number} */ (bytes[i + 4]) % CODE_ALPHABET.length];
  }
  return `${cleanPrefix}-${part1}-${part2}`;
}

/**
 * @param {Date} [now]
 */
function generateReference(now = new Date()) {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += CODE_ALPHABET[/** @type {number} */ (bytes[i]) % CODE_ALPHABET.length];
  }
  return `RCY-${now.getUTCFullYear()}-${suffix}`;
}

/**
 * @param {Date} date
 * @param {number} months
 */
function addMonthsIso(date, months) {
  const copy = new Date(date.getTime());
  copy.setUTCMonth(copy.getUTCMonth() + months);
  return copy.toISOString();
}

/**
 * @param {Date} date
 * @param {number} days
 */
function addDaysIso(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * @param {Uint8Array} bytes
 */
function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * @param {string} secret
 * @param {string} payload
 */
async function signHmacHex(secret, payload) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
  return toHex(sig);
}

/**
 * @param {string} secret
 * @param {number} [nowMs]
 */
async function createSessionCookieValue(secret, nowMs = Date.now()) {
  const exp = Math.floor(nowMs / 1000) + ADMIN_SESSION_TTL_SECONDS;
  const payload = `v1.${exp}`;
  const sig = await signHmacHex(secret, payload);
  return `${payload}.${sig}`;
}

/**
 * @param {string} cookieValue
 * @param {string} secret
 * @param {number} [nowMs]
 */
async function verifySessionCookieValue(cookieValue, secret, nowMs = Date.now()) {
  const parts = cookieValue.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number.parseInt(parts[1] || "", 10);
  if (!Number.isFinite(exp) || exp <= Math.floor(nowMs / 1000)) return false;
  const sig = parts[2] || "";
  if (!/^[0-9a-f]{64}$/.test(sig)) return false;
  const expected = await signHmacHex(secret, `v1.${exp}`);
  return timingSafeEqual(sig, expected);
}

/**
 * @param {Request} request
 * @param {string} name
 */
function readCookie(request, name) {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return null;
}

/**
 * @param {Request} request
 * @param {string} value
 * @param {number} maxAge
 */
function buildSessionSetCookie(request, value, maxAge) {
  const isHttps = new URL(request.url).protocol === "https:";
  const attrs = [
    `${ADMIN_SESSION_COOKIE}=${value}`,
    "Path=/admin",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

/**
 * @param {Request} request
 * @param {Record<string, unknown>} env
 * @returns {Promise<{ ok: true, mode: "bearer" | "cookie" } | { ok: false, reason: "unconfigured" | "unauthorized" }>}
 */
async function authenticateAdmin(request, env) {
  const expectedToken = typeof env?.["ADMIN_TOKEN"] === "string" ? env["ADMIN_TOKEN"].trim() : "";
  if (!expectedToken) {
    return { ok: false, reason: "unconfigured" };
  }

  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const provided = authHeader.slice(7).trim();
    if (provided && timingSafeEqual(provided, expectedToken)) {
      return { ok: true, mode: "bearer" };
    }
    return { ok: false, reason: "unauthorized" };
  }

  const sessionCookie = readCookie(request, ADMIN_SESSION_COOKIE);
  if (sessionCookie && (await verifySessionCookieValue(sessionCookie, expectedToken))) {
    return { ok: true, mode: "cookie" };
  }

  return { ok: false, reason: "unauthorized" };
}

/**
 * @param {Record<string, unknown>} env
 */
function getSiteId(env) {
  const raw = env?.["REAI_SITE_ID"];
  return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : "";
}

/**
 * @param {Record<string, unknown>} env
 * @returns {D1Database | null}
 */
function getD1(env) {
  const db = env?.["DB"];
  if (db && typeof db === "object" && typeof (/** @type {D1Database} */ (db)).prepare === "function") {
    return /** @type {D1Database} */ (db);
  }
  return null;
}

/**
 * @param {Record<string, unknown>} env
 * @param {typeof fetch} [customFetch]
 */
function getPublicApiClient(env, customFetch) {
  return createPublicApiClientFromEnv(env, {
    optional: true,
    ...(customFetch ? { fetch: customFetch } : {}),
  });
}

/**
 * @param {string} base64
 */
function decodeBase64Photo(base64) {
  const clean = base64.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
  if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    throw new Error("Invalid base64 photo encoding");
  }
  const binary = atob(clean);
  if (binary.length === 0) throw new Error("Photo is empty");
  if (binary.length > MAX_PHOTO_BYTES) {
    throw new Error(`Photo exceeds ${MAX_PHOTO_BYTES} byte limit`);
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * @param {string} value
 */
function escapeSqlLike(value) {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}

/**
 * @param {Record<string, unknown>} row
 */
function serializeSubmission(row) {
  const id = String(row["id"] || "");
  const hasPhoto = Boolean(row["has_photo"]);
  return {
    id,
    reference: row["reference"] ?? null,
    status: row["status"] ?? "submitted",
    model: row["model"] ?? "",
    size: row["size"] ?? null,
    locale: row["locale"] ?? "en",
    customerName: row["customer_name"] ?? "",
    customerEmail: row["customer_email"] ?? "",
    addressLine1: row["address_line1"] ?? "",
    addressLine2: row["address_line2"] ?? null,
    postalCode: row["postal_code"] ?? "",
    city: row["city"] ?? "",
    countryCode: row["country_code"] ?? "",
    hasPhoto,
    photoMime: row["photo_mime"] ?? null,
    photoUrl: hasPhoto ? `/admin/api/recycling/${encodeURIComponent(id)}/photo` : null,
    photoVerified: Boolean(row["photo_verified"]),
    photoVerificationNote: row["photo_verification_note"] ?? null,
    discountCode: row["discount_code"] ?? null,
    reaiDiscountId: row["reai_discount_id"] ?? null,
    discountPercentage: row["discount_percentage"] ?? null,
    discountExpiresAt: row["discount_expires_at"] ?? null,
    discountDisabledAt: row["discount_disabled_at"] ?? null,
    reaiOrderId: row["reai_order_id"] ?? null,
    reaiShipmentId: row["reai_shipment_id"] ?? null,
    carrier: row["carrier"] ?? null,
    trackingNumber: row["tracking_number"] ?? null,
    labelUrl: row["label_url"] ?? null,
    scanDeadlineAt: row["scan_deadline_at"] ?? null,
    parcelScannedAt: row["parcel_scanned_at"] ?? null,
    staffNotes: row["staff_notes"] ?? null,
    phone: row["phone"] ?? null,
    pairCount: Number(row["pair_count"] ?? 1),
    pairs: parsePairs(row["pairs_json"]),
    pairPhotoUrls: parsePairs(row["pairs_json"]).map((_, index) => `/admin/api/recycling/${encodeURIComponent(id)}/photo?pair=${index}`),
    aiVerdict: row["ai_verdict"] ?? null,
    aiNote: row["ai_note"] ?? null,
    labelError: row["label_error"] ?? null,
    labelFormat: row["return_label_format"] ?? null,
    trackingStatus: row["tracking_status"] ?? null,
    labelPrintCode: row["label_print_code"] ?? null,
    labelEmailSentAt: row["label_email_sent_at"] ?? null,
    codeEmailSentAt: row["code_email_sent_at"] ?? null,
    reminderEmailSentAt: row["reminder_email_sent_at"] ?? null,
    createdAt: row["created_at"] ?? null,
    updatedAt: row["updated_at"] ?? null,
  };
}

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function parsePairs(value) {
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

const SUBMISSION_SELECT_COLUMNS = `
  id, reference, status, model, size, locale,
  customer_name, customer_email, address_line1, address_line2,
  postal_code, city, country_code,
  photo_mime, (photo_bytes IS NOT NULL) AS has_photo,
  photo_verified, photo_verification_note,
  discount_code, reai_discount_id, discount_percentage, discount_expires_at, discount_disabled_at,
  reai_order_id, reai_shipment_id, carrier, tracking_number, label_url,
  scan_deadline_at, parcel_scanned_at, staff_notes,
  phone, pair_count, pairs_json, ai_verdict, ai_note, label_error, return_label_format, tracking_status,
  label_print_code, label_email_sent_at, code_email_sent_at,
  (SELECT MAX(e.created_at) FROM recycling_events e WHERE e.submission_id = recycling_submissions.id AND e.event_type = 'reminder_email_sent') AS reminder_email_sent_at,
  created_at, updated_at
`;

/**
 * @param {D1Database} db
 * @param {string} submissionId
 * @param {string} eventType
 * @param {string} actor
 * @param {unknown} payload
 */
async function appendRecyclingEvent(db, submissionId, eventType, actor, payload) {
  await db
    .prepare(
      `INSERT INTO recycling_events (submission_id, event_type, actor, payload_json)
       VALUES (?, ?, ?, ?)`,
    )
    .bind(submissionId, eventType, actor, payload === undefined ? null : JSON.stringify(payload))
    .run();
}

/**
 * @param {D1Database} db
 * @param {{ status?: string | null, statuses?: readonly string[], q?: string | null, overdueUnscanned?: boolean, limit?: number, offset?: number, oldestFirst?: boolean }} filters
 */
async function listSubmissions(db, filters) {
  /** @type {string[]} */
  const where = [];
  /** @type {unknown[]} */
  const binds = [];

  if (filters.status && RECYCLING_STATUS_SET.has(filters.status)) {
    where.push("status = ?");
    binds.push(filters.status);
  } else if (filters.statuses?.length) {
    const statuses = filters.statuses.filter((status) => RECYCLING_STATUS_SET.has(status));
    where.push(`status IN (${statuses.map(() => "?").join(", ")})`);
    binds.push(...statuses);
  }
  if (filters.q) {
    const like = `%${escapeSqlLike(filters.q)}%`;
    where.push(
      `(reference LIKE ? ESCAPE '\\' OR customer_name LIKE ? ESCAPE '\\' OR customer_email LIKE ? ESCAPE '\\' OR model LIKE ? ESCAPE '\\' OR discount_code LIKE ? ESCAPE '\\' OR tracking_number LIKE ? ESCAPE '\\')`,
    );
    binds.push(like, like, like, like, like, like);
  }
  if (filters.overdueUnscanned) {
    where.push("scan_deadline_at IS NOT NULL AND scan_deadline_at < ? AND parcel_scanned_at IS NULL AND discount_disabled_at IS NULL");
    binds.push(new Date().toISOString());
  }

  const limit = Math.max(1, Math.min(200, filters.limit ?? 50));
  const offset = Math.max(0, filters.offset ?? 0);
  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const result = await db
    .prepare(
      `SELECT ${SUBMISSION_SELECT_COLUMNS}
       FROM recycling_submissions
       ${whereClause}
       ORDER BY created_at ${filters.oldestFirst ? "ASC" : "DESC"}
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, limit, offset)
    .all();

  const rows = Array.isArray(result.results) ? result.results : [];
  return rows.map((row) => serializeSubmission(/** @type {Record<string, unknown>} */ (row)));
}

/**
 * @param {D1Database} db
 */
/**
 * @param {D1Database} db
 * @param {string} id
 */
async function getSubmission(db, id) {
  const row = await db.prepare(`SELECT ${SUBMISSION_SELECT_COLUMNS} FROM recycling_submissions WHERE id = ?`).bind(id).first();
  return row ? serializeSubmission(/** @type {Record<string, unknown>} */ (row)) : null;
}

/**
 * @param {D1Database} db
 */
async function getSubmissionStats(db) {
  const byStatusRes = await db
    .prepare("SELECT status, COUNT(*) AS count FROM recycling_submissions GROUP BY status")
    .all();
  /** @type {Record<string, number>} */
  const byStatus = {};
  let total = 0;
  for (const row of byStatusRes.results || []) {
    const rec = /** @type {Record<string, unknown>} */ (row);
    const key = String(rec["status"] || "");
    const count = Number(rec["count"] || 0);
    byStatus[key] = count;
    total += count;
  }

  const overdueRow = /** @type {Record<string, unknown> | null} */ (
    await db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM recycling_submissions
         WHERE scan_deadline_at IS NOT NULL
           AND scan_deadline_at < ?
           AND parcel_scanned_at IS NULL
           AND discount_disabled_at IS NULL`,
      )
      .bind(new Date().toISOString())
      .first()
  );

  const totalsRow = /** @type {Record<string, unknown> | null} */ (
    await db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN status IN ('shipped', 'received', 'completed') THEN pair_count ELSE 0 END), 0) AS pairs,
           COUNT(discount_code) AS codes
         FROM recycling_submissions`,
      )
      .first()
  );

  return {
    total,
    byStatus,
    overdueUnscanned: Number(overdueRow?.["count"] || 0),
    pairsRecycled: Number(totalsRow?.["pairs"] || 0),
    codesSent: Number(totalsRow?.["codes"] || 0),
  };
}

/**
 * @param {import("../../reai/sdk/worker/public-api.mjs").ReaiPublicApiClient} client
 * @param {string} siteId
 * @param {Record<string, unknown>} payload
 */
async function createReaiDiscount(client, siteId, payload) {
  const now = new Date();
  const code = optionalTrimmedString(payload["code"])?.toUpperCase() || generateUniqueRecyclingCode(
    optionalTrimmedString(payload["prefix"]) || "NM",
  );
  const rawPct = payload["percentage"];
  const percentage = rawPct === undefined || rawPct === null || rawPct === ""
    ? 20
    : Number.parseInt(String(rawPct), 10);
  if (!Number.isInteger(percentage) || percentage < 0 || percentage > 100) {
    throw new Error("percentage must be an integer between 0 and 100");
  }

  const startsAt = optionalTrimmedString(payload["startsAt"]) || now.toISOString();
  const validMonthsRaw = payload["validMonths"];
  const validMonths = validMonthsRaw === undefined || validMonthsRaw === null || validMonthsRaw === ""
    ? 24
    : Number.parseInt(String(validMonthsRaw), 10);
  const endsAt = payload["endsAt"] === null
    ? null
    : optionalTrimmedString(payload["endsAt"]) || (Number.isInteger(validMonths) && validMonths > 0 ? addMonthsIso(now, validMonths) : null);

  /** @type {Record<string, unknown>} */
  const requestBody = {
    ...payload,
    code,
    percentage,
    startsAt,
    enabled: payload["enabled"] === undefined ? true : Boolean(payload["enabled"]),
  };
  delete requestBody["prefix"];
  delete requestBody["validMonths"];
  if (endsAt !== null) {
    requestBody["endsAt"] = endsAt;
  } else {
    delete requestBody["endsAt"];
  }

  return /** @type {Promise<Record<string, unknown>>} */ (
    client.post(`/api/sites/${encodeURIComponent(siteId)}/commerce/discounts`, requestBody)
  );
}

/**
 * @param {D1Database} db
 * @param {Record<string, unknown>} env
 * @param {Record<string, unknown>} input
 * @param {string} actor
 * @param {typeof fetch} [customFetch]
 */
async function createSubmissionRecord(db, env, input, actor, customFetch) {
  const model = trimOrEmpty(String(input["model"] ?? ""));
  const customerName = trimOrEmpty(String(input["customerName"] ?? ""));
  const customerEmail = trimOrEmpty(String(input["customerEmail"] ?? "")).toLowerCase();
  const addressLine1 = trimOrEmpty(String(input["addressLine1"] ?? ""));
  const postalCode = trimOrEmpty(String(input["postalCode"] ?? ""));
  const city = trimOrEmpty(String(input["city"] ?? ""));
  const countryCode = trimOrEmpty(String(input["countryCode"] ?? "")).toUpperCase();

  if (!model || !customerName || !customerEmail || !addressLine1 || !postalCode || !city || !countryCode) {
    return { ok: false, status: 400, error: "model, customerName, customerEmail, addressLine1, postalCode, city, and countryCode are required" };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return { ok: false, status: 400, error: "Invalid customerEmail" };
  }
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    return { ok: false, status: 400, error: "countryCode must be a 2-letter ISO code (e.g. NO, SE, DE)" };
  }

  const rawStatus = optionalTrimmedString(input["status"]) || "submitted";
  if (!RECYCLING_STATUS_SET.has(rawStatus)) {
    return { ok: false, status: 400, error: `Invalid status "${rawStatus}"` };
  }

  /** @type {Uint8Array | null} */
  let photoBytes = null;
  /** @type {string | null} */
  let photoMime = null;
  if (input["photoBase64"]) {
    const mime = trimOrEmpty(String(input["photoMime"] ?? "")).toLowerCase();
    if (!ALLOWED_PHOTO_MIMES.has(mime)) {
      return { ok: false, status: 400, error: "photoMime must be image/jpeg, image/png, or image/webp" };
    }
    try {
      photoBytes = decodeBase64Photo(String(input["photoBase64"]));
      photoMime = mime;
    } catch (err) {
      return { ok: false, status: 400, error: err instanceof Error ? err.message : "Invalid photo" };
    }
  }

  const now = new Date();
  let discountCode = optionalTrimmedString(input["discountCode"])?.toUpperCase() || null;
  let reaiDiscountId = optionalTrimmedString(input["reaiDiscountId"]);
  /** @type {number | null} */
  let discountPercentage = input["discountPercentage"] !== undefined && input["discountPercentage"] !== null && input["discountPercentage"] !== ""
    ? Number.parseInt(String(input["discountPercentage"]), 10)
    : null;
  let discountExpiresAt = optionalTrimmedString(input["discountExpiresAt"]);
  let scanDeadlineAt = optionalTrimmedString(input["scanDeadlineAt"]);
  /** @type {Record<string, unknown> | null} */
  let issuedDiscount = null;

  if (input["issueDiscount"] === true || input["issueDiscount"] === "true" || input["issueDiscount"] === "on") {
    const client = getPublicApiClient(env, customFetch);
    const siteId = getSiteId(env);
    if (!client || !siteId) {
      return { ok: false, status: 503, error: "REAI_API_TOKEN or REAI_SITE_ID is not configured on this Worker" };
    }
    const created = await createReaiDiscount(client, siteId, {
      code: discountCode || undefined,
      percentage: discountPercentage ?? 20,
      validMonths: input["discountValidMonths"] ?? 24,
    });
    issuedDiscount = created;
    discountCode = String(created["code"] || "");
    reaiDiscountId = String(created["id"] || "");
    discountPercentage = Number(created["percentage"] ?? 20);
    discountExpiresAt = created["endsAt"] ? String(created["endsAt"]) : null;
    if (!scanDeadlineAt) {
      scanDeadlineAt = addDaysIso(now, 30);
    }
  }

  const id = crypto.randomUUID();
  const reference = generateReference(now);
  const nowIso = now.toISOString();

  await db
    .prepare(
      `INSERT INTO recycling_submissions (
        id, reference, status, model, size, locale,
        customer_name, customer_email, address_line1, address_line2,
        postal_code, city, country_code,
        photo_mime, photo_bytes, photo_verified, photo_verification_note,
        discount_code, reai_discount_id, discount_percentage, discount_expires_at,
        carrier, tracking_number, label_url, scan_deadline_at, staff_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      reference,
      rawStatus,
      model,
      optionalTrimmedString(input["size"]),
      optionalTrimmedString(input["locale"]) || "en",
      customerName,
      customerEmail,
      addressLine1,
      optionalTrimmedString(input["addressLine2"]),
      postalCode,
      city,
      countryCode,
      photoMime,
      photoBytes,
      input["photoVerified"] ? 1 : 0,
      optionalTrimmedString(input["photoVerificationNote"]),
      discountCode,
      reaiDiscountId,
      discountPercentage,
      discountExpiresAt,
      optionalTrimmedString(input["carrier"]),
      optionalTrimmedString(input["trackingNumber"]),
      optionalTrimmedString(input["labelUrl"]),
      scanDeadlineAt,
      optionalTrimmedString(input["staffNotes"]),
      nowIso,
      nowIso,
    )
    .run();

  await appendRecyclingEvent(db, id, "submission_created", actor, {
    reference,
    model,
    countryCode,
    hasPhoto: Boolean(photoBytes),
    discountCode,
  });
  if (issuedDiscount) {
    await appendRecyclingEvent(db, id, "discount_issued", actor, {
      discountCode,
      reaiDiscountId,
      discountPercentage,
      discountExpiresAt,
      scanDeadlineAt,
    });
  }

  const row = /** @type {Record<string, unknown> | null} */ (
    await db
      .prepare(`SELECT ${SUBMISSION_SELECT_COLUMNS} FROM recycling_submissions WHERE id = ?`)
      .bind(id)
      .first()
  );

  return { ok: true, status: 201, submission: row ? serializeSubmission(row) : null };
}

/**
 * @param {D1Database} db
 * @param {string} id
 * @param {Record<string, unknown>} patch
 * @param {string} actor
 */
async function updateSubmissionRecord(db, id, patch, actor) {
  const existing = /** @type {Record<string, unknown> | null} */ (
    await db
      .prepare(`SELECT ${SUBMISSION_SELECT_COLUMNS} FROM recycling_submissions WHERE id = ?`)
      .bind(id)
      .first()
  );
  if (!existing) {
    return { ok: false, status: 404, error: "Submission not found" };
  }

  /** @type {string[]} */
  const sets = [];
  /** @type {unknown[]} */
  const binds = [];
  /** @type {Record<string, unknown>} */
  const changes = {};

  if (patch["status"] !== undefined) {
    const nextStatus = trimOrEmpty(String(patch["status"]));
    if (!RECYCLING_STATUS_SET.has(nextStatus)) {
      return { ok: false, status: 400, error: `Invalid status "${nextStatus}"` };
    }
    sets.push("status = ?");
    binds.push(nextStatus);
    changes["status"] = nextStatus;
  }

  const stringFields = /** @type {const} */ ([
    ["photoVerificationNote", "photo_verification_note"],
    ["carrier", "carrier"],
    ["trackingNumber", "tracking_number"],
    ["labelUrl", "label_url"],
    ["scanDeadlineAt", "scan_deadline_at"],
    ["parcelScannedAt", "parcel_scanned_at"],
    ["staffNotes", "staff_notes"],
  ]);
  for (const [key, column] of stringFields) {
    if (patch[key] !== undefined) {
      const value = optionalTrimmedString(patch[key]);
      sets.push(`${column} = ?`);
      binds.push(value);
      changes[key] = value;
    }
  }

  if (patch["photoVerified"] !== undefined) {
    const verified = Boolean(patch["photoVerified"]) ? 1 : 0;
    sets.push("photo_verified = ?");
    binds.push(verified);
    changes["photoVerified"] = Boolean(verified);
  }

  for (const [key, column] of /** @type {const} */ ([["reaiOrderId", "reai_order_id"], ["reaiShipmentId", "reai_shipment_id"]])) {
    if (patch[key] !== undefined) {
      const value = patch[key] === null || patch[key] === "" ? null : Number.parseInt(String(patch[key]), 10);
      if (value !== null && !Number.isInteger(value)) {
        return { ok: false, status: 400, error: `${key} must be an integer` };
      }
      sets.push(`${column} = ?`);
      binds.push(value);
      changes[key] = value;
    }
  }

  if (sets.length === 0) {
    return { ok: true, status: 200, submission: serializeSubmission(existing) };
  }

  const nowIso = new Date().toISOString();
  sets.push("updated_at = ?");
  binds.push(nowIso, id);

  await db
    .prepare(`UPDATE recycling_submissions SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...binds)
    .run();

  await appendRecyclingEvent(db, id, "submission_updated", actor, changes);

  const updated = /** @type {Record<string, unknown> | null} */ (
    await db
      .prepare(`SELECT ${SUBMISSION_SELECT_COLUMNS} FROM recycling_submissions WHERE id = ?`)
      .bind(id)
      .first()
  );
  return { ok: true, status: 200, submission: updated ? serializeSubmission(updated) : null };
}

/**
 * @param {D1Database} db
 * @param {Record<string, unknown>} env
 * @param {string} id
 * @param {string} actor
 * @param {string} [nextStatus]
 * @param {typeof fetch} [customFetch]
 */
async function disableSubmissionDiscount(db, env, id, actor, nextStatus, customFetch) {
  const existing = /** @type {Record<string, unknown> | null} */ (
    await db
      .prepare(`SELECT ${SUBMISSION_SELECT_COLUMNS} FROM recycling_submissions WHERE id = ?`)
      .bind(id)
      .first()
  );
  if (!existing) {
    return { ok: false, status: 404, error: "Submission not found" };
  }
  const reaiDiscountId = optionalTrimmedString(existing["reai_discount_id"]);
  if (!reaiDiscountId) {
    return { ok: false, status: 400, error: "Submission has no linked reai_discount_id" };
  }

  const client = getPublicApiClient(env, customFetch);
  const siteId = getSiteId(env);
  if (!client || !siteId) {
    return { ok: false, status: 503, error: "REAI_API_TOKEN or REAI_SITE_ID is not configured on this Worker" };
  }

  const updatedDiscount = await client.patch(
    `/api/sites/${encodeURIComponent(siteId)}/commerce/discounts/${encodeURIComponent(reaiDiscountId)}`,
    { enabled: false },
  );

  const nowIso = new Date().toISOString();
  const statusToSet = nextStatus && RECYCLING_STATUS_SET.has(nextStatus) ? nextStatus : String(existing["status"] || "expired");

  await db
    .prepare(
      `UPDATE recycling_submissions
       SET discount_disabled_at = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(nowIso, statusToSet, nowIso, id)
    .run();

  await appendRecyclingEvent(db, id, "discount_disabled", actor, {
    reaiDiscountId,
    discountCode: existing["discount_code"],
    status: statusToSet,
  });

  const updated = /** @type {Record<string, unknown> | null} */ (
    await db
      .prepare(`SELECT ${SUBMISSION_SELECT_COLUMNS} FROM recycling_submissions WHERE id = ?`)
      .bind(id)
      .first()
  );
  return {
    ok: true,
    status: 200,
    submission: updated ? serializeSubmission(updated) : null,
    discount: updatedDiscount,
  };
}

/**
 * @param {string | null} errorMessage
 */
function renderLoginPage(errorMessage) {
  return `<!doctype html>
<html lang="nb">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>New Movements Admin</title>
  <style>${ADMIN_CSS}</style>
</head>
<body>
  <div class="login-wrap">
    <h1 class="login-title">New Movements Admin</h1>
    <p class="muted no-margin">Logg inn med admin-passordet.</p>
    ${errorMessage ? `<div class="banner err">${escapeHtml(errorMessage)}</div>` : ""}
    <form method="post" action="/admin/login" class="stack-sm">
      <label>
        Passord
        <input type="password" name="token" autocomplete="current-password" required autofocus>
      </label>
      <button type="submit">Logg inn</button>
    </form>
  </div>
</body>
</html>`;
}

/** @param {string} status */
function statusLabel(status) {
  return (RECYCLING_STATUS_LABELS[/** @type {keyof typeof RECYCLING_STATUS_LABELS} */ (status)] || [status])[0];
}

/** Date and time in Oslo, e.g. "13.12.2026 kl. 06:26". */
function osloTime(value) {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts["day"]}.${parts["month"]}.${parts["year"]} kl. ${parts["hour"]}:${parts["minute"]}`;
}

/** Carrier errors from ReAI in words staff can act on; the raw text stays under "Detaljer". */
/**
 * Redirect back to the case just acted on, so staff see its new state at once.
 * @param {Request} request @param {D1Database} db @param {string} id @param {"notice" | "error"} kind @param {string} message
 */
async function caseRedirect(request, db, id, kind, message) {
  const row = /** @type {{ reference?: string } | null} */ (await db.prepare("SELECT reference FROM recycling_submissions WHERE id = ?").bind(id).first().catch(() => null));
  const q = row?.reference ? `q=${encodeURIComponent(row.reference)}&` : "";
  return adminRedirect(request, `/admin?${q}${kind}=${encodeURIComponent(message)}`);
}

/** @param {unknown} locale */
function languageName(locale) {
  const code = String(locale || "").slice(0, 2).toLowerCase();
  return { nb: "norsk", no: "norsk", nn: "norsk", en: "engelsk", de: "tysk", fr: "fransk" }[code] || String(locale || "ukjent språk");
}

function friendlyLabelError(error) {
  const text = String(error || "");
  if (/pristjeneste|timeout|timed out|HTTP 5\d\d|unavailable/i.test(text)) return "Fraktselskapet svarte ikke. Prøv igjen om litt.";
  if (/REAI_API_TOKEN/.test(text)) return "ReAI er ikke koblet til Worker-en.";
  if (/HTTP 403|scope/i.test(text)) return "ReAI-nøkkelen mangler tilgang til frakt.";
  return "Se feilmeldingen fra ReAI på saken.";
}

const RECYCLING_STEPS = ["Registrert", "Godkjent", "Returlapp sendt", "Skannet", "Kode sendt"];

/**
 * One recycling case as a card: who, where in the process, photos and the next action.
 * @param {ReturnType<typeof serializeSubmission>} item
 * @param {boolean} publicApiConfigured
 */
function renderRecyclingCase(item, publicApiConfigured) {
  const status = String(item.status);
  const [label, tone] = RECYCLING_STATUS_LABELS[/** @type {keyof typeof RECYCLING_STATUS_LABELS} */ (status)] || [status, ""];
  // Furthest step reached, from the case's data or its status (cases edited by hand may lack the data).
  const byStatus = { photo_verified: 1, label_issued: 2, shipped: 3, received: 3, completed: 3 }[status] ?? 0;
  const byData = item.discountCode ? 4 : item.parcelScannedAt ? 3 : item.reaiShipmentId ? 2 : item.photoVerified ? 1 : 0;
  const reached = Math.max(byStatus, byData);
  const stopped = ["photo_rejected", "expired", "cancelled"].includes(status);
  const steps = RECYCLING_STEPS.map((step, index) => {
    const state = index <= reached ? "done" : index === reached + 1 && !stopped ? "next" : "";
    return `<li class="${state}">${escapeHtml(step)}</li>`;
  }).join("");
  const pairs = item.pairs.length ? item.pairs : [item.model].filter(Boolean);
  const photos = item.pairs.length
    ? item.pairPhotoUrls.map((url, index) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener" title="${escapeHtml(item.pairs[index] || "")}"><img src="${escapeHtml(url)}" alt="Bilde av ${escapeHtml(item.pairs[index] || "paret")}" loading="lazy"></a>`).join("")
    : item.photoUrl ? `<a href="${escapeHtml(item.photoUrl)}" target="_blank" rel="noopener"><img src="${escapeHtml(item.photoUrl)}" alt="Bilde av skoene" loading="lazy"></a>` : "";
  const percent = Math.min(100, pairs.length * 20);

  /** @type {string[]} */
  const facts = [];
  if ((status === "submitted" || (status === "photo_verified" && !item.reaiShipmentId)) && item.createdAt) {
    const days = Math.floor((Date.now() - new Date(String(item.createdAt)).getTime()) / 86_400_000);
    facts.push(`<span class="${days >= 2 ? "warn-text" : ""}">${days === 0 ? "Kom inn i dag" : days === 1 ? "Har ventet i 1 dag" : `Har ventet i ${days} dager`}</span>`);
  }
  if (item.labelPrintCode || item.trackingNumber) {
    facts.push(`${escapeHtml(item.carrier === "DHL" ? "DHL" : "PostNord")}${item.labelPrintCode ? ` · kode <strong>${escapeHtml(String(item.labelPrintCode))}</strong>` : ""}${item.trackingNumber ? ` · sporing <code>${escapeHtml(String(item.trackingNumber))}</code>` : ""}`);
  }
  if (status === "label_issued" && item.scanDeadlineAt) {
    const daysLeft = Math.ceil((new Date(String(item.scanDeadlineAt)).getTime() - Date.now()) / 86_400_000);
    facts.push(`<span class="${daysLeft <= 5 ? "warn-text" : ""}">${daysLeft >= 0 ? `${daysLeft} dager igjen til fristen` : `Fristen gikk ut for ${-daysLeft} dager siden`} (${escapeHtml(osloTime(item.scanDeadlineAt).slice(0, 10))})</span>`);
  }
  if (item.parcelScannedAt) facts.push(`Skannet ${escapeHtml(osloTime(item.parcelScannedAt))}`);
  if (item.discountCode) {
    facts.push(`Rabattkode <code>${escapeHtml(String(item.discountCode))}</code> · ${escapeHtml(String(item.discountPercentage ?? percent))} %${item.discountExpiresAt ? ` · gyldig til ${escapeHtml(osloTime(item.discountExpiresAt).slice(0, 10))}` : ""}${item.discountDisabledAt ? ` · <span class="err-text">deaktivert</span>` : ""}`);
  }
  if (item.labelEmailSentAt) facts.push(`E-post med returlapp sendt ${escapeHtml(osloTime(item.labelEmailSentAt))}`);
  if (item.reminderEmailSentAt) facts.push(`Påminnelse om fristen sendt ${escapeHtml(osloTime(item.reminderEmailSentAt))}`);
  if (item.codeEmailSentAt) facts.push(`E-post med kode sendt ${escapeHtml(osloTime(item.codeEmailSentAt))}`);
  if (item.staffNotes) facts.push(`Notat: ${escapeHtml(String(item.staffNotes))}`);

  const hidden = `<input type="hidden" name="id" value="${escapeHtml(item.id)}">`;
  /** @type {string[]} */
  const actions = [];
  if (status === "submitted" && item.pairs.length) {
    actions.push(`<form method="post" action="/admin/actions/recycling-approve">${hidden}<button type="submit">Godkjenn og send returlapp</button></form>`);
    actions.push(`<form method="post" action="/admin/actions/recycling-reject">${hidden}<button type="submit" class="danger">Avvis bildene</button></form>`);
  }
  if (status === "photo_rejected" && item.pairs.length) {
    actions.push(`<form method="post" action="/admin/actions/recycling-approve">${hidden}<button type="submit" class="secondary">Godkjenn likevel</button></form>`);
  }
  if (status === "photo_verified" && !item.reaiShipmentId) {
    actions.push(`<form method="post" action="/admin/actions/recycling-issue-label">${hidden}<button type="submit">Prøv returlappen igjen</button></form>`);
  }
  if (["shipped", "received", "completed"].includes(status) && !item.discountCode) {
    actions.push(`<form method="post" action="/admin/actions/recycling-issue-code">${hidden}<button type="submit">Lag rabattkode</button></form>`);
  }
  const canDisableDiscount = Boolean(item.reaiDiscountId && !item.discountDisabledAt && publicApiConfigured);
  if (canDisableDiscount) {
    // Until PANT codes work in ReAI POS, staff give the discount by hand at the till and switch the
    // code off here so it cannot be used online as well.
    actions.push(`<form method="post" action="/admin/actions/recycling-used-in-store">${hidden}<button type="submit" class="secondary">Brukt i butikken</button></form>`);
  }
  const statusOptions = RECYCLING_STATUSES.map((s) => `<option value="${s}"${status === s ? " selected" : ""}>${escapeHtml(statusLabel(s))}</option>`).join("");

  return `<article class="case">
    <div class="case-main">
      <div class="case-head">
        <div>
          <strong class="case-name">${escapeHtml(String(item.customerName))}</strong>
          <span class="muted"> · <code>${escapeHtml(String(item.reference || ""))}</code> · registrert ${escapeHtml(osloTime(item.createdAt))}</span>
        </div>
        <span class="pill ${tone}">${escapeHtml(label)}</span>
      </div>
      <ol class="steps${stopped ? " stopped" : ""}">${steps}</ol>
      <p class="case-line">${escapeHtml(pairs.join(", "))} <span class="muted">· ${pairs.length} ${pairs.length === 1 ? "par" : "par"} = ${percent} % · ${escapeHtml(String(item.city))}, ${escapeHtml(String(item.countryCode))}</span></p>
      ${item.labelError && !item.reaiShipmentId ? `<p class="case-error">${escapeHtml(friendlyLabelError(item.labelError))}</p>` : ""}
      ${facts.length ? `<ul class="facts">${facts.map((fact) => `<li>${fact}</li>`).join("")}</ul>` : ""}
      ${actions.length ? `<div class="case-actions">${actions.join("")}</div>` : ""}
      <p class="case-contact"><a href="mailto:${escapeHtml(String(item.customerEmail))}">${escapeHtml(String(item.customerEmail))}</a>${item.phone ? ` · ${escapeHtml(String(item.phone))}` : ""}<br>${escapeHtml(String(item.addressLine1))}${item.addressLine2 ? `, ${escapeHtml(String(item.addressLine2))}` : ""}, ${escapeHtml(String(item.postalCode))} ${escapeHtml(String(item.city))}, ${escapeHtml(String(item.countryCode))} · e-post på ${escapeHtml(languageName(item.locale))}</p>
      ${item.trackingStatus ? `<p class="muted">Sporingsstatus: ${escapeHtml(String(item.trackingStatus))}</p>` : ""}
      ${item.aiNote && !/not configured/i.test(String(item.aiNote)) ? `<p class="muted">Bildesjekk: ${escapeHtml(String(item.aiNote))}</p>` : ""}
      ${item.labelError && !item.reaiShipmentId ? `<p class="muted small">Feil fra ReAI: ${escapeHtml(String(item.labelError))}</p>` : ""}
      <details class="case-more">
        <summary>Endre status, sporing eller notat</summary>
        <div class="stack-sm">
          <form method="post" action="/admin/actions/recycling-update" class="inline-form">
            ${hidden}
            <select name="status" aria-label="Status">${statusOptions}</select>
            <input type="text" name="trackingNumber" value="${escapeHtml(String(item.trackingNumber || ""))}" placeholder="Sporingsnummer" aria-label="Sporingsnummer">
            <input type="text" name="staffNotes" value="${escapeHtml(String(item.staffNotes || ""))}" placeholder="Notat" aria-label="Notat">
            <button type="submit" class="secondary">Lagre</button>
          </form>
          ${canDisableDiscount ? `<form method="post" action="/admin/actions/recycling-disable-discount">${hidden}<button type="submit" class="danger">Deaktiver koden i ReAI</button></form>` : ""}
        </div>
      </details>
    </div>
    ${photos ? `<div class="case-photos">${photos}</div>` : ""}
  </article>`;
}

/**
 * @param {{
 *   d1Connected: boolean,
 *   stats: { total: number, byStatus: Record<string, number>, overdueUnscanned: number, pairsRecycled?: number, codesSent?: number } | null,
 *   section?: "recycling" | "codes",
 *   dropoff?: "new" | ReturnType<typeof serializeSubmission> | null,
 *   limit?: number,
 *   submissions: ReturnType<typeof serializeSubmission>[],
 *   publicApiConfigured: boolean,
 *   discounts: Record<string, unknown>[],
 *   discountsError: string | null,
 *   filters: { status: string, q: string, overdueUnscanned: boolean, view?: string },
 *   notice: string | null,
 *   error: string | null,
 *   siteId: string,
 * }} model
 */
function renderDashboardPage(model) {
  const statusOptions = [
    `<option value="">Alle statuser</option>`,
    ...RECYCLING_STATUSES.map(
      (s) => `<option value="${s}"${model.filters.status === s ? " selected" : ""}>${escapeHtml(statusLabel(s))}</option>`,
    ),
  ].join("");
  const activeView = model.filters.view || "action";
  const counts = model.stats?.byStatus || {};
  const viewTabs = RECYCLING_VIEWS.map((view) => {
    const count = view.statuses.length ? view.statuses.reduce((sum, status) => sum + (counts[status] || 0), 0) : model.stats?.total || 0;
    const urgent = view.key === "action" && count > 0;
    return `<a class="tab${view.key === activeView ? " active" : ""}${urgent ? " urgent" : ""}" href="/admin?view=${view.key}"${view.key === activeView ? ' aria-current="page"' : ""}>${escapeHtml(view.label)} <span class="count">${count}</span></a>`;
  }).join("");
  const emptyText = {
    action: "Ingen saker venter på deg. Nye registreringer dukker opp her.",
    customer: "Ingen returlapper venter på levering.",
    scanned: "Ingen skannede pakker ennå.",
    closed: "Ingen avsluttede saker.",
  }[activeView] || "Ingen saker passer søket.";
  const submissionCards = model.submissions.length === 0
    ? `<p class="empty">${escapeHtml(emptyText)}</p>`
    : model.submissions.map((item) => renderRecyclingCase(item, model.publicApiConfigured)).join("");
  const viewCount = (/** @type {string} */ key) => {
    const view = RECYCLING_VIEWS.find((item) => item.key === key);
    return !view ? 0 : view.statuses.length ? view.statuses.reduce((sum, status) => sum + (counts[status] || 0), 0) : model.stats?.total || 0;
  };
  const summary = model.stats
    ? `<p class="summary"><strong>${model.stats.pairsRecycled ?? 0}</strong> par resirkulert · <strong>${model.stats.codesSent ?? 0}</strong> koder sendt · <strong>${viewCount("action")}</strong> venter på deg · <strong>${viewCount("customer")}</strong> venter på kunden</p>`
    : "";
  const limit = model.limit ?? 50;
  const moreParams = new URLSearchParams({ view: activeView, ...(model.filters.q ? { q: model.filters.q } : {}), ...(model.filters.status ? { status: model.filters.status } : {}), ...(model.filters.overdueUnscanned ? { overdueUnscanned: "1" } : {}), limit: String(Math.min(200, limit * 2)) });
  const showMore = model.submissions.length >= limit && limit < 200
    ? `<p class="more"><a class="btn secondary" href="/admin?${escapeHtml(moreParams.toString())}">Vis flere saker</a> <span class="muted">Viser de ${limit} ${activeView === "action" ? "eldste" : "nyeste"}.</span></p>`
    : "";
  const section = model.section || "recycling";
  const languageOptions = [["nb-NO", "Norsk"], ["en", "Engelsk"], ["de", "Tysk"], ["fr", "Fransk"]]
    .map(([value, name]) => `<option value="${value}">${name}</option>`).join("");
  const dropoffForm = `<section class="card dropoff">
      <div class="section-head"><h2>Innlevering i butikken</h2><a href="/admin">Avbryt</a></div>
      <p class="muted">Kunden får koden på skjermen og på e-post med en gang. 20 % per par, opptil 100 %, bare sko, én bestilling, gyldig i 24 måneder.</p>
      <form method="post" action="/admin/actions/store-dropoff" class="stack-sm">
        <fieldset class="dropoff-models">
          <legend>Modell for hvert par</legend>
          ${[1, 2, 3, 4, 5].map((n) => `<input type="text" name="model" placeholder="Par ${n}${n === 1 ? ", f.eks. Allrounder" : " (valgfritt)"}" aria-label="Modell, par ${n}"${n === 1 ? " required" : ""}>`).join("")}
        </fieldset>
        <div class="grid-2">
          <label>Kundens navn <input type="text" name="customerName" autocomplete="off" required></label>
          <label>Kundens e-post <input type="email" name="customerEmail" autocomplete="off" required></label>
          <label>Språk på e-posten <select name="locale">${languageOptions}</select></label>
          <label>Notat <input type="text" name="staffNotes" placeholder="Valgfritt"></label>
        </div>
        <label class="checkbox-label"><input type="checkbox" name="terms" value="1" required> Kunden vet at koden gjelder sko, brukes i én bestilling og varer i 24 måneder</label>
        <div><button type="submit"${model.publicApiConfigured ? "" : " disabled"}>Lag kode</button></div>
      </form>
    </section>`;
  const done = model.dropoff && model.dropoff !== "new" ? model.dropoff : null;
  const dropoffDone = done ? `<section class="card dropoff dropoff-done">
      <p class="muted">${escapeHtml(String(done.reference))} · ${escapeHtml(String(done.customerName))} · ${done.pairCount} par</p>
      ${done.discountCode
        ? `<p class="dropoff-code">${escapeHtml(String(done.discountCode))}</p>
      <p><strong>${escapeHtml(String(done.discountPercentage ?? ""))} % rabatt på sko</strong> · én bestilling · gyldig til ${escapeHtml(osloTime(done.discountExpiresAt).split(" kl.")[0])}</p>
      <p class="muted">${done.codeEmailSentAt ? `Sendt til ${escapeHtml(String(done.customerEmail))}.` : `E-posten til ${escapeHtml(String(done.customerEmail))} er ikke sendt ennå.`} Koden virker i nettbutikken. Vil kunden handle her nå: gi rabatten i kassen og trykk «Brukt i butikken».</p>
      <div class="case-actions">
        <form method="post" action="/admin/actions/recycling-used-in-store"><input type="hidden" name="id" value="${escapeHtml(done.id)}"><button type="submit" class="secondary">Brukt i butikken</button></form>
        <a class="btn" href="/admin?dropoff=new">Ny innlevering</a>
      </div>`
        : `<p class="case-error">Koden ble ikke laget. Prøv igjen, eller lag den fra saken.</p>
      <div class="case-actions"><form method="post" action="/admin/actions/recycling-issue-code"><input type="hidden" name="id" value="${escapeHtml(done.id)}"><button type="submit">Prøv igjen</button></form><a class="btn secondary" href="/admin?q=${encodeURIComponent(String(done.reference))}">Åpne saken</a></div>`}
    </section>` : "";
  const outage = [
    model.d1Connected ? "" : "Databasen er ikke koblet til. Saker kan ikke vises eller lages.",
    model.publicApiConfigured ? "" : "ReAI er ikke koblet til (REAI_API_TOKEN mangler). Returlapper og rabattkoder kan ikke lages.",
  ].filter(Boolean);
  const sectionNav = `<nav class="section-nav" aria-label="Admin">
      <a href="/admin"${section === "recycling" ? ' aria-current="page"' : ""}>Resirkulering</a>
      <a href="/admin?section=codes"${section === "codes" ? ' aria-current="page"' : ""}>Rabattkoder</a>
    </nav>`;

  // Per-case recycling codes (PANT-XXXX-XXXX) are shown on each case, not mixed with the store's own codes.
  const isRecyclingCode = (/** @type {Record<string, unknown>} */ d) => /^PANT-/i.test(String(d["code"] || ""));
  const storeDiscounts = model.discounts.filter((d) => !isRecyclingCode(d));
  const recyclingCodeCount = model.discounts.length - storeDiscounts.length;
  const discountRows = !model.publicApiConfigured
    ? `<tr><td colspan="5" class="muted">ReAI er ikke koblet til (REAI_API_TOKEN mangler), så kodene kan ikke vises.</td></tr>`
    : model.discountsError
      ? `<tr><td colspan="5" class="muted">Kunne ikke hente kodene fra ReAI: ${escapeHtml(model.discountsError)}</td></tr>`
      : storeDiscounts.length === 0
        ? `<tr><td colspan="5" class="muted">Ingen rabattkoder fra ReAI.</td></tr>`
        : storeDiscounts.slice(0, 50)
          .map((d) => {
            const id = String(d["id"] || "");
            const code = String(d["code"] || "");
            const status = String(d["status"] || "");
            const enabled = Boolean(d["enabled"]);
            const pct = d["percentage"] ? `${d["percentage"]}%` : (d["amount"] ? `${d["amount"]}` : "—");
            const endsAt = d["endsAt"] ? String(d["endsAt"]).slice(0, 10) : "Ingen sluttdato";
            return `<tr>
              <td><code>${escapeHtml(code)}</code></td>
              <td>${escapeHtml(pct)}</td>
              <td><span class="pill ${status === "active" ? "ok" : ""}">${escapeHtml({ active: "Aktiv", disabled: "Deaktivert", expired: "Utløpt", scheduled: "Planlagt" }[status] || status)}</span></td>
              <td class="muted">${escapeHtml(endsAt)}</td>
              <td>
                <form method="post" action="/admin/actions/discount-toggle" class="inline-block">
                  <input type="hidden" name="discountId" value="${escapeHtml(id)}">
                  <input type="hidden" name="enabled" value="${enabled ? "false" : "true"}">
                  <button type="submit" class="${enabled ? "danger" : "secondary"}">${enabled ? "Deaktiver" : "Aktiver"}</button>
                </form>
              </td>
            </tr>`;
          })
          .join("");

  return `<!doctype html>
<html lang="nb">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>New Movements Admin</title>
  <style>${ADMIN_CSS}</style>
</head>
<body>
  <header>
    <h1>New Movements · Admin</h1>
    ${sectionNav}
    <div class="bar">
      <a class="btn secondary" href="/">Til nettbutikken</a>
      <form method="post" action="/admin/logout" class="no-margin">
        <button type="submit" class="secondary">Logg ut</button>
      </form>
    </div>
  </header>

  <main>
    ${model.notice ? `<div class="banner ok">${escapeHtml(model.notice)}</div>` : ""}
    ${model.error ? `<div class="banner err">${escapeHtml(model.error)}</div>` : ""}
    ${outage.map((line) => `<div class="banner err">${escapeHtml(line)}</div>`).join("")}
    ${section === "recycling" && model.dropoff === "new" ? dropoffForm : ""}
    ${section === "recycling" ? dropoffDone : ""}

    ${section === "recycling" ? `<section>
      ${summary}
      <div class="section-head">
        <h2>Resirkulering</h2>
        <a class="btn" href="/admin?dropoff=new">+ Innlevering i butikken</a>
        <form method="get" action="/admin" class="inline-form search">
          <input type="search" name="q" value="${escapeHtml(model.filters.q)}" placeholder="Søk på navn, e-post, referanse, kode eller sporing" aria-label="Søk">
          <select name="status" aria-label="Status">${statusOptions}</select>
          <label class="checkbox-label">
            <input type="checkbox" name="overdueUnscanned" value="1"${model.filters.overdueUnscanned ? " checked" : ""}>
            Fristen er passert
          </label>
          <button type="submit" class="secondary">Søk</button>
        </form>
      </div>
      <nav class="tabs" aria-label="Saker etter steg">${viewTabs}</nav>
      <div class="cases">${submissionCards}</div>
      ${showMore}
    </section>` : `<section>
      <h2>Butikkens rabattkoder i ReAI</h2>
      <p class="muted">Kampanje- og partnerkoder. ${recyclingCodeCount ? `${recyclingCodeCount} personlige resirkuleringskoder (PANT-…) er holdt utenfor listen; de står på hver sak under Resirkulering.` : "De personlige resirkuleringskodene står på hver sak under Resirkulering."}</p>
      <div class="card">
        <form method="post" action="/admin/actions/discount-create" class="inline-form">
          <label>Kode <input type="text" name="code" placeholder="Tom = lages automatisk"></label>
          <label>Rabatt (%) <input type="number" name="percentage" min="1" max="100" required></label>
          <label>Gyldig (måneder) <input type="number" name="validMonths" value="12" min="1" max="60" required></label>
          <button type="submit"${model.publicApiConfigured ? "" : " disabled"}>Lag rabattkode</button>
        </form>
      </div>
      <div class="card scroll-x">
        <table>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Rabatt</th>
              <th>Status</th>
              <th>Slutter</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${discountRows}</tbody>
        </table>
      </div>
    </section>`}


  </main>
</body>
</html>`;
}

/**
 * Handle `/admin` and `/admin/*` requests on the New Movements Worker.
 * Returns `null` for non-admin paths so storefront traffic is completely unaffected.
 *
 * @param {Request} request
 * @param {Record<string, unknown>} env
 * @param {{ fetch?: typeof fetch }} [options]
 * @returns {Promise<Response | null>}
 */
export async function handleAdminRequest(request, env, options = {}) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  if (pathname !== "/admin" && !pathname.startsWith("/admin/")) {
    return null;
  }

  const isApi = pathname === "/admin/api" || pathname.startsWith("/admin/api/");
  const adminToken = typeof env?.["ADMIN_TOKEN"] === "string" ? env["ADMIN_TOKEN"].trim() : "";
  if (!adminToken) {
    return isApi
      ? adminJson(request, { error: "Admin interface is disabled (ADMIN_TOKEN secret is not configured)" }, 503)
      : adminHtml(request, renderLoginPage("Admin interface is disabled until ADMIN_TOKEN is configured."), 503);
  }

  if (pathname === "/admin/login") {
    if (request.method === "GET") {
      const auth = await authenticateAdmin(request, env);
      if (auth.ok) return adminRedirect(request, "/admin");
      return adminHtml(request, renderLoginPage(null));
    }
    if (request.method === "POST") {
      if (!isSameOriginRequest(request)) {
        return adminHtml(request, renderLoginPage("Cross-origin login blocked."), 403);
      }
      const form = await request.formData().catch(() => null);
      const submitted = trimOrEmpty(String(form?.get("token") ?? ""));
      if (!submitted || !timingSafeEqual(submitted, adminToken)) {
        return adminHtml(request, renderLoginPage("Invalid admin token."), 401);
      }
      const cookieVal = await createSessionCookieValue(adminToken);
      return adminRedirect(request, "/admin", buildSessionSetCookie(request, cookieVal, ADMIN_SESSION_TTL_SECONDS));
    }
    return new Response("Method Not Allowed", { status: 405, headers: baseAdminHeaders(request) });
  }

  if (pathname === "/admin/logout") {
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: baseAdminHeaders(request) });
    }
    if (!isSameOriginRequest(request)) {
      return adminJson(request, { error: "Cross-origin request rejected" }, 403);
    }
    return adminRedirect(request, "/admin/login", buildSessionSetCookie(request, "", 0));
  }

  const auth = await authenticateAdmin(request, env);
  if (!auth.ok) {
    if (isApi) {
      return adminJson(request, { error: "Unauthorized" }, 401);
    }
    return adminRedirect(request, "/admin/login");
  }

  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
  if (isMutation && auth.mode === "cookie" && !isSameOriginRequest(request)) {
    return isApi
      ? adminJson(request, { error: "Cross-origin mutation rejected" }, 403)
      : adminRedirect(request, "/admin?error=" + encodeURIComponent("Cross-origin form submission rejected."));
  }

  const db = getD1(env);
  const siteId = getSiteId(env);
  const actor = auth.mode === "bearer" ? "admin-api" : "admin-ui";

  // ---- JSON API (/admin/api/*) ----
  if (isApi) {
    try {
      if (pathname === "/admin/api/health" && request.method === "GET") {
        let d1Connected = false;
        /** @type {{ total: number, byStatus: Record<string, number>, overdueUnscanned: number } | null} */
        let stats = null;
        if (db) {
          stats = await getSubmissionStats(db);
          d1Connected = true;
        }
        const client = getPublicApiClient(env, options.fetch);
        return adminJson(request, {
          ok: true,
          d1Connected,
          publicApiConfigured: Boolean(client && siteId),
          siteId: siteId || null,
          stats,
        });
      }

      if (pathname === "/admin/api/recycling") {
        if (!db) return adminJson(request, { error: "D1 database binding DB is not configured" }, 503);
        if (request.method === "GET") {
          const items = await listSubmissions(db, {
            status: optionalTrimmedString(url.searchParams.get("status")),
            q: optionalTrimmedString(url.searchParams.get("q")),
            overdueUnscanned: url.searchParams.get("overdueUnscanned") === "1",
            limit: url.searchParams.has("limit") ? Number.parseInt(url.searchParams.get("limit") || "50", 10) : 50,
            offset: url.searchParams.has("offset") ? Number.parseInt(url.searchParams.get("offset") || "0", 10) : 0,
          });
          return adminJson(request, { items });
        }
        if (request.method === "POST") {
          const parsed = await readBoundedJson(request, MAX_JSON_BODY_BYTES);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return adminJson(request, { error: "Invalid or oversized JSON body" }, 400);
          }
          const body = /** @type {Record<string, unknown>} */ (parsed);
          const created = await createSubmissionRecord(db, env, body, actor, options.fetch);
          if (!created.ok) return adminJson(request, { error: created.error }, created.status);
          return adminJson(request, { item: created.submission }, 201);
        }
        return adminJson(request, { error: "Method not allowed" }, 405);
      }

      const photoMatch = /^\/admin\/api\/recycling\/([^/]+)\/photo$/.exec(pathname);
      if (photoMatch && request.method === "GET") {
        if (!db) return adminJson(request, { error: "D1 database binding DB is not configured" }, 503);
        const id = decodeURIComponent(photoMatch[1] || "");
        const pairParam = new URL(request.url).searchParams.get("pair");
        const pairIndex = pairParam !== null && /^\d{1,2}$/.test(pairParam) ? Number(pairParam) : null;
        const row = /** @type {Record<string, unknown> | null} */ (
          pairIndex !== null
            ? await db
              .prepare("SELECT photo_mime, photo_bytes FROM recycling_photos WHERE submission_id = ? AND pair_index = ?")
              .bind(id, pairIndex)
              .first()
            : await db
              .prepare("SELECT photo_mime, photo_bytes FROM recycling_submissions WHERE id = ?")
              .bind(id)
              .first()
        );
        if (!row || !row["photo_bytes"]) {
          return adminJson(request, { error: "Photo not found" }, 404);
        }
        const rawBytes = row["photo_bytes"];
        const bytes = rawBytes instanceof Uint8Array
          ? rawBytes
          : rawBytes instanceof ArrayBuffer
            ? new Uint8Array(rawBytes)
            : Array.isArray(rawBytes)
              ? new Uint8Array(rawBytes)
              : null;
        if (!bytes) return adminJson(request, { error: "Stored photo format unsupported" }, 500);
        const mime = typeof row["photo_mime"] === "string" && ALLOWED_PHOTO_MIMES.has(row["photo_mime"])
          ? row["photo_mime"]
          : "application/octet-stream";
        const headers = baseAdminHeaders(request, mime);
        headers.set("Content-Disposition", "inline");
        return new Response(/** @type {BodyInit} */ (bytes), { status: 200, headers });
      }

      const disableMatch = /^\/admin\/api\/recycling\/([^/]+)\/disable-discount$/.exec(pathname);
      if (disableMatch && request.method === "POST") {
        if (!db) return adminJson(request, { error: "D1 database binding DB is not configured" }, 503);
        const id = decodeURIComponent(disableMatch[1] || "");
        const parsed = request.headers.get("content-type")?.includes("json")
          ? await readBoundedJson(request, 16_384)
          : {};
        const nextStatus = parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? optionalTrimmedString(/** @type {Record<string, unknown>} */ (parsed)["status"]) || undefined
          : undefined;
        const result = await disableSubmissionDiscount(db, env, id, actor, nextStatus, options.fetch);
        if (!result.ok) return adminJson(request, { error: result.error }, result.status);
        return adminJson(request, { item: result.submission, discount: result.discount });
      }

      const itemMatch = /^\/admin\/api\/recycling\/([^/]+)$/.exec(pathname);
      if (itemMatch) {
        if (!db) return adminJson(request, { error: "D1 database binding DB is not configured" }, 503);
        const id = decodeURIComponent(itemMatch[1] || "");
        if (request.method === "GET") {
          const row = /** @type {Record<string, unknown> | null} */ (
            await db
              .prepare(`SELECT ${SUBMISSION_SELECT_COLUMNS} FROM recycling_submissions WHERE id = ?`)
              .bind(id)
              .first()
          );
          if (!row) return adminJson(request, { error: "Submission not found" }, 404);
          const eventsRes = await db
            .prepare(
              `SELECT id, event_type, actor, payload_json, created_at
               FROM recycling_events
               WHERE submission_id = ?
               ORDER BY created_at DESC, id DESC
               LIMIT 100`,
            )
            .bind(id)
            .all();
          const events = (eventsRes.results || []).map((e) => {
            const rec = /** @type {Record<string, unknown>} */ (e);
            /** @type {unknown} */
            let payload = null;
            if (typeof rec["payload_json"] === "string") {
              try {
                payload = JSON.parse(rec["payload_json"]);
              } catch {
                payload = rec["payload_json"];
              }
            }
            return {
              id: rec["id"],
              eventType: rec["event_type"],
              actor: rec["actor"],
              payload,
              createdAt: rec["created_at"],
            };
          });
          return adminJson(request, { item: serializeSubmission(row), events });
        }
        if (request.method === "PATCH") {
          const parsed = await readBoundedJson(request, 65_536);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return adminJson(request, { error: "Invalid or oversized JSON body" }, 400);
          }
          const body = /** @type {Record<string, unknown>} */ (parsed);
          const result = await updateSubmissionRecord(db, id, body, actor);
          if (!result.ok) return adminJson(request, { error: result.error }, result.status);
          return adminJson(request, { item: result.submission });
        }
        return adminJson(request, { error: "Method not allowed" }, 405);
      }

      if (pathname === "/admin/api/discounts") {
        const client = getPublicApiClient(env, options.fetch);
        if (!client || !siteId) {
          return adminJson(request, { error: "REAI_API_TOKEN or REAI_SITE_ID is not configured on this Worker" }, 503);
        }
        if (request.method === "GET") {
          const items = /** @type {Record<string, unknown>[]} */ (
            await client.get(`/api/sites/${encodeURIComponent(siteId)}/commerce/discounts`)
          );
          const prefix = optionalTrimmedString(url.searchParams.get("prefix"))?.toUpperCase();
          const status = optionalTrimmedString(url.searchParams.get("status"))?.toLowerCase();
          const filtered = (Array.isArray(items) ? items : []).filter((d) => {
            if (prefix && !String(d["code"] || "").toUpperCase().startsWith(prefix)) return false;
            if (status && String(d["status"] || "").toLowerCase() !== status) return false;
            return true;
          });
          return adminJson(request, { items: filtered });
        }
        if (request.method === "POST") {
          const parsed = await readBoundedJson(request, 32_768);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return adminJson(request, { error: "Invalid or oversized JSON body" }, 400);
          }
          const body = /** @type {Record<string, unknown>} */ (parsed);
          const created = await createReaiDiscount(client, siteId, body);
          return adminJson(request, { item: created }, 201);
        }
        return adminJson(request, { error: "Method not allowed" }, 405);
      }

      const discountMatch = /^\/admin\/api\/discounts\/([^/]+)$/.exec(pathname);
      if (discountMatch && request.method === "PATCH") {
        const client = getPublicApiClient(env, options.fetch);
        if (!client || !siteId) {
          return adminJson(request, { error: "REAI_API_TOKEN or REAI_SITE_ID is not configured on this Worker" }, 503);
        }
        const parsed = await readBoundedJson(request, 32_768);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return adminJson(request, { error: "Invalid or oversized JSON body" }, 400);
        }
        const body = /** @type {Record<string, unknown>} */ (parsed);
        const discountId = decodeURIComponent(discountMatch[1] || "");
        const updated = await client.patch(
          `/api/sites/${encodeURIComponent(siteId)}/commerce/discounts/${encodeURIComponent(discountId)}`,
          body,
        );
        return adminJson(request, { item: updated });
      }

      return adminJson(request, { error: "Not found" }, 404);
    } catch (err) {
      if (err instanceof ReaiPublicApiError) {
        return adminJson(
          request,
          { error: err.message, upstreamStatus: err.status, details: err.body, requestId: err.requestId },
          err.status >= 400 && err.status < 500 ? err.status : 502,
        );
      }
      return adminJson(request, { error: err instanceof Error ? err.message : "Internal admin error" }, 500);
    }
  }

  // ---- Browser form actions (/admin/actions/*) ----
  if (pathname.startsWith("/admin/actions/") && request.method === "POST") {
    const form = await request.formData().catch(() => null);
    if (!form) {
      return adminRedirect(request, "/admin?error=" + encodeURIComponent("Invalid form body"));
    }
    try {
      if (pathname === "/admin/actions/recycling-create") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("D1 binding DB missing"));
        const result = await createSubmissionRecord(
          db,
          env,
          {
            model: form.get("model"),
            size: form.get("size"),
            customerName: form.get("customerName"),
            customerEmail: form.get("customerEmail"),
            addressLine1: form.get("addressLine1"),
            postalCode: form.get("postalCode"),
            city: form.get("city"),
            countryCode: form.get("countryCode"),
            staffNotes: form.get("staffNotes"),
            issueDiscount: form.get("issueDiscount") === "true",
          },
          actor,
          options.fetch,
        );
        if (!result.ok) {
          return adminRedirect(request, "/admin?error=" + encodeURIComponent(result.error || "Could not create case"));
        }
        return adminRedirect(
          request,
          "/admin?notice=" + encodeURIComponent(`Created case ${result.submission?.reference || ""}`),
        );
      }

      if (pathname === "/admin/actions/recycling-update") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("D1 binding DB missing"));
        const id = trimOrEmpty(String(form.get("id") ?? ""));
        const result = await updateSubmissionRecord(
          db,
          id,
          {
            status: form.get("status"),
            trackingNumber: form.get("trackingNumber"),
            staffNotes: form.get("staffNotes"),
          },
          actor,
        );
        if (!result.ok) {
          return adminRedirect(request, "/admin?error=" + encodeURIComponent(result.error || "Update failed"));
        }
        return caseRedirect(request, db, id, "notice", `Saken ${result.submission?.reference || ""} er oppdatert.`);
      }

      if (pathname === "/admin/actions/recycling-approve" || pathname === "/admin/actions/recycling-issue-label") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("D1 binding DB missing"));
        const id = trimOrEmpty(String(form.get("id") ?? ""));
        if (pathname === "/admin/actions/recycling-approve") {
          await db
            .prepare("UPDATE recycling_submissions SET status = 'photo_verified', photo_verified = 1, updated_at = ? WHERE id = ? AND status IN ('submitted', 'photo_rejected')")
            .bind(new Date().toISOString(), id)
            .run();
          await appendRecyclingEvent(db, id, "photo_approved", actor, null);
        }
        const result = await issueReturnLabel(env, db, id, actor);
        return result.ok
          ? caseRedirect(request, db, id, "notice", "Returlappen er laget og sendt til kunden på e-post.")
          : caseRedirect(request, db, id, "error", `Returlappen ble ikke laget: ${friendlyLabelError(result.error || "")}`);
      }

      if (pathname === "/admin/actions/recycling-reject") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("D1 binding DB missing"));
        const id = trimOrEmpty(String(form.get("id") ?? ""));
        await db
          .prepare("UPDATE recycling_submissions SET status = 'photo_rejected', photo_verified = 0, updated_at = ? WHERE id = ? AND status = 'submitted'")
          .bind(new Date().toISOString(), id)
          .run();
        await appendRecyclingEvent(db, id, "photo_rejected", actor, null);
        return caseRedirect(request, db, id, "notice", "Bildene er avvist.");
      }

      if (pathname === "/admin/actions/recycling-issue-code") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("D1 binding DB missing"));
        const id = trimOrEmpty(String(form.get("id") ?? ""));
        const result = await issueRecyclingDiscount(env, db, id, actor);
        return result.ok
          ? caseRedirect(request, db, id, "notice", "Rabattkoden er laget og sendt til kunden på e-post.")
          : caseRedirect(request, db, id, "error", `Rabattkoden ble ikke laget: ${result.error || "ukjent feil"}`);
      }

      if (pathname === "/admin/actions/store-dropoff") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("Databasen er ikke koblet til."));
        const result = await createStoreDropoff(env, db, {
          customerName: form.get("customerName"),
          customerEmail: form.get("customerEmail"),
          locale: form.get("locale"),
          models: form.getAll("model"),
          staffNotes: form.get("staffNotes"),
        }, actor);
        if (!result.ok) return adminRedirect(request, "/admin?dropoff=new&error=" + encodeURIComponent(result.error || "Kunne ikke lage saken."));
        return adminRedirect(request, `/admin?dropoff=${encodeURIComponent(String(result.id))}`);
      }

      if (pathname === "/admin/actions/recycling-used-in-store") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("Databasen er ikke koblet til."));
        const id = trimOrEmpty(String(form.get("id") ?? ""));
        const result = await disableSubmissionDiscount(db, env, id, actor, "completed", options.fetch);
        if (!result.ok) return caseRedirect(request, db, id, "error", `Koden ble ikke slått av: ${result.error || "ukjent feil"}`);
        await appendRecyclingEvent(db, id, "code_used_in_store", actor, null);
        return caseRedirect(request, db, id, "notice", "Koden er markert som brukt i butikken og slått av på nett.");
      }

      if (pathname === "/admin/actions/recycling-disable-discount") {
        if (!db) return adminRedirect(request, "/admin?error=" + encodeURIComponent("D1 binding DB missing"));
        const id = trimOrEmpty(String(form.get("id") ?? ""));
        const result = await disableSubmissionDiscount(db, env, id, actor, "expired", options.fetch);
        if (!result.ok) {
          return adminRedirect(request, "/admin?error=" + encodeURIComponent(result.error || "Could not disable discount"));
        }
        return caseRedirect(request, db, id, "notice", "Rabattkoden er deaktivert i ReAI.");
      }

      if (pathname === "/admin/actions/discount-create") {
        const client = getPublicApiClient(env, options.fetch);
        if (!client || !siteId) {
          return adminRedirect(request, "/admin?section=codes&error=" + encodeURIComponent("ReAI er ikke koblet til (REAI_API_TOKEN mangler)."));
        }
        const created = await createReaiDiscount(client, siteId, {
          code: form.get("code"),
          percentage: form.get("percentage"),
          validMonths: form.get("validMonths"),
        });
        return adminRedirect(
          request,
          "/admin?section=codes&notice=" + encodeURIComponent(`Rabattkoden ${created["code"] || ""} er laget i ReAI.`),
        );
      }

      if (pathname === "/admin/actions/discount-toggle") {
        const client = getPublicApiClient(env, options.fetch);
        if (!client || !siteId) {
          return adminRedirect(request, "/admin?section=codes&error=" + encodeURIComponent("ReAI er ikke koblet til (REAI_API_TOKEN mangler)."));
        }
        const discountId = trimOrEmpty(String(form.get("discountId") ?? ""));
        const enabled = form.get("enabled") === "true";
        const updated = /** @type {Record<string, unknown>} */ (
          await client.patch(
            `/api/sites/${encodeURIComponent(siteId)}/commerce/discounts/${encodeURIComponent(discountId)}`,
            { enabled },
          )
        );
        return adminRedirect(
          request,
          "/admin?section=codes&notice=" + encodeURIComponent(`Koden ${updated["code"] || discountId} er ${enabled ? "aktivert" : "deaktivert"}.`),
        );
      }
    } catch (err) {
      const msg = err instanceof ReaiPublicApiError
        ? `${err.message}`
        : (err instanceof Error ? err.message : "Action failed");
      return adminRedirect(request, "/admin?error=" + encodeURIComponent(msg));
    }
  }

  // ---- Dashboard HTML (GET /admin or /admin/) ----
  if ((pathname === "/admin" || pathname === "/admin/") && request.method === "GET") {
    const statusFilter = trimOrEmpty(url.searchParams.get("status") || "");
    const qFilter = trimOrEmpty(url.searchParams.get("q") || "");
    const overdueUnscanned = url.searchParams.get("overdueUnscanned") === "1";
    // Without a view, open on what needs staff; a search or status filter looks across all cases.
    const requestedView = trimOrEmpty(url.searchParams.get("view") || "");
    const section = url.searchParams.get("section") === "codes" ? "codes" : "recycling";
    const dropoffParam = trimOrEmpty(url.searchParams.get("dropoff") || "");
    const listLimit = Math.max(1, Math.min(200, Number(url.searchParams.get("limit")) || 50));
    const view = RECYCLING_VIEWS.find((item) => item.key === requestedView)
      || RECYCLING_VIEWS.find((item) => item.key === (qFilter || statusFilter || overdueUnscanned ? "all" : "action"));

    let d1Connected = false;
    /** @type {{ total: number, byStatus: Record<string, number>, overdueUnscanned: number } | null} */
    let stats = null;
    /** @type {ReturnType<typeof serializeSubmission>[]} */
    let submissions = [];
    /** @type {string | null} */
    let error = optionalTrimmedString(url.searchParams.get("error"));

    if (db) {
      try {
        [stats, submissions] = await Promise.all([
          getSubmissionStats(db),
          listSubmissions(db, {
            status: statusFilter || null,
            statuses: view?.statuses ?? [],
            q: qFilter || null,
            overdueUnscanned,
            limit: listLimit,
            // What needs staff is worked oldest first.
            oldestFirst: view?.key === "action",
          }),
        ]);
        d1Connected = true;
      } catch (err) {
        error = error || (err instanceof Error ? `D1 query failed: ${err.message}` : "D1 query failed");
      }
    }

    const client = getPublicApiClient(env, options.fetch);
    const publicApiConfigured = Boolean(client && siteId);
    /** @type {Record<string, unknown>[]} */
    let discounts = [];
    /** @type {string | null} */
    let discountsError = null;
    if (client && siteId && section === "codes") {
      try {
        const res = await client.get(`/api/sites/${encodeURIComponent(siteId)}/commerce/discounts`);
        discounts = Array.isArray(res) ? /** @type {Record<string, unknown>[]} */ (res) : [];
      } catch (err) {
        discountsError = err instanceof Error ? err.message : "Failed to load discounts";
      }
    }

    return adminHtml(
      request,
      renderDashboardPage({
        d1Connected,
        stats,
        submissions,
        publicApiConfigured,
        discounts,
        discountsError,
        filters: { status: statusFilter, q: qFilter, overdueUnscanned, view: view?.key || "all" },
        notice: optionalTrimmedString(url.searchParams.get("notice")),
        error,
        siteId,
        section,
        limit: listLimit,
        dropoff: dropoffParam === "new"
          ? "new"
          : dropoffParam && db
            ? await getSubmission(db, dropoffParam).catch(() => null)
            : null,
      }),
    );
  }

  return new Response("Not Found", { status: 404, headers: baseAdminHeaders(request) });
}
