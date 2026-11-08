import records from './recipe-library.json' with { type: 'json' };
import { normalizeMetricCupLabels, validateRecipePlan } from './recipe-plan.mjs';
import { recipeQueryKey } from '../mobile/src/recipeQuery.mjs';

// Only these complete, conservatively spelling-corrected queries match.
// Do not remove punctuation or modifiers:
// "taco without cheese", allergies, servings and protein changes need generation.
const normalizeAlias = recipeQueryKey;
const guides = new Map();

for (const record of records) {
  const recipe = validateRecipePlan(normalizeMetricCupLabels(record.recipe), record.references || []);
  const value = {
    recipe,
    provider: 'gemini',
    cached: true,
    message: 'A previously generated Gemini guide is ready. Its steps were edited for clarity. Ask your trusted helper to review the ingredients, measurements, and safety steps before cooking.',
  };
  for (const alias of record.aliases) {
    const key = normalizeAlias(alias);
    if (guides.has(key)) throw new Error('Duplicate reusable recipe alias.');
    guides.set(key, value);
  }
}

/** Returns an isolated guide; callers cannot mutate the library's next result. */
export function getReusableRecipe(query) {
  if (typeof query !== 'string') return undefined;
  const value = guides.get(normalizeAlias(query));
  return value ? structuredClone(value) : undefined;
}
