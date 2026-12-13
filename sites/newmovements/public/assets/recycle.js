// Self-service recycling in the browser: the form on /pages/recycle/register and the status
// page /pages/recycle/status#id=…&key=…. The server side is sites/newmovements/recycling.mjs.
import { humanCheck, humanToken, spendHumanToken } from './turnstile.js';

const lang = document.documentElement.lang || 'en';
const t = (en, nb, de, fr) => (lang.startsWith('fr') ? fr : lang.startsWith('de') ? de : lang.startsWith('nb') || lang.startsWith('no') ? nb : en);
const prefix = (location.pathname.match(/^\/(nb|de|fr)(?=\/)/) || [''])[0];
const locale = lang.startsWith('nb') || lang.startsWith('no') ? 'nb-NO' : lang.startsWith('de') ? 'de' : lang.startsWith('fr') ? 'fr' : 'en';
const PERCENT = 20;
const MAX_EDGE = 1600;
const MAX_BYTES = 600_000;

// Markup is built from escaped values and parsed into nodes (the lint forbids innerHTML).
const setMarkup = (element, markup) => element.replaceChildren(...new DOMParser().parseFromString(markup, 'text/html').body.childNodes);
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Phones and cameras give large photos; shrink them to a JPEG the Worker and AI check accept.
async function shrinkPhoto(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('decode');
  }
  for (const [edge, quality] of [[MAX_EDGE, 0.85], [1280, 0.8], [1024, 0.75]]) {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= MAX_BYTES) {
      const buffer = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < buffer.length; i += 0x8000) binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000));
      const base64 = btoa(binary);
      // The page CSP allows data: images but not blob: ones.
      return { base64, mime: 'image/jpeg', url: `data:image/jpeg;base64,${base64}` };
    }
  }
  throw new Error('size');
}

const errorText = {
  missing_fields: () => t('Please fill in all required fields.', 'Fyll ut alle feltene som må være med.', 'Bitte fülle alle Pflichtfelder aus.', 'Veuillez remplir tous les champs obligatoires.'),
  invalid_email: () => t('Please check the email address.', 'Sjekk e-postadressen.', 'Bitte prüfe die E-Mail-Adresse.', 'Veuillez vérifier l’adresse e-mail.'),
  invalid_phone: () => t('Check the mobile number. If the country code is missing, add it, for example +46 70 123 45 67.', 'Sjekk mobilnummeret. Bor du utenfor Norge, skriv det med landskode, for eksempel +46 70 123 45 67.', 'Prüf die Handynummer. Fehlt die Ländervorwahl, ergänze sie, z. B. +49 151 2345678.', 'Vérifiez le numéro. S’il manque l’indicatif, ajoutez-le, par exemple +33 6 12 34 56 78.'),
  invalid_country: () => t('Please choose a country.', 'Velg land.', 'Bitte wähle ein Land.', 'Veuillez choisir un pays.'),
  missing_consent: () => t('Please accept how we handle the photos.', 'Godta hvordan vi behandler bildene.', 'Bitte stimme der Verarbeitung der Fotos zu.', 'Veuillez accepter le traitement des photos.'),
  missing_model: () => t('Choose a model for every pair.', 'Velg modell for hvert par.', 'Wähle für jedes Paar ein Modell.', 'Choisissez un modèle pour chaque paire.'),
  invalid_photo: () => t('Add a photo for every pair (JPEG, PNG or WebP).', 'Legg ved et bilde for hvert par (JPEG, PNG eller WebP).', 'Füge für jedes Paar ein Foto hinzu (JPEG, PNG oder WebP).', 'Ajoutez une photo pour chaque paire (JPEG, PNG ou WebP).'),
  decode: () => t('We could not open that photo. Try a JPEG or take a new photo.', 'Vi klarte ikke å åpne bildet. Prøv et JPEG-bilde eller ta et nytt.', 'Das Foto ließ sich nicht öffnen. Versuche ein JPEG oder mache ein neues Foto.', 'Impossible d’ouvrir cette photo. Essayez un JPEG ou prenez une nouvelle photo.'),
  size: () => t('That photo is too large. Try another one.', 'Bildet er for stort. Prøv et annet.', 'Das Foto ist zu groß. Versuche ein anderes.', 'Cette photo est trop volumineuse. Essayez-en une autre.'),
  rate_limited: () => t('Too many attempts. Please wait a minute and try again.', 'For mange forsøk. Vent ett minutt og prøv igjen.', 'Zu viele Versuche. Bitte warte eine Minute.', 'Trop de tentatives. Patientez une minute.'),
  human_check: () => t('We could not confirm that you are human. Please try again.', 'Vi fikk ikke bekreftet at du er et menneske. Prøv igjen.', 'Wir konnten nicht bestätigen, dass du ein Mensch bist. Bitte versuche es erneut.', 'Nous n’avons pas pu confirmer que vous êtes humain. Réessayez.'),
  default: () => t('Something went wrong. Please try again, or email store@newmovements.com.', 'Noe gikk galt. Prøv igjen, eller send e-post til store@newmovements.com.', 'Etwas ist schiefgelaufen. Bitte versuche es erneut oder schreibe an store@newmovements.com.', 'Une erreur s’est produite. Réessayez ou écrivez à store@newmovements.com.'),
};
const describeError = (code) => (errorText[code] || errorText.default)();

// ---------------------------------------------------------------------------------------------
// Result and status rendering

async function downloadDocument(id, key, kind, button) {
  button.disabled = true;
  try {
    const response = await fetch('/reai/recycling/document', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, key, kind }) });
    if (!response.ok) throw new Error('download');
    if ((response.headers.get('Content-Type') || '').includes('json')) {
      const { url } = await response.json();
      if (url) window.open(url, '_blank', 'noopener');
      return;
    }
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = kind === 'customs' ? 'customs-invoice.pdf' : 'return-label.pdf';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  } catch {
    const note = document.createElement('p');
    note.className = 'recycle-error';
    note.setAttribute('role', 'alert');
    note.textContent = describeError('default');
    button.closest('.recycle-actions')?.after(note);
  } finally {
    button.disabled = false;
  }
}

function formatDate(value) {
  if (!value) return '';
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value));
  } catch {
    return value.slice(0, 10);
  }
}

function renderStatus(container, status, id, key) {
  const pairs = status.pairCount;
  const pairsText = t(`${pairs} ${pairs === 1 ? 'pair' : 'pairs'}`, `${pairs} par`, `${pairs} ${pairs === 1 ? 'Paar' : 'Paare'}`, `${pairs} ${pairs === 1 ? 'paire' : 'paires'}`);
  const norway = status.countryCode === 'NO';
  const saveLink = `<p class="recycle-hint">${t('You can always come back here with the link in your email.', 'Du kommer alltid tilbake hit med lenken i e-posten.', 'Mit dem Link in deiner E-Mail kommst du jederzeit hierher zurück.', 'Le lien dans votre e-mail vous ramène ici à tout moment.')} ${t('Reference', 'Referanse', 'Referenz', 'Référence')}: <strong>${escapeHtml(status.reference)}</strong></p>`;
  const carrierName = norway ? 'PostNord' : 'DHL';
  // Where the case is, as five steps; the current one is marked for screen readers too.
  const stepNames = [
    t('Registered', 'Registrert', 'Registriert', 'Enregistré'),
    t('Approved', 'Godkjent', 'Freigegeben', 'Validé'),
    t('Label ready', 'Returlapp klar', 'Etikett bereit', 'Étiquette prête'),
    t(`Handed in at ${carrierName}`, `Levert hos ${carrierName}`, `Bei ${carrierName} abgegeben`, `Déposé chez ${carrierName}`),
    t('Code sent', 'Kode sendt', 'Code gesendet', 'Code envoyé'),
  ];
  const reached = status.stage === 'review' ? 1 : status.stage === 'label' ? 3 : status.stage === 'scanned' ? (status.discountCode ? 5 : 4) : 0;
  const steps = reached ? `<ol class="recycle-progress" aria-label="${t('Progress', 'Fremdrift', 'Fortschritt', 'Progression')}">${stepNames.map((name, index) => {
    const state = index < reached ? 'done' : index === reached ? 'next' : '';
    return `<li class="${state}"${index === reached ? ' aria-current="step"' : ''}>${escapeHtml(name)}</li>`;
  }).join('')}</ol>` : '';
  const finder = norway
    ? `<a href="https://my.postnord.no/delivery-locations" target="_blank" rel="noopener">${t('Find your nearest PostNord service point or parcel locker ↗', 'Finn nærmeste PostNord-utleveringssted eller pakkeautomat ↗', 'Nächste PostNord-Annahmestelle finden ↗', 'Trouver le point PostNord le plus proche ↗')}</a>`
    : `<a href="https://locator.dhl.com/" target="_blank" rel="noopener">${t('Find your nearest DHL service point ↗', 'Finn nærmeste DHL-utleveringssted ↗', 'Nächsten DHL-Servicepoint finden ↗', 'Trouver le point DHL le plus proche ↗')}</a>`;
  const parcelLine = status.stage === 'scanned'
    ? `<p class="recycle-parcel">${status.parcelReceived
      ? t('The parcel has arrived. Thank you!', 'Pakken har kommet frem til oss. Takk!', 'Das Paket ist bei uns angekommen. Danke!', 'Le colis est bien arrivé. Merci !')
      : `${t(`Handed in at ${carrierName}`, `Levert hos ${carrierName}`, `Bei ${carrierName} abgegeben`, `Déposé chez ${carrierName}`)}${status.parcelScannedAt ? ` ${escapeHtml(formatDate(status.parcelScannedAt))}` : ''}. ${t('It is on its way to us.', 'Den er på vei til oss.', 'Es ist auf dem Weg zu uns.', 'Il est en route vers nous.')}`}${status.trackingUrl ? ` <a href="${escapeHtml(status.trackingUrl)}" target="_blank" rel="noopener">${t('Track the parcel ↗', 'Spor pakken ↗', 'Sendung verfolgen ↗', 'Suivre le colis ↗')}</a>` : ''}</p>`
    : '';
  let html = '';
  if (status.stage === 'label') {
    const qr = status.labelFormat === 'qr' || (norway && status.labelPrintCode);
    html = `<h2>${t('Your return label is ready', 'Returlappen din er klar', 'Dein Rücksendeetikett ist bereit', 'Votre étiquette de retour est prête')}</h2>
      <p>${norway
        ? t('Pack the shoes in any box or bag. Show the QR code at a PostNord service point or parcel locker, or print the label. Shipping is free.', 'Pakk skoene i en eske eller pose. Vis QR-koden hos et PostNord-utleveringssted eller i en pakkeautomat, eller skriv ut lappen. Frakten er gratis.', 'Verpacke die Schuhe in einem Karton oder Beutel. Zeige den QR-Code bei PostNord oder drucke das Etikett aus. Der Versand ist kostenlos.', 'Emballez les chaussures dans une boîte ou un sac. Présentez le QR code chez PostNord ou imprimez l’étiquette. L’envoi est gratuit.')
        : t('Pack the shoes in any box or bag, print the DHL label and the customs invoice, and hand the parcel in at DHL or book a pickup. Shipping is free.', 'Pakk skoene i en eske eller pose, skriv ut DHL-lappen og tollfakturaen, og lever pakken hos DHL eller bestill henting. Frakten er gratis.', 'Verpacke die Schuhe, drucke das DHL-Etikett und die Zollrechnung aus und gib das Paket bei DHL ab oder buche eine Abholung. Der Versand ist kostenlos.', 'Emballez les chaussures, imprimez l’étiquette DHL et la facture douanière, puis déposez le colis chez DHL ou réservez un enlèvement. L’envoi est gratuit.')}</p>
      ${qr && status.labelPrintCode ? `<p>${t('PostNord code', 'PostNord-kode', 'PostNord-Code', 'Code PostNord')}: <span class="recycle-print-code">${escapeHtml(status.labelPrintCode)}</span></p>` : ''}
      <p class="recycle-finder">${finder}</p>
      <div class="recycle-actions">
        <button type="button" class="returns-primary-btn" data-recycle-download="label">${qr ? t('Download QR code / label', 'Last ned QR-kode / returlapp', 'QR-Code / Etikett herunterladen', 'Télécharger le QR code / l’étiquette') : t('Download label (PDF)', 'Last ned returlapp (PDF)', 'Etikett herunterladen (PDF)', 'Télécharger l’étiquette (PDF)')}</button>
        ${status.customsInvoiceAvailable ? `<button type="button" class="returns-ghost-btn" data-recycle-download="customs">${t('Download customs invoice', 'Last ned tollfaktura', 'Zollrechnung herunterladen', 'Télécharger la facture douanière')}</button>` : ''}
      </div>
      <p>${t(`As soon as ${norway ? 'PostNord' : 'DHL'} has scanned the parcel, your code for ${status.percentage}% off shoes (${pairsText}) appears on this page.`, `Så snart ${norway ? 'PostNord' : 'DHL'} har skannet pakken, kommer koden din på ${status.percentage} % rabatt på sko (${pairsText}) her på siden.`, `Sobald ${norway ? 'PostNord' : 'DHL'} das Paket gescannt hat, erscheint hier dein Code über ${status.percentage} % Rabatt auf Schuhe (${pairsText}).`, `Dès que ${norway ? 'PostNord' : 'DHL'} aura scanné le colis, votre code de ${status.percentage} % de réduction sur les chaussures (${pairsText}) apparaîtra ici.`)}
      ${status.scanDeadlineAt ? ` ${t('Please hand it in by', 'Lever pakken innen', 'Bitte gib es ab bis zum', 'Merci de le déposer avant le')} ${escapeHtml(formatDate(status.scanDeadlineAt))}.` : ''}</p>`;
  } else if (status.stage === 'scanned') {
    html = status.discountCode
      ? `<h2>${t('Thank you! Here is your code', 'Takk! Her er koden din', 'Danke! Hier ist dein Code', 'Merci ! Voici votre code')}</h2>
        <p class="recycle-code-row"><span class="recycle-code">${escapeHtml(status.discountCode)}</span> <button type="button" class="returns-ghost-btn" data-recycle-copy="${escapeHtml(status.discountCode)}">${t('Copy code', 'Kopier koden', 'Code kopieren', 'Copier le code')}</button></p>
        <p>${t(`${status.discountPercentage}% off shoes in one order, valid until ${formatDate(status.discountExpiresAt)}. Shop from the button below and the code is added at checkout. You can also type it in the code field.`, `${status.discountPercentage} % rabatt på sko i én bestilling, gyldig til ${formatDate(status.discountExpiresAt)}. Handler du via knappen under, legges koden til i kassen. Du kan også skrive den inn i kodefeltet.`, `${status.discountPercentage} % Rabatt auf Schuhe in einer Bestellung, gültig bis ${formatDate(status.discountExpiresAt)}. Kaufst du über den Button unten ein, wird der Code an der Kasse eingetragen. Du kannst ihn auch im Codefeld eingeben.`, `${status.discountPercentage} % de réduction sur les chaussures pour une commande, valable jusqu’au ${formatDate(status.discountExpiresAt)}. En passant par le bouton ci-dessous, le code est ajouté au paiement. Vous pouvez aussi le saisir dans le champ code.`)}</p>
        <p><a class="returns-primary-btn" href="${prefix}/collections/all?code=${encodeURIComponent(status.discountCode)}">${t('Shop shoes', 'Se sko', 'Schuhe ansehen', 'Voir les chaussures')}</a></p>`
      : `<h2>${t('Your parcel is on its way', 'Pakken din er på vei', 'Dein Paket ist unterwegs', 'Votre colis est en route')}</h2><p>${t('Your code is being created. Check this page again in a few hours.', 'Koden din blir laget nå. Sjekk siden igjen om noen timer.', 'Dein Code wird gerade erstellt. Schau in ein paar Stunden wieder vorbei.', 'Votre code est en cours de création. Revenez dans quelques heures.')}</p>`;
  } else if (status.stage === 'review') {
    html = `<h2>${t('We are checking your photos', 'Vi sjekker bildene dine', 'Wir prüfen deine Fotos', 'Nous vérifions vos photos')}</h2><p>${t('Thank you! We will look at the photos, usually within 1–2 working days, and email you the free return label. It will also appear on this page.', 'Takk! Vi ser på bildene, vanligvis innen 1–2 virkedager, og sender deg den gratis returlappen på e-post. Den kommer også her på siden.', 'Danke! Wir sehen uns die Fotos an, meist innerhalb von 1–2 Werktagen, und schicken dir das kostenlose Rücksendeetikett per E-Mail. Es erscheint dann auch hier.', 'Merci ! Nous regardons les photos, généralement sous 1 à 2 jours ouvrés, et vous envoyons l’étiquette de retour gratuite par e-mail. Elle apparaîtra aussi ici.')}</p>`;
  } else if (status.stage === 'rejected') {
    html = `<h2>${t('We could not see New Movements in the photo', 'Vi fant ikke New Movements på bildet', 'Wir konnten New Movements auf dem Foto nicht erkennen', 'Nous n’avons pas reconnu New Movements sur la photo')}</h2><p>${t('The programme is for New Movements shoes. If they are ours, try again with a clear photo of the logo or the name on the tongue, heel or insole.', 'Programmet gjelder New Movements-sko. Er skoene våre, kan du prøve igjen med et tydelig bilde av logoen eller navnet på tungen, hælen eller innersålen.', 'Das Programm gilt für New Movements Schuhe. Wenn es unsere sind, versuche es erneut mit einem deutlichen Foto des Logos oder Namens.', 'Le programme concerne les chaussures New Movements. Si ce sont les nôtres, réessayez avec une photo nette du logo ou du nom.')}</p><p><a class="returns-ghost-btn" href="${prefix}/pages/recycle/register">${t('Try again', 'Prøv igjen', 'Erneut versuchen', 'Réessayer')}</a></p>`;
  } else {
    html = `<h2>${t('This label has expired', 'Returlappen har gått ut', 'Dieses Etikett ist abgelaufen', 'Cette étiquette a expiré')}</h2><p>${t('The parcel was not handed in within 30 days. You are welcome to register the shoes again.', 'Pakken ble ikke levert innen 30 dager. Du kan gjerne registrere skoene på nytt.', 'Das Paket wurde nicht innerhalb von 30 Tagen abgegeben. Du kannst die Schuhe gern neu registrieren.', 'Le colis n’a pas été déposé sous 30 jours. Vous pouvez enregistrer à nouveau les chaussures.')}</p>`;
  }
  setMarkup(container, `${steps}${html}${parcelLine}${status.stage === 'rejected' ? '' : saveLink}`);
  container.hidden = false;
  container.querySelector('[data-recycle-copy]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    try {
      await navigator.clipboard.writeText(button.dataset.recycleCopy);
      button.textContent = t('Copied', 'Kopiert', 'Kopiert', 'Copié');
    } catch {
      button.textContent = t('Select the code to copy it', 'Merk koden for å kopiere', 'Code markieren und kopieren', 'Sélectionnez le code pour le copier');
    }
  });
  container.querySelectorAll('[data-recycle-download]').forEach((button) => button.addEventListener('click', () => downloadDocument(id, key, button.dataset.recycleDownload, button)));
}

// ---------------------------------------------------------------------------------------------
// Status page

async function initStatus(page) {
  const container = page.querySelector('[data-recycle-result]');
  const params = new URLSearchParams(location.hash.slice(1));
  const id = params.get('id');
  const key = params.get('key');
  if (!id || !key) {
    setMarkup(container, `<p>${t('Open the link you saved when you registered your shoes.', 'Åpne lenken du lagret da du registrerte skoene.', 'Öffne den Link, den du bei der Registrierung gespeichert hast.', 'Ouvrez le lien enregistré lors de l’inscription de vos chaussures.')}</p>`);
    return;
  }
  try {
    const response = await fetch('/reai/recycling/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, key }) });
    if (!response.ok) throw new Error(String(response.status));
    renderStatus(container, await response.json(), id, key);
  } catch {
    setMarkup(container, `<p>${describeError('default')}</p>`);
  }
}

// ---------------------------------------------------------------------------------------------
// Register form

// Norwegian addresses: suggestions while typing and the town from the postcode, from
// Kartverket via /reai/recycling/address. Other countries rely on the browser's autofill.
function initAddress(form) {
  const country = form.elements.countryCode;
  const street = form.elements.addressLine1;
  const postal = form.elements.postalCode;
  const city = form.elements.city;
  const phone = form.elements.phone;
  const norway = () => country.value === 'NO';
  const lookup = async (params, signal) => {
    const response = await fetch(`/reai/recycling/address?${new URLSearchParams(params)}`, { signal, credentials: 'same-origin' });
    if (!response.ok) return [];
    return (await response.json()).addresses || [];
  };

  const syncCountry = () => {
    postal.inputMode = norway() ? 'numeric' : 'text';
    postal.maxLength = norway() ? 4 : 16;
    phone.placeholder = norway() ? '912 34 567' : '';
  };
  country.addEventListener('change', syncCountry);
  syncCountry();

  let cityFilled = '';
  postal.addEventListener('input', async () => {
    if (!norway() || !/^\d{4}$/.test(postal.value.trim())) return;
    try {
      const [match] = await lookup({ postalCode: postal.value.trim() });
      if (match?.city && (!city.value || city.value === cityFilled)) { city.value = match.city; cityFilled = match.city; }
    } catch { /* The town can still be typed by hand. */ }
  });

  const wrap = document.createElement('div');
  wrap.className = 'recycle-combobox';
  street.replaceWith(wrap);
  wrap.append(street);
  const listbox = document.createElement('ul');
  listbox.className = 'recycle-suggestions';
  listbox.id = 'recycle-address-suggestions';
  listbox.setAttribute('role', 'listbox');
  listbox.hidden = true;
  wrap.append(listbox);
  street.setAttribute('role', 'combobox');
  street.setAttribute('aria-autocomplete', 'list');
  street.setAttribute('aria-controls', listbox.id);
  street.setAttribute('aria-expanded', 'false');

  let items = [];
  let active = -1;
  let timer;
  let controller;
  const close = () => { listbox.hidden = true; street.setAttribute('aria-expanded', 'false'); street.removeAttribute('aria-activedescendant'); active = -1; };
  const highlight = (index) => {
    active = index;
    [...listbox.children].forEach((row, i) => row.setAttribute('aria-selected', String(i === index)));
    if (index >= 0) street.setAttribute('aria-activedescendant', listbox.children[index].id);
  };
  const choose = (index) => {
    const item = items[index];
    if (!item) return;
    street.value = item.streetAddress;
    postal.value = item.postalCode;
    city.value = item.city;
    cityFilled = item.city;
    close();
    form.elements.addressLine2.focus();
  };
  const show = () => {
    listbox.replaceChildren(...items.map((item, i) => {
      const row = document.createElement('li');
      row.id = `${listbox.id}-${i}`;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      const name = document.createElement('span');
      name.textContent = item.streetAddress;
      const place = document.createElement('small');
      place.textContent = `${item.postalCode} ${item.city}`;
      row.append(name, place);
      // Keep focus in the field on mouse down; touch scrolling still works.
      row.addEventListener('pointerdown', (event) => { if (event.pointerType !== 'touch') event.preventDefault(); });
      row.addEventListener('click', (event) => { event.preventDefault(); choose(i); });
      return row;
    }));
    listbox.hidden = !items.length;
    street.setAttribute('aria-expanded', String(Boolean(items.length)));
    active = -1;
  };
  street.addEventListener('input', () => {
    clearTimeout(timer);
    controller?.abort();
    const query = street.value.trim();
    if (!norway() || query.length < 3) { items = []; close(); return; }
    timer = setTimeout(async () => {
      controller = new AbortController();
      try {
        items = await lookup({ q: query }, controller.signal);
        if (document.activeElement === street) show();
      } catch { /* Typing the address by hand still works. */ }
    }, 200);
  });
  street.addEventListener('keydown', (event) => {
    if (listbox.hidden) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); highlight(Math.min(active + 1, items.length - 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); highlight(Math.max(active - 1, 0)); }
    else if (event.key === 'Enter' && active >= 0) { event.preventDefault(); choose(active); }
    else if (event.key === 'Escape') close();
  });
  street.addEventListener('blur', () => setTimeout(close, 150));
}

function initRegister(page) {
  const form = page.querySelector('[data-recycle-form]');
  const list = form.querySelector('[data-recycle-pairs]');
  const template = list.querySelector('[data-recycle-pair]').cloneNode(true);
  const addButton = form.querySelector('[data-recycle-add]');
  const total = form.querySelector('[data-recycle-total]');
  const errorBox = form.querySelector('[data-recycle-error]');
  const submitButton = form.querySelector('[data-recycle-submit]');
  const result = page.querySelector('[data-recycle-result]');
  const maxPairs = Number(form.dataset.maxPairs) || 5;
  const photos = new WeakMap();

  const refresh = () => {
    const pairs = [...list.querySelectorAll('[data-recycle-pair]')];
    pairs.forEach((pair, index) => {
      pair.querySelector('[data-pair-number]').textContent = String(index + 1);
      pair.querySelector('[data-recycle-remove]').hidden = pairs.length === 1;
    });
    addButton.hidden = pairs.length >= maxPairs;
    const percent = Math.min(100, pairs.length * PERCENT);
    total.textContent = t(`${pairs.length} ${pairs.length === 1 ? 'pair' : 'pairs'} = ${percent}% off shoes`, `${pairs.length} par = ${percent} % rabatt på sko`, `${pairs.length} ${pairs.length === 1 ? 'Paar' : 'Paare'} = ${percent} % Rabatt auf Schuhe`, `${pairs.length} ${pairs.length === 1 ? 'paire' : 'paires'} = ${percent} % de réduction sur les chaussures`);
  };

  const wire = (pair) => {
    const select = pair.querySelector('[data-recycle-model]');
    const other = pair.querySelector('[data-recycle-other]');
    select.addEventListener('change', () => {
      other.hidden = select.value !== '__other';
      other.querySelector('input').required = select.value === '__other';
    });
    const input = pair.querySelector('input[type=file]');
    const preview = pair.querySelector('[data-recycle-preview]');
    input.addEventListener('change', async () => {
      photos.delete(pair);
      preview.hidden = true;
      const file = input.files?.[0];
      if (!file) return;
      try {
        const photo = await shrinkPhoto(file);
        photos.set(pair, photo);
        preview.src = photo.url;
        preview.hidden = false;
        errorBox.hidden = true;
      } catch (error) {
        input.value = '';
        errorBox.textContent = describeError(error.message);
        errorBox.hidden = false;
      }
    });
    pair.querySelector('[data-recycle-remove]').addEventListener('click', () => {
      pair.remove();
      refresh();
    });
  };

  wire(list.querySelector('[data-recycle-pair]'));
  addButton.addEventListener('click', () => {
    const pair = template.cloneNode(true);
    list.append(pair);
    wire(pair);
    refresh();
    pair.querySelector('select').focus();
  });
  initAddress(form);
  form.addEventListener('focusin', () => humanCheck(form), { once: true });
  refresh();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    const data = new FormData(form);
    const pairs = [];
    for (const pair of list.querySelectorAll('[data-recycle-pair]')) {
      const select = pair.querySelector('[data-recycle-model]');
      const model = select.value === '__other' ? pair.querySelector('[name=otherModel]').value.trim() : select.value;
      const photo = photos.get(pair);
      if (!model) return showError('missing_model', select);
      if (!photo) return showError('invalid_photo', pair.querySelector('input[type=file]'));
      pairs.push({ model, photoBase64: photo.base64, photoMime: photo.mime, referenceImage: select.selectedOptions[0]?.dataset.reference || undefined });
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const payload = {
      pairs,
      customerName: String(data.get('customerName') || ''),
      customerEmail: String(data.get('customerEmail') || ''),
      phone: String(data.get('phone') || '').trim(),
      addressLine1: String(data.get('addressLine1') || ''),
      addressLine2: String(data.get('addressLine2') || ''),
      postalCode: String(data.get('postalCode') || ''),
      city: String(data.get('city') || ''),
      countryCode: String(data.get('countryCode') || ''),
      consent: data.get('consent') === 'on',
      locale,
    };
    submitButton.disabled = true;
    submitButton.textContent = t('Checking your photos…', 'Sjekker bildene …', 'Fotos werden geprüft …', 'Vérification des photos…');
    try {
      const turnstileToken = await humanToken(form);
      const response = await fetch('/reai/recycling', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, ...(turnstileToken ? { turnstileToken } : {}) }) });
      spendHumanToken(form);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) return showError(body.error, undefined, `${response.status}${body.error ? ` ${body.error}` : ''}`);
      history.replaceState(null, '', `${prefix}/pages/recycle/status#id=${encodeURIComponent(body.id)}&key=${encodeURIComponent(body.key)}`);
      form.hidden = true;
      page.querySelector('.recycle-intro').hidden = true;
      renderStatus(result, body, body.id, body.key);
      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      console.error('Recycling submission failed', error);
      showError('default', undefined, error?.name || 'network');
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = t('Register my shoes', 'Registrer skoene', 'Schuhe registrieren', 'Enregistrer mes chaussures');
    }
  });

  // Unknown errors show a short reference (status or error name) so a screenshot tells us what failed.
  function showError(code, field, detail) {
    errorBox.textContent = describeError(code) + (detail && (code === 'default' || !errorText[code]) ? ` (${detail})` : '');
    errorBox.hidden = false;
    (field || errorBox).scrollIntoView({ behavior: 'smooth', block: 'center' });
    field?.focus?.();
  }
}

const page = document.querySelector('[data-recycle-page]');
if (page?.dataset.recyclePage === 'register') initRegister(page);
if (page?.dataset.recyclePage === 'status') initStatus(page);
window.addEventListener('hashchange', () => { if (page?.dataset.recyclePage === 'status') initStatus(page); });
