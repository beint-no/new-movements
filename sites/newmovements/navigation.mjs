import { EDITORIAL_IMAGES } from "./editorial-image-manifest.mjs";
import { viewUrl } from "./merchandising.mjs";
import { WINTER_SALES } from "./winter-sales.mjs";

// Site navigation (Martin, 2026-12-08): Men, Women and About open wide panels with link columns;
// Join and Reviews are plain links. Men and Women have no images; About keeps three image tiles,
// which load only when the panel or the mobile About tab opens (store.js copies data-nav-src to
// src), so closed menus cost no bytes. The mobile menu has the same content in tabs with accordions.

const tileImage = (source) => {
  const image = EDITORIAL_IMAGES[source];
  const rendition = image?.renditions.find((item) => item.width >= 640) || image?.renditions.at(-1);
  return { url: rendition?.url || source, width: image?.width || 800, height: image?.height || 1000 };
};

const tile = ({ href, image, label, top = false }) => {
  const { url, width, height } = tileImage(image);
  return `<a class="nav-tile${top ? " nav-tile--top" : ""}" href="${href}"><span class="nav-tile-media"><img alt="" data-nav-src="${url}" width="${width}" height="${height}" decoding="async"></span><span class="nav-tile-label">${label}</span></a>`;
};

const escapeText = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

// Bestsellers are the four shoes that sold most this winter for the view (winter-sales.mjs),
// limited to products that are published in this store. Accessories such as insoles are left out.
const BESTSELLER_COUNT = 4;
function bestsellers(store, view) {
  const products = new Map((store?.products || []).map((product) => [product.handle, product]));
  return Object.entries(WINTER_SALES[view] || {})
    .sort((a, b) => b[1] - a[1])
    .map(([handle]) => products.get(handle))
    .filter((product) => product && !/insole|såle|spray|care/i.test(product.handle))
    .slice(0, BESTSELLER_COUNT)
    .map((product) => [viewUrl(`/products/${product.handle}`, view), escapeText(product.title)]);
}

// Every menu as data, so the desktop panels and the mobile accordions never drift apart.
// A column may carry a second group (`then`), shown under the first like the reference layout.
export function navigationMenus(t, store) {
  const shoes = (view) => ({
    title: t("Shoes", "Sko", "Schuhe", "Chaussures"),
    links: [
      [viewUrl("/collections/new-in", view), t("New arrivals", "Nyheter", "Neu eingetroffen", "Nouveautés")],
      [viewUrl("/collections/boots", view), t("Winter Boots", "Vinterboots", "Winterboots", "Boots d'hiver")],
      [viewUrl("/collections/winter-sneakers", view), t("Winter Sneakers", "Vintersneakers", "Wintersneaker", "Sneakers d'hiver")],
      [viewUrl("/collections/loafers-low-tops", view), "Loafers"],
      [viewUrl("/collections/low-hikers", view), "Low hikers"],
      [viewUrl("/collections/sneakers", view), "Sneakers"],
      [viewUrl("/collections/archive", view), t("The Archive", "Arkivet", "Das Archiv", "Les Archives")],
    ],
    viewAll: [`/collections/${view}`, t("View all", "Se alle", "Alle ansehen", "Tout voir")],
  });
  const accessories = (view) => ({
    title: t("Accessories", "Tilbehør", "Zubehör", "Accessoires"),
    links: [
      ["/collections/shoe-care", t("Shoe care", "Skopleie", "Schuhpflege", "Entretien des chaussures")],
      ["/pages/gift-cards", t("Gift card", "Gavekort", "Geschenkkarte", "Carte cadeau")],
    ],
    then: {
      title: view === "women"
        ? t("Women's season", "Sesong for dame", "Damen-Saison", "Saison femme")
        : t("Men's season", "Sesong for herre", "Herren-Saison", "Saison homme"),
      links: [
        [viewUrl("/collections/autumn-winter", view), t("Autumn &amp; winter", "Høst og vinter", "Herbst &amp; Winter", "Automne et hiver")],
        [viewUrl("/collections/spring-summer", view), t("Spring &amp; summer", "Vår og sommer", "Frühling &amp; Sommer", "Printemps et été")],
      ],
    },
  });
  const sellers = (view) => ({
    title: t("Bestsellers", "Bestselgere", "Bestseller", "Meilleures ventes"),
    links: bestsellers(store, view),
  });
  const help = {
    title: t("Help", "Hjelp", "Hilfe", "Aide"),
    links: [
      ["/pages/size-guide", t("Size guide", "Størrelsesguide", "Größenratgeber", "Guide des tailles")],
      ["/policies/shipping-policy", t("Shipping", "Frakt", "Versand", "Livraison")],
      ["/pages/returns", t("Returns &amp; exchanges", "Retur og bytte", "Rückgabe &amp; Umtausch", "Retours et échanges")],
      ["/pages/recycle", t("20% Recycle", "20 % resirkulering", "20% Recycling", "Recyclage 20 %")],
    ],
  };
  const shopColumns = (view) => [shoes(view), accessories(view), sellers(view), help].filter((column) => column.links.length);
  return [
    { key: "men", label: t("Men", "Herre", "Herren", "Homme"), columns: shopColumns("men"), tiles: [] },
    { key: "women", label: t("Women", "Dame", "Damen", "Femme"), columns: shopColumns("women"), tiles: [] },
    {
      key: "about",
      label: t("About", "Om oss", "Über uns", "À propos"),
      columns: [
        {
          title: t("About", "Om oss", "Über uns", "À propos"),
          links: [
            ["/pages/evensen-story", t("Our story", "Vår historie", "Unsere Geschichte", "Notre histoire")],
            ["/pages/our-philosophy", t("Our philosophy", "Vår filosofi", "Unsere Philosophie", "Notre philosophie")],
            ["/pages/materials", t("Materials &amp; production", "Materialer og produksjon", "Materialien &amp; Produktion", "Matériaux et production")],
            ["/pages/recycle", t("20% Recycle", "20 % resirkulering", "20% Recycling", "Recyclage 20 %")],
            ["/blogs/news", "Journal"],
            ["/pages/career-opportunities", t("Careers", "Jobb hos oss", "Karriere", "Carrières")],
          ],
        },
        {
          title: t("Support", "Kundeservice", "Kundenservice", "Service client"),
          links: [
            ["/pages/help", t("Help &amp; FAQ", "Hjelp og spørsmål", "Hilfe &amp; FAQ", "Aide et FAQ")],
            ["/pages/size-guide", t("Size guide", "Størrelsesguide", "Größenratgeber", "Guide des tailles")],
            ["/policies/shipping-policy", t("Shipping", "Frakt", "Versand", "Livraison")],
            ["/pages/returns", t("Returns &amp; exchanges", "Retur og bytte", "Rückgabe &amp; Umtausch", "Retours et échanges")],
            ["/pages/warranty-policy", t("Warranty", "Garanti", "Garantie", "Garantie")],
            ["/pages/contact-us", t("Contact us", "Kontakt oss", "Kontaktiere uns", "Nous contacter")],
          ],
        },
        {
          title: t("Find us", "Finn oss", "Finde uns", "Nous trouver"),
          links: [
            ["/pages/contact-us", t("Our Store at Steen &amp; Strøm, Oslo", "Vår butikk på Steen &amp; Strøm, Oslo", "Unser Store bei Steen &amp; Strøm, Oslo", "Notre boutique chez Steen &amp; Strøm, Oslo")],
            ["/pages/join", t("Join the community", "Bli med i fellesskapet", "Werde Teil der Community", "Rejoindre la communauté")],
            ["/pages/reviews", t("Customer reviews", "Kundeanmeldelser", "Kundenbewertungen", "Avis clients")],
          ],
        },
      ],
      tiles: [
        { href: "/pages/evensen-story", image: "/brand-assets/story-johnny.jpg", top: true, label: t("Our story", "Vår historie", "Unsere Geschichte", "Notre histoire") },
        { href: "/pages/materials", image: "/brand-assets/materials-craft.webp", label: t("Our craft", "Håndverket vårt", "Unser Handwerk", "Notre savoir-faire") },
        { href: "/pages/contact-us", image: "/brand-assets/store-front.jpg", label: t("Our store", "Butikken vår", "Unser Store", "Notre boutique") },
      ],
    },
  ];
}

const links = (items) => items.map(([href, label, attributes = ""]) => `<a href="${href}"${attributes}>${label}</a>`).join("");
const viewAllLink = (column) => (column.viewAll ? `<a class="nav-view-all" href="${column.viewAll[0]}">${column.viewAll[1]}</a>` : "");

export function desktopNavigation(t, menus) {
  const toggles = menus.map((menu) => `<button type="button" data-nav-toggle aria-expanded="false" aria-controls="nav-${menu.key}">${menu.label}</button>`).join("");
  return `<nav class="desktop-nav" aria-label="${t("Primary", "Hovedmeny", "Primär", "Principal")}">${toggles}<a href="/pages/join">${t("Join", "Bli med", "Mitmachen", "Rejoindre")}</a><a href="/pages/reviews">${t("Reviews", "Anmeldelser", "Bewertungen", "Avis")}</a></nav>`;
}

export function navigationPanels(menus) {
  const column = (item) => `<div><p>${item.title}</p>${links(item.links)}${viewAllLink(item)}${item.then ? `<p class="nav-subheading">${item.then.title}</p>${links(item.then.links)}` : ""}</div>`;
  return menus.map((menu) => `<div class="nav-panel${menu.tiles.length ? " nav-panel--tiles" : ""}" id="nav-${menu.key}" data-nav-panel data-open="false" aria-hidden="true" inert><div class="nav-panel-inner"><div class="nav-panel-columns">${menu.columns.map(column).join("")}</div>${menu.tiles.length ? `<div class="nav-panel-tiles">${menu.tiles.map(tile).join("")}</div>` : ""}</div></div>`).join("");
}

export function mobileNavigation(t, menus, { active = "", localeTools = "" } = {}) {
  const selected = menus.some((menu) => menu.key === active) ? active : "men";
  const tabs = menus.map((menu) => `<button type="button" role="tab" id="mnav-tab-${menu.key}" aria-controls="mnav-${menu.key}" aria-selected="${menu.key === selected}" data-mnav-tab>${menu.label}</button>`).join("");
  // Second groups become their own accordion on mobile, as in the reference layout.
  const groups = (menu) => menu.columns.flatMap((column) => [column, ...(column.then ? [column.then] : [])]);
  const panels = menus.map((menu) => `<div class="mnav-panel" id="mnav-${menu.key}" role="tabpanel" aria-labelledby="mnav-tab-${menu.key}"${menu.key === selected ? "" : " hidden"}>${groups(menu).map((group) => `<details class="mnav-group"><summary>${group.title}</summary><div>${links(group.links)}${viewAllLink(group)}</div></details>`).join("")}${menu.tiles.length ? `<div class="mnav-tiles">${menu.tiles.map(tile).join("")}</div>` : ""}</div>`).join("");
  return `<nav class="mobile-nav" id="mobile-nav" data-mobile-nav aria-label="${t("Menu", "Meny", "Menü", "Menu")}"><div class="mnav-tabs" role="tablist">${tabs}<a href="/pages/reviews">${t("Reviews", "Anmeldelser", "Bewertungen", "Avis")}</a></div>${panels}<div class="mobile-nav-help"><a href="/pages/size-guide">${t("Size guide", "Størrelsesguide", "Größenratgeber", "Guide des tailles")}</a><a href="/pages/help">${t("Help", "Hjelp", "Hilfe", "Aide")}</a><a href="/pages/join">${t("Join", "Bli med", "Mitmachen", "Rejoindre")}</a><a href="/pages/returns">${t("Log in · My orders", "Logg inn · Mine bestillinger", "Anmelden · Meine Bestellungen", "Se connecter · Mes commandes")}</a></div>${localeTools}</nav>`;
}

// Footer (Martin, 2026-12-08), after the same reference as the menus: three delivery promises,
// a short brand story, then Shop, Help, New Movements, Recycling programme and Newsletter columns,
// and a black legal bar.
export function footerColumns(t) {
  return [
    {
      title: t("Shop", "Handle", "Shop", "Boutique"),
      links: [
        ["/collections/men", t("Men", "Herre", "Herren", "Homme")],
        ["/collections/women", t("Women", "Dame", "Damen", "Femme")],
        ["/collections/new-in", t("New arrivals", "Nyheter", "Neu eingetroffen", "Nouveautés")],
        ["/collections/boots", t("Winter Boots", "Vinterboots", "Winterboots", "Boots d'hiver")],
        ["/collections/winter-sneakers", t("Winter Sneakers", "Vintersneakers", "Wintersneaker", "Sneakers d'hiver")],
        ["/collections/shoe-care", t("Shoe care", "Skopleie", "Schuhpflege", "Entretien des chaussures")],
        ["/collections/archive", t("The Archive", "Arkivet", "Das Archiv", "Les Archives")],
        ["/pages/gift-cards", t("Gift card", "Gavekort", "Geschenkkarte", "Carte cadeau")],
      ],
    },
    {
      title: t("Help", "Hjelp", "Hilfe", "Aide"),
      links: [
        ["/pages/returns", t("Track order", "Spor bestilling", "Bestellung verfolgen", "Suivre ma commande")],
        ["/pages/returns", t("Make a return", "Returner en vare", "Rücksendung starten", "Faire un retour")],
        ["/pages/size-guide", t("Size guide", "Størrelsesguide", "Größenratgeber", "Guide des tailles")],
        ["/policies/shipping-policy", t("Shipping", "Frakt", "Versand", "Livraison")],
        ["/pages/help", t("Help", "Hjelp", "Hilfe", "Aide")],
      ],
    },
    {
      title: "New Movements",
      links: [
        ["/pages/contact-us", t("Where to find us", "Her finner du oss", "So findest du uns", "Où nous trouver")],
        ["/pages/reviews", t("Reviews", "Anmeldelser", "Bewertungen", "Avis")],
        ["/blogs/news", "Journal"],
        ["https://www.instagram.com/newmovements", "Instagram", ' rel="external"'],
        ["/pages/career-opportunities", t("Careers", "Jobb hos oss", "Karriere", "Carrières")],
      ],
    },
    {
      title: t("Recycling programme", "Resirkulerings\u00ADprogram", "Recycling\u00ADprogramm", "Programme de recyclage"),
      links: [
        ["/pages/recycle", t("How it works", "Slik fungerer det", "So funktioniert es", "Comment ça marche")],
        ["/pages/recycle", t("20% off your next pair", "20 % rabatt på neste par", "20% Rabatt auf dein nächstes Paar", "20 % de réduction sur votre prochaine paire")],
        ["/pages/our-philosophy", t("Our philosophy", "Vår filosofi", "Unsere Philosophie", "Notre philosophie")],
        ["/pages/materials", t("Materials", "Materialer", "Materialien", "Matériaux")],
      ],
    },
  ];
}

export function footerLinkColumns(t, newsletter) {
  return `<div class="footer-columns">${footerColumns(t).map((column) => `<div><h2>${column.title}</h2>${links(column.links)}</div>`).join("")}<section class="newsletter footer-newsletter" aria-labelledby="newsletter-heading"><h2 id="newsletter-heading">${t("Newsletter", "Nyhetsbrev", "Newsletter", "Newsletter")}</h2><p>${t("5% off your first order, plus news on drops, products &amp; events.", "5 % rabatt på første bestilling, og nyheter om slipp, produkter og arrangementer.", "5% Rabatt auf deine erste Bestellung, dazu News zu Drops, Produkten &amp; Events.", "5 % de réduction sur votre première commande, et nos nouveautés, produits et événements.")}</p>${newsletter}</section></div>`;
}
