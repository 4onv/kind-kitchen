import { createHash, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { validateRecipePlan } from './recipe-plan.mjs';
import { recipeQueryKey } from '../mobile/src/recipeQuery.mjs';
import { withinDeadline } from './deadline.mjs';

// Bump this version whenever the recipe validation/safety contract changes.
const VERSION = 'recipe-v1';
const TTL = 7 * 86400;
const LEASE_SECONDS = 75;
const MAX_JSON = 200_000;
const cachedMessage = 'A saved Gemini cooking guide is ready. Ask your trusted helper to review the ingredients, measurements, and safety steps before cooking.';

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
  return { recipe: validateRecipePlan({ ...input, glossary, steps }, sources), provider: 'gemini', cached: true, message: cachedMessage };
}

export function createRecipeCache({ db, now = Date.now, pause = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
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
  const remember = (key, value, expiresAt) => {
    if (memory.size >= 40) memory.delete(memory.keys().next().value);
    memory.set(key, { value, expiresAt });
  };
  async function read(key, suppliedRow) {
    const hit = memory.get(key);
    if (hit && hit.expiresAt > seconds()) return hit.value;
    memory.delete(key);
    if (!db) return undefined;
    const row = suppliedRow || await dbFirst('SELECT recipe_json, expires_at FROM mobile_recipe_cache WHERE key = ?1', [key]);
    if (!row?.recipe_json) return undefined;
    try {
      if (!Number.isSafeInteger(row.expires_at) || typeof row.recipe_json !== 'string') throw Error('Invalid cache metadata.');
      if (row.expires_at <= seconds()) return undefined;
      if (row.recipe_json.length > MAX_JSON) throw Error('Oversized cache.');
      const value = validateCachedRecipe(JSON.parse(row.recipe_json));
      remember(key, value, row.expires_at); return value;
    } catch {
      await dbRun('UPDATE mobile_recipe_cache SET recipe_json = NULL, expires_at = 0 WHERE key = ?1 AND recipe_json = ?2 AND expires_at = ?3', [key, row.recipe_json, row.expires_at]);
      return undefined;
    }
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
          WHERE mobile_recipe_cache.lease_until <= ?4 AND mobile_recipe_cache.expires_at <= ?4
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
      // Paid admission occurs only for the elected request, after every cache.
      const generated = await generate();
      const validated = validateCachedRecipe(generated);
      const value = { ...generated, recipe: validated.recipe };
      const expiresAt = seconds() + TTL;
      if (db) {
        const json = JSON.stringify(validated);
        if (json.length > MAX_JSON) throw new RecipeCacheError('The recipe was too large to save. Please try a simpler meal.');
        // A storage outage must not discard a guide already validated for the phone.
        // Paid admission still fails closed before generation.
        try {
          await dbRun('UPDATE mobile_recipe_cache SET recipe_json = ?1, expires_at = ?2, lease_owner = NULL, lease_until = 0 WHERE key = ?3 AND lease_owner = ?4', [json, expiresAt, key, owner]);
          // Storage is bounded by the global paid-generation cap and a seven-day TTL.
          await dbRun('DELETE FROM mobile_recipe_cache WHERE key IN (SELECT key FROM mobile_recipe_cache WHERE expires_at < ?1 AND lease_until < ?1 LIMIT 40)', [seconds()]);
        } catch { /* Return the valid guide; a later request can retry storage. */ }
      }
      remember(key, validated, expiresAt);
      return value;
    } finally {
      if (db) await dbRun('UPDATE mobile_recipe_cache SET lease_owner = NULL, lease_until = 0 WHERE key = ?1 AND lease_owner = ?2', [key, owner]).catch(() => {});
    }
  }
  return {
    async getOrCreate(query, generate) {
      const key = createHash('sha256').update(`${VERSION}:${recipeQueryKey(query)}`).digest('hex');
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
