import { composeProductView, imageMatchesTokens } from "../../packages/reai-cloudflare-storefront/merchandising.mjs";

// Shoe-care additions offered in the bag. Shoe Cleaner was removed on request (Martin, 2026-12-01).
export const CART_UPSELL_HANDLES = [
  "organotex-waterproofing-spray",
  "organotex-leather-wax",
];

// Shoe-care products never count as "shoes" for the waterproofing spray gift, whether or not the
// bag currently offers them.
// Aerosol products are dangerous goods for DHL export, so they are only suggested in Norway (NOK).
export const NORWAY_ONLY_HANDLES = Object.freeze(["organotex-waterproofing-spray"]);
export const upsellHandlesFor = (currency) => CART_UPSELL_HANDLES.filter((handle) => currency === "NOK" || !NORWAY_ONLY_HANDLES.includes(handle));

export const SHOE_CARE_HANDLES = Object.freeze([
  "organotex-shoe-cleaner",
  ...CART_UPSELL_HANDLES,
]);

export const VIEWS = {
  women: { label: "Women", minSize: 35, maxSize: 42, imageTokens: ["women", "woman", "female", "her"] },
  men: { label: "Men", minSize: 39, maxSize: 48, imageTokens: ["men", "man", "male", "him"] },
};

const PRODUCT_SHOT_TOKENS = ["side", "side2", "sidez", "back", "front", "front2", "insole"];
export const isProductShot = (image) => imageMatchesTokens(image, PRODUCT_SHOT_TOKENS)
  && !imageMatchesTokens(image, Object.values(VIEWS).flatMap((view) => view.imageTokens));

export const selectedView = (context, fallback = "") => {
  const value = context?.url?.searchParams.get("view");
  return value === "all" ? "" : Object.hasOwn(VIEWS, value || "") ? value : fallback;
};

export const sizeValue = (variant) => (variant.options || []).find((option) => option.name.toLowerCase() === "size")?.value || "";
const sizeCollator = new Intl.Collator("en", { numeric: true });
export const sortProductSizes = (product) => ({ ...product, variants: [...(product.variants || [])].sort((left, right) => {
  const a = sizeValue(left), b = sizeValue(right);
  const numeric = (value) => Number(String(value).replace(",", ".").replace("½", ".5").replace("⅓", ".333").replace("⅔", ".667"));
  const an = numeric(a), bn = numeric(b);
  return a && b && Number.isFinite(an) && Number.isFinite(bn) ? an - bn : sizeCollator.compare(String(a), String(b));
}) });

// Photos hidden from one view whatever their filename says (ReAI image ids).
// Martin, 2026-12-13: the Space Boot bench photo and the Allrounder jeans photo are not for Women.
export const VIEW_HIDDEN_IMAGES = {
  women: [
    "1af4569b-4bc5-40a8-b840-949e45cc756e", // space-boot-macchiato-bench-close-women
    "c6724c53-d2e3-4677-a08c-bfa9d9eb4818", // martin-3 (Allrounder, jeans and grey sneakers)
    "c49b1f80-7897-49c2-9f0a-3c8fa4cc93bc", // Allrounder leather white and grey, man on a stool
    "ebf57b22-528b-405a-96c6-8f9b131d6ecd", // Allrounder white and grey, the same photo
    "3c5361ec-59bf-47f7-988a-064294bbf16a", // Allrounder leather white and grey, red armchair
    "aafd6b4d-2523-4e87-a1c0-72891fb7af17", // Allrounder leather white and olive, the same photo
    "39c822b4-507c-465b-9f77-624d70ca252d", // Allrounder S beige and olive, man with a dog
    "e2b6ae7d-34a2-40ee-a918-d7288b1f0c86", // Allrounder S beige and orange, shorts
    "27e330b6-ecd5-4cbd-ad95-8829aad29477", // Allrounder white and olive, running up the stairs
    "7466f4dc-9fc2-481c-a64f-9e7c8cd963f2", // Loafer Polished, blue shirt
    "5340711f-bed2-42b1-8432-a7347df23cee", // Low Cloud macchiato, checked shirt
    "5e3006a9-0690-4a3e-bebd-7a2294942023", // Moss ivory, running in the meadow
    "e02c2220-0bf2-4e79-b525-a871a7e47b16", // Original olive brown, man walking by the ruin
    "91be508b-5fe4-41f0-82a4-8904d29fa53a", // Zen Suede night blue, man by the wall
    "2ac37537-9199-45e6-ae03-a7d2fa861602", // Zen olive green, striped shirt and jeans
    "5ed68fcd-c7f1-49e3-b034-80caae54d683", // Classic Vegan green, checked shirt, sitting
    "f942360c-dd9a-400f-a9d6-cfa21db8bf37", // Classic Vegan green, checked shirt, walking
    "43d19587-4aa5-4e8d-ab86-786a3a806b2a", // Low Cloud black, hand holding the shoes
    "2e50d130-872d-4cf3-ae0d-4685f868e435", // Allrounder Y beige smooth forest, green puffer jacket
  ],
  // Martin, 2026-12-16: the filename does not say whose photo it is.
  men: [
    "7e990d81-ed04-426a-ad75-2d9e5849866e", // zipper-boots-web (Zipper Boot, skirt and wool socks in the grass)
    "c2e23f7f-bc99-47f5-b3f6-6066ff9895dc", // Allrounder S beige and black, model on a stool
    "46e677da-e256-4fa4-bbc1-c18f29a63833", // Allrounder S beige and pink, model on the floor
    "138be820-6550-43d7-8a22-3dea66dd8692", // Allrounder white and olive, model in a chair
    "764c23a8-f159-4d3f-a8b1-6e65e6e33879", // Loafer Polished, sheer tights
    "4189321f-3ab6-4636-a107-d4a13b380e77", // Zen Technical Nubuck sand beige, model in the woods
    "8a0891d0-d677-4807-904b-01ae9c68a3a6", // Moss black, hands with rings and a watch
    "a8218693-e107-48a9-80b6-2d4f2d30e3d5", // Moss macchiato, hand with a ring
    "2d1c2ed8-2d9e-47e8-b338-ca4fb09ae522", // Moss macchiato, hand with a ring, from the side
    "76052e8c-dce6-4256-b946-b8752edad383", // Norwegian Sneaker white and beige, hands with rings
  ],
};

const hiddenIn = (view) => (image) => (VIEW_HIDDEN_IMAGES[view] || []).some((id) => String(image?.url || "").includes(`/${id}/`));

// Models left out of a view even when their sizes fit (Martin, 2026-12-09: High Space Boot is shown
// to women only; 2026-12-16: so is Moss Azure, made in EU 36–41). It covers the listings, the colours
// and the Women/Men tabs; the product page itself stays reachable.
// Largest EU size the store offers for a model, whatever ReAI holds (Martin, 2026-12-19: High Space
// Boot up to 42). The larger sizes disappear everywhere: product page, size filters and stock.
export const MODEL_MAX_SIZE = { "high-space-boot-": 42 };
export function capModelSizes(product) {
  const max = Object.entries(MODEL_MAX_SIZE).find(([prefix]) => product?.handle?.startsWith(prefix))?.[1];
  if (max == null) return product;
  const size = (variant) => Number(String(sizeValue(variant)).replace(",", "."));
  return { ...product, variants: (product.variants || []).filter((variant) => !Number.isFinite(size(variant)) || !sizeValue(variant) || size(variant) <= max) };
}

export const VIEW_EXCLUDED_PREFIXES = { men: ["high-space-boot-", "moss-leather-azure"] };

/** The product as one audience sees it, or null when it is not offered there. */
export function productView(product, view) {
  if ((VIEW_EXCLUDED_PREFIXES[view] || []).some((prefix) => product.handle?.startsWith(prefix))) return null;
  product = sortProductSizes(product);
  const configuration = VIEWS[view];
  if (!configuration) return product;
  const composed = composeProductView(product, {
    option: "Size",
    values: (product.variants || []).flatMap((variant) => variant.options || [])
      .filter((option) => option.name.toLowerCase() === "size" && Number(option.value) >= configuration.minSize && Number(option.value) <= configuration.maxSize)
      .map((option) => option.value),
    imageTokens: configuration.imageTokens,
    excludedImageTokens: Object.entries(VIEWS).filter(([key]) => key !== view).flatMap(([, value]) => value.imageTokens),
  });
  const hidden = hiddenIn(view);
  return catalogImageOrder(product, composed && { ...composed, images: (composed.images || []).filter((image) => !hidden(image)) });
}

// The women/men views only hide the other audience's photos: the gallery keeps the ReAI
// image order (studio product shots first, then lifestyle photos as arranged in ReAI), so the
// merchant controls where an audience photo appears (Martin, 2026-11-25).
function catalogImageOrder(source, product) {
  if (!product) return product;
  const position = new Map((source.images || []).map((image, index) => [image.url, index]));
  const images = [...(product.images || [])].sort((left, right) => (position.get(left.url) ?? 0) - (position.get(right.url) ?? 0));
  return { ...product, images: [...images.filter(isProductShot), ...images.filter((image) => !isProductShot(image))] };
}

export const viewUrl = (path, view) => `${path}${view ? `?view=${view}` : ""}`;

export function productsForView(products, view) {
  return products.flatMap((product) => {
    const composed = productView(product, view);
    return composed ? [{ ...composed, view, url: viewUrl(`/products/${product.handle}`, view) }] : [];
  });
}
