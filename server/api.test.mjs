import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { authorized, validateCatalog, localSearch, createServices, createApi, createPairingLimiter } from './api.mjs';

const catalog = [
  { id: 'chickpea-wrap', title: 'Chickpea wrap', description: 'A no-stove lunch with chickpeas and carrot.', tags: ['lunch', 'vegetarian', 'no-stove'] },
  { id: 'yogurt-bowl', title: 'Berry yogurt bowl', description: 'Yogurt, berries, and oats.', tags: ['breakfast', 'berries', 'no-stove'] },
];
const token = 'test-only-token-32-characters-long';
const config = { MOBILE_API_TOKEN: token, ALLOWED_ORIGINS: 'http://localhost:8081' };
function providerBody(ids) { return { steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ recipes: ids }) }] }] }; }
async function api(t, overrides = {}) {
  const server = createApi({ catalog, config, ...overrides }); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return async (path, body, headers = {}) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
}

test('authentication rejects empty, malformed, and incorrect tokens', () => {
  assert.equal(authorized(`Bearer ${token}`, token), true);
  for (const header of ['', 'Basic token', 'Bearer short', `Bearer ${token} `, undefined]) assert.equal(authorized(header, token), false);
  assert.equal(authorized('Bearer ', ''), false);
  assert.throws(() => createApi({ catalog, config: {} }), /MOBILE_API_TOKEN/);
});
test('catalog rejects duplicate IDs and passes only the public search fields', () => {
  assert.throws(() => validateCatalog([catalog[0], catalog[0]]), /duplicate/);
  assert.deepEqual(validateCatalog([{ ...catalog[0], hidden: 'not forwarded' }]), [catalog[0]]);
});
test('local ranking is deterministic and handles no-match searches', () => {
  assert.deepEqual(localSearch('chickpea lunch', catalog), ['chickpea-wrap']);
  assert.deepEqual(localSearch('berries', catalog), ['yogurt-bowl']);
  assert.deepEqual(localSearch('lobster', catalog), []);
});
test('Gemini receives credentials only in headers and only returns known IDs', async () => {
  let sent;
  const service = createServices({ catalog, config: { GEMINI_API_KEY: 'private-test-key' }, fetchImpl: async (url, options) => {
    sent = { url, options }; return Response.json(providerBody(['yogurt-bowl', 'yogurt-bowl']));
  } });
  const result = await service.search('breakfast');
  assert.deepEqual(result.recipes, ['yogurt-bowl']); assert.equal(result.provider, 'gemini');
  assert.equal(sent.options.headers['x-goog-api-key'], 'private-test-key');
  assert.ok(!sent.url.includes('private-test-key')); assert.ok(!sent.options.body.includes('private-test-key'));
  assert.equal(sent.url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
  const request = JSON.parse(sent.options.body);
  assert.equal(request.model, 'gemini-3.6-flash');
  assert.deepEqual(request.response_format.schema.properties.recipes.items.enum, catalog.map(r => r.id));
});
test('unknown Gemini IDs and provider failures fall back without exposing details', async () => {
  for (const response of [() => Response.json(providerBody(['dangerous-invented-id'])), () => new Response('private upstream error', { status: 401 }), () => Response.json({ steps: [] })]) {
    const service = createServices({ catalog, config: { GEMINI_API_KEY: 'private' }, fetchImpl: async () => response() });
    const result = await service.search('chickpea');
    assert.equal(result.provider, 'local'); assert.deepEqual(result.recipes, ['chickpea-wrap']);
    assert.ok(!JSON.stringify(result).includes('private'));
  }
});
test('Gemini outages and connection timeouts preserve local results and provider labels', async () => {
  const responses = [
    async () => Response.json({ error: { code: 'service_unavailable' } }, { status: 503 }),
    async () => { throw new DOMException('private provider details', 'TimeoutError'); },
  ];
  for (const fetchImpl of responses) {
    const service = createServices({ catalog, config: { GEMINI_API_KEY: 'private' }, fetchImpl });
    const result = await service.search('berries');
    assert.equal(result.provider, 'local');
    assert.deepEqual(result.recipes, ['yogurt-bowl']);
    assert.ok(!JSON.stringify(result).includes('private'));
  }
});
test('narration uses slow speed and caches identical audio requests', async () => {
  let calls = 0;
  const service = createServices({ catalog, config: { ELEVENLABS_API_KEY: 'test-secret', ELEVENLABS_VOICE_ID: 'test-voice' }, fetchImpl: async (url, options) => {
    calls++; assert.equal(JSON.parse(options.body).voice_settings.speed, 0.8);
    assert.equal(options.headers['xi-api-key'], 'test-secret');
    return new Response('mp3-fixture', { headers: { 'content-type': 'audio/mpeg' } });
  } });
  assert.equal((await service.narrate('Wash your hands.', true)).toString(), 'mp3-fixture');
  await service.narrate('Wash your hands.', true); assert.equal(calls, 1);
});
test('HTTP auth, health, validation, CORS and narration fallback', async t => {
  const call = await api(t);
  assert.equal((await call('/health', undefined, { Authorization: '' })).status, 200);
  assert.equal((await call('/search', { query: 'lunch' }, { Authorization: 'Bearer wrong' })).status, 401);
  assert.equal((await call('/search', { query: 'lunch' }, { Origin: 'https://untrusted.test' })).status, 403);
  const allowed = await call('/search', { query: 'lunch' }, { Origin: 'http://localhost:8081' });
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:8081');
  assert.equal((await allowed.json()).provider, 'local');
  assert.equal((await call('/search', { query: '' })).status, 400);
  assert.equal((await call('/search', '{invalid')).status, 400);
  assert.equal((await call('/search', { query: 'a'.repeat(13_000) })).status, 413);
  assert.equal((await call('/narrate', { text: 'a'.repeat(1801) })).status, 400);
  const unavailable = await call('/narrate', { text: 'Wash your hands.', slow: true });
  assert.equal(unavailable.status, 503); assert.match((await unavailable.json()).error, /device narration/);
});
test('HTTP rate limiting bounds authenticated requests', async t => {
  const call = await api(t, { now: () => 1000 });
  for (let i = 0; i < 60; i++) assert.equal((await call('/search', { query: 'berries' })).status, 200);
  const limited = await call('/search', { query: 'berries' });
  assert.equal(limited.status, 429); assert.equal(limited.headers.get('retry-after'), '60');
});

test('recipe endpoint rejects unsafe source links before generation', async t => {
  const token = 'source-test-token-at-least-24-characters';
  let generated = false;
  const server = createApi({
    catalog: [],
    config: { MOBILE_API_TOKEN: token, GEMINI_API_KEY: 'test' },
    generateRecipe: async () => { generated = true; throw new Error('Must not generate'); },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => {
    server.closeAllConnections();
    server.close(resolve);
  }));
  const call = (body) => fetch(`http://127.0.0.1:${server.address().port}/recipe`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const response = await call({ query: 'Create a guide from this link', sourceUrl: 'http://127.0.0.1/' });
  assert.equal(response.status, 400);
  assert.equal(generated, false);
});

test('phone pairing requires a valid code and returns only the existing access token', async t => {
  const pairCode = '620314';
  const call = await api(t, { config: { ...config, MOBILE_PAIR_CODE: pairCode } });
  const anonymous = { Authorization: '' };
  assert.equal((await call('/pair', undefined, anonymous)).status, 405);
  for (const code of ['620315', 'short', 620314]) {
    const response = await call('/pair', { code }, anonymous);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'That connection code could not be accepted.' });
  }
  const paired = await call('/pair', { code: pairCode }, anonymous);
  assert.equal(paired.status, 200);
  assert.equal(paired.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await paired.json(), { token });
  const health = await (await call('/health', undefined, anonymous)).json();
  assert.ok(!JSON.stringify(health).includes(pairCode));
  assert.ok(!JSON.stringify(health).includes(token));
});

test('pairing is disabled without a six-digit configuration and retains request protections', async t => {
  for (const value of [undefined, '', '12345', '1234567', 'abcdef']) {
    const call = await api(t, { config: { ...config, MOBILE_PAIR_CODE: value } });
    assert.equal((await call('/pair', { code: '620314' }, { Authorization: '' })).status, 503);
  }
  const call = await api(t, { config: { ...config, MOBILE_PAIR_CODE: '620314' } });
  assert.equal((await call('/pair', { code: '620314' }, { Authorization: '', Origin: 'https://untrusted.test' })).status, 403);
  assert.equal((await call('/pair', { code: '620314' }, { Authorization: '', 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await call('/pair', '{invalid', { Authorization: '' })).status, 400);
  assert.equal((await call('/pair', { code: 'a'.repeat(13000) }, { Authorization: '' })).status, 413);
});

test('pairing locks after five failed guesses even across a successful pair or spoofed IP header', async t => {
  let time = 1000;
  const call = await api(t, { config: { ...config, MOBILE_PAIR_CODE: '620314' }, now: () => time });
  for (let i = 0; i < 4; i++) assert.equal((await call('/pair', { code: '999999' }, { Authorization: '' })).status, 401);
  assert.equal((await call('/pair', { code: '620314' }, { Authorization: '' })).status, 200);
  assert.equal((await call('/pair', { code: '999999' }, { Authorization: '' })).status, 401);
  const blocked = await call('/pair', { code: '620314' }, { Authorization: '', 'X-Forwarded-For': '192.0.2.99' });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '600');
  time += 600000;
  assert.equal((await call('/pair', { code: '620314' }, { Authorization: '' })).status, 200);
});

test('global pairing limit blocks distributed guesses for ten minutes', () => {
  const limiter = createPairingLimiter();
  for (let i = 0; i < 30; i++) {
    assert.equal(limiter.retryAfter(`ip-${i}`, 1000), 0);
    limiter.fail(`ip-${i}`, 1000);
  }
  assert.equal(limiter.retryAfter('new-ip', 1000), 600);
  assert.equal(limiter.retryAfter('new-ip', 2000), 599);
  assert.equal(limiter.retryAfter('new-ip', 601000), 0);
});

test('connection status requires bearer authentication and exposes configuration booleans only', async t => {
  const call = await api(t, { config: { ...config, GEMINI_API_KEY: 'private-gemini', ELEVENLABS_API_KEY: 'private-eleven', ELEVENLABS_VOICE_ID: 'voice-id' } });
  assert.equal((await call('/connection', undefined, { Authorization: '' })).status, 401);
  assert.equal((await call('/connection', undefined, { Authorization: 'Bearer incorrect' })).status, 401);
  assert.deepEqual(await (await call('/connection')).json(), { ok: true, recipeSearch: true, naturalVoice: true });
  assert.equal((await call('/connection', {})).status, 405);
  const unconfigured = await api(t, { config: { ...config, ELEVENLABS_API_KEY: 'private-without-voice' } });
  assert.deepEqual(await (await unconfigured('/connection')).json(), { ok: true, recipeSearch: false, naturalVoice: false });
});
