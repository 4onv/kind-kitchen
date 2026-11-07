import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { isIP } from 'node:net';
import { ApiError, createServices, validateCatalog } from './services.mjs';

const HOUR = 3600, DAY = 86400, MAX_BODY = 12000;
const audience = 'kind-kitchen-mobile';
const quotaSql = `INSERT INTO mobile_usage (key, count, expires_at) VALUES (?1, ?2, ?3)
ON CONFLICT(key) DO UPDATE SET count = mobile_usage.count + excluded.count
WHERE mobile_usage.count + excluded.count <= ?4 RETURNING count`;

class CloudError extends ApiError {
  constructor(status, message, retryAfter) { super(status, message); this.retryAfter = retryAfter; }
}
const unavailable = () => new CloudError(503, 'The cooking service is temporarily unavailable. Please try again shortly.');
const unauthorized = () => new CloudError(401, 'Your app connection has expired. Please reconnect.');
const hmac = (value, secret) => createHmac('sha256', secret).update(value).digest();
const safeLimit = (value, fallback, max) => /^\d+$/.test(value || '') ? Math.min(max, Math.max(1, Number(value))) : fallback;

function sessionSecret(config) {
  const value = config.MOBILE_SESSION_SECRET;
  if (typeof value !== 'string' || value.length < 32 || value.length > 512) throw unavailable();
  return value;
}

function mintSession(secret, time, sub = randomUUID()) {
  const payload = { v: 1, aud: audience, sub, iat: time, exp: time + HOUR, nonce: randomUUID() };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return { token: `${encoded}.${hmac(encoded, secret).toString('base64url')}`, expiresAt: payload.exp * 1000 };
}

function readSession(header, secret, time, renewing = false) {
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) throw unauthorized();
  const token = header.slice(7);
  if (token.length > 2048) throw unauthorized();
  const pieces = token.split('.');
  if (pieces.length !== 2 || !pieces.every(piece => /^[A-Za-z0-9_-]+$/.test(piece))) throw unauthorized();
  const expected = hmac(pieces[0], secret), received = Buffer.from(pieces[1], 'base64url');
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw unauthorized();
  let payload;
  try { payload = JSON.parse(Buffer.from(pieces[0], 'base64url').toString()); } catch { throw unauthorized(); }
  if (payload?.v !== 1 || payload.aud !== audience || typeof payload.sub !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(payload.sub) ||
      !Number.isSafeInteger(payload.iat) || !Number.isSafeInteger(payload.exp) || payload.iat > time + 60 ||
      payload.exp !== payload.iat + HOUR || (renewing ? payload.iat + 7 * DAY <= time : payload.exp <= time)) throw unauthorized();
  return payload;
}

function trustedIp(request) {
  // Only the Cloudflare runtime supplies request.cf. Client-supplied forwarding headers are ignored.
  const ip = request.cf && typeof request.cf === 'object' ? request.headers.get('cf-connecting-ip') : null;
  return ip && isIP(ip) ? ip : 'unverified';
}

async function bodyJson(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new CloudError(415, 'Send application/json.');
  }
  if (Number(request.headers.get('content-length')) > MAX_BODY) throw new CloudError(413, 'Request too large.');
  const reader = request.body?.getReader();
  if (!reader) throw new CloudError(400, 'Send a valid JSON object.');
  const decoder = new TextDecoder(); let size = 0, text = '';
  let timer;
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => { void reader.cancel().catch(() => {}); reject(new CloudError(408, 'Request took too long.')); }, 10000);
  });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), timedOut]);
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); throw new CloudError(413, 'Request too large.'); }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    let body;
    try { body = JSON.parse(text); } catch { throw new CloudError(400, 'Send a valid JSON object.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new CloudError(400, 'Send a JSON object.');
    return body;
  } finally { clearTimeout(timer); reader.releaseLock(); }
}

/** Each counter is an atomic capped D1 UPSERT. Exhaustion or D1 failure never reaches a paid provider. */
async function consume(db, time, buckets) {
  if (!db || typeof db.prepare !== 'function') throw unavailable();
  for (const { key, window, limit, amount = 1 } of buckets) {
    const start = Math.floor(time / window) * window;
    const retryAfter = start + window - time;
    if (amount > limit) throw new CloudError(429, 'This cooking service has reached its usage limit. Please try again later.', retryAfter);
    let result;
    try {
      result = await db.prepare(quotaSql).bind(`${key}:${start}`, amount, start + window + DAY, limit).first();
    } catch { throw unavailable(); }
    if (!result) throw new CloudError(429, 'This cooking service has reached its usage limit. Please try again later.', retryAfter);
  }
}

/**
 * Native API handler shared by route handlers and isolated tests. Never imports Node HTTP.
 * @param {{config: Record<string, any>, catalog?: Array<{id: string, title: string, description: string, tags: string[]}>, now?: () => number, fetchImpl?: typeof fetch, services?: {recipe: (query: string) => Promise<any>, narrate: (text: string, slow: boolean) => Promise<Uint8Array>}}} options
 */
export function createCloudApi({ config, catalog = [], now = Date.now, fetchImpl = fetch, services: injectedServices }) {
  const services = injectedServices || createServices({ catalog: validateCatalog(catalog), config, fetchImpl });
  return async function handle(request) {
    const headers = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    const json = (status, data) => Response.json(data, { status, headers });
    try {
      const url = new URL(request.url);
      const origin = request.headers.get('origin');
      const origins = new Set((config.MOBILE_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));
      if (origin && origin !== url.origin && !origins.has(origin)) return json(403, { error: 'This browser origin is not allowed.' });
      if (origin) {
        headers.set('Access-Control-Allow-Origin', origin);
        headers.set('Access-Control-Expose-Headers', 'Retry-After');
        headers.set('Vary', 'Origin');
      }
      if (request.method === 'OPTIONS') {
        headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        return new Response(null, { status: 204, headers });
      }
      const action = url.pathname.split('/').pop();
      if (!['session', 'connection', 'recipe', 'narrate'].includes(action)) return json(404, { error: 'Not found.' });
      if (request.method !== (action === 'connection' ? 'GET' : 'POST')) return json(405, { error: 'This request method is not supported.' });
      if (config.MOBILE_API_DISABLED === 'true') throw unavailable();
      const secret = sessionSecret(config), db = config.MOBILE_DB;
      if (!db || typeof db.prepare !== 'function') throw unavailable();
      const time = Math.floor(now() / 1000);
      const ip = hmac(`ip:${trustedIp(request)}`, secret).toString('hex');
      if (action === 'session') {
        await bodyJson(request);
        const authorization = request.headers.get('authorization');
        const previous = authorization ? readSession(authorization, secret, time, true) : undefined;
        await consume(db, time, [
          // Several phones and browser reloads can share one hackathon Wi-Fi IP.
          // Session issuance is separate from the unchanged paid-service caps.
          { key: `session:ip:${ip}`, window: HOUR, limit: 30 },
          { key: 'session:global', window: DAY, limit: 500 },
        ]);
        // Bounded housekeeping; failure blocks this issuance rather than hiding a broken binding.
        try { await db.prepare('DELETE FROM mobile_usage WHERE key IN (SELECT key FROM mobile_usage WHERE expires_at < ?1 LIMIT 100)').bind(time).run(); }
        catch { throw unavailable(); }
        return json(200, mintSession(secret, time, previous?.sub));
      }
      const session = readSession(request.headers.get('authorization'), secret, time);
      const device = hmac(`device:${session.sub}`, secret).toString('hex');
      if (action === 'connection') {
        await consume(db, time, [{ key: `connection:device:${device}`, window: 60, limit: 60 }]);
        const enabled = config.MOBILE_PAID_API_DISABLED !== 'true';
        return json(200, { ok: true, recipeSearch: enabled && !!config.GEMINI_API_KEY, naturalVoice: enabled && !!(config.ELEVENLABS_API_KEY && config.ELEVENLABS_VOICE_ID) });
      }
      if (config.MOBILE_PAID_API_DISABLED === 'true') throw unavailable();
      const body = await bodyJson(request);
      if (action === 'recipe') {
        if (typeof body.query !== 'string' || !body.query.trim() || body.query.length > 180) throw new CloudError(400, 'Search must be between 1 and 180 characters.');
        if (!config.GEMINI_API_KEY) throw unavailable();
        await consume(db, time, [
          { key: `recipe:device:short:${device}`, window: 600, limit: 3 },
          { key: `recipe:device:day:${device}`, window: DAY, limit: 10 },
          { key: `recipe:ip:${ip}`, window: HOUR, limit: 10 },
          { key: 'recipe:global:hour', window: HOUR, limit: 20 },
          { key: 'recipe:global:day', window: DAY, limit: safeLimit(config.MOBILE_RECIPE_DAILY_LIMIT, 40, 500) },
        ]);
        return json(200, await services.recipe(body.query.trim()));
      }
      if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 1800 || (body.slow !== undefined && typeof body.slow !== 'boolean')) {
        throw new CloudError(400, 'Provide 1–1,800 characters and an optional slow boolean.');
      }
      if (!config.ELEVENLABS_API_KEY || !config.ELEVENLABS_VOICE_ID) throw new CloudError(503, 'Natural voice is temporarily unavailable. Use device narration.');
      await consume(db, time, [
        { key: `narrate:device:requests:${device}`, window: HOUR, limit: 60 },
        { key: `narrate:device:characters:${device}`, window: DAY, limit: 25000, amount: body.text.length },
        { key: `narrate:ip:characters:${ip}`, window: HOUR, limit: 25000, amount: body.text.length },
        { key: 'narrate:global:characters', window: DAY, limit: safeLimit(config.MOBILE_NARRATION_DAILY_CHAR_LIMIT, 60000, 1000000), amount: body.text.length },
      ]);
      const audio = await services.narrate(body.text.trim(), body.slow === true);
      if (!audio?.byteLength || audio.byteLength > 8 * 1024 * 1024) throw new CloudError(502, 'Natural voice returned no usable audio. Use device narration.');
      headers.set('Content-Type', 'audio/mpeg');
      headers.set('Content-Length', String(audio.byteLength));
      return new Response(audio, { status: 200, headers });
    } catch (error) {
      if (error instanceof CloudError && error.retryAfter) headers.set('Retry-After', String(error.retryAfter));
      return json(error instanceof ApiError ? error.status : 503, { error: error instanceof ApiError ? error.message : 'The cooking service is temporarily unavailable. Please try again shortly.' });
    }
  };
}
