// An optional sample area (Lakeview, Chicago) for trying the app without typing a location.
// It is NOT the default: the app starts by asking for any US ZIP code or city.
// Jewel-Osco prices below were read on jewelosco.com (2940 N Ashland store) on Dec 4, 2026;
// Mariano's uses the reference basket, read on marianos.com the same day.
import type { Store } from '../lib/types';

export const SAMPLE_PLACE = { label: 'Lakeview, Chicago, IL (sample)', lat: 41.937, lng: -87.6637 };

const J = 'jewelosco.com, 2940 N Ashland store, Dec 4, 2026';
const jewel: Store['checked'] = {
  eggs: { p: 1.49, u: 12, lb: 'Jewel Large Grade A Eggs, 12 ct' },
  milk: { p: 2.99, u: 16, lb: 'Jewel Reduced Fat 2% Milk, 1 gal (sale)' },
  yogurt: { p: 4.49, u: 5, lb: 'Lucerne Greek Yogurt Plain, 32 oz (sale)' },
  butter: { p: 4.49, u: 32, lb: 'Lucerne Salted Butter, 16 oz (sale)' },
  cheddar: { p: 2.99, u: 8, lb: 'Lucerne Shredded Sharp Cheddar, 8 oz (sale)' },
  amcheese: { p: 4.49, u: 16, lb: 'Lucerne American Cheese Slices, 16 ct' },
  stringcheese: { p: 5.79, u: 12, lb: 'Lucerne Mozzarella String Cheese, 12 pack' },
  banana: { p: 0.59, u: 3, lb: 'Bananas, $0.59/lb' },
  apples: { p: 4.99, u: 9, lb: 'Signature Farms Gala Apples, 3 lb bag' },
  salad: { p: 3.0, u: 4, lb: 'Fresh Express Hearts of Romaine, 9 oz (sale)' },
  tomato: { p: 0.75, u: 1, lb: 'Red Roma Tomato, about $0.75 each' },
  carrots: { p: 2.49, u: 5, lb: 'Signature Farms Baby-Cut Carrots, 16 oz' },
  broccoli: { p: 2.09, u: 3, lb: 'Broccoli Crown, about $2.09 each' },
  potatoes: { p: 3.99, u: 5, lb: 'Signature Farms Russet Potatoes, 5 lb' },
  onions: { p: 2.99, u: 6, lb: 'Yellow Onion, 3 lb bag' },
  pepper: { p: 1.49, u: 1, lb: 'Green Bell Pepper, each' },
  chicken: { p: 3.11, u: 1.25, lb: 'Boneless Skinless Chicken Breast, $2.49/lb sale' },
  thighs: { p: 10.49, u: 2.5, lb: 'Signature Farms Frozen Chicken Thighs, 40 oz' },
  beef: { p: 11.46, u: 1.35, lb: 'Ground 80% Lean Beef Chuck, 1.35 lb' },
  turkey: { p: 5.99, u: 8, lb: 'Signature Select Turkey Breast, 16 oz (sale)' },
  salmon: { p: 14.99, u: 1.5, lb: 'Atlantic Salmon Fillet, 1.5 lb ($9.99/lb sale)' },
  tuna: { p: 1.29, u: 1, lb: 'Signature Select Chunk Light Tuna, 5 oz' },
  bread: { p: 2.99, u: 16, lb: 'Signature Select Whole Wheat Bread, 16 oz' },
  buns: { p: 2.49, u: 8, lb: 'Jewel Hamburger Buns, 8 ct (sale)' },
  tortillas: { p: 1.99, u: 10, lb: 'Signature Select Flour Tortillas, 10 ct (sale)' },
  oats: { p: 4.99, u: 30, lb: 'Signature Select Old Fashioned Oats, 42 oz' },
  cereal: { p: 3.49, u: 12, lb: 'Signature Select Toasted Oats, 12 oz (sale)' },
  granola: { p: 5.49, u: 9, lb: 'O Organics Oats & Honey Granola, 13 oz' },
  pancake: { p: 2.99, u: 12, lb: 'Signature Select Pancake Mix, 32 oz (sale)' },
  pb: { p: 2.79, u: 14, lb: 'Signature Select Creamy Peanut Butter, 16 oz' },
  spaghetti: { p: 1.25, u: 8, lb: 'Signature Select Spaghetti, 16 oz' },
  marinara: { p: 2.99, u: 5, lb: 'Signature Select Marinara, 24 oz' },
  rice: { p: 2.49, u: 20, lb: 'Signature Select Long Grain Rice, 32 oz (sale)' },
  blackbeans: { p: 0.77, u: 3, lb: 'Signature Select Black Beans, 15 oz (sale)' },
  dicedtom: { p: 0.77, u: 1, lb: 'Signature Select Diced Tomatoes, 14.5 oz (sale)' },
  soup: { p: 1.5, u: 1, lb: "Campbell's Condensed Tomato Soup (sale)" },
  shells: { p: 1.99, u: 12, lb: 'Signature Select Taco Shells, 12 ct (sale)' },
  salsa: { p: 2.99, u: 8, lb: 'Signature Select Medium Salsa, 16 oz (sale)' },
  mayo: { p: 4.99, u: 60, lb: 'Signature Select Mayonnaise, 30 oz (sale)' },
  hummus: { p: 2.99, u: 5, lb: 'Jaffa Hummus Original, 10 oz (sale)' },
  berries: { p: 5.49, u: 4.5, lb: 'Signature Select Frozen Mixed Berries, 12 oz' },
  frozenveg: { p: 2.29, u: 4, lb: 'Signature Select Steamable Vegetables, 12 oz' },
};

export const SAMPLE_STORES: Store[] = [
  { id: 's-jewel', name: 'Jewel-Osco', address: '2940 N Ashland Ave, Chicago, IL', lat: 41.9354, lng: -87.6702, chain: 'jewel', checked: jewel, checkedSrc: J },
  { id: 's-whole', name: 'Whole Foods Market', address: '3201 N Ashland Ave, Chicago, IL', lat: 41.94, lng: -87.6682, chain: 'whole' },
  { id: 's-target', name: 'Target', address: '3300 N Ashland Ave, Chicago, IL', lat: 41.9419, lng: -87.6696, chain: 'target' },
  { id: 's-aldi', name: 'ALDI', address: '2600 N Clybourn Ave, Chicago, IL', lat: 41.9286, lng: -87.6748, chain: 'aldi' },
  { id: 's-costco', name: 'Costco Wholesale', address: '2746 N Clybourn Ave, Chicago, IL', lat: 41.9294, lng: -87.6775, chain: 'costco' },
  { id: 's-tj', name: "Trader Joe's", address: '667 W Diversey Pkwy, Chicago, IL', lat: 41.9327, lng: -87.6462, chain: 'tj' },
  { id: 's-mariano', name: "Mariano's", address: '3030 N Broadway, Chicago, IL', lat: 41.9373, lng: -87.6448, chain: 'marianos', reference: true },
  { id: 's-thyme', name: 'Fresh Thyme Market', address: '2500 N Elston Ave, Chicago, IL', lat: 41.9265, lng: -87.6811, chain: 'freshthyme' },
  { id: 's-walmart', name: 'Walmart Supercenter', address: '4626 W Diversey Ave, Chicago, IL', lat: 41.9343, lng: -87.743, chain: 'walmart' },
];
