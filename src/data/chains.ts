// Nationwide chain directory. Stores found near any US location are matched to a chain here
// by name or brand. The chain gives a price level (vs the reference basket), a badge colour,
// and, for chains on a shared coupon platform, where that chain's coupon page is.
//
// Price levels marked cb come from Consumers' Checkbook's Chicago-area survey (Nov 2025).
// The rest are rough guesses, labeled as such in the app, until live prices replace them.

export type ClipFamily = 'kroger' | 'albertsons';
export type Chain = {
  key: string;
  name: string;
  match: RegExp; // tested against the store's name and brand
  idx: number; // price level vs reference basket (1.00 = reference)
  cb?: 1; // price level from a published survey, not a guess
  col: string;
  bulk?: 1; // warehouse club packs
  member?: 1; // needs a membership
  clip?: { family: ClipFamily; site: string }; // site = the banner's own domain
};

const k = (key: string, name: string, match: RegExp, site: string, col = '#1d4ea2', idx = 0.97): Chain => ({
  key, name, match, idx, col, clip: { family: 'kroger', site },
});
const a = (key: string, name: string, match: RegExp, site: string, col = '#d6262b', idx = 1.04): Chain => ({
  key, name, match, idx, col, clip: { family: 'albertsons', site },
});

export const CHAINS: Chain[] = [
  // Kroger family: one shared website platform, so one coupon page design covers every banner.
  k('marianos', "Mariano's", /mariano/i, 'www.marianos.com', '#6b2c91', 1.0),
  k('kroger', 'Kroger', /^kroger|kroger marketplace/i, 'www.kroger.com', '#1d4ea2', 0.95),
  k('ralphs', 'Ralphs', /ralphs/i, 'www.ralphs.com', '#d71920'),
  k('fredmeyer', 'Fred Meyer', /fred ?meyer/i, 'www.fredmeyer.com', '#0057a8'),
  k('kingsoopers', 'King Soopers', /king soopers/i, 'www.kingsoopers.com', '#d6262b'),
  k('frys', "Fry's Food", /fry'?s (food|market|marketplace)/i, 'www.frysfood.com', '#c8102e'),
  k('smiths', "Smith's", /smith'?s (food|marketplace)/i, 'www.smithsfoodanddrug.com', '#d6262b'),
  k('dillons', 'Dillons', /dillons/i, 'www.dillons.com', '#e4002b'),
  k('qfc', 'QFC', /\bqfc\b|quality food cent/i, 'www.qfc.com', '#00843d'),
  k('picknsave', "Pick 'n Save", /pick ?'?n'? ?save/i, 'www.picknsave.com', '#e31837'),
  k('metromarket', 'Metro Market', /metro market/i, 'www.metromarket.net', '#00205b'),
  k('food4less', 'Food 4 Less', /food ?4 ?less/i, 'www.food4less.com', '#f6a800', 0.84),
  k('citymarket', 'City Market', /city market/i, 'www.citymarket.com', '#c8102e'),
  k('bakers', "Baker's", /^baker'?s\b/i, 'www.bakersplus.com', '#d6262b'),
  k('gerbes', 'Gerbes', /gerbes/i, 'www.gerbes.com', '#d6262b'),
  k('jayc', 'JayC Food Stores', /^jay ?c\b/i, 'www.jaycfoods.com', '#d6262b'),
  k('payless', 'Pay Less Super Markets', /pay ?less super/i, 'www.pay-less.com', '#d6262b'),
  k('foodsco', 'Foods Co', /^foods ?co\b/i, 'www.foodsco.net', '#f6a800', 0.84),
  // Albertsons family: one shared "for U" coupon platform.
  a('jewel', 'Jewel-Osco', /jewel/i, 'www.jewelosco.com', '#d6262b', 1.04),
  a('safeway', 'Safeway', /safeway/i, 'www.safeway.com', '#e31837'),
  a('albertsons', 'Albertsons', /albertsons/i, 'www.albertsons.com', '#00529f'),
  a('vons', 'Vons', /\bvons\b/i, 'www.vons.com', '#e31837'),
  a('acme', 'Acme Markets', /acme/i, 'www.acmemarkets.com', '#e31837'),
  a('shaws', "Shaw's", /shaw'?s/i, 'www.shaws.com', '#6a1b9a'),
  a('tomthumb', 'Tom Thumb', /tom thumb/i, 'www.tomthumb.com', '#d6262b'),
  a('randalls', 'Randalls', /randalls/i, 'www.randalls.com', '#d6262b'),
  a('pavilions', 'Pavilions', /pavilions/i, 'www.pavilions.com', '#00529f'),
  a('starmarket', 'Star Market', /star market/i, 'www.starmarket.com', '#d6262b'),
  a('carrs', 'Carrs', /^carrs\b/i, 'www.carrsqc.com', '#d6262b'),
  a('haggen', 'Haggen', /haggen/i, 'www.haggen.com', '#00843d'),
  // Kroger and Albertsons banners on their own websites: prices yes, coupon page link not yet.
  { key: 'harristeeter', name: 'Harris Teeter', match: /harris teeter/i, idx: 1.06, col: '#00704a' },
  { key: 'ruler', name: 'Ruler Foods', match: /ruler foods/i, idx: 0.78, col: '#e31837' },
  { key: 'marketstreet', name: 'Market Street', match: /^market street/i, idx: 1.08, col: '#5a2d82' },
  { key: 'united', name: 'United Supermarkets', match: /united supermarkets/i, idx: 0.98, col: '#00529f' },
  // National chains without a shared coupon platform yet.
  { key: 'aldi', name: 'ALDI', match: /^aldi\b/i, idx: 0.62, cb: 1, col: '#00005f' },
  { key: 'walmart', name: 'Walmart', match: /walmart/i, idx: 0.81, cb: 1, col: '#0071ce' },
  { key: 'target', name: 'Target', match: /^target\b/i, idx: 0.87, cb: 1, col: '#cc0000' },
  { key: 'tj', name: "Trader Joe's", match: /trader joe/i, idx: 0.91, cb: 1, col: '#b5121b' },
  { key: 'whole', name: 'Whole Foods Market', match: /whole foods/i, idx: 1.19, cb: 1, col: '#00674b' },
  { key: 'freshthyme', name: 'Fresh Thyme Market', match: /fresh thyme/i, idx: 1.07, cb: 1, col: '#7ab800' },
  { key: 'meijer', name: 'Meijer', match: /meijer/i, idx: 0.84, cb: 1, col: '#d6262b' },
  { key: 'amazonfresh', name: 'Amazon Fresh', match: /amazon fresh/i, idx: 0.81, cb: 1, col: '#ff9900' },
  { key: 'woodmans', name: "Woodman's", match: /woodman/i, idx: 0.88, cb: 1, col: '#e31837' },
  { key: 'petes', name: "Pete's Fresh Market", match: /pete'?s fresh/i, idx: 0.94, cb: 1, col: '#00843d' },
  { key: 'costco', name: 'Costco Wholesale', match: /costco/i, idx: 0.74, col: '#e31837', bulk: 1, member: 1 },
  { key: 'sams', name: "Sam's Club", match: /sam'?s club/i, idx: 0.76, col: '#0067a0', bulk: 1, member: 1 },
  { key: 'lidl', name: 'Lidl', match: /^lidl/i, idx: 0.66, col: '#0050aa' },
  { key: 'publix', name: 'Publix', match: /publix/i, idx: 1.05, col: '#3f8f29' },
  { key: 'heb', name: 'H-E-B', match: /^h-?e-?b\b/i, idx: 0.88, col: '#e31837' },
  { key: 'sprouts', name: 'Sprouts Farmers Market', match: /sprouts/i, idx: 1.1, col: '#5c8f22' },
  { key: 'wegmans', name: 'Wegmans', match: /wegmans/i, idx: 0.98, col: '#2c5f2d' },
  { key: 'hyvee', name: 'Hy-Vee', match: /hy-?vee/i, idx: 1.0, col: '#e31837' },
  { key: 'foodlion', name: 'Food Lion', match: /food lion/i, idx: 0.95, col: '#0a3d91' },
  { key: 'giant', name: 'Giant', match: /^giant\b/i, idx: 1.03, col: '#6b2c91' },
  { key: 'stopshop', name: 'Stop & Shop', match: /stop ?(&|and) ?shop/i, idx: 1.04, col: '#e31837' },
  { key: 'shoprite', name: 'ShopRite', match: /shoprite/i, idx: 0.98, col: '#d6262b' },
  { key: 'winco', name: 'WinCo Foods', match: /winco/i, idx: 0.8, col: '#d6262b' },
  { key: 'savealot', name: 'Save A Lot', match: /save ?a ?lot/i, idx: 0.75, col: '#e31837' },
  { key: 'foodmaxx', name: 'FoodMaxx', match: /foodmaxx/i, idx: 0.82, col: '#e31837' },
];

export const OTHER: Chain = { key: 'other', name: 'Other store', match: /$^/, idx: 1.0, col: '#5a6b5f' };

export function chainFor(name: string, brand?: string): Chain {
  for (const c of CHAINS) {
    if ((brand && c.match.test(brand)) || c.match.test(name)) return c;
  }
  return OTHER;
}

export const chainByKey = (key: string) => CHAINS.find((c) => c.key === key) ?? OTHER;
