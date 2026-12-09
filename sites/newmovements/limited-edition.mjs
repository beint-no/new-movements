// Limited Edition styles (Martin, 2026-12-09): small runs that will not be remade. They carry a
// "Limited Edition" flag on cards and product pages, and they make up the Archive (/collections/archive),
// which is shown at full price: New Movements has no sales.
export const LIMITED_EDITION_HANDLES = [
  "allrounder-y-earth-brown-turquoise",
  "allrounder-y-black-nordic-grey",
  "allrounder-y-white",
  "norwegian-sneaker-leather-forest-green",
  "norwegian-sneaker-technical-beige-sand",
  "norwegian-sneaker-technical-smooth-forest",
];

export const ARCHIVE_HANDLE = "archive";

export const isLimitedEdition = (product) => LIMITED_EDITION_HANDLES.includes(product?.handle);
