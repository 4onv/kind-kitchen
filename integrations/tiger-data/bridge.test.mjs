import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createBridge, createRepository, MAX_BODY } from './bridge.mjs';
import { postgresConfig } from './config.mjs';
import { getReusableRecipe } from '../../server/recipe-library.mjs';
import { validateCachedRecipe } from '../../server/recipe-cache.mjs';
import { validateImageMetadata } from './image-metadata.mjs';

const token = 'test-token-not-a-secret-'.repeat(3), key = 'a'.repeat(64);
async function fixture(t) {
  const values = new Map(), images = new Map(), calls = [];
  const repository = {
    async ready() { calls.push('ready'); },
    async stats() { return [{ day: '2026-11-08', hits: '1', misses: '0', stores: '1' }]; },
    async lookup(key) { calls.push('lookup'); return values.get(key) ?? null; },
    async store(key, value) { calls.push('store'); values.set(key, value); },
    async lookupImage(key, id) { return images.get(key + ':' + id) ?? null; },
    async storeImage(key, image) { images.set(key + ':' + image.id, image); },
  };
  const server = createServer(createBridge({ token, repository }));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}`;
  const call = (path, body, method = 'POST', authorized = true) => fetch(url + path, { method, headers: { 'content-type': 'application/json', ...(authorized ? { authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  return { call, values, calls, repository };
}

test('bridge health is liveness only; DB readiness and data require the secret', async t => {
  const f = await fixture(t);
  assert.deepEqual(await (await f.call('/health', undefined, 'GET', false)).json(), { ok: true, service: 'kind-kitchen-tiger-bridge', databaseChecked: false });
  assert.deepEqual(f.calls, []);
  assert.equal((await f.call('/ready', undefined, 'GET', false)).status, 401);
  assert.equal((await f.call('/v1/cache/lookup', { key }, 'POST', false)).status, 401);
  assert.deepEqual(f.calls, []);
  assert.deepEqual(await (await f.call('/ready', undefined, 'GET')).json(), { ok: true, databaseChecked: true });
  assert.deepEqual(f.calls, ['ready']);
});

test('bridge stores only validated envelopes and rejects raw histories, bad keys and unsafe plans', async t => {
  const f = await fixture(t), value = validateCachedRecipe(getReusableRecipe('taco'));
  assert.equal((await f.call('/v1/cache', { key, value }, 'PUT')).status, 200);
  const retrieved = await (await f.call('/v1/cache/lookup', { key })).json();
  assert.equal(retrieved.value.recipe.id, value.recipe.id);
  assert.equal(retrieved.value.cached, true);
  for (const body of [{ key: 'taco' }, { key: [key] }, { key, query: 'my private search' }, { key, userId: 'someone' }]) assert.equal((await f.call('/v1/cache/lookup', body)).status, 400);
  assert.equal((await f.call('/v1/cache', { key, value: { recipe: {} } }, 'PUT')).status, 422);
  assert.equal((await f.call('/sql', { sql: 'SELECT *' })).status, 404);
  assert.equal((await f.call('/v1/cache', { key, value, padding: 'x'.repeat(MAX_BODY) }, 'PUT')).status, 413);
  f.values.set(key, { recipe: {}, provider: 'gemini' });
  assert.deepEqual(await (await f.call('/v1/cache/lookup', { key })).json(), { value: null });
});

test('bridge errors do not reveal database secrets or SQL', async t => {
  const f = await fixture(t);
  f.repository.lookup = async () => { throw Error('postgres://private:password@host SELECT secret'); };
  const response = await f.call('/v1/cache/lookup', { key });
  assert.equal(response.status, 503);
  assert.equal(await response.text(), '{"error":"Database temporarily unavailable."}');
  const stats = await (await f.call('/v1/stats', undefined, 'GET')).json();
  assert.deepEqual(Object.keys(stats.days[0]), ['day', 'hits', 'misses', 'stores']);
});

test('PostgreSQL repository uses fixed SQL with bound keys and payloads', async () => {
  const calls = [];
  const pool = { async query(sql, values) { calls.push({ sql, values }); return { rows: sql.startsWith('SELECT payload') ? [{ payload: { safe: true } }] : [] }; } };
  const repo = createRepository(pool), payload = { title: "Chef's lunch'); DROP TABLE recipes; --" };
  await repo.store(key, payload);
  assert.ok(calls[0].sql.includes('VALUES ($1, $2::jsonb)'));
  assert.deepEqual(calls[0].values, [key, JSON.stringify(payload)]);
  assert.ok(!calls[0].sql.includes(payload.title));
  assert.deepEqual(await repo.lookup(key), { safe: true });
  assert.deepEqual(calls[2].values, [key]);
  assert.ok(calls.filter(call => call.sql.includes('cache_stats')).every(call => !call.values.includes(key)));
});

test('database config keeps TLS verification and finite pool/query bounds', () => {
  const config = postgresConfig({ TIGER_DATABASE_URL: 'postgresql://role:password@db.example:5432/tsdb?sslmode=require&sslrootcert=wrong' }, 'trusted-ca');
  assert.equal(config.ssl.rejectUnauthorized, true);
  assert.equal(config.ssl.ca, 'trusted-ca');
  assert.equal(config.enableChannelBinding, true);
  assert.ok(!config.connectionString.includes('sslmode'));
  assert.ok(!config.connectionString.includes('sslrootcert'));
  assert.equal(config.max, 4);
  assert.ok(config.connectionTimeoutMillis > 0 && config.statement_timeout > 0);
  assert.throws(() => postgresConfig({ TIGER_DATABASE_URL: 'https://example.org' }));
});

test('the encrypted demo exception is explicit, Tiger-only, and cannot turn TLS off through URL options', () => {
  const uri = 'postgresql://role:password@demo.region.tsdb.cloud.timescale.com:39877/tsdb';
  const strict = postgresConfig({ TIGER_DATABASE_URL: uri });
  assert.equal(strict.ssl.rejectUnauthorized, true, 'Tiger hosts do not implicitly enable the exception');
  const demo = postgresConfig({ TIGER_DATABASE_URL: uri + '?ssl=0&sslmode=disable&sslrootcert=wrong&sslnegotiation=direct', TIGER_TLS_MODE: 'encrypted-demo' }, 'unused-demo-ca');
  assert.deepEqual(demo.ssl, { rejectUnauthorized: false }, 'an SSL object always enables encryption');
  assert.equal(demo.enableChannelBinding, true);
  assert.equal(new URL(demo.connectionString).search, '');
  assert.equal(new URL(demo.connectionString).hostname, 'demo.region.tsdb.cloud.timescale.com');
  assert.equal(new URL(demo.connectionString).port, '39877');
  for (const mode of ['', 'disable', 'false', 'require', 'VERIFY', ' encrypted-demo', null, false]) {
    assert.throws(() => postgresConfig({ TIGER_DATABASE_URL: uri, TIGER_TLS_MODE: mode }), /TIGER_TLS_MODE/);
  }
  for (const host of ['db.example', 'localhost', '127.0.0.1', 'tsdb.cloud.timescale.com', 'demo.tsdb.cloud.timescale.com.evil.example', 'demo-tsdb.cloud.timescale.com', '-demo.tsdb.cloud.timescale.com']) {
    assert.throws(() => postgresConfig({ TIGER_DATABASE_URL: `postgresql://role:password@${host}:39877/tsdb`, TIGER_TLS_MODE: 'encrypted-demo' }), /Tiger database host/);
  }
  for (const query of ['host=evil.example', 'host=%2Ftmp', 'hostaddr=127.0.0.1', 'port=1234', 'HOST=evil.example']) {
    assert.throws(() => postgresConfig({ TIGER_DATABASE_URL: uri + '?' + query, TIGER_TLS_MODE: 'encrypted-demo' }), /overrides/);
  }
});

test('image catalogue requires exact recipe context, public URLs and honest attribution', async t => {
  const f = await fixture(t);
  const image = { id: 'ingredient-mayonnaise', kind: 'ingredient', name: 'Prepared mayonnaise', url: 'https://assets.example/mayonnaise.jpg', mediaType: 'illustration', creator: 'Kind Kitchen', provenance: 'AI-generated ingredient illustration; not a quantity guide.' };
  assert.equal((await f.call('/v1/images', { key, image }, 'PUT')).status, 200);
  assert.deepEqual(await (await f.call('/v1/images/lookup', { key, id: image.id })).json(), { image });
  assert.deepEqual(await (await f.call('/v1/images/lookup', { key: 'c'.repeat(64), id: image.id })).json(), { image: null });
  assert.equal((await f.call('/v1/images', { key, image: { ...image, mediaType: 'photo' } }, 'PUT')).status, 422);
  for (const bad of [
    { ...image, url: 'data:image/png;base64,abc' },
    { ...image, url: 'https://assets.example/a?token=secret' },
    { ...image, userId: 'private' },
    { ...image, provenance: '' },
  ]) assert.throws(() => validateImageMetadata(bad));
  assert.equal((await f.call('/v1/images/lookup', { key, id: "x' OR true" })).status, 400);
  const publicImage = { ...image, url: 'https://kitchen.example/api/mobile/dish-image?key=' + key, creator: 'a'.repeat(300) };
  assert.equal(validateImageMetadata(publicImage).url, publicImage.url);
  assert.throws(() => validateImageMetadata({ ...image, url: 'https://kitchen.example/api/mobile/dish-image?key=secret' }));
  assert.throws(() => validateImageMetadata({ ...image, url: publicImage.url + '&token=secret' }));
  assert.throws(() => validateImageMetadata({ ...image, url: 'https://kitchen.example/other?key=' + key }));
});
