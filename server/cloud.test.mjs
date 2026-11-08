import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createCloudApi } from './cloud.mjs';
import { createServices } from './services.mjs';
import { validateRecipePlan } from './recipe-plan.mjs';
import records from './recipe-library.json' with { type: 'json' };

const migrations = new URL('../drizzle/', import.meta.url);
const schema = readdirSync(migrations).filter(name => name.endsWith('.sql')).sort().map(name => readFileSync(new URL(name, migrations), 'utf8')).join('\n');
const secret = 'test-session-secret-not-a-real-deployment-key';
const unpack = token => JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());

function fixture(t, overrides = {}) {
  const sqlite = new DatabaseSync(':memory:'); sqlite.exec(schema); t.after(() => sqlite.close());
  const db = { prepare(sql) { return { bind(...args) { return {
    async first() { return sqlite.prepare(sql).get(...args) || null; },
    async run() { return sqlite.prepare(sql).run(...args); },
    async all() { return { results: sqlite.prepare(sql).all(...args) }; },
  }; } }; } };
  let time = 1800000000000, recipeCalls = 0, narrationCalls = 0, voiceCalls = 0;
  const services = {
    recipe: undefined,
    async narrate(text, slow, { beforeGenerate } = {}) { await beforeGenerate?.(); narrationCalls++; assert.equal(slow, true); return new Uint8Array([73, 68, 51]); },
    async voiceCommand() { voiceCalls++; return { transcript: 'next step', provider: 'gemini' }; },
  };
  const config = { MOBILE_DB: db, MOBILE_SESSION_SECRET: secret, GEMINI_API_KEY: 'test-private-gemini', ELEVENLABS_API_KEY: 'test-private-eleven', ELEVENLABS_VOICE_ID: 'test-voice', ...overrides };
  const create = () => {
    const real = createServices({ catalog: [], config, now: () => time, generateRecipe: async query => {
      recipeCalls++; return { recipe: validateRecipePlan({ ...structuredClone(records[0].recipe), title: query }), provider: 'gemini', message: 'Fixture' };
    } });
    services.recipe = real.recipe;
    return createCloudApi({ config, services, now: () => time });
  };
  let handler = create();
  const call = (action, body, token, extras = {}) => {
    const request = new Request(`https://kitchen.example/api/mobile/${action}`, {
      method: extras.method || (body === undefined ? 'GET' : 'POST'),
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extras.headers },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    });
    if (extras.cloudflare) Object.defineProperty(request, 'cf', { value: { colo: 'TEST' } });
    return handler(request);
  };
  return { call, config, services, sqlite, resetWorker: () => { handler = create(); }, advance: seconds => { time += seconds * 1000; }, counts: () => ({ recipeCalls, narrationCalls, voiceCalls }) };
}

test('slow history storage cannot hold an already validated cooking guide', { timeout: 6000 }, async t => {
  const f = fixture(t);
  const issued = await (await f.call('session', {})).json();
  const prepare = f.config.MOBILE_DB.prepare;
  f.config.MOBILE_DB.prepare = sql => /INSERT INTO mobile_search_history/.test(sql)
    ? { bind() { return { run: () => new Promise(() => {}) }; } }
    : prepare(sql);
  const response = await f.call('recipe', { query: 'taco' }, issued.token);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(body.recipe.steps.length > 0);
  assert.equal(body.historySaved, false);
});

test('hosted recipe requests validate and forward the exact source page before paid generation', async t => {
  const f = fixture(t), session = await (await f.call('session', {})).json();
  const calls = [];
  f.services.recipe = async (query, { sourceUrl, beforeGenerate }) => {
    await beforeGenerate();
    calls.push({ query, sourceUrl });
    return { recipe: validateRecipePlan(structuredClone(records[0].recipe), [{ title: 'Your recipe page', url: sourceUrl }]), provider: 'gemini' };
  };
  const query = 'Create a cooking guide from the provided recipe link';
  for (const sourceUrl of [null, 'http://example.com/recipe', 'https://kitchen.internal/recipe', 'https://example.com:8443/recipe']) {
    assert.equal((await f.call('recipe', { query, originalQuery: query, sourceUrl }, session.token)).status, 400);
  }
  assert.equal(calls.length, 0);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS count FROM mobile_usage WHERE key LIKE 'recipe:%'").get().count, 0);
  const response = await f.call('recipe', {
    query, originalQuery: query,
    sourceUrl: ' https://EXAMPLE.com/Recipes/Pizzzaaaa?id=ABC#ingredients ',
  }, session.token);
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [{ query, sourceUrl: 'https://example.com/Recipes/Pizzzaaaa?id=ABC' }]);
  assert.equal((await response.json()).recipe.sources[0].url, calls[0].sourceUrl);
  const history = await (await f.call('history', undefined, session.token)).json();
  assert.equal(history.items.length, 1);
  assert.equal(history.items[0].originalQuery, query);
  assert.ok(!JSON.stringify(history).includes('example.com'), 'Private history stores the search label, not the supplied URL');
  const peer = await (await f.call('session', {})).json();
  assert.deepEqual(await (await f.call('history', undefined, peer.token)).json(), { items: [] });
  assert.equal((await f.call('recipe', { query, originalQuery: 'An unrelated query', sourceUrl: calls[0].sourceUrl }, session.token)).status, 400);
  assert.equal(calls.length, 1);
});

test('anonymous cloud sessions authenticate without a pairing secret and expose no provider keys', async t => {
  const f = fixture(t);
  const issued = await f.call('session', { deviceId: 'client-cannot-choose-this' });
  assert.equal(issued.status, 200); assert.equal(issued.headers.get('cache-control'), 'no-store');
  const session = await issued.json();
  assert.ok(session.token.length < 2048); assert.equal(session.expiresAt, 1800003600000);
  assert.notEqual(unpack(session.token).sub, 'client-cannot-choose-this');
  assert.deepEqual(await (await f.call('connection', undefined, session.token)).json(), { ok: true, recipeSearch: true, naturalVoice: true });
  assert.equal((await f.call('connection')).status, 401);
  assert.equal((await f.call('recipe', { query: 'banana' }, 'invented.token')).status, 401);
  assert.ok(!JSON.stringify(session).includes('test-private'));
});

test('tampered and expired tokens fail; signed renewal preserves the installation and gets a new expiry', async t => {
  const f = fixture(t);
  const initial = await (await f.call('session', {})).json();
  const [payload, signature] = initial.token.split('.');
  const changed = Buffer.from(JSON.stringify({ ...unpack(initial.token), exp: 9999999999 })).toString('base64url');
  assert.equal((await f.call('connection', undefined, `${changed}.${signature}`)).status, 401);
  assert.equal((await f.call('connection', undefined, `${payload}.short`)).status, 401);
  f.advance(3600);
  assert.equal((await f.call('connection', undefined, initial.token)).status, 401);
  const renewed = await (await f.call('session', {}, initial.token)).json();
  assert.equal(unpack(renewed.token).sub, unpack(initial.token).sub);
  assert.notEqual(renewed.token, initial.token);
  assert.equal(renewed.expiresAt, initial.expiresAt + 3600000);
  f.advance(7 * 86400);
  assert.equal((await f.call('session', {}, renewed.token)).status, 401);
});

test('durable device quotas hold across concurrent requests, renewal, and worker replacement', async t => {
  const f = fixture(t), session = await (await f.call('session', {})).json();
  const results = await Promise.all(Array.from({ length: 7 }, (_, i) => f.call('recipe', { query: `soup ${i}` }, session.token)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 200, 200, 200, 200, 200, 429]);
  assert.equal(f.counts().recipeCalls, 6);
  const renewed = await (await f.call('session', {}, session.token)).json();
  f.resetWorker();
  const blocked = await f.call('recipe', { query: 'salad' }, renewed.token);
  assert.equal(blocked.status, 429); assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  const error = await blocked.json();
  assert.equal(error.code, 'RECIPE_DEVICE_LIMIT'); assert.equal(error.retryAfter, Number(blocked.headers.get('retry-after')));
  assert.equal(f.counts().recipeCalls, 6);
  assert.equal((await f.call('recipe', { query: 'SOUP   0' }, renewed.token)).status, 200);
  assert.equal((await f.call('recipe', { query: 'Taco' }, renewed.token)).status, 200);
  assert.equal(f.counts().recipeCalls, 6);
});

test('global paid quota bounds different devices and Cloudflare IPs before provider calls', async t => {
  const f = fixture(t, { MOBILE_RECIPE_DAILY_LIMIT: '2' });
  for (let i = 1; i <= 3; i++) {
    const extras = { cloudflare: true, headers: { 'cf-connecting-ip': `192.0.2.${i}` } };
    const session = await (await f.call('session', {}, undefined, extras)).json();
    const response = await f.call('recipe', { query: `salad ${i}` }, session.token, extras);
    assert.equal(response.status, i <= 2 ? 200 : 429);
    if (i === 3) {
      assert.equal((await response.json()).code, 'RECIPE_SERVICE_LIMIT');
      f.resetWorker();
      const cached = await f.call('recipe', { query: 'salad 1' }, session.token, extras);
      assert.equal(cached.status, 200); assert.equal((await cached.json()).cached, true);
    }
  }
  assert.equal(f.counts().recipeCalls, 2);
  const keys = f.sqlite.prepare('SELECT key FROM mobile_usage').all().map(row => row.key).join(' ');
  assert.ok(!keys.includes('192.0.2.')); assert.ok(!keys.includes('Bearer'));
  // Rejected admission did not partially charge device/IP/hour counters.
  const total = f.sqlite.prepare("SELECT SUM(count) AS total FROM mobile_usage WHERE key LIKE 'recipe:%'").get().total;
  assert.equal(total, 10);
});

test('simultaneous canonical searches generate once and remain free after the paid budget is exhausted', async t => {
  const f = fixture(t, { MOBILE_RECIPE_DAILY_LIMIT: '1' }), session = await (await f.call('session', {})).json();
  const results = await Promise.all(['pasta soup', ' PASTA   SOUP ', 'pasta soup'].map(query => f.call('recipe', { query }, session.token)));
  assert.deepEqual(results.map(result => result.status), [200, 200, 200]);
  assert.equal(f.counts().recipeCalls, 1);
  assert.equal((await f.call('recipe', { query: 'different meal' }, session.token)).status, 429);
  f.config.MOBILE_PAID_API_DISABLED = 'true';
  f.config.GEMINI_API_KEY = '';
  f.resetWorker();
  assert.equal((await f.call('recipe', { query: 'pasta soup' }, session.token)).status, 200);
  assert.equal((await f.call('recipe', { query: 'Taco' }, session.token)).status, 200);
  assert.equal(f.counts().recipeCalls, 1);
});

test('shared Wi-Fi permits 30 sessions but spoofed forwarding headers cannot bypass that limit', async t => {
  const f = fixture(t);
  for (let i = 0; i < 30; i++) {
    assert.equal((await f.call('session', {}, undefined, { headers: { 'x-forwarded-for': `192.0.2.${i}`, 'cf-connecting-ip': `192.0.2.${i}` } })).status, 200);
  }
  assert.equal((await f.call('session', {}, undefined, { headers: { 'x-forwarded-for': '198.51.100.1' } })).status, 429);
});

test('narration returns bounded MP3 and applies a durable character budget', async t => {
  const f = fixture(t, { MOBILE_NARRATION_DAILY_CHAR_LIMIT: '10' });
  const session = await (await f.call('session', {})).json();
  const audio = await f.call('narrate', { text: 'Wash.', slow: true }, session.token);
  assert.equal(audio.status, 200); assert.equal(audio.headers.get('content-type'), 'audio/mpeg');
  assert.equal((await audio.arrayBuffer()).byteLength, 3);
  assert.equal((await f.call('narrate', { text: 'Dry your hands.', slow: true }, session.token)).status, 429);
  assert.equal(f.counts().narrationCalls, 1);
});

test('missing durable storage or signing secret fails closed; provider errors stay private', async t => {
  for (const override of [{ MOBILE_DB: undefined }, { MOBILE_SESSION_SECRET: '' }, { MOBILE_DB: { prepare() { throw new Error('internal database secret'); } } }]) {
    const f = fixture(t, override);
    const result = await f.call('session', {});
    assert.equal(result.status, 503); assert.ok(!JSON.stringify(await result.json()).includes('secret'));
    assert.equal(f.counts().recipeCalls, 0);
  }
  const f = fixture(t), session = await (await f.call('session', {})).json();
  f.services.recipe = async () => { throw new Error('raw private upstream key'); };
  const result = await f.call('recipe', { query: 'soup' }, session.token);
  assert.equal(result.status, 503); assert.ok(!JSON.stringify(await result.json()).includes('private'));
});

test('cloud routes preserve CORS, body bounds, methods, and the paid-service kill switch', async t => {
  const f = fixture(t), session = await (await f.call('session', {})).json();
  assert.equal((await f.call('session', {}, undefined, { headers: { Origin: 'https://untrusted.example' } })).status, 403);
  assert.equal((await f.call('session')).status, 405);
  assert.equal((await f.call('recipe', '{broken', session.token)).status, 400);
  assert.equal((await f.call('recipe', { query: 'a'.repeat(13000) }, session.token)).status, 413);
  assert.equal((await f.call('recipe', { query: 'soup' }, session.token, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
  f.config.MOBILE_PAID_API_DISABLED = 'true';
  assert.equal((await f.call('recipe', { query: 'soup' }, session.token)).status, 503);
  assert.deepEqual(await (await f.call('connection', undefined, session.token)).json(), { ok: true, recipeSearch: false, naturalVoice: false });
  assert.equal(f.counts().recipeCalls, 0);
});

test('voice upload has authenticated larger body bounds and an independent durable paid allowance', async t => {
  const f = fixture(t, { MOBILE_VOICE_COMMAND_DAILY_LIMIT: '1' }), session = await (await f.call('session', {})).json();
  const clip = { audio: Buffer.alloc(16000).toString('base64'), mimeType: 'audio/mp4', durationMs: 8000 };
  assert.equal((await f.call('voice-command', clip)).status, 401);
  assert.equal((await f.call('voice-command', { ...clip, durationMs: 12001 }, session.token)).status, 400);
  assert.equal((await f.call('voice-command', { ...clip, audio: 'not base64' }, session.token)).status, 400);
  assert.equal(f.counts().voiceCalls, 0);
  const spoken = await f.call('voice-command', clip, session.token);
  assert.equal(spoken.status, 200); assert.deepEqual(await spoken.json(), { transcript: 'next step', provider: 'gemini' });
  f.resetWorker();
  const limited = await f.call('voice-command', clip, session.token);
  assert.equal(limited.status, 429); const error = await limited.json();
  assert.equal(error.code, 'VOICE_SERVICE_LIMIT'); assert.equal(error.retryAfter, Number(limited.headers.get('retry-after')));
  assert.equal(f.counts().voiceCalls, 1);
  assert.equal((await f.call('recipe', { query: 'Taco' }, session.token)).status, 200);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS count FROM mobile_usage WHERE key LIKE 'recipe:%'").get().count, 0);
  assert.equal((await f.call('voice-command', { ...clip, audio: 'A'.repeat(800000) }, session.token)).status, 413);
});

test('successful search history is durable, isolated, deduplicated and deletable by its installation', async t => {
  const f = fixture(t), a = await (await f.call('session', {})).json(), b = await (await f.call('session', {})).json();
  const response = await f.call('recipe', { query: 'banana meal', originalQuery: '  BANANA   MEAL ' }, a.token);
  const recipe = await response.json(); assert.equal(response.status, 200); assert.equal(recipe.historySaved, true);
  f.resetWorker();
  const renewed = await (await f.call('session', {}, a.token)).json();
  let history = await (await f.call('history', undefined, renewed.token)).json();
  assert.equal(history.items.length, 1); assert.equal(history.items[0].originalQuery, 'BANANA   MEAL');
  assert.equal(history.items[0].normalizedQuery, 'banana meal'); assert.equal(history.items[0].createdAt, 1800000000000);
  assert.equal(history.items[0].outcome, 'success');
  assert.deepEqual(await (await f.call('history', undefined, b.token)).json(), { items: [] });
  assert.equal((await f.call('history', { query: 'banana meal', recipeId: recipe.recipe.id, recipeTitle: recipe.recipe.title, device: unpack(b.token).sub }, renewed.token)).status, 200);
  history = await (await f.call('history', undefined, renewed.token)).json(); assert.equal(history.items.length, 1);
  assert.equal((await f.call('history', { query: 'berry yogurt', recipeId: 'berry-yogurt', recipeTitle: 'Berry yogurt' }, b.token)).status, 200);
  assert.equal((await f.call('history', undefined, renewed.token, { method: 'DELETE' })).status, 200);
  assert.deepEqual(await (await f.call('history', undefined, renewed.token)).json(), { items: [] });
  assert.equal((await (await f.call('history', undefined, b.token)).json()).items.length, 1);
  assert.equal((await f.call('history')).status, 401);
});

test('history keeps only 20 recent successes, expires entries and cannot alter recipe capabilities', async t => {
  const f = fixture(t), session = await (await f.call('session', {})).json();
  for (let i = 0; i < 22; i++) {
    f.advance(1);
    assert.equal((await f.call('history', { query: `meal ${i}`, recipeId: `recipe-${i}`, recipeTitle: `Meal ${i}` }, session.token)).status, 200);
  }
  const history = await (await f.call('history', undefined, session.token)).json();
  assert.equal(history.items.length, 20); assert.equal(history.items[0].recipeTitle, 'Meal 21');
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS count FROM mobile_search_history').get().count, 20);
  assert.equal(f.counts().recipeCalls, 0);
  assert.equal((await f.call('history', { query: 'one meal', originalQuery: 'different meal', recipeId: 'valid-id', recipeTitle: 'Title' }, session.token)).status, 400);
  assert.equal((await f.call('history', { query: 'meal', recipeId: '../invalid', recipeTitle: 'Title' }, session.token)).status, 400);
  f.services.recipe = async () => { throw Error('provider failed'); };
  assert.equal((await f.call('recipe', { query: 'new meal' }, session.token)).status, 503);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS count FROM mobile_search_history').get().count, 20);
  f.sqlite.prepare('UPDATE mobile_search_history SET expires_at = 0').run();
  assert.deepEqual(await (await f.call('history', undefined, session.token)).json(), { items: [] });
  const columns = f.sqlite.prepare('PRAGMA table_info(mobile_search_history)').all().map(column => column.name);
  assert.ok(!columns.some(name => /audio|transcript|token/.test(name)));
});
