import { normalizeRecipeQuery, recipeQueryKey } from "./recipeQuery.mjs";

export type RecipeRequest = { originalQuery: string; normalizedQuery: string; recipeId: string; matchVersion: 2 };

// These aliases describe the actual bundled guides. Ingredients/tags are useful
// for browsing, but cannot establish that a saved guide is the requested dish.
const starterAliases: Record<string, string[]> = {
  "warm-pita-pizza": ["pizza", "pita pizza", "cheese pizza"],
  "banana-yogurt-bowl": ["banana yogurt", "banana yoghurt bowl"],
  "rainbow-chickpea-wraps": ["chickpea wraps", "chickpea wrap"],
  "cucumber-cream-cheese-sandwich": ["cucumber cream cheese sandwich"],
};

export function matchesExactRecipe(query: string, recipe: { id: string; title: string }): boolean {
  const key = recipeQueryKey(query);
  return key === recipeQueryKey(recipe.title) || !!starterAliases[recipe.id]?.includes(key);
}

export type RecipeSearchRequest = { query: string; sourceUrl?: string };
export function recipeSearchRequestKey(request: RecipeSearchRequest): string {
  return JSON.stringify([recipeQueryKey(request.query), request.sourceUrl || null]);
}

export function restoreRecipeRequests(value: unknown, recipeIds: Set<string>): RecipeRequest[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.filter((item): item is RecipeRequest => {
    // Older mappings could have been created by ingredient matching. Keep the
    // saved recipes, but do not reuse those unproven request-to-guide shortcuts.
    if (!item || item.matchVersion !== 2 || typeof item.originalQuery !== "string" || !item.originalQuery.trim() || item.originalQuery.length > 180 || typeof item.recipeId !== "string" || !recipeIds.has(item.recipeId)) return false;
    const key = recipeQueryKey(item.originalQuery);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 200).map(item => ({ originalQuery: item.originalQuery, normalizedQuery: normalizeRecipeQuery(item.originalQuery), recipeId: item.recipeId, matchVersion: 2 }));
}

export function rememberRecipeRequest(entries: RecipeRequest[], originalQuery: string, recipeId: string): RecipeRequest[] {
  const normalizedQuery = normalizeRecipeQuery(originalQuery), key = recipeQueryKey(normalizedQuery);
  return [{ originalQuery, normalizedQuery, recipeId, matchVersion: 2 as const }, ...entries.filter(item => recipeQueryKey(item.normalizedQuery) !== key)].slice(0, 200);
}

export function requestedRecipeId(entries: RecipeRequest[], query: string): string | undefined {
  const key = recipeQueryKey(query);
  return entries.find(item => recipeQueryKey(item.normalizedQuery) === key)?.recipeId;
}

/** Ingredient-name matching cannot prove that dietary, quantity, or method requests are met. */
export function requestNeedsExactMatch(query: string): boolean {
  return /\d|\b(no|not|without|free|allerg\w*|avoid\w*|except|exclud\w*|cannot|can['’]t|intoleran\w*|vegan|vegetarian|halal|kosher|servings?|portions?|people|raw|uncooked|unpasteur\w*|substitut\w*|less|low|under)\b/i.test(query);
}

export function recipeRetryDeadline(retryAfter: unknown, header: string | null, now = Date.now()): number {
  const seconds = typeof retryAfter === "number" ? retryAfter : NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return now + seconds * 1000;
  if (header?.trim()) {
    const headerSeconds = Number(header);
    if (Number.isFinite(headerSeconds) && headerSeconds >= 0) return now + headerSeconds * 1000;
    const date = Date.parse(header);
    if (Number.isFinite(date)) return Math.max(now, date);
  }
  return now + 60000;
}
