import assert from "node:assert/strict";
import test from "node:test";
import { productView } from "../merchandising.mjs";

test("photos Martin hid from Women stay out of the women view but show for men", () => {
  const image = (id, name) => ({ url: `https://app.reai.no/media/product-images/${id}/${name}` });
  const product = {
    handle: "space-boot-macchiato-brown",
    options: [{ name: "Size", values: ["38", "42"] }],
    variants: [38, 42].map((size) => ({ id: `v${size}`, options: [{ name: "Size", value: String(size) }] })),
    images: [
      image("a1", "space-boots-brown-side-5760x5760.avif"),
      image("1af4569b-4bc5-40a8-b840-949e45cc756e", "space-boot-macchiato-bench-close-women.avif"),
      image("c6724c53-d2e3-4677-a08c-bfa9d9eb4818", "martin-3-5760x5760.avif"),
      image("b2", "space-boot-camel-full-body-women.avif"),
    ],
  };
  const women = productView(product, "women").images.map((item) => item.url.split("/").pop());
  assert.deepEqual(women, ["space-boots-brown-side-5760x5760.avif", "space-boot-camel-full-body-women.avif"]);
  const men = productView(product, "men").images.map((item) => item.url.split("/").pop());
  assert.ok(men.includes("martin-3-5760x5760.avif"));
});

test("the Zipper Boot skirt photo is for Women only", () => {
  const photo = "https://app.reai.no/media/product-images/7e990d81-ed04-426a-ad75-2d9e5849866e/zipper-boots-web-5760x5760.avif";
  const product = {
    handle: "zipper-boot-black", options: [{ name: "Size", values: ["40"] }], variants: [{ id: "v", options: [{ name: "Size", value: "40" }] }],
    images: [{ url: "https://app.reai.no/media/product-images/a1/zipper-boot-black-side.avif" }, { url: photo }],
  };
  const shows = (view) => productView(product, view).images.some((image) => image.url === photo);
  assert.deepEqual([shows("women"), shows("men"), shows("")], [true, false, true]);
});
