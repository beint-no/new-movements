import { EDITORIAL_IMAGES } from "./editorial-image-manifest.mjs";
import { viewUrl } from "./merchandising.mjs";

// Site navigation (Martin, 2026-12-08): Men, Women and About open wide panels with link columns
// and three image tiles; Join and Reviews are plain links. The mobile menu has the same content
// in tabs with accordions. Panel images use the 640 px rendition and load only when a panel or
// the mobile menu opens (store.js copies data-nav-src to src), so closed menus cost no bytes.

const tileImage = (source) => {
  const image = EDITORIAL_IMAGES[source];
  const rendition = image?.renditions.find((item) => item.width >= 640) || image?.renditions.at(-1);
  return { url: rendition?.url || source, width: image?.width || 800, height: image?.height || 1000 };
};

const tile = ({ href, image, label, low = false }) => {
  const { url, width, height } = tileImage(image);
  return `<a class="nav-tile${low ? " nav-tile--low" : ""}" href="${href}"><span class="nav-tile-media"><img alt="" data-nav-src="${url}" width="${width}" height="${height}" decoding="async"></span><span class="nav-tile-label">${label}</span></a>`;
};

// Every menu as data, so the desktop panels and the mobile accordions never drift apart.
export function navigationMenus(t) {
  const shoes = (view) => ({
    title: t("Shoes", "Sko", "Schuhe", "Chaussures"),
    links: [
      [viewUrl("/collections/new-in", view), t("New arrivals", "Nyheter", "Neu eingetroffen", "Nouveautés")],
      [viewUrl("/collections/boots", view), t("Winter Boots", "Vinterboots", "Winterboots", "Boots d'hiver")],
      [viewUrl("/collections/winter-sneakers", view), t("Winter Sneakers", "Vintersneakers", "Wintersneaker", "Sneakers d'hiver")],
      [viewUrl("/collections/loafers-low-tops", view), "Loafers"],
      [viewUrl("/collections/low-hikers", view), "Low hikers"],
      [viewUrl("/collections/sneakers", view), "Sneakers"],
      [`/collections/${view}`, view === "women"
        ? t("All women's shoes", "Alle damesko", "Alle Damenschuhe", "Toutes les chaussures femme")
        : t("All men's shoes", "Alle herresko", "Alle Herrenschuhe", "Toutes les chaussures homme")],
    ],
  });
  const accessories = {
    title: t("Accessories", "Tilbehør", "Zubehör", "Accessoires"),
    links: [
      ["/collections/shoe-care", t("Shoe care", "Skopleie", "Schuhpflege", "Entretien des chaussures")],
      ["/pages/gift-cards", t("Gift card", "Gavekort", "Geschenkkarte", "Carte cadeau")],
    ],
  };
  const season = (view) => ({
    title: t("Season", "Sesong", "Saison", "Saison"),
    links: [
      [viewUrl("/collections/autumn-winter", view), t("Autumn &amp; winter", "Høst og vinter", "Herbst &amp; Winter", "Automne et hiver")],
      [viewUrl("/collections/spring-summer", view), t("Spring &amp; summer", "Vår og sommer", "Frühling &amp; Sommer", "Printemps et été")],
      ["/pages/recycle", t("20% Recycle", "20 % resirkulering", "20% Recycling", "Recyclage 20 %")],
    ],
  });
  return [
    {
      key: "men",
      label: t("Men", "Herre", "Herren", "Homme"),
      columns: [shoes("men"), accessories, season("men")],
      tiles: [
        { href: viewUrl("/collections/boots", "men"), image: "/brand-assets/hero-men.jpg", low: true, label: t("Winter Boots", "Vinterboots", "Winterboots", "Boots d'hiver") },
        { href: viewUrl("/collections/loafers-low-tops", "men"), image: "/brand-assets/journal/loafer-polido-03.jpg", label: "Loafers" },
        { href: viewUrl("/collections/sneakers", "men"), image: "/brand-assets/journal/zen-cognac.jpg", label: "Sneakers" },
      ],
    },
    {
      key: "women",
      label: t("Women", "Dame", "Damen", "Femme"),
      columns: [shoes("women"), accessories, season("women")],
      tiles: [
        { href: viewUrl("/collections/boots", "women"), image: "/brand-assets/hero-women.jpg", low: true, label: t("Winter Boots", "Vinterboots", "Winterboots", "Boots d'hiver") },
        { href: viewUrl("/collections/sneakers", "women"), image: "/brand-assets/journal/zen-sand.jpg", label: "Sneakers" },
        { href: viewUrl("/collections/loafers-low-tops", "women"), image: "/brand-assets/journal/loafer-card.jpg", label: "Loafers" },
      ],
    },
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
            ["/pages/contact-us", t("NM Community Center, Oslo", "NM Community Center, Oslo", "NM Community Center, Oslo", "NM Community Center, Oslo")],
            ["/pages/join", t("Join the community", "Bli med i fellesskapet", "Werde Teil der Community", "Rejoindre la communauté")],
            ["/pages/reviews", t("Customer reviews", "Kundeanmeldelser", "Kundenbewertungen", "Avis clients")],
          ],
        },
      ],
      tiles: [
        { href: "/pages/evensen-story", image: "/brand-assets/story-johnny.jpg", label: t("Our story", "Vår historie", "Unsere Geschichte", "Notre histoire") },
        { href: "/pages/materials", image: "/brand-assets/materials-craft.webp", label: t("Our craft", "Håndverket vårt", "Unser Handwerk", "Notre savoir-faire") },
        { href: "/pages/contact-us", image: "/brand-assets/journal/store-card.jpg", label: t("Store", "Butikken", "Store", "Boutique") },
      ],
    },
  ];
}

const links = (items) => items.map(([href, label]) => `<a href="${href}">${label}</a>`).join("");

export function desktopNavigation(t, menus) {
  const toggles = menus.map((menu) => `<button type="button" data-nav-toggle aria-expanded="false" aria-controls="nav-${menu.key}">${menu.label}</button>`).join("");
  return `<nav class="desktop-nav" aria-label="${t("Primary", "Hovedmeny", "Primär", "Principal")}">${toggles}<a href="/pages/join">${t("Join", "Bli med", "Mitmachen", "Rejoindre")}</a><a href="/pages/reviews">${t("Reviews", "Anmeldelser", "Bewertungen", "Avis")}</a></nav>`;
}

export function navigationPanels(menus) {
  return menus.map((menu) => `<div class="nav-panel" id="nav-${menu.key}" data-nav-panel data-open="false" aria-hidden="true" inert><div class="nav-panel-inner"><div class="nav-panel-columns">${menu.columns.map((column) => `<div><p>${column.title}</p>${links(column.links)}</div>`).join("")}</div><div class="nav-panel-tiles">${menu.tiles.map(tile).join("")}</div></div></div>`).join("");
}

export function mobileNavigation(t, menus, { active = "", localeTools = "" } = {}) {
  const selected = menus.some((menu) => menu.key === active) ? active : "men";
  const tabs = menus.map((menu) => `<button type="button" role="tab" id="mnav-tab-${menu.key}" aria-controls="mnav-${menu.key}" aria-selected="${menu.key === selected}" data-mnav-tab>${menu.label}</button>`).join("");
  const panels = menus.map((menu) => `<div class="mnav-panel" id="mnav-${menu.key}" role="tabpanel" aria-labelledby="mnav-tab-${menu.key}"${menu.key === selected ? "" : " hidden"}><div class="mnav-tiles">${menu.tiles.map(tile).join("")}</div>${menu.columns.map((column, index) => `<details class="mnav-group"${index === 0 ? " open" : ""}><summary>${column.title}</summary><div>${links(column.links)}</div></details>`).join("")}</div>`).join("");
  return `<nav class="mobile-nav" id="mobile-nav" data-mobile-nav aria-label="${t("Menu", "Meny", "Menü", "Menu")}"><div class="mnav-tabs" role="tablist">${tabs}<a href="/pages/reviews">${t("Reviews", "Anmeldelser", "Bewertungen", "Avis")}</a></div>${panels}<div class="mobile-nav-help"><a href="/pages/size-guide">${t("Size guide", "Størrelsesguide", "Größenratgeber", "Guide des tailles")}</a><a href="/pages/help">${t("Help", "Hjelp", "Hilfe", "Aide")}</a><a href="/pages/join">${t("Join", "Bli med", "Mitmachen", "Rejoindre")}</a><a href="/pages/returns">${t("Log in · My orders", "Logg inn · Mine bestillinger", "Anmelden · Meine Bestellungen", "Se connecter · Mes commandes")}</a></div>${localeTools}</nav>`;
}

// Footer (Martin, 2026-12-08), after the same reference as the menus: newsletter first, then
// four link columns, then country, language, payment and social on one line.
export function footerColumns(t) {
  return [
    {
      title: t("Shop", "Handle", "Shop", "Boutique"),
      links: [
        ["/collections/women", t("Women", "Dame", "Damen", "Femme")],
        ["/collections/men", t("Men", "Herre", "Herren", "Homme")],
        ["/collections/new-in", t("New arrivals", "Nyheter", "Neu eingetroffen", "Nouveautés")],
        ["/collections/all", t("All shoes", "Alle sko", "Alle Schuhe", "Toutes les chaussures")],
        ["/collections/shoe-care", t("Shoe care", "Skopleie", "Schuhpflege", "Entretien des chaussures")],
        ["/pages/gift-cards", t("Gift card", "Gavekort", "Geschenkkarte", "Carte cadeau")],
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
      title: "New Movements",
      links: [
        ["/pages/evensen-story", t("Our story", "Vår historie", "Unsere Geschichte", "Notre histoire")],
        ["/pages/our-philosophy", t("Our philosophy", "Vår filosofi", "Unsere Philosophie", "Notre philosophie")],
        ["/pages/materials", t("Materials", "Materialer", "Materialien", "Matériaux")],
        ["/pages/recycle", t("Recycle", "Resirkulering", "Recycling", "Recyclage")],
        ["/blogs/news", "Journal"],
        ["/pages/reviews", t("Reviews", "Anmeldelser", "Bewertungen", "Avis")],
        ["/pages/career-opportunities", t("Careers", "Jobb hos oss", "Karriere", "Carrières")],
      ],
    },
  ];
}

export function footerLinkColumns(t) {
  const visit = `<div class="footer-visit"><h2>${t("Visit us", "Besøk oss", "Besuche uns", "Nous rendre visite")}</h2><address>NM Community Center<br>Nedre Slottsgate 8<br>0157 Oslo</address><a href="mailto:store@newmovements.com">store@newmovements.com</a><a href="https://maps.app.goo.gl/Pzx9rjb4sbFoEdZc7" rel="external">${t("Get directions →", "Finn veien →", "Route planen →", "Itinéraire →")}</a></div>`;
  return `<div class="footer-columns">${footerColumns(t).map((column) => `<div><h2>${column.title}</h2>${links(column.links)}</div>`).join("")}${visit}</div>`;
}
