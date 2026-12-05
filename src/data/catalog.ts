// Basket items, recipes and diets, carried over from the Cartwise web demo.
// Base prices (p) are Mariano's online prices read on marianos.com on Dec 4, 2026.
// They are the reference basket: every other store's price is either a checked price
// for that exact store, or base price x that chain's price level (an estimate).

export type Item = {
  id: string; n: string; sz: string; c: string; ul: string;
  u: number; // units of `ul` in one package
  p: number; // reference package price, USD
  f?: { d?: 1; g?: 1; m?: 'chicken' | 'beef' | 'turkey' | 'fish' };
  cm?: number; // how many normal packs a warehouse-club pack holds
};

export const BASE_CHECKED_ON = 'Dec 4, 2026';

export const ITEMS: Item[] = [
  { id: 'eggs', n: 'Large eggs', sz: '12 ct', c: 'Dairy and eggs', ul: 'egg', u: 12, p: 1.69, cm: 2.5 },
  { id: 'milk', n: '2% milk', sz: '1 gallon', c: 'Dairy and eggs', ul: 'cup', u: 16, p: 2.99, f: { d: 1 }, cm: 2 },
  { id: 'yogurt', n: 'Plain Greek yogurt', sz: '32 oz', c: 'Dairy and eggs', ul: '3/4 cup', u: 5, p: 4.49, f: { d: 1 }, cm: 1.5 },
  { id: 'butter', n: 'Salted butter', sz: '1 lb', c: 'Dairy and eggs', ul: 'tbsp', u: 32, p: 5.49, f: { d: 1 }, cm: 4 },
  { id: 'cheddar', n: 'Shredded cheddar', sz: '8 oz', c: 'Dairy and eggs', ul: '1/4 cup', u: 8, p: 2.5, f: { d: 1 }, cm: 5 },
  { id: 'amcheese', n: 'American cheese slices', sz: '16 slices', c: 'Dairy and eggs', ul: 'slice', u: 16, p: 3.49, f: { d: 1 }, cm: 3 },
  { id: 'stringcheese', n: 'String cheese', sz: '12 sticks', c: 'Dairy and eggs', ul: 'stick', u: 12, p: 4.99, f: { d: 1 }, cm: 4 },
  { id: 'hummus', n: 'Hummus', sz: '10 oz', c: 'Dairy and eggs', ul: '2 oz', u: 5, p: 3.69, cm: 3 },
  { id: 'banana', n: 'Bananas', sz: 'per lb (about 3)', c: 'Produce', ul: 'banana', u: 3, p: 0.69, cm: 1 },
  { id: 'apples', n: 'Gala apples', sz: '3 lb bag', c: 'Produce', ul: 'apple', u: 9, p: 4.49, cm: 1.5 },
  { id: 'salad', n: 'Romaine salad mix', sz: 'bag', c: 'Produce', ul: 'side', u: 4, p: 3.49, cm: 2 },
  { id: 'tomato', n: 'Roma tomatoes', sz: 'each', c: 'Produce', ul: 'tomato', u: 1, p: 0.31, cm: 8 },
  { id: 'carrots', n: 'Baby carrots', sz: '1 lb', c: 'Produce', ul: '3 oz', u: 5, p: 1.99, cm: 2 },
  { id: 'broccoli', n: 'Broccoli crown', sz: 'each', c: 'Produce', ul: 'side', u: 3, p: 1.64, cm: 3 },
  { id: 'potatoes', n: 'Russet potatoes', sz: '5 lb', c: 'Produce', ul: 'lb', u: 5, p: 3.49, cm: 2 },
  { id: 'onions', n: 'Yellow onions', sz: '3 lb bag', c: 'Produce', ul: 'onion', u: 6, p: 2.69, cm: 2.5 },
  { id: 'pepper', n: 'Green bell pepper', sz: 'each', c: 'Produce', ul: 'pepper', u: 1, p: 1.29, cm: 6 },
  { id: 'chicken', n: 'Chicken breast, boneless', sz: '1.25 lb', c: 'Meat and fish', ul: 'lb', u: 1.25, p: 5.0, f: { m: 'chicken' }, cm: 4 },
  { id: 'thighs', n: 'Chicken thighs, boneless (frozen)', sz: '3 lb', c: 'Meat and fish', ul: 'lb', u: 3, p: 9.99, f: { m: 'chicken' }, cm: 2 },
  { id: 'beef', n: 'Ground beef 80/20', sz: '1 lb', c: 'Meat and fish', ul: 'lb', u: 1, p: 6.99, f: { m: 'beef' }, cm: 4 },
  { id: 'turkey', n: 'Sliced turkey breast', sz: '16 oz', c: 'Meat and fish', ul: '2 oz', u: 8, p: 4.99, f: { m: 'turkey' }, cm: 2 },
  { id: 'salmon', n: 'Atlantic salmon fillet', sz: 'about 1 lb', c: 'Meat and fish', ul: 'lb', u: 1, p: 12.0, f: { m: 'fish' }, cm: 3 },
  { id: 'tuna', n: 'Chunk light tuna', sz: '5 oz can', c: 'Pantry', ul: 'can', u: 1, p: 1.25, f: { m: 'fish' }, cm: 8 },
  { id: 'bread', n: 'Whole wheat bread', sz: 'loaf', c: 'Bakery', ul: 'slice', u: 20, p: 1.99, f: { g: 1 }, cm: 2 },
  { id: 'buns', n: 'Hamburger buns', sz: '8 ct', c: 'Bakery', ul: 'bun', u: 8, p: 1.99, f: { g: 1 }, cm: 2 },
  { id: 'tortillas', n: 'Flour tortillas 8 in', sz: '10 ct', c: 'Bakery', ul: 'tortilla', u: 10, p: 2.0, f: { g: 1 }, cm: 3 },
  { id: 'oats', n: 'Old fashioned oats', sz: '42 oz', c: 'Pantry', ul: '1/2 cup', u: 30, p: 4.79, f: { g: 1 }, cm: 2 },
  { id: 'cereal', n: 'Toasted oats cereal', sz: 'giant box', c: 'Pantry', ul: 'cup', u: 18, p: 3.99, f: { g: 1 }, cm: 2 },
  { id: 'granola', n: 'Oats and honey granola', sz: 'about 11 oz', c: 'Pantry', ul: '1/3 cup', u: 8, p: 3.49, f: { g: 1 }, cm: 3 },
  { id: 'pancake', n: 'Complete pancake mix', sz: 'about 32 oz', c: 'Pantry', ul: 'serving', u: 12, p: 3.49, f: { g: 1, d: 1 }, cm: 2.5 },
  { id: 'pb', n: 'Creamy peanut butter', sz: '16 oz', c: 'Pantry', ul: '2 tbsp', u: 14, p: 3.29, cm: 3 },
  { id: 'spaghetti', n: 'Spaghetti', sz: '1 lb', c: 'Pantry', ul: '2 oz', u: 8, p: 1.33, f: { g: 1 }, cm: 6 },
  { id: 'marinara', n: 'Marinara sauce', sz: '24 oz', c: 'Pantry', ul: '1/2 cup', u: 5, p: 1.69, cm: 3 },
  { id: 'rice', n: 'Long grain white rice', sz: '2 lb', c: 'Pantry', ul: '1/4 cup dry', u: 20, p: 2.49, cm: 5 },
  { id: 'blackbeans', n: 'Black beans', sz: '15 oz can', c: 'Pantry', ul: '1/2 cup', u: 3, p: 1.33, cm: 8 },
  { id: 'dicedtom', n: 'Diced tomatoes', sz: '14.5 oz can', c: 'Pantry', ul: 'can', u: 1, p: 1.0, cm: 8 },
  { id: 'soup', n: 'Condensed tomato soup', sz: '10.75 oz can', c: 'Pantry', ul: 'can', u: 1, p: 0.89, f: { g: 1 }, cm: 8 },
  { id: 'shells', n: 'Hard taco shells', sz: '12 ct', c: 'Pantry', ul: 'shell', u: 12, p: 2.5, cm: 3 },
  { id: 'salsa', n: 'Medium salsa', sz: '16 oz', c: 'Pantry', ul: '1/4 cup', u: 8, p: 3.29, cm: 2.5 },
  { id: 'mayo', n: 'Mayonnaise', sz: '30 oz', c: 'Pantry', ul: 'tbsp', u: 60, p: 5.29, cm: 2 },
  { id: 'berries', n: 'Frozen mixed berries', sz: '16 oz', c: 'Frozen', ul: '1/2 cup', u: 6, p: 4.99, cm: 3 },
  { id: 'frozenveg', n: 'Frozen mixed vegetables', sz: '12 oz', c: 'Frozen', ul: '1/2 cup', u: 4, p: 1.79, cm: 6 },
];
export const IT: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export type Slot = 'b' | 'l' | 'd' | 's';
export const SLOTS: [Slot, string][] = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snack']];

// i: [itemId, units per serving, optional?]. a = appeal 1-5. t = minutes.
export type Recipe = { id: string; s: Slot; n: string; t: number; a: number; i: [string, number, 1?][]; how: string };
export const RECIPES: Recipe[] = [
  { id: 'b_oats', s: 'b', n: 'Oatmeal with banana and peanut butter', t: 5, a: 3, i: [['oats', 1], ['banana', 0.5], ['pb', 0.5], ['milk', 0.5, 1]], how: 'Cook oats with milk or water, top with sliced banana and a spoon of peanut butter.' },
  { id: 'b_eggs', s: 'b', n: 'Scrambled eggs and toast', t: 10, a: 4, i: [['eggs', 2], ['bread', 2], ['butter', 0.5, 1]], how: 'Scramble two eggs in a little butter. Toast two slices.' },
  { id: 'b_yog', s: 'b', n: 'Greek yogurt, granola and berries', t: 3, a: 4, i: [['yogurt', 1], ['granola', 1], ['berries', 0.5]], how: 'Spoon yogurt into a bowl, add thawed berries and granola.' },
  { id: 'b_pan', s: 'b', n: 'Pancakes with berries', t: 15, a: 5, i: [['pancake', 1], ['berries', 0.5], ['butter', 0.5, 1]], how: 'Mix pancake mix with water, cook on a hot pan, top with warm berries.' },
  { id: 'b_cer', s: 'b', n: 'Cereal with milk and banana', t: 2, a: 3, i: [['cereal', 1], ['milk', 1], ['banana', 0.5]], how: 'Pour, slice, done.' },
  { id: 'b_bur', s: 'b', n: 'Egg and cheese breakfast burrito', t: 10, a: 5, i: [['eggs', 2], ['tortillas', 1], ['cheddar', 0.5, 1], ['salsa', 0.5, 1]], how: 'Scramble eggs, wrap in a warm tortilla with cheese and salsa.' },
  { id: 'b_pbt', s: 'b', n: 'Peanut butter banana toast', t: 5, a: 3, i: [['bread', 2], ['pb', 1], ['banana', 0.5]], how: 'Toast, spread peanut butter, add banana slices.' },
  { id: 'b_hash', s: 'b', n: 'Eggs with skillet potatoes and peppers', t: 20, a: 4, i: [['eggs', 2], ['potatoes', 0.33], ['pepper', 0.25], ['onions', 0.15]], how: 'Dice and pan-fry potato, pepper and onion, then fry or scramble the eggs alongside.' },
  { id: 'l_tur', s: 'l', n: 'Turkey and cheese sandwich with carrots', t: 5, a: 4, i: [['bread', 2], ['turkey', 1], ['amcheese', 1, 1], ['mayo', 1, 1], ['carrots', 1]], how: 'Build the sandwich, carrots on the side.' },
  { id: 'l_tuna', s: 'l', n: 'Tuna salad sandwich and an apple', t: 5, a: 3, i: [['tuna', 0.5], ['mayo', 1], ['bread', 2], ['apples', 1]], how: 'Mix tuna with mayo, make a sandwich, apple on the side.' },
  { id: 'l_gc', s: 'l', n: 'Grilled cheese and tomato soup', t: 10, a: 5, i: [['bread', 2], ['amcheese', 2], ['butter', 1], ['soup', 0.5]], how: 'Butter the bread, grill with two slices of cheese. Heat the soup with water.' },
  { id: 'l_que', s: 'l', n: 'Bean and cheese quesadilla with salsa', t: 10, a: 4, i: [['tortillas', 2], ['blackbeans', 1], ['cheddar', 1], ['salsa', 0.5]], how: 'Mash beans onto a tortilla, add cheese, top with a second tortilla and crisp both sides.' },
  { id: 'l_pbw', s: 'l', n: 'Peanut butter banana wrap with carrots', t: 3, a: 2, i: [['tortillas', 1], ['pb', 1], ['banana', 0.5], ['carrots', 1]], how: 'Spread, roll, slice.' },
  { id: 'l_cs', s: 'l', n: 'Chicken salad bowl', t: 15, a: 4, i: [['chicken', 0.25], ['salad', 1], ['tomato', 0.5], ['cheddar', 0.5, 1]], how: 'Pan-sear chicken, slice over greens with tomato and cheese.' },
  { id: 'l_rb', s: 'l', n: 'Black bean rice bowl', t: 20, a: 3, i: [['rice', 1], ['blackbeans', 1], ['salsa', 0.5], ['cheddar', 0.5, 1], ['pepper', 0.25]], how: 'Cook rice, warm beans with diced pepper, top with salsa and cheese.' },
  { id: 'l_hw', s: 'l', n: 'Hummus veggie wrap', t: 5, a: 3, i: [['tortillas', 1], ['hummus', 1], ['carrots', 0.5], ['tomato', 0.5], ['salad', 0.5]], how: 'Spread hummus on a tortilla, add greens, tomato and shredded carrot, roll up.' },
  { id: 'd_taco', s: 'd', n: 'Beef tacos', t: 20, a: 5, i: [['beef', 0.25], ['shells', 3], ['cheddar', 0.5, 1], ['salad', 0.5], ['tomato', 0.5], ['salsa', 0.5]], how: 'Brown beef with taco spices, fill shells, top with lettuce, tomato, cheese and salsa.' },
  { id: 'd_spag', s: 'd', n: 'Spaghetti and meat sauce', t: 25, a: 5, i: [['spaghetti', 1.5], ['marinara', 1], ['beef', 0.2], ['onions', 0.1], ['salad', 0.5, 1]], how: 'Brown beef with onion, add marinara, serve over spaghetti with a side salad.' },
  { id: 'd_mar', s: 'd', n: 'Spaghetti marinara with broccoli', t: 20, a: 3, i: [['spaghetti', 1.5], ['marinara', 1], ['broccoli', 1]], how: 'Boil pasta, add broccoli for the last 3 minutes, toss with warm marinara.' },
  { id: 'd_thigh', s: 'd', n: 'Sheet-pan chicken thighs, rice and broccoli', t: 35, a: 4, i: [['thighs', 0.35], ['rice', 1], ['broccoli', 1]], how: 'Roast seasoned thighs and broccoli at 425°F for 25 minutes while the rice cooks.' },
  { id: 'd_salm', s: 'd', n: 'Salmon with rice and broccoli', t: 25, a: 5, i: [['salmon', 0.33], ['rice', 1], ['broccoli', 1], ['butter', 0.5, 1]], how: 'Roast salmon at 400°F for 12 to 15 minutes. Serve with rice and steamed broccoli.' },
  { id: 'd_burg', s: 'd', n: 'Cheeseburgers and roasted potatoes', t: 30, a: 5, i: [['beef', 0.25], ['buns', 1], ['amcheese', 1, 1], ['potatoes', 0.4], ['tomato', 0.25, 1], ['salad', 0.25, 1]], how: 'Roast potato wedges at 425°F, cook quarter-pound patties, build the burgers.' },
  { id: 'd_stir', s: 'd', n: 'Chicken veggie stir-fry with rice', t: 25, a: 4, i: [['chicken', 0.3], ['frozenveg', 1.5], ['rice', 1], ['onions', 0.15]], how: 'Stir-fry sliced chicken and onion, add frozen vegetables, season, serve over rice.' },
  { id: 'd_chili', s: 'd', n: 'Beef and bean chili', t: 40, a: 4, i: [['beef', 0.2], ['blackbeans', 1], ['dicedtom', 0.4], ['onions', 0.2], ['pepper', 0.25], ['cheddar', 0.5, 1]], how: 'Brown beef with onion and pepper, add beans, tomatoes and chili spices, simmer 25 minutes.' },
  { id: 'd_vchili', s: 'd', n: 'Black bean veggie chili', t: 40, a: 3, i: [['blackbeans', 1.5], ['dicedtom', 0.5], ['onions', 0.2], ['pepper', 0.3], ['cheddar', 0.5, 1]], how: 'Saute onion and pepper, add beans, tomatoes and spices, simmer 25 minutes.' },
  { id: 'd_pot', s: 'd', n: 'Loaded baked potatoes with broccoli and cheese', t: 50, a: 3, i: [['potatoes', 0.6], ['broccoli', 1], ['cheddar', 1], ['butter', 0.5, 1]], how: 'Bake potatoes at 400°F for 45 minutes, top with steamed broccoli and cheese.' },
  { id: 'd_faj', s: 'd', n: 'Chicken fajitas', t: 25, a: 5, i: [['chicken', 0.3], ['tortillas', 2], ['pepper', 0.5], ['onions', 0.25], ['salsa', 0.5], ['cheddar', 0.5, 1]], how: 'Sear sliced chicken with peppers and onions, serve in warm tortillas with salsa.' },
  { id: 'd_frit', s: 'd', n: 'Veggie frittata with toast', t: 25, a: 3, i: [['eggs', 3], ['pepper', 0.25], ['onions', 0.15], ['cheddar', 0.5, 1], ['bread', 1, 1]], how: 'Saute pepper and onion, pour in beaten eggs and cheese, finish in a 375°F oven for 10 minutes.' },
  { id: 's_apb', s: 's', n: 'Apple and peanut butter', t: 2, a: 4, i: [['apples', 1], ['pb', 1]], how: 'Slice and dip.' },
  { id: 's_hum', s: 's', n: 'Hummus and baby carrots', t: 1, a: 3, i: [['hummus', 1], ['carrots', 1]], how: 'Scoop and dip.' },
  { id: 's_yog', s: 's', n: 'Greek yogurt and berries', t: 2, a: 4, i: [['yogurt', 1], ['berries', 0.5]], how: 'Top yogurt with thawed berries.' },
  { id: 's_sc', s: 's', n: 'String cheese and an apple', t: 1, a: 3, i: [['stringcheese', 1], ['apples', 1]], how: 'Grab and go.' },
  { id: 's_ban', s: 's', n: 'A banana', t: 0, a: 2, i: [['banana', 1]], how: 'Peel.' },
  { id: 's_roll', s: 's', n: 'Turkey and cheese roll-ups', t: 3, a: 4, i: [['tortillas', 1], ['turkey', 0.5], ['amcheese', 1, 1]], how: 'Layer turkey and cheese on a tortilla, roll and slice.' },
  { id: 's_cer', s: 's', n: 'Snack cup of toasted oats cereal', t: 0, a: 2, i: [['cereal', 0.75]], how: 'Pour into a cup.' },
];
export const RC: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export type DietKey = 'veg' | 'pesc' | 'nobeef' | 'nopork' | 'df' | 'gf' | 'quick';
export const DIETS: [DietKey, string][] = [
  ['veg', 'Vegetarian'], ['pesc', 'Pescatarian'], ['nobeef', 'No beef'], ['nopork', 'No pork'],
  ['df', 'Dairy-free'], ['gf', 'Gluten-free'], ['quick', '20 min or less'],
];
