// One free waterproofing spray with any shoe purchase in Norway through
// 16 December 2026 (Europe/Oslo), Posten's Christmas delivery deadline.
//
// Checkout automatically applies a ReAI discount code scoped to the spray collection
// and worth the price of one spray. ReAI's `endsAt` enforces the checkout cutoff.
export const GIFT_OFFER = Object.freeze({
  handle: "organotex-waterproofing-spray",
  code: "GAVE-IMPREGNERING-BW26",
  // The aerosol spray cannot ship internationally through DHL.
  currencies: Object.freeze(["NOK"]),
  // 17 Dec 2026 00:00 in Oslo (CET, UTC+1).
  endsAt: "2026-12-16T23:00:00Z",
});

export const giftOfferActive = (currency, now = Date.now()) =>
  GIFT_OFFER.currencies.includes(currency) && now < Date.parse(GIFT_OFFER.endsAt);

// Browser-side configuration. Only rendered while the offer is active.
// careHandles lets checkout tell shoes from shoe-care lines in any currency.
export const giftOfferAttribute = (currency, escape, careHandles = []) =>
  giftOfferActive(currency)
    ? ` data-gift-offer="${escape(JSON.stringify({ handle: GIFT_OFFER.handle, code: GIFT_OFFER.code, currency, endsAt: GIFT_OFFER.endsAt, careHandles }))}"`
    : "";
