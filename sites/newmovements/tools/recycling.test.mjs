// Self-service recycling: validation, AI verdicts, return label, tracking and the discount code.
// D1 is emulated with node:sqlite and both migrations; ReAI and Anthropic are stubbed with fetch.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import {
  addressSuggestions,
  createStoreDropoff,
  checkPhotos,
  handleRecyclingRequest,
  issueReturnLabel,
  recyclingEmail,
  recyclingCodeFor,
  recyclingPercentage,
  runRecyclingSchedule,
  validateSubmission,
} from "../recycling.mjs";

const migration = (name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8");

function d1() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(migration("0001_recycling.sql"));
  sqlite.exec(migration("0002_recycling_self_service.sql"));
  const statement = (sql, params = []) => ({
    bind: (...values) => statement(sql, values),
    run: async () => sqlite.prepare(sql).run(...params),
    first: async () => sqlite.prepare(sql).get(...params) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...params) }),
  });
  return { sqlite, prepare: (sql) => statement(sql), batch: async (list) => Promise.all(list.map((item) => item.run())) };
}

const PHOTO = btoa("fake-jpeg-bytes");
const validBody = (pairs = 1) => ({
  customerName: "Kari Nordmann",
  customerEmail: "Kari@example.com",
  phone: "+47 912 34 567",
  addressLine1: "Storgata 1",
  postalCode: "5003",
  city: "Bergen",
  countryCode: "no",
  consent: true,
  locale: "nb-NO",
  pairs: Array.from({ length: pairs }, (_, index) => ({ model: index ? "Raw Loafer Suede" : "Allrounder", photoBase64: PHOTO, photoMime: "image/jpeg", referenceImage: "https://cdn.shopify.com/a.jpg" })),
});

function anthropicReply(verdicts) {
  return new Response(JSON.stringify({
    stop_reason: "end_turn",
    content: [{ type: "text", text: JSON.stringify({ pairs: verdicts.map((verdict, index) => ({ index, verdict, reason: "test" })) }) }],
  }), { headers: { "Content-Type": "application/json" } });
}

// A tiny ReAI Public API: customers, orders, return shipments, tracking and discounts.
function fakeReai({ trackingStatus = "in_transit", existingCustomer = false, sessionEmail = "kari@example.com", emailLinkSession = true, discountStatus = "active" } = {}) {
  const calls = [];
  const handler = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method: init.method || "GET", path: url.pathname, query: url.search, body });
    const reply = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
    if (url.hostname === "api.anthropic.com") return anthropicReply(body.messages[0].content.filter((block) => block.type === "image" && block.source.type === "base64").map(() => "new_movements"));
    if (url.pathname === "/api/shipments/returns") {
      const abroad = Boolean(body.items);
      return reply({ id: 77, status: "booked", direction: "return", reference: body.reference, carrierCode: abroad ? "DHL" : "POSTNORD", returnLabelFormat: abroad ? "pdf" : "qr", labelPrintCode: abroad ? null : "70712345678", customsInvoiceAvailable: abroad, providerShipmentId: "TRACK1" }, 201);
    }
    if (url.pathname === "/api/shipments/77/tracking/refresh") return reply({ id: 77, tracking: { status: trackingStatus, carrierUpdatedAt: "2026-12-12T10:00:00Z" } });
    if (url.pathname.endsWith("/commerce/discounts") && init.method === "POST") return reply({ id: "disc-1", code: body.code, endsAt: body.endsAt }, 201);
    if (url.pathname.endsWith("/commerce/discounts/disc-1")) return reply({ id: "disc-1", status: discountStatus, maxUses: 1, usedCount: discountStatus === "used_up" ? 1 : 0 });
    if (url.pathname === "/api/customers" && (init.method || "GET") === "GET") return reply({ items: existingCustomer ? [{ id: 4 }] : [] });
    if (url.pathname === "/api/customers" && init.method === "POST") return reply({ id: 5 }, 201);
    const session = new Headers(init.headers).get("X-Customer-Session");
    if (url.pathname === "/site/v1/customer/session") return session === "good" ? reply({ email: sessionEmail, expiresAt: "2027-01-01T00:00:00Z" }) : reply({ error: "expired" }, 401);
    if (url.pathname === "/site/v1/customer/gift-cards") return emailLinkSession ? reply({ giftCards: [] }) : reply({ error: "link required" }, 403);
    return reply({ error: "unexpected" }, 404);
  };
  return { calls, handler };
}

/** @type {any[]} */
const emails = [];
/** @type {any[]} Emails to staff (store@), kept apart from customer emails. */
const staffEmails = [];
const EMAIL = { send: async (message) => { (message.to === "store@newmovements.com" ? staffEmails : emails).push(message); return { messageId: `m${emails.length}` }; } };
const env = (db, extra = {}) => ({ DB: db, REAI_API_TOKEN: "test", REAI_SITE_TOKEN: "site-test", REAI_SITE_ID: "site-1", RECYCLING_COLLECTION_ID: "shoes", ANTHROPIC_API_KEY: "test", EMAIL, RECYCLING_LABEL_RETRY_MS: 0, ...extra });

test("validation normalizes the form and rejects bad input", () => {
  const { value } = validateSubmission(validBody(2));
  assert.equal(value.customerEmail, "kari@example.com");
  assert.equal(value.phone, "+4791234567");
  assert.equal(value.countryCode, "NO");
  assert.equal(value.pairs.length, 2);
  assert.equal(value.pairs[0].referenceImage, "https://cdn.shopify.com/a.jpg");
  assert.equal(validateSubmission({ ...validBody(), phone: "912 34 567" }).value.phone, "+4791234567");
  assert.equal(validateSubmission({ ...validBody(), phone: "0047 912 34 567" }).value.phone, "+4791234567");
  assert.equal(validateSubmission({ ...validBody(), countryCode: "SE", phone: "070-123 45 67" }).value.phone, "+46701234567");
  assert.equal(validateSubmission({ ...validBody(), countryCode: "BR", phone: "11 91234 5678" }).error, "invalid_phone");
  assert.equal(validateSubmission({ ...validBody(), phone: "12" }).error, "invalid_phone");
  assert.equal(validateSubmission({ ...validBody(), consent: false }).error, "missing_consent");
  assert.equal(validateSubmission(validBody(6)).error, "invalid_pairs");
  assert.equal(validateSubmission({ ...validBody(), pairs: [{ model: "X", photoBase64: PHOTO, photoMime: "image/gif" }] }).error, "invalid_photo");
  assert.equal(validateSubmission({ ...validBody(), pairs: [{ model: "X", photoBase64: PHOTO, photoMime: "image/jpeg", referenceImage: "https://evil.example/a.jpg" }] }).value.pairs[0].referenceImage, null);
});

test("20 % per pair, capped at 100 %", () => {
  assert.deepEqual([1, 2, 3, 5, 6].map(recyclingPercentage), [20, 40, 60, 100, 100]);
});

test("the code is stable per submission", async () => {
  const code = await recyclingCodeFor("abc");
  assert.match(code, /^PANT-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.equal(code, await recyclingCodeFor("abc"));
  assert.notEqual(code, await recyclingCodeFor("abd"));
});

test("AI verdicts: approved, rejected, uncertain and failures", async () => {
  const { value } = validateSubmission(validBody(2));
  const run = (reply) => checkPhotos({ ANTHROPIC_API_KEY: "k" }, value.pairs, { fetch: async () => reply });
  assert.equal((await run(anthropicReply(["new_movements", "new_movements"]))).verdict, "approved");
  assert.equal((await run(anthropicReply(["new_movements", "not_new_movements"]))).verdict, "rejected");
  assert.equal((await run(anthropicReply(["new_movements", "uncertain"]))).verdict, "uncertain");
  assert.equal((await run(new Response(JSON.stringify({ stop_reason: "refusal", content: [] })))).verdict, "uncertain");
  assert.equal((await run(new Response("nope", { status: 400 }))).verdict, "uncertain");
  assert.equal((await checkPhotos({}, value.pairs)).verdict, "uncertain");
});

test("full flow: register, label, scan, code", async (t) => {
  const db = d1();
  emails.length = 0;
  staffEmails.length = 0;
  const reai = fakeReai();
  t.mock.method(globalThis, "fetch", reai.handler);
  const request = new Request("https://newmovements.com/reai/recycling", {
    method: "POST",
    headers: { Origin: "https://newmovements.com", "Content-Type": "application/json" },
    body: JSON.stringify(validBody(2)),
  });
  const response = await handleRecyclingRequest(request, env(db));
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(created.stage, "label");
  assert.equal(created.labelPrintCode, "70712345678");
  assert.equal(created.percentage, 40);
  assert.equal(created.discountCode, null, "no code before the parcel is scanned");

  assert.ok(!reai.calls.some((call) => call.path.startsWith("/api/orders")), "no order in ReAI");
  // A customer record, so the email sign-in link on the customer page works for this person.
  const customer = reai.calls.find((call) => call.path === "/api/customers" && call.method === "POST")?.body;
  assert.equal(customer?.email, "kari@example.com");
  assert.equal(customer?.privateContact, true);
  assert.equal(customer?.name, "Kari Nordmann");
  const shipment = reai.calls.find((call) => call.path === "/api/shipments/returns").body;
  assert.equal(shipment.sender.phone, "+4791234567");
  assert.match(shipment.reference, /^RECYCLE-RCY-/);
  assert.equal(shipment.parcel.weightGrams, 2100);
  assert.equal(shipment.items, undefined, "no customs items inside Norway");
  assert.equal(emails.length, 1, "label email");
  assert.equal(emails[0].to, "kari@example.com");
  assert.match(emails[0].text, /70712345678/);
  assert.match(emails[0].text, /pages\/recycle\/status#id=/);
  // Staff hear about every new case, with a link straight to it in admin.
  assert.equal(staffEmails.length, 1);
  assert.match(staffEmails[0].subject, /^Ny resirkulering: RCY-\d{4}-\w+ – Kari Nordmann, 2 par$/);
  assert.match(staffEmails[0].text, /kunden har fått returlappen/);
  assert.match(staffEmails[0].text, /https:\/\/newmovements.com\/admin\?q=RCY-/);
  assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM recycling_photos").get().n, 2);

  const statusRequest = (key) => new Request("https://newmovements.com/reai/recycling/status", {
    method: "POST",
    headers: { Origin: "https://newmovements.com" },
    body: JSON.stringify({ id: created.id, key }),
  });
  assert.equal((await handleRecyclingRequest(statusRequest("wrong"), env(db))).status, 404);

  const summary = await runRecyclingSchedule(env(db));
  assert.equal(summary.scanned, 1);
  const discount = reai.calls.find((call) => call.path.endsWith("/commerce/discounts")).body;
  assert.equal(discount.percentage, 40);
  assert.equal(discount.maxUses, 1);
  assert.equal(discount.collectionId, "shoes");
  const status = await (await handleRecyclingRequest(statusRequest(created.key), env(db))).json();
  assert.equal(status.stage, "scanned");
  assert.ok(status.parcelScannedAt, "the status page can say when the parcel was handed in");
  assert.equal(status.parcelReceived, false, "in transit, not yet with us");
  assert.equal(emails.length, 2, "code email after scan");
  assert.match(emails[1].text, new RegExp(status.discountCode));
  await runRecyclingSchedule(env(db));
  assert.equal(emails.length, 2, "each email is sent once");
  assert.equal(status.discountCode, await recyclingCodeFor(created.id));

  // The customer page: cases for the email the ReAI session has verified, with live code status.
  const mine = (cookie) => handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling/mine", { headers: cookie ? { Cookie: `reai-customer-session=${cookie}` } : {} }), env(db));
  assert.equal((await mine(null)).status, 401);
  assert.equal((await mine("expired")).status, 401);
  const page = await (await mine("good")).json();
  assert.equal(page.cases.length, 1);
  assert.equal(page.cases[0].discountCode, status.discountCode);
  assert.equal(page.cases[0].codeState, "unused");
  assert.deepEqual(page.cases[0].models, ["Allrounder", "Raw Loafer Suede"]);
  assert.match(page.cases[0].statusHash, new RegExp(`^#id=${created.id}&key=${created.key}$`));
});

test("the customer page shows codes only to email-link sessions and only the signed-in customer's cases", async (t) => {
  const db = d1();
  const reaiUsed = fakeReai({ discountStatus: "used_up" });
  t.mock.method(globalThis, "fetch", reaiUsed.handler);
  const request = new Request("https://newmovements.com/reai/recycling", {
    method: "POST",
    headers: { Origin: "https://newmovements.com", "Content-Type": "application/json" },
    body: JSON.stringify(validBody(1)),
  });
  await handleRecyclingRequest(request, env(db));
  await runRecyclingSchedule(env(db));
  const mine = () => handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling/mine", { headers: { Cookie: "reai-customer-session=good" } }), env(db));
  const used = await (await mine()).json();
  assert.equal(used.cases[0].codeState, "used");

  t.mock.method(globalThis, "fetch", fakeReai({ emailLinkSession: false }).handler);
  assert.equal((await mine()).status, 403, "an order-number session does not see codes");

  t.mock.method(globalThis, "fetch", fakeReai({ sessionEmail: "someone.else@example.com" }).handler);
  assert.deepEqual((await (await mine()).json()).cases, [], "another customer's cases stay hidden");
});

test("an existing ReAI customer is not created twice", async (t) => {
  const db = d1();
  const reai = fakeReai({ existingCustomer: true });
  t.mock.method(globalThis, "fetch", reai.handler);
  await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling", {
    method: "POST",
    headers: { Origin: "https://newmovements.com", "Content-Type": "application/json" },
    body: JSON.stringify(validBody(1)),
  }), env(db));
  assert.ok(reai.calls.some((call) => call.path === "/api/customers" && call.method === "GET" && /email=kari%40example.com/.test(call.query)));
  assert.ok(!reai.calls.some((call) => call.path === "/api/customers" && call.method === "POST"));
});

test("abroad: DHL with a nominal customs value; unscanned labels expire", async (t) => {
  const db = d1();
  const reai = fakeReai({ trackingStatus: "information_received" });
  t.mock.method(globalThis, "fetch", reai.handler);
  const body = { ...validBody(1), countryCode: "SG", phone: "+6591234567", postalCode: "018956", city: "Singapore" };
  const response = await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling", { method: "POST", headers: { Origin: "https://newmovements.com" }, body: JSON.stringify(body) }), env(db));
  const created = await response.json();
  assert.equal(created.carrier, "DHL");
  assert.equal(created.customsInvoiceAvailable, true);
  const item = reai.calls.find((call) => call.path === "/api/shipments/returns").body.items[0];
  assert.equal(item.hsCode, "640419");
  assert.equal(item.unitValueExcludingVat, 50);
  assert.equal(item.currencyCode, "NOK");

  // Seven days before the deadline, an unscanned parcel gets one reminder.
  const reminders = () => emails.filter((email) => /^Påminnelse: lever skoene innen /.test(email.subject));
  const before = reminders().length;
  db.sqlite.prepare("UPDATE recycling_submissions SET scan_deadline_at = ?").run(new Date(Date.now() + 10 * 86_400_000).toISOString());
  assert.equal((await runRecyclingSchedule(env(db))).reminded, 0, "not yet: more than 7 days left");
  db.sqlite.prepare("UPDATE recycling_submissions SET scan_deadline_at = ?").run(new Date(Date.now() + 5 * 86_400_000).toISOString());
  assert.equal((await runRecyclingSchedule(env(db))).reminded, 1);
  assert.equal(reminders().length, before + 1);
  assert.match(reminders().at(-1).text, /Den gratis returlappen din gjelder til .* personlig kode på 20 % rabatt på sko/);
  assert.match(reminders().at(-1).text, /Returlappen ligger på resirkuleringssiden din/);
  assert.equal((await runRecyclingSchedule(env(db))).reminded, 0, "only one reminder");

  db.sqlite.prepare("UPDATE recycling_submissions SET scan_deadline_at = '2000-01-01T00:00:00Z'").run();
  const summary = await runRecyclingSchedule(env(db));
  assert.equal(summary.expired, 1);
  assert.equal(db.sqlite.prepare("SELECT status FROM recycling_submissions").get().status, "expired");
  assert.ok(!reai.calls.some((call) => call.path.endsWith("/commerce/discounts")), "no code for an expired label");
});

test("uncertain photos wait for review; a missing ReAI token keeps the case open", async (t) => {
  const db = d1();
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    if (url.hostname === "api.anthropic.com") return anthropicReply(["uncertain"]);
    return new Response("{}", { status: 404 });
  });
  const response = await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling", { method: "POST", headers: { Origin: "https://newmovements.com" }, body: JSON.stringify(validBody(1)) }), env(db));
  const created = await response.json();
  assert.equal(created.stage, "review");
  const result = await issueReturnLabel(env(db, { REAI_API_TOKEN: "" }), db, created.id);
  assert.equal(result.ok, false);
  assert.match(db.sqlite.prepare("SELECT label_error FROM recycling_submissions").get().label_error, /REAI_API_TOKEN/);
});

test("emails follow the shopper's language and escape HTML", () => {
  const row = { id: "abc", access_key: "k", locale: "de", customer_name: "Max <b>M</b>", reference: "RCY-2026-X", pair_count: 2, label_print_code: null, customs_invoice_available: 1, scan_deadline_at: "2027-01-11T00:00:00Z" };
  const label = recyclingEmail(row, "label");
  assert.match(label.subject, /Rücksendeetikett/);
  assert.match(label.text, /Zollrechnung/);
  assert.match(label.text, /https:\/\/newmovements.com\/de\/pages\/recycle\/status#id=abc&key=k/);
  assert.ok(!label.html.includes("<b>M</b>"));
  const code = recyclingEmail({ ...row, locale: "nb-NO", discount_code: "PANT-AAAA-BBBB", discount_percentage: 40, discount_expires_at: "2028-12-12T00:00:00Z" }, "code");
  assert.match(code.subject, /40 %/);
  assert.match(code.text, /PANT-AAAA-BBBB/);
  // The code email leads with shopping; the link carries the code for checkout.
  assert.match(code.html, /<a href="https:\/\/newmovements.com\/nb\/collections\/all\?code=PANT-AAAA-BBBB" style="[^"]*background:#111[^"]*">Se sko med koden din<\/a>/);
  assert.match(code.text, /Koden legges til i kassen/);
  assert.ok(!label.html.includes("collections/all?code="));
});

test("cross-site posts are refused", async () => {
  const response = await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling", { method: "POST", headers: { Origin: "https://evil.example" }, body: "{}" }), {});
  assert.equal(response.status, 403);
});

test("Norwegian address suggestions come from Kartverket, with tidy town names", async () => {
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ adresser: [
      { adressetekst: "Hjørungveien 5A", postnummer: "0375", poststed: "OSLO" },
      { adressetekst: "Hjørungveien 5A", postnummer: "0375", poststed: "OSLO" },
      { adressetekst: "Storgata 1", postnummer: "2390", poststed: "MOELV" },
    ] }), { headers: { "Content-Type": "application/json" } });
  };
  const rows = await addressSuggestions(new URL("https://x.test/reai/recycling/address?q=Hj%C3%B8rungveien%205"), fakeFetch);
  assert.deepEqual(rows, [
    { streetAddress: "Hjørungveien 5A", postalCode: "0375", city: "Oslo" },
    { streetAddress: "Storgata 1", postalCode: "2390", city: "Moelv" },
  ]);
  assert.match(calls[0], /^https:\/\/ws\.geonorge\.no\/adresser\/v1\/sok\?sok=/);
  await addressSuggestions(new URL("https://x.test/reai/recycling/address?postalCode=0375"), fakeFetch);
  assert.match(calls[1], /postnummer=0375/);
  assert.deepEqual(await addressSuggestions(new URL("https://x.test/reai/recycling/address?q=ab"), fakeFetch), []);
  assert.equal(calls.length, 2);
});

test("a label that fails because the carrier does not answer is retried, and staff are told when we give up", async (t) => {
  const db = d1();
  emails.length = 0;
  staffEmails.length = 0;
  let failNext = 2;
  const reai = fakeReai();
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    if (url.pathname === "/api/shipments/returns" && failNext > 0) {
      failNext--;
      return new Response(JSON.stringify({ detail: "Kunne ikke nå transportørens pristjeneste. Prøv igjen." }), { status: 400, headers: { "Content-Type": "application/json" } });
    }
    return reai.handler(input, init);
  });
  const response = await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling", { method: "POST", headers: { Origin: "https://newmovements.com" }, body: JSON.stringify(validBody(1)) }), env(db));
  const created = await response.json();
  // Both attempts in the request failed: the case waits, staff know the system will try again.
  assert.equal(created.stage, "review");
  assert.match(staffEmails[0].text, /Systemet prøver igjen av seg selv/);
  // The scheduled job books it on the next run.
  const summary = await runRecyclingSchedule(env(db));
  assert.equal(summary.labelsRetried, 1);
  assert.equal(db.sqlite.prepare("SELECT status FROM recycling_submissions").get().status, "label_issued");
  assert.equal(emails.length, 1, "label email after the retry");

  // A label that keeps failing stops after LABEL_MAX_FAILURES, with one email to staff.
  db.sqlite.prepare("UPDATE recycling_submissions SET status = 'photo_verified', reai_shipment_id = NULL, label_error = 'HTTP 503'").run();
  failNext = 100;
  for (let run = 0; run < 4; run++) await runRecyclingSchedule(env(db));
  const failures = db.sqlite.prepare("SELECT COUNT(*) AS n FROM recycling_events WHERE event_type = 'label_failed'").get().n;
  assert.equal(failures, 4);
  const alerts = staffEmails.filter((email) => /^Returlappen feiler/.test(email.subject));
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].text, /feilet 4 ganger/);
});

test("store drop-off: received at once, code on email, customer in ReAI without the store's address; used in store shows as used", async (t) => {
  const db = d1();
  emails.length = 0;
  const reai = fakeReai();
  t.mock.method(globalThis, "fetch", reai.handler);
  const missing = await createStoreDropoff(env(db), db, { customerName: "Ola", customerEmail: "ola@example", models: ["Zen"] }, "staff");
  assert.equal(missing.ok, false);
  const result = await createStoreDropoff(env(db), db, { customerName: "Ola Nordmann", customerEmail: "Ola@Example.com", locale: "nb-NO", models: ["Zen", "", "Allrounder"] }, "staff");
  assert.equal(result.ok, true);
  assert.equal(result.codeError, null);
  const row = db.sqlite.prepare("SELECT * FROM recycling_submissions WHERE id = ?").get(result.id);
  assert.equal(row.status, "received");
  assert.equal(row.carrier, "STORE");
  assert.equal(row.pair_count, 2);
  assert.equal(row.discount_percentage, 40);
  assert.ok(!reai.calls.some((call) => call.path === "/api/shipments/returns"), "no return label");
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, "ola@example.com");
  assert.match(emails[0].text, /leverte skoene i butikken/);
  assert.match(emails[0].text, new RegExp(row.discount_code));
  const customer = reai.calls.find((call) => call.path === "/api/customers" && call.method === "POST").body;
  assert.equal(customer.addressPart1, undefined, "the store's address is not the customer's");

  db.sqlite.prepare("INSERT INTO recycling_events (submission_id, event_type, actor) VALUES (?, 'code_used_in_store', 'staff')").run(result.id);
  t.mock.method(globalThis, "fetch", fakeReai({ sessionEmail: "ola@example.com" }).handler);
  const page = await (await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling/mine", { headers: { Cookie: "reai-customer-session=good" } }), env(db))).json();
  assert.equal(page.cases[0].codeState, "used");
  assert.equal(page.cases[0].parcelReceived, true);
});
