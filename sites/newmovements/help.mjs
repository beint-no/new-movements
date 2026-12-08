import { translator } from "./locales.mjs";

// Help centre: short answers to the questions customers ask before and after
// buying. Every answer restates a policy published elsewhere on the site and
// links to that page, so the facts live in one place.
const SECTIONS = [
  {
    id: "sizing",
    title: ["Sizing", "Størrelser", "Größen"],
    items: [
      {
        popular: true,
        q: ["How do I find my size?", "Hvordan finner jeg riktig størrelse?", "Wie finde ich meine Größe?"],
        a: [
          '<p>Use our <a href="/pages/size-guide">size guide</a>, with charts for sneakers, boots and loafers in EU, US and UK sizes, for women and men, and advice on how to measure your foot. On a product page, the size guide opens the chart for that style.</p>',
          '<p>Bruk <a href="/pages/size-guide">størrelsesguiden</a>. Den har tabeller for sneakers, boots og loafers i EU-, US- og UK-størrelser, for dame og herre, og råd om hvordan du måler foten. På en produktside åpner størrelsesguiden tabellen for akkurat den skotypen.</p>',
          '<p>Nutze unseren <a href="/pages/size-guide">Größenratgeber</a> mit Tabellen für Sneaker, Boots und Loafer in EU-, US- und UK-Größen für Damen und Herren sowie Tipps zum Messen deines Fußes. Auf einer Produktseite öffnet der Größenratgeber die Tabelle für genau diesen Schuhtyp.</p>',
        ],
      },
      {
        q: ["My size is sold out. When will it be back?", "Størrelsen min er utsolgt. Når kommer den tilbake?", "Meine Größe ist ausverkauft. Wann kommt sie wieder?"],
        a: [
          "<p>Choose “Notify me when my size is back” on the product page. We send you one email when that size is in stock again. The request expires after 180 days and does not sign you up for the newsletter.</p>",
          "<p>Velg «Varsle meg når størrelsen er tilbake» på produktsiden. Da får du én e-post når størrelsen er på lager igjen. Varselet gjelder i 180 dager og melder deg ikke på nyhetsbrevet.</p>",
          "<p>Wähle auf der Produktseite „Benachrichtige mich, wenn meine Größe wieder da ist“. Wir schicken dir eine E-Mail, sobald die Größe wieder verfügbar ist. Die Anfrage gilt 180 Tage und meldet dich nicht für den Newsletter an.</p>",
        ],
      },
      {
        q: ["What if I am between sizes or unsure?", "Hva om jeg er mellom to størrelser eller usikker?", "Was, wenn ich zwischen zwei Größen liege oder unsicher bin?"],
        a: [
          '<p>Email <a href="mailto:store@newmovements.com">store@newmovements.com</a> or visit our store in Oslo, and we will help you find the right fit. If the size is wrong, exchanges are free.</p>',
          '<p>Send en e-post til <a href="mailto:store@newmovements.com">store@newmovements.com</a> eller kom innom butikken vår i Oslo, så hjelper vi deg å finne riktig størrelse. Passer den ikke, er bytte gratis.</p>',
          '<p>Schreib an <a href="mailto:store@newmovements.com">store@newmovements.com</a> oder besuche unseren Laden in Oslo, und wir helfen dir bei der richtigen Größe. Passt sie nicht, ist der Umtausch kostenlos.</p>',
        ],
      },
    ],
  },
  {
    id: "order",
    title: ["Order", "Bestilling", "Bestellung"],
    items: [
      {
        popular: true,
        q: ["Where can I see my order?", "Hvor ser jeg bestillingen min?", "Wo sehe ich meine Bestellung?"],
        a: [
          '<p>Sign in on <a href="/pages/returns">My orders</a> with your email address and order number. There you can see your orders, returns and gift cards.</p>',
          '<p>Logg inn på <a href="/pages/returns">Mine bestillinger</a> med e-postadressen og ordrenummeret ditt. Der ser du bestillinger, returer og gavekort.</p>',
          '<p>Melde dich unter <a href="/pages/returns">Meine Bestellungen</a> mit deiner E-Mail-Adresse und Bestellnummer an. Dort siehst du deine Bestellungen, Rücksendungen und Geschenkkarten.</p>',
        ],
      },
      {
        q: ["Can I change or cancel my order?", "Kan jeg endre eller kansellere bestillingen?", "Kann ich meine Bestellung ändern oder stornieren?"],
        a: [
          '<p>Email <a href="mailto:store@newmovements.com">store@newmovements.com</a> with your order number as soon as possible, and we will see what we can do. Once the order has shipped, you can use our free returns and exchanges.</p>',
          '<p>Send en e-post til <a href="mailto:store@newmovements.com">store@newmovements.com</a> med ordrenummeret så raskt som mulig, så ser vi hva vi kan gjøre. Er bestillingen sendt, kan du bruke gratis retur og bytte.</p>',
          '<p>Schreib so schnell wie möglich an <a href="mailto:store@newmovements.com">store@newmovements.com</a> mit deiner Bestellnummer, und wir sehen, was wir tun können. Ist die Bestellung schon versendet, kannst du die kostenlose Rückgabe und den Umtausch nutzen.</p>',
        ],
      },
      {
        q: ["How do I pay?", "Hvordan betaler jeg?", "Wie bezahle ich?"],
        a: [
          "<p>Payment is completed on our secure payment page. The payment methods available for your delivery country are shown in checkout.</p>",
          "<p>Du betaler på vår sikre betalingsside. Betalingsmåtene som gjelder for ditt leveringsland, vises i kassen.</p>",
          "<p>Die Zahlung erfolgt auf unserer sicheren Zahlungsseite. Die für dein Lieferland verfügbaren Zahlungsarten siehst du im Checkout.</p>",
        ],
      },
      {
        q: ["Do you sell gift cards?", "Selger dere gavekort?", "Gibt es Geschenkkarten?"],
        a: [
          '<p>Yes. <a href="/pages/gift-cards">Buy a gift card</a> online and use it in our webshop.</p>',
          '<p>Ja. <a href="/pages/gift-cards">Kjøp gavekort</a> på nett og bruk det i nettbutikken.</p>',
          '<p>Ja. <a href="/pages/gift-cards">Kaufe eine Geschenkkarte</a> online und löse sie in unserem Webshop ein.</p>',
        ],
      },
    ],
  },
  {
    id: "shipping",
    title: ["Shipping", "Frakt", "Versand"],
    items: [
      {
        q: ["How is my order delivered?", "Hvordan blir bestillingen levert?", "Wie wird meine Bestellung geliefert?"],
        a: [
          "<p>In Norway we deliver with PostNord or Bring. PostNord delivery is free; Bring has a delivery charge. Other destinations are delivered with DHL Express. The delivery estimate is shown in checkout.</p>",
          "<p>I Norge leverer vi med PostNord eller Bring. Levering med PostNord er gratis, mens Bring har et fraktgebyr. Til andre land sender vi med DHL Express. Forventet leveringstid vises i kassen.</p>",
          "<p>In Norwegen liefern wir mit PostNord oder Bring. Die Lieferung mit PostNord ist kostenlos, Bring ist kostenpflichtig. In andere Länder versenden wir mit DHL Express. Die voraussichtliche Lieferzeit siehst du im Checkout.</p>",
        ],
      },
      {
        q: ["Which countries do you ship to?", "Hvilke land sender dere til?", "In welche Länder liefert ihr?"],
        a: [
          "<p>Choose your delivery country at the top of the page to see the prices, currency and free-delivery threshold that apply there.</p>",
          "<p>Velg leveringsland øverst på siden for å se priser, valuta og grensen for gratis frakt som gjelder der.</p>",
          "<p>Wähle oben auf der Seite dein Lieferland, um die dort geltenden Preise, die Währung und die Grenze für kostenlosen Versand zu sehen.</p>",
        ],
      },
      {
        popular: true,
        q: ["Will I pay taxes or duties on delivery?", "Må jeg betale toll eller avgifter ved levering?", "Muss ich bei der Lieferung Steuern oder Zoll zahlen?"],
        a: [
          '<p>No. Taxes and duties are included in the price for every destination we ship to. Read our <a href="/policies/shipping-policy">shipping policy</a>.</p>',
          '<p>Nei. Avgifter og toll er inkludert i prisen til alle land vi sender til. Les <a href="/policies/shipping-policy">fraktvilkårene</a>.</p>',
          '<p>Nein. Steuern und Zölle sind für jedes Lieferland im Preis enthalten. Lies unsere <a href="/policies/shipping-policy">Versandbedingungen</a>.</p>',
        ],
      },
    ],
  },
  {
    id: "returns",
    title: ["Returns & exchanges", "Retur og bytte", "Rückgabe & Umtausch"],
    items: [
      {
        q: ["What is your return policy?", "Hva er returvilkårene?", "Wie lauten die Rückgabebedingungen?"],
        a: [
          "<p>You have 30 days from delivery to return or exchange an online purchase, and return shipping is free. The shoes must be in new condition, with the original packaging and labels, so try them on indoors first.</p>",
          "<p>Du har 30 dager fra levering til å returnere eller bytte et kjøp på nett, og returfrakten er gratis. Skoene må være i ny stand, med originalemballasje og merkelapper, så prøv dem innendørs først.</p>",
          "<p>Du hast ab Lieferung 30 Tage Zeit, einen Online-Kauf zurückzugeben oder umzutauschen, und die Rücksendung ist kostenlos. Die Schuhe müssen neuwertig sein, mit Originalverpackung und Etiketten. Probiere sie deshalb zuerst drinnen an.</p>",
        ],
      },
      {
        popular: true,
        q: ["How do I return or exchange?", "Hvordan returnerer eller bytter jeg?", "Wie funktioniert Rückgabe oder Umtausch?"],
        a: [
          '<p>Register your return or exchange on <a href="/pages/returns">Returns &amp; exchanges</a> with your email address and order number. Norwegian orders get a PostNord QR code right away, with no printer needed; for other countries we email you the instructions. Put the shoe box inside an outer bag or box, and never stick the label on the shoe box itself.</p>',
          '<p>Meld retur eller bytte på <a href="/pages/returns">Retur og bytte</a> med e-postadressen og ordrenummeret ditt. Norske bestillinger får en QR-kode fra PostNord med en gang, uten skriver. Til andre land sender vi instruksjoner på e-post. Legg skoesken i en ytre pose eller eske, og fest aldri etiketten direkte på skoesken.</p>',
          '<p>Melde deine Rückgabe oder deinen Umtausch unter <a href="/pages/returns">Rückgabe &amp; Umtausch</a> mit deiner E-Mail-Adresse und Bestellnummer an. Bestellungen aus Norwegen erhalten sofort einen PostNord-QR-Code, ganz ohne Drucker; für andere Länder schicken wir dir die Anleitung per E-Mail. Verpacke den Schuhkarton in einer äußeren Tüte oder Schachtel und klebe das Etikett nie direkt auf den Schuhkarton.</p>',
        ],
      },
      {
        q: ["When will I get my refund?", "Når får jeg pengene tilbake?", "Wann erhalte ich meine Erstattung?"],
        a: [
          '<p>Once we have received and approved the return, allow up to 14 business days for the refund. Read our <a href="/policies/refund-policy">refund policy</a>.</p>',
          '<p>Når vi har mottatt og godkjent returen, kan det ta opptil 14 virkedager før pengene er tilbake. Les <a href="/policies/refund-policy">returvilkårene</a>.</p>',
          '<p>Sobald wir die Rücksendung erhalten und geprüft haben, dauert die Erstattung bis zu 14 Werktage. Lies unsere <a href="/policies/refund-policy">Erstattungsrichtlinie</a>.</p>',
        ],
      },
    ],
  },
  {
    id: "care",
    title: ["Care", "Skopleie", "Pflege"],
    items: [
      {
        q: ["How do I care for my shoes?", "Hvordan steller jeg skoene mine?", "Wie pflege ich meine Schuhe?"],
        a: [
          '<p>Brush off dirt first and let shoes dry naturally, never on a radiator. Leather likes a little neutral cream or wax; suede and nubuck need a suede brush and a protector spray; textile and vegan uppers can be spot-cleaned with a damp cloth and mild soap. Read the full <a href="/pages/shoe-care">care guide</a>.</p>',
          '<p>Børst av skitt først, og la skoene tørke av seg selv, aldri på en radiator. Skinn har godt av litt nøytral krem eller voks. Semsket skinn og nubuk trenger en semskbørste og impregnering. Tekstil og veganske materialer kan flekkrenses med en fuktig klut og mild såpe. Les hele <a href="/pages/shoe-care">pleieguiden</a>.</p>',
          '<p>Bürste zuerst den Schmutz ab und lass die Schuhe natürlich trocknen, nie auf der Heizung. Glattleder freut sich über etwas neutrale Creme oder Wachs; Velours und Nubuk brauchen eine Velourbürste und ein Imprägnierspray; Textil und vegane Materialien kannst du mit einem feuchten Tuch und milder Seife punktuell reinigen. Lies den ganzen <a href="/pages/shoe-care">Pflegeratgeber</a>.</p>',
        ],
      },
      {
        q: ["Can I get help with care in the store?", "Kan jeg få hjelp med skopleie i butikken?", "Bekomme ich im Laden Hilfe bei der Pflege?"],
        a: [
          '<p>Yes. Visit our <a href="/pages/contact-us">Oslo store</a> for advice and a complimentary shoeshine.</p>',
          '<p>Ja. Kom innom <a href="/pages/contact-us">butikken vår i Oslo</a> for råd og gratis skopuss.</p>',
          '<p>Ja. Besuche unseren <a href="/pages/contact-us">Laden in Oslo</a> für Beratung und eine kostenlose Schuhpflege.</p>',
        ],
      },
    ],
  },
  {
    id: "claim",
    title: ["Claims & warranty", "Reklamasjon og garanti", "Reklamation & Garantie"],
    items: [
      {
        q: ["Something is wrong with my shoes. What do I do?", "Noe er galt med skoene mine. Hva gjør jeg?", "Mit meinen Schuhen stimmt etwas nicht. Was tun?"],
        a: [
          '<p>Stop using them and email <a href="mailto:store@newmovements.com">store@newmovements.com</a> with your order number, a short description and clear photos. Normal wear, accidents and incorrect care are assessed differently from manufacturing faults. Our policies never limit your statutory consumer rights. Read our <a href="/pages/warranty-policy">warranty policy</a>.</p>',
          '<p>Slutt å bruke dem, og send en e-post til <a href="mailto:store@newmovements.com">store@newmovements.com</a> med ordrenummer, en kort beskrivelse og tydelige bilder. Vanlig slitasje, uhell og feil stell vurderes annerledes enn produksjonsfeil. Vilkårene våre begrenser aldri dine rettigheter etter forbrukerkjøpsloven. Les <a href="/pages/warranty-policy">garantivilkårene</a>.</p>',
          '<p>Trage sie nicht weiter und schreib an <a href="mailto:store@newmovements.com">store@newmovements.com</a> mit deiner Bestellnummer, einer kurzen Beschreibung und deutlichen Fotos. Normale Abnutzung, Unfälle und falsche Pflege werden anders beurteilt als Herstellungsfehler. Unsere Bedingungen schränken deine gesetzlichen Verbraucherrechte nie ein. Lies unsere <a href="/pages/warranty-policy">Garantiebedingungen</a>.</p>',
        ],
      },
      {
        q: ["What happens to worn-out shoes?", "Hva gjør jeg med utslitte sko?", "Was passiert mit abgetragenen Schuhen?"],
        a: [
          '<p>Send them back through the <a href="/pages/recycle">NM Recycling Program</a>. Each returned pair goes back to our manufacturers, where the materials are separated and reused.</p>',
          '<p>Send dem tilbake gjennom <a href="/pages/recycle">NM Recycling Program</a>. Hvert par går tilbake til produsentene våre, der materialene skilles og brukes på nytt.</p>',
          '<p>Schick sie über das <a href="/pages/recycle">NM Recycling Program</a> zurück. Jedes Paar geht zurück zu unseren Herstellern, wo die Materialien getrennt und wiederverwendet werden.</p>',
        ],
      },
    ],
  },
];

// Line icons for the help topics, drawn on a 32px grid.
const ICONS = {
  sizing: '<path d="M12 3c-3.5 0-5 4-5 9 0 4 1 6 1 9 0 3 1.5 8 5 8s4.5-3 4.5-6c0-4-1.5-5.5-1.5-10S16 3 12 3Z"/><path d="M23 3v26M23 7h3M23 11h2M23 15h3M23 19h2M23 23h3"/>',
  order: '<path d="M6 10h20l-1.5 18h-17Z"/><path d="M11 10V8a5 5 0 0 1 10 0v2"/>',
  shipping: '<path d="M3 8h16v14H3Z"/><path d="M19 13h6l4 5v4H19"/><circle cx="9" cy="24" r="2.5"/><circle cx="23" cy="24" r="2.5"/>',
  returns: '<path d="M5 12 16 7l11 5-11 5Z"/><path d="M5 12v10l11 5 11-5V12M16 17v10"/><path d="M24 3a4 4 0 1 1-3 6.5M21 5v4h4" transform="translate(0 -1)"/>',
  care: '<path d="M11 4h6v4h-6Z"/><path d="M10 8h8l2 5v15H8V13Z"/><path d="M8 17h12"/><path d="M23 10h4v18h-4Z"/><path d="M23 14h4M23 18h4M23 22h4"/>',
  claim: '<path d="M16 3 6 7v8c0 7 4.5 11.5 10 14 5.5-2.5 10-7 10-14V7Z"/><path d="m11 16 3.5 3.5L21 13"/>',
};
const icon = (id) => `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[id] || ""}</svg>`;

const pick = (list, locale) => {
  const t = translator(locale);
  return t(list[0], list[1], list[2]);
};

const CONTACT_EMAIL = "store@newmovements.com";

export function renderHelp(locale) {
  const t = translator(locale);
  const nav = SECTIONS.map((section) => `<a href="#${section.id}">${pick(section.title, locale)}</a>`).join("");
  const sections = SECTIONS.map((section) => `<section id="${section.id}" class="help-section"><h2>${icon(section.id)}${pick(section.title, locale)}</h2>${section.items.map((item) => `<details><summary>${pick(item.q, locale)}</summary><div class="help-answer">${pick(item.a, locale)}</div></details>`).join("")}</section>`).join("");
  const contact = `<section id="contact" class="help-contact"><h2>${t("Can’t find what you are looking for?", "Fant du ikke det du lette etter?", "Nicht gefunden, wonach du suchst?")}</h2><p><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p><p>${t("Or visit our store at", "Eller besøk butikken vår i", "Oder besuche unseren Laden in der")} <a href="/pages/contact-us">Nedre Slottsgate 8, 0157 Oslo</a></p></section>`;
  return `<div class="help-page"><header class="help-header"><h1>${t("Help", "Hjelp", "Hilfe")}</h1><p>${t("Answers about sizing, orders, delivery and returns.", "Svar om størrelser, bestilling, levering og retur.", "Antworten zu Größen, Bestellung, Lieferung und Rückgabe.")}</p></header><div class="help-layout"><nav class="help-nav" aria-label="${t("Help topics", "Hjelpeemner", "Hilfethemen")}">${nav}<a href="#contact">${t("Contact", "Kontakt", "Kontakt")}</a></nav><div class="help-content">${sections}${contact}</div></div></div>`;
}

// "Need help?" launcher and panel, shown on every page except checkout steps.
// Topic tiles filter the questions; the search box filters across all of them.
export function renderHelpWidget(locale) {
  const t = translator(locale);
  const tiles = SECTIONS.map((section) => `<button type="button" data-help-topic="${section.id}">${icon(section.id)}<span>${pick(section.title, locale)}</span></button>`).join("");
  const questions = SECTIONS.flatMap((section) => section.items.map((item) => `<details data-help-item data-topic="${section.id}"${item.popular ? " data-popular" : ""}${item.popular ? "" : " hidden"}><summary>${pick(item.q, locale)}</summary><div class="help-answer">${pick(item.a, locale)}</div></details>`)).join("");
  const faqIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".6"/></svg>';
  const mailIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>';
  const popularTitle = t("Popular questions", "Populære spørsmål", "Häufige Fragen");
  return `<button type="button" class="help-launcher" data-help-open aria-expanded="false" aria-controls="help-widget">${t("Need help?", "Trenger du hjelp?", "Brauchst du Hilfe?")}</button><aside class="help-widget" id="help-widget" data-help-widget role="dialog" aria-modal="false" aria-label="${t("Help", "Hjelp", "Hilfe")}" hidden><header><label class="sr-only" for="help-search">${t("Search help", "Søk i hjelp", "Hilfe durchsuchen")}</label><div class="help-search"><input id="help-search" type="search" autocomplete="off" placeholder="${t("Type your question", "Skriv spørsmålet ditt", "Gib deine Frage ein")}" data-help-search><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg></div><button type="button" class="help-close" data-help-close aria-label="${t("Close help", "Lukk hjelp", "Hilfe schließen")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></header><div class="help-widget-body"><div data-help-panel="faq"><div class="help-topics">${tiles}</div><div class="help-list-heading"><h3 data-help-list-title data-default-title="${popularTitle}">${popularTitle}</h3><button type="button" data-help-reset hidden>${t("Show popular", "Vis populære", "Häufige anzeigen")}</button></div><div class="help-questions">${questions}</div><p class="help-empty" data-help-empty hidden>${t("No answers matched. Try other words, or contact us.", "Fant ingen svar. Prøv andre ord, eller kontakt oss.", "Keine passenden Antworten. Versuche andere Wörter oder kontaktiere uns.")}</p><a class="help-all-link" href="/pages/help">${t("All help topics →", "Alle hjelpeemner →", "Alle Hilfethemen →")}</a></div><div class="help-contact-panel" data-help-panel="contact" hidden><h3>${t("Get in touch", "Kontakt oss", "Kontakt")}</h3><p>${t("Didn’t find the answer? Email us and include your order number if you have one. We reply as soon as we can.", "Fant du ikke svaret? Send oss en e-post, og ta med ordrenummeret hvis du har et. Vi svarer så raskt vi kan.", "Keine Antwort gefunden? Schreib uns eine E-Mail und gib deine Bestellnummer an, falls vorhanden. Wir antworten so schnell wie möglich.")}</p><a class="help-mail-button" href="mailto:${CONTACT_EMAIL}">${mailIcon}${CONTACT_EMAIL}</a><h3>${t("Visit the store", "Besøk butikken", "Besuche den Laden")}</h3><p>New Movements, Nedre Slottsgate 8, 0157 Oslo. ${t("Come by for sizing advice and a complimentary shoeshine.", "Kom innom for hjelp med størrelse og gratis skopuss.", "Komm vorbei für Größenberatung und eine kostenlose Schuhpflege.")}</p><a href="/pages/contact-us">${t("Directions and contact →", "Veibeskrivelse og kontakt →", "Anfahrt und Kontakt →")}</a><h3>${t("Orders and returns", "Bestillinger og retur", "Bestellungen und Rückgaben")}</h3><p>${t("See your orders or register a return with your email address and order number.", "Se bestillingene dine eller meld retur med e-postadresse og ordrenummer.", "Sieh deine Bestellungen ein oder melde eine Rückgabe mit E-Mail-Adresse und Bestellnummer an.")}</p><a href="/pages/returns">${t("My orders →", "Mine bestillinger →", "Meine Bestellungen →")}</a></div></div><nav class="help-tabs" aria-label="${t("Help", "Hjelp", "Hilfe")}"><button type="button" data-help-tab="faq" aria-pressed="true">${faqIcon}<span>FAQ</span></button><button type="button" data-help-tab="contact" aria-pressed="false">${mailIcon}<span>${t("Contact us", "Kontakt oss", "Kontakt")}</span></button></nav></aside>`;
}

export const HELP_TOPICS = SECTIONS.map((section) => section.id);
