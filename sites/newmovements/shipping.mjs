import { translator, intlLocale } from './locales.mjs';

// Presentation of the existing ReAI configuration; checkout owns eligibility and charging.
const CARRIER_ORDER = ['dhl', 'postnord', 'bring'];
const CARRIER_KEY = { 'DHL Express': 'dhl', PostNord: 'postnord', Bring: 'bring' };
const carrierRank = (carrier) => { const i = CARRIER_ORDER.indexOf(String(carrier || '').toLowerCase()); return i < 0 ? CARRIER_ORDER.length : i; };
export function shippingCopy(store = {}) {
  const t = translator(store.locale);
  const market = store.markets?.find(m => m.handle === store.marketHandle);
  const country = store.customer?.countryCode || store.countryCode;
  const methods = (market?.shippingMethods || []).filter(m => !m.countries.length || m.countries.includes(country));
  const money = amount => new Intl.NumberFormat(intlLocale(store.locale), {
    style: 'currency', currency: market.currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
  }).format(amount);
  const carrierNames = { bring: 'Bring', postnord: 'PostNord', dhl: 'DHL Express' };
  // DHL Express first, then PostNord, then Bring, as in checkout (Martin, 2026-12-18).
  const byCarrier = (a, b) => carrierRank(a.carrier) - carrierRank(b.carrier);
  // DHL Express always comes to the door; checkout says so too (Martin, 2026-12-18).
  const door = t(', delivered to your door', ', levert på døren', ', Lieferung an die Haustür', ', livré à votre porte');
  const freeMethods = methods.filter(m => Number(m.amount) === 0 && (m.amountAboveWeight == null || Number(m.amountAboveWeight) === 0));
  const free = freeMethods.length > 0;
  const freeCarriers = [...new Set(freeMethods.map(m => carrierNames[m.carrier]))];
  // The headline names DHL Express (it reads as premium) but never PostNord: in Norway it just says
  // the delivery is free (Martin, 2026-12-09). The shipping policy still names every carrier.
  const freeCarrier = freeCarriers.length === 1 && freeCarriers[0] !== 'PostNord' && freeCarriers[0];
  const thresholds = methods.filter(m => m.freeFromAmount != null).map(m => Number(m.freeFromAmount));
  const threshold = thresholds.length ? Math.min(...thresholds) : null;
  // International markets ship with merchant-fulfilled DHL Express at a fixed price.
  const dhlOnly = methods.length > 0 && methods.every(m => m.carrier === 'dhl');
  const cheapest = methods.length ? Math.min(...methods.map(m => Number(m.amount))) : null;
  const samePrice = methods.every(m => Number(m.amount) === cheapest);
  // Only state a delivery time that the ReAI method name itself gives, e.g. "(2–4 business days)".
  const days = [...new Set(methods.map(m => m.name?.match(/\((\d+\s*[–-]\s*\d+)\s*business days\)/i)?.[1]?.replace(/\s*[–-]\s*/, '–')))];
  const leadTime = days.length === 1 && days[0] ? days[0] : null;
  const summary = free || threshold === 0
    ? freeCarrier
      ? t(`Free delivery with ${freeCarrier}`, `Gratis levering med ${freeCarrier}`, `Kostenlose Lieferung mit ${freeCarrier}`, `Livraison gratuite avec ${freeCarrier}`)
      : t('Free delivery', 'Gratis levering', 'Kostenlose Lieferung', 'Livraison gratuite')
    : threshold != null
      ? t(`Free delivery from ${money(threshold)}`, `Gratis levering fra ${money(threshold)}`, `Kostenlose Lieferung ab ${money(threshold)}`, `Livraison gratuite dès ${money(threshold)}`)
      : dhlOnly
        ? [
          samePrice ? `DHL Express ${money(cheapest)}` : t(`DHL Express from ${money(cheapest)}`, `DHL Express fra ${money(cheapest)}`, `DHL Express ab ${money(cheapest)}`, `DHL Express dès ${money(cheapest)}`),
          leadTime && t(`${leadTime} business days`, `${leadTime} virkedager`, `${leadTime} Werktage`, `${leadTime} jours ouvrés`),
        ].filter(Boolean).join(' · ')
        : t('Shipping calculated at checkout', 'Frakt beregnes i kassen', 'Versandkosten werden im Checkout berechnet', 'Frais de livraison calculés au paiement');
  const fixed = methods.length === 1 && methods[0].weightThresholdGrams == null;
  const carrierRates = methods.length > 1 && methods.every(m => carrierNames[m.carrier] && m.weightThresholdGrams == null && m.freeFromAmount == null)
    ? [...new Set([...methods].sort(byCarrier).map(m => `${carrierNames[m.carrier]}: ${Number(m.amount) === 0
      ? (m.carrier === 'dhl' ? t('free delivery to your door', 'gratis levering på døren', 'kostenlose Lieferung an die Haustür', 'livraison gratuite à votre porte') : t('free delivery', 'gratis levering', 'kostenlose Lieferung', 'livraison gratuite'))
      : money(m.amount) + (m.carrier === 'dhl' ? door : '')}.`))].join(' ')
    : null;
  const detail = carrierRates || (threshold > 0 && fixed
    ? t(`Delivery costs ${money(methods[0].amount)} for orders below ${money(threshold)}. Free delivery from ${money(threshold)} after discounts.`,
        `Frakten koster ${money(methods[0].amount)} for bestillinger under ${money(threshold)}. Gratis levering fra ${money(threshold)} etter rabatter.`,
        `Die Lieferung kostet ${money(methods[0].amount)} bei Bestellungen unter ${money(threshold)}. Kostenlose Lieferung ab ${money(threshold)} nach Rabatten.`, `La livraison coûte ${money(methods[0].amount)} pour les commandes inférieures à ${money(threshold)}. Livraison gratuite dès ${money(threshold)} après réductions.`)
    : summary + '.');
  // One row per carrier for the Delivery tab, cheapest first; null when a price depends on weight or amount.
  const rates = methods.length && methods.every(m => carrierNames[m.carrier] && m.weightThresholdGrams == null && m.freeFromAmount == null)
    ? [...new Map([...methods].sort((a, b) => Number(b.amount) - Number(a.amount) || byCarrier(b, a)).map(m => [carrierNames[m.carrier], Number(m.amount)]))]
      .sort((a, b) => a[1] - b[1] || carrierRank(CARRIER_KEY[a[0]]) - carrierRank(CARRIER_KEY[b[0]])).map(([carrier, amount]) => [carrier, (amount ? money(amount) : t('Free', 'Gratis', 'Kostenlos', 'Gratuit')) + (CARRIER_KEY[carrier] === 'dhl' ? door : '')])
    : null;
  return { summary, detail, rates };
}
