import test from 'node:test';
import assert from 'node:assert/strict';
import { createTigerCache } from './tiger-data.mjs';
import { validateCachedRecipe } from './recipe-cache.mjs';
import { getReusableRecipe } from './recipe-library.mjs';

const config = { TIGER_BRIDGE_URL: 'https://bridge.example', TIGER_BRIDGE_TOKEN: 'a'.repeat(48) };
const key = 'b'.repeat(64);
const json = value => Response.json(value);

test('Tiger adapter is inactive without valid HTTPS config and never transmits queries', async () => {
  let calls = 0;
  for (const bad of [{}, { ...config, TIGER_BRIDGE_URL: 'http://bridge.example' }, { ...config, TIGER_BRIDGE_URL: 'https://user:password@bridge.example' }, { ...config, TIGER_BRIDGE_TOKEN: 'short' }]) {
    const cache = createTigerCache({ config: bad, validate: validateCachedRecipe, fetchImpl: async () => { calls++; } });
    assert.equal(cache.enabled, false);
    assert.equal(await cache.lookup(key), null);
    assert.equal(await cache.store(key, getReusableRecipe('taco')), false);
  }
  const cache = createTigerCache({ config, validate: validateCachedRecipe, fetchImpl: async () => { calls++; } });
  assert.equal(await cache.lookup('taco with personal request'), null);
  assert.equal(calls, 0);
});

test('Tiger adapter uses narrow authenticated routes and revalidates shared recipes', async () => {
  const value = validateCachedRecipe(getReusableRecipe('taco')), calls = [];
  const cache = createTigerCache({ config, validate: validateCachedRecipe, fetchImpl: async (url, options) => {
    calls.push({ url, options });
    return json(url.endsWith('lookup') ? { value } : { stored: true });
  } });
  assert.equal((await cache.lookup(key)).recipe.id, value.recipe.id);
  assert.equal(await cache.store(key, { ...value, userId: 'not stored' }), true);
  assert.equal(calls[0].url, 'https://bridge.example/v1/cache/lookup');
  assert.deepEqual(JSON.parse(calls[0].options.body), { key });
  assert.equal(calls[0].options.headers.Authorization, `Bearer ${config.TIGER_BRIDGE_TOKEN}`);
  assert.equal(calls[0].options.redirect, 'manual');
  assert.equal(calls[1].options.method, 'PUT');
  assert.ok(!calls[1].options.body.includes('not stored'));
});

test('Tiger failures open a temporary circuit and allow D1 fallback', async () => {
  let time = 0, calls = 0;
  const cache = createTigerCache({ config, validate: validateCachedRecipe, now: () => time, fetchImpl: async () => { calls++; throw Error('offline'); } });
  assert.equal(await cache.lookup(key), null);
  assert.equal(await cache.store(key, getReusableRecipe('taco')), false);
  assert.equal(await cache.lookup(key), null);
  assert.equal(calls, 2);
  time += 30_001;
  assert.equal(await cache.lookup(key), null);
  assert.equal(calls, 3);
});

test('Tiger deadline also bounds a transport that ignores AbortSignal', async () => {
  const cache = createTigerCache({ config, validate: validateCachedRecipe, timeoutMs: 50, fetchImpl: () => new Promise(() => {}) });
  const start = Date.now();
  assert.equal(await cache.lookup(key), null);
  assert.ok(Date.now() - start < 1000);
});

test('Tiger rejects oversized, corrupted and unsafe stored results', async () => {
  for (const response of [
    () => new Response('x'.repeat(220_001), { headers: { 'Content-Type': 'application/json' } }),
    () => new Response('{not json', { headers: { 'Content-Type': 'application/json' } }),
    () => json({ value: { provider: 'gemini', recipe: { title: 'unsafe' } } }),
    () => new Response('redirect', { status: 302 }),
  ]) {
    const cache = createTigerCache({ config, validate: validateCachedRecipe, fetchImpl: async () => response() });
    assert.equal(await cache.lookup(key), null);
  }
});

test('Tiger image metadata uses exact recipe key and rejects mismatched image responses', async () => {
  const image = { id: 'dish', kind: 'dish', name: 'Taco', mediaType: 'illustration', url: 'https://assets.example/taco.png', creator: 'Kind Kitchen', provenance: 'AI-generated dish example.' };
  const calls = [];
  const cache = createTigerCache({ config, validate: validateCachedRecipe, fetchImpl: async (url, options) => {
    calls.push(JSON.parse(options.body));
    return json(url.endsWith('lookup') ? { image } : { stored: true });
  } });
  assert.equal(await cache.storeImage(key, image), true);
  assert.deepEqual(await cache.lookupImage(key, 'dish'), image);
  assert.deepEqual(calls[1], { key, id: 'dish' });
  assert.equal(await cache.lookupImage(key, 'ingredient-1'), null);
});
