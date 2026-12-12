# New Movements storefront

This repository owns the independently deployable `newmovements`
Cloudflare Worker.

## Repository contract

- Keep the Site credential server-side in the Worker secret
  `REAI_SITE_TOKEN`. Never commit it or expose it to browser JavaScript.
- Use `packages/reai-cloudflare-storefront/` for authentication, API proxying,
  checkout validation, caching, and common security headers.
- Send Site API requests through `reai/client/`; do not handwrite
  `/site/v1/` requests elsewhere.
- Keep brand rendering, content, behavior, styling, and configuration under
  `sites/newmovements/`.
- Products, collections, variants, prices, availability, descriptions, images,
  and checkout come from the ReAI Site API. Do not add Shopify or a committed
  catalog as a second source of truth.
- Render API image alt text, intrinsic dimensions, and width-based renditions.
- Preserve semantic HTML, keyboard operation, visible focus, reduced-motion
  support, and useful metadata.
- Checks and isolated PR previews run only when explicitly dispatched.
  Deploy reviewed `main` locally after running the checks. See README.md
  for the contributor workflow and the local deployment commands.

## Bot protection

Signup forms email whatever address is typed, so bots use them for subscription
bombing, which damages the shared Bud sending reputation. Newsletter and stock forms
carry `data-turnstile` with the public site key (`storefront.mjs`); `store.js` loads
the Turnstile widget on first focus and sends a single-use token. The Worker verifies it
when the secret `TURNSTILE_SECRET_KEY` is set (widget "New Movements newsletter and
stock forms" in the merchant Cloudflare account). Keep every new email-sending form
behind the same check.

## Brand constraints

- New Movements is an Oslo footwear brand focused on unisex, repairable, and
  recyclable shoes.
- Preserve the restrained black-and-white editorial character, generous
  product photography, and unisex positioning of `https://newmovements.com`.
- Preserve Shopify-compatible public routes for products, collections, cart,
  search, pages, and policies.
- Cart state is browser-local. Checkout posts opaque Site API variant IDs and
  quantities to `/reai/checkout/start` and opens merchant-domain contact and delivery before ReAI summary/payment.

## Development

Use Node 26 and npm 11.19 or newer:

```sh
npm ci
cp sites/newmovements/.dev.vars.example sites/newmovements/.dev.vars
npm run dev
```

Open the local URL printed by Wrangler. Keep `REAI_SITE_TOKEN` in
`sites/newmovements/.dev.vars`; it is ignored by Git and must never be exposed
to browser JavaScript.

## Validation and deployment

```sh
npm run check
npm run deploy
```

Only run `npm run secret` when initially configuring or intentionally rotating the
Site credential; normal deployments retain the existing secret.

Production deployment runs via manual `workflow_dispatch` on `main` through
`.github/workflows/deploy.yml` or locally via `npm run deploy` (see Manual GitHub Actions
and Direct Cloudflare commands below). Build/check jobs receive no deployment credentials;
only the deployment job reads the `production` environment's scoped Cloudflare
token. That environment permits only `main`. `npm run build:production` prepares a
compiled bundle, static assets and configuration without build hooks for that job.
Product data continues to be managed and published through ReAI; this repository
does not contain a second catalog or Shopify runtime client.

## Working here

This repository works independently of the customer-sites hub. Operators
keep its primary checkout on main and develop in dedicated worktrees under
~/.r-worktrees. Use pull requests and squash merges. A hub commit records a
reviewed child revision; editing or deploying this site does not deploy siblings.
Keep credentials out of Git, documentation and browser code. Client access is
repository-specific; the hub never grants access to its submodules.

## Countries and currencies

Delivery countries are discovered from the ReAI Site markets. Several countries can
share a market and price list; New Movements keeps one ReAI-managed price list per currency.
The header searches country names, ISO country codes and currency codes, with a native
select fallback. The HttpOnly preference retains both market and country, and the
Worker passes the validated country to checkout. Never infer the delivery country
from currency alone or generate exchange-rate prices in browser code.

## Manual GitHub Actions

Checks, deployment and PR previews run only when explicitly dispatched. Pushes,
pull requests and merges do not start workflows. Use the repository's local check,
deployment and preview commands for normal work. A manual PR preview must be
dispatched again after changes, and after closing a PR to remove it. Preview
credentials stay in the trusted controller; previews remain read-only and noindex.

## Direct Cloudflare commands

These commands run from this repository and do not use GitHub Actions. Install
with npm ci first. Authenticate using npm exec --yes --package=wrangler@4.171.0
-- wrangler login, or your CLOUDFLARE_API_TOKEN. Select the account with
CLOUDFLARE_ACCOUNT_ID. Existing Worker secrets and domain configuration are retained.

```sh
npm run deploy:local -- --dry-run
npm run deploy:local
npm run preview:deploy -- design
npm run preview:remove -- design
```

Deployment and preview creation run the relevant existing checks. --dry-run builds
without publishing. Multi-site repositories require a site name; available names
are in tools/worker-sites.json. Previews use a separate local- namespace, block
writes and carry noindex. Removing one leaves independently dispatched PR previews intact.

Catalog previews additionally need a PREVIEW Site credential with only site:read,
commerce:catalog:read and commerce:availability:read. Set
REAI_PREVIEW_CREDENTIAL_FILE to a token file outside Git, or provide
REAI_PREVIEW_CREDENTIAL in your local environment. Never use the live Site token
for a preview or commit a credential. Obtain the read-only credential through
ReAI Site credential management.

## Merchant-domain checkout

New Movements opts in with merchantCheckoutPath=/checkout. The shared Worker and typed Site client own the private proxy; the Site token stays server-side. Contact, address, delivery and discount edits are saved in ReAI with optimistic revision checks. Cross-market country changes create a new currency quote and retire the old draft. Background preparation is unpayable and holds no stock; ReAI validates and reserves only on payment submission. The complete hosted checkout remains the shared default for other storefronts. Checkout HTML/API are no-store, noindex and no-referrer; never log their personal data. Confirmation checks fulfillment before removing purchased cart quantities, once per checkout. No implicit newsletter consent.

## Analytics and flow configuration

The shared browser analytics module records page/product views, cart quantity
changes and checkout views through the private Worker proxy. It respects GPC/DNT,
uses short-lived sessionStorage IDs, strips URL queries, batches at most 25 events
and reuses event IDs on retries. The live Site credential needs
commerce:analytics:write; add it through credential scope PATCH, without rotation.
Rate limit analytics independently from commerce writes. Asset build rewrites
hashed module imports so changes invalidate parent scripts automatically.

Flow content and delivery destination rules live in ReAI, not a duplicated Worker
catalog. New Movements uses welcome/story/materials/community, checkout recovery,
exact-size restock, purchase care/reviews/recycling and annual winback. The welcome
5% offer uses existing CC; no automatic code creation. Sunset is deliberately not
ported. Anonymous analytics do not send browsing/cart recovery emails.

Dynamic Bring/Posten/PostNord booking remains Norway-only. All supported international markets, including Sweden and Denmark, expose fixed DHL
Express alternatives with country restrictions and carrier branding from the Site
API. This is merchant-fulfilled shipping, not new automatic international DHL
booking or Webshipper carrier quotes. Configure the actual customer delivery price
and thresholds separately; do not invent prices from carrier names.

## Internal admin, D1 database, and ReAI Public API

The Worker exposes an internal, password-protected `/admin` workspace and `/admin/api/*` JSON API (`sites/newmovements/admin.mjs`), completely isolated from storefront shopper traffic (`Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, strict CSP, `Disallow: /admin` in `robots.txt`).

- **Cloudflare D1 (`DB` binding → `newmovements-app`)**: stores merchant-owned workflow data such as recycling submissions, compressed photos, discount-code links, tracking/scan deadlines, and audit events. Migrations live in `sites/newmovements/migrations/` (`npm run db:migrate:local` / `npm run db:migrate:remote`).
- **ReAI Public API (`REAI_API_TOKEN` secret + `REAI_API_BASE_URL` / `REAI_SITE_ID` vars)**: server-side only via `ReaiPublicApiClient` (`reai/sdk/worker/public-api.mjs`). Used for merchant operations such as creating/disabling unique discount codes (`/api/sites/{siteId}/commerce/discounts`) and future shipment/order automation. Never expose `REAI_API_TOKEN` to browser code or use it on unauthenticated storefront endpoints without server-side validation and rate limiting.
- **Access control (`ADMIN_TOKEN` secret)**: `/admin` and `/admin/api/*` fail closed (`503`) unless `ADMIN_TOKEN` is configured. Browser users sign in via `/admin/login` (HMAC-signed `HttpOnly` cookie with same-origin CSRF checks); scripts and coding agents (Codex/Claude) can call `/admin/api/*` with `Authorization: Bearer <ADMIN_TOKEN>`.
- Configure secrets with `npm run secret:admin` and `npm run secret:public-api`.

### Self-service recycling (`recycling.mjs`, `recycle-page.mjs`, `public/assets/recycle.js`)

- `/pages/recycle/register` posts to `POST /reai/recycling` (same-origin, Turnstile action `recycle`, `NEWSLETTER_RATE_LIMIT`). One submission covers 1-5 pairs with one photo each.
- Photo check: Claude (`claude-opus-5-5`) via plain `fetch` (no runtime dependencies), secret `ANTHROPIC_API_KEY`. Approved → return label at once; uncertain → waits in `/admin`; clearly not New Movements → rejected. Without the key every case waits for review.
- Return label: a standalone ReAI return shipment, `POST /api/shipments/returns` (no customer or order). Outside Norway the request carries customs items ("Used footwear for recycling", HS 640419, 50 NOK per pair) for DHL. The ReAI key needs `tenant_shipping_write`.
- Customer emails (label, then code after scan) go out through Cloudflare Email Sending, binding `EMAIL`, from `store@newmovements.com` (override with `RECYCLING_EMAIL_FROM`). The domain must be onboarded to Email Sending in Cloudflare; without the binding the emails are skipped and the status page remains.
- Cron `17 */3 * * *` (`scheduled` in `worker.js`) refreshes tracking. The discount code (`PANT-XXXX-XXXX`, 20 % per pair up to 100 %, `RECYCLING_COLLECTION_ID` = footwear, `maxUses 1`, 24 months) is created only after the carrier scans the parcel. Labels expire after 30 days unscanned; photos are deleted 90 days after a case closes.
- Customers follow the case at `/pages/recycle/status#id=…&key=…` (noindex; the key is stored only as a SHA-256 hash).

## Worker account and CPU budget

Production uses one full storefront Worker in the New Movements Cloudflare
account (`7ff7737df4a569ad04e6c7c91b607582`), which must have Workers Paid enabled.
The Free plan's 10 ms CPU budget cannot reliably render the live catalog.
`limits.cpu_ms` is 1,000 ms, providing headroom for cold catalog rendering while
remaining bounded. Normal rendering is substantially below this ceiling.
`npm run deploy` explicitly selects the merchant account so an operator's shared
CLOUDFLARE_ACCOUNT_ID cannot deploy into the Respiro account by mistake.
No cross-account relay or forwarding secret is required. Do not add one back.

