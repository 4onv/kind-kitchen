import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { ApiError, validateCatalog, createServices } from './services.mjs';
import { MAX_VOICE_BODY, validateVoiceCommand, VoiceCommandError } from './voice-command.mjs';
import { normalizeRecipeSourceUrl } from '../mobile/src/recipeSource.mjs';
export { ApiError, validateCatalog, localSearch, createServices } from './services.mjs';

const MAX_BODY = 12_000;
const PAIR_WINDOW_MS = 10 * 60_000;


export function authorized(header, token) {
  if (!token || typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  return secretMatches(header.slice(7), token);
}

function secretMatches(input, expected) {
  const hash = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(input), hash(expected));
}

/** Failed guesses only; no forwarded IP headers are trusted. Successful pairing does not reset limits. */
export function createPairingLimiter() {
  const failures = new Map();
  let global = { start: 0, count: 0 };
  const refresh = time => {
    for (const [ip, state] of failures) if (time - state.start >= PAIR_WINDOW_MS) failures.delete(ip);
    if (time - global.start >= PAIR_WINDOW_MS) global = { start: time, count: 0 };
  };
  return {
    retryAfter(ip, time) {
      refresh(time);
      const state = failures.get(ip);
      const waits = [0];
      if (state?.count >= 5) waits.push(state.start + PAIR_WINDOW_MS - time);
      if (global.count >= 30) waits.push(global.start + PAIR_WINDOW_MS - time);
      return Math.ceil(Math.max(...waits) / 1000);
    },
    fail(ip, time) {
      refresh(time);
      const state = failures.get(ip) || { start: time, count: 0 };
      state.count++; failures.set(ip, state);
      if (!global.count) global.start = time;
      global.count++;
    },
  };
}


async function readBody(req, maxBody = MAX_BODY) {
  const chunks = []; let length = 0;
  for await (const chunk of req) { length += chunk.length; if (length <= maxBody) chunks.push(chunk); }
  if (length > maxBody) throw new ApiError(413, 'Request too large.');
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ApiError(400, 'Send a valid JSON object.'); }
}

export function createApi({ catalog: rawCatalog, config = process.env, fetchImpl = fetch, now = Date.now, generateRecipe }) {
  if (!config.MOBILE_API_TOKEN || config.MOBILE_API_TOKEN.length < 24) throw new Error('Set MOBILE_API_TOKEN to a random value of at least 24 characters.');
  const catalog = validateCatalog(rawCatalog), services = createServices({ catalog, config, fetchImpl, generateRecipe });
  const allowedOrigins = new Set((config.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean));
  const pairing = createPairingLimiter();
  const limits = new Map(); let active = 0;
  const voiceLimits = new Map(); let voiceGlobal = { day: -1, count: 0 };
  const server = createServer(async (req, res) => {
    const json = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) return json(403, { error: 'This browser origin is not allowed.' });
    if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.writeHead(204); return res.end();
    }
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/health' && req.method === 'GET') return json(200, { ok: true, service: 'kind-kitchen-mobile', recipes: catalog.length });
    if (path === '/pair') {
      if (req.method !== 'POST') return json(405, { error: 'Use POST for this endpoint.' });
      if (!/^\d{6}$/.test(config.MOBILE_PAIR_CODE || '')) return json(503, { error: 'Ask your helper to enable phone pairing on the server.' });
      if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) return json(415, { error: 'Send application/json.' });
      const ip = req.socket.remoteAddress || 'unknown';
      const limited = () => {
        const wait = pairing.retryAfter(ip, now());
        if (!wait) return false;
        res.setHeader('Retry-After', String(wait));
        json(429, { error: 'Too many connection attempts. Please wait before trying again.' });
        return true;
      };
      if (limited()) return;
      if (active >= 4) { res.setHeader('Retry-After', '3'); return json(429, { error: 'Server is busy. Please try again shortly.' }); }
      active++;
      try {
        const body = await readBody(req);
        // Other requests may have failed while this request's body was arriving.
        if (limited()) return;
        if (!body || typeof body.code !== 'string' || !/^\d{6}$/.test(body.code) || !secretMatches(body.code, config.MOBILE_PAIR_CODE)) {
          pairing.fail(ip, now());
          return json(401, { error: 'That connection code could not be accepted.' });
        }
        return json(200, { token: config.MOBILE_API_TOKEN });
      } catch (error) {
        if (limited()) return;
        pairing.fail(ip, now());
        return json(error instanceof ApiError ? error.status : 500, { error: error instanceof ApiError ? error.message : 'The server could not complete this request.' });
      } finally { active--; }
    }
    if (!authorized(req.headers.authorization, config.MOBILE_API_TOKEN)) return json(401, { error: 'Connect the app with its server access token.' });
    if (path === '/connection') {
      if (req.method !== 'GET') return json(405, { error: 'Use GET for this endpoint.' });
      return json(200, {
        ok: true,
        recipeSearch: !!config.GEMINI_API_KEY,
        naturalVoice: !!(config.ELEVENLABS_API_KEY && config.ELEVENLABS_VOICE_ID),
      });
    }
    if (!['/search', '/recipe', '/narrate', '/voice-command'].includes(path)) return json(404, { error: 'Not found.' });
    if (req.method !== 'POST') return json(405, { error: 'Use POST for this endpoint.' });
    if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) return json(415, { error: 'Send application/json.' });
    const time = now(), ip = req.socket.remoteAddress || 'unknown';
    for (const [key, state] of limits) if (time - state.start >= 60_000) limits.delete(key);
    if (limits.size >= 5000 && !limits.has(ip)) return json(429, { error: 'Server is busy. Please try in a minute.' });
    const limit = limits.get(ip) || { start: time, count: 0, recipeCount: 0 }; limit.count++; limits.set(ip, limit);
    if (path === '/recipe' && ++limit.recipeCount > 6) { res.setHeader('Retry-After', '60'); return json(429, { error: 'Please wait a minute before requesting another new recipe.' }); }
    if (limit.count > 60) { res.setHeader('Retry-After', '60'); return json(429, { error: 'Please wait a minute before trying again.' }); }
    if (active >= 4) { res.setHeader('Retry-After', '3'); return json(429, { error: 'Server is busy. Please try again shortly.' }); }
    active++;
    try {
      const body = await readBody(req, path === '/voice-command' ? MAX_VOICE_BODY : MAX_BODY);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'Send a JSON object.');
      if (path === '/voice-command') {
        let audio;
        try { audio = validateVoiceCommand(body); }
        catch (error) { if (error instanceof VoiceCommandError) throw new ApiError(error.status, error.message); throw error; }
        if (!config.GEMINI_API_KEY) throw new ApiError(503, 'Voice commands are temporarily unavailable. Use the buttons for now.');
        const hour = Math.floor(time / 3600000), day = Math.floor(time / 86400000);
        for (const [key, state] of voiceLimits) if (state.hour !== hour) voiceLimits.delete(key);
        const state = voiceLimits.get(ip) || { hour, count: 0 };
        if (voiceGlobal.day !== day) voiceGlobal = { day, count: 0 };
        const configured = Number(config.MOBILE_VOICE_COMMAND_DAILY_LIMIT);
        const daily = Number.isSafeInteger(configured) && configured > 0 ? Math.min(configured, 10000) : 1000;
        if (state.count >= 120 || voiceGlobal.count >= daily) {
          const seconds = Math.ceil(((state.count >= 120 ? (hour + 1) * 3600000 : (day + 1) * 86400000) - time) / 1000);
          res.setHeader('Retry-After', String(seconds));
          return json(429, { error: 'Voice commands have reached their current allowance. Use the buttons for now.', code: state.count >= 120 ? 'VOICE_DEVICE_LIMIT' : 'VOICE_SERVICE_LIMIT', retryAfter: seconds });
        }
        state.count++; voiceLimits.set(ip, state); voiceGlobal.count++;
        return json(200, await services.voiceCommand(audio));
      }
      if (path === '/search' || path === '/recipe') {
        if (typeof body.query !== 'string' || !body.query.trim() || body.query.length > 180) throw new ApiError(400, 'Search must be between 1 and 180 characters.');
        if (path === '/recipe') {
          let sourceUrl;
          if (body.sourceUrl !== undefined) {
            sourceUrl = normalizeRecipeSourceUrl(body.sourceUrl);
            if (!sourceUrl) throw new ApiError(400, 'Provide a public HTTPS recipe link without a username or password.');
          }
          return json(200, await services.recipe(body.query.trim(), { sourceUrl }));
        }
        return json(200, await services.search(body.query.trim()));
      }
      if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 1800 || (body.slow !== undefined && typeof body.slow !== 'boolean')) throw new ApiError(400, 'Provide 1–1,800 characters and an optional slow boolean.');
      const audio = await services.narrate(body.text.trim(), body.slow === true);
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': audio.length }); res.end(audio);
    } catch (error) {
      if (!res.headersSent) json(error instanceof ApiError ? error.status : 500, { error: error instanceof ApiError ? error.message : 'The server could not complete this request.' });
    } finally { active--; }
  });
  server.requestTimeout = 15_000; server.headersTimeout = 10_000; server.keepAliveTimeout = 5_000;
  return server;
}
