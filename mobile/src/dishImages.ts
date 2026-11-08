import type { Recipe } from "./types";

export type DishImage = {
  key: string; mimeType: "image/png" | "image/jpeg" | "image/webp";
  generated: boolean; provider: "gemini" | "cloudflare" | "commons";
  sourceUrl?: string; creator?: string; license?: string; licenseUrl?: string;
};
export function parseDishImage(value: unknown): DishImage | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.key !== "string" || !/^[a-f0-9]{64}$/.test(v.key) ||
      !["image/png", "image/jpeg", "image/webp"].includes(v.mimeType as string) ||
      !["gemini", "cloudflare", "commons"].includes(v.provider as string) ||
      typeof v.generated !== "boolean" || (v.provider === "commons") === v.generated) return null;
  const result: DishImage = { key: v.key, mimeType: v.mimeType as DishImage["mimeType"], provider: v.provider as DishImage["provider"], generated: v.generated };
  for (const key of ["creator", "license"] as const) {
    if (typeof v[key] === "string" && v[key].length <= 500) result[key] = v[key];
  }
  for (const key of ["sourceUrl", "licenseUrl"] as const) {
    if (typeof v[key] === "string" && v[key].length <= 2000) {
      try { const url = new URL(v[key]); if (url.protocol === "https:" && !url.username && !url.password) result[key] = url.href; } catch { /* No untrusted link. */ }
    }
  }
  if (result.provider === "commons" && (!result.sourceUrl || !result.creator || !result.license || !result.licenseUrl)) return null;
  return result;
}
// Exact content identity: editing ingredients, quantities or methods invalidates
// the phone's picture. IDs and search spelling alone must never choose a photo.
export function dishImageSignature(recipe: Recipe): string {
  return JSON.stringify(["dish-photo-v3", recipe.title, recipe.description, recipe.servings, recipe.tags,
    recipe.allergens, recipe.ingredients.map(i => [i.name, i.amount]), recipe.steps.map(s => s.instruction)]);
}
export function dishImageUrl(base: string, key: string): string {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid picture key.");
  const url = new URL(base.replace(/\/+$/, "") + "/dish-image");
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw Error("Invalid picture service.");
  url.searchParams.set("key", key);
  return url.href;
}
