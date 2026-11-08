import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { instructionParts } from '../src/instructionParts.ts';

const normalized = text => text.replace(/\s+/g, ' ').trim();

test('independent sentences page without dropping punctuation, quotes or words', () => {
  assert.deepEqual(instructionParts('Put the bowl on the table. Add the yogurt. Stir with the spoon.'), [
    'Put the bowl on the table.', 'Add the yogurt.', 'Stir with the spoon.',
  ]);
  assert.deepEqual(instructionParts('The label says “Milk.” Choose a bowl! Ready?'), ['The label says “Milk.”', 'Choose a bowl!', 'Ready?']);
  assert.deepEqual(instructionParts('Verse le lait. Égoutte les pois.'), ['Verse le lait.', 'Égoutte les pois.']);
  assert.deepEqual(instructionParts(''), []); assert.deepEqual(instructionParts(' \n\t '), []);
});

test('decimal quantities, fractions, units and measuring abbreviations stay intact', () => {
  const text = 'Measure 1.5 tablespoons (22.5 mL) of yogurt. Add 1/2 metric cup (125 mL) of oats. Mix ¾ teaspoon (3.75 mL) of cinnamon into the bowl.';
  assert.deepEqual(instructionParts(text), [
    'Measure 1.5 tablespoons (22.5 mL) of yogurt.',
    'Add 1/2 metric cup (125 mL) of oats.',
    'Mix ¾ teaspoon (3.75 mL) of cinnamon into the bowl.',
  ]);
  assert.deepEqual(instructionParts('Measure 1 tbsp. Greek yogurt. Put it in the bowl.'), ['Measure 1 tbsp. Greek yogurt.', 'Put it in the bowl.']);
  assert.deepEqual(instructionParts('Measure 0.5 tsp. Cinnamon. Add it to the bowl.'), ['Measure 0.5 tsp. Cinnamon.', 'Add it to the bowl.']);
});

test('warnings, conditions and helper qualifiers cannot appear only after an action card', () => {
  const cases = [
    'Lift the tray. Do not touch it with bare hands.',
    'Eat a fry. If it is still hot, stop.',
    'Lift the pan. Never use wet mitts.',
    'Use the spoon. Ask your helper first.',
    'Add the milk. Only use it after checking the package.',
    'Take a bite. Stop if eating feels uncomfortable.',
    'Pour the water. Keep a safe distance from the bowl.',
    'Move the bowl. Don’t touch the hot tray.',
    'The knife is sharp. Your helper moves it away.',
    'Put the bowl down. Until your helper is ready, leave it there.',
  ];
  for (const text of cases) assert.deepEqual(instructionParts(text), [text], text);
});

test('a wait or timer stays on the same card as its follow-up instruction', () => {
  for (const text of [
    'Wait for 20 seconds. Rinse your hands.',
    'Rub soapy hands for 20 seconds. Rinse the soap off.',
    'Leave the bowl for 1.5 minutes. Stir the mixture.',
    'Wait beside the table. Put the spoon in the bowl.',
  ]) assert.deepEqual(instructionParts(text), [text]);
});

test('colons, semicolons and long clauses are preserved rather than shortened arbitrarily', () => {
  const text = 'Use the spoon marked 1 tablespoon (15 mL): fill it with plain yogurt; put the measured yogurt in the blue bowl, keeping the bowl flat on the table beside the plate and the container of oats';
  assert.deepEqual(instructionParts(text), [text]);
  const whitespace = '  Measure\t1/2\u00a0metric cup (125\u202fmL).\nAdd it to the bowl.  ';
  assert.equal(instructionParts(whitespace).join(' '), normalized(whitespace));
});

test('every bundled and reusable recipe instruction round-trips without losing or duplicating content', () => {
  const builtin = JSON.parse(readFileSync(new URL('../src/recipes.json', import.meta.url), 'utf8'));
  const reusable = JSON.parse(readFileSync(new URL('../../server/recipe-library.json', import.meta.url), 'utf8')).map(record => record.recipe);
  let checked = 0;
  for (const recipe of [...builtin, ...reusable]) {
    for (const text of [recipe.description, ...recipe.steps.map(step => step.instruction), ...recipe.steps.filter(step => step.safety).map(step => step.safety.message)]) {
      const parts = instructionParts(text);
      assert.equal(parts.join(' '), normalized(text), `${recipe.title}: ${text}`);
      assert.ok(parts.length > 0 && parts.every(part => part.length > 0));
      checked++;
    }
  }
  assert.ok(checked > 200);
});
