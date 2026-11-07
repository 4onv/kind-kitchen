import type { Recipe } from "./types";
import terms from "./terms.json";

const text = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;
const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(text);
const visuals = new Set([
  "wash",
  "measure",
  "cup",
  "rinse",
  "mash",
  "mix",
  "spread",
  "fold",
  "cut",
  "heat",
  "serve",
  "gather",
]);
const object = (v: unknown): v is Record<string, any> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** Reject malformed network or stored data before it can reach the cooking UI. */
export function parseGeneratedRecipe(value: unknown): Recipe | null {
  if (!object(value) || value.origin !== "gemini") return null;
  for (const key of ["id", "title", "description", "color", "emoji"])
    if (!text(value[key])) return null;
  if (!/^#[0-9a-f]{6}$/i.test(value.color)) return null;
  if (!["No-cook", "Breakfast", "Warm meals"].includes(value.category))
    return null;
  if (
    !Number.isFinite(value.minutes) ||
    value.minutes <= 0 ||
    !Number.isInteger(value.servings) ||
    value.servings < 1
  )
    return null;
  if (![value.tags, value.allergens, value.tools].every(strings)) return null;
  if (
    !Array.isArray(value.ingredients) ||
    !value.ingredients.length ||
    value.ingredients.length > 40 ||
    !value.ingredients.every(
      (i) => object(i) && [i.id, i.name, i.amount, i.emoji].every(text),
    )
  )
    return null;
  if (
    !Array.isArray(value.glossary) ||
    value.glossary.length > 100 ||
    !value.glossary.every(
      (t) =>
        object(t) &&
        [t.id, t.title, t.description, t.tip].every(text) &&
        visuals.has(t.visual),
    )
  )
    return null;
  const ids = new Set([
    ...terms.map((t) => t.id),
    ...value.glossary.map((t) => t.id),
  ]);
  if (
    !Array.isArray(value.steps) ||
    !value.steps.length ||
    value.steps.length > 100
  )
    return null;
  if (
    !value.steps.every(
      (s) =>
        object(s) &&
        [s.id, s.title, s.instruction].every(text) &&
        visuals.has(s.visual) &&
        strings(s.terms) &&
        s.terms.every((id: string) => ids.has(id)) &&
        (s.timer == null ||
          (Number.isInteger(s.timer) && s.timer > 0 && s.timer <= 86400)) &&
        (s.safety == null ||
          (object(s.safety) &&
            text(s.safety.title) &&
            text(s.safety.message) &&
            typeof s.safety.helper === "boolean")) &&
        (!["cut", "heat"].includes(s.visual) || s.safety?.helper === true),
    )
  )
    return null;
  if (new Set(value.steps.map((s) => s.id)).size !== value.steps.length)
    return null;
  if (
    value.sources != null &&
    (!Array.isArray(value.sources) ||
      !value.sources.every(
        (s) =>
          object(s) &&
          text(s.title) &&
          typeof s.url === "string" &&
          /^https:\/\//.test(s.url),
      ))
  )
    return null;
  return value as Recipe;
}
