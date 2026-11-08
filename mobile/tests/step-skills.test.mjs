import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSkillCards, getStepSkills, measurementKindFor, METRIC_MEASURES } from '../src/stepSkills.ts';
import { searchLearningTerms } from '../src/learningSearch.ts';

const terms = JSON.parse(readFileSync(new URL('../src/terms.json', import.meta.url), 'utf8'));
const step = (instruction, ids = []) => ({ id: 'step-1', title: 'This step', instruction, visual: 'gather', terms: ids });

test('metric spoon and cup reference quantities preserve exact equivalences', () => {
  assert.equal(METRIC_MEASURES.teaspoon.ml, 5);
  assert.equal(METRIC_MEASURES.tablespoon.ml, 15);
  assert.equal(METRIC_MEASURES.tablespoon.ml, 3 * METRIC_MEASURES.teaspoon.ml);
  assert.equal(METRIC_MEASURES['half-teaspoon'].ml * 2, METRIC_MEASURES.teaspoon.ml);
  assert.equal(METRIC_MEASURES['quarter-teaspoon'].ml * 4, METRIC_MEASURES.teaspoon.ml);
  assert.equal(METRIC_MEASURES.cup.ml, 250);
  assert.equal(METRIC_MEASURES['half-cup'].ml * 2, METRIC_MEASURES.cup.ml);
});

test('measurement matching distinguishes fractions, mass and scale from timed or unrelated steps', () => {
  for (const text of ['Add ½ teaspoon of salt.', 'Use 1/2 tsp of salt.', 'Measure half a teaspoon.']) assert.equal(measurementKindFor(undefined, text), 'half-teaspoon');
  assert.equal(measurementKindFor(undefined, 'Use 1/4 tsp.'), 'quarter-teaspoon');
  assert.equal(measurementKindFor(undefined, 'Measure half a metric cup of yogurt.'), 'half-cup');
  assert.equal(measurementKindFor(undefined, 'Weigh 100 g of food.'), 'mass');
  assert.equal(measurementKindFor(undefined, 'Press TARE on the kitchen scale.'), 'scale');
  assert.equal(measurementKindFor(undefined, 'Wait 15 minutes.'), null);
  assert.equal(measurementKindFor(undefined, 'Put the eating spoon in the bowl.'), null);
  assert.equal(measurementKindFor(undefined, 'Set the oven to 180 degrees.'), null);
});

test('all explicit generated glossary IDs stay first and input data stays unchanged', () => {
  const customA = { id: 'ai-123-help-tbsp', title: 'Tablespoon', description: 'A recipe-specific definition.', tip: 'Use the marked tool.', visual: 'measure' };
  const customB = { ...customA, id: 'ai-456-specific', title: 'Gentle stirring' };
  const input = step('Use 2 tablespoons of oil and stir slowly.', [customB.id, customA.id]);
  const available = [...terms, customA, customB], before = JSON.stringify({ input, available });
  const found = getStepSkills(input, available);
  assert.deepEqual(found.slice(0, 2).map(term => term.id), [customB.id, customA.id]);
  assert.equal(found.some(term => term.id === 'tablespoon'), false, 'do not replace an explicit generated definition with a duplicate title');
  assert.ok(found.some(term => term.id === 'stir'));
  assert.equal(JSON.stringify({ input, available }), before);
});

test('missing explicit IDs do not hide applicable skills and dry spoon measures do not imply liquid-pouring lessons', () => {
  const found = getStepSkills(step('Level 1/4 teaspoon (1.25 mL) of salt.', ['missing']), terms);
  assert.ok(found.some(term => term.id === 'quarter-teaspoon'));
  assert.ok(found.some(term => term.id === 'level-spoon'));
  assert.equal(found.some(term => term.id === 'measure-liquid'), false);
  assert.deepEqual(getStepSkills(step('Wait 20 seconds.'), terms), []);
});

test('a generated named skill can be inferred without rewriting its glossary ID', () => {
  const custom = { id: 'ai-abcdefgh-help-drizzle', title: 'Drizzle', description: 'Let a little liquid fall slowly.', tip: 'Follow the amount in your recipe.', visual: 'measure' };
  assert.ok(getStepSkills(step('Drizzle the measured dressing over the salad.'), [...terms, custom]).some(term => term.id === custom.id));
});

test('scale and fractional-spoon lessons teach the marked tool and zero before adding food', () => {
  const scale = getSkillCards(terms.find(term => term.id === 'tare-scale'));
  const zero = scale.findIndex(card => /Press TARE or ZERO/.test(card.instruction));
  const addFood = scale.findIndex(card => /Add food slowly/.test(card.instruction));
  const emptyBowl = scale.findIndex(card => /Place an empty bowl/.test(card.instruction));
  assert.ok(emptyBowl >= 0 && emptyBowl < zero && zero < addFood);
  for (const id of ['half-teaspoon', 'quarter-teaspoon']) {
    const cards = getSkillCards(terms.find(term => term.id === id));
    assert.match(cards[0].instruction, /marked/);
    assert.match(cards[1].instruction, /whole/);
  }
  const mass = getSkillCards(terms.find(term => term.id === 'grams-and-ml'));
  assert.ok(mass.some(card => /Do not swap grams for millilitres/.test(card.instruction)));
});

test('custom explanations remain intact and heat lessons always name a helper', () => {
  const custom = { id: 'custom', title: 'A saved word', description: 'Keep this exact explanation.', tip: 'Keep this exact tip.', visual: 'gather' };
  assert.deepEqual(getSkillCards(custom).map(card => card.instruction), [custom.description, custom.tip]);
  for (const id of ['preheat', 'oven-mitt']) assert.ok(getSkillCards(terms.find(term => term.id === id)).every(card => card.helper));
  assert.equal(getSkillCards(terms.find(term => term.id === 'drain'))[0].helper, true);
});

test('new learning cards can be found by everyday measurement searches', () => {
  for (const [query, id] of [['half teaspoon', 'half-teaspoon'], ['quarter teaspoon', 'quarter-teaspoon'], ['tare', 'tare-scale'], ['grams ml', 'grams-and-ml'], ['level spoon', 'level-spoon']])
    assert.ok(searchLearningTerms(terms, query).some(term => term.id === id), `${query} should find ${id}`);
});
