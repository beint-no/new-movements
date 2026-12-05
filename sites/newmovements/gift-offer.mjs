// Black Week gift: one free waterproofing spray with any shoe purchase in every
// market, through 9 December 2026 (Europe/Oslo); extended from 29 November and 5 December.
//
// ReAI has no gift-with-purchase rule, so the offer is a hidden discount code
// that the checkout applies automatically. The code exists in each ReAI market as
// a fixed amount equal to one spray in that market's currency, scoped to a collection that contains only
// the spray, so it can never discount more than one spray. ReAI's `endsAt`
// enforces the end date; the dates here only control what the storefront shows.
export const GIFT_OFFER = Object.freeze({
  handle: "organotex-waterproofing-spray",
  code: "GAVE-IMPREGNERING-BW26",
  // Markets with the ReAI code. Add a currency here only after creating its code.
  // Norway only (2026-12-04): aerosol spray is dangerous goods for DHL export (ADR/IATA), so the
  // gift is offered only in the NOK market. The ReAI code still exists in other currencies but the
  // storefront never applies it there.
  currencies: Object.freeze(["NOK"]),
  // 10 Dec 2026 00:00 in Oslo (CET, UTC+1).
  endsAt: "2026-12-09T23:00:00Z",
});

export const giftOfferActive = (currency, now = Date.now()) =>
  GIFT_OFFER.currencies.includes(currency) && now < Date.parse(GIFT_OFFER.endsAt);

// Browser-side configuration. Only rendered while the offer is active.
// careHandles lets checkout tell shoes from shoe-care lines in any currency.
export const giftOfferAttribute = (currency, escape, careHandles = []) =>
  giftOfferActive(currency)
    ? ` data-gift-offer="${escape(JSON.stringify({ handle: GIFT_OFFER.handle, code: GIFT_OFFER.code, currency, endsAt: GIFT_OFFER.endsAt, careHandles }))}"`
    : "";
