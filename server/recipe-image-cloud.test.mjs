import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createCloudApi } from './cloud.mjs';
import { getReusableRecipe } from './recipe-library.mjs';
import { RecipeImageError } from './recipe-image.mjs';

const directory = new URL('../drizzle/', import.meta.url);
const schema = readdirSync(directory).filter(name => name.endsWith('.sql')).sort().map(name => readFileSync(new URL(name, directory), 'utf8')).join('\n');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');
const credits = { sourceUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg', creator: 'Example photographer', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };
const recipe = () => getReusableRecipe('taco').recipe;
const photo = () => ({ bytes: png, mimeType: 'image/png', generated: false, provider: 'commons', ...credits });
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

function fixture(t, overrides = {}, options = {}) {
  const sqlite = new DatabaseSync(':memory:'); sqlite.exec(schema); t.after(() => sqlite.close());
  const db = { prepare(sql) { return { bind(...args) { return {
    async first() { return sqlite.prepare(sql).get(...args) || null; },
    async run() { return sqlite.prepare(sql).run(...args); },
    async all() { return { results: sqlite.prepare(sql).all(...args) }; },
  }; } }; } };
  const files = new Map();
  const bucket = {
    async head(key) { const item = files.get(key); return item ? { ...item } : null; },
    async get(key) { const item = files.get(key); return item ? { ...item, body: new Response(item.bytes).body } : null; },
    async put(key, bytes, settings) {
      if (settings.onlyIf.get('If-None-Match') === '*' && files.has(key)) return null;
      const item = { key, bytes: Buffer.from(bytes), size: bytes.byteLength, httpMetadata: settings.httpMetadata, customMetadata: settings.customMetadata, httpEtag: '"test-image"' };
      files.set(key, item); return item;
    },
  };
  const config = { MOBILE_DB: db, BUCKET: bucket, MOBILE_SESSION_SECRET: 'test-only-image-session-secret-32-characters', ...overrides };
  let calls = 0;
  const make = () => createCloudApi({
    config, now: () => 1800000000000,
    fetchImpl: options.fetchImpl || (() => { throw Error('No external call permitted in this test'); }),
    generateImage: async (...args) => { calls++; return options.generateImage ? options.generateImage(...args) : photo(); },
  });
  let handle = make();
  const call = (action, body, token, method) => handle(new Request(`https://kitchen.example/api/mobile/${action}`, {
    method: method || (body === undefined ? 'GET' : 'POST'),
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  }));
  return { call, config, sqlite, files, calls: () => calls, resetWorker: () => { handle = make(); }, session: async () => (await (await call('session', {})).json()).token };
}

test('authenticated photo lookup returns attributed immutable bytes; other installations and workers reuse freely', async t => {
  const f = fixture(t), token = await f.session();
  assert.equal((await f.call('recipe-image', { recipe: recipe() })).status, 401);
  const response = await f.call('recipe-image', { recipe: recipe() }, token);
  assert.equal(response.status, 200); const value = await response.json();
  assert.equal(value.generated, false); assert.equal(value.provider, 'commons'); assert.equal(value.cached, false);
  assert.equal(value.creator, credits.creator); assert.equal(value.licenseUrl, credits.licenseUrl);
  assert.match(value.url, /^https:\/\/kitchen\.example\/api\/mobile\/dish-image\?key=[a-f0-9]{64}$/);
  const bytes = await f.call(`dish-image?key=${value.key}`);
  assert.equal(bytes.status, 200); assert.equal(bytes.headers.get('content-type'), 'image/png');
  assert.equal(bytes.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(bytes.headers.get('x-content-type-options'), 'nosniff'); assert.equal(bytes.headers.get('etag'), '"test-image"');
  assert.deepEqual(Buffer.from(await bytes.arrayBuffer()), png);
  const quota = f.sqlite.prepare("SELECT SUM(count) AS total FROM mobile_usage WHERE key LIKE 'image:%'").get().total;
  f.resetWorker(); const second = await f.session();
  const reused = await (await f.call('recipe-image', { recipe: recipe() }, second)).json();
  assert.equal(reused.cached, true); assert.equal(reused.key, value.key); assert.equal(f.calls(), 1);
  assert.equal(f.sqlite.prepare("SELECT SUM(count) AS total FROM mobile_usage WHERE key LIKE 'image:%'").get().total, quota);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS count FROM mobile_usage WHERE key LIKE 'recipe:%'").get().count, 0);
  assert.deepEqual(await (await f.call('history', undefined, token)).json(), { items: [] });
});

test('invalid, oversized and unsupported photo requests never reach a provider', async t => {
  const f = fixture(t), token = await f.session();
  for (const invalid of [{}, { title: 'invented', instructions: 'unsafe data' }, { ...recipe(), steps: [] }]) {
    const response = await f.call('recipe-image', { recipe: invalid }, token);
    assert.equal(response.status, 400); assert.equal((await response.json()).code, 'RECIPE_IMAGE_INVALID_RECIPE');
  }
  assert.equal((await f.call('recipe-image', JSON.stringify({ padding: 'x'.repeat(200001) }), token)).status, 413);
  assert.equal((await f.call('recipe-image', undefined, token)).status, 405);
  assert.equal((await f.call('dish-image?key=' + 'a'.repeat(64), {}, token)).status, 405);
  assert.equal((await f.call('dish-image?key=../private')).status, 400);
  assert.equal((await f.call('dish-image?key=' + 'a'.repeat(64))).status, 404);
  assert.equal(f.calls(), 0);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS count FROM mobile_usage WHERE key LIKE 'image:%'").get().count, 0);
});

test('image quotas have explicit retry times while cached images and recipe budgets stay available', async t => {
  const f = fixture(t, { MOBILE_IMAGE_DAILY_LIMIT: '1' }), token = await f.session();
  const first = await f.call('recipe-image', { recipe: recipe() }, token); assert.equal(first.status, 200);
  const changed = { ...recipe(), title: 'Black bean taco variant' };
  const blocked = await f.call('recipe-image', { recipe: changed }, token);
  assert.equal(blocked.status, 429); const body = await blocked.json();
  assert.equal(body.code, 'IMAGE_SERVICE_LIMIT'); assert.ok(body.retryAfter > 0);
  assert.equal(blocked.headers.get('retry-after'), String(body.retryAfter));
  assert.equal((await f.call('recipe-image', { recipe: recipe() }, token)).status, 200);
  assert.equal(f.calls(), 1);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS count FROM mobile_usage WHERE key LIKE 'recipe:%'").get().count, 0);
});

test('Commons has a free allowance above paid generation and remains usable with paid APIs disabled', async t => {
  const f = fixture(t, { MOBILE_PAID_API_DISABLED: 'true' }), token = await f.session();
  for (let index = 0; index < 7; index++) {
    assert.equal((await f.call('recipe-image', { recipe: { ...recipe(), title: `Black bean taco ${index}` } }, token)).status, 200);
  }
  assert.equal(f.calls(), 7);
  f.config.RECIPE_IMAGE_PROVIDER = 'gemini'; f.config.GEMINI_API_KEY = 'test-only-provider-key';
  const disabled = await f.call('recipe-image', { recipe: { ...recipe(), title: 'New taco' } }, token);
  assert.equal(disabled.status, 503); assert.equal((await disabled.json()).code, 'RECIPE_IMAGE_UNAVAILABLE');
  assert.equal(f.calls(), 7);
  assert.equal((await f.call('recipe-image', { recipe: { ...recipe(), title: 'Black bean taco 0' } }, token)).status, 200);
});

test('concurrent HTTP callers get pending and do not duplicate a picture search', async t => {
  const start = deferred(), finish = deferred();
  const f = fixture(t, {}, { generateImage: async () => { start.resolve(); await finish.promise; return photo(); } });
  const token = await f.session();
  const owner = f.call('recipe-image', { recipe: recipe() }, token); await start.promise;
  f.resetWorker(); const pending = await f.call('recipe-image', { recipe: recipe() }, token);
  assert.equal(pending.status, 202); assert.equal(pending.headers.get('retry-after'), '3');
  assert.equal((await pending.json()).status, 'pending'); assert.equal(f.calls(), 1);
  finish.resolve(); assert.equal((await owner).status, 200);
});

test('provider error details are private and repeated failures use durable cooldowns', async t => {
  const f = fixture(t, {}, { generateImage: async () => { throw new RecipeImageError(429, 'RECIPE_IMAGE_RATE_LIMIT', 'provider-private-fixture', 80); } });
  const token = await f.session();
  for (let index = 0; index < 2; index++) {
    const response = await f.call('recipe-image', { recipe: recipe() }, token);
    assert.equal(response.status, 429); const value = await response.json();
    assert.equal(value.code, 'RECIPE_IMAGE_RATE_LIMIT'); assert.equal(value.retryAfter, 80);
    assert.equal(response.headers.get('retry-after'), '80'); assert.ok(!JSON.stringify(value).includes('provider-private'));
    f.resetWorker();
  }
  assert.equal(f.calls(), 1);
});

test('configured Tiger mirrors attribution only and delivery survives a bridge outage', async t => {
  const requests = []; let bridgeHealthy = true;
  const f = fixture(t, { TIGER_BRIDGE_URL: 'https://bridge.example', TIGER_BRIDGE_TOKEN: 'a'.repeat(40) }, {
    fetchImpl: async (url, init) => {
      requests.push({ url, payload: JSON.parse(init.body), method: init.method });
      if (!bridgeHealthy) throw Error('private bridge failure');
      return Response.json({ stored: true });
    },
  });
  const token = await f.session();
  const response = await f.call('recipe-image', { recipe: recipe() }, token);
  assert.equal(response.status, 200); const value = await response.json();
  assert.equal(requests.length, 1); assert.equal(requests[0].url, 'https://bridge.example/v1/images');
  assert.equal(requests[0].method, 'PUT'); assert.equal(requests[0].payload.key, value.key);
  assert.deepEqual(requests[0].payload.image, { id: 'dish', kind: 'dish', name: recipe().title, url: value.url, mediaType: 'photo', creator: credits.creator, sourceUrl: credits.sourceUrl, license: credits.license, licenseUrl: credits.licenseUrl });
  assert.ok(!JSON.stringify(requests).includes(token)); assert.ok(!JSON.stringify(requests).includes('instructions'));
  bridgeHealthy = false;
  assert.equal((await f.call('recipe-image', { recipe: recipe() }, token)).status, 200);
  assert.equal(f.calls(), 1);
});
