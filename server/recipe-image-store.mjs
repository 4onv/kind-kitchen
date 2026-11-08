import { randomUUID } from 'node:crypto';
import { generateRecipeImage, recipeImageKey, RecipeImageError, MAX_RECIPE_IMAGE_BYTES } from './recipe-image.mjs';
import { withinDeadline } from './deadline.mjs';

const LEASE_SECONDS = 50;
const mimeTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
const providers = new Set(['commons', 'gemini', 'cloudflare']);
const objectKey = key => `dish-images/${key}`;
const failures = {
  RECIPE_IMAGE_RATE_LIMIT: [429, 'The image service has reached its current usage limit. Please try later.'],
  RECIPE_IMAGE_BILLING_REQUIRED: [503, 'Image generation needs billing enabled on the configured provider account.'],
  RECIPE_IMAGE_ACCESS_REQUIRED: [503, 'This server account does not currently have access to image generation.'],
  RECIPE_IMAGE_MODEL_UNAVAILABLE: [503, 'The configured image model is unavailable.'],
  RECIPE_IMAGE_NOT_CONFIGURED: [503, 'Dish image generation is not connected.'],
  RECIPE_IMAGE_BLOCKED: [422, 'The image service could not generate an image for this dish.'],
  RECIPE_IMAGE_INVALID_OUTPUT: [502, 'The image service did not return a usable generated dish image.'],
  RECIPE_IMAGE_TOO_LARGE: [502, 'The generated image was too large to use.'],
  RECIPE_IMAGE_TIMEOUT: [503, 'The dish image took too long to create. You can keep using the recipe.'],
  RECIPE_IMAGE_CANCELLED: [503, 'Dish image generation was interrupted. Please try again shortly.'],
  RECIPE_IMAGE_STORAGE_UNAVAILABLE: [503, 'Saved dish images are temporarily unavailable. Please try again shortly.'],
  RECIPE_IMAGE_UNAVAILABLE: [503, 'The image service could not create the dish image right now. You can keep using the recipe.'],
  RECIPE_PHOTO_UNAVAILABLE: [404, 'A matching dish photograph was not found. You can keep using the recipe.'],
  RECIPE_PHOTO_UPSTREAM: [503, 'The photograph service is temporarily unavailable. Please try again shortly.'],
  RECIPE_PHOTO_TIMEOUT: [503, 'The photograph search took too long. You can keep using the recipe.'],
  RECIPE_PHOTO_CANCELLED: [503, 'The photograph search was interrupted. Please try again shortly.'],
};
const failure = (code, retryAfter) => {
  const known = failures[code] || failures.RECIPE_IMAGE_UNAVAILABLE;
  return new RecipeImageError(known[0], failures[code] ? code : 'RECIPE_IMAGE_UNAVAILABLE', known[1], retryAfter);
};
const storageError = () => failure('RECIPE_IMAGE_STORAGE_UNAVAILABLE', 15);
const safeKey = key => typeof key === 'string' && /^[a-f0-9]{64}$/.test(key);
function attribution(value) {
  if (!value || typeof value !== 'object') return null;
  const output = {};
  for (const [name, max] of [['sourceUrl', 700], ['creator', 300], ['license', 160], ['licenseUrl', 700]]) {
    if (typeof value[name] !== 'string' || !value[name].trim() || value[name].length > max || /[\u0000-\u001f]/.test(value[name])) return null;
    output[name] = value[name].trim();
  }
  for (const name of ['sourceUrl', 'licenseUrl']) {
    try {
      const url = new URL(output[name]);
      if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname.includes('.')) return null;
      output[name] = url.href;
    } catch { return null; }
  }
  // R2 custom metadata has a 2 KiB total bound, including its other fields.
  return new TextEncoder().encode(JSON.stringify(output)).length <= 1600 ? output : null;
}
function descriptor(key, object) {
  const metadata = object?.customMetadata;
  if (!object || object.key !== objectKey(key) || !Number.isSafeInteger(object.size) || object.size < 1 || object.size > MAX_RECIPE_IMAGE_BYTES ||
      !mimeTypes.has(object.httpMetadata?.contentType) || metadata?.recipeKey !== key || !providers.has(metadata.provider)) return null;
  if (metadata.provider === 'commons') {
    let credits;
    try { credits = attribution(JSON.parse(metadata.attribution)); } catch { return null; }
    return metadata.generated === 'false' && credits ? { key, mimeType: object.httpMetadata.contentType, generated: false, provider: 'commons', ...credits } : null;
  }
  return metadata.generated === 'true' ? { key, mimeType: object.httpMetadata.contentType, generated: true, provider: metadata.provider } : null;
}
function cooldown(error) {
  if (error?.code === 'RECIPE_PHOTO_UNAVAILABLE' || error?.code === 'photo_unavailable') return 86400;
  if (error?.code === 'RECIPE_IMAGE_RATE_LIMIT') return Math.min(3600, Math.max(60, Number(error.retryAfter) || 60));
  if (/BILLING|ACCESS|MODEL|NOT_CONFIGURED|BLOCKED/.test(error?.code || '')) return 3600;
  if (error?.code === 'RECIPE_IMAGE_CANCELLED' || error?.code === 'RECIPE_PHOTO_CANCELLED') return 5;
  return error?.status === 502 ? 300 : 60;
}

/** Durable per-recipe coordination. Never shares pending Worker I/O promises. */
export function createRecipeImageStore({ db, bucket, config, now = Date.now, fetchImpl = fetch, generateImage }) {
  const seconds = () => Math.floor(now() / 1000);
  function requireStorage() {
    if (!db?.prepare || !bucket?.head || !bucket?.get || !bucket?.put) throw storageError();
  }
  const first = (sql, args) => withinDeadline(() => db.prepare(sql).bind(...args).first(), 2000, storageError).catch(() => { throw storageError(); });
  const run = (sql, args) => withinDeadline(() => db.prepare(sql).bind(...args).run(), 2000, storageError).catch(() => { throw storageError(); });
  const r2 = work => withinDeadline(work, 4000, storageError).catch(() => { throw storageError(); });
  const read = key => first('SELECT object_key, mime_type, lease_until, retry_at, error_message FROM mobile_recipe_images WHERE key = ?1', [key]);
  function state(key, row) {
    if (!row) return null;
    if (!Number.isSafeInteger(row.lease_until) || row.lease_until < 0 || !Number.isSafeInteger(row.retry_at) || row.retry_at < 0) throw storageError();
    if (row.retry_at > seconds()) {
      let code;
      try { code = JSON.parse(row.error_message || '{}').code; } catch { /* Corrupt details never reach clients. */ }
      throw failure(code, row.retry_at - seconds());
    }
    return row.lease_until > seconds() ? { status: 'pending', key, retryAfter: 3 } : null;
  }
  async function cached(key) {
    const object = await r2(() => bucket.head(objectKey(key)));
    if (!object) return null;
    const value = descriptor(key, object);
    if (!value) throw storageError();
    // R2 is authoritative for an already completed file. This also recovers an
    // upload whose later D1 metadata write failed, without another paid call.
    return { ...value, cached: true };
  }
  return {
    async getImage(key) {
      if (!safeKey(key)) throw new RecipeImageError(400, 'RECIPE_IMAGE_INVALID_KEY', 'Provide a valid dish image key.');
      if (!bucket?.get) throw storageError();
      const object = await r2(() => bucket.get(objectKey(key)));
      if (!object) return null;
      const value = descriptor(key, object);
      if (!value || !object.body) {
        void object.body?.cancel().catch(() => {});
        return null;
      }
      return { ...value, body: object.body, size: object.size, etag: object.httpEtag };
    },
    async getOrCreate(recipe, { beforeGenerate = async () => {}, signal } = {}) {
      requireStorage();
      const key = recipeImageKey(recipe);
      const existing = await cached(key);
      if (existing) return existing;
      let row = await read(key);
      if (row?.object_key !== null && row?.object_key !== undefined) {
        // A missing R2 file cannot leave a permanently unclaimable ready row.
        await run('UPDATE mobile_recipe_images SET object_key = NULL, mime_type = NULL WHERE key = ?1 AND object_key = ?2', [key, row.object_key]);
        row = { ...row, object_key: null, mime_type: null };
      }
      const current = state(key, row);
      if (current) return current;
      const owner = randomUUID(), time = seconds();
      const claim = await first(`INSERT INTO mobile_recipe_images (key, object_key, mime_type, lease_owner, lease_until, retry_at, error_message)
        VALUES (?1, NULL, NULL, ?2, ?3, 0, NULL)
        ON CONFLICT(key) DO UPDATE SET lease_owner = excluded.lease_owner, lease_until = excluded.lease_until, retry_at = 0, error_message = NULL
        WHERE mobile_recipe_images.object_key IS NULL AND mobile_recipe_images.lease_until <= ?4 AND mobile_recipe_images.retry_at <= ?4
        RETURNING lease_owner`, [key, owner, time + LEASE_SECONDS, time]);
      if (!claim) {
        const shared = await cached(key);
        if (shared) return shared;
        return state(key, await read(key)) || { status: 'pending', key, retryAfter: 3 };
      }
      let attempted = false;
      try {
        // Admission happens only after a durable lease and every reuse path.
        // A user's quota rejection must not impose a cooldown on other users.
        await withinDeadline(beforeGenerate, 2000, storageError);
        attempted = true;
        let result;
        if (generateImage) result = await generateImage(recipe, { config, fetchImpl, signal });
        else if ((config.RECIPE_IMAGE_PROVIDER || 'commons') === 'commons') {
          const { findRecipePhoto } = await import('./recipe-photo.mjs');
          result = await findRecipePhoto(recipe, { fetchImpl, signal });
        } else if (config.RECIPE_IMAGE_PROVIDER === 'gemini') result = await generateRecipeImage(recipe, { config, fetchImpl, signal });
        else throw failure('RECIPE_IMAGE_NOT_CONFIGURED');
        if ((result?.key && result.key !== key) || !providers.has(result.provider) || result.generated !== (result.provider !== 'commons') || !mimeTypes.has(result.mimeType) ||
            !(result.bytes instanceof Uint8Array) || !result.bytes.byteLength || result.bytes.byteLength > MAX_RECIPE_IMAGE_BYTES) throw failure('RECIPE_IMAGE_INVALID_OUTPUT');
        const credits = result.provider === 'commons' ? attribution(result) : undefined;
        if (result.provider === 'commons' && !credits) throw failure('RECIPE_IMAGE_INVALID_OUTPUT');
        const stored = await r2(() => bucket.put(objectKey(key), result.bytes, {
          onlyIf: new Headers({ 'If-None-Match': '*' }),
          httpMetadata: { contentType: result.mimeType, cacheControl: 'public, max-age=31536000, immutable' },
          customMetadata: { recipeKey: key, generated: String(result.generated), provider: result.provider, ...(credits ? { attribution: JSON.stringify(credits) } : { model: result.model }) },
        }));
        const value = descriptor(key, stored || await r2(() => bucket.head(objectKey(key))));
        if (!value) throw storageError();
        // Once R2 has the file, metadata failure must not trigger regeneration.
        await run('UPDATE mobile_recipe_images SET object_key = ?1, mime_type = ?2, lease_owner = NULL, lease_until = 0, retry_at = 0, error_message = NULL WHERE key = ?3 AND lease_owner = ?4', [objectKey(key), value.mimeType, key, owner]).catch(() => {});
        return { ...value, cached: stored === null };
      } catch (error) {
        if (!attempted) throw error;
        const safe = failure(Object.hasOwn(failures, error?.code ?? '') ? error.code : error?.code === 'photo_unavailable' ? 'RECIPE_PHOTO_UNAVAILABLE' : 'RECIPE_IMAGE_UNAVAILABLE', cooldown(error));
        await run('UPDATE mobile_recipe_images SET lease_owner = NULL, lease_until = 0, retry_at = ?1, error_message = ?2 WHERE key = ?3 AND lease_owner = ?4', [seconds() + safe.retryAfter, JSON.stringify({ code: safe.code }), key, owner]).catch(() => {});
        throw safe;
      } finally {
        await run('UPDATE mobile_recipe_images SET lease_owner = NULL, lease_until = 0 WHERE key = ?1 AND lease_owner = ?2', [key, owner]).catch(() => {});
      }
    },
  };
}
