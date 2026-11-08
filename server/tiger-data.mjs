import { validImageId, validateImageMetadata } from '../integrations/tiger-data/image-metadata.mjs';

const KEY = /^[a-f0-9]{64}$/;
const validKey = value => typeof value === 'string' && KEY.test(value);
const MAX_BYTES = 220_000;

/** Optional HTTPS cache. Every failure returns a miss so the caller can use D1. */
export function createTigerCache({ config = {}, validate, fetchImpl = fetch, now = Date.now, timeoutMs = 1200, circuitMs = 30_000 } = {}) {
  let base;
  try {
    const url = new URL(config.TIGER_BRIDGE_URL);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) throw Error();
    base = url.origin;
  } catch { /* An absent or invalid bridge leaves the existing cache in charge. */ }
  const token = config.TIGER_BRIDGE_TOKEN;
  const enabled = !!base && typeof token === 'string' && /^[A-Za-z0-9_-]{32,512}$/.test(token) && typeof validate === 'function';
  let failures = 0, openUntil = 0;
  const fail = () => { if (++failures >= 2) openUntil = now() + circuitMs; };
  async function request(path, body, method) {
    if (!enabled || now() < openUntil) return null;
    const controller = new AbortController();
    let timer, reader;
    try {
      const payload = JSON.stringify(body);
      if (new TextEncoder().encode(payload).byteLength > MAX_BYTES) return null;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(Error('Bridge timeout')); }, Math.min(2000, Math.max(50, timeoutMs)));
      });
      const work = async () => {
        const response = await fetchImpl(base + path, { method, redirect: 'manual', signal: controller.signal, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: payload });
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json') || Number(response.headers.get('content-length')) > MAX_BYTES) throw Error('Bridge unavailable');
        reader = response.body?.getReader();
        if (!reader) throw Error('Missing bridge body');
        const chunks = []; let bytes = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if ((bytes += value.byteLength) > MAX_BYTES) throw Error('Bridge response too large');
          chunks.push(value);
        }
        const all = new Uint8Array(bytes); let offset = 0;
        for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
        return JSON.parse(new TextDecoder().decode(all));
      };
      const result = await Promise.race([work(), timeout]);
      return result;
    } catch { fail(); return null; }
    finally { clearTimeout(timer); controller.abort(); if (reader) void reader.cancel().catch(() => {}); }
  }
  const success = () => { failures = 0; openUntil = 0; };
  return {
    enabled,
    async lookup(key) {
      if (!validKey(key)) return null;
      const result = await request('/v1/cache/lookup', { key }, 'POST');
      if (!result) return null;
      if (!Object.hasOwn(result, 'value')) { fail(); return null; }
      if (result.value === null) { success(); return null; }
      try { const value = validate(result.value); success(); return value; }
      catch { fail(); return null; }
    },
    async store(key, value) {
      if (!validKey(key) || !enabled) return false;
      let safe;
      try { safe = validate(value); } catch { return false; }
      const result = await request('/v1/cache', { key, value: safe }, 'PUT');
      if (result?.stored === true) { success(); return true; }
      if (result !== null) fail();
      return false;
    },
    async lookupImage(key, id) {
      if (!validKey(key) || !validImageId(id)) return null;
      const result = await request('/v1/images/lookup', { key, id }, 'POST');
      if (!result) return null;
      if (result.image === null) { success(); return null; }
      try {
        const image = validateImageMetadata(result.image);
        if (image.id !== id) throw Error('Mismatched image');
        success(); return image;
      } catch { fail(); return null; }
    },
    async storeImage(key, input) {
      if (!validKey(key) || !enabled) return false;
      let image;
      try { image = validateImageMetadata(input); } catch { return false; }
      const result = await request('/v1/images', { key, image }, 'PUT');
      if (result?.stored === true) { success(); return true; }
      if (result !== null) fail();
      return false;
    },
  };
}
