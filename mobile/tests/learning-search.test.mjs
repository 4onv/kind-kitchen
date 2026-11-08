import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchLearningTerms } from '../src/learningSearch.ts';

const builtin = JSON.parse(readFileSync(new URL('../src/terms.json', import.meta.url), 'utf8'));
const lesson = (id, title, description, tip = '') => ({ id, title, description, tip, visual: 'gather' });

test('measurement and draining aliases find the existing offline lessons', () => {
  for (const query of ['measure', 'measuring', 'spoon']) {
    const titles = searchLearningTerms(builtin, query).map(t => t.title);
    assert.ok(titles.includes('Tablespoon'));
    assert.ok(titles.includes('Teaspoon'));
  }
  assert.equal(searchLearningTerms(builtin, 'cups')[0].title, 'Metric cup');
  assert.ok(searchLearningTerms(builtin, 'cups').some(t => t.id === 'half-cup'));
  assert.ok(searchLearningTerms(builtin, 'straining').some(t => t.id === 'drain'));
  assert.ok(searchLearningTerms(builtin, 'how do I mix').some(t => t.id === 'stir'));
});

test('specific built-in techniques rank first while custom recipe explanations remain searchable', () => {
  const custom = [lesson('custom-cut', 'Slice', 'Make paper-thin pieces.'), lesson('custom-boil', 'Boil', 'Heat until bubbles rise.')];
  assert.equal(searchLearningTerms([...builtin, ...custom], 'chopping')[0].id, 'chop');
  assert.equal(searchLearningTerms([...builtin, ...custom], 'knife')[0].id, 'knife');
  assert.equal(searchLearningTerms([...builtin, ...custom], 'boiling')[0].id, 'boil');
  assert.equal(searchLearningTerms([...builtin, ...custom], 'paper thin')[0].id, 'custom-cut');
  assert.equal(searchLearningTerms([...builtin, ...custom], 'bubbles rise')[0].id, 'custom-boil');
});

test('searches descriptions and tips before deduplicating similar lesson titles', () => {
  const base = lesson('first', 'Mix', 'Use a bowl.'), custom = lesson('second', 'MIX', 'Move slowly.', 'Keep the whisk upright.');
  assert.equal(searchLearningTerms([base, custom], '').length, 1);
  assert.equal(searchLearningTerms([base, custom], 'whisk')[0].id, 'second');
  assert.equal(searchLearningTerms([base, custom], 'slowly')[0].id, 'second');
});

test('handles whitespace, accents, partial typing, multiple words, and no matches without changing input', () => {
  const before = JSON.stringify(builtin);
  assert.equal(searchLearningTerms(builtin, '  MÉTRIC   CUP  ')[0].id, 'cup');
  assert.equal(searchLearningTerms(builtin, 'tabl')[0].id, 'tablespoon');
  assert.equal(searchLearningTerms(builtin, 'colander liquid')[0].id, 'drain');
  assert.deepEqual(searchLearningTerms(builtin, 'astronaut'), []);
  assert.equal(searchLearningTerms(builtin, '   ').length, builtin.length);
  assert.equal(JSON.stringify(builtin), before);
});
