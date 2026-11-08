import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preparationCards } from '../src/preparationCards.ts';
import { cookingParts, readingParts } from '../src/instructionParts.ts';
import { parseRecipeCommand } from '../src/recipeCommands.ts';

test('four preparation pages preserve every amount, food qualifier, tool and allergy', () => {
  const recipes = JSON.parse(readFileSync(new URL('../src/recipes.json', import.meta.url)));
  for (const recipe of recipes) {
    const cards = preparationCards(recipe);
    assert.deepEqual(cards.map(card => card.kind), ['cover', 'ingredient', 'tool', 'review']);
    assert.equal(cards[0].text, recipe.title);
    assert.equal(cards.at(-1).kind, 'review');
    assert.equal(new Set(cards.map(card => card.id)).size, cards.length);
    for (const item of recipe.ingredients) {
      assert.ok(cards[1].text.includes(`${item.amount} of ${item.name}.`));
    }
    for (const tool of recipe.tools) assert.ok(cards[2].text.includes(tool));
    for (const allergen of recipe.allergens) assert.ok(cards[1].text.includes(allergen));
    assert.ok(cards[1].text.indexOf('Check every ingredient label') < cards[1].text.indexOf(recipe.ingredients[0].name));
  }
});

test('combined ingredient page retains long qualifications, conditions and exact measures', () => {
  const recipe = JSON.parse(readFileSync(new URL('../src/recipes.json', import.meta.url)))[0];
  recipe.ingredients = [
    { id: 'potato', name: 'Canned fully cooked ready-to-eat potatoes (drained), plain and unseasoned', amount: '300 g' },
    { id: 'conditional', name: 'Plain yogurt only if your helper has checked the label', amount: '½ cup (125 mL)' },
  ];
  const cards = preparationCards(recipe);
  assert.equal(cards.length, 4);
  for (const item of recipe.ingredients) assert.ok(cards[1].text.includes(`${item.amount} of ${item.name}.`));
});

test('skills and tools share one page and an empty allergen list is not called allergen-free', () => {
  const recipe = JSON.parse(readFileSync(new URL('../src/recipes.json', import.meta.url)))[0];
  recipe.allergens = [];
  const cards = preparationCards(recipe, [{ id: 'stir', title: 'Stir' }, { id: 'drain', title: 'Drain' }]);
  assert.equal(cards.length, 4);
  assert.ok(cards[2].text.includes('Skills to practise: Stir. Drain.'));
  assert.ok(cards[2].text.includes('open Learn'));
  assert.ok(cards[1].text.includes('No allergens are listed'));
  assert.ok(cards[1].text.includes('Check every ingredient label'));
  assert.ok(!cards[1].text.includes('allergen-free'));
});

test('action introduction cards do not delete quantities or split safety conditions', () => {
  const step = { title: 'Measure yogurt', instruction: 'Measure 1/2 metric cup (125 mL) of yogurt. Add it to the bowl.' };
  assert.deepEqual(cookingParts(step), ['Measure yogurt', 'Measure 1/2 metric cup (125 mL) of yogurt.', 'Add it to the bowl.']);
  assert.deepEqual(cookingParts({ title: 'Ask your helper', instruction: 'Move the pan. Do not touch it with bare hands.' }), ['Ask your helper', 'Move the pan. Do not touch it with bare hands.']);
  assert.deepEqual(cookingParts({ title: 'Wet your hands', instruction: 'Wet your hands.' }), ['Wet your hands.']);
  assert.deepEqual(readingParts('The pan is hot. Your helper must wear dry oven mitts.'), ['The pan is hot.', 'Your helper must wear dry oven mitts.']);
});

test('continuous listening accepts a strict wake command but ignores unrelated keyword mentions', () => {
  assert.equal(parseRecipeCommand('Hey Kitchen, done').kind, 'next');
  assert.equal(parseRecipeCommand('Hey Kitchen, stop listening').kind, 'stop');
  for (const phrase of ['I am not done', 'Do not go to next step', 'She said done earlier', 'Hey Kitchen, done and start timer']) assert.equal(parseRecipeCommand(phrase).kind, 'unknown');
});
