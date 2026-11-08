import type { Recipe } from "./types";

export type PreparationCard = {
  id: string;
  kind: "cover" | "allergy" | "ingredient" | "amount" | "tool" | "review";
  text: string;
  itemId?: string;
  ingredient?: string;
  tool?: string;
};

/** Move explicit preparation qualifiers onto their own cards; never infer new ones. */
export function ingredientNameCards(name: string): string[] {
  if (name.length <= 40 || /\b(no|not|without|unless|if|only|except)\b/i.test(name)) return [`Find ${name}.`];
  const checks: string[] = [];
  let short = name;
  for (const [pattern, wording] of [
    [/\bfully cooked\b/gi, "fully cooked"],
    [/\bready[- ]to[- ]eat\b/gi, "ready-to-eat"],
    [/\bpre[- ]washed\b/gi, "pre-washed"],
    [/\(drained\)/gi, "drained"],
  ] as const) {
    if (pattern.test(short)) { checks.push(wording); short = short.replace(pattern, " "); }
  }
  short = short.replace(/\s*,\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!checks.length || !short) return [`Find ${name}.`];
  return [`Find ${short}.`, ...checks.map(check => `Use ${check} ${short.toLowerCase()}.`)];
}

/** Keep every amount and qualification, one food detail per card. */
export function preparationCards(recipe: Recipe): PreparationCard[] {
  return [
    { id: "cover", kind: "cover", text: recipe.title },
    { id: "labels", kind: "allergy", text: "Check every ingredient label with your helper." },
    ...recipe.allergens.map((name, index): PreparationCard => ({ id: `allergy-${index}`, kind: "allergy", text: `Contains: ${name}.` })),
    { id: "allergy-check", kind: "allergy", text: "If an ingredient is unsafe for you, choose another recipe." },
    ...recipe.ingredients.flatMap((item): PreparationCard[] => [
      ...ingredientNameCards(item.name).map((text, index): PreparationCard => ({ id: `find-${item.id}-${index}`, kind: "ingredient", text, itemId: item.id, ingredient: item.name })),
      { id: `amount-${item.id}`, kind: "amount", text: `You need ${item.amount}.`, itemId: item.id, ingredient: item.name },
    ]),
    ...recipe.tools.map((tool, index): PreparationCard => ({ id: `tool-${index}`, kind: "tool", text: `Find ${tool}.`, itemId: `tool-${index}`, tool })),
    { id: "review", kind: "review", text: "Check this recipe with your helper." },
  ];
}
