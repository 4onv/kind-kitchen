import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { isIP } from 'node:net';
import { ApiError, createServices, validateCatalog } from './services.mjs';
import { MAX_VOICE_BODY, validateVoiceCommand, VoiceCommandError } from './voice-command.mjs';
import { createSearchHistory } from './search-history.mjs';
import { normalizeRecipeQuery, recipeQueryKey } from '../mobile/src/recipeQuery.mjs';
import { normalizeRecipeSourceUrl } from '../mobile/src/recipeSource.mjs';
import { withinDeadline } from './deadline.mjs';
import { createRecipeImageStore } from './recipe-image-store.mjs';
import { RecipeImageError } from './recipe-image.mjs';
import { validateCachedRecipe } from './recipe-cache.mjs';
import { createTigerCache } from './tiger-data.mjs';

const HOUR = 3600, DAY = 86400, MAX_BODY = 12000;
const audience = 'kind-kitchen-mobile';

class CloudError extends ApiError {
  constructor(status, message, retryAfter, code) { super(status, message); this.retryAfter = retryAfter; this.code = code; }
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

async function bodyJson(request, maxBody = MAX_BODY) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new CloudError(415, 'Send application/json.');
  }
  if (Number(request.headers.get('content-length')) > maxBody) throw new CloudError(413, 'Request too large.');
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
      if (size > maxBody) { await reader.cancel(); throw new CloudError(413, 'Request too large.'); }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    let body;
    try { body = JSON.parse(text); } catch { throw new CloudError(400, 'Send a valid JSON object.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new CloudError(400, 'Send a JSON object.');
    return body;
  } finally { clearTimeout(timer); reader.releaseLock(); }
}

/** Admit every bucket in one atomic statement; rejected requests spend no quota. */
async function consume(db, time, buckets) {
  if (!db || typeof db.prepare !== 'function') throw unavailable();
  const values = [], bindings = [];
  const details = buckets.map(({ key, window, limit, amount = 1, code = 'USAGE_LIMIT' }, index) => {
    const start = Math.floor(time / window) * window;
    values.push(`(?${index * 4 + 1}, ?${index * 4 + 2}, ?${index * 4 + 3}, ?${index * 4 + 4})`);
    bindings.push(`${key}:${start}`, amount, start + window + DAY, limit);
    return { key: `${key}:${start}`, retryAfter: start + window - time, code };
  });
  const requested = `WITH requested(key, amount, expires_at, cap) AS (VALUES ${values.join(',')})`;
  const denied = `SELECT r.key FROM requested r LEFT JOIN mobile_usage u ON u.key = r.key WHERE COALESCE(u.count, 0) + r.amount > r.cap`;
  let result, blocked;
  try {
    result = await db.prepare(`${requested}
      INSERT INTO mobile_usage (key, count, expires_at)
      SELECT key, amount, expires_at FROM requested WHERE NOT EXISTS (${denied})
      ON CONFLICT(key) DO UPDATE SET count = mobile_usage.count + excluded.count
      RETURNING key`).bind(...bindings).first();
    if (!result) blocked = await db.prepare(`${requested} ${denied} LIMIT 1`).bind(...bindings).first();
  } catch { throw unavailable(); }
  if (!result) {
    const limit = details.find(item => item.key === blocked?.key) || details[0];
    const minutes = Math.max(1, Math.ceil(limit.retryAfter / 60));
    const wait = minutes < 60 ? `${minutes} minute${minutes === 1 ? '' : 's'}` : `${Math.ceil(minutes / 60)} hour${Math.ceil(minutes / 60) === 1 ? '' : 's'}`;
    const message = limit.code.startsWith('IMAGE_')
      ? `New dish images are paused for about ${wait}. Saved images and recipes are still available.`
      : limit.code.startsWith('RECIPE_')
      ? `New recipe searches are paused for about ${wait}. You can still open saved recipes or repeat a search that already worked.`
      : `This service has reached its current allowance. Please try again in about ${wait}.`;
    throw new CloudError(429, message, limit.retryAfter, limit.code);
  }
}

/**
 * Native API handler shared by route handlers and isolated tests. Never imports Node HTTP.
 * @param {{config: Record<string, any>, catalog?: Array<{id: string, title: string, description: string, tags: string[]}>, now?: () => number, fetchImpl?: typeof fetch, generateImage?: (recipe: any, options: any) => Promise<any>, services?: {recipe: (query: string, options: {beforeGenerate: () => Promise<void>}) => Promise<any>, narrate: (text: string, slow: boolean, options?: {beforeGenerate: () => Promise<void>}) => Promise<Uint8Array>, voiceCommand?: (input: any) => Promise<any>}}} options
 */
export function createCloudApi({ config, catalog = [], now = Date.now, fetchImpl = fetch, services: injectedServices, generateImage }) {
  const tiger = createTigerCache({ config, validate: validateCachedRecipe, fetchImpl, now });
  const services = injectedServices || createServices({ catalog: validateCatalog(catalog), config, fetchImpl, now, externalCache: tiger });
  const history = createSearchHistory({ db: config.MOBILE_DB, now });
  const images = createRecipeImageStore({ db: config.MOBILE_DB, bucket: config.BUCKET, config, now, fetchImpl, generateImage });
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
        headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        return new Response(null, { status: 204, headers });
      }
      const action = url.pathname.split('/').pop();
      if (!['session', 'connection', 'recipe', 'narrate', 'voice-command', 'history', 'recipe-image', 'dish-image'].includes(action)) return json(404, { error: 'Not found.' });
      const methods = action === 'history' ? ['GET', 'POST', 'DELETE'] : ['connection', 'dish-image'].includes(action) ? ['GET'] : ['POST'];
      if (!methods.includes(request.method)) return json(405, { error: 'This request method is not supported.' });
      if (config.MOBILE_API_DISABLED === 'true') throw unavailable();
      if (action === 'dish-image') {
        const image = await images.getImage(url.searchParams.get('key'));
        if (!image) return json(404, { error: 'This dish image is not available.' });
        headers.set('Content-Type', image.mimeType);
        headers.set('Content-Length', String(image.size));
        headers.set('Cache-Control', 'public, max-age=31536000, immutable');
        if (image.etag) headers.set('ETag', image.etag);
        return new Response(image.body, { status: 200, headers });
      }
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
      if (action === 'history') {
        await consume(db, time, [{ key: `history:device:${device}`, window: 60, limit: 60, code: 'HISTORY_LIMIT' }]);
        if (request.method === 'GET') return json(200, { items: await history.list(device) });
        if (request.method === 'DELETE') { await history.clear(device); return json(200, { ok: true }); }
        const body = await bodyJson(request);
        const query = body.query ?? body.normalizedQuery, original = body.originalQuery ?? query;
        if (typeof query !== 'string' || !query.trim() || query.length > 180 || typeof original !== 'string' || !original.trim() || original.length > 180 || recipeQueryKey(query) !== recipeQueryKey(original) ||
          typeof body.recipeId !== 'string' || !/^[a-z0-9-]{1,100}$/.test(body.recipeId) || typeof body.recipeTitle !== 'string' || !body.recipeTitle.trim() || body.recipeTitle.length > 120) {
          throw new CloudError(400, 'Provide a short search and the recipe you opened.');
        }
        // This is display-only history, not a source of recipes, instructions or capabilities.
        await history.record(device, original.trim(), normalizeRecipeQuery(query), { id: body.recipeId, title: body.recipeTitle.trim() });
        return json(200, { ok: true });
      }
      const body = await bodyJson(request, action === 'voice-command' ? MAX_VOICE_BODY : action === 'recipe-image' ? 200_000 : MAX_BODY);
      if (action === 'recipe-image') {
        await withinDeadline(() => consume(db, time, [
          { key: `image-request:device:${device}`, window: 60, limit: 60, code: 'IMAGE_REQUEST_LIMIT' },
          { key: 'image-request:global', window: 60, limit: 600, code: 'IMAGE_REQUEST_LIMIT' },
        ]), 2000, unavailable);
        let recipe;
        try {
          // Revalidate full legacy phone guides too; no client prompt or image URL
          // can bypass the cooking validator or enter the object store.
          recipe = validateCachedRecipe({ provider: 'gemini', recipe: { ...body.recipe, glossary: body.recipe?.glossary ?? [] } }).recipe;
        } catch { throw new CloudError(400, 'This recipe could not be checked for a dish image.', undefined, 'RECIPE_IMAGE_INVALID_RECIPE'); }
        const image = await images.getOrCreate(recipe, { signal: request.signal, beforeGenerate: async () => {
          const provider = config.RECIPE_IMAGE_PROVIDER || 'commons';
          if (!['commons', 'gemini'].includes(provider) || (provider === 'gemini' && !config.GEMINI_API_KEY)) throw new CloudError(503, 'This picture provider is not connected.', undefined, 'RECIPE_IMAGE_NOT_CONFIGURED');
          if (provider !== 'commons' && config.MOBILE_PAID_API_DISABLED === 'true') throw new CloudError(503, 'New dish images are temporarily paused. Saved images remain available.', undefined, 'RECIPE_IMAGE_UNAVAILABLE');
            const free = provider === 'commons';
            const hourly = safeLimit(config.MOBILE_IMAGE_HOURLY_LIMIT, free ? 120 : 20, 200);
          await consume(db, Math.floor(now() / 1000), [
              { key: `image:device:short:${device}`, window: 600, limit: free ? 20 : 6, code: 'IMAGE_DEVICE_LIMIT' },
              { key: `image:device:day:${device}`, window: DAY, limit: free ? 80 : 20, code: 'IMAGE_DEVICE_LIMIT' },
              { key: `image:ip:${ip}`, window: HOUR, limit: free ? Math.min(hourly, 60) : hourly, code: 'IMAGE_SERVICE_LIMIT' },
            { key: 'image:global:hour', window: HOUR, limit: hourly, code: 'IMAGE_SERVICE_LIMIT' },
              { key: 'image:global:day', window: DAY, limit: safeLimit(config.MOBILE_IMAGE_DAILY_LIMIT, free ? 400 : 40, 500), code: 'IMAGE_SERVICE_LIMIT' },
          ]);
        } });
        if (image.status === 'pending') {
          headers.set('Retry-After', String(image.retryAfter));
          return json(202, image);
        }
        const imageUrl = new URL(request.url); imageUrl.pathname = imageUrl.pathname.replace(/recipe-image$/, 'dish-image'); imageUrl.search = `?key=${image.key}`;
          if (tiger.enabled) {
            // An optional attribution mirror never owns delivery or blocks a
            // valid R2 response on failure; its adapter has a 1.2 second bound.
            await tiger.storeImage(image.key, {
              id: 'dish', kind: 'dish', name: recipe.title, url: imageUrl.href,
              mediaType: image.generated ? 'illustration' : 'photo', creator: image.creator || image.provider,
              ...(image.generated ? { provenance: `AI-generated dish illustration from ${image.provider}; not a photograph.` } : {
                sourceUrl: image.sourceUrl, license: image.license, licenseUrl: image.licenseUrl,
              }),
            });
          }
        return json(200, { ...image, url: imageUrl.href });
      }
      if (action === 'voice-command') {
        let audio;
        try { audio = validateVoiceCommand(body); }
        catch (error) { if (error instanceof VoiceCommandError) throw new CloudError(error.status, error.message); throw error; }
        if (config.MOBILE_PAID_API_DISABLED === 'true' || !config.GEMINI_API_KEY) throw new CloudError(503, 'Voice commands are temporarily unavailable. Use the buttons for now.');
        const hourly = safeLimit(config.MOBILE_VOICE_COMMAND_HOURLY_LIMIT, 300, 3000);
        await consume(db, time, [
          { key: `voice-command:device:hour:${device}`, window: HOUR, limit: 240, code: 'VOICE_DEVICE_LIMIT' },
          { key: `voice-command:device:day:${device}`, window: DAY, limit: 500, code: 'VOICE_DEVICE_LIMIT' },
          { key: `voice-command:ip:${ip}`, window: HOUR, limit: hourly, code: 'VOICE_SERVICE_LIMIT' },
          { key: 'voice-command:global:hour', window: HOUR, limit: hourly, code: 'VOICE_SERVICE_LIMIT' },
          { key: 'voice-command:global:day', window: DAY, limit: safeLimit(config.MOBILE_VOICE_COMMAND_DAILY_LIMIT, 1000, 10000), code: 'VOICE_SERVICE_LIMIT' },
        ]);
        return json(200, await services.voiceCommand(audio));
      }
      if (action === 'recipe') {
        if (typeof body.query !== 'string' || !body.query.trim() || body.query.length > 180) throw new CloudError(400, 'Search must be between 1 and 180 characters.');
        const original = body.originalQuery ?? body.query;
        if (typeof original !== 'string' || !original.trim() || original.length > 180 || recipeQueryKey(original) !== recipeQueryKey(body.query)) throw new CloudError(400, 'The original search must match this recipe request.');
        let sourceUrl;
        if (body.sourceUrl !== undefined) {
          sourceUrl = normalizeRecipeSourceUrl(body.sourceUrl);
          if (!sourceUrl) throw new CloudError(400, 'Provide a public HTTPS recipe link without a username or password.');
        }
        const result = await services.recipe(body.query.trim(), { sourceUrl, beforeGenerate: async () => {
          if (config.MOBILE_PAID_API_DISABLED === 'true' || !config.GEMINI_API_KEY) throw unavailable();
          const hourly = safeLimit(config.MOBILE_RECIPE_HOURLY_LIMIT, 40, 500);
          await consume(db, Math.floor(now() / 1000), [
            { key: `recipe:device:short:${device}`, window: 600, limit: safeLimit(config.MOBILE_RECIPE_DEVICE_SHORT_LIMIT, 6, 30), code: 'RECIPE_DEVICE_LIMIT' },
            { key: `recipe:device:day:${device}`, window: DAY, limit: safeLimit(config.MOBILE_RECIPE_DEVICE_DAILY_LIMIT, 20, 100), code: 'RECIPE_DEVICE_LIMIT' },
            // Shared school Wi-Fi gets the global hourly allowance, not a smaller cap.
            { key: `recipe:ip:${ip}`, window: HOUR, limit: hourly, code: 'RECIPE_SERVICE_LIMIT' },
            { key: 'recipe:global:hour', window: HOUR, limit: hourly, code: 'RECIPE_SERVICE_LIMIT' },
            { key: 'recipe:global:day', window: DAY, limit: safeLimit(config.MOBILE_RECIPE_DAILY_LIMIT, 40, 500), code: 'RECIPE_SERVICE_LIMIT' },
          ]);
        } });
        let historySaved = false;
        try {
          await withinDeadline(() => history.record(device, original.trim(), normalizeRecipeQuery(body.query), result.recipe), 2000, () => new Error('History timeout'));
          historySaved = true;
        } catch { /* A slow history write must not delay a valid cooking guide. */ }
        return json(200, { ...result, historySaved });
      }
      if (config.MOBILE_PAID_API_DISABLED === 'true') throw unavailable();
      if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 1800 || (body.slow !== undefined && typeof body.slow !== 'boolean')) {
        throw new CloudError(400, 'Provide 1–1,800 characters and an optional slow boolean.');
      }
      if (!config.ELEVENLABS_API_KEY || !config.ELEVENLABS_VOICE_ID) throw new CloudError(503, 'Natural voice is temporarily unavailable. Use device narration.');
      const audio = await services.narrate(body.text.trim(), body.slow === true, { beforeGenerate: () => consume(db, Math.floor(now() / 1000), [
        { key: `narrate:device:requests:${device}`, window: HOUR, limit: 60 },
        { key: `narrate:device:characters:${device}`, window: DAY, limit: 25000, amount: body.text.length },
        { key: `narrate:ip:characters:${ip}`, window: HOUR, limit: 25000, amount: body.text.length },
        { key: 'narrate:global:characters', window: DAY, limit: safeLimit(config.MOBILE_NARRATION_DAILY_CHAR_LIMIT, 60000, 1000000), amount: body.text.length },
      ]) });
      if (!audio?.byteLength || audio.byteLength > 8 * 1024 * 1024) throw new CloudError(502, 'Natural voice returned no usable audio. Use device narration.');
      headers.set('Content-Type', 'audio/mpeg');
      headers.set('Content-Length', String(audio.byteLength));
      return new Response(audio, { status: 200, headers });
    } catch (error) {
      if (error instanceof RecipeImageError) error = new CloudError(error.status, error.message, error.retryAfter, error.code);
      if (error instanceof ApiError && error.retryAfter) headers.set('Retry-After', String(error.retryAfter));
      return json(error instanceof ApiError ? error.status : 503, {
        error: error instanceof ApiError ? error.message : 'The cooking service is temporarily unavailable. Please try again shortly.',
        ...(error instanceof ApiError && error.code ? { code: error.code } : {}),
        ...(error instanceof ApiError && error.retryAfter ? { retryAfter: error.retryAfter } : {}),
      });
    }
  };
}
