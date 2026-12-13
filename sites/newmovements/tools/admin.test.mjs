import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateUniqueRecyclingCode, handleAdminRequest } from "../admin.mjs";
import worker from "../worker.js";

const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../migrations");

/**
 * Minimal D1Database shim backed by Node 26 built-in `node:sqlite` (`DatabaseSync`)
 * so migration SQL and prepared statements are tested against real SQLite!
 */
function createTestD1() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");
  for (const file of readdirSync(MIGRATIONS_DIR).filter((name) => name.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"));
  }

  return {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      let boundArgs = [];
      const normalize = (args) =>
        args.map((v) => (v === undefined ? null : v instanceof Uint8Array ? v : v));
      const runner = {
        bind(...args) {
          boundArgs = normalize(args);
          return runner;
        },
        async first() {
          const row = stmt.get(...boundArgs);
          return row === undefined ? null : row;
        },
        async all() {
          return { success: true, results: stmt.all(...boundArgs) };
        },
        async run() {
          const info = stmt.run(...boundArgs);
          return { success: true, meta: { changes: info.changes, last_row_id: info.lastInsertRowid } };
        },
      };
      return runner;
    },
    close() {
      sqlite.close();
    },
  };
}

test("generateUniqueRecyclingCode produces readable uppercase codes", () => {
  const code = generateUniqueRecyclingCode("resirk");
  assert.match(code, /^RESIRK-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
});

test("fails closed with 503 when ADMIN_TOKEN is not configured", async () => {
  const apiRes = await handleAdminRequest(new Request("https://newmovements.com/admin/api/health"), {});
  assert.equal(apiRes?.status, 503);
  assert.equal(apiRes?.headers.get("X-Robots-Tag"), "noindex, nofollow");
  assert.equal(apiRes?.headers.get("Cache-Control"), "no-store");

  const htmlRes = await handleAdminRequest(new Request("https://newmovements.com/admin"), {});
  assert.equal(htmlRes?.status, 503);
});

test("rejects unauthenticated requests and authenticates via login cookie + Bearer token", async () => {
  const db = createTestD1();
  const env = {
    ADMIN_TOKEN: "super-secret-admin-token",
    REAI_SITE_ID: "90d5aa34-0d88-43c5-befe-7c11b3eb01b5",
    DB: db,
  };

  try {
    const unauthApi = await handleAdminRequest(new Request("https://newmovements.com/admin/api/health"), env);
    assert.equal(unauthApi?.status, 401);

    const unauthUi = await handleAdminRequest(new Request("https://newmovements.com/admin"), env);
    assert.equal(unauthUi?.status, 303);
    assert.equal(unauthUi?.headers.get("Location"), "/admin/login");

    // Bearer auth works for scripts / agents
    const healthRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin/api/health", {
        headers: { Authorization: "Bearer super-secret-admin-token" },
      }),
      env,
    );
    assert.equal(healthRes?.status, 200);
    const health = await healthRes?.json();
    assert.equal(health.ok, true);
    assert.equal(health.d1Connected, true);
    assert.equal(health.publicApiConfigured, false);
    assert.equal(health.stats.total, 0);

    // The login page must let the browser send its real Origin on the form post:
    // "no-referrer" makes browsers send `Origin: null`, which the CSRF check blocks.
    const loginPage = await handleAdminRequest(new Request("https://newmovements.com/admin/login"), env);
    assert.equal(loginPage?.headers.get("Referrer-Policy"), "same-origin");

    // Cross-origin login POST is rejected
    const badOriginLogin = await handleAdminRequest(
      new Request("https://newmovements.com/admin/login", {
        method: "POST",
        headers: { Origin: "https://evil.example" },
        body: new URLSearchParams({ token: "super-secret-admin-token" }),
      }),
      env,
    );
    assert.equal(badOriginLogin?.status, 403);

    // Same-origin login sets HttpOnly Secure cookie
    const loginRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin/login", {
        method: "POST",
        headers: { Origin: "https://newmovements.com" },
        body: new URLSearchParams({ token: "super-secret-admin-token" }),
      }),
      env,
    );
    assert.equal(loginRes?.status, 303);
    const setCookie = loginRes?.headers.get("Set-Cookie") || "";
    assert.match(setCookie, /^nm_admin_session=v1\.\d+\.[0-9a-f]{64};/);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    assert.match(setCookie, /SameSite=Lax/);

    const cookiePair = setCookie.split(";")[0];
    const dashboardRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin", {
        headers: { Cookie: cookiePair },
      }),
      env,
    );
    assert.equal(dashboardRes?.status, 200);
    assert.equal(dashboardRes?.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const html = await dashboardRes?.text();
    assert.match(html || "", /New Movements · Admin/);
    assert.doesNotMatch(html || "", /Databasen er ikke koblet til/);
    assert.doesNotMatch(html || "", /Systemstatus og manuell sak/);

    // Cookie-based mutation rejects cross-origin CSRF
    const csrfRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin/api/recycling", {
        method: "POST",
        headers: {
          Cookie: cookiePair,
          Origin: "https://attacker.example",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model: "Allrounder" }),
      }),
      env,
    );
    assert.equal(csrfRes?.status, 403);
  } finally {
    db.close();
  }
});

test("D1 recycling CRUD, photo streaming, audit events, and ReAI Public API discount lifecycle", async () => {
  const db = createTestD1();
  /** @type {{ method: string, url: string, body: unknown }[]} */
  const upstreamCalls = [];

  /** @type {typeof fetch} */
  const mockFetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method || "GET";
    const parsedBody = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    upstreamCalls.push({ method, url, body: parsedBody });

    if (method === "POST" && url.endsWith("/commerce/discounts")) {
      return new Response(
        JSON.stringify({
          id: "11111111-2222-3333-4444-555555555555",
          code: parsedBody.code,
          percentage: parsedBody.percentage,
          startsAt: parsedBody.startsAt,
          endsAt: parsedBody.endsAt,
          enabled: true,
          status: "active",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    }

    if (method === "PATCH" && url.endsWith("/commerce/discounts/11111111-2222-3333-4444-555555555555")) {
      return new Response(
        JSON.stringify({
          id: "11111111-2222-3333-4444-555555555555",
          code: "RESIRK-TEST-1234",
          percentage: 20,
          enabled: parsedBody.enabled,
          status: parsedBody.enabled ? "active" : "disabled",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    if (method === "GET" && url.endsWith("/commerce/discounts")) {
      return new Response(
        JSON.stringify([
          {
            id: "11111111-2222-3333-4444-555555555555",
            code: "RESIRK-TEST-1234",
            percentage: 20,
            enabled: true,
            status: "active",
            endsAt: "2028-12-10T00:00:00Z",
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response("Not Found", { status: 404 });
  };

  const env = {
    ADMIN_TOKEN: "test-admin-secret",
    REAI_API_TOKEN: "reai_tenant_scoped_secret",
    REAI_API_BASE_URL: "https://app.reai.no",
    REAI_SITE_ID: "90d5aa34-0d88-43c5-befe-7c11b3eb01b5",
    DB: db,
  };
  const authHeaders = {
    Authorization: "Bearer test-admin-secret",
    "Content-Type": "application/json",
  };

  try {
    // 1x1 tiny PNG payload
    const tinyPngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

    // Create recycling case with photo + automatic ReAI discount code
    const createRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin/api/recycling", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          model: "Allrounder",
          size: "42",
          customerName: "Ola Nordmann",
          customerEmail: "ola@example.no",
          addressLine1: "Storgata 1",
          postalCode: "0155",
          city: "Oslo",
          countryCode: "NO",
          photoMime: "image/png",
          photoBase64: tinyPngBase64,
          issueDiscount: true,
          discountCode: "RESIRK-TEST-1234",
          scanDeadlineAt: "2020-01-01T00:00:00Z",
        }),
      }),
      env,
      { fetch: mockFetch },
    );
    assert.equal(createRes?.status, 201);
    const created = await createRes?.json();
    assert.equal(created.item.model, "Allrounder");
    assert.equal(created.item.hasPhoto, true);
    assert.equal(created.item.discountCode, "RESIRK-TEST-1234");
    assert.equal(created.item.reaiDiscountId, "11111111-2222-3333-4444-555555555555");
    assert.equal(upstreamCalls.length, 1);
    assert.equal(upstreamCalls[0]?.method, "POST");

    const id = created.item.id;

    // Fetch photo bytes directly
    const photoRes = await handleAdminRequest(
      new Request(`https://newmovements.com/admin/api/recycling/${id}/photo`, {
        headers: { Authorization: "Bearer test-admin-secret" },
      }),
      env,
    );
    assert.equal(photoRes?.status, 200);
    assert.equal(photoRes?.headers.get("Content-Type"), "image/png");
    const photoBuf = new Uint8Array(await photoRes.arrayBuffer());
    assert.ok(photoBuf.byteLength > 20);

    // Filter overdue unscanned returns the case
    const overdueRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin/api/recycling?overdueUnscanned=1", {
        headers: { Authorization: "Bearer test-admin-secret" },
      }),
      env,
    );
    const overdue = await overdueRes?.json();
    assert.equal(overdue.items.length, 1);
    assert.equal(overdue.items[0].id, id);

    // Patch case tracking + status
    const patchRes = await handleAdminRequest(
      new Request(`https://newmovements.com/admin/api/recycling/${id}`, {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({
          status: "label_issued",
          carrier: "PostNord",
          trackingNumber: "PN123456789NO",
          photoVerified: true,
        }),
      }),
      env,
    );
    assert.equal(patchRes?.status, 200);
    const patched = await patchRes?.json();
    assert.equal(patched.item.status, "label_issued");
    assert.equal(patched.item.carrier, "PostNord");
    assert.equal(patched.item.photoVerified, true);

    // Disable discount in ReAI Public API & verify D1 state + events
    const disableRes = await handleAdminRequest(
      new Request(`https://newmovements.com/admin/api/recycling/${id}/disable-discount`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ status: "expired" }),
      }),
      env,
      { fetch: mockFetch },
    );
    assert.equal(disableRes?.status, 200);
    const disabled = await disableRes?.json();
    assert.equal(disabled.item.status, "expired");
    assert.ok(disabled.item.discountDisabledAt);
    assert.equal(disabled.discount.enabled, false);

    // Detail endpoint includes full audit trail
    const detailRes = await handleAdminRequest(
      new Request(`https://newmovements.com/admin/api/recycling/${id}`, {
        headers: { Authorization: "Bearer test-admin-secret" },
      }),
      env,
    );
    const detail = await detailRes?.json();
    const eventTypes = detail.events.map((e) => e.eventType);
    assert.ok(eventTypes.includes("submission_created"));
    assert.ok(eventTypes.includes("discount_issued"));
    assert.ok(eventTypes.includes("submission_updated"));
    assert.ok(eventTypes.includes("discount_disabled"));

    // Overdue list is now empty since discount_disabled_at is set
    const overdueAfterRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin/api/recycling?overdueUnscanned=1", {
        headers: { Authorization: "Bearer test-admin-secret" },
      }),
      env,
    );
    assert.equal((await overdueAfterRes?.json()).items.length, 0);

    // Direct discount list proxy works
    const discountsRes = await handleAdminRequest(
      new Request("https://newmovements.com/admin/api/discounts?prefix=RESIRK", {
        headers: { Authorization: "Bearer test-admin-secret" },
      }),
      env,
      { fetch: mockFetch },
    );
    assert.equal(discountsRes?.status, 200);
    const discounts = await discountsRes?.json();
    assert.equal(discounts.items.length, 1);
    assert.equal(discounts.items[0].code, "RESIRK-TEST-1234");
  } finally {
    db.close();
  }
});

test("recycling overview groups cases by who acts next, with steps, photos and actions", async () => {
  const db = createTestD1();
  const env = { DB: db, ADMIN_TOKEN: "super-secret-admin-token" };
  const insert = (id, reference, status, extra = "") => db.prepare(`INSERT INTO recycling_submissions
    (id, reference, status, model, locale, customer_name, customer_email, phone, address_line1, postal_code, city, country_code, pair_count, pairs_json, access_key_hash${extra ? `, ${extra.split("=")[0]}` : ""})
    VALUES (?, ?, ?, 'Zen', 'nb-NO', ?, 'kari@example.com', '+4791234567', 'Storgata 1', '0155', 'Oslo', 'NO', 2, '["Zen","Cloud Boot"]', 'x'${extra ? ", ?" : ""})`)
    .bind(id, reference, status, `Kunde ${reference}`, ...(extra ? [extra.split("=")[1]] : [])).run();
  await insert("a1", "RCY-1", "submitted");
  await insert("a2", "RCY-2", "photo_verified", "label_error=ReAI Public API POST /api/shipments/returns failed with HTTP 400: Kunne ikke nå transportørens pristjeneste. Prøv igjen.");
  await insert("c1", "RCY-3", "label_issued", `scan_deadline_at=${new Date(Date.now() + 10 * 86_400_000).toISOString()}`);
  await insert("d1", "RCY-4", "expired");
  const get = async (query = "") => {
    const res = await handleAdminRequest(new Request(`https://newmovements.com/admin${query}`, { headers: { Authorization: "Bearer super-secret-admin-token" } }), env);
    assert.equal(res?.status, 200);
    return res?.text() ?? "";
  };

  // Default view: what needs staff, with counts on every tab.
  const action = await get();
  assert.match(action, /class="tab active urgent" href="\/admin\?view=action" aria-current="page">Venter på deg <span class="count">2<\/span>/);
  assert.match(action, /Venter på kunden <span class="count">1<\/span>/);
  assert.match(action, /Avsluttet <span class="count">1<\/span>/);
  assert.match(action, /Kunde RCY-1/);
  assert.match(action, /Kunde RCY-2/);
  assert.doesNotMatch(action, /Kunde RCY-3/);
  assert.match(action, /Godkjenn og send returlapp/);
  // Overview line, waiting time, oldest first; the store's discount codes live on their own tab.
  assert.match(action, /<strong>0<\/strong> par resirkulert · <strong>0<\/strong> koder sendt · <strong>2<\/strong> venter på deg · <strong>1<\/strong> venter på kunden/);
  assert.match(action, /Kom inn i dag/);
  assert.ok(action.indexOf("Kunde RCY-1") < action.indexOf("Kunde RCY-2"), "oldest first in Venter på deg");
  assert.doesNotMatch(action, /Butikkens rabattkoder/);
  assert.doesNotMatch(action, /Admin JSON API/);
  const codesPage = await get("?section=codes");
  assert.match(codesPage, /<a href="\/admin\?section=codes" aria-current="page">Rabattkoder<\/a>/);
  assert.match(codesPage, /Butikkens rabattkoder i ReAI/);
  assert.match(codesPage, /<input type="number" name="percentage" min="1" max="100" required>/);
  assert.doesNotMatch(codesPage, /Kunde RCY-1/);
  // Store drop-off: a button on the overview opens the form.
  assert.match(action, /href="\/admin\?dropoff=new">\+ Innlevering i butikken<\/a>/);
  const dropoff = await get("?dropoff=new");
  assert.match(dropoff, /action="\/admin\/actions\/store-dropoff"/);
  assert.match(dropoff, /name="customerEmail" autocomplete="off" required/);
  assert.match(action, /<img src="\/admin\/api\/recycling\/a1\/photo\?pair=1"/);
  assert.match(action, /Fraktselskapet svarte ikke\. Prøv igjen om litt\./);
  assert.match(action, /Prøv returlappen igjen/);
  assert.match(action, /Zen, Cloud Boot <span class="muted">· 2 par = 40 %/);
  // Contact details are visible without opening anything; only editing is folded away.
  assert.match(action, /<p class="case-contact"><a href="mailto:kari@example.com">kari@example.com<\/a> · \+4791234567<br>Storgata 1, 0155 Oslo, NO · e-post på norsk<\/p>/);
  assert.match(action, /<summary>Endre status, sporing eller notat<\/summary>/);

  // After an action, staff land on that case with a Norwegian message.
  const reject = await handleAdminRequest(new Request("https://newmovements.com/admin/actions/recycling-reject", {
    method: "POST",
    headers: { Authorization: "Bearer super-secret-admin-token", Origin: "https://newmovements.com", "Content-Type": "application/x-www-form-urlencoded" },
    body: "id=a1",
  }), env);
  assert.equal(reject?.status, 303);
  assert.equal(reject?.headers.get("location"), "/admin?q=RCY-1&notice=Bildene%20er%20avvist.");

  // Waiting for the customer: days left to the scan deadline; no approve button.
  const customer = await get("?view=customer");
  assert.match(customer, /Kunde RCY-3/);
  assert.match(customer, /(9|10) dager igjen til fristen/);
  assert.match(customer, /<li class="done">Returlapp sendt<\/li><li class="next">Skannet<\/li>/);
  assert.doesNotMatch(customer, /Godkjenn og send returlapp/);

  // A search looks across every step.
  const search = await get("?q=RCY-4");
  assert.match(search, /Kunde RCY-4/);
  assert.match(search, /Utløpt, ikke levert/);
  assert.match(search, /<ol class="steps stopped">/);
  db.close();
});

test("worker routes /admin cleanly and disallows /admin in live robots.txt", async () => {
  const robotsRes = await worker.fetch(new Request("https://newmovements.com/robots.txt"), {});
  assert.equal(robotsRes.status, 200);
  const robots = await robotsRes.text();
  assert.match(robots, /Disallow: \/admin/);

  const adminRes = await worker.fetch(new Request("https://newmovements.com/admin/api/health"), {});
  assert.equal(adminRes.status, 503);
  assert.equal(adminRes.headers.get("X-Robots-Tag"), "noindex, nofollow");
});
