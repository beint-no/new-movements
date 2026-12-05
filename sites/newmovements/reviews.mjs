// Editorial snapshot of the four newest Google reviews that include written text.
// Source: Google Business Profile reviews sorted by newest, checked 2026-12-05. Rating-only
// reviews are skipped. Google shows review age only in weeks, so `date` is the year and month.
// Excerpts stay in the language they were written in.
// Refresh this file manually; the storefront never calls a review service.
export const GOOGLE_REVIEWS_URL = "https://search.google.com/local/reviews?placeid=ChIJAbMhE79tQUYR8i1ALv9joyk";
export const GOOGLE_REVIEW_COUNT = 75;
export const FEATURED_REVIEWS = [
  {
    name: "Ragnar Bø", date: "2026-12",
    excerpt: "Fantastisk guiding på størrelse og funksjon for norsk vintervær",
  },
  {
    name: "Kristian Greenway", date: "2026-12",
    excerpt: "Gode folk og gode sko!",
  },
  {
    name: "larsleroy", date: "2026-12",
    excerpt: "Superhyggelige folk, kanongode sko",
  },
  {
    name: "Roman Mosunov", date: "2026-12",
    excerpt: "I am so in love with the shoes I am 100% recommend to stop and bring one pair into your collection. The staff…",
  },
];
