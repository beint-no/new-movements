// Editorial snapshot of English-language Google reviews, checked 2026-12-07 against all reviews
// on the Google Business Profile. Google shows review age only relative to today, so `date` is
// the estimated year and month. Refresh this file manually; the storefront never calls a review
// service.
//
// The women's and men's views have their own selections (Martin, 2026-12-07): the men's view
// shows only reviews from men, newest first; the women's view leads with at least two reviews
// from women and may include one or two from men. Pages without a view mix both lists.
export const GOOGLE_REVIEWS_URL = "https://search.google.com/local/reviews?placeid=ChIJAbMhE79tQUYR8i1ALv9joyk";
export const GOOGLE_REVIEW_COUNT = 75;

const KATIE = {
  name: "Katie Mohler", date: "2026-08",
  excerpt: "The sustainability and quality of the shoes and brand is impressive, and is displayed well by the shoes themselves. Having a pair of full leather shoes isn’t a ‘norm’ for casual wear in the US. But we love it. We both ended up buying a pair.",
};
const MELENIE = {
  name: "Melenie Broyles", date: "2026-07",
  excerpt: "Gustav was amazing! What a cool experience! Beautiful handmade shoes. Very cool and comfortable. Ask for the story, you won’t be sorry.",
};
const SHIRIN = {
  name: "Shirin Caramês", date: "2026-06",
  excerpt: "Really great shoe store! Super friendly staff, nice selection, and the shoes are incredibly comfortable.",
};
const ROMAN = {
  name: "Roman Mosunov", date: "2026-12",
  excerpt: "I am so in love with the shoes I am 100% recommend to stop and bring one pair into your collection. The staff is extremely helpfull and friendly",
};
const JAN = {
  name: "Jan C", date: "2026-09",
  excerpt: "Great leather shoes, norwegian brand and very friendly staff. Will be back on my next Oslo trip and will definitely buy some winter shoes when the new ones are released",
};
const GRANT = {
  name: "Grant Gebetsberger", date: "2026-09",
  excerpt: "We had an excellent shopping experience at New Movements! The founder was in-store and told us all about the philosophy and materials behind the product. Very comfortable, stylish, and durable shoes.",
};
const YORYOS = {
  name: "Yoryos Yeracaris", date: "2026-08",
  excerpt: "Absolutely some of the best shoes ever. They were great in find a shoe that my wife loved at first sight. Highly recommend, design comfort are beautiful",
};
const DAN = {
  name: "Dan Kohnen", date: "2026-07",
  excerpt: "Loved discovering New Movements in Oslo. Family shoemaking heritage carried forward by a new generation of entrepreneurs, combining traditional craftsmanship with modern sustainable practices and clean, stylish designs.",
};

export const WOMEN_REVIEWS = [KATIE, MELENIE, SHIRIN, ROMAN];
export const MEN_REVIEWS = [ROMAN, JAN, GRANT, YORYOS, DAN];

export function reviewsForView(view) {
  if (view === "women") return WOMEN_REVIEWS;
  if (view === "men") return MEN_REVIEWS;
  const mixed = [];
  for (let index = 0; index < Math.max(WOMEN_REVIEWS.length, MEN_REVIEWS.length); index += 1) {
    for (const review of [WOMEN_REVIEWS[index], MEN_REVIEWS[index]]) if (review && !mixed.includes(review)) mixed.push(review);
  }
  return mixed.slice(0, 6);
}
