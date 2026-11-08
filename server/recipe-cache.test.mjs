import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createRecipeCache, validateCachedRecipe } from './recipe-cache.mjs';
import { getReusableRecipe } from './recipe-library.mjs';
import { validateRecipePlan } from './recipe-plan.mjs';
import { createServices } from './services.mjs';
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

test('Tiger Data shared copy warms D1 without generation and respects full query keys', async t => {
  const f = fixture(t), copies = new Map(); let lookups = 0, calls = 0;
  const externalCache = { enabled: true, async lookup(key) { lookups++; return copies.get(key); }, async store(key, value) { copies.set(key, structuredClone(value)); return true; } };
  const generate = async () => { calls++; return guide(); };
  await createRecipeCache({ ...f, externalCache }).getOrCreate('cheese pizza', generate);
  assert.equal(copies.size, 1);
  f.sqlite.prepare('DELETE FROM mobile_recipe_cache').run();
  const restored = await createRecipeCache({ ...f, externalCache }).getOrCreate('CHEESE pizza', generate);
  assert.equal(restored.cached, true); assert.equal(calls, 1); assert.equal(lookups, 2);
  await createRecipeCache({ ...f, externalCache }).getOrCreate('cheese pizza', generate);
  assert.equal(lookups, 2, 'D1 hits do not wait on the bridge');
  await createRecipeCache({ ...f, externalCache }).getOrCreate('pineapple pizza', generate);
  assert.equal(calls, 2); assert.equal(copies.size, 2);
});

test('unavailable or malformed Tiger Data content falls back to normal validated generation', async t => {
  const f = fixture(t); let calls = 0;
  for (const lookup of [async () => { throw Error('offline'); }, async () => ({ provider: 'gemini', recipe: { title: 'broken' } })]) {
    const externalCache = { enabled: true, lookup, async store() { throw Error('offline'); } };
    const result = await createRecipeCache({ ...f, externalCache }).getOrCreate(`fallback ${calls}`, async () => { calls++; return guide(); });
    assert.ok(result.recipe.steps.length);
  }
  assert.equal(calls, 2);
});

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

test('shared validated guides survive cold workers and months of reuse with full-query distinctions', async t => {
  const f = fixture(t); let calls = 0;
  const generate = async () => { calls++; return guide(); };
  const first = await createRecipeCache(f).getOrCreate('Fresh  bean salad', generate);
  first.recipe.title = 'Caller mutation';
  const second = await createRecipeCache(f).getOrCreate(' FRESH bean SALAD ', generate);
  const third = await createRecipeCache(f).getOrCreate('fresh bean salad', generate);
  assert.equal(calls, 1); assert.equal(second.cached, true); assert.deepEqual(third, second);
  assert.deepEqual(second.reuse, { scope: 'shared', matchedBy: 'exact-request', validation: 'machine-checked', helperReviewRequired: true });
  assert.notEqual(second.recipe.title, 'Caller mutation');
  const stored = f.sqlite.prepare('SELECT key FROM mobile_recipe_cache').get().key;
  assert.match(stored, /^[a-f0-9]{64}$/);
  await createRecipeCache(f).getOrCreate('fresh bean salad without dairy', generate);
  assert.equal(calls, 2);
  f.advance(90 * 86400);
  await createRecipeCache(f).getOrCreate('fresh bean salad', generate);
  assert.equal(calls, 2);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS count FROM mobile_recipe_cache WHERE expires_at = 0 AND recipe_json IS NOT NULL').get().count, 2);
});

test('legacy expired guides are validated and promoted without another paid generation', async t => {
  const f = fixture(t); let calls = 0;
  const generate = async () => { calls++; return guide(); };
  await createRecipeCache(f).getOrCreate('legacy meal', generate);
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET expires_at = ?').run(Math.floor(f.now() / 1000) - 100);
  const restored = await createRecipeCache(f).getOrCreate('legacy meal', generate);
  assert.equal(calls, 1); assert.equal(restored.cached, true);
  assert.equal(f.sqlite.prepare('SELECT expires_at FROM mobile_recipe_cache').get().expires_at, 0);
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET expires_at = ?').run(Math.floor(f.now() / 1000) - 100);
  const invalid = guide(); invalid.recipe.steps.find(step => step.safety).safety = null;
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET recipe_json = ?').run(JSON.stringify(invalid));
  await createRecipeCache(f).getOrCreate('legacy meal', generate);
  assert.equal(calls, 2);
});

test('cheese, pineapple and restricted pizzas never borrow another request\'s guide', async t => {
  const f = fixture(t); let calls = 0;
  const generate = query => async () => { calls++; const result = guide(); result.recipe.title = query; return result; };
  const queries = ['cheese pizza', 'pineapple pizza', 'cheese pizza without dairy', 'cheese pizza for 4'];
  for (const query of queries) {
    const saved = await createRecipeCache(f).getOrCreate(query, generate(query));
    assert.equal(saved.recipe.title, query);
  }
  for (const query of queries) {
    const reused = await createRecipeCache(f).getOrCreate(query.toUpperCase(), () => { throw Error('must reuse'); });
    assert.equal(reused.recipe.title, query);
  }
  assert.equal(calls, queries.length);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS count FROM mobile_recipe_cache').get().count, queries.length);
});

test('source identity preserves URL case, spelling, query values and dish modifiers across workers', async t => {
  const f = fixture(t), calls = [];
  const service = () => createServices({ catalog: [], config: { MOBILE_DB: f.db }, now: f.now, generateRecipe: async (query, { sourceUrl }) => {
    calls.push({ query, sourceUrl });
    const result = guide(); result.recipe.sources = [{ title: 'Public recipe link', url: sourceUrl }]; return result;
  } });
  const urls = ['https://example.com/Pizza?id=AbC', 'https://example.com/pizza?id=AbC', 'https://example.com/Pizza?id=abc', 'https://example.com/piza?id=AbC'];
  for (const sourceUrl of urls) await service().recipe('Cheese pizza', { sourceUrl });
  for (const sourceUrl of urls) {
    const result = await service().recipe(' CHEESE   PIZZA ', { sourceUrl, beforeGenerate: () => { throw Error('cache hit must not consume paid quota'); } });
    assert.equal(result.recipe.sources[0].url, sourceUrl);
  }
  await service().recipe('Pineapple pizza', { sourceUrl: urls[0] });
  assert.equal(calls.length, urls.length + 1);
  assert.deepEqual(calls.map(call => call.sourceUrl), [...urls, urls[0]]);
});

test('bounded memory refreshes durable validation and cannot preserve newly corrupt data indefinitely', async t => {
  const f = fixture(t); let calls = 0;
  const cache = createRecipeCache(f), generate = async () => { calls++; return guide(); };
  await cache.getOrCreate('bounded memory meal', generate);
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET recipe_json = ?').run('{broken');
  f.advance(301);
  await cache.getOrCreate('bounded memory meal', generate);
  assert.equal(calls, 2);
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
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET expires_at = -1').run();
  await createRecipeCache(f).getOrCreate('bean dinner', generate);
  assert.equal(calls, 5);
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
  assert.equal(f.sqlite.prepare('SELECT recipe_json FROM mobile_recipe_cache').get().recipe_json, null);
  const invalid = guide(); invalid.recipe.steps.find(step => step.safety).safety = null;
  await assert.rejects(createRecipeCache(f).getOrCreate('meal', async () => invalid));
  assert.equal(f.sqlite.prepare('SELECT recipe_json FROM mobile_recipe_cache').get().recipe_json, null);
  await createRecipeCache(f).getOrCreate('meal', async () => { calls++; return guide(); });
  assert.equal(calls, 2);
});

test('saving another guide removes only abandoned empty leases and retains valid persistent guides', async t => {
  const f = fixture(t);
  await createRecipeCache(f).getOrCreate('saved guide', async () => guide());
  await assert.rejects(createRecipeCache(f).getOrCreate('abandoned guide', async () => { throw Error('provider failed'); }));
  f.advance(365 * 86400);
  await createRecipeCache(f).getOrCreate('second saved guide', async () => guide());
  const rows = f.sqlite.prepare('SELECT recipe_json, expires_at FROM mobile_recipe_cache').all();
  assert.equal(rows.length, 2); assert.ok(rows.every(row => row.recipe_json && row.expires_at === 0));
  await createRecipeCache(f).getOrCreate('saved guide', () => { throw Error('must not regenerate'); });
});

test('a legacy promotion write failure preserves and serves the validated recipe', async t => {
  const f = fixture(t);
  await createRecipeCache(f).getOrCreate('legacy storage outage', async () => guide());
  f.sqlite.prepare('UPDATE mobile_recipe_cache SET expires_at = 1').run();
  const db = { prepare(sql) {
    if (/UPDATE mobile_recipe_cache SET expires_at = 0/.test(sql)) return { bind() { return { async run() { throw Error('storage down'); } }; } };
    return f.db.prepare(sql);
  } };
  const result = await createRecipeCache({ ...f, db }).getOrCreate('legacy storage outage', () => { throw Error('must not regenerate'); });
  assert.equal(result.cached, true);
  assert.ok(f.sqlite.prepare('SELECT recipe_json FROM mobile_recipe_cache').get().recipe_json);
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
