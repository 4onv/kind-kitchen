import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createRecipeCache, validateCachedRecipe } from './recipe-cache.mjs';
import { getReusableRecipe } from './recipe-library.mjs';
import { validateRecipePlan } from './recipe-plan.mjs';
import records from './recipe-library.json' with { type: 'json' };

const migrations = new URL('../drizzle/', import.meta.url);
const schema = readdirSync(migrations).filter(name => name.endsWith('.sql')).sort().map(name => readFileSync(new URL(name, migrations), 'utf8')).join('\n');
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
function fixture(t) {
  const sqlite = new DatabaseSync(':memory:'); sqlite.exec(schema); t.after(() => sqlite.close());
  let time = 1800000000000;
  const db = { prepare(sql) { return { bind(...args) { return {
    async first() { return sqlite.prepare(sql).get(...args) || null; },
    async run() { return sqlite.prepare(sql).run(...args); },
  }; } }; } };
  return { db, sqlite, now: () => time, advance: seconds => { time += seconds * 1000; } };
}
const guide = () => getReusableRecipe('taco');

test('wire recipes round-trip through strict validation with stable IDs and isolated data', () => {
  const once = validateCachedRecipe(guide()), twice = validateCachedRecipe(once);
  assert.deepEqual(twice, once);
  assert.ok(once.recipe.steps.every(step => step.terms.every(id => once.recipe.glossary.some(term => term.id === id))));
});

test('auto-added curated glossary definitions do not overflow model input limits on a cache round-trip', () => {
  const input = structuredClone(records[0].recipe);
  input.glossary = Array.from({ length: 30 }, (_, index) => ({ id: `term-${index + 1}`, title: `Label ${index + 1}`, description: 'An example label.', visual: 'gather', tip: 'Read the label.' }));
  input.steps.forEach(step => { step.terms = []; });
  const recipe = validateRecipePlan(input);
  assert.ok(recipe.glossary.length > 30);
  const once = validateCachedRecipe({ recipe, provider: 'gemini' });
  assert.deepEqual(validateCachedRecipe(once), once);
  assert.ok(once.recipe.glossary.length > 30);
});

test('durable validated guides survive cold workers, keep full-query distinctions, and expire', async t => {
  const f = fixture(t); let calls = 0;
  const generate = async () => { calls++; return guide(); };
  const first = await createRecipeCache(f).getOrCreate('Fresh  bean salad', generate);
  first.recipe.title = 'Caller mutation';
  const second = await createRecipeCache(f).getOrCreate(' FRESH bean SALAD ', generate);
  const third = await createRecipeCache(f).getOrCreate('fresh bean salad', generate);
  assert.equal(calls, 1); assert.equal(second.cached, true); assert.deepEqual(third, second);
  assert.notEqual(second.recipe.title, 'Caller mutation');
  const stored = f.sqlite.prepare('SELECT key FROM mobile_recipe_cache').get().key;
  assert.match(stored, /^[a-f0-9]{64}$/);
  await createRecipeCache(f).getOrCreate('fresh bean salad without dairy', generate);
  assert.equal(calls, 2);
  f.advance(7 * 86400 + 1);
  await createRecipeCache(f).getOrCreate('fresh bean salad', generate);
  assert.equal(calls, 3);
});

test('corrupt or newly invalid durable data cannot bypass current recipe validation', async t => {
  const f = fixture(t); let calls = 0;
  const generate = async () => { calls++; return guide(); };
  await createRecipeCache(f).getOrCreate('bean dinner', generate);
  const invalid = guide(); invalid.recipe.steps.find(step => step.safety).safety = null;
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET recipe_json = ?').run(JSON.stringify(invalid));
  await createRecipeCache(f).getOrCreate('bean dinner', generate);
  assert.equal(calls, 2);
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET recipe_json = ?').run('{broken');
  await createRecipeCache(f).getOrCreate('bean dinner', generate);
  assert.equal(calls, 3);
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET expires_at = ?').run('invalid-expiry');
  await createRecipeCache(f).getOrCreate('bean dinner', generate);
  assert.equal(calls, 4);
});

test('simultaneous workers share one lease and one provider call', async t => {
  const f = fixture(t), started = deferred(), finish = deferred(), polling = deferred(), resumePoll = deferred();
  let calls = 0;
  const generate = async () => { calls++; started.resolve(); await finish.promise; return guide(); };
  const a = createRecipeCache(f).getOrCreate('shared meal', generate);
  await started.promise;
  const b = createRecipeCache({ ...f, pause: async () => { polling.resolve(); await resumePoll.promise; } }).getOrCreate(' SHARED   MEAL ', generate);
  await polling.promise;
  finish.resolve(); const first = await a;
  resumePoll.resolve(); const second = await b;
  assert.equal(calls, 1); assert.equal(first.recipe.id, second.recipe.id);
  assert.equal(second.cached, true);
});

test('failed generation releases its lease and no failed result enters the cache', async t => {
  const f = fixture(t); let calls = 0;
  await assert.rejects(createRecipeCache(f).getOrCreate('meal', async () => { calls++; throw Error('provider failed'); }));
  assert.equal(f.sqlite.prepare('SELECT lease_until FROM mobile_recipe_cache').get().lease_until, 0);
  await createRecipeCache(f).getOrCreate('meal', async () => { calls++; return guide(); });
  assert.equal(calls, 2);
});

test('a waiting worker never starts a new provider request after the first attempt ends', async t => {
  const f = fixture(t), started = deferred(), finish = deferred(), polling = deferred(), resumePoll = deferred();
  const a = createRecipeCache(f).getOrCreate('unfinished meal', async () => { started.resolve(); await finish.promise; throw Error('provider failed'); });
  const failed = assert.rejects(a); await started.promise;
  let calls = 0;
  const b = createRecipeCache({ ...f, pause: async () => { polling.resolve(); await resumePoll.promise; } }).getOrCreate('unfinished meal', async () => { calls++; return guide(); });
  const retry = assert.rejects(b, error => error.code === 'RECIPE_IN_PROGRESS' && error.retryAfter === 5);
  await polling.promise; finish.resolve(); await failed; resumePoll.resolve(); await retry;
  assert.equal(calls, 0);
});

test('a retry in the same Worker recovers after an abandoned request lease expires', async t => {
  const f = fixture(t), started = deferred(), abandoned = deferred();
  const cache = createRecipeCache(f);
  const old = cache.getOrCreate('abandoned dinner', async () => { started.resolve(); await abandoned.promise; throw Error('original caller disconnected'); });
  const rejection = assert.rejects(old);
  await started.promise;
  f.advance(76);
  const recovered = await cache.getOrCreate('abandoned dinner', async () => guide());
  assert.equal(recovered.recipe.id, validateCachedRecipe(guide()).recipe.id);
  abandoned.resolve(); await rejection;
  const hit = await cache.getOrCreate('abandoned dinner', () => { throw Error('must use recovered cache'); });
  assert.equal(hit.cached, true);
});

test('an unavailable cache after generation cannot discard the validated guide', async t => {
  const f = fixture(t);
  const db = { prepare(sql) {
    if (/UPDATE mobile_recipe_cache SET recipe_json = \?1|UPDATE mobile_recipe_cache SET lease_owner = NULL/.test(sql)) return { bind() { return { async run() { throw Error('storage down'); } }; } };
    return f.db.prepare(sql);
  } };
  const cache = createRecipeCache({ ...f, db });
  const result = await cache.getOrCreate('save failure', async () => guide());
  assert.equal(result.recipe.id, validateCachedRecipe(guide()).recipe.id);
});
