// @ts-check

/** @typedef {import("./site-api.d.ts").paths} SiteApiPaths */
/** @typedef {import("./site-api.d.ts").operations} SiteApiOperations */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteDeliveryRes"]} SiteDelivery */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteStorefrontRes"]} SiteStorefront */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteCatalogRes"]} SiteCatalog */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteDeliveryProductDetailRes"]} SiteProduct */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteDeliveryCollectionsRes"]} SiteCollections */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteDeliveryCollectionDetailRes"]} SiteCollection */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteAvailabilityRes"]} SiteAvailability */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteAvailabilitiesRes"]} SiteAvailabilities */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteCheckoutSessionReq"]} SiteCheckoutSessionRequest */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteCheckoutSessionRes"]} SiteCheckoutSession */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteNewsletterSubscriptionReq"]} SiteNewsletterSubscriptionRequest */
/** @typedef {import("./site-api.d.ts").components["schemas"]["SiteNewsletterSubscriptionRes"]} SiteNewsletterSubscription */
/** @typedef {{ market: string, locale: string }} DeliveryContext */
/** @typedef {{ baseUrl?: string, token: string, fetch?: typeof globalThis.fetch }} SiteApiClientOptions */

/** @type {keyof SiteApiPaths} */
const SITE_PATH = "/site/v1/site";
/** @type {keyof SiteApiPaths} */
const ANALYTICS_PATH = "/site/v1/analytics/events";
/** @type {keyof SiteApiPaths} */
const NEWSLETTER_PATH = "/site/v1/newsletter/subscriptions";
/** @type {keyof SiteApiPaths} */
const STOCK_SUBSCRIPTION_PATH = "/site/v1/commerce/stock-subscriptions";
/** @type {keyof SiteApiPaths} */
const STOREFRONT_PATH = "/site/v1/commerce/storefront";
/** @type {keyof SiteApiPaths} */
const CATALOG_PATH = "/site/v1/commerce/catalog";
/** @type {keyof SiteApiPaths} */
const PRODUCT_PATH = "/site/v1/commerce/products/{handle}";
/** @type {keyof SiteApiPaths} */
const COLLECTIONS_PATH = "/site/v1/commerce/collections";
/** @type {keyof SiteApiPaths} */
const COLLECTION_PATH = "/site/v1/commerce/collections/{handle}";
/** @type {keyof SiteApiPaths} */
const AVAILABILITIES_PATH = "/site/v1/commerce/availability";
/** @type {keyof SiteApiPaths} */
const AVAILABILITY_PATH = "/site/v1/commerce/availability/{variantId}";
/** @type {keyof SiteApiPaths} */
const CHECKOUT_PATH = "/site/v1/commerce/checkout-sessions";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_SESSIONS_PATH = "/site/v1/customer/sessions";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_LOGIN_LINKS_PATH = "/site/v1/customer/login-links";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_SESSION_LINK_PATH = "/site/v1/customer/sessions/link";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_SESSION_PATH = "/site/v1/customer/session";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_ORDERS_PATH = "/site/v1/customer/orders";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_GIFT_CARDS_PATH = "/site/v1/customer/gift-cards";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_GIFT_CARD_DELIVERIES_PATH = "/site/v1/customer/gift-card-deliveries";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_RETURNS_PATH = "/site/v1/customer/returns";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_RETURN_PATH = "/site/v1/customer/returns/{returnId}";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_RETURN_LABEL_PATH = "/site/v1/customer/returns/{returnId}/label";
/** @type {keyof SiteApiPaths} */
const CUSTOMER_RETURN_CUSTOMS_INVOICE_PATH = "/site/v1/customer/returns/{returnId}/customs-invoice";

/**
 * @param {string} template
 * @param {Record<string, string>} parameters
 */
function expandPath(template, parameters) {
  return Object.entries(parameters).reduce(
    (path, [name, value]) => path.replace(`{${name}}`, encodeURIComponent(value)),
    template,
  );
}

/**
 * @template T
 */
export class SiteApiResponse {
  /**
   * @param {Response} response
   */
  constructor(response) {
    this.response = response;
  }

  /** @type {Response} */
  response;

  /** @returns {Promise<T>} */
  json() {
    return /** @type {Promise<T>} */ (this.response.json());
  }
}

export class ReaiSiteClient {
  /**
   * @param {SiteApiClientOptions} options
   */
  constructor(options) {
    if (!options.token) throw new TypeError("token is required");
    this.#baseUrl = (options.baseUrl || "https://app.reai.no").replace(/\/$/, "");
    this.#token = String(options.token).trim();
    if (!this.#token) throw new TypeError("token is required");
    const fetchImpl = options.fetch || globalThis.fetch.bind(globalThis);
    this.#fetch = (input, init) => fetchImpl(input, init);
  }

  /** @type {string} */
  #baseUrl;
  /** @type {string} */
  #token;
  /** @type {typeof globalThis.fetch} */
  #fetch;

  /**
   * @param {string} pathname
   * @param {object | undefined} [query]
   * @param {RequestInit} [init]
   */
  async #request(pathname, query, init = {}) {
    const url = new URL(pathname, this.#baseUrl);
    for (const [name, rawValue] of Object.entries(query || {})) {
      if (rawValue == null) continue;
      const values = Array.isArray(rawValue) ? rawValue : [rawValue];
      for (const value of values) url.searchParams.append(name, String(value));
    }
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${this.#token}`);
    const signal = init.signal ?? AbortSignal.timeout(15_000);
    return this.#fetch(url.href, { ...init, headers, signal });
  }

  /** @param {import("./site-api.d.ts").components["schemas"]["SiteAnalyticsBatchDto"]} body */
  async analyticsEvents(body) {
    return new SiteApiResponse(await this.#request(ANALYTICS_PATH, undefined, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  }

  /** @param {import("./site-api.d.ts").components["schemas"]["SiteStockSubscriptionReq"]} body
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteStockSubscriptionRes"]>>} */
  async subscribeStock(body) {
    return new SiteApiResponse(await this.#request(STOCK_SUBSCRIPTION_PATH, undefined, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  }

  /**
   * @param {SiteNewsletterSubscriptionRequest} body
   * @returns {Promise<SiteApiResponse<SiteNewsletterSubscription>>}
   */
  async subscribeNewsletter(body) {
    return new SiteApiResponse(await this.#request(NEWSLETTER_PATH, undefined, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }));
  }

  /** @returns {Promise<SiteApiResponse<SiteDelivery>>} */
  async site() {
    return new SiteApiResponse(await this.#request(SITE_PATH));
  }

  /**
   * @param {DeliveryContext} context
   * @param {string | null} [ifNoneMatch]
   * @returns {Promise<SiteApiResponse<SiteStorefront>>}
   */
  async storefront(context, ifNoneMatch = null) {
    /** @type {SiteApiOperations["siteDeliveryApi_storefront"]["parameters"]["query"]} */
    const query = context;
    /** @type {NonNullable<SiteApiOperations["siteDeliveryApi_storefront"]["parameters"]["header"]>} */
    const operationHeaders = ifNoneMatch ? { "If-None-Match": ifNoneMatch } : {};
    const headers = new Headers();
    if (operationHeaders["If-None-Match"]) headers.set("If-None-Match", operationHeaders["If-None-Match"]);
    return new SiteApiResponse(await this.#request(STOREFRONT_PATH, query, { headers }));
  }

  /**
   * @param {DeliveryContext} context
   * @param {string | null} [ifNoneMatch]
   * @returns {Promise<SiteApiResponse<SiteCatalog>>}
   */
  async catalog(context, ifNoneMatch = null) {
    /** @type {SiteApiOperations["siteDeliveryApi_catalog"]["parameters"]["query"]} */
    const query = context;
    /** @type {NonNullable<SiteApiOperations["siteDeliveryApi_catalog"]["parameters"]["header"]>} */
    const operationHeaders = ifNoneMatch ? { "If-None-Match": ifNoneMatch } : {};
    const headers = new Headers();
    if (operationHeaders["If-None-Match"]) headers.set("If-None-Match", operationHeaders["If-None-Match"]);
    return new SiteApiResponse(await this.#request(CATALOG_PATH, query, { headers }));
  }

  /**
   * @param {string} handle
   * @param {DeliveryContext} context
   * @returns {Promise<SiteApiResponse<SiteProduct>>}
   */
  async product(handle, context) {
    /** @type {SiteApiOperations["siteDeliveryApi_product"]["parameters"]["path"]} */
    const path = { handle };
    /** @type {SiteApiOperations["siteDeliveryApi_product"]["parameters"]["query"]} */
    const query = context;
    return new SiteApiResponse(await this.#request(expandPath(PRODUCT_PATH, path), query));
  }

  /**
   * @param {DeliveryContext} context
   * @returns {Promise<SiteApiResponse<SiteCollections>>}
   */
  async collections(context) {
    /** @type {SiteApiOperations["siteDeliveryApi_collections"]["parameters"]["query"]} */
    const query = context;
    return new SiteApiResponse(await this.#request(COLLECTIONS_PATH, query));
  }

  /**
   * @param {string} handle
   * @param {DeliveryContext} context
   * @returns {Promise<SiteApiResponse<SiteCollection>>}
   */
  async collection(handle, context) {
    /** @type {SiteApiOperations["siteDeliveryApi_collection"]["parameters"]["path"]} */
    const path = { handle };
    /** @type {SiteApiOperations["siteDeliveryApi_collection"]["parameters"]["query"]} */
    const query = context;
    return new SiteApiResponse(await this.#request(expandPath(COLLECTION_PATH, path), query));
  }

  /**
   * @param {string[]} variantIds
   * @param {DeliveryContext} context
   * @returns {Promise<SiteApiResponse<SiteAvailabilities>>}
   */
  async availabilities(variantIds, context) {
    /** @type {SiteApiOperations["siteDeliveryApi_availabilities"]["parameters"]["query"]} */
    const query = { ...context, variantId: variantIds };
    return new SiteApiResponse(await this.#request(AVAILABILITIES_PATH, query));
  }

  /**
   * @param {string} variantId
   * @param {DeliveryContext} context
   * @returns {Promise<SiteApiResponse<SiteAvailability>>}
   */
  async availability(variantId, context) {
  /** @type {SiteApiOperations["siteDeliveryApi_availability"]["parameters"]["path"]} */
    const path = { variantId };
    /** @type {SiteApiOperations["siteDeliveryApi_availability"]["parameters"]["query"]} */
    const query = context;
    return new SiteApiResponse(await this.#request(expandPath(AVAILABILITY_PATH, path), query));
  }

  /** @param {string} id @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCheckoutDetailsDto"]>>} */
  async checkoutDetails(id) {
    return new SiteApiResponse(await this.#request(expandPath("/site/v1/commerce/checkout-sessions/{id}", { id })));
  }
  /** @param {string} id @param {import("./site-api.d.ts").components["schemas"]["SiteCheckoutCountryReq"]} body @param {string} key */
  async changeCheckoutCountry(id, body, key) {
    return new SiteApiResponse(await this.#request(expandPath("/site/v1/commerce/checkout-sessions/{id}/change-country", { id }), undefined,
      { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(body) }));
  }
  /** @param {string} id @param {import("./site-api.d.ts").components["schemas"]["SiteCheckoutUpdateReq"]} body */
  async updateCheckout(id, body) {
    return new SiteApiResponse(await this.#request(expandPath("/site/v1/commerce/checkout-sessions/{id}", { id }), undefined,
      { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  }
  /** @param {string} id @param {import("./site-api.d.ts").components["schemas"]["SiteCheckoutOptionsReq"]} body */
  async checkoutDeliveryOptions(id, body) {
    return new SiteApiResponse(await this.#request(expandPath("/site/v1/commerce/checkout-sessions/{id}/delivery-options", { id }), undefined,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  }
  /** @param {string} id @param {string} query @param {string} countryCode */
  async checkoutAddressSuggestions(id, query, countryCode) {
    return new SiteApiResponse(await this.#request(expandPath("/site/v1/commerce/checkout-sessions/{id}/address-suggestions", { id }), { query, countryCode }));
  }
  /** @param {string} id @param {import("./site-api.d.ts").components["schemas"]["SiteCheckoutPrepareReq"]} body */
  async prepareCheckoutPayment(id, body) {
    return new SiteApiResponse(await this.#request(expandPath("/site/v1/commerce/checkout-sessions/{id}/prepare-payment", { id }), undefined,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  }

  /**
   * @param {SiteCheckoutSessionRequest} body
   * @param {DeliveryContext} context
   * @param {string} idempotencyKey
   * @returns {Promise<SiteApiResponse<SiteCheckoutSession>>}
   */
  async createCheckoutSession(body, context, idempotencyKey) {
    /** @type {SiteApiOperations["siteDeliveryApi_createCheckoutSession"]["parameters"]["query"]} */
    const query = context;
    /** @type {SiteApiOperations["siteDeliveryApi_createCheckoutSession"]["parameters"]["header"]} */
    const operationHeaders = { "Idempotency-Key": idempotencyKey };
    const headers = new Headers({ ...operationHeaders, "Content-Type": "application/json", "Accept-Language": context.locale });
    return new SiteApiResponse(await this.#request(CHECKOUT_PATH, query, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }));
  }

  /** @param {import("./site-api.d.ts").components["schemas"]["SiteCustomerSessionOrderReq"]} body
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerSessionRes"]>>} */
  async createCustomerSession(body) {
    return new SiteApiResponse(await this.#request(CUSTOMER_SESSIONS_PATH, undefined, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }));
  }

  /** @param {import("./site-api.d.ts").components["schemas"]["SiteCustomerLoginLinkReq"]} body
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerLoginLinkRes"]>>} */
  async requestCustomerLoginLink(body) {
    return new SiteApiResponse(await this.#request(CUSTOMER_LOGIN_LINKS_PATH, undefined, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }));
  }

  /** @param {import("./site-api.d.ts").components["schemas"]["SiteCustomerSessionLinkReq"]} body
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerSessionRes"]>>} */
  async createCustomerSessionFromLink(body) {
    return new SiteApiResponse(await this.#request(CUSTOMER_SESSION_LINK_PATH, undefined, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }));
  }

  /** @param {string} sessionToken
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerIdentityRes"]>>} */
  async customerSession(sessionToken) {
    return new SiteApiResponse(await this.#request(CUSTOMER_SESSION_PATH, undefined, {
      headers: { "X-Customer-Session": sessionToken },
    }));
  }

  /** @param {string} sessionToken
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerLogoutRes"]>>} */
  async deleteCustomerSession(sessionToken) {
    return new SiteApiResponse(await this.#request(CUSTOMER_SESSION_PATH, undefined, {
      method: "DELETE",
      headers: { "X-Customer-Session": sessionToken },
    }));
  }

  /** @param {string} sessionToken
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerOrdersRes"]>>} */
  async customerOrders(sessionToken) {
    return new SiteApiResponse(await this.#request(CUSTOMER_ORDERS_PATH, undefined, {
      headers: { "X-Customer-Session": sessionToken },
    }));
  }

  /** @param {string} sessionToken @param {number} offset
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerGiftCardPageDto"]>>} */
  async customerGiftCards(sessionToken, offset) {
    return new SiteApiResponse(await this.#request(CUSTOMER_GIFT_CARDS_PATH, { offset }, {
      headers: { "X-Customer-Session": sessionToken },
    }));
  }

  /** @param {string} sessionToken
   * @param {import("./site-api.d.ts").components["schemas"]["SiteCustomerGiftCardDeliveryDto"]} body */
  async emailCustomerGiftCard(sessionToken, body) {
    return new SiteApiResponse(await this.#request(CUSTOMER_GIFT_CARD_DELIVERIES_PATH, undefined, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Customer-Session": sessionToken },
      body: JSON.stringify(body),
    }));
  }

  /** @param {string} sessionToken
   * @param {import("./site-api.d.ts").components["schemas"]["SiteCustomerReturnCreateReq"]} body
   * @param {string} idempotencyKey
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerReturnRes"]>>} */
  async createCustomerReturn(sessionToken, body, idempotencyKey) {
    return new SiteApiResponse(await this.#request(CUSTOMER_RETURNS_PATH, undefined, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Customer-Session": sessionToken,
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(body),
    }));
  }

  /** @param {string} sessionToken @param {string} returnId
   * @returns {Promise<SiteApiResponse<import("./site-api.d.ts").components["schemas"]["SiteCustomerReturnRes"]>>} */
  async cancelCustomerReturn(sessionToken, returnId) {
    return new SiteApiResponse(await this.#request(
      expandPath(CUSTOMER_RETURN_PATH, { returnId }),
      undefined,
      {
        method: "DELETE",
        headers: { "X-Customer-Session": sessionToken },
      },
    ));
  }

  /** @param {string} sessionToken @param {string} returnId @param {string} [locale] */
  async customerReturnLabel(sessionToken, returnId, locale) {
    return new SiteApiResponse(await this.#request(
      expandPath(CUSTOMER_RETURN_LABEL_PATH, { returnId }),
      locale ? { locale } : undefined,
      {
        headers: {
          Accept: "application/pdf",
          "X-Customer-Session": sessionToken,
        },
      },
    ));
  }

  /** @param {string} sessionToken @param {string} returnId */
  async customerReturnCustomsInvoice(sessionToken, returnId) {
    return new SiteApiResponse(await this.#request(
      expandPath(CUSTOMER_RETURN_CUSTOMS_INVOICE_PATH, { returnId }),
      undefined,
      {
        headers: {
          Accept: "application/pdf",
          "X-Customer-Session": sessionToken,
        },
      },
    ));
  }
}
