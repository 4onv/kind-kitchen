import { createHash, timingSafeEqual } from 'node:crypto';
import { validateCachedRecipe } from '../../server/recipe-cache.mjs';
import { validImageId, validateImageMetadata } from './image-metadata.mjs';

export const MAX_BODY = 220_000;
const keyPattern = /^[a-f0-9]{64}$/;
const tokenPattern = /^[A-Za-z0-9_-]{32,512}$/;
const sha = value => createHash('sha256').update(value).digest();
class RequestError extends Error { constructor(status, message) { super(message); this.status = status; } }

export function createRepository(pool) {
  const count = (hits, misses, stores) => pool.query(`INSERT INTO kind_kitchen_cache_stats (day, hits, misses, stores)
    VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, $1, $2, $3)
    ON CONFLICT (day) DO UPDATE SET hits = kind_kitchen_cache_stats.hits + EXCLUDED.hits,
      misses = kind_kitchen_cache_stats.misses + EXCLUDED.misses, stores = kind_kitchen_cache_stats.stores + EXCLUDED.stores`, [hits, misses, stores]);
  return {
    async ready() { await pool.query('SELECT cache_key FROM kind_kitchen_shared_recipes LIMIT 0'); await pool.query('SELECT day FROM kind_kitchen_cache_stats LIMIT 0'); await pool.query('SELECT image_id FROM kind_kitchen_recipe_images LIMIT 0'); },
    async lookup(key) {
      const result = await pool.query('SELECT payload FROM kind_kitchen_shared_recipes WHERE cache_key = $1', [key]);
      const value = result.rows[0]?.payload ?? null;
      await count(value ? 1 : 0, value ? 0 : 1, 0).catch(() => {});
      return value;
    },
    async store(key, value) {
      await pool.query(`INSERT INTO kind_kitchen_shared_recipes (cache_key, payload) VALUES ($1, $2::jsonb)
        ON CONFLICT (cache_key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()`, [key, JSON.stringify(value)]);
      await count(0, 0, 1).catch(() => {});
    },
    async stats() {
      const result = await pool.query(`SELECT day::text, hits::text, misses::text, stores::text FROM kind_kitchen_cache_stats
        WHERE day >= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 30 ORDER BY day DESC LIMIT 31`);
      return result.rows;
    },
    async lookupImage(key, id) {
      const result = await pool.query('SELECT metadata FROM kind_kitchen_recipe_images WHERE cache_key = $1 AND image_id = $2', [key, id]);
      return result.rows[0]?.metadata ?? null;
    },
    async storeImage(key, image) {
      await pool.query(`INSERT INTO kind_kitchen_recipe_images (cache_key, image_id, metadata) VALUES ($1, $2, $3::jsonb)
        ON CONFLICT (cache_key, image_id) DO UPDATE SET metadata = EXCLUDED.metadata, updated_at = now()`, [key, image.id, JSON.stringify(image)]);
    },
  };
}

async function body(req) {
  if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) throw new RequestError(415, 'Send application/json.');
  if (req.headers['content-encoding'] && req.headers['content-encoding'] !== 'identity') throw new RequestError(415, 'Compressed bodies are not supported.');
  if (Number(req.headers['content-length']) > MAX_BODY) throw new RequestError(413, 'Request too large.');
  let bytes = 0; const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > MAX_BODY) throw new RequestError(413, 'Request too large.');
    chunks.push(chunk);
  }
  let value;
  try { value = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new RequestError(400, 'Send a JSON object.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new RequestError(400, 'Send a JSON object.');
  return value;
}

/** No SQL, query text, user history, or database credentials cross this API. */
export function createBridge({ token, repository, validate = validateCachedRecipe }) {
  if (!tokenPattern.test(token || '')) throw Error('Configure a 32–512 character base64url bridge token.');
  const expected = sha(token);
  return async (req, res) => {
    const reply = (status, value) => {
      if (res.destroyed || res.writableEnded) return;
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify(value));
    };
    try {
      if (req.url === '/health' && req.method === 'GET') return reply(200, { ok: true, service: 'kind-kitchen-tiger-bridge', databaseChecked: false });
      const authorization = req.headers.authorization || '';
      const candidate = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
      if (candidate.length > 512 || !timingSafeEqual(expected, sha(candidate))) return reply(401, { error: 'Unauthorized.' });
      if (req.url === '/ready' && req.method === 'GET') { await repository.ready(); return reply(200, { ok: true, databaseChecked: true }); }
      if (req.url === '/v1/stats' && req.method === 'GET') return reply(200, { days: await repository.stats() });
      const lookup = req.url === '/v1/cache/lookup' && req.method === 'POST';
      const store = req.url === '/v1/cache' && req.method === 'PUT';
      const lookupImage = req.url === '/v1/images/lookup' && req.method === 'POST';
      const storeImage = req.url === '/v1/images' && req.method === 'PUT';
      if (!lookup && !store && !lookupImage && !storeImage) return reply(404, { error: 'Not found.' });
      const input = await body(req);
      const fields = storeImage ? ['key', 'image'] : lookupImage ? ['key', 'id'] : store ? ['key', 'value'] : ['key'];
      if (typeof input.key !== 'string' || !keyPattern.test(input.key) || Object.keys(input).some(key => !fields.includes(key))) throw new RequestError(400, 'Send only a hashed cache key and the expected recipe value.');
      if (lookupImage) {
        if (!validImageId(input.id)) throw new RequestError(400, 'Send an image ID.');
        const image = await repository.lookupImage(input.key, input.id);
        if (image === null) return reply(200, { image: null });
        try { const safe = validateImageMetadata(image); if (safe.id !== input.id) throw Error(); return reply(200, { image: safe }); }
        catch { return reply(200, { image: null }); }
      }
      if (storeImage) {
        let image;
        try { image = validateImageMetadata(input.image); } catch { throw new RequestError(422, 'Image metadata needs valid public URLs and attribution.'); }
        await repository.storeImage(input.key, image);
        return reply(200, { stored: true });
      }
      if (lookup) {
        const value = await repository.lookup(input.key);
        if (value === null) return reply(200, { value: null });
        try { return reply(200, { value: validate(value) }); }
        catch { return reply(200, { value: null }); }
      }
      let value;
      try { value = validate(input.value); } catch { throw new RequestError(422, 'The recipe did not pass validation.'); }
      if (Buffer.byteLength(JSON.stringify(value)) > MAX_BODY - 1024) throw new RequestError(413, 'Recipe too large.');
      await repository.store(input.key, value);
      return reply(200, { stored: true });
    } catch (error) {
      reply(error instanceof RequestError ? error.status : 503, { error: error instanceof RequestError ? error.message : 'Database temporarily unavailable.' });
    }
  };
}
