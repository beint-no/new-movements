// Customer pages for self-service recycling: /pages/recycle/register (form) and
// /pages/recycle/status (label, QR code and discount code). public/assets/recycle.js drives both;
// recycling.mjs holds the server side. The status page reads its id and key from the URL
// fragment, so they never reach a server log or a Referer header.

import { translator } from "./locales.mjs";
import { RECYCLING_MAX_PAIRS, RECYCLING_PERCENT_PER_PAIR } from "./recycling.mjs";

const escape = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

// Every ISO 3166-1 country the carriers deliver to; names come from Intl.DisplayNames.
const COUNTRIES = "AD AE AF AG AI AL AM AO AR AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IS IT JE JM JO JP KE KG KH KI KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV MA MC MD ME MG MH MK ML MN MO MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PT PW PY QA RE RO RS RW SA SB SC SE SG SI SK SL SM SN SR ST SV SX SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VC VE VG VI VN VU WS XK YE YT ZA ZM ZW".split(" ");

const displayLocale = (locale) => (locale === "nb-NO" ? "nb" : locale === "de" ? "de" : locale === "fr" ? "fr" : "en");

function countryOptions(locale, selected) {
  let names;
  try {
    names = new Intl.DisplayNames([displayLocale(locale)], { type: "region" });
  } catch {
    names = null;
  }
  return COUNTRIES
    .map((code) => ({ code, name: names?.of(code) || code }))
    .sort((a, b) => a.name.localeCompare(b.name, displayLocale(locale)))
    .map(({ code, name }) => `<option value="${code}"${code === selected ? " selected" : ""}>${escape(name)}</option>`)
    .join("");
}

// One entry per model (colour dropped), with a shop photo the AI check can compare against.
export function recyclingModels(products, imageUrl) {
  const models = new Map();
  for (const product of products) {
    const name = String(product.title || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (!name || models.has(name)) continue;
    models.set(name, { name, image: imageUrl(product.images?.[0], 640) || "" });
  }
  return [...models.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function renderRecycleRegisterBody(store, models, turnstileSiteKey) {
  const t = translator(store?.locale);
  const country = store?.countryCode || (store?.locale === "nb-NO" ? "NO" : "");
  const modelOptions = models.map((model) => `<option value="${escape(model.name)}" data-reference="${escape(model.image)}">${escape(model.name)}</option>`).join("");
  const pair = `<fieldset class="recycle-pair" data-recycle-pair>
      <legend>${t("Pair", "Par", "Paar", "Paire")} <span data-pair-number>1</span></legend>
      <label><span>${t("Model", "Modell", "Modell", "Modèle")}</span>
        <select name="model" required data-recycle-model>
          <option value="">${t("Choose a model", "Velg modell", "Modell wählen", "Choisir un modèle")}</option>
          ${modelOptions}
          <option value="__other">${t("Older or other New Movements model", "Eldre eller annen New Movements-modell", "Älteres oder anderes New Movements Modell", "Modèle New Movements plus ancien ou autre")}</option>
        </select>
      </label>
      <label data-recycle-other hidden><span>${t("Model name", "Modellnavn", "Modellname", "Nom du modèle")}</span><input name="otherModel" maxlength="100" placeholder="${t("e.g. Classic", "f.eks. Classic", "z. B. Classic", "ex. Classic")}"></label>
      <label><span>${t("Photo of the shoes", "Bilde av skoene", "Foto der Schuhe", "Photo des chaussures")}</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/heic" required></label>
      <p class="recycle-hint">${t("Show the New Movements logo or name on the tongue, heel, insole or label, and the whole shoe if you can.", "Vis New Movements-logoen eller navnet på tungen, hælen, innersålen eller merkelappen, og gjerne hele skoen.", "Zeig das New Movements Logo oder den Namen auf Zunge, Ferse, Innensohle oder Etikett und möglichst den ganzen Schuh.", "Montrez le logo ou le nom New Movements sur la languette, le talon, la semelle intérieure ou l’étiquette, et si possible la chaussure entière.")}</p>
      <img class="recycle-preview" alt="" hidden data-recycle-preview>
      <button type="button" class="recycle-remove" data-recycle-remove hidden>${t("Remove this pair", "Fjern dette paret", "Dieses Paar entfernen", "Retirer cette paire")}</button>
    </fieldset>`;
  return `<section class="static-page recycle-flow" data-recycle-page="register">
    <div class="recycle-intro">
      <p class="eyebrow">${t("Recycling", "Resirkulering", "Recycling", "Recyclage")}</p>
      <h1>${t("Recycle your shoes", "Resirkuler skoene dine", "Recycle deine Schuhe", "Recyclez vos chaussures")}</h1>
      <p>${t(
        `Register your worn-out New Movements shoes. We look at the photos and email you a free return label, usually within two working days. Then you drop the parcel off. When PostNord or DHL has scanned it, you get a personal code: ${RECYCLING_PERCENT_PER_PAIR}% off shoes for every pair, up to 100%. The code is valid for 24 months and is used in one order.`,
        `Registrer de utslitte New Movements-skoene dine. Vi ser på bildene og sender deg en gratis returlapp på e-post, vanligvis innen to virkedager. Så leverer du pakken. Når PostNord eller DHL har skannet den, får du en personlig kode: ${RECYCLING_PERCENT_PER_PAIR} % rabatt på sko for hvert par, opptil 100 %. Koden gjelder i 24 måneder og brukes i én bestilling.`,
        `Registriere deine abgetragenen New Movements Schuhe. Wir sehen uns die Fotos an und schicken dir ein kostenloses Rücksendeetikett per E-Mail, meist innerhalb von zwei Werktagen. Dann gibst du das Paket ab. Sobald PostNord oder DHL es gescannt hat, bekommst du einen persönlichen Code: ${RECYCLING_PERCENT_PER_PAIR} % Rabatt auf Schuhe pro Paar, bis zu 100 %. Der Code gilt 24 Monate für eine Bestellung.`,
        `Enregistrez vos chaussures New Movements usées. Nous regardons les photos et vous envoyons une étiquette de retour gratuite par e-mail, généralement sous deux jours ouvrés. Vous déposez ensuite le colis. Dès que PostNord ou DHL l’a scanné, vous recevez un code personnel : ${RECYCLING_PERCENT_PER_PAIR} % de réduction sur les chaussures par paire, jusqu’à 100 %. Le code est valable 24 mois pour une commande.`)}</p>
      <ol class="recycle-steps">
        <li>${t("Add each pair with a photo", "Legg inn hvert par med et bilde", "Jedes Paar mit Foto hinzufügen", "Ajoutez chaque paire avec une photo")}</li>
        <li>${t("We email you a free label: PostNord QR in Norway, DHL everywhere else", "Du får en gratis returlapp på e-post: PostNord-QR i Norge, DHL i resten av verden", "Kostenloses Etikett per E-Mail: PostNord-QR in Norwegen, DHL überall sonst", "Étiquette gratuite par e-mail : QR PostNord en Norvège, DHL partout ailleurs")}</li>
        <li>${t("Drop off the parcel. The code appears when it is scanned", "Lever pakken. Koden kommer når den er skannet", "Paket abgeben. Der Code erscheint nach dem Scan", "Déposez le colis. Le code apparaît après le scan")}</li>
      </ol>
    </div>
    <form class="recycle-form" data-recycle-form data-turnstile="${escape(turnstileSiteKey)}" data-turnstile-action="recycle" data-max-pairs="${RECYCLING_MAX_PAIRS}" novalidate>
      <div data-recycle-pairs>${pair}</div>
      <button type="button" class="returns-ghost-btn recycle-add" data-recycle-add>${t("Add another pair", "Legg til et par til", "Weiteres Paar hinzufügen", "Ajouter une autre paire")}</button>
      <p class="recycle-total" data-recycle-total aria-live="polite"></p>
      <fieldset class="recycle-contact">
        <legend>${t("Where we send the label", "Hvor vi sender returlappen", "Wohin wir das Etikett senden", "Où envoyer l’étiquette")}</legend>
        <label><span>${t("Full name", "Fullt navn", "Vollständiger Name", "Nom complet")}</span><input name="customerName" autocomplete="name" maxlength="120" required></label>
        <label><span>${t("Email address", "E-postadresse", "E-Mail-Adresse", "Adresse e-mail")}</span><input type="email" name="customerEmail" autocomplete="email" maxlength="254" required></label>
        <label><span>${t("Mobile number with country code", "Mobilnummer med landskode", "Handynummer mit Ländervorwahl", "Numéro de mobile avec indicatif")}</span><input type="tel" name="phone" autocomplete="tel" maxlength="20" placeholder="+47 912 34 567" required></label>
        <label><span>${t("Address", "Adresse", "Adresse", "Adresse")}</span><input name="addressLine1" autocomplete="address-line1" maxlength="120" required></label>
        <label><span>${t("Address line 2 (optional)", "Adresselinje 2 (valgfritt)", "Adresszeile 2 (optional)", "Complément d’adresse (facultatif)")}</span><input name="addressLine2" autocomplete="address-line2" maxlength="120"></label>
        <div class="recycle-row">
          <label><span>${t("Postcode", "Postnummer", "Postleitzahl", "Code postal")}</span><input name="postalCode" autocomplete="postal-code" maxlength="16" required></label>
          <label><span>${t("City", "Sted", "Ort", "Ville")}</span><input name="city" autocomplete="address-level2" maxlength="80" required></label>
        </div>
        <label><span>${t("Country", "Land", "Land", "Pays")}</span><select name="countryCode" autocomplete="country" required><option value="">${t("Choose country", "Velg land", "Land wählen", "Choisir le pays")}</option>${countryOptions(store?.locale, country)}</select></label>
      </fieldset>
      <label class="recycle-consent"><input type="checkbox" name="consent" required> <span>${t(
        "I agree that New Movements checks the photos and keeps them for up to 90 days after the case is closed. See our <a href=\"/policies/privacy-policy\">privacy policy</a>.",
        "Jeg godtar at New Movements sjekker bildene og lagrer dem i inntil 90 dager etter at saken er avsluttet. Se <a href=\"/policies/privacy-policy\">personvernerklæringen</a>.",
        "Ich bin einverstanden, dass New Movements die Fotos prüft und sie bis zu 90 Tage nach Abschluss des Falls speichert. Siehe <a href=\"/policies/privacy-policy\">Datenschutzerklärung</a>.",
        "J’accepte que New Movements vérifie les photos et les conserve jusqu’à 90 jours après la clôture du dossier. Voir la <a href=\"/policies/privacy-policy\">politique de confidentialité</a>.")}</span></label>
      <p class="recycle-error" data-recycle-error role="alert" hidden></p>
      <button type="submit" class="returns-primary-btn recycle-submit" data-recycle-submit>${t("Register my shoes", "Registrer skoene", "Schuhe registrieren", "Enregistrer mes chaussures")}</button>
      <p class="recycle-hint">${t("Checking the photos takes up to a minute.", "Det tar opptil ett minutt å sjekke bildene.", "Die Prüfung der Fotos dauert bis zu einer Minute.", "La vérification des photos prend jusqu’à une minute.")}</p>
    </form>
    <section class="recycle-result" data-recycle-result aria-live="polite" hidden></section>
    <noscript><p>${t("JavaScript is required to register shoes online. You can also bring them to our store at Steen & Strøm in Oslo.", "JavaScript kreves for å registrere sko på nett. Du kan også ta dem med til butikken vår på Steen &amp; Strøm i Oslo.", "Für die Online-Registrierung ist JavaScript erforderlich. Du kannst die Schuhe auch in unseren Store bei Steen &amp; Strøm in Oslo bringen.", "JavaScript est requis pour enregistrer des chaussures en ligne. Vous pouvez aussi les apporter dans notre boutique à Steen &amp; Strøm à Oslo.")}</p></noscript>
  </section>`;
}

export function renderRecycleStatusBody(store) {
  const t = translator(store?.locale);
  return `<section class="static-page recycle-flow" data-recycle-page="status">
    <p class="eyebrow">${t("Recycling", "Resirkulering", "Recycling", "Recyclage")}</p>
    <h1>${t("Your recycling", "Resirkuleringen din", "Dein Recycling", "Votre recyclage")}</h1>
    <section class="recycle-result" data-recycle-result aria-live="polite"><p>${t("Loading…", "Laster …", "Wird geladen …", "Chargement…")}</p></section>
    <p><a href="/pages/recycle/register">${t("Register more shoes", "Registrer flere sko", "Weitere Schuhe registrieren", "Enregistrer d’autres chaussures")}</a> · <a href="/pages/help#recycle">${t("Questions about recycling", "Spørsmål om resirkulering", "Fragen zum Recycling", "Questions sur le recyclage")}</a></p>
  </section>`;
}
