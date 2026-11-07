import { createHash } from 'node:crypto';
import { normalizeRecipeQuery, recipeQueryKey } from '../mobile/src/recipeQuery.mjs';

const RETENTION_MS = 30 * 86400 * 1000;
export function createSearchHistory({ db, now = Date.now }) {
  const run = (sql, args) => db.prepare(sql).bind(...args).run();
  return {
    async record(device, originalQuery, normalizedQuery, recipe) {
      if (!recipe || !/^[a-z0-9-]{1,100}$/.test(recipe.id) || typeof recipe.title !== 'string' || !recipe.title.trim() || recipe.title.length > 120) throw Error('Invalid history result.');
      const time = now();
      const id = createHash('sha256').update(JSON.stringify([device, recipeQueryKey(normalizedQuery), recipe.id])).digest('hex');
      await run(`INSERT INTO mobile_search_history (id, device, original_query, normalized_query, recipe_id, recipe_title, outcome, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
        ON CONFLICT(id) DO UPDATE SET original_query = excluded.original_query, normalized_query = excluded.normalized_query, recipe_title = excluded.recipe_title, created_at = excluded.created_at, expires_at = excluded.expires_at`, [id, device, originalQuery, normalizeRecipeQuery(normalizedQuery), recipe.id, recipe.title, 'success', time, time + RETENTION_MS]);
      await run('DELETE FROM mobile_search_history WHERE device = ?1 AND id NOT IN (SELECT id FROM mobile_search_history WHERE device = ?1 ORDER BY created_at DESC, id DESC LIMIT 20)', [device]);
      await run('DELETE FROM mobile_search_history WHERE id IN (SELECT id FROM mobile_search_history WHERE expires_at <= ?1 LIMIT 100)', [time]);
    },
    async list(device) {
      const result = await db.prepare('SELECT id, original_query AS originalQuery, normalized_query AS normalizedQuery, recipe_id AS recipeId, recipe_title AS recipeTitle, outcome, created_at AS createdAt FROM mobile_search_history WHERE device = ?1 AND expires_at > ?2 ORDER BY created_at DESC, id DESC LIMIT 20').bind(device, now()).all();
      return result.results;
    },
    async clear(device) { await run('DELETE FROM mobile_search_history WHERE device = ?1', [device]); },
  };
}
