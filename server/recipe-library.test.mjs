import test from 'node:test';
import assert from 'node:assert/strict';
import records from './recipe-library.json' with { type: 'json' };
import { createServices } from './services.mjs';
import { getReusableRecipe } from './recipe-library.mjs';
import { validateRecipePlan } from './recipe-plan.mjs';

test('exact case/whitespace aliases serve edited Gemini guides without a provider call', async () => {
  const service = createServices({ catalog: [], config: {}, fetchImpl: () => { throw Error('No provider call is allowed'); } });
  for (const query of ['Kung Pao Chicken', '  KUNG   PAO\nCHICKEN ', 'Kung Pao Chiken', 'Taco', ' TAcOs ', 'tacooo', 'taoc']) {
    const result = await service.recipe(query);
    assert.equal(result.cached, true);
    assert.equal(result.provider, 'gemini');
    assert.equal(result.recipe.origin, 'gemini');
    assert.match(result.message, /^A previously generated Gemini guide is ready/);
    assert.match(result.message, /edited.*helper.*review/);
    assert.ok(result.recipe.steps.length <= 60);
  }
});

test('modified protein, allergy, serving and unrelated requests still use the provider path', async () => {
  let calls = 0;
  const service = createServices({ catalog: [], config: { GEMINI_API_KEY: 'test', GEMINI_RECIPE_FALLBACK_MODEL: '' }, fetchImpl: async () => { calls++; return new Response('provider unavailable', { status: 503 }); } });
  for (const query of ['Kung Pao Chicken without peanuts', 'Kung Pao Chiken without peanuts', 'vegan taco', 'vegan tacooo', 'chicken tacos', 'Taco for one', 'taco no dairy', 'pasta', 'taco!', 'tacu tacu']) {
    assert.equal(getReusableRecipe(query), undefined);
    await assert.rejects(service.recipe(query), error => error.status === 503);
  }
  assert.equal(calls, 10);
});

test('mutating a returned guide cannot affect later callers or aliases', async () => {
  const service = createServices({ catalog: [], config: {}, fetchImpl: () => { throw Error('Must not fetch'); } });
  const original = await service.recipe('Taco');
  const expected = structuredClone(original);
  original.recipe.title = 'changed';
  original.recipe.ingredients[0].amount = 'changed';
  original.recipe.steps[0].instruction = 'changed';
  original.recipe.allergens.length = 0;
  original.message = 'changed';
  assert.deepEqual(await service.recipe('Tacos'), expected);
});

test('edited records preserve provenance and cooking checks with complete tools and separate actions', () => {
  for (const record of records) {
    const recipe = validateRecipePlan(record.recipe);
    assert.equal(record.provenance.draftProvider, 'Gemini');
    assert.equal(record.provenance.edited, true);
    assert.match(record.provenance.draftSha256, /^[a-f0-9]{64}$/);
    assert.match(recipe.title, /fully cooked/);
    assert.match(recipe.description, /edited/);
    assert.ok(recipe.tools.some(tool => /tablespoon/i.test(tool)));
    const temperature = recipe.steps.findIndex(step => /thermometer.*74°C/.test(step.instruction));
    const off = recipe.steps.findIndex(step => /turns.*OFF/.test(step.instruction));
    const cooling = recipe.steps.findIndex(step => step.title === 'Cooling timer');
    const coolCheck = recipe.steps.findIndex(step => step.title === 'Helper checks it is cool enough');
    const serve = recipe.steps.findIndex(step => /^(Serve the food|Fill the taco shells)$/.test(step.title));
    assert.ok(temperature >= 0 && temperature < off && off < cooling && cooling < coolCheck && coolCheck < serve);
    for (const step of recipe.steps.filter(step => step.safety?.helper && !step.timer)) assert.match(step.instruction, /your helper/i);
    for (const step of recipe.steps.filter(step => /^Measure/.test(step.title))) assert.ok(!/ and (?:pour|put|place|sprinkle)/i.test(step.instruction));
  }
  const taco = getReusableRecipe('Taco').recipe;
  for (const tool of ['can opener', 'colander', 'serving plate']) assert.ok(taco.tools.some(value => value.toLowerCase().includes(tool)));
  assert.ok(taco.steps.some(step => step.title === 'Open the beans' && step.safety?.helper));
  assert.ok(taco.steps.some(step => step.title === 'Drain the beans' && step.safety?.helper));
});
