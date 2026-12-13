import type { DietType } from '../core/profile';

export type MealSlot = 'breakfast' | 'main' | 'snack';

export interface Meal {
  id: string;
  name: string;
  slot: MealSlot;
  diet: DietType;
  perServing: { kcal: number; proteinG: number; carbsG: number; fatG: number; fibreG: number };
  ingredients: { name: string; grams: number }[];
  prepNotes: string;
}

const DIET_RANK: Record<DietType, number> = { vegan: 0, vegetarian: 1, omnivore: 2 };

/** Vegan meals suit every diet; vegetarian meals suit vegetarians and omnivores. */
export const dietAllows = (userDiet: DietType, mealDiet: DietType) => DIET_RANK[mealDiet] <= DIET_RANK[userDiet];

function meal(
  id: string, name: string, slot: MealSlot, diet: DietType, kcal: number,
  [proteinG, carbsG, fatG, fibreG]: [number, number, number, number],
  ingredients: [string, number][], prepNotes: string,
): Meal {
  return {
    id, name, slot, diet,
    perServing: { kcal, proteinG, carbsG, fatG, fibreG },
    ingredients: ingredients.map(([n, grams]) => ({ name: n, grams })),
    prepNotes,
  };
}

// Values are approximate per-serving estimates (kcal = 4P + 4C + 9F). Check against UK CoFID before public launch.
export const MEALS: readonly Meal[] = [
  // Breakfast: omnivore
  meal('bf-turkey-bacon-bagel', 'Turkey bacon and egg bagel', 'breakfast', 'omnivore', 408, [30, 45, 12, 3],
    [['wholemeal bagel', 85], ['turkey rashers', 60], ['egg', 50]], 'Grill the rashers, fry or poach the egg, and serve in the toasted bagel.'),
  meal('bf-salmon-bagel', 'Smoked salmon and cream cheese bagel', 'breakfast', 'omnivore', 374, [25, 46, 10, 3],
    [['wholemeal bagel', 85], ['smoked salmon', 60], ['light cream cheese', 30]], 'Toast the bagel, spread with cream cheese and top with salmon.'),
  meal('bf-chicken-sausage-wrap', 'Chicken sausage breakfast wrap', 'breakfast', 'omnivore', 416, [32, 36, 16, 5],
    [['wholemeal tortilla', 64], ['chicken sausages', 100], ['egg', 50], ['spinach', 30]], 'Grill the sausages, scramble the egg with spinach, and wrap.'),
  meal('bf-ham-omelette', 'Ham and cheese omelette with toast', 'breakfast', 'omnivore', 436, [38, 17, 24, 3],
    [['eggs', 150], ['ham', 50], ['cheddar', 20], ['wholemeal bread', 40]], 'Whisk the eggs, cook in a non-stick pan, then add ham and cheese before folding.'),
  meal('bf-kedgeree', 'Smoked haddock kedgeree', 'breakfast', 'omnivore', 417, [36, 48, 9, 4],
    [['smoked haddock', 120], ['cooked basmati rice', 150], ['egg', 50], ['peas', 50]], 'Poach the haddock, flake it into warm rice with peas, and top with a boiled egg.'),
  meal('bf-bacon-beans', 'Bacon, beans and toast', 'breakfast', 'omnivore', 337, [25, 39, 9, 9],
    [['lean back bacon', 60], ['baked beans', 150], ['wholemeal toast', 40]], 'Grill the bacon, warm the beans, and serve with toast.'),
  // Breakfast: vegetarian
  meal('bf-eggs-toast', 'Scrambled eggs on wholemeal toast', 'breakfast', 'vegetarian', 446, [28, 34, 22, 5],
    [['eggs', 150], ['wholemeal bread', 80], ['butter', 5]], 'Scramble the eggs gently over a low heat and serve on buttered toast.'),
  meal('bf-greek-yogurt-berries', 'Greek yogurt, berries and granola', 'breakfast', 'vegetarian', 367, [28, 48, 7, 5],
    [['0% Greek yogurt', 250], ['mixed berries', 100], ['granola', 40], ['honey', 10]], 'Layer the yogurt, berries and granola, then drizzle with honey.'),
  meal('bf-protein-oats', 'Protein porridge with banana', 'breakfast', 'vegetarian', 595, [42, 82, 11, 8],
    [['oats', 60], ['semi-skimmed milk', 250], ['whey protein', 30], ['banana', 100]], 'Cook the oats in milk, stir in the whey off the heat, and top with sliced banana.'),
  meal('bf-cottage-cheese-toast', 'Cottage cheese and tomato on toast', 'breakfast', 'vegetarian', 328, [26, 38, 8, 6],
    [['cottage cheese', 150], ['wholemeal bread', 80], ['tomato', 100]], 'Toast the bread and top with cottage cheese and sliced tomato.'),
  meal('bf-veggie-omelette', 'Pepper and feta omelette with toast', 'breakfast', 'vegetarian', 390, [26, 22, 22, 4],
    [['eggs', 150], ['peppers', 80], ['feta', 30], ['wholemeal bread', 40]], 'Soften the peppers, add the whisked eggs, then crumble over feta.'),
  meal('bf-overnight-oats-skyr', 'Overnight oats with skyr and apple', 'breakfast', 'vegetarian', 374, [25, 55, 6, 7],
    [['oats', 50], ['skyr', 150], ['semi-skimmed milk', 100], ['apple', 100]], 'Mix the oats, skyr and milk the night before. Top with grated apple.'),
  // Breakfast: vegan
  meal('bf-tofu-scramble', 'Tofu scramble on toast', 'breakfast', 'vegan', 433, [34, 36, 17, 8],
    [['firm tofu', 200], ['wholemeal bread', 80], ['spinach', 50], ['nutritional yeast', 5]], 'Crumble the tofu into a pan with spinach and nutritional yeast. Serve on toast.'),
  meal('bf-soy-oats-pb', 'Peanut butter porridge with soya milk', 'breakfast', 'vegan', 507, [22, 71, 15, 9],
    [['oats', 60], ['soya milk', 250], ['peanut butter', 15], ['banana', 100]], 'Cook the oats in soya milk, then swirl in peanut butter and add banana.'),
  meal('bf-pea-protein-smoothie', 'Berry pea-protein smoothie', 'breakfast', 'vegan', 376, [36, 40, 8, 7],
    [['pea protein', 30], ['soya milk', 250], ['frozen berries', 150], ['oats', 30]], 'Blend everything until smooth.'),
  meal('bf-beans-avocado-toast', 'Beans and avocado on toast', 'breakfast', 'vegan', 402, [18, 60, 10, 15],
    [['baked beans', 200], ['wholemeal bread', 80], ['avocado', 50]], 'Warm the beans and serve on toast with sliced avocado.'),
  meal('bf-chia-soy-yogurt', 'Soya yogurt with chia, berries and seeds', 'breakfast', 'vegan', 309, [17, 22, 17, 11],
    [['soya yogurt', 200], ['chia seeds', 20], ['mixed berries', 100], ['pumpkin seeds', 15]], 'Stir the chia into the yogurt, leave 10 minutes, then top with berries and seeds.'),

  // Main: omnivore
  meal('mn-chicken-rice-broccoli', 'Chicken, rice and broccoli', 'main', 'omnivore', 529, [52, 60, 9, 4],
    [['chicken breast', 150], ['cooked rice', 200], ['broccoli', 100], ['olive oil', 5]], 'Pan-fry the chicken in oil, then serve with rice and steamed broccoli.'),
  meal('mn-salmon-potatoes', 'Salmon, new potatoes and green beans', 'main', 'omnivore', 425, [30, 38, 17, 6],
    [['salmon fillet', 130], ['new potatoes', 200], ['green beans', 100]], 'Bake the salmon at 200°C for 12–15 minutes. Boil the potatoes and beans.'),
  meal('mn-beef-chilli', 'Lean beef chilli with rice', 'main', 'omnivore', 489, [40, 62, 9, 9],
    [['5% fat beef mince', 125], ['kidney beans', 80], ['chopped tomatoes', 150], ['cooked rice', 150]], 'Brown the mince, add the tomatoes, beans and chilli spices, simmer for 20 minutes, and serve with rice.'),
  meal('mn-turkey-wrap', 'Turkey salad wrap', 'main', 'omnivore', 345, [30, 36, 9, 5],
    [['wholemeal tortilla', 64], ['turkey breast', 100], ['mixed salad', 60], ['light mayonnaise', 15]], 'Fill the tortilla with turkey, salad and mayo, then roll.'),
  meal('mn-tuna-pasta', 'Tuna and sweetcorn pasta', 'main', 'omnivore', 478, [40, 66, 6, 8],
    [['wholewheat pasta (dry)', 80], ['tuna in spring water', 120], ['sweetcorn', 60], ['light mayonnaise', 15]], 'Cook the pasta, then mix with tuna, sweetcorn and mayo. Eat warm or cold.'),
  meal('mn-chicken-stir-fry', 'Chicken stir-fry with noodles', 'main', 'omnivore', 514, [44, 62, 10, 6],
    [['chicken breast', 130], ['egg noodles (dry)', 75], ['stir-fry vegetables', 150], ['soy sauce', 10], ['vegetable oil', 5]], 'Stir-fry the chicken until cooked, add the vegetables, noodles and soy sauce, and toss for 2 minutes.'),
  meal('mn-cod-sweet-potato', 'Cod with sweet potato and peas', 'main', 'omnivore', 350, [35, 48, 2, 9],
    [['cod fillet', 160], ['sweet potato', 200], ['peas', 80]], 'Bake the cod and sweet potato wedges at 200°C. Boil the peas.'),
  meal('mn-pork-rice', 'Pork loin steak with rice and vegetables', 'main', 'omnivore', 491, [42, 56, 11, 4],
    [['lean pork loin steak', 150], ['cooked rice', 180], ['mixed vegetables', 100], ['olive oil', 5]], 'Pan-fry the pork for 4–5 minutes a side until cooked through. Serve with rice and vegetables.'),
  // Main: vegetarian
  meal('mn-halloumi-couscous', 'Halloumi, chickpea and roast veg couscous', 'main', 'vegetarian', 502, [25, 60, 18, 9],
    [['halloumi', 60], ['couscous (dry)', 60], ['chickpeas', 80], ['roasted vegetables', 150]], 'Soak the couscous in boiling water. Griddle the halloumi and toss everything together.'),
  meal('mn-egg-fried-rice', 'Egg fried rice with peas', 'main', 'vegetarian', 503, [22, 70, 15, 5],
    [['eggs', 100], ['cooked rice', 200], ['peas', 80], ['vegetable oil', 5], ['soy sauce', 10]], 'Fry the rice and peas in oil, push them aside to scramble the eggs, then mix in the soy sauce.'),
  meal('mn-paneer-tikka', 'Paneer tikka with rice', 'main', 'vegetarian', 536, [26, 54, 24, 4],
    [['paneer', 100], ['cooked rice', 150], ['peppers and onion', 150], ['natural yogurt', 50]], 'Marinate the paneer in yogurt and tikka spice, grill it with the peppers and onion, and serve with rice.'),
  meal('mn-veggie-pasta-bake', 'Spinach and mozzarella pasta bake', 'main', 'vegetarian', 441, [28, 62, 9, 9],
    [['wholewheat pasta (dry)', 75], ['light mozzarella', 60], ['tomato sauce', 150], ['spinach', 50]], 'Mix the cooked pasta with sauce and spinach, top with mozzarella, and bake for 15 minutes at 200°C.'),
  meal('mn-quorn-bolognese', 'Quorn spaghetti bolognese', 'main', 'vegetarian', 405, [26, 64, 5, 12],
    [['Quorn mince', 125], ['spaghetti (dry)', 75], ['tomato passata', 150]], 'Simmer the Quorn in passata with herbs for 10 minutes and serve over spaghetti.'),
  // Main: vegan
  meal('mn-tofu-stir-fry', 'Tofu stir-fry with rice noodles', 'main', 'vegan', 539, [30, 62, 19, 6],
    [['firm tofu', 200], ['rice noodles (dry)', 70], ['stir-fry vegetables', 150], ['vegetable oil', 5]], 'Press and cube the tofu, fry until golden, then add the vegetables and noodles.'),
  meal('mn-lentil-dahl', 'Red lentil dahl with rice', 'main', 'vegan', 558, [25, 92, 10, 11],
    [['red lentils (dry)', 80], ['cooked rice', 150], ['spinach', 80], ['light coconut milk', 100]], 'Simmer the lentils with curry spices and coconut milk for 20 minutes, stir in the spinach, and serve with rice.'),
  meal('mn-chickpea-curry', 'Chickpea and spinach curry', 'main', 'vegan', 475, [21, 82, 7, 14],
    [['chickpeas', 200], ['chopped tomatoes', 150], ['cooked rice', 150], ['spinach', 50]], 'Simmer the chickpeas in spiced tomatoes for 15 minutes, wilt in the spinach, and serve with rice.'),
  meal('mn-tempeh-bowl', 'Tempeh and quinoa bowl', 'main', 'vegan', 462, [35, 40, 18, 9],
    [['tempeh', 120], ['cooked quinoa', 150], ['edamame', 50], ['mixed salad', 80]], 'Pan-fry sliced tempeh and arrange it over quinoa with edamame and salad.'),
  meal('mn-bean-burrito-bowl', 'Black bean burrito bowl', 'main', 'vegan', 468, [17, 82, 8, 16],
    [['black beans', 150], ['cooked rice', 150], ['sweetcorn', 60], ['salsa', 60], ['avocado', 40]], 'Warm the beans with cumin and layer them over rice with sweetcorn, salsa and avocado.'),
  meal('mn-seitan-wrap', 'Seitan and hummus wrap', 'main', 'vegan', 373, [33, 40, 9, 6],
    [['seitan', 100], ['wholemeal tortilla', 64], ['hummus', 30], ['mixed salad', 60]], 'Fry the seitan strips and wrap them with hummus and salad.'),

  // Snack: omnivore
  meal('sn-jerky-apple', 'Beef jerky and an apple', 'snack', 'omnivore', 169, [14, 26, 1, 4],
    [['beef jerky', 30], ['apple', 150]], 'Ready to eat.'),
  meal('sn-tuna-rice-cakes', 'Tuna mayo rice cakes', 'snack', 'omnivore', 188, [21, 17, 4, 1],
    [['tuna in spring water', 80], ['rice cakes', 20], ['light mayonnaise', 10]], 'Mix the tuna with mayo and spread on the rice cakes.'),
  meal('sn-chicken-mini-wrap', 'Chicken mini wrap', 'snack', 'omnivore', 212, [22, 22, 4, 2],
    [['cooked chicken', 60], ['mini tortilla', 40], ['mixed salad', 30]], 'Wrap the chicken and salad in the tortilla.'),
  meal('sn-eggs-ham', 'Boiled eggs and ham', 'snack', 'omnivore', 183, [20, 1, 11, 0],
    [['boiled eggs', 100], ['ham', 40]], 'Boil the eggs for 8–9 minutes, cool, and serve with ham.'),
  meal('sn-salmon-rice-cakes', 'Smoked salmon rice cakes', 'snack', 'omnivore', 178, [14, 17, 6, 1],
    [['smoked salmon', 50], ['rice cakes', 20], ['light cream cheese', 20]], 'Spread the rice cakes with cream cheese and top with salmon.'),
  meal('sn-turkey-hummus', 'Turkey, hummus and carrot sticks', 'snack', 'omnivore', 205, [18, 13, 9, 4],
    [['turkey slices', 60], ['hummus', 40], ['carrot sticks', 80]], 'Dip the carrots and turkey in the hummus.'),
  // Snack: vegetarian
  meal('sn-greek-yogurt-honey', 'Greek yogurt with honey', 'snack', 'vegetarian', 124, [17, 14, 0, 0],
    [['0% Greek yogurt', 170], ['honey', 10]], 'Drizzle the honey over the yogurt.'),
  meal('sn-cottage-cheese-pineapple', 'Cottage cheese and pineapple', 'snack', 'vegetarian', 186, [17, 16, 6, 1],
    [['cottage cheese', 150], ['pineapple', 80]], 'Top the cottage cheese with chopped pineapple.'),
  meal('sn-whey-shake', 'Whey protein shake with milk', 'snack', 'vegetarian', 242, [32, 15, 6, 0],
    [['whey protein', 30], ['semi-skimmed milk', 250]], 'Shake together until smooth.'),
  meal('sn-cheese-oatcakes', 'Cheese, oatcakes and apple', 'snack', 'vegetarian', 286, [10, 30, 14, 5],
    [['cheddar', 30], ['oatcakes', 30], ['apple', 100]], 'Slice the cheese and apple and serve with the oatcakes.'),
  meal('sn-eggs-tomatoes', 'Boiled eggs and cherry tomatoes', 'snack', 'vegetarian', 154, [13, 3, 10, 1],
    [['boiled eggs', 100], ['cherry tomatoes', 80]], 'Boil the eggs for 8–9 minutes and serve with tomatoes.'),
  meal('sn-skyr-granola', 'Skyr with granola', 'snack', 'vegetarian', 217, [18, 25, 5, 2],
    [['skyr', 150], ['granola', 30]], 'Top the skyr with granola.'),
  // Snack: vegan
  meal('sn-banana-peanut-butter', 'Banana with peanut butter', 'snack', 'vegan', 234, [6, 30, 10, 4],
    [['banana', 120], ['peanut butter', 20]], 'Slice the banana and dip it in the peanut butter.'),
  meal('sn-edamame', 'Salted edamame', 'snack', 'vegan', 192, [17, 13, 8, 8],
    [['edamame', 150]], 'Boil for 4 minutes and sprinkle with a little salt.'),
  meal('sn-hummus-veg-pitta', 'Hummus, veg sticks and pitta', 'snack', 'vegan', 233, [8, 30, 9, 7],
    [['hummus', 60], ['carrot and cucumber', 150], ['wholemeal pitta', 30]], 'Cut the veg and pitta into strips for dipping.'),
  meal('sn-pea-protein-shake', 'Pea protein shake with soya milk', 'snack', 'vegan', 214, [32, 8, 6, 1],
    [['pea protein', 30], ['soya milk', 250]], 'Shake together until smooth.'),
  meal('sn-trail-mix', 'Nut and raisin trail mix', 'snack', 'vegan', 222, [5, 19, 14, 2],
    [['mixed nuts', 25], ['raisins', 20]], 'Mix and portion into a small pot.'),
  meal('sn-roasted-chickpeas', 'Roasted chickpeas and a satsuma', 'snack', 'vegan', 212, [10, 34, 4, 9],
    [['roasted chickpeas', 50], ['satsuma', 80]], 'Ready to eat.'),
  meal('sn-soy-yogurt-fruit', 'Soya yogurt with berries and flaxseed', 'snack', 'vegan', 185, [9, 17, 9, 6],
    [['soya yogurt', 150], ['mixed berries', 100], ['ground flaxseed', 10]], 'Stir the flaxseed into the yogurt and top with berries.'),
  meal('sn-rice-cakes-almond', 'Rice cakes with almond butter and banana', 'snack', 'vegan', 213, [5, 28, 9, 2],
    [['rice cakes', 20], ['almond butter', 15], ['banana', 60]], 'Spread the almond butter on the rice cakes and top with banana slices.'),
  // High-fat, low-carb (about 70% of calories from fat, under 10% from carbs) for keto-style custom targets
  meal('bf-bacon-eggs-avocado', 'Bacon, eggs and avocado', 'breakfast', 'omnivore', 458, [26, 3, 38, 5],
    [['lean back bacon', 60], ['eggs', 100], ['avocado', 80], ['butter', 5]], 'Grill the bacon, fry the eggs in butter, and serve with sliced avocado.'),
  meal('bf-salmon-scrambled-eggs', 'Smoked salmon and scrambled eggs', 'breakfast', 'omnivore', 410, [34, 1, 30, 0],
    [['smoked salmon', 80], ['eggs', 150], ['butter', 10]], 'Scramble the eggs gently in butter and fold through the salmon.'),
  meal('bf-cheese-spinach-omelette', 'Cheese and spinach omelette', 'breakfast', 'vegetarian', 461, [30, 2, 37, 1],
    [['eggs', 150], ['cheddar', 40], ['spinach', 50], ['butter', 10]], 'Wilt the spinach in butter, add the whisked eggs, then the cheese, and fold.'),
  meal('bf-greek-yogurt-walnuts', 'Full-fat Greek yogurt with walnuts', 'breakfast', 'vegetarian', 471, [18, 12, 39, 4],
    [['full-fat Greek yogurt', 200], ['walnuts', 30], ['raspberries', 40]], 'Top the yogurt with chopped walnuts and raspberries.'),
  meal('bf-coconut-yogurt-nuts', 'Coconut yogurt with nuts and seeds', 'breakfast', 'vegan', 458, [11, 9, 42, 7],
    [['unsweetened coconut yogurt', 150], ['mixed nuts', 30], ['pumpkin seeds', 15], ['chia seeds', 10]], 'Stir the chia into the yogurt and top with nuts and seeds.'),
  meal('mn-salmon-buttered-greens', 'Salmon with buttered greens', 'main', 'omnivore', 462, [33, 6, 34, 4],
    [['salmon fillet', 150], ['green beans and spinach', 150], ['butter', 15]], 'Pan-fry the salmon skin-side down, then toss the greens in butter.'),
  meal('mn-chicken-thighs-courgette', 'Chicken thighs with creamy courgette', 'main', 'omnivore', 536, [38, 6, 40, 2],
    [['skin-on chicken thighs', 180], ['courgette', 150], ['cream cheese', 30], ['olive oil', 10]], 'Roast the thighs at 200°C for 30 minutes. Fry sliced courgette in oil and stir in the cream cheese.'),
  meal('mn-steak-broccoli', 'Steak with garlic-butter broccoli', 'main', 'omnivore', 482, [46, 7, 30, 4],
    [['sirloin steak', 170], ['broccoli', 150], ['garlic butter', 15]], 'Sear the steak to your liking and rest it. Steam the broccoli and toss in garlic butter.'),
  meal('mn-halloumi-avocado-salad', 'Halloumi and avocado salad', 'main', 'vegetarian', 579, [24, 6, 51, 7],
    [['halloumi', 100], ['avocado', 100], ['mixed leaves', 60], ['olive oil', 10]], 'Griddle the halloumi and serve over leaves and avocado, dressed with olive oil.'),
  meal('mn-tofu-peanut-cauli-rice', 'Tofu and peanut stir-fry with cauliflower rice', 'main', 'vegan', 552, [34, 14, 40, 7],
    [['firm tofu', 200], ['cauliflower rice', 200], ['peanut butter', 20], ['sesame oil', 10]], 'Fry the cubed tofu in sesame oil, add a peanut butter sauce, and serve over the cauliflower rice.'),
  meal('mn-tempeh-avocado-bowl', 'Tempeh and avocado bowl', 'main', 'vegan', 482, [27, 8, 38, 9],
    [['tempeh', 120], ['avocado', 100], ['spinach', 60], ['olive oil', 10]], 'Pan-fry sliced tempeh in olive oil and serve over spinach with avocado.'),
  meal('sn-pepperoni-cheese', 'Pepperoni and cheese', 'snack', 'omnivore', 285, [14, 1, 25, 0],
    [['pepperoni', 30], ['cheddar', 30]], 'Ready to eat.'),
  meal('sn-cheese-olives', 'Cheese and olives', 'snack', 'vegetarian', 215, [10, 1, 19, 1],
    [['cheddar', 40], ['olives', 50]], 'Ready to eat.'),
  meal('sn-macadamia-almonds', 'Macadamias and almonds', 'snack', 'vegan', 239, [5, 3, 23, 2],
    [['macadamia nuts', 20], ['almonds', 15]], 'Portion into a small pot.'),
];
