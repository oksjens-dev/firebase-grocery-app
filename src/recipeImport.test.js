import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRecipe, publicWebUrl } from '../server/recipeImport.js';
import { addShoppingIngredients, recipeIngredientCategory, shoppingIngredient } from './recipeIngredients.js';

test('imports nested recipe data and preserves measured ingredients and cooking details', () => {
  const page = 'https://recipes.example.com/dishes/pasta';
  const source = page + '?original=1';
  const data = { '@graph': [{
    '@type': ['Thing', 'https://schema.org/Recipe'],
    name: 'Tomato &amp; Lemon Pasta',
    image: [{ url: '/photo.jpg' }],
    recipeIngredient: ['200 g pasta', '½ lemon, juiced'],
    recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [
      { '@type': 'HowToStep', text: 'Next, bake at 180&deg;C for 20 minutes.' },
      { '@type': 'HowToStep', text: 'Now, stir in the lemon.' },
    ] }],
  }] };
  const html = '<script type="application/ld+json">{ broken }</script>' +
    '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
  assert.deepEqual(parseRecipe(html, page, source), {
    name: 'Tomato & Lemon Pasta',
    imageUrl: 'https://recipes.example.com/photo.jpg',
    ingredients: ['200 g pasta', '½ lemon, juiced'],
    instructions: '1. bake at 180°C for 20 minutes.\n\n2. stir in the lemon.',
    sourceUrl: source,
  });
  assert.throws(() => parseRecipe('<html></html>', page, source), /does not include recipe data/);
});

test('rejects local addresses and unsupported URL types before fetching', () => {
  for (const url of ['http://127.1', 'http://[::1]', 'https://app.internal/',
    'https://user:pass@recipes.example.com', 'https://recipes.example.com:8443', 'file:///etc/hosts']) {
    assert.throws(() => publicWebUrl(url));
  }
});

test('extracts quantities without treating preparation directions as a product', () => {
  assert.deepEqual(shoppingIngredient({ name: '1 1/2 cups flour' }),
    { name: 'flour', unit: 'cup', value: 1.5, category: undefined });
  assert.equal(shoppingIngredient({ name: '3–4 cloves garlic, minced' }).value, 4);
  assert.equal(shoppingIngredient({ name: '½ lemon, juiced' }).name, 'lemon');
});

test('skips active matches, reuses bought items, and is safe to retry from a stale list', async () => {
  const stored = new Map([
    ['lemon', { name: 'Lemon', quantityValue: 3, isBought: false }],
    ['garlic', { name: 'Garlic', isBought: true, buyCount: 2 }],
  ]);
  const options = {
    ingredients: [{ name: '½ lemon, juiced' }, { name: '2 cloves garlic' }, { name: '200 g pasta' }],
    currentItems: [...stored].map(([id, value]) => ({ id, ...value })),
    itemRef: (id) => ({ id }),
    timestamp: () => 'now',
    transact: (operation) => operation({
      get: async (ref) => ({ id: ref.id, ref, exists: () => stored.has(ref.id), data: () => stored.get(ref.id) }),
      set: (ref, value) => stored.set(ref.id, value),
      update: (ref, value) => stored.set(ref.id, { ...stored.get(ref.id), ...value }),
    }),
  };
  assert.deepEqual(await addShoppingIngredients(options), { added: 2, skipped: 1 });
  assert.deepEqual(await addShoppingIngredients(options), { added: 0, skipped: 3 });
  assert.equal(stored.get('lemon').quantityValue, 3);
  assert.equal(stored.get('garlic').buyCount, 2);
  assert.equal(stored.size, 3);
});

test('assigns bilingual grocery categories and respects a saved exact match', () => {
  const cases = {
    '3 large eggs': 'dairy',
    '2 Zwiebeln, gewürfelt': 'veggies',
    '½ lemon, juiced': 'fruit',
    '4 salmon fillets': 'meat',
    '250 g Weizenmehl': 'pasta',
    '2 EL Olivenöl': 'sauces',
    '1 can diced tomatoes': 'sauces',
    '1 handful fresh basil': 'herbs',
    '2 tbsp tomato paste': 'sauces',
  };
  for (const [ingredient, expected] of Object.entries(cases)) {
    assert.equal(recipeIngredientCategory(ingredient), expected, ingredient);
  }
  assert.equal(recipeIngredientCategory('2 lemons', [{ name: 'Lemon', category: 'veggies' }]), 'veggies');
});
