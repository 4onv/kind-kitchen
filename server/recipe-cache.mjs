import { createHash, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { validateRecipePlan } from './recipe-plan.mjs';
import { recipeQueryKey } from '../mobile/src/recipeQuery.mjs';
import { withinDeadline } from './deadline.mjs';

// Bump this version whenever the recipe validation/safety contract changes.
const VERSION = 'recipe-v1';
const MEMORY_TTL = 5 * 60;
const LEASE_SECONDS = 75;
const MAX_JSON = 200_000;
const cachedMessage = 'A shared Gemini cooking guide for this exact request is ready. Ask your trusted helper to review the ingredients, measurements, and safety steps before cooking.';
const reuseMetadata = () => ({ scope: 'shared', matchedBy: 'exact-request', validation: 'machine-checked', helperReviewRequired: true });

export class RecipeCacheError extends Error {
  constructor(message, code = 'RECIPE_CACHE_UNAVAILABLE', retryAfter) {
    super(message); this.status = 503; this.code = code; this.retryAfter = retryAfter;
  }
}

// Wire IDs are namespaced. Restore short glossary IDs before validating to keep
// IDs stable over repeated durable-cache reads. Never trust persisted JSON alone.
export function validateCachedRecipe(value) {
  if (!value || value.provider !== 'gemini' || !value.recipe) throw Error('Invalid cached recipe.');
  const input = value.recipe;
  if (!Array.isArray(input.glossary) || !Array.isArray(input.steps)) throw Error('Invalid cached recipe.');
  // The validator appends trusted help-* definitions beyond the model's 30-entry
  // input bound. Rebuild those from instructions instead of feeding them back as
  // model-authored entries (or accepting their persisted explanatory text).
  const automatic = new Set(input.glossary.filter(term => /^(?:ai-[a-f0-9]{20}-)?help-[a-z0-9-]+$/.test(term.id)).map(term => term.id));
  const custom = input.glossary.filter(term => !automatic.has(term.id));
  const ids = new Map(custom.map((term, index) => [term.id, `term-${index + 1}`]));
  const glossary = custom.map(term => ({ ...term, id: ids.get(term.id) }));
  const steps = input.steps.map(step => ({ ...step, terms: step.terms?.filter(id => !automatic.has(id)).map(id => ids.get(id) || id) }));
  const sources = (Array.isArray(input.sources) ? input.sources : []).slice(0, 8).filter(source => {
    try {
      const url = new URL(source.url);
      return typeof source.title === 'string' && source.title.length <= 200 && source.url.length <= 2048 &&
        url.protocol === 'https:' && !url.username && !url.password && !url.port && url.hostname.includes('.') &&
        !isIP(url.hostname.replace(/^\[|\]$/g, '')) && !/\.(?:local|localhost|internal|test)$/i.test(url.hostname);
    } catch { return false; }
  }).map(source => ({ title: source.title, url: source.url }));
  return { recipe: validateRecipePlan({ ...input, glossary, steps }, sources), provider: 'gemini', cached: true, reuse: reuseMetadata(), message: cachedMessage };
}

export function createRecipeCache({ db, externalCache, now = Date.now, pause = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  const memory = new Map(), pending = new Map();
  const seconds = () => Math.floor(now() / 1000);
  const dbFirst = async (sql, args) => {
    try { return await withinDeadline(() => db.prepare(sql).bind(...args).first(), 2000, () => new Error('Storage timeout')); }
    catch { throw new RecipeCacheError('Saved recipes are temporarily unavailable. Please try again shortly.'); }
  };
  const dbRun = async (sql, args) => {
    try { return await withinDeadline(() => db.prepare(sql).bind(...args).run(), 2000, () => new Error('Storage timeout')); }
    catch { throw new RecipeCacheError('Saved recipes are temporarily unavailable. Please try again shortly.'); }
  };
  const remember = (key, value) => {
    if (memory.size >= 40) memory.delete(memory.keys().next().value);
    memory.set(key, { value, expiresAt: seconds() + MEMORY_TTL });
  };
  async function read(key, suppliedRow) {
    const hit = memory.get(key);
    if (hit && hit.expiresAt > seconds()) return hit.value;
    memory.delete(key);
    if (!db) return undefined;
    const row = suppliedRow || await dbFirst('SELECT recipe_json, expires_at FROM mobile_recipe_cache WHERE key = ?1', [key]);
    if (!row || row.recipe_json === null) return undefined;
    let value;
    try {
      if (!Number.isSafeInteger(row.expires_at) || row.expires_at < 0 || typeof row.recipe_json !== 'string') throw Error('Invalid cache metadata.');
      if (row.recipe_json.length > MAX_JSON) throw Error('Oversized cache.');
      value = validateCachedRecipe(JSON.parse(row.recipe_json));
    } catch {
      await dbRun('UPDATE mobile_recipe_cache SET recipe_json = NULL, expires_at = 0 WHERE key = ?1 AND recipe_json = ?2 AND expires_at = ?3', [key, row.recipe_json, row.expires_at]);
      return undefined;
    }
    // Zero marks a persistent validated guide. Legacy seven-day entries remain
    // useful, even after their old expiry, but must pass today's validation first.
    // A promotion write failing must not discard a valid guide or erase its row.
    if (row.expires_at !== 0) await dbRun('UPDATE mobile_recipe_cache SET expires_at = 0 WHERE key = ?1 AND recipe_json = ?2 AND expires_at = ?3', [key, row.recipe_json, row.expires_at]).catch(() => {});
    remember(key, value); return value;
  }
  async function obtain(key, generate) {
    const hit = await read(key);
    if (hit) return { ...hit, cached: true, message: cachedMessage };
    let owner;
    if (db) {
      owner = randomUUID();
      // One D1 UPSERT elects the only provider caller, including across workers.
      const current = seconds();
      const claim = await dbFirst(`INSERT INTO mobile_recipe_cache (key, recipe_json, expires_at, lease_owner, lease_until)
          VALUES (?1, NULL, 0, ?2, ?3)
          ON CONFLICT(key) DO UPDATE SET lease_owner = excluded.lease_owner, lease_until = excluded.lease_until
          WHERE mobile_recipe_cache.lease_until <= ?4 AND mobile_recipe_cache.recipe_json IS NULL
          RETURNING lease_owner`, [key, owner, current + LEASE_SECONDS, current]);
      if (!claim) {
        const deadline = Date.now() + 60_000;
        for (let attempt = 0; attempt < 60 && Date.now() < deadline; attempt++) {
          const row = await dbFirst('SELECT recipe_json, expires_at, lease_until FROM mobile_recipe_cache WHERE key = ?1', [key]);
          const shared = await read(key, row);
          if (shared) return { ...shared, cached: true, message: cachedMessage };
          if (!row || row.lease_until <= seconds()) break;
          await pause(1000);
        }
        // Never start another long provider attempt at the end of this wait.
        throw new RecipeCacheError('This recipe is still being prepared or its previous attempt ended. Please try the same search again shortly.', 'RECIPE_IN_PROGRESS', 5);
      }
    }
    try {
      // Tiger Data is an optional independent shared copy. D1 stays the fastest
      // first read and owns the lease; only its elected miss asks the bridge.
      if (externalCache?.enabled) {
        let shared;
        try {
          const stored = await withinDeadline(() => externalCache.lookup(key), 1500, () => Error('External cache timeout'));
          if (stored) shared = validateCachedRecipe(stored);
        } catch { /* A bridge outage must not break recipe search. */ }
        if (shared) {
          if (db) await dbRun('UPDATE mobile_recipe_cache SET recipe_json = ?1, expires_at = 0, lease_owner = NULL, lease_until = 0 WHERE key = ?2 AND lease_owner = ?3', [JSON.stringify(shared), key, owner]).catch(() => {});
          remember(key, shared);
          return shared;
        }
      }
      // Paid admission occurs only for the elected request, after every cache.
      const generated = await generate();
      const validated = validateCachedRecipe(generated);
      const value = { ...generated, recipe: validated.recipe };
      if (db) {
        const json = JSON.stringify(validated);
        if (json.length > MAX_JSON) throw new RecipeCacheError('The recipe was too large to save. Please try a simpler meal.');
        // A storage outage must not discard a guide already validated for the phone.
        // Paid admission still fails closed before generation.
        try {
          await dbRun('UPDATE mobile_recipe_cache SET recipe_json = ?1, expires_at = ?2, lease_owner = NULL, lease_until = 0 WHERE key = ?3 AND lease_owner = ?4', [json, 0, key, owner]);
          // Keep successful guides; only abandoned empty leases are disposable.
          // Growth is limited by the global daily paid-generation cap.
          await dbRun('DELETE FROM mobile_recipe_cache WHERE key IN (SELECT key FROM mobile_recipe_cache WHERE recipe_json IS NULL AND lease_until < ?1 LIMIT 40)', [seconds()]);
        } catch { /* Return the valid guide; a later request can retry storage. */ }
      }
      remember(key, validated);
      if (externalCache?.enabled) {
        await withinDeadline(() => externalCache.store(key, validated), 1500, () => Error('External cache timeout')).catch(() => {});
      }
      return value;
    } finally {
      if (db) await dbRun('UPDATE mobile_recipe_cache SET lease_owner = NULL, lease_until = 0 WHERE key = ?1 AND lease_owner = ?2', [key, owner]).catch(() => {});
    }
  }
  return {
    async getOrCreate(query, generate, { sourceUrl } = {}) {
      // Preserve existing name-only hashes. URL paths/query values are case-
      // sensitive and must never pass through food typo or lower-case handling.
      const identity = sourceUrl
        ? `recipe-source-v2:${JSON.stringify([VERSION, recipeQueryKey(query), sourceUrl])}`
        : `${VERSION}:${recipeQueryKey(query)}`;
      const key = createHash('sha256').update(identity).digest('hex');
      // A disconnected Worker request can lose its promise continuations. Never
      // make a later cloud request await that request's in-flight I/O forever.
      // Completed values are safe to reuse; D1 elects the active provider caller.
      if (db) return structuredClone(await obtain(key, generate));
      if (!pending.has(key)) {
        const work = obtain(key, generate);
        pending.set(key, work);
        void work.finally(() => { if (pending.get(key) === work) pending.delete(key); }).catch(() => {});
      }
      return structuredClone(await pending.get(key));
    },
  };
}
