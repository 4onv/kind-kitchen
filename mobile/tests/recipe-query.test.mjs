import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRecipeQuery, recipeQueryKey } from '../src/recipeQuery.mjs';

test('recognizable repeated letters and unique common food typos canonicalize', () => {
  const cases = {
    pizzzaaaa: 'pizza', Pizzzaaaa: 'Pizza', PIZZZAAAA: 'PIZZA',
    piza: 'pizza', pizaa: 'pizza', pizaz: 'pizza', patsa: 'pasta',
    taoc: 'taco', tacooo: 'taco', tcaos: 'tacos', spagetti: 'spaghetti',
    chiken: 'chicken', chikcen: 'chicken', bananna: 'banana', pinapple: 'pineapple', pinapples: 'pineapples',
    '  Kung   Pao\nChiken  ': 'Kung Pao Chicken',
  };
  for (const [input, expected] of Object.entries(cases)) assert.equal(normalizeRecipeQuery(input), expected, input);
  assert.equal(recipeQueryKey(' PIZZZAAAA '), recipeQueryKey('pizza'));
  assert.equal(recipeQueryKey('Kung Pao Chiken'), recipeQueryKey('kung pao chicken'));
});

test('allergy and diet negations, ingredients, quantities and punctuation survive correction', () => {
  const cases = {
    'pizzzaaaa without peanuts for 2': 'pizza without peanuts for 2',
    'vegan piza, no cheese; 1/2 teaspoon salt': 'vegan pizza, no cheese; 1/2 teaspoon salt',
    "piza DON'T use dairy": "pizza DON'T use dairy",
    'gluten-free piza with 125mL sauce': 'gluten-free pizza with 125mL sauce',
    'raw chiken tacos, not fully cooked': 'raw chicken tacos, not fully cooked',
    'tacooo no-peenuts and no soy': 'taco no-peanuts and no soy',
    'pizzzaaaa for 1.5 people?': 'pizza for 1.5 people?',
  };
  for (const [input, expected] of Object.entries(cases)) assert.equal(normalizeRecipeQuery(input), expected, input);
  for (const query of ['piza without peanuts', 'vegan piza', 'piza for 2', 'piza!', 'chicken tacos'])
    assert.notEqual(recipeQueryKey(query), recipeQueryKey(query.includes('tacos') ? 'tacos' : 'pizza'));
});

test('unknown dishes, normal words and ambiguous one-edit matches are not guessed', () => {
  for (const query of [
    'tacu tacu', 'pupusa', 'arepa', 'mapo tofu', 'pide', 'dahl', 'congee',
    'paste', 'dish', 'alive', 'apply', 'stake', 'past', 'noo', 'nut free',
    'tomatoe', 'potatoe', 'Tacos de birria', 'crème brûlée', '寿司',
    'tacuuu', 'yogurt', 'yoghurt', 'omelet', 'omelette', 'lasagna', 'lasagne',
  ]) assert.equal(normalizeRecipeQuery(query), query, query);
});

test('normalization is idempotent and does not approximate an entire request', () => {
  for (const query of ['pizzzaaaa', 'vegan piza without cheese', 'tacooo for 4', 'Kung Pao Chiken with tofu', 'unknown meal!!!']) {
    const normalized = normalizeRecipeQuery(query);
    assert.equal(normalizeRecipeQuery(normalized), normalized);
    assert.equal(recipeQueryKey(normalized), recipeQueryKey(query));
  }
  assert.equal(normalizeRecipeQuery('   '), '');
  assert.throws(() => normalizeRecipeQuery(null), TypeError);
});
