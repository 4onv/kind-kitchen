import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createCloudApi } from './cloud.mjs';

const schema = readFileSync(new URL('../drizzle/0000_lovely_domino.sql', import.meta.url), 'utf8');
const secret = 'test-session-secret-not-a-real-deployment-key';
const unpack = token => JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());

function fixture(t, overrides = {}) {
  const sqlite = new DatabaseSync(':memory:'); sqlite.exec(schema); t.after(() => sqlite.close());
  const db = { prepare(sql) { return { bind(...args) { return {
    async first() { return sqlite.prepare(sql).get(...args) || null; },
    async run() { return sqlite.prepare(sql).run(...args); },
  }; } }; } };
  let time = 1800000000000, recipeCalls = 0, narrationCalls = 0;
  const services = {
    async recipe(query) { recipeCalls++; return { recipe: { title: query }, provider: 'gemini', message: 'Fixture' }; },
    async narrate(text, slow) { narrationCalls++; assert.equal(slow, true); return new Uint8Array([73, 68, 51]); },
  };
  const config = { MOBILE_DB: db, MOBILE_SESSION_SECRET: secret, GEMINI_API_KEY: 'test-private-gemini', ELEVENLABS_API_KEY: 'test-private-eleven', ELEVENLABS_VOICE_ID: 'test-voice', ...overrides };
  const create = () => createCloudApi({ config, services, now: () => time });
  let handler = create();
  const call = (action, body, token, extras = {}) => {
    const request = new Request(`https://kitchen.example/api/mobile/${action}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extras.headers },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    });
    if (extras.cloudflare) Object.defineProperty(request, 'cf', { value: { colo: 'TEST' } });
    return handler(request);
  };
  return { call, config, services, sqlite, resetWorker: () => { handler = create(); }, advance: seconds => { time += seconds * 1000; }, counts: () => ({ recipeCalls, narrationCalls }) };
}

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
  const results = await Promise.all(Array.from({ length: 4 }, () => f.call('recipe', { query: 'soup' }, session.token)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 200, 200, 429]);
  assert.equal(f.counts().recipeCalls, 3);
  const renewed = await (await f.call('session', {}, session.token)).json();
  f.resetWorker();
  const blocked = await f.call('recipe', { query: 'salad' }, renewed.token);
  assert.equal(blocked.status, 429); assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal(f.counts().recipeCalls, 3);
});

test('global paid quota bounds different devices and Cloudflare IPs before provider calls', async t => {
  const f = fixture(t, { MOBILE_RECIPE_DAILY_LIMIT: '2' });
  for (let i = 1; i <= 3; i++) {
    const extras = { cloudflare: true, headers: { 'cf-connecting-ip': `192.0.2.${i}` } };
    const session = await (await f.call('session', {}, undefined, extras)).json();
    const response = await f.call('recipe', { query: 'salad' }, session.token, extras);
    assert.equal(response.status, i <= 2 ? 200 : 429);
  }
  assert.equal(f.counts().recipeCalls, 2);
  const keys = f.sqlite.prepare('SELECT key FROM mobile_usage').all().map(row => row.key).join(' ');
  assert.ok(!keys.includes('192.0.2.')); assert.ok(!keys.includes('Bearer'));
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
