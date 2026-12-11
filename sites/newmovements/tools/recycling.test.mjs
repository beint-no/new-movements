// Self-service recycling: validation, AI verdicts, return label, tracking and the discount code.
// D1 is emulated with node:sqlite and both migrations; ReAI and Anthropic are stubbed with fetch.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import {
  checkPhotos,
  handleRecyclingRequest,
  issueReturnLabel,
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
function fakeReai({ trackingStatus = "in_transit" } = {}) {
  const calls = [];
  const handler = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method: init.method || "GET", path: url.pathname, query: url.search, body });
    const reply = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
    if (url.hostname === "api.anthropic.com") return anthropicReply(body.messages[0].content.filter((block) => block.type === "image" && block.source.type === "base64").map(() => "new_movements"));
    if (url.pathname === "/api/customers" && init.method === "GET") return reply({ items: [] });
    if (url.pathname === "/api/customers") return reply({ id: 501 }, 201);
    if (url.pathname === "/api/orders") return reply({ id: 9001 }, 201);
    if (url.pathname === "/api/orders/9001/return-shipments") return reply({ id: 77, status: "booked", carrierCode: body.customsGoodsValue ? "DHL" : "POSTNORD", returnLabelFormat: body.customsGoodsValue ? "pdf" : "qr", labelPrintCode: body.customsGoodsValue ? null : "70712345678", customsInvoiceAvailable: Boolean(body.customsGoodsValue), providerShipmentId: "TRACK1" }, 201);
    if (url.pathname === "/api/shipments/77/tracking/refresh") return reply({ id: 77, tracking: { status: trackingStatus, carrierUpdatedAt: "2026-12-12T10:00:00Z" } });
    if (url.pathname.endsWith("/commerce/discounts") && init.method === "POST") return reply({ id: "disc-1", code: body.code, endsAt: body.endsAt }, 201);
    return reply({ error: "unexpected" }, 404);
  };
  return { calls, handler };
}

const env = (db, extra = {}) => ({ DB: db, REAI_API_TOKEN: "test", REAI_SITE_ID: "site-1", RECYCLING_VARIANT_ID: "123", RECYCLING_COLLECTION_ID: "shoes", ANTHROPIC_API_KEY: "test", ...extra });

test("validation normalizes the form and rejects bad input", () => {
  const { value } = validateSubmission(validBody(2));
  assert.equal(value.customerEmail, "kari@example.com");
  assert.equal(value.phone, "+4791234567");
  assert.equal(value.countryCode, "NO");
  assert.equal(value.pairs.length, 2);
  assert.equal(value.pairs[0].referenceImage, "https://cdn.shopify.com/a.jpg");
  assert.equal(validateSubmission({ ...validBody(), phone: "91234567" }).error, "invalid_phone");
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

  const order = reai.calls.find((call) => call.path === "/api/orders").body;
  assert.equal(order.orderLines[0].quantity, 2);
  assert.equal(order.orderLines[0].discount, 100);
  assert.equal(order.orderLines[0].variantId, 123);
  const shipment = reai.calls.find((call) => call.path.endsWith("/return-shipments")).body;
  assert.equal(shipment.customsGoodsValue, undefined, "no customs value inside Norway");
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
  assert.equal(status.discountCode, await recyclingCodeFor(created.id));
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
  assert.equal(reai.calls.find((call) => call.path.endsWith("/return-shipments")).body.customsGoodsValue, 50);

  db.sqlite.prepare("UPDATE recycling_submissions SET scan_deadline_at = '2000-01-01T00:00:00Z'").run();
  const summary = await runRecyclingSchedule(env(db));
  assert.equal(summary.expired, 1);
  assert.equal(db.sqlite.prepare("SELECT status FROM recycling_submissions").get().status, "expired");
  assert.ok(!reai.calls.some((call) => call.path.endsWith("/commerce/discounts")), "no code for an expired label");
});

test("uncertain photos wait for review; a missing variant keeps the case open", async (t) => {
  const db = d1();
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    if (url.hostname === "api.anthropic.com") return anthropicReply(["uncertain"]);
    return new Response("{}", { status: 404 });
  });
  const response = await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling", { method: "POST", headers: { Origin: "https://newmovements.com" }, body: JSON.stringify(validBody(1)) }), env(db, { RECYCLING_VARIANT_ID: "" }));
  const created = await response.json();
  assert.equal(created.stage, "review");
  const result = await issueReturnLabel(env(db, { RECYCLING_VARIANT_ID: "" }), db, created.id);
  assert.equal(result.ok, false);
  assert.match(db.sqlite.prepare("SELECT label_error FROM recycling_submissions").get().label_error, /RECYCLING_VARIANT_ID/);
});

test("cross-site posts are refused", async () => {
  const response = await handleRecyclingRequest(new Request("https://newmovements.com/reai/recycling", { method: "POST", headers: { Origin: "https://evil.example" }, body: "{}" }), {});
  assert.equal(response.status, 403);
});
