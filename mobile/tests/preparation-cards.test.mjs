import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preparationCards, ingredientNameCards } from '../src/preparationCards.ts';
import { cookingParts, readingParts } from '../src/instructionParts.ts';
import { parseRecipeCommand } from '../src/recipeCommands.ts';

test('preparation starts with the dish and preserves every amount, food qualifier, tool and allergy', () => {
  const recipes = JSON.parse(readFileSync(new URL('../src/recipes.json', import.meta.url)));
  for (const recipe of recipes) {
    const cards = preparationCards(recipe);
    assert.equal(cards[0].kind, 'cover');
    assert.equal(cards[0].text, recipe.title);
    assert.equal(cards.at(-1).kind, 'review');
    assert.equal(new Set(cards.map(card => card.id)).size, cards.length);
    for (const item of recipe.ingredients) {
      const index = cards.findIndex(card => card.kind === 'ingredient' && card.itemId === item.id);
      assert.deepEqual(cards.filter(card => card.kind === 'ingredient' && card.itemId === item.id).map(card => card.text), ingredientNameCards(item.name));
      const amount = cards.find(card => card.kind === 'amount' && card.itemId === item.id);
      assert.equal(amount.text, `You need ${item.amount}.`);
      assert.equal(amount.ingredient, item.name);
      assert.ok(cards.indexOf(amount) > index);
    }
    for (const tool of recipe.tools) assert.ok(cards.some(card => card.tool === tool));
    for (const allergen of recipe.allergens) assert.ok(cards.some(card => card.kind === 'allergy' && card.text.includes(allergen)));
    assert.ok(cards.findIndex(card => card.kind === 'allergy') < cards.findIndex(card => card.kind === 'ingredient'));
  }
});

test('long preparation qualifications become short checks without losing cooked or ready-to-eat requirements', () => {
  assert.deepEqual(ingredientNameCards('Canned, fully cooked, ready-to-eat potatoes (drained)'), [
    'Find Canned potatoes.', 'Use fully cooked canned potatoes.', 'Use ready-to-eat canned potatoes.', 'Use drained canned potatoes.',
  ]);
  assert.deepEqual(ingredientNameCards('Canned fully cooked ready-to-eat potatoes (drained), plain and unseasoned'), [
    'Find Canned potatoes plain and unseasoned.',
    'Use fully cooked canned potatoes plain and unseasoned.',
    'Use ready-to-eat canned potatoes plain and unseasoned.',
    'Use drained canned potatoes plain and unseasoned.',
  ]);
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
