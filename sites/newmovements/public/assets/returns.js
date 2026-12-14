// @ts-check

import {humanCheck, humanToken, spendHumanToken} from "./turnstile.js";

const lang = ["nb", "de", "fr"].includes(document.documentElement.lang) ? document.documentElement.lang : "en";
const prefix = document.body.dataset.pathPrefix || "";
const t = (en, nb, de, fr) => (lang === "fr" && fr !== undefined ? fr : lang === "de" && de !== undefined ? de : lang === "nb" ? nb : en);

/**
 * @param {string} tag
 * @param {Record<string, string | number | boolean | null | undefined> | null} [attrs]
 * @param {...(Node | string | number | null | undefined | false)} children
 * @returns {HTMLElement}
 */
function h(tag, attrs = null, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") node.className = String(v);
      else if (k === "value" && node instanceof HTMLOptionElement) node.value = String(v);
      else if (k === "selected" && node instanceof HTMLOptionElement) node.selected = Boolean(v);
      else if (k === "disabled" && node instanceof HTMLOptionElement) node.disabled = Boolean(v);
      else node.setAttribute(k, v === true ? "" : String(v));
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined && child !== false) {
      node.append(typeof child === "number" ? String(child) : child);
    }
  }
  return node;
}

/** @param {string} markup */
function parseFragmentNodes(markup) {
  return [...new DOMParser().parseFromString(markup, "text/html").body.childNodes];
}

const root = document.querySelector("[data-returns-portal]");
if (root) {
  initReturnsPortal(root);
}

/** @param {Element} portal */
function initReturnsPortal(portal) {
  const authView = portal.querySelector("[data-returns-auth]");
  const orderForm = portal.querySelector("[data-returns-order-form]");
  const linkForm = portal.querySelector("[data-returns-link-form]");
  const toggleLinkBtn = portal.querySelector("[data-returns-show-link]");
  const toggleOrderBtn = portal.querySelector("[data-returns-show-order]");
  const authStatus = portal.querySelector("[data-returns-auth-status]");
  const signedInView = portal.querySelector("[data-returns-signed-in]");
  const customerEmailEl = portal.querySelector("[data-returns-customer-email]");
  const logoutBtn = portal.querySelector("[data-returns-logout]");
  const ordersContainer = portal.querySelector("[data-returns-orders]");
  const gifts = /** @type {HTMLElement} */ (portal.querySelector("[data-gifts]"));
  const giftList = gifts.querySelector("[data-gifts-list]");
  const giftStatus = /** @type {HTMLElement} */ (gifts.querySelector("[data-gifts-status]"));
  const giftLogin = /** @type {HTMLButtonElement} */ (gifts.querySelector("[data-gifts-login]"));
  const giftMore = /** @type {HTMLButtonElement} */ (gifts.querySelector("[data-gifts-more]"));

  let giftFetch;
  let giftCursor = "";

  const apiUrl = (path) => `${prefix}${path}`;
  const productCache = new Map();
  let currentCustomer = null;
  let currentOrders = [];
  /** Data the overview at the top is built from; null while a part is still loading. */
  let overviewRecycling = null;
  let overviewGiftCards = null;
  const terms = /** @type {HTMLElement | null} */ (portal.querySelector("[data-returns-terms]"));
  const overview = /** @type {HTMLElement} */ (portal.querySelector("[data-overview]"));

  const formatMoney = (value, currency = "NOK") => {
    const amount = Number(value);
    const digits = amount % 1 ? 2 : 0;
    return new Intl.NumberFormat({ nb: "nb-NO", de: "de-DE", fr: "fr-FR" }[lang] || "en-NO", {
      style: "currency",
      currency,
      currencyDisplay: "code",
      maximumFractionDigits: digits,
    }).format(amount);
  };

  const formatDate = (iso) => {
    try {
      return new Intl.DateTimeFormat({ nb: "nb-NO", de: "de-DE", fr: "fr-FR" }[lang] || "en-GB", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(iso));
    } catch {
      return String(iso || "").slice(0, 10);
    }
  };

  const escapeHtml = (value = "") => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

  function setAuthMessage(text, isError = false) {
    if (!authStatus) return;
    authStatus.textContent = text;
    authStatus.hidden = !text;
    authStatus.classList.toggle("is-error", isError);
    authStatus.classList.toggle("is-success", !isError && Boolean(text));
  }

  function showAuthMode(mode) {
    if (!orderForm || !linkForm) return;
    orderForm.hidden = mode !== "order";
    linkForm.hidden = mode !== "link";
    setAuthMessage("");
  }

  function showSignedOut() {
    currentCustomer = null;
    currentOrders = [];
    giftFetch?.abort();
    giftList.replaceChildren();
    recyclingFetch?.abort();
    recyclingList.replaceChildren();
    overviewRecycling = null;
    overviewGiftCards = null;
    overview.hidden = true;
    overview.replaceChildren();
    if (terms) terms.hidden = false;
    if (authView) authView.hidden = false;
    if (signedInView) signedInView.hidden = true;
  }

  function showSignedIn(customer, orders) {
    const loadGifts = currentCustomer?.email !== customer?.email;
    currentCustomer = customer;
    currentOrders = orders;
    if (authView) authView.hidden = true;
    if (terms) terms.hidden = true;
    if (signedInView) signedInView.hidden = false;
    if (customerEmailEl) {
      customerEmailEl.textContent = customer?.name
        ? `${customer.name} (${customer.email})`
        : (customer?.email || "");
    }
    renderOrders(orders);
    renderOverview();
    if (loadGifts) {
      void loadGiftCards();
      void loadRecycling();
    }
  }

  // Recycled shoes and their codes. The cases live in our own database, matched on the email the
  // ReAI session has verified; code status (unused / used) comes from ReAI.
  const recycling = /** @type {HTMLElement} */ (portal.querySelector("[data-recycling]"));
  const recyclingList = /** @type {HTMLElement} */ (recycling.querySelector("[data-recycling-list]"));
  const recyclingStatus = /** @type {HTMLElement} */ (recycling.querySelector("[data-recycling-status]"));
  const recyclingNew = /** @type {HTMLElement} */ (recycling.querySelector("[data-recycling-new]"));
  /** @type {AbortController | undefined} */
  let recyclingFetch;

  function recyclingMessage(message) {
    recyclingStatus.textContent = message;
    recyclingStatus.hidden = !message;
  }

  function recyclingStage(item) {
    if (item.stage === "review") return t("Waiting for photo approval", "Venter på godkjenning av bildene", "Fotos werden geprüft", "Photos en cours de vérification");
    if (item.stage === "rejected") return t("Photos not approved", "Bildene ble ikke godkjent", "Fotos nicht freigegeben", "Photos non validées");
    if (item.stage === "label") return item.scanDeadlineAt
      ? t(`Hand in the parcel by ${formatDate(item.scanDeadlineAt)}`, `Lever pakken innen ${formatDate(item.scanDeadlineAt)}`, `Paket bis ${formatDate(item.scanDeadlineAt)} abgeben`, `Déposez le colis avant le ${formatDate(item.scanDeadlineAt)}`)
      : t("Return label sent", "Returlapp sendt", "Rücksendeetikett gesendet", "Étiquette de retour envoyée");
    if (item.stage === "closed") return t("Closed", "Avsluttet", "Abgeschlossen", "Clôturé");
    return item.parcelReceived
      ? t("Received by us", "Mottatt hos oss", "Bei uns angekommen", "Reçu chez nous")
      : t("Parcel scanned", "Pakken er skannet", "Paket gescannt", "Colis scanné");
  }

  function recyclingCodeState(state) {
    return {
      unused: t("Not used yet", "Ikke brukt ennå", "Noch nicht verwendet", "Pas encore utilisé"),
      used: t("Used", "Brukt", "Verwendet", "Utilisé"),
      expired: t("Expired", "Utløpt", "Abgelaufen", "Expiré"),
      disabled: t("No longer valid", "Ikke lenger gyldig", "Nicht mehr gültig", "Plus valable"),
    }[state] || "";
  }

  function recyclingCardHtml(item) {
    const models = (item.models || []).join(", ") || t("Recycled shoes", "Resirkulerte sko", "Recycelte Schuhe", "Chaussures recyclées");
    const pairs = item.pairCount === 1 ? t("1 pair", "1 par", "1 Paar", "1 paire") : t(`${item.pairCount} pairs`, `${item.pairCount} par`, `${item.pairCount} Paare`, `${item.pairCount} paires`);
    const unused = item.codeState === "unused";
    const code = item.discountCode ? `
        <div class="returns-recycling-code${unused ? "" : " is-spent"}">
          <code>${escapeHtml(item.discountCode)}</code>
          <p class="returns-order-meta">${escapeHtml(`${item.discountPercentage ?? item.percentage} % ${t("off shoes", "rabatt på sko", "Rabatt auf Schuhe", "de réduction sur les chaussures")} · ${recyclingCodeState(item.codeState)}`)}${unused && item.discountExpiresAt ? escapeHtml(` · ${t("valid until", "gjelder til", "gültig bis", "valable jusqu’au")} ${formatDate(item.discountExpiresAt)}`) : ""}</p>
          ${unused ? `<div class="returns-recycling-actions"><a class="returns-primary-btn" href="${escapeHtml(`${prefix}/collections/all?code=${encodeURIComponent(item.discountCode)}`)}">${escapeHtml(t("Shop shoes with the code", "Handle sko med koden", "Mit dem Code Schuhe shoppen", "Acheter des chaussures avec le code"))}</a><button type="button" class="returns-ghost-btn" data-recycling-copy>${escapeHtml(t("Copy code", "Kopier kode", "Code kopieren", "Copier le code"))}</button></div>` : ""}
        </div>` : "";
    return `
      <article class="returns-order-card returns-gift-card returns-recycling-card">
        <header class="returns-order-header">
          <div><strong>${escapeHtml(models)}</strong><p class="returns-order-meta">${escapeHtml(`${item.reference} · ${pairs} · ${t("registered", "registrert", "registriert", "enregistré le")} ${formatDate(item.createdAt)}`)}</p></div>
          <div class="returns-order-total"><span class="returns-item-meta">${escapeHtml(recyclingStage(item))}</span></div>
        </header>
        ${code}
        <a class="returns-recycling-link" href="${escapeHtml(`${prefix}/pages/recycle/status${item.statusHash || ""}`)}">${escapeHtml(item.stage === "label" ? t("Return label and status", "Returlapp og status", "Rücksendeetikett und Status", "Étiquette de retour et suivi") : t("See the case", "Se saken", "Vorgang ansehen", "Voir le dossier"))} →</a>
        <p class="returns-gift-feedback" data-recycling-feedback role="status" hidden></p>
      </article>`;
  }

  // What needs the customer or is worth money, before the details: unused codes, a parcel to hand
  // in, orders on the way, gift card balance.
  function renderOverview() {
    const items = [];
    for (const item of overviewRecycling || []) {
      if (item.codeState === "unused" && item.discountCode) {
        items.push(`<li><span>${escapeHtml(t(`You have an unused discount code: ${item.discountPercentage ?? item.percentage} % off shoes`, `Du har en ubrukt rabattkode: ${item.discountPercentage ?? item.percentage} % på sko`, `Du hast einen unbenutzten Rabattcode: ${item.discountPercentage ?? item.percentage} % auf Schuhe`, `Vous avez un code de réduction inutilisé : ${item.discountPercentage ?? item.percentage} % sur les chaussures`))}</span><a class="returns-primary-btn" href="${escapeHtml(`${prefix}/collections/all?code=${encodeURIComponent(item.discountCode)}`)}">${escapeHtml(t("Shop shoes", "Handle sko", "Schuhe shoppen", "Acheter"))}</a></li>`);
      } else if (item.stage === "label") {
        const by = item.scanDeadlineAt ? formatDate(item.scanDeadlineAt) : "";
        items.push(`<li><span>${escapeHtml(by ? t(`Your recycling label is waiting. Hand in the parcel by ${by}`, `Returlappen for resirkulering venter. Lever pakken innen ${by}`, `Dein Recycling-Etikett wartet. Gib das Paket bis ${by} ab`, `Votre étiquette de recyclage vous attend. Déposez le colis avant le ${by}`) : t("Your recycling label is waiting", "Returlappen for resirkulering venter", "Dein Recycling-Etikett wartet", "Votre étiquette de recyclage vous attend"))}</span><a class="returns-ghost-btn" href="${escapeHtml(`${prefix}/pages/recycle/status${item.statusHash || ""}`)}">${escapeHtml(t("Show label", "Vis returlapp", "Etikett zeigen", "Voir l’étiquette"))}</a></li>`);
      }
    }
    for (const order of currentOrders || []) {
      const moving = (order.shipments || []).find((shipment) => ["in_transit", "out_for_delivery", "ready_for_pickup"].includes(String(shipment.trackingStatus || "").toLowerCase()));
      if (!moving) continue;
      const pickup = String(moving.trackingStatus).toLowerCase() === "ready_for_pickup";
      const text = pickup
        ? t(`Order ${order.orderNumber} is ready for pickup`, `Bestilling ${order.orderNumber} kan hentes`, `Bestellung ${order.orderNumber} liegt zur Abholung bereit`, `La commande ${order.orderNumber} est prête à être retirée`)
        : t(`Order ${order.orderNumber} is on its way`, `Bestilling ${order.orderNumber} er på vei`, `Bestellung ${order.orderNumber} ist unterwegs`, `La commande ${order.orderNumber} est en route`);
      items.push(`<li><span>${escapeHtml(text)}</span>${moving.trackingUrl ? `<a class="returns-ghost-btn" href="${escapeHtml(moving.trackingUrl)}" target="_blank" rel="noopener">${escapeHtml(t("Track", "Spor", "Verfolgen", "Suivre"))} ↗</a>` : ""}</li>`);
    }
    const balances = (overviewGiftCards || []).filter((card) => card.status === "ACTIVE" && Number(card.balance) > 0);
    if (balances.length) {
      const currency = balances[0].currency;
      const total = balances.filter((card) => card.currency === currency).reduce((sum, card) => sum + Number(card.balance), 0);
      items.push(`<li><span>${escapeHtml(t(`Gift card balance: ${formatMoney(total, currency)}`, `Saldo på gavekort: ${formatMoney(total, currency)}`, `Guthaben auf Geschenkkarten: ${formatMoney(total, currency)}`, `Solde des cartes cadeaux : ${formatMoney(total, currency)}`))}</span><a class="returns-ghost-btn" href="#returns-gifts-heading">${escapeHtml(t("See gift cards", "Se gavekort", "Geschenkkarten ansehen", "Voir les cartes"))}</a></li>`);
    }
    overview.replaceChildren(...parseFragmentNodes(items.length ? `<ul class="returns-overview-list">${items.join("")}</ul>` : ""));
    overview.hidden = !items.length;
  }

  async function loadRecycling() {
    recyclingFetch?.abort();
    const controller = new AbortController();
    recyclingFetch = controller;
    recyclingNew.hidden = true;
    recyclingList.replaceChildren();
    recyclingMessage(t("Loading recycled shoes…", "Laster resirkulerte sko …", "Recycelte Schuhe werden geladen…", "Chargement des chaussures recyclées…"));
    try {
      const response = await fetch("/reai/recycling/mine", { credentials: "same-origin", signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response.status === 401) {
        showSignedOut();
        return;
      }
      if (response.status === 403) {
        recyclingMessage(t("Use a one-time email link to see your recycled shoes and discount codes.", "Bruk en engangslenke på e-post for å se resirkulerte sko og rabattkoder.", "Nutze einen einmaligen Link per E-Mail, um deine recycelten Schuhe und Rabattcodes zu sehen.", "Utilisez un lien à usage unique envoyé par e-mail pour voir vos chaussures recyclées et vos codes de réduction."));
        return;
      }
      if (!response.ok) throw new Error("Recycling unavailable");
      const { cases } = await response.json();
      overviewRecycling = cases || [];
      renderOverview();
      recyclingList.append(...parseFragmentNodes((cases || []).map(recyclingCardHtml).join("")));
      recyclingMessage(recyclingList.childElementCount ? "" : t("You have not recycled any shoes with us yet. Every pair you send back gives 20 % off new shoes.", "Du har ikke resirkulert sko hos oss ennå. Hvert par du sender tilbake, gir 20 % rabatt på nye sko.", "Du hast noch keine Schuhe bei uns recycelt. Jedes Paar, das du zurückschickst, bringt 20 % Rabatt auf neue Schuhe.", "Vous n’avez encore recyclé aucune paire chez nous. Chaque paire renvoyée vous donne 20 % de réduction sur de nouvelles chaussures."));
      recyclingNew.hidden = false;
    } catch {
      if (controller.signal.aborted) return;
      recyclingMessage(t("Could not load your recycled shoes.", "Kunne ikke hente de resirkulerte skoene dine.", "Deine recycelten Schuhe konnten nicht geladen werden.", "Impossible de charger vos chaussures recyclées."));
    }
  }

  recycling.addEventListener("click", async (event) => {
    const button = /** @type {HTMLElement | null} */ (event.target)?.closest("[data-recycling-copy]");
    if (!button) return;
    const card = button.closest(".returns-recycling-card");
    const code = card?.querySelector("code")?.textContent || "";
    const feedback = /** @type {HTMLElement} */ (card?.querySelector("[data-recycling-feedback]"));
    try {
      await navigator.clipboard.writeText(code);
      feedback.textContent = t("Code copied", "Koden er kopiert", "Code kopiert", "Code copié");
    } catch {
      feedback.textContent = t("Select the code to copy it.", "Merk koden for å kopiere den.", "Markiere den Code, um ihn zu kopieren.", "Sélectionnez le code pour le copier.");
    }
    feedback.hidden = false;
  });

  function giftMessage(message) {
    giftStatus.textContent = message;
    giftStatus.hidden = !message;
  }

  function giftCardHtml(card) {
    const status = {
      ACTIVE: t("Active", "Aktivt", "Aktiv", "Active"),
      SPENT: t("Fully used", "Brukt opp", "Aufgebraucht", "Entièrement utilisée"),
      CANCELLED: t("Cancelled", "Kansellert", "Storniert", "Annulée"),
    }[card.status] || "";
    const code = card.code ? escapeHtml(card.code.match(/.{1,4}/g).join(" ")) : "";
    const label = code ? `<code>${code}</code>` : `<strong>${escapeHtml(status)}</strong>`;
    return `
      <article class="returns-order-card returns-gift-card">
        <header class="returns-order-header">
          <div>${label}<p class="returns-order-meta">${escapeHtml(t("Purchased", "Kjøpt", "Gekauft", "Achetée"))} ${escapeHtml(formatDate(card.issuedAt))}</p></div>
          <div class="returns-order-total"><span class="returns-item-meta">${escapeHtml(t("Balance", "Saldo", "Guthaben", "Solde"))}</span><br><strong>${escapeHtml(formatMoney(card.balance, card.currency))}</strong></div>
        </header>
        ${code ? `<button type="button" class="returns-ghost-btn" data-gifts-copy>${escapeHtml(t("Copy code", "Kopier kode", "Code kopieren", "Copier le code"))}</button>` : ""}
        ${card.emailQueued ? `<p class="returns-gift-feedback">${escapeHtml(t("Gift email requested", "Gavekort er lagt i e-postkø", "Geschenk-E-Mail angefordert", "Envoi par e-mail demandé"))}</p>` : ""}
        ${code && !card.emailQueued ? `
          <details class="returns-gift-delivery" name="gift-card-delivery">
            <summary>${escapeHtml(t("Email this gift card", "Send gavekortet på e-post", "Diese Geschenkkarte per E-Mail senden", "Envoyer cette carte cadeau par e-mail"))}</summary>
            <form class="returns-auth-form" data-gifts-delivery data-turnstile="${escapeHtml(gifts.dataset.giftsSiteKey || "")}" data-turnstile-action="gift-delivery">
              <label><span>${escapeHtml(t("Recipient email", "Mottakerens e-postadresse", "E-Mail-Adresse des Empfängers", "E-mail du destinataire"))}</span><input type="email" name="recipientEmail" maxlength="254" required></label>
              <label><span>${escapeHtml(t("Recipient name (optional)", "Mottakerens navn (valgfritt)", "Name des Empfängers (optional)", "Nom du destinataire (facultatif)"))}</span><input name="recipientName" maxlength="100"></label>
              <label><span>${escapeHtml(t("Your name (optional)", "Navnet ditt (valgfritt)", "Dein Name (optional)", "Votre nom (facultatif)"))}</span><input name="senderName" maxlength="100"></label>
              <label><span>${escapeHtml(t("Message (optional)", "Hilsen (valgfritt)", "Nachricht (optional)", "Message (facultatif)"))}</span><textarea name="message" rows="3" maxlength="500"></textarea></label>
              <button type="submit" class="returns-primary-btn">${escapeHtml(t("Send gift card", "Send gavekort", "Geschenkkarte senden", "Envoyer la carte cadeau"))}</button>
            </form>
          </details>` : ""}
        <p class="returns-gift-feedback" data-gifts-feedback role="status" hidden></p>
      </article>`;
  }

  async function loadGiftCards(cursor = "") {
    giftFetch?.abort();
    const controller = new AbortController();
    giftFetch = controller;
    giftLogin.hidden = true;
    giftMore.hidden = true;
    giftMessage(t("Loading gift cards…", "Laster gavekort …", "Geschenkkarten werden geladen…", "Chargement des cartes cadeaux…"));
    if (!cursor) giftList.replaceChildren();
    try {
      const query = cursor ? "?" + new URLSearchParams({ cursor }) : "";
      const response = await fetch(apiUrl("/reai/customer/gift-cards" + query), {
        credentials: "same-origin",
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response.status === 401) {
        showSignedOut();
        return;
      }
      if (response.status === 403) {
        giftMessage(t("Use a one-time email link to view your gift cards.", "Bruk en engangslenke på e-post for å se gavekortene dine.", "Nutze einen einmaligen Link per E-Mail, um deine Geschenkkarten anzuzeigen.", "Utilisez un lien à usage unique envoyé par e-mail pour consulter vos cartes cadeaux."));
        giftLogin.hidden = false;
        return;
      }
      if (!response.ok) throw new Error("Gift cards unavailable");
      const { giftCards, nextCursor } = await response.json();
      if (controller.signal.aborted) return;
      giftList.append(...parseFragmentNodes(giftCards.map(giftCardHtml).join("")));
      overviewGiftCards = [...(cursor ? overviewGiftCards || [] : []), ...giftCards];
      renderOverview();
      giftMessage("");
      if (!giftList.childElementCount) {
        giftList.append(...parseFragmentNodes(`<p class="returns-empty">${escapeHtml(t("You have no gift cards from online purchases.", "Du har ingen gavekort fra kjøp i nettbutikken.", "Du hast keine Geschenkkarten aus Online-Käufen.", "Vous n’avez aucune carte cadeau issue d’achats en ligne."))} <a href="${escapeHtml(`${prefix}/pages/gift-cards`)}">${escapeHtml(t("Give a gift card →", "Gi bort et gavekort →", "Geschenkkarte verschenken →", "Offrir une carte cadeau →"))}</a></p>`));
      }
      if (nextCursor != null) {
        giftCursor = nextCursor;
        giftMore.textContent = t("Show more gift cards", "Vis flere gavekort", "Weitere Geschenkkarten anzeigen", "Afficher plus de cartes cadeaux");
        giftMore.hidden = false;
      }
    } catch {
      if (controller.signal.aborted) return;
      giftMessage(t("Could not load your gift cards.", "Kunne ikke hente gavekortene dine.", "Deine Geschenkkarten konnten nicht geladen werden.", "Impossible de charger vos cartes cadeaux."));
      giftCursor = cursor;
      giftMore.textContent = t("Try again", "Prøv igjen", "Erneut versuchen", "Réessayer");
      giftMore.hidden = false;
    }
  }

  giftMore.addEventListener("click", () => void loadGiftCards(giftCursor));
  giftLogin.addEventListener("click", () => {
    if (authView) authView.hidden = false;
    showAuthMode("link");
    const email = /** @type {HTMLInputElement | null} */ (linkForm?.querySelector('input[name="email"]'));
    if (email) email.value = currentCustomer?.email || "";
    linkForm?.querySelector("button")?.focus();
  });

  gifts.addEventListener("click", async (event) => {
    const button = /** @type {HTMLElement | null} */ (event.target)?.closest("[data-gifts-copy]");
    if (!button) return;
    const card = button.closest(".returns-gift-card");
    const code = card?.querySelector("code")?.textContent || "";
    const feedback = /** @type {HTMLElement} */ (card?.querySelector("[data-gifts-feedback]"));
    try {
      await navigator.clipboard.writeText(code.replaceAll(" ", ""));
      feedback.textContent = t("Code copied", "Koden er kopiert", "Code kopiert", "Code copié");
    } catch {
      feedback.textContent = t("Select the code to copy it.", "Merk koden for å kopiere den.", "Markiere den Code, um ihn zu kopieren.", "Sélectionnez le code pour le copier.");
    }
    feedback.hidden = false;
  });

  gifts.addEventListener("focusin", (event) => {
    const form = /** @type {HTMLElement | null} */ (event.target)?.closest("[data-gifts-delivery]");
    if (form) humanCheck(form);
  });

  gifts.addEventListener("submit", async (event) => {
    const form = /** @type {HTMLFormElement} */ (event.target);
    if (!form.matches("[data-gifts-delivery]")) return;
    event.preventDefault();
    const card = form.closest(".returns-gift-card");
    const feedback = /** @type {HTMLElement} */ (card?.querySelector("[data-gifts-feedback]"));
    const button = /** @type {HTMLButtonElement} */ (form.querySelector('button[type="submit"]'));
    if (button.disabled) return;
    feedback.hidden = false;
    feedback.textContent = t("Sending gift card…", "Sender gavekort …", "Geschenkkarte wird gesendet…", "Envoi de la carte cadeau…");
    button.disabled = true;
    try {
      const turnstileToken = await humanToken(form);
      if (!turnstileToken) throw new Error("Verification unavailable");
      const response = await fetch(apiUrl("/reai/customer/gift-card-deliveries"), {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(form)),
          code: card?.querySelector("code")?.textContent,
          turnstileToken,
        }),
      });
      if (response.status === 401) {
        showSignedOut();
        setAuthMessage(t("Your session expired. Please sign in again.", "Økten din er utløpt. Logg inn på nytt.", "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.", "Votre session a expiré. Veuillez vous reconnecter."), true);
        return;
      }
      if (!response.ok) throw new Error("Gift email unavailable");
      form.closest("details")?.remove();
      feedback.textContent = t("Gift email requested. We’ll email the gift card to your recipient.", "Gavekortet er lagt i kø og sendes til mottakeren på e-post.", "Geschenk-E-Mail angefordert. Wir senden die Geschenkkarte per E-Mail an den Empfänger.", "Envoi par e-mail demandé. Nous enverrons la carte cadeau par e-mail à votre destinataire.");
    } catch {
      feedback.textContent = t("Could not send the gift card. Please try again.", "Kunne ikke sende gavekortet. Prøv igjen.", "Die Geschenkkarte konnte nicht gesendet werden. Bitte versuche es erneut.", "Impossible d’envoyer la carte cadeau. Veuillez réessayer.");
      spendHumanToken(form);
    } finally {
      button.disabled = false;
    }
  });

  async function extractError(response, fallback) {
    try {
      const data = await response.json();
      return data?.detail || data?.error || fallback;
    } catch {
      return fallback;
    }
  }

  async function loadSessionAndOrders(highlightReturnId = null) {
    const sessionRes = await fetch(apiUrl("/reai/customer/session"), { credentials: "same-origin" });
    if (sessionRes.status === 401) {
      showSignedOut();
      return false;
    }
    if (!sessionRes.ok) {
      showSignedOut();
      setAuthMessage(t("Could not load your orders right now. Please try again.", "Kunne ikke hente bestillingene dine akkurat nå. Prøv igjen.", "Deine Bestellungen konnten gerade nicht geladen werden. Bitte versuche es erneut.", "Impossible de charger vos commandes pour le moment. Veuillez réessayer."), true);
      return false;
    }
    const ordersRes = await fetch(apiUrl("/reai/customer/orders"), { credentials: "same-origin" });
    if (ordersRes.status === 401) {
      showSignedOut();
      return false;
    }
    if (!ordersRes.ok) {
      showSignedOut();
      setAuthMessage(t("Could not load your orders right now. Please try again.", "Kunne ikke hente bestillingene dine akkurat nå. Prøv igjen.", "Deine Bestellungen konnten gerade nicht geladen werden. Bitte versuche es erneut.", "Impossible de charger vos commandes pour le moment. Veuillez réessayer."), true);
      return false;
    }
    const customer = await sessionRes.json();
    const ordersData = await ordersRes.json();
    showSignedIn(customer, ordersData.orders || []);
    if (highlightReturnId) {
      const card = ordersContainer?.querySelector(`[data-return-id="${CSS.escape(highlightReturnId)}"]`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return true;
  }

  /**
   * @param {string} handle
   * @returns {Promise<{ title: string, variants: Array<{ id: string, label: string, price: number | null, available: boolean | undefined }> }>}
   */
  async function loadExchangeOptions(handle) {
    if (productCache.has(handle)) return productCache.get(handle);
    const promise = (async () => {
      const productRes = await fetch(apiUrl(`/reai/products/${encodeURIComponent(handle)}`), { credentials: "same-origin" });
      if (!productRes.ok) return { title: "", variants: [] };
      const product = await productRes.json();
      const variants = product.variants || [];
      if (!variants.length) return { title: product.title || "", variants: [] };
      const params = new URLSearchParams();
      for (const variant of variants) params.append("variantId", variant.id);
      const availRes = await fetch(apiUrl(`/reai/availability?${params.toString()}`), { credentials: "same-origin" });
      const availability = {};
      if (availRes.ok) {
        const availData = await availRes.json();
        for (const item of availData.variants || []) {
          availability[item.variantId] = item.status === "AVAILABLE";
        }
      }
      return {
        title: product.title || "",
        variants: variants.map((variant) => {
          const label = variant.options?.map((option) => option.value).filter(Boolean).join(" / ") || variant.sku || t("Default", "Standard", "Standard", "Par défaut");
          const numericPrice = Number(variant.price);
          return {
            id: variant.id,
            label,
            price: Number.isFinite(numericPrice) ? numericPrice : null,
            available: availability[variant.id],
          };
        }),
      };
    })().catch(() => ({ title: "", variants: [] }));
    productCache.set(handle, promise);
    return promise;
  }

  /**
   * @param {string} query
   * @param {AbortSignal} [signal]
   * @returns {Promise<{ currency: string, products: Array<{ title: string, handle: string, image: string, price: number | null }> }>}
   */
  async function searchExchangeProducts(query, signal) {
    const res = await fetch(apiUrl(`/reai/search?q=${encodeURIComponent(query)}`), {
      credentials: "same-origin",
      signal,
    });
    if (!res.ok) return { currency: "NOK", products: [] };
    const data = await res.json();
    const products = (data.products || []).map((item) => {
      const match = String(item.url || "").match(/\/products\/([^/?#]+)/);
      const handle = match ? decodeURIComponent(match[1]) : "";
      const price = Number(item.price);
      return {
        title: item.title || "",
        handle,
        image: item.image || "",
        price: Number.isFinite(price) ? price : null,
      };
    }).filter((item) => item.handle);
    return { currency: data.currency || "NOK", products };
  }

  function reasonOptionsHtml() {
    const reasons = [
      ["", t("Select reason (optional)", "Velg årsak (valgfritt)", "Grund auswählen (optional)", "Choisir un motif (facultatif)")],
      [t("Too small", "For liten", "Zu klein", "Trop petit"), t("Too small", "For liten", "Zu klein", "Trop petit")],
      [t("Too large", "For stor", "Zu groß", "Trop grand"), t("Too large", "For stor", "Zu groß", "Trop grand")],
      [t("Not as expected", "Ikke som forventet", "Nicht wie erwartet", "Pas comme prévu"), t("Not as expected", "Ikke som forventet", "Nicht wie erwartet", "Pas comme prévu")],
      [t("Changed my mind", "Ombestemte meg", "Meinung geändert", "J’ai changé d’avis"), t("Changed my mind", "Ombestemte meg", "Meinung geändert", "J’ai changé d’avis")],
      [t("Defective or damaged", "Feil eller skade på varen", "Defekt oder beschädigt", "Défectueux ou endommagé"), t("Defective or damaged", "Feil eller skade på varen", "Defekt oder beschädigt", "Défectueux ou endommagé")],
    ];
    return reasons.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join("");
  }

  function orderStatusLabel(status) {
    if (status === "COMPLETED") return t("Completed", "Fullført", "Abgeschlossen", "Terminée");
    if (status === "CONFIRMED") return t("Confirmed", "Bekreftet", "Bestätigt", "Confirmée");
    if (status === "CANCELLED") return t("Cancelled", "Kansellert", "Storniert", "Annulée");
    return status;
  }

  function returnStatusMeta(status) {
    switch (status) {
      case "IN_TRANSIT":
        return { label: t("In transit", "Underveis", "Unterwegs", "En transit"), step: 1, tone: "in-transit" };
      case "RECEIVED":
        return { label: t("Received", "Mottatt", "Eingegangen", "Reçu"), step: 2, tone: "received" };
      case "COMPLETED":
        return { label: t("Completed", "Fullført", "Abgeschlossen", "Terminé"), step: 3, tone: "completed" };
      case "CANCELLED":
        return { label: t("Cancelled", "Kansellert", "Storniert", "Annulé"), step: -1, tone: "cancelled" };
      default:
        return { label: t("Requested", "Forespurt", "Angefragt", "Demandé"), step: 0, tone: "requested" };
    }
  }

  function resolutionLabel(resolution) {
    if (resolution === "EXCHANGE") return t("Exchange", "Bytte", "Umtausch", "Échange");
    if (resolution === "STORE_CREDIT") return t("Store credit", "Tilgodelapp", "Guthaben", "Avoir");
    return t("Refund", "Refusjon", "Rückerstattung", "Remboursement");
  }

  function returnTypeBadge(type) {
    if (type === "EXCHANGE") return { label: t("Exchange", "Bytte", "Umtausch", "Échange"), cls: " is-exchange" };
    if (type === "MIXED") return { label: t("Return & exchange", "Retur og bytte", "Rückgabe & Umtausch", "Retour et échange"), cls: " is-mixed" };
    return { label: t("Return", "Retur", "Rückgabe", "Retour"), cls: "" };
  }

  function renderReturnCard(ret) {
    const typeInfo = returnTypeBadge(ret.type);
    const statusInfo = returnStatusMeta(ret.status);
    const isCancelled = ret.status === "CANCELLED";
    const isMixed = ret.type === "MIXED";

    const progressSteps = [
      t("Requested", "Forespurt", "Angefragt", "Demandé"),
      t("In transit", "Underveis", "Unterwegs", "En transit"),
      t("Received", "Mottatt", "Eingegangen", "Reçu"),
      t("Completed", "Fullført", "Abgeschlossen", "Terminé"),
    ];
    const progressHtml = !isCancelled
      ? `
        <ol class="returns-progress" aria-label="${escapeHtml(t("Return progress", "Fremdrift for retur", "Status der Rücksendung", "Suivi du retour"))}">
          ${progressSteps.map((label, idx) => {
            const stateClass = idx < statusInfo.step
              ? "is-done"
              : idx === statusInfo.step
                ? "is-current"
                : "";
            return `<li class="${stateClass}"${idx === statusInfo.step ? ' aria-current="step"' : ""}><span>${escapeHtml(label)}</span></li>`;
          }).join("")}
        </ol>
      `
      : "";

    const itemsHtml = (ret.items || []).map((item) => {
      const resTag = isMixed || item.resolution === "STORE_CREDIT"
        ? `<span class="returns-item-res-tag">${escapeHtml(resolutionLabel(item.resolution))}</span>`
        : "";
      const exchangeLine = item.exchangeTitle
        ? `<span class="returns-exchange-target">${escapeHtml(t("Requested exchange:", "Ønsket bytte til:", "Gewünschter Umtausch:", "Échange demandé :"))} <strong>${escapeHtml(item.exchangeTitle)}</strong></span>`
        : "";
      const reasonLine = item.reason ? `<span class="returns-item-meta">${escapeHtml(item.reason)}</span>` : "";
      return `<li><span>${item.quantity} × ${escapeHtml(item.title)}</span>${resTag}${reasonLine}${exchangeLine}</li>`;
    }).join("");

    const outcomeRows = [];
    if (ret.receivedAt) {
      outcomeRows.push(`
        <div>
          <dt>${escapeHtml(t("Received at warehouse", "Mottatt på lager", "Im Lager eingegangen", "Reçu à l’entrepôt"))}</dt>
          <dd><time datetime="${escapeHtml(ret.receivedAt)}">${escapeHtml(formatDate(ret.receivedAt))}</time></dd>
        </div>
      `);
    }
    if (ret.refund) {
      const refundState = ret.refund.status === "COMPLETED"
        ? t("Refunded", "Refundert", "Erstattet", "Remboursé")
        : ret.refund.status === "REVIEW_REQUIRED"
          ? t("Under review", "Under gjennomgang", "In Prüfung", "En cours d’examen")
          : t("Processing", "Behandles", "In Bearbeitung", "En cours de traitement");
      outcomeRows.push(`
        <div>
          <dt>${escapeHtml(t("Refund", "Refusjon", "Rückerstattung", "Remboursement"))}</dt>
          <dd><strong>${escapeHtml(formatMoney(ret.refund.amount, ret.refund.currency))}</strong> · ${escapeHtml(refundState)}</dd>
        </div>
      `);
    }
    if (ret.storeCredit) {
      const codePart = ret.storeCredit.code
        ? ` · ${escapeHtml(t("Code", "Kode", "Code", "Code"))}: <code>${escapeHtml(ret.storeCredit.code)}</code>`
        : "";
      outcomeRows.push(`
        <div>
          <dt>${escapeHtml(t("Store credit", "Tilgodelapp", "Guthaben", "Avoir"))}</dt>
          <dd><strong>${escapeHtml(formatMoney(ret.storeCredit.amount, ret.storeCredit.currency))}</strong>${codePart}</dd>
        </div>
      `);
    }
    if (ret.replacementOrder) {
      const rep = ret.replacementOrder;
      const repTrack = rep.trackingUrl
        ? ` · <a class="returns-link-btn" href="${escapeHtml(rep.trackingUrl)}" target="_blank" rel="noopener">${escapeHtml(t("Track replacement ↗", "Spor erstatningsordre ↗", "Ersatzlieferung verfolgen ↗", "Suivre le remplacement ↗"))}</a>`
        : rep.trackingNumber
          ? ` · ${escapeHtml(rep.trackingNumber)}`
          : "";
      outcomeRows.push(`
        <div>
          <dt>${escapeHtml(t("Replacement order", "Erstatningsordre", "Ersatzbestellung", "Commande de remplacement"))}</dt>
          <dd><strong>#${escapeHtml(rep.orderNumber)}</strong> · ${escapeHtml(orderStatusLabel(rep.status))}${repTrack}</dd>
        </div>
      `);
    }
    const outcomeHtml = outcomeRows.length
      ? `<dl class="returns-outcome-box">${outcomeRows.join("")}</dl>`
      : "";

    let shippingHtml = "";
    const ship = ret.shipping;
    if (!isCancelled) {
      if (ret.status === "REQUESTED") {
        if (ship?.status === "READY" && ship.format === "QR" && ship.printCode) {
          const labelHref = apiUrl(`/reai/customer/returns/${encodeURIComponent(ret.id)}/label`);
          shippingHtml = `
            <div class="returns-qr-box">
              <div class="returns-qr-header">
                <strong>${escapeHtml(t("PostNord QR return code", "PostNord QR-kode for retur", "PostNord-QR-Code für die Rücksendung", "Code QR de retour PostNord"))}</strong>
                <span>${escapeHtml(t("No printer needed", "Ingen skriver nødvendig", "Kein Drucker nötig", "Aucune imprimante nécessaire"))}</span>
              </div>
              ${ship.qrCodeDataUrl ? `<img class="returns-qr-img" src="${escapeHtml(ship.qrCodeDataUrl)}" alt="${escapeHtml(t("PostNord return QR code", "PostNord QR-kode for retur", "PostNord-QR-Code für die Rücksendung", "Code QR de retour PostNord"))}" width="180" height="180">` : ""}
              <p class="returns-qr-code" aria-label="${escapeHtml(t("Return code", "Returkode", "Rücksendecode", "Code de retour"))}">${escapeHtml(ship.printCode)}</p>
              <p class="returns-qr-instructions">${escapeHtml(t(
                "Pack the shoes in their original box inside protective outer packaging. Show this QR code or 6-character code at any PostNord service point — they will print and attach the return label for you. A copy has also been sent to your email.",
                "Pakk skoene i originalemballasjen med beskyttende ytteremballasje. Vis denne QR-koden eller koden på 6 tegn hos et PostNord-innleveringssted, så skriver de ut og fester returetiketten for deg. En kopi er også sendt på e-post.", "Verpacke die Schuhe in ihrem Originalkarton und einer schützenden Außenverpackung. Zeige diesen QR-Code oder den 6-stelligen Code in einer beliebigen PostNord-Filiale – dort wird das Rücksendeetikett für dich gedruckt und angebracht. Eine Kopie wurde auch an deine E-Mail-Adresse gesendet.", "Emballez les chaussures dans leur boîte d’origine, placée dans un emballage extérieur protecteur. Présentez ce code QR ou le code à 6 caractères dans n’importe quel point de service PostNord : l’étiquette de retour y sera imprimée et apposée pour vous. Une copie vous a également été envoyée par e-mail.",
              ))}</p>
              <div class="returns-qr-actions">
                <a class="returns-secondary-btn" href="${escapeHtml(labelHref)}">${escapeHtml(t("Download QR sheet (PDF)", "Last ned QR-ark (PDF)", "QR-Blatt herunterladen (PDF)", "Télécharger la fiche QR (PDF)"))}</a>
                ${ship.trackingUrl ? `<a class="returns-link-btn" href="${escapeHtml(ship.trackingUrl)}" target="_blank" rel="noopener">${escapeHtml(t("Track return ↗", "Spor retur ↗", "Rücksendung verfolgen ↗", "Suivre le retour ↗"))}</a>` : ""}
              </div>
            </div>
          `;
        } else if (ship?.status === "READY" && ship.labelAvailable) {
          const labelHref = apiUrl(`/reai/customer/returns/${encodeURIComponent(ret.id)}/label`);
          const customsHref = ship.customsInvoiceAvailable
            ? apiUrl(`/reai/customer/returns/${encodeURIComponent(ret.id)}/customs-invoice`)
            : "";
          const heading = ship.carrierName
            ? t(`${ship.carrierName} return label`, `${ship.carrierName} returetikett`, `${ship.carrierName}-Rücksendeetikett`, `Étiquette de retour ${ship.carrierName}`)
            : t("Prepaid return label", "Forhåndsbetalt returetikett", "Frankiertes Rücksendeetikett", "Étiquette de retour prépayée");
          const instructions = ship.customsInvoiceAvailable
            ? t(
              "Print and attach the return label to the outside of your parcel. A copy of both the return label and customs invoice has also been sent to your email.",
              "Skriv ut og fest returetiketten på utsiden av pakken. En kopi av både returetiketten og tollfakturaen er også sendt på e-post.", "Drucke das Rücksendeetikett aus und bringe es außen an deinem Paket an. Eine Kopie des Rücksendeetiketts und der Zollrechnung wurde auch an deine E-Mail-Adresse gesendet.", "Imprimez l’étiquette de retour et collez-la à l’extérieur de votre colis. Une copie de l’étiquette de retour et de la facture douanière vous a également été envoyée par e-mail.",
            )
            : t(
              "Print and attach the return label to the outside of your parcel. A copy has also been sent to your email.",
              "Skriv ut og fest returetiketten på utsiden av pakken. En kopi er også sendt på e-post.", "Drucke das Rücksendeetikett aus und bringe es außen an deinem Paket an. Eine Kopie wurde auch an deine E-Mail-Adresse gesendet.", "Imprimez l’étiquette de retour et collez-la à l’extérieur de votre colis. Une copie vous a également été envoyée par e-mail.",
            );
          shippingHtml = `
            <div class="returns-shipping-note">
              <strong class="returns-shipping-title">${escapeHtml(heading)}</strong>
              <p>${escapeHtml(instructions)}</p>
              <div class="returns-label-actions">
                <a class="returns-secondary-btn" href="${escapeHtml(labelHref)}">${escapeHtml(t("Download return label (PDF)", "Last ned returetikett (PDF)", "Rücksendeetikett herunterladen (PDF)", "Télécharger l’étiquette de retour (PDF)"))}</a>
                ${customsHref ? `<a class="returns-ghost-btn" href="${escapeHtml(customsHref)}">${escapeHtml(t("Download customs invoice (PDF)", "Last ned tollfaktura (PDF)", "Zollrechnung herunterladen (PDF)", "Télécharger la facture douanière (PDF)"))}</a>` : ""}
                ${ship.trackingUrl ? `<a class="returns-link-btn" href="${escapeHtml(ship.trackingUrl)}" target="_blank" rel="noopener">${escapeHtml(t("Track return ↗", "Spor retur ↗", "Rücksendung verfolgen ↗", "Suivre le retour ↗"))}</a>` : ""}
              </div>
            </div>
          `;
        } else {
          shippingHtml = `
            <div class="returns-shipping-note">
              <p>${escapeHtml(t(
                "Your request has been registered. Our team will email you return instructions shortly.",
                "Forespørselen din er registrert. Vi sender deg instruksjoner for retur på e-post så snart som mulig.", "Deine Anfrage wurde registriert. Unser Team sendet dir in Kürze die Anweisungen für die Rücksendung per E-Mail.", "Votre demande a bien été enregistrée. Notre équipe vous enverra très prochainement les instructions de retour par e-mail.",
              ))}</p>
            </div>
          `;
        }
      } else if (ship?.trackingUrl || ship?.trackingNumber) {
        const carrierLabel = ship.carrierName ? `${ship.carrierName}: ` : "";
        const trackContent = ship.trackingUrl
          ? `<a class="returns-link-btn" href="${escapeHtml(ship.trackingUrl)}" target="_blank" rel="noopener">${escapeHtml(t("Track return parcel ↗", "Spor returpakke ↗", "Rücksendepaket verfolgen ↗", "Suivre le colis retour ↗"))}</a>`
          : `<span class="returns-item-meta">${escapeHtml(carrierLabel + ship.trackingNumber)}</span>`;
        shippingHtml = `<div class="returns-transit-row">${trackContent}</div>`;
      }
    }

    const cancelHtml = ret.canCancel
      ? `
        <div class="returns-cancel-bar" data-cancel-bar="${escapeHtml(ret.id)}">
          <button type="button" class="returns-cancel-trigger" data-cancel-return-open="${escapeHtml(ret.id)}">${escapeHtml(t("Cancel request", "Avbryt forespørsel", "Anfrage stornieren", "Annuler la demande"))}</button>
          <div class="returns-cancel-confirm" data-cancel-confirm="${escapeHtml(ret.id)}" hidden>
            <p>${escapeHtml(t("Cancel this request? You can submit a new one afterward.", "Avbryte denne forespørselen? Du kan sende inn en ny etterpå.", "Diese Anfrage stornieren? Du kannst danach eine neue stellen.", "Annuler cette demande ? Vous pourrez en soumettre une nouvelle ensuite."))}</p>
            <div class="returns-cancel-actions">
              <button type="button" class="returns-ghost-btn returns-cancel-yes" data-cancel-return-confirm="${escapeHtml(ret.id)}">${escapeHtml(t("Yes, cancel", "Ja, avbryt", "Ja, stornieren", "Oui, annuler"))}</button>
              <button type="button" class="returns-ghost-btn" data-cancel-return-abort="${escapeHtml(ret.id)}">${escapeHtml(t("Keep", "Behold", "Behalten", "Conserver"))}</button>
            </div>
            <p class="returns-form-error" data-cancel-error="${escapeHtml(ret.id)}" role="alert" hidden></p>
          </div>
        </div>
      `
      : "";

    return `
      <article class="returns-submitted-card${isCancelled ? " is-cancelled" : ""}" data-return-id="${escapeHtml(ret.id)}">
        <header>
          <div class="returns-card-badges">
            <span class="returns-pill${typeInfo.cls}">${escapeHtml(typeInfo.label)}</span>
            <span class="returns-status-pill is-${escapeHtml(statusInfo.tone)}">${escapeHtml(statusInfo.label)}</span>
          </div>
          <time datetime="${escapeHtml(ret.createdAt)}">${escapeHtml(formatDate(ret.createdAt))}</time>
        </header>
        ${progressHtml}
        <ul class="returns-submitted-items">${itemsHtml}</ul>
        ${ret.comment ? `<p class="returns-submitted-comment">${escapeHtml(ret.comment)}</p>` : ""}
        ${outcomeHtml}
        ${shippingHtml}
        ${cancelHtml}
      </article>
    `;
  }

  function renderOrderForm(order) {
    const returnableLines = (order.lines || []).filter((line) => line.returnableQuantity > 0);
    if (!returnableLines.length) return "";
    const defaultSelected = returnableLines.length === 1;
    const rowsHtml = returnableLines.map((line) => {
      const optionSummary = (line.options || []).map((opt) => `${opt.name}: ${opt.value}`).join(" · ");
      const qtySelect = line.returnableQuantity > 1
        ? `<label class="returns-qty-field"><span>${escapeHtml(t("Qty", "Antall", "Anz.", "Qté"))}</span><select data-item-qty="${line.lineNumber}">${Array.from({ length: line.returnableQuantity }, (_, idx) => `<option value="${idx + 1}">${idx + 1}</option>`).join("")}</select></label>`
        : `<input type="hidden" data-item-qty="${line.lineNumber}" value="1">`;
      const hasOriginalProduct = Boolean(line.productHandle);
      const originalHandle = line.productHandle || "";
      const originalDisplayTitle = line.title.replace(/\s+[—–-]\s+[^—–-]+$/, "").trim() || line.title;
      const resolutionName = `resolution-${escapeHtml(order.id)}-${line.lineNumber}`;
      const exchangeRow = `
        <div class="returns-exchange-panel" data-exchange-field="${line.lineNumber}" hidden>
          <div class="returns-exchange-product-bar">
            <div class="returns-exchange-product-current">
              <span class="returns-exchange-kicker">${escapeHtml(t("Exchange for", "Bytt til", "Umtauschen gegen", "Échanger contre"))}</span>
              <strong data-exchange-product-name="${line.lineNumber}">${escapeHtml(hasOriginalProduct ? originalDisplayTitle : t("Choose a product", "Velg et produkt", "Produkt auswählen", "Choisir un produit"))}</strong>
            </div>
            <div class="returns-exchange-product-actions">
              <button type="button" class="returns-exchange-action" data-exchange-change-product="${line.lineNumber}">${escapeHtml(hasOriginalProduct ? t("Choose different product", "Velg annet produkt", "Anderes Produkt wählen", "Choisir un autre produit") : t("Search products", "Søk produkter", "Produkte suchen", "Rechercher des produits"))}</button>
              ${hasOriginalProduct ? `<button type="button" class="returns-exchange-action" data-exchange-reset-product="${line.lineNumber}" hidden>${escapeHtml(t("Same product", "Samme produkt", "Gleiches Produkt", "Même produit"))}</button>` : ""}
            </div>
          </div>
          <div class="returns-exchange-search" data-exchange-search="${line.lineNumber}"${hasOriginalProduct ? " hidden" : ""}>
            <input type="search" data-exchange-search-input="${line.lineNumber}" autocomplete="off" maxlength="120" aria-label="${escapeHtml(t("Search replacement product", "Søk etter erstatningsprodukt", "Ersatzprodukt suchen", "Rechercher un produit de remplacement"))}" placeholder="${escapeHtml(t("Search model or color (e.g. Cloud Boot, Allrounder, Zen)", "Søk etter modell eller farge (f.eks. Cloud Boot, Allrounder, Zen)", "Modell oder Farbe suchen (z. B. Cloud Boot, Allrounder, Zen)", "Rechercher un modèle ou une couleur (ex. Cloud Boot, Allrounder, Zen)"))}">
            <div class="returns-exchange-results" data-exchange-results="${line.lineNumber}" role="listbox" hidden></div>
          </div>
          <label class="returns-exchange-field" data-exchange-size-wrap="${line.lineNumber}"${hasOriginalProduct ? "" : " hidden"}>
            <span>${escapeHtml(t("New size / variant", "Ny størrelse / variant", "Neue Größe / Variante", "Nouvelle pointure / variante"))}</span>
            <select data-exchange-select="${line.lineNumber}" data-product-handle="${escapeHtml(originalHandle)}" data-original-handle="${escapeHtml(originalHandle)}" data-original-title="${escapeHtml(originalDisplayTitle)}" data-original-price="${escapeHtml(line.unitPrice)}" data-currency="${escapeHtml(order.currency)}" data-current-variant="${escapeHtml(line.variantId || "")}">
              <option value="">${escapeHtml(t("Loading sizes…", "Laster størrelser …", "Größen werden geladen…", "Chargement des pointures…"))}</option>
            </select>
          </label>
          <p class="returns-exchange-price-note" data-exchange-price-note="${line.lineNumber}" hidden></p>
        </div>
      `;
      return `
        <div class="returns-form-item" data-form-line="${line.lineNumber}">
          <label class="returns-check-row">
            <input type="checkbox" data-item-check="${line.lineNumber}"${defaultSelected ? " checked" : ""}>
            <span>
              <strong>${escapeHtml(line.title)}</strong>
              ${optionSummary ? `<small>${escapeHtml(optionSummary)}</small>` : ""}
            </span>
            <span class="returns-item-price">${escapeHtml(formatMoney(line.lineTotal, order.currency))}</span>
          </label>
          <div class="returns-item-controls" data-item-controls="${line.lineNumber}"${defaultSelected ? "" : " hidden"}>
            <fieldset class="returns-item-resolution">
              <legend class="sr-only">${escapeHtml(t("Choose exchange or refund", "Velg bytte eller refusjon", "Umtausch oder Rückerstattung wählen", "Choisir un échange ou un remboursement"))}</legend>
              <label class="returns-resolution-option">
                <input type="radio" name="${resolutionName}" value="EXCHANGE" data-item-resolution="${line.lineNumber}" checked>
                <span><strong>${escapeHtml(t("Exchange", "Bytte", "Umtausch", "Échange"))}</strong><small>${escapeHtml(t("Free size or item exchange", "Gratis bytte av størrelse eller vare", "Kostenloser Umtausch von Größe oder Artikel", "Échange de pointure ou d’article gratuit"))}</small></span>
              </label>
              <label class="returns-resolution-option">
                <input type="radio" name="${resolutionName}" value="REFUND" data-item-resolution="${line.lineNumber}">
                <span><strong>${escapeHtml(t("Return for refund", "Retur for refusjon", "Rückgabe gegen Rückerstattung", "Retour pour remboursement"))}</strong><small>${escapeHtml(t("Free return within 30 days", "Gratis retur innen 30 dager", "Kostenlose Rückgabe innerhalb von 30 Tagen", "Retour gratuit sous 30 jours"))}</small></span>
              </label>
            </fieldset>
            ${qtySelect}
            <label class="returns-reason-field">
              <span>${escapeHtml(t("Reason", "Årsak", "Grund", "Motif"))}</span>
              <select data-item-reason="${line.lineNumber}">${reasonOptionsHtml()}</select>
            </label>
            ${exchangeRow}
          </div>
        </div>
      `;
    }).join("");

    const multiItemLead = returnableLines.length > 1
      ? `<p class="returns-composer-lead">${escapeHtml(t("Select the items to send back — you can mix exchanges and returns in the same parcel.", "Velg varene du vil sende tilbake – du kan kombinere bytte og retur i samme pakke.", "Wähle die Artikel aus, die du zurücksenden möchtest – du kannst Umtausch und Rückgabe im selben Paket kombinieren.", "Sélectionnez les articles à renvoyer — vous pouvez combiner échanges et retours dans le même colis."))}</p>`
      : "";

    return `
      <form class="returns-composer" data-return-composer="${escapeHtml(order.id)}" hidden>
        ${multiItemLead}
        <div class="returns-form-items">${rowsHtml}</div>
        <label class="returns-comment-field">
          <span>${escapeHtml(t("Note (optional)", "Kommentar (valgfritt)", "Anmerkung (optional)", "Remarque (facultatif)"))}</span>
          <textarea data-return-comment rows="2" maxlength="500" placeholder="${escapeHtml(t("Add any details about your return or preferred exchange", "Legg til eventuelle detaljer om returen eller byttet", "Füge Details zu deiner Rückgabe oder deinem gewünschten Umtausch hinzu", "Ajoutez des précisions sur votre retour ou l’échange souhaité"))}"></textarea>
        </label>
        <p class="returns-form-error" data-return-error role="alert" hidden></p>
        <div class="returns-form-actions">
          <button type="submit" class="returns-primary-btn" data-return-submit>${escapeHtml(t("Submit exchange", "Send bytteforespørsel", "Umtausch absenden", "Envoyer la demande d’échange"))}</button>
          <button type="button" class="returns-ghost-btn" data-cancel-composer>${escapeHtml(t("Cancel", "Avbryt", "Abbrechen", "Annuler"))}</button>
        </div>
      </form>
    `;
  }

  function renderOrders(orders) {
    if (!ordersContainer) return;
    if (!orders.length) {
      ordersContainer.replaceChildren(
        h("p", { class: "returns-empty" }, t("No online orders for this email address yet. ", "Ingen bestillinger på nett for denne e-postadressen ennå. ", "Noch keine Online-Bestellungen für diese E-Mail-Adresse. ", "Aucune commande en ligne pour cette adresse e-mail pour l’instant. "), h("a", { href: `${prefix}/collections/all` }, t("See the shoes →", "Se skoene →", "Schuhe ansehen →", "Voir les chaussures →"))),
      );
      return;
    }

    const ordersMarkup = orders.map((order) => {
      const linesHtml = (order.lines || []).map((line) => {
        const returnedNote = line.returnedQuantity > 0
          ? `<span class="returns-line-badge">${escapeHtml(t(`${line.returnedQuantity} returned`, `${line.returnedQuantity} registrert i retur`, `${line.returnedQuantity} zurückgesendet`, `${line.returnedQuantity} retourné(s)`))}</span>`
          : "";
        return `
          <li>
            <div>
              <strong>${escapeHtml(line.title)}</strong>
              <span class="returns-item-meta">${line.quantity} × ${escapeHtml(formatMoney(line.unitPrice, order.currency))}</span>
              ${returnedNote}
            </div>
            <span>${escapeHtml(formatMoney(line.lineTotal, order.currency))}</span>
          </li>
        `;
      }).join("");

      const trackingHtml = (order.shipments || []).filter((s) => s.trackingNumber).map((s) => (
        s.trackingUrl
          ? `<a class="returns-link-btn" href="${escapeHtml(s.trackingUrl)}" target="_blank" rel="noopener">${escapeHtml(s.carrierName)}: ${escapeHtml(s.trackingNumber)} ↗</a>`
          : `<span class="returns-item-meta">${escapeHtml(s.carrierName)}: ${escapeHtml(s.trackingNumber)}</span>`
      )).join(" ");

      const returnsHtml = (order.returns || []).length
        ? `<div class="returns-existing-list">${order.returns.map(renderReturnCard).join("")}</div>`
        : "";

      const actionHtml = order.canReturn
        ? `<button type="button" class="returns-primary-btn" data-open-composer="${escapeHtml(order.id)}">${escapeHtml(t("Return or exchange", "Registrer retur eller bytte", "Rückgabe oder Umtausch", "Retour ou échange"))}</button>`
        : `<p class="returns-blocked-note">${escapeHtml(
          order.returnBlockedReason === "CANCELLED"
            ? t("Cancelled orders cannot be returned.", "Kansellerte bestillinger kan ikke returneres.", "Stornierte Bestellungen können nicht zurückgegeben werden.", "Les commandes annulées ne peuvent pas être retournées.")
            : order.returnBlockedReason === "ALREADY_RETURNED"
              ? t("All items on this order are already registered for return.", "Alle varer i denne bestillingen er allerede registrert for retur.", "Alle Artikel dieser Bestellung sind bereits für die Rückgabe registriert.", "Tous les articles de cette commande sont déjà enregistrés pour un retour.")
              : t("This order is not yet eligible for return.", "Denne bestillingen er ikke klar for retur ennå.", "Diese Bestellung kann noch nicht zurückgegeben werden.", "Cette commande n’est pas encore éligible au retour."),
        )}</p>`;

      return `
        <section class="returns-order-card" data-order-card="${escapeHtml(order.id)}">
          <header class="returns-order-header">
            <div>
              <h2>${escapeHtml(t("Order", "Ordre", "Bestellung", "Commande"))} ${escapeHtml(order.orderNumber)}</h2>
              <p class="returns-order-meta">
                <time datetime="${escapeHtml(order.orderedAt)}">${escapeHtml(formatDate(order.orderedAt))}</time>
                · ${escapeHtml(orderStatusLabel(order.status))}
              </p>
            </div>
            <strong class="returns-order-total">${escapeHtml(formatMoney(order.total, order.currency))}</strong>
          </header>
          <ul class="returns-order-lines">${linesHtml}</ul>
          ${trackingHtml ? `<div class="returns-order-tracking">${trackingHtml}</div>` : ""}
          ${returnsHtml}
          <div class="returns-order-footer">${actionHtml}</div>
          ${order.canReturn ? renderOrderForm(order) : ""}
        </section>
      `;
    }).join("");
    ordersContainer.replaceChildren(...parseFragmentNodes(ordersMarkup));

    // Bind composer interactions for each order
    for (const order of orders) {
      if (!order.canReturn) continue;
      const card = ordersContainer.querySelector(`[data-order-card="${CSS.escape(order.id)}"]`);
      const openBtn = card?.querySelector(`[data-open-composer="${CSS.escape(order.id)}"]`);
      const form = card?.querySelector(`[data-return-composer="${CSS.escape(order.id)}"]`);
      const cancelBtn = form?.querySelector("[data-cancel-composer]");
      const submitBtn = form?.querySelector("[data-return-submit]");
      const errorEl = form?.querySelector("[data-return-error]");
      if (!form || !openBtn) continue;

      let idempotencyKey = crypto.randomUUID();

      const itemResolution = (lineNumber) => {
        const checkedRadio = /** @type {HTMLInputElement | null} */ (
          form.querySelector(`input[data-item-resolution="${lineNumber}"]:checked`)
        );
        return checkedRadio?.value || "EXCHANGE";
      };

      const updatePriceDifference = (select) => {
        const lineNumber = select.getAttribute("data-exchange-select");
        const noteEl = form.querySelector(`[data-exchange-price-note="${lineNumber}"]`);
        if (!noteEl) return;
        const selectedOption = select.selectedOptions?.[0];
        const newPrice = Number(selectedOption?.getAttribute("data-price"));
        const originalPrice = Number(select.getAttribute("data-original-price"));
        const currency = select.getAttribute("data-currency") || order.currency || "NOK";
        if (!select.value || !Number.isFinite(newPrice) || !Number.isFinite(originalPrice) || Math.abs(newPrice - originalPrice) < 0.01) {
          noteEl.textContent = "";
          noteEl.hidden = true;
          return;
        }
        const diff = newPrice - originalPrice;
        const absFormatted = formatMoney(Math.abs(diff), currency);
        const newFormatted = formatMoney(newPrice, currency);
        noteEl.textContent = diff > 0
          ? t(
            `Selected item costs ${newFormatted} (+${absFormatted} vs. original item). Our team will follow up on the difference.`,
            `Valgt vare koster ${newFormatted} (+${absFormatted} sammenlignet med opprinnelig vare). Vi følger opp mellomlegget med deg.`, `Der ausgewählte Artikel kostet ${newFormatted} (+${absFormatted} gegenüber dem ursprünglichen Artikel). Unser Team meldet sich wegen der Differenz bei dir.`, `L’article sélectionné coûte ${newFormatted} (+${absFormatted} par rapport à l’article d’origine). Notre équipe reviendra vers vous concernant la différence.`,
          )
          : t(
            `Selected item costs ${newFormatted} (−${absFormatted} vs. original item). We will refund the difference once received.`,
            `Valgt vare koster ${newFormatted} (−${absFormatted} sammenlignet med opprinnelig vare). Vi refunderer mellomlegget når returen er mottatt.`, `Der ausgewählte Artikel kostet ${newFormatted} (−${absFormatted} gegenüber dem ursprünglichen Artikel). Wir erstatten dir die Differenz, sobald die Rücksendung eingegangen ist.`, `L’article sélectionné coûte ${newFormatted} (−${absFormatted} par rapport à l’article d’origine). Nous vous rembourserons la différence dès réception du retour.`,
          );
        noteEl.hidden = false;
      };

      /** @param {HTMLSelectElement} select */
      const populateExchangeSelect = async (select) => {
        const lineNumber = select.getAttribute("data-exchange-select");
        const handle = select.getAttribute("data-product-handle") || "";
        const sizeWrap = form.querySelector(`[data-exchange-size-wrap="${lineNumber}"]`);
        if (!handle) {
          if (sizeWrap) /** @type {HTMLElement} */ (sizeWrap).hidden = true;
          select.replaceChildren(h("option", { value: "" }, t("Choose a product above first", "Velg et produkt ovenfor først", "Wähle zuerst oben ein Produkt aus", "Choisissez d’abord un produit ci-dessus")));
          updatePriceDifference(select);
          return;
        }
        if (sizeWrap) /** @type {HTMLElement} */ (sizeWrap).hidden = false;
        if (select.dataset.loadedHandle === handle) return;
        select.dataset.loadedHandle = handle;
        select.replaceChildren(h("option", { value: "" }, t("Loading sizes…", "Laster størrelser …", "Größen werden geladen…", "Chargement des pointures…")));
        updatePriceDifference(select);
        const currentVariantId = select.getAttribute("data-current-variant");
        const productData = await loadExchangeOptions(handle);
        if (select.getAttribute("data-product-handle") !== handle) return;
        const nameEl = form.querySelector(`[data-exchange-product-name="${lineNumber}"]`);
        if (nameEl && productData.title) nameEl.textContent = productData.title;
        const variants = productData.variants || [];
        const availableVariants = variants.filter((v) => v.available !== false);
        const autoSelectId = variants.length === 1 && availableVariants.length === 1 && variants[0].id !== currentVariantId
          ? variants[0].id
          : "";
        const options = [
          h("option", { value: "" }, t("Choose a new size (or describe in note)", "Velg ny størrelse (eller skriv i kommentarfeltet)", "Neue Größe wählen (oder in der Anmerkung beschreiben)", "Choisissez une nouvelle pointure (ou précisez-la dans la remarque)")),
          ...variants.map((variant) => {
            const isCurrent = variant.id === currentVariantId;
            const soldOut = variant.available === false;
            const suffix = isCurrent
              ? t(" (current size)", " (nåværende størrelse)", " (aktuelle Größe)", " (pointure actuelle)")
              : soldOut
                ? t(" — Sold out", " – utsolgt", " — Ausverkauft", " — Épuisé")
                : "";
            return h("option", {
              value: variant.id,
              "data-price": variant.price != null ? variant.price : null,
              disabled: soldOut,
              selected: variant.id === autoSelectId,
            }, variant.label + suffix);
          }),
        ];
        select.replaceChildren(...options);
        updatePriceDifference(select);
      };

      const syncExchangeVisibility = async () => {
        const checkedBoxes = [...form.querySelectorAll("[data-item-check]:checked")];
        const resolutions = new Set(
          checkedBoxes.map((box) => itemResolution(box.getAttribute("data-item-check") || "")),
        );
        if (submitBtn) {
          if (resolutions.has("EXCHANGE") && resolutions.has("REFUND")) {
            submitBtn.textContent = t("Submit return & exchange", "Send retur og bytte", "Rückgabe & Umtausch absenden", "Envoyer le retour et l’échange");
          } else if (resolutions.size === 1 && resolutions.has("REFUND")) {
            submitBtn.textContent = t("Submit return", "Send returforespørsel", "Rückgabe absenden", "Envoyer la demande de retour");
          } else {
            submitBtn.textContent = t("Submit exchange", "Send bytteforespørsel", "Umtausch absenden", "Envoyer la demande d’échange");
          }
        }
        const selects = /** @type {NodeListOf<HTMLSelectElement>} */ (form.querySelectorAll("[data-exchange-select]"));
        for (const select of selects) {
          const lineNumber = select.getAttribute("data-exchange-select") || "";
          const field = /** @type {HTMLElement | null} */ (form.querySelector(`[data-exchange-field="${lineNumber}"]`));
          const checked = Boolean(/** @type {HTMLInputElement | null} */ (form.querySelector(`[data-item-check="${lineNumber}"]`))?.checked);
          const isExchange = itemResolution(lineNumber) === "EXCHANGE";
          if (field) field.hidden = !isExchange || !checked;
          if (isExchange && checked) {
            populateExchangeSelect(select);
          }
        }
      };

      /** @type {Map<string, { timer: ReturnType<typeof setTimeout> | null, controller: AbortController | null }>} */
      const searchState = new Map();

      const setExchangeProduct = (lineNumber, handle, title) => {
        const select = /** @type {HTMLSelectElement | null} */ (form.querySelector(`[data-exchange-select="${lineNumber}"]`));
        const nameEl = form.querySelector(`[data-exchange-product-name="${lineNumber}"]`);
        const searchBox = /** @type {HTMLElement | null} */ (form.querySelector(`[data-exchange-search="${lineNumber}"]`));
        const searchInput = /** @type {HTMLInputElement | null} */ (form.querySelector(`[data-exchange-search-input="${lineNumber}"]`));
        const resultsEl = /** @type {HTMLElement | null} */ (form.querySelector(`[data-exchange-results="${lineNumber}"]`));
        const resetBtn = /** @type {HTMLElement | null} */ (form.querySelector(`[data-exchange-reset-product="${lineNumber}"]`));
        if (!select) return;
        const originalHandle = select.getAttribute("data-original-handle") || "";
        select.setAttribute("data-product-handle", handle);
        delete select.dataset.loadedHandle;
        if (nameEl) nameEl.textContent = title || select.getAttribute("data-original-title") || "";
        if (resetBtn) resetBtn.hidden = !originalHandle || handle === originalHandle;
        if (searchBox) searchBox.hidden = true;
        if (searchInput) searchInput.value = "";
        if (resultsEl) {
          resultsEl.replaceChildren();
          resultsEl.hidden = true;
        }
        idempotencyKey = crypto.randomUUID();
        populateExchangeSelect(select);
      };

      form.addEventListener("click", (event) => {
        const target = /** @type {HTMLElement | null} */ (event.target);
        const changeBtn = target?.closest("[data-exchange-change-product]");
        if (changeBtn) {
          const lineNumber = changeBtn.getAttribute("data-exchange-change-product");
          const searchBox = /** @type {HTMLElement | null} */ (form.querySelector(`[data-exchange-search="${lineNumber}"]`));
          const searchInput = /** @type {HTMLInputElement | null} */ (form.querySelector(`[data-exchange-search-input="${lineNumber}"]`));
          if (searchBox) {
            searchBox.hidden = !searchBox.hidden;
            if (!searchBox.hidden) searchInput?.focus();
          }
          return;
        }
        const resetBtn = target?.closest("[data-exchange-reset-product]");
        if (resetBtn) {
          const lineNumber = resetBtn.getAttribute("data-exchange-reset-product");
          const select = form.querySelector(`[data-exchange-select="${lineNumber}"]`);
          const originalHandle = select?.getAttribute("data-original-handle") || "";
          const originalTitle = select?.getAttribute("data-original-title") || "";
          if (lineNumber && originalHandle) setExchangeProduct(lineNumber, originalHandle, originalTitle);
          return;
        }
        const resultBtn = target?.closest("[data-exchange-pick-handle]");
        if (resultBtn) {
          const lineNumber = resultBtn.getAttribute("data-exchange-pick-line");
          const handle = resultBtn.getAttribute("data-exchange-pick-handle") || "";
          const title = resultBtn.getAttribute("data-exchange-pick-title") || "";
          if (lineNumber && handle) setExchangeProduct(lineNumber, handle, title);
        }
      });

      form.addEventListener("input", (event) => {
        const target = /** @type {HTMLElement | null} */ (event.target);
        if (!target?.matches("[data-exchange-search-input]")) return;
        const input = /** @type {HTMLInputElement} */ (target);
        const lineNumber = input.getAttribute("data-exchange-search-input") || "";
        const resultsEl = /** @type {HTMLElement | null} */ (form.querySelector(`[data-exchange-results="${lineNumber}"]`));
        if (!resultsEl) return;
        const state = searchState.get(lineNumber) || { timer: null, controller: null };
        if (state.timer) clearTimeout(state.timer);
        if (state.controller) state.controller.abort();
        const query = input.value.trim();
        if (query.length < 2) {
          resultsEl.replaceChildren();
          resultsEl.hidden = true;
          searchState.set(lineNumber, { timer: null, controller: null });
          return;
        }
        const timer = setTimeout(async () => {
          const controller = new AbortController();
          searchState.set(lineNumber, { timer: null, controller });
          try {
            const { currency, products } = await searchExchangeProducts(query, controller.signal);
            if (controller.signal.aborted) return;
            if (!products.length) {
              resultsEl.replaceChildren(h("p", { class: "returns-exchange-empty" }, t("No matching products found.", "Fant ingen produkter som passer.", "Keine passenden Produkte gefunden.", "Aucun produit correspondant.")));
              resultsEl.hidden = false;
              return;
            }
            resultsEl.replaceChildren(...products.map((product) => h("button", {
              type: "button",
              class: "returns-exchange-result",
              role: "option",
              "data-exchange-pick-line": lineNumber,
              "data-exchange-pick-handle": product.handle,
              "data-exchange-pick-title": product.title,
            },
              product.image
                ? h("img", { src: product.image, alt: "", width: 48, height: 48, loading: "lazy" })
                : h("span", { class: "returns-exchange-thumb-placeholder", "aria-hidden": "true" }),
              h("span", { class: "returns-exchange-result-copy" },
                h("strong", null, product.title),
                product.price != null ? h("small", null, formatMoney(product.price, currency)) : null,
              ),
            )));
            resultsEl.hidden = false;
          } catch (error) {
            if (/** @type {Error} */ (error)?.name !== "AbortError") {
              resultsEl.replaceChildren(h("p", { class: "returns-exchange-empty" }, t("Could not search products right now.", "Kunne ikke søke i produkter akkurat nå.", "Die Produktsuche ist gerade nicht möglich.", "Impossible de rechercher des produits pour le moment.")));
              resultsEl.hidden = false;
            }
          }
        }, 180);
        searchState.set(lineNumber, { timer, controller: null });
      });

      const footer = openBtn.closest(".returns-order-footer");
      openBtn.addEventListener("click", () => {
        form.hidden = false;
        openBtn.hidden = true;
        if (footer) /** @type {HTMLElement} */ (footer).hidden = true;
        idempotencyKey = crypto.randomUUID();
        syncExchangeVisibility();
      });

      cancelBtn?.addEventListener("click", () => {
        form.hidden = true;
        openBtn.hidden = false;
        if (footer) /** @type {HTMLElement} */ (footer).hidden = false;
        if (errorEl) {
          errorEl.textContent = "";
          errorEl.hidden = true;
        }
      });

      form.addEventListener("change", (event) => {
        const target = /** @type {HTMLElement} */ (event.target);
        if (target?.matches("[data-item-check]")) {
          const lineNumber = target.getAttribute("data-item-check");
          const controls = form.querySelector(`[data-item-controls="${lineNumber}"]`);
          if (controls) controls.hidden = !/** @type {HTMLInputElement} */ (target).checked;
        }
        if (target?.matches("[data-exchange-select]")) {
          updatePriceDifference(/** @type {HTMLSelectElement} */ (target));
        }
        idempotencyKey = crypto.randomUUID();
        syncExchangeVisibility();
      });

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (errorEl) {
          errorEl.textContent = "";
          errorEl.hidden = true;
        }
        const checkedBoxes = [...form.querySelectorAll("[data-item-check]:checked")];
        if (!checkedBoxes.length) {
          if (errorEl) {
            errorEl.textContent = t("Select at least one item.", "Velg minst én vare.", "Wähle mindestens einen Artikel aus.", "Sélectionnez au moins un article.");
            errorEl.hidden = false;
          }
          return;
        }
        const items = checkedBoxes.map((checkbox) => {
          const lineAttr = checkbox.getAttribute("data-item-check") || "";
          const lineNumber = Number(lineAttr);
          const resolution = itemResolution(lineAttr);
          const qtyEl = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (form.querySelector(`[data-item-qty="${lineNumber}"]`));
          const reasonEl = /** @type {HTMLSelectElement | null} */ (form.querySelector(`[data-item-reason="${lineNumber}"]`));
          const exchangeEl = /** @type {HTMLSelectElement | null} */ (form.querySelector(`[data-exchange-select="${lineNumber}"]`));
          const quantity = Number(qtyEl?.value || 1);
          const reason = reasonEl?.value?.trim() || undefined;
          const exchangeVariantId = resolution === "EXCHANGE" && exchangeEl?.value ? exchangeEl.value : undefined;
          return {
            lineNumber,
            quantity,
            resolution,
            ...(reason ? { reason } : {}),
            ...(exchangeVariantId ? { exchangeVariantId } : {}),
          };
        });
        const commentEl = /** @type {HTMLTextAreaElement | null} */ (form.querySelector("[data-return-comment]"));
        const comment = commentEl?.value?.trim() || undefined;

        if (submitBtn) submitBtn.disabled = true;
        try {
          const response = await fetch(apiUrl("/reai/customer/returns"), {
            method: "POST",
            credentials: "same-origin",
            headers: {
              "Content-Type": "application/json",
              "Idempotency-Key": idempotencyKey,
            },
            body: JSON.stringify({
              orderId: order.id,
              items,
              ...(comment ? { comment } : {}),
            }),
          });
          if (response.status === 401) {
            showSignedOut();
            setAuthMessage(t("Your session expired. Please sign in again.", "Økten din er utløpt. Logg inn på nytt.", "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.", "Votre session a expiré. Veuillez vous reconnecter."), true);
            return;
          }
          if (!response.ok) {
            const msg = await extractError(response, t("Could not submit your request. Please try again.", "Kunne ikke sende forespørselen. Prøv igjen.", "Deine Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.", "Impossible d’envoyer votre demande. Veuillez réessayer."));
            if (errorEl) {
              errorEl.textContent = msg;
              errorEl.hidden = false;
            }
            return;
          }
          const created = await response.json();
          await loadSessionAndOrders(created.id);
        } catch {
          if (errorEl) {
            errorEl.textContent = t("Connection error. Please try again.", "Tilkoblingsfeil. Prøv igjen.", "Verbindungsfehler. Bitte versuche es erneut.", "Erreur de connexion. Veuillez réessayer.");
            errorEl.hidden = false;
          }
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  }

  ordersContainer?.addEventListener("click", async (event) => {
    const target = /** @type {HTMLElement | null} */ (event.target);
    const openBtn = /** @type {HTMLButtonElement | null} */ (target?.closest("[data-cancel-return-open]"));
    if (openBtn) {
      const returnId = openBtn.getAttribute("data-cancel-return-open") || "";
      const confirmEl = /** @type {HTMLElement | null} */ (ordersContainer.querySelector(`[data-cancel-confirm="${CSS.escape(returnId)}"]`));
      openBtn.hidden = true;
      if (confirmEl) confirmEl.hidden = false;
      return;
    }
    const abortBtn = /** @type {HTMLButtonElement | null} */ (target?.closest("[data-cancel-return-abort]"));
    if (abortBtn) {
      const returnId = abortBtn.getAttribute("data-cancel-return-abort") || "";
      const confirmEl = /** @type {HTMLElement | null} */ (ordersContainer.querySelector(`[data-cancel-confirm="${CSS.escape(returnId)}"]`));
      const triggerBtn = /** @type {HTMLButtonElement | null} */ (ordersContainer.querySelector(`[data-cancel-return-open="${CSS.escape(returnId)}"]`));
      const errEl = /** @type {HTMLElement | null} */ (ordersContainer.querySelector(`[data-cancel-error="${CSS.escape(returnId)}"]`));
      if (confirmEl) confirmEl.hidden = true;
      if (triggerBtn) triggerBtn.hidden = false;
      if (errEl) {
        errEl.textContent = "";
        errEl.hidden = true;
      }
      return;
    }
    const confirmBtn = /** @type {HTMLButtonElement | null} */ (target?.closest("[data-cancel-return-confirm]"));
    if (confirmBtn) {
      const returnId = confirmBtn.getAttribute("data-cancel-return-confirm") || "";
      const errEl = /** @type {HTMLElement | null} */ (ordersContainer.querySelector(`[data-cancel-error="${CSS.escape(returnId)}"]`));
      if (errEl) {
        errEl.textContent = "";
        errEl.hidden = true;
      }
      confirmBtn.disabled = true;
      try {
        const response = await fetch(apiUrl(`/reai/customer/returns/${encodeURIComponent(returnId)}`), {
          method: "DELETE",
          credentials: "same-origin",
        });
        if (response.status === 401) {
          showSignedOut();
          setAuthMessage(t("Your session expired. Please sign in again.", "Økten din er utløpt. Logg inn på nytt.", "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.", "Votre session a expiré. Veuillez vous reconnecter."), true);
          return;
        }
        if (!response.ok) {
          const msg = await extractError(response, t("This return can no longer be cancelled.", "Denne returen kan ikke lenger kanselleres.", "Diese Rückgabe kann nicht mehr storniert werden.", "Ce retour ne peut plus être annulé."));
          if (errEl) {
            errEl.textContent = msg;
            errEl.hidden = false;
          }
          return;
        }
        await loadSessionAndOrders();
      } catch {
        if (errEl) {
          errEl.textContent = t("Connection error. Please try again.", "Tilkoblingsfeil. Prøv igjen.", "Verbindungsfehler. Bitte versuche es erneut.", "Erreur de connexion. Veuillez réessayer.");
          errEl.hidden = false;
        }
      } finally {
        confirmBtn.disabled = false;
      }
    }
  });

  if (location.hash === "#customer-portal") showAuthMode("link");
  // "What can we help with?": online orders sign in, store purchases and recycling get their own short answer.
  const choiceButtons = [...portal.querySelectorAll("[data-returns-choice]")];
  const choicePanels = [...portal.querySelectorAll("[data-returns-choice-panel]")];
  const showChoice = (choice) => {
    choiceButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.returnsChoice === choice)));
    choicePanels.forEach((panel) => { panel.hidden = panel.dataset.returnsChoicePanel !== choice; });
  };
  choiceButtons.forEach((button) => button.addEventListener("click", () => showChoice(button.dataset.returnsChoice)));
  portal.querySelectorAll("[data-returns-choice-go]").forEach((button) => button.addEventListener("click", () => showChoice(button.dataset.returnsChoiceGo)));
  if (new URLSearchParams(location.search).get("choice") === "recycle") showChoice("recycle");
  toggleLinkBtn?.addEventListener("click", () => showAuthMode("link"));
  toggleOrderBtn?.addEventListener("click", () => showAuthMode("order"));

  orderForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    setAuthMessage("");
    const data = new FormData(/** @type {HTMLFormElement} */ (orderForm));
    const email = String(data.get("email") || "").trim();
    const orderNumber = String(data.get("orderNumber") || "").trim();
    const button = /** @type {HTMLButtonElement | null} */ (orderForm.querySelector('button[type="submit"]'));
    if (button) button.disabled = true;
    try {
      const response = await fetch(apiUrl("/reai/customer/login"), {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, orderNumber }),
      });
      if (!response.ok) {
        const message = response.status === 401
          ? t("We couldn’t match that email and order number. Check your order confirmation or request a sign-in link by email.", "Vi fant ingen bestilling som passer med denne e-postadressen og ordrenummeret. Sjekk ordrebekreftelsen eller be om en innloggingslenke på e-post.", "Wir konnten diese E-Mail-Adresse und Bestellnummer nicht zuordnen. Prüfe deine Bestellbestätigung oder fordere einen Anmeldelink per E-Mail an.", "Nous n’avons pas pu associer cette adresse e-mail à ce numéro de commande. Vérifiez votre confirmation de commande ou demandez un lien de connexion par e-mail.")
          : await extractError(response, t("Could not sign in. Please try again.", "Kunne ikke logge inn. Prøv igjen.", "Anmeldung fehlgeschlagen. Bitte versuche es erneut.", "Connexion impossible. Veuillez réessayer."));
        setAuthMessage(message, true);
        return;
      }
      await loadSessionAndOrders();
    } catch {
      setAuthMessage(t("Connection error. Please try again.", "Tilkoblingsfeil. Prøv igjen.", "Verbindungsfehler. Bitte versuche es erneut.", "Erreur de connexion. Veuillez réessayer."), true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  linkForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    setAuthMessage("");
    const data = new FormData(/** @type {HTMLFormElement} */ (linkForm));
    const email = String(data.get("email") || "").trim();
    const button = /** @type {HTMLButtonElement | null} */ (linkForm.querySelector('button[type="submit"]'));
    if (button) button.disabled = true;
    try {
      const response = await fetch(apiUrl("/reai/customer/login-link"), {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        const message = await extractError(response, t("Could not send the sign-in link. Please try again.", "Kunne ikke sende innloggingslenken. Prøv igjen.", "Der Anmeldelink konnte nicht gesendet werden. Bitte versuche es erneut.", "Impossible d’envoyer le lien de connexion. Veuillez réessayer."));
        setAuthMessage(message, true);
        return;
      }
      setAuthMessage(t(
        "Check your email. If you have shopped or recycled with us using this address, we’ve sent a one-time sign-in link valid for 30 minutes.",
        "Sjekk e-posten din. Har du handlet eller resirkulert hos oss med denne adressen, har vi sendt en engangslenke som er gyldig i 30 minutter.", "Prüfe dein E-Mail-Postfach. Wenn du mit dieser Adresse bei uns eingekauft oder recycelt hast, haben wir dir einen einmaligen Anmeldelink gesendet, der 30 Minuten gültig ist.", "Consultez votre boîte e-mail. Si vous avez acheté ou recyclé chez nous avec cette adresse, nous vous avons envoyé un lien de connexion à usage unique, valable 30 minutes.",
      ), false);
    } catch {
      setAuthMessage(t("Connection error. Please try again.", "Tilkoblingsfeil. Prøv igjen.", "Verbindungsfehler. Bitte versuche es erneut.", "Erreur de connexion. Veuillez réessayer."), true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  logoutBtn?.addEventListener("click", async () => {
    await fetch(apiUrl("/reai/customer/logout"), { method: "POST", credentials: "same-origin" }).catch(() => null);
    showSignedOut();
    showAuthMode("link");
  });

  const url = new URL(window.location.href);
  if (url.searchParams.get("loginError") === "expired") {
    setAuthMessage(t("That sign-in link has expired or was already used. Sign in below or request a new link.", "Innloggingslenken er utløpt eller allerede brukt. Logg inn nedenfor eller be om en ny lenke.", "Dieser Anmeldelink ist abgelaufen oder wurde bereits verwendet. Melde dich unten an oder fordere einen neuen Link an.", "Ce lien de connexion a expiré ou a déjà été utilisé. Connectez-vous ci-dessous ou demandez un nouveau lien."), true);
    url.searchParams.delete("loginError");
    window.history.replaceState({}, "", url.pathname + url.search);
  }

  // Silently check for an active customer session cookie
  loadSessionAndOrders();
}
