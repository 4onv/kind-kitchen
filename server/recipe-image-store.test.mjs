import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createRecipeImageStore } from './recipe-image-store.mjs';
import { RecipeImageError, recipeImageKey } from './recipe-image.mjs';
import { getReusableRecipe } from './recipe-library.mjs';

const migrations = new URL('../drizzle/', import.meta.url);
const schema = readdirSync(migrations).filter(name => name.endsWith('.sql')).sort().map(name => readFileSync(new URL(name, migrations), 'utf8')).join('\n');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=', 'base64');
const credits = { sourceUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg', creator: 'Example photographer', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };
const photo = recipe => ({ key: recipeImageKey(recipe), bytes: png, mimeType: 'image/png', generated: false, provider: 'commons', ...credits });
const recipe = () => getReusableRecipe('taco').recipe;
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
function fixture(t) {
  const sqlite = new DatabaseSync(':memory:'); sqlite.exec(schema); t.after(() => sqlite.close());
  const db = { prepare(sql) { return { bind(...args) { return {
    async first() { return sqlite.prepare(sql).get(...args) || null; }, async run() { return sqlite.prepare(sql).run(...args); },
  }; } }; } };
  const files = new Map();
  const bucket = {
    async head(key) { const item = files.get(key); return item ? { ...item, body: undefined } : null; },
    async get(key) { const item = files.get(key); return item ? { ...item, body: new Response(item.bytes).body } : null; },
    async put(key, bytes, options) {
      if (options.onlyIf.get('If-None-Match') === '*' && files.has(key)) return null;
      const item = { key, bytes: Buffer.from(bytes), size: bytes.byteLength, httpMetadata: structuredClone(options.httpMetadata), customMetadata: structuredClone(options.customMetadata), httpEtag: '"fixture-etag"' };
      files.set(key, item); return item;
    },
  };
  let time = 1800000000000;
  return { db, bucket, sqlite, files, now: () => time, advance: seconds => { time += seconds * 1000; }, config: {} };
}

test('different workers reuse stored photographs with complete attribution and no new admission', async t => {
  const f = fixture(t); let calls = 0, admissions = 0;
  const generateImage = async input => { calls++; return photo(input); };
  const first = await createRecipeImageStore({ ...f, generateImage }).getOrCreate(recipe(), { beforeGenerate: () => { admissions++; } });
  assert.equal(first.cached, false); assert.equal(first.generated, false); assert.equal(first.provider, 'commons');
  assert.equal(first.creator, credits.creator);
  const second = await createRecipeImageStore({ ...f, generateImage }).getOrCreate(recipe(), { beforeGenerate: () => { throw Error('cached images need no admission'); } });
  assert.equal(second.cached, true); assert.equal(calls, 1); assert.equal(admissions, 1);
  assert.equal(second.sourceUrl, credits.sourceUrl); assert.equal(second.licenseUrl, credits.licenseUrl);
  const image = await createRecipeImageStore({ ...f, generateImage }).getImage(first.key);
  assert.deepEqual(Buffer.from(await new Response(image.body).arrayBuffer()), png);
  assert.equal(f.sqlite.prepare('SELECT lease_until FROM mobile_recipe_images').get().lease_until, 0);
});

test('a concurrent request gets pending immediately while one worker fetches the picture', async t => {
  const f = fixture(t), started = deferred(), finish = deferred(); let calls = 0;
  const generateImage = async input => { calls++; started.resolve(); await finish.promise; return photo(input); };
  const first = createRecipeImageStore({ ...f, generateImage }).getOrCreate(recipe());
  await started.promise;
  const second = await createRecipeImageStore({ ...f, generateImage }).getOrCreate(recipe());
  assert.deepEqual(second, { status: 'pending', key: recipeImageKey(recipe()), retryAfter: 3 });
  assert.equal(calls, 1); finish.resolve(); await first;
});

test('provider failures persist a safe cooldown across workers, without another request', async t => {
  const f = fixture(t); let calls = 0, admissions = 0;
  const generateImage = async () => { calls++; throw new RecipeImageError(429, 'RECIPE_IMAGE_RATE_LIMIT', 'private provider response fixture-token', 120); };
  const options = { beforeGenerate: () => { admissions++; } };
  await assert.rejects(createRecipeImageStore({ ...f, generateImage }).getOrCreate(recipe(), options), error => error.status === 429 && error.retryAfter === 120 && !error.message.includes('fixture-token'));
  f.advance(20);
  await assert.rejects(createRecipeImageStore({ ...f, generateImage }).getOrCreate(recipe(), options), error => error.status === 429 && error.retryAfter === 100);
  assert.equal(calls, 1); assert.equal(admissions, 1);
  assert.ok(!f.sqlite.prepare('SELECT error_message FROM mobile_recipe_images').get().error_message.includes('fixture-token'));
  assert.equal(f.files.size, 0); f.advance(101);
  await createRecipeImageStore({ ...f, generateImage: async input => { calls++; return photo(input); } }).getOrCreate(recipe(), options);
  assert.equal(calls, 2);
});

test('a missing photograph is explicit and cached as a bounded no-result cooldown', async t => {
  const f = fixture(t); let calls = 0;
  const generateImage = async () => { calls++; const error = Error('private external message'); error.code = 'RECIPE_PHOTO_UNAVAILABLE'; throw error; };
  for (let index = 0; index < 2; index++) await assert.rejects(createRecipeImageStore({ ...f, generateImage }).getOrCreate(recipe()), error => error.status === 404 && error.code === 'RECIPE_PHOTO_UNAVAILABLE');
  assert.equal(calls, 1); assert.equal(f.files.size, 0);
});

test('per-user admission failure releases the lease without blocking another user', async t => {
  const f = fixture(t); let calls = 0;
  const generateImage = async input => { calls++; return photo(input); };
  const store = createRecipeImageStore({ ...f, generateImage });
  await assert.rejects(store.getOrCreate(recipe(), { beforeGenerate: () => { throw Error('device quota'); } }));
  const row = f.sqlite.prepare('SELECT retry_at, lease_until FROM mobile_recipe_images').get();
  assert.equal(row.retry_at, 0); assert.equal(row.lease_until, 0); assert.equal(calls, 0);
  await store.getOrCreate(recipe()); assert.equal(calls, 1);
});

test('an interrupted old worker cannot overwrite a newer picture after its lease expires', async t => {
  const f = fixture(t), started = deferred(), finish = deferred();
  const old = createRecipeImageStore({ ...f, generateImage: async input => { started.resolve(); await finish.promise; return { ...photo(input), creator: 'Old worker' }; } }).getOrCreate(recipe());
  await started.promise; f.advance(51);
  const current = await createRecipeImageStore({ ...f, generateImage: async input => ({ ...photo(input), creator: 'New worker' }) }).getOrCreate(recipe());
  finish.resolve(); const late = await old;
  assert.equal(current.creator, 'New worker'); assert.equal(late.creator, 'New worker'); assert.equal(late.cached, true);
});

test('a file uploaded before a D1 metadata outage remains reusable and publicly readable', async t => {
  const f = fixture(t); const db = { prepare(sql) {
    if (/SET object_key = \?1/.test(sql)) return { bind() { return { async run() { throw Error('storage interrupted'); } }; } };
    return f.db.prepare(sql);
  } };
  const first = await createRecipeImageStore({ ...f, db, generateImage: async input => photo(input) }).getOrCreate(recipe());
  const hit = await createRecipeImageStore({ ...f, generateImage: () => { throw Error('must reuse'); } }).getOrCreate(recipe());
  assert.equal(hit.cached, true); assert.equal(hit.key, first.key);
  assert.equal((await createRecipeImageStore(f).getImage(hit.key)).mimeType, 'image/png');
});

test('missing or untrusted stored objects never become public HTML or unlabeled photos', async t => {
  const f = fixture(t), store = createRecipeImageStore({ ...f, generateImage: async input => photo(input) });
  assert.equal(await store.getImage('a'.repeat(64)), null);
  await assert.rejects(store.getImage('../../private'), error => error.status === 400);
  const first = await store.getOrCreate(recipe()), file = f.files.get(`dish-images/${first.key}`);
  file.httpMetadata.contentType = 'text/html'; assert.equal(await store.getImage(first.key), null);
  file.httpMetadata.contentType = 'image/png'; file.customMetadata.attribution = '{}'; assert.equal(await store.getImage(first.key), null);
  await assert.rejects(store.getOrCreate(recipe()), error => error.code === 'RECIPE_IMAGE_STORAGE_UNAVAILABLE');
  f.files.delete(`dish-images/${first.key}`);
  const recovered = await store.getOrCreate(recipe()); assert.equal(recovered.cached, false);
});
