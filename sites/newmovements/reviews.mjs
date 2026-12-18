// Editorial snapshot of English-language Google reviews, checked 2026-12-07 against all reviews
// on the Google Business Profile. Google shows review age only relative to today, so `date` is
// the estimated year and month. Refresh this file manually; the storefront never calls a review
// service.
//
// The women's and men's views have their own selections (Martin, 2026-12-07): the men's view
// shows the three reviews Martin picked; the women's view shows at least two reviews from women
// and may include one or two from men, in Martin's order. Pages without a view mix both lists.
export const GOOGLE_REVIEWS_URL = "https://search.google.com/local/reviews?placeid=ChIJAbMhE79tQUYR8i1ALv9joyk";
// Count and average as the Google Business Profile shows them, checked 2026-12-19. The newest
// reviews are counted but not featured; a two-star review from 2026-12-18 is never featured, as
// Martin judges it not a genuine customer review (Martin, 2026-12-19).
export const GOOGLE_REVIEW_COUNT = 80;
export const GOOGLE_REVIEW_RATING = 4.9;

const KATIE = {
  name: "Katie Mohler", date: "2026-08",
  excerpt: "The sustainability and quality of the shoes and brand is impressive, and is displayed well by the shoes themselves. Having a pair of full leather shoes isn’t a ‘norm’ for casual wear in the US. But we love it. We both ended up buying a pair.",
};
const MELENIE = {
  name: "Melenie Broyles", date: "2026-07",
  excerpt: "What a cool experience! Beautiful handmade shoes. Very cool and comfortable. Ask for the story, you won’t be sorry.",
};
const ROMAN = {
  name: "Roman Mosunov", date: "2026-12",
  excerpt: "I am so in love with the shoes I am 100% recommend to stop and bring one pair into your collection. The staff is extremely helpfull and friendly",
};
const ASHAL = {
  name: "Ashal Kaya", date: "2026-12",
  excerpt: "The shoes are very beautiful and unique. The customer service is outstanding. I’m definitely coming back for more shoes :)",
};
const KESPER = {
  name: "kesperreviewsss", date: "2026-12",
  excerpt: "Beautiful shoes! Great quality: super comfortable and durable. Shopping in store was a wonderful experience as the staff is very helpful and good people. 10/10",
};
const LARS = {
  name: "larsleroy", date: "2026-12",
  excerpt: "Superhyggelige folk, kanongode sko",
};

export const WOMEN_REVIEWS = [ROMAN, ASHAL, KATIE, MELENIE];
export const MEN_REVIEWS = [ROMAN, ASHAL, KESPER, LARS];

export function reviewsForView(view) {
  if (view === "women") return WOMEN_REVIEWS;
  if (view === "men") return MEN_REVIEWS;
  const mixed = [];
  for (let index = 0; index < Math.max(WOMEN_REVIEWS.length, MEN_REVIEWS.length); index += 1) {
    for (const review of [WOMEN_REVIEWS[index], MEN_REVIEWS[index]]) if (review && !mixed.includes(review)) mixed.push(review);
  }
  return mixed.slice(0, 6);
}
