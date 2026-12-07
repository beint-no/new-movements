// Editorial snapshot of English-language Google reviews, three from women and three from men,
// so shoppers in both the women's and the men's view see themselves in the reviews
// (Martin, 2026-12-07), all from the last six months. Source: all Google Business Profile reviews, checked 2026-12-07.
// Google shows review age only relative to today, so `date` is the estimated year and month.
// `audience` orders the cards: the shopper's own view comes first. Refresh this file manually;
// the storefront never calls a review service.
export const GOOGLE_REVIEWS_URL = "https://search.google.com/local/reviews?placeid=ChIJAbMhE79tQUYR8i1ALv9joyk";
export const GOOGLE_REVIEW_COUNT = 75;
export const FEATURED_REVIEWS = [
  {
    name: "Katie Mohler", date: "2026-08", audience: "women",
    excerpt: "The Owner Gustav was super friendly and shared the story of his family’s shoe making history. The sustainability and quality of the shoes and brand is impressive…",
  },
  {
    name: "Roman Mosunov", date: "2026-12", audience: "men",
    excerpt: "I am so in love with the shoes I am 100% recommend to stop and bring one pair into your collection. The staff is extremely helpfull and friendly",
  },
  {
    name: "Shirin Caramês", date: "2026-06", audience: "women",
    excerpt: "Really great shoe store! Super friendly staff, nice selection, and the shoes are incredibly comfortable.",
  },
  {
    name: "Jan C", date: "2026-09", audience: "men",
    excerpt: "Great leather shoes, norwegian brand and very friendly staff. Will be back on my next Oslo trip and will definitely buy some winter shoes when the new ones are released",
  },
  {
    name: "Melenie Broyles", date: "2026-07", audience: "women",
    excerpt: "Beautiful handmade shoes. Very cool and comfortable. Ask for the story, you won’t be sorry.",
  },
  {
    name: "Grant Gebetsberger", date: "2026-09", audience: "men",
    excerpt: "Very comfortable, stylish, and durable shoes.",
  },
];

// The shopper's own view first, keeping the editorial order within each group; without a
// view the list stays mixed as written above.
export function reviewsForView(view) {
  if (view !== "women" && view !== "men") return FEATURED_REVIEWS;
  return [...FEATURED_REVIEWS.filter((review) => review.audience === view), ...FEATURED_REVIEWS.filter((review) => review.audience !== view)];
}
