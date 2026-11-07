import { recipeQueryKey } from "./recipeQuery.mjs";

export type SearchHistoryItem = {
  id: string;
  originalQuery: string;
  normalizedQuery: string;
  recipeId: string;
  recipeTitle: string;
  createdAt: number;
};

export function parseSearchHistory(value: unknown): SearchHistoryItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is SearchHistoryItem => {
    if (!item || typeof item !== "object") return false;
    return ["id", "originalQuery", "normalizedQuery", "recipeId", "recipeTitle"].every(key =>
      typeof item[key] === "string" && item[key].trim().length > 0 && item[key].length <= 180,
    ) && Number.isSafeInteger(item.createdAt) && item.createdAt >= 0 &&
      recipeQueryKey(item.originalQuery) === recipeQueryKey(item.normalizedQuery);
  }).slice(0, 20);
}

/** Exact requests stay distinct, including allergies and ingredient exclusions. */
export function mergeSearchHistory(remote: SearchHistoryItem[], local: SearchHistoryItem[]): SearchHistoryItem[] {
  const seen = new Set<string>();
  return [...remote, ...local].filter(item => {
    const key = recipeQueryKey(item.originalQuery);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 20);
}
