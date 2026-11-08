import type { Term } from "./types";
import { technicalTermAliases } from "./technicalTerms.mjs";

const normalize = (value: string) => value.toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const ignored = new Set(["a", "an", "the", "how", "to", "do", "i", "use", "using", "what", "is", "are", "of", "please"]);
const relatedWords = [
  ["knife", "knives", "cut", "cutting", "chop", "chopping", "chopped", "slice", "slicing", "dice", "dicing", "mince"],
  ["measure", "measuring", "measurement", "measurements"],
  ["tablespoon", "tablespoons", "tbsp"],
  ["teaspoon", "teaspoons", "tsp"],
  ["spoon", "spoons"],
  ["cup", "cups"],
  ["millilitre", "millilitres", "milliliter", "milliliters", "ml"],
  ["gram", "grams", "g", "weight", "weigh", "weighing"],
  ["scale", "scales", "tare", "zero", "zeroing"],
  ["half", "halves"],
  ["quarter", "quarters"],
  ["level", "flat", "leveling", "levelling"],
  ["liquid", "liquids"],
  ["pour", "pouring"],
  ["drain", "draining", "strain", "straining", "strainer", "colander", "sieve"],
  ["boil", "boiling", "bubble", "bubbles", "bubbling"],
  ["mix", "mixing", "stir", "stirring"],
  ["wash", "washing", "rinse", "rinsing", "clean", "cleaning"],
  ["oven", "preheat", "preheating", "bake", "baking"],
  ["mash", "mashing", "crush", "crushing"],
  ["fold", "folding", "wrap", "wrapping"],
];

/** Search every saved explanation before grouping duplicate titles, so custom tips remain findable. */
export function searchLearningTerms(terms: readonly Term[], query: string): Term[] {
  const cleaned = normalize(query);
  const words = [...new Set(cleaned.split(" ").filter(word => word && !ignored.has(word)))];
  const ranked = terms.map((term, order) => {
    const title = normalize(term.title), description = normalize(term.description), tip = normalize(term.tip);
    const fields = [title.split(" "), description.split(" "), tip.split(" ")];
    let score = cleaned && title === cleaned ? 30 : 0;
    const exactAlias = cleaned && technicalTermAliases(term).some(alias => normalize(alias) === cleaned);
    if (exactAlias) score += 20;
    for (const word of words) {
      const aliases = relatedWords.find(group => group.includes(word) || (word.length >= 3 && group.some(alias => alias.startsWith(word)))) || [];
      const matching = fields.map((field, index) => {
        if (field.includes(word)) return [12, 5, 3][index];
        if (field.some(token => token.startsWith(word))) return [8, 3, 2][index];
        return field.some(token => aliases.includes(token)) ? [6, 2, 1][index] : 0;
      });
      const best = Math.max(...matching);
      if (!best && !exactAlias) return { term, title, score: -1, order };
      score += best;
    }
    return { term, title, score, order };
  }).filter(item => item.score >= 0).sort((a, b) => b.score - a.score || a.order - b.order);
  const seen = new Set<string>();
  return ranked.filter(item => {
    if (seen.has(item.title)) return false;
    seen.add(item.title);
    return true;
  }).map(item => item.term);
}
