import { findSemanticMatch, inferPreferredCategory, normalizeItemName } from './itemMatching.js';

const fractions = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
const units = new Map([
  ['g', 'g'], ['gram', 'g'], ['grams', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['l', 'l'],
  ['liter', 'l'], ['litre', 'l'], ['teaspoon', 'tsp'], ['teaspoons', 'tsp'],
  ['tsp', 'tsp'], ['tl', 'tsp'], ['tablespoon', 'tbsp'], ['tablespoons', 'tbsp'],
  ['tbsp', 'tbsp'], ['el', 'tbsp'], ['cup', 'cup'], ['cups', 'cup'],
  ['oz', 'oz'], ['ounce', 'oz'], ['ounces', 'oz'], ['lb', 'lb'], ['pound', 'lb'],
  ['pounds', 'lb'], ['clove', 'clove'], ['cloves', 'clove'], ['bunch', 'bunch'],
  ['bunches', 'bunch'], ['pinch', 'pinch'], ['can', 'can'], ['cans', 'can'],
]);

export function shoppingIngredient(ingredient) {
  const fullName = ingredient.name.trim();
  const amount = /^(?:(\d+(?:[.,]\d+)?)\s*)?(?:(\d+)\s*\/\s*(\d+)|([½⅓⅔¼¾⅛⅜⅝⅞]))?(?=\s|[a-z–-]|$)\s*/i.exec(fullName);
  let name = fullName;
  let unit = 'x';
  let value = Number(ingredient.quantity) || 1;
  if (amount?.[0].trim()) {
    const whole = Number(amount[1]?.replace(',', '.')) || 0;
    const fraction = amount[3] && Number(amount[3]) > 0 ? Number(amount[2]) / Number(amount[3]) : fractions[amount[4]] || 0;
    name = fullName.slice(amount[0].length).trim();
    // A quantity range gets the upper bound for shopping.
    const range = /^[-–]\s*(\d+(?:[.,]\d+)?)\s*/.exec(name);
    value = range ? Number(range[1].replace(',', '.')) : whole + fraction;
    if (range) name = name.slice(range[0].length);
    const measure = /^([a-z]+)\.?\s+(?:of\s+)?/i.exec(name);
    if (measure && units.has(measure[1].toLowerCase())) {
      unit = units.get(measure[1].toLowerCase());
      name = name.slice(measure[0].length);
    }
    name = name.replace(/^(?:small|medium|large)\s+/i, '');
  }
  name = name.replace(/,\s+.*$|\s*\([^)]*\)\s*$|\s+(?:to taste|as needed)$/i, '').trim();
  return { name: name || fullName, value: Number.isFinite(value) && value > 0 ? value : 1, unit, category: ingredient.category };
}

const recipeCategories = [
  ['sauces', 'canned beans|canned chickpeas|canned lentils|canned tomatoes|canned tuna|dose tomaten|olive oil|olivenol|rapeseed oil|oil|ol|tomato sauce|tomato puree|passata|pesto|mustard|senf|mayonnaise|ketchup|cumin|kreuzkummel|cinnamon|zimt|nutmeg|muskat|black pepper|pfeffer|sugar|zucker|honey|honig|baking powder|backpulver|vanilla|vanille'],
  ['dairy', 'milk|milch|cream|sahne|egg|ei|eier|butter|cheese|kase|parmesan|mozzarella|feta|yogurt|yoghurt|joghurt|quark|mascarpone|skyr|tofu|tempeh|schmand'],
  ['meat', 'chicken|hahnchen|huhn|beef|rind|steak|pork|schwein|lamb|lamm|turkey|pute|bacon|speck|ham|schinken|sausage|wurst|salmon|lachs|tuna|thunfisch|cod|kabeljau|shrimp|garnelen|fish|fisch|hackfleisch'],
  ['veggies', 'onion|zwiebel|shallot|schalotte|garlic|knoblauch|ginger|ingwer|tomato|tomate|potato|kartoffel|carrot|karotte|mohre|broccoli|cauliflower|blumenkohl|zucchini|courgette|aubergine|eggplant|spinach|spinat|cucumber|gurke|lettuce|salat|bell pepper|paprika|celery|sellerie|mushroom|champignon|leek|lauch|pea|erbse|cabbage|kohl|avocado|pumpkin|kurbis|asparagus|spargel'],
  ['fruit', 'lemon|zitrone|lime|limette|orange|apple|apfel|banana|banane|pear|birne|berry|beere|strawberry|erdbeere|raspberry|himbeere|blueberry|heidelbeere|mango|pineapple|ananas|grape|traube|peach|pfirsich|plum|pflaume'],
  ['pasta', 'flour|mehl|weizenmehl|dinkelmehl|roggenmehl|starch|starke|semolina|gries|bulgur|polenta|spaghetti|penne|macaroni|fusilli|lasagne|linguine|tagliatelle|tortilla|reis|nudel|brot'],
  ['sweets', 'chocolate|schokolade|cocoa|kakao|cookie|keks'],
].map(([category, names]) => [category, names.split('|').map(normalizeItemName)]);

export function recipeIngredientCategory(ingredient, knownItems = []) {
  const name = shoppingIngredient({ name: ingredient }).name;
  const normalized = normalizeItemName(name);
  if (!normalized) return 'other';
  const known = knownItems.find((item) => item.category && item.category !== 'other'
    && normalizeItemName(item.name) === normalized);
  if (known) return known.category;

  const contains = (part) => Boolean(part) && (' ' + normalized + ' ').includes(' ' + part + ' ');
  if (/\b(?:cans?|canned|tins?|tinned|dose|konserve)\b/i.test(ingredient) &&
      /\b(?:tomato|tomatoes|tomaten|tuna|thunfisch|beans|bohnen|chickpeas|kichererbsen|lentils|linsen|coconut milk|kokosmilch)\b/i.test(ingredient)) {
    return 'sauces';
  }
  if (recipeCategories[0][1].some(contains)) return 'sauces';
  const preferred = inferPreferredCategory(ingredient);
  if (preferred !== 'other') return preferred;
  return recipeCategories.slice(1).find(([, names]) => names.some(contains))?.[0] ?? 'other';
}

export async function addShoppingIngredients({ ingredients, currentItems, itemRef, transact, timestamp }) {
  const unique = [];
  for (const ingredient of ingredients) {
    const item = shoppingIngredient(ingredient);
    if (!item.name) continue;
    const match = findSemanticMatch(unique, item.name);
    if (!match) unique.push(item);
    else if (item.unit === match.unit) match.value += item.value;
  }
  if (!unique.length) return { added: 0, skipped: 0 };

  const activeItems = currentItems.filter((item) => !item.isBought);
  const boughtItems = currentItems.filter((item) => item.isBought);
  const planned = await Promise.all(unique.map(async (ingredient) => {
    const key = normalizeItemName(ingredient.name) || ingredient.name.toLowerCase();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    const stableId = 'recipe-' + [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return {
      ingredient,
      activeId: findSemanticMatch(activeItems, ingredient.name)?.id,
      historyId: findSemanticMatch(boughtItems, ingredient.name)?.id,
      stableId,
    };
  }));

  const added = await transact(async (transaction) => {
    const reads = new Map();
    for (const { activeId, historyId, stableId } of planned) {
      for (const id of [activeId, historyId, stableId]) {
        if (id && !reads.has(id)) reads.set(id, await transaction.get(itemRef(id)));
      }
    }
    const updated = new Set();
    let count = 0;
    for (const { ingredient, activeId, historyId, stableId } of planned) {
      const candidates = [activeId, historyId, stableId]
        .map((id) => reads.get(id)).filter((snapshot) => snapshot?.exists());
      if (updated.has(stableId) ||
          candidates.some((snapshot) => !snapshot.data().isBought || updated.has(snapshot.id))) continue;

      const previous = candidates[0];
      const quantity = {
        quantity: ingredient.unit === 'x' ? ingredient.value : 1,
        quantityValue: ingredient.value,
        quantityUnit: ingredient.unit,
        isBought: false,
      };
      if (previous) {
        transaction.update(previous.ref, {
          ...quantity, boughtAt: null, purchaseEventId: null, inCurrentTrip: false,
        });
        updated.add(previous.id);
      } else {
        transaction.set(itemRef(stableId), {
          ...quantity, name: ingredient.name, category: ingredient.category || 'other',
          createdAt: timestamp(), buyCount: 0,
        });
      }
      updated.add(stableId);
      count += 1;
    }
    return count;
  });
  return { added, skipped: unique.length - added };
}
