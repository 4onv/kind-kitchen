// Canonical skills and their common recipe spellings. IDs stay in terms.json;
// recipe-specific glossary entries can supply their own ID and explanation.
const aliases = {
  drain: ["drain", "drains", "drained", "draining", "strain", "strained", "straining"],
  rinse: ["rinse", "rinses", "rinsed", "rinsing"],
  mash: ["mash", "mashes", "mashed", "mashing"],
  stir: ["stir", "stirs", "stirred", "stirring", "mix", "mixes", "mixed", "mixing"],
  spread: ["spread", "spreads", "spreading"],
  fold: ["fold a wrap", "fold the wrap", "fold a tortilla", "fold the tortilla"],
  "fold-mixture": ["fold", "folds", "folded", "folding", "fold in", "folding in", "fold a mixture"],
  preheat: ["preheat", "preheats", "preheated", "preheating", "pre heat"],
  "oven-mitt": ["oven mitt", "oven mitts", "oven glove", "oven gloves"],
  tablespoon: ["tablespoon", "tablespoons", "tbsp", "tbsps", "15 mL measuring spoon"],
  teaspoon: ["teaspoon", "teaspoons", "tsp", "tsps", "5 mL measuring spoon"],
  cup: ["metric cup", "metric cups", "measuring cup", "measuring cups", "cup", "cups"],
  "half-teaspoon": ["half a teaspoon", "half teaspoon", "half teaspoons", "1/2 teaspoon", "1/2 teaspoons", "1/2 tsp", "½ tsp", "½ teaspoon"],
  "quarter-teaspoon": ["quarter of a teaspoon", "quarter teaspoon", "1/4 teaspoon", "1/4 teaspoons", "1/4 tsp", "¼ tsp", "¼ teaspoon"],
  "half-cup": ["half a metric cup", "half a cup", "half cup", "1/2 metric cup", "1/2 cup", "½ cup"],
  "level-spoon": ["level a measuring spoon", "level spoon", "level teaspoon", "level tablespoon", "level", "levelled", "leveled", "levelling", "leveling"],
  "measure-liquid": ["measure a liquid", "measuring jug", "measuring jugs"],
  "grams-and-ml": ["grams", "gram", "g", "kilogram", "kilograms", "kg", "millilitre", "millilitres", "milliliter", "milliliters", "mL", "litre", "litres", "liter", "liters"],
  "tare-scale": ["tare", "tared", "zero the scale", "kitchen scale", "digital scale"],
  colander: ["colander", "colanders", "strainer", "strainers", "sieve", "sieves"],
  shred: ["shred", "shreds", "shredded", "shredding"],
  dice: ["dice", "dices", "diced", "dicing"],
  mince: ["mince", "minces", "minced", "mincing"],
  chop: ["chop", "chops", "chopped", "chopping"],
  slice: ["slice", "slices", "sliced", "slicing"],
  grate: ["grate", "grates", "grated", "grating"],
  peel: ["peel", "peels", "peeled", "peeling"],
  saute: ["sauté", "sautés", "sautéed", "sautéing", "saute", "sauteed", "sauteing"],
  simmer: ["simmer", "simmers", "simmered", "simmering"],
  boil: ["boil", "boils", "boiled", "boiling", "rolling boil"],
  bake: ["bake", "bakes", "baked", "baking"],
  roast: ["roast", "roasts", "roasted", "roasting"],
  broil: ["broil", "broils", "broiled", "broiling"],
  steam: ["steam", "steams", "steamed", "steaming"],
  whisk: ["whisk", "whisks", "whisked", "whisking"],
  blend: ["blend", "blends", "blended", "blending", "blender", "food processor"],
  knead: ["knead", "kneads", "kneaded", "kneading"],
  drizzle: ["drizzle", "drizzles", "drizzled", "drizzling"],
  season: ["season", "seasons", "seasoned", "seasoning"],
  refrigerate: ["refrigerate", "refrigerated", "refrigerating", "refrigerator", "fridge"],
  thaw: ["thaw", "thawed", "thawing", "defrost", "defrosted", "defrosting"],
  perishable: ["perishable", "perishables"],
  airtight: ["airtight", "air tight"],
  thermometer: ["thermometer", "food thermometer", "digital food thermometer"],
  "cutting-board": ["cutting board", "chopping board"],
  spatula: ["spatula", "spatulas"],
  "frying-pan": ["frying pan", "fry pan", "skillet", "pan"],
  saucepan: ["saucepan", "sauce pot", "pot"],
  grater: ["grater", "graters", "box grater"],
  peeler: ["peeler", "peelers", "vegetable peeler"],
  knife: ["knife", "knives", "kitchen knife"],
  bowl: ["bowl", "bowls", "mixing bowl"],
  spoon: ["spoon", "spoons", "mixing spoon", "eating spoon"],
  "ready-to-eat": ["ready to eat", "ready-to-eat", "fully cooked", "precooked", "pre cooked"],
};
const key = value => value.toLowerCase().replace(/½/g, "1/2").replace(/¼/g, "1/4")
  .normalize("NFD").replace(/\p{M}/gu, "").replace(/[‐‑–—-]/g, " ")
  .replace(/\s*\/\s*/g, "/").replace(/\s+/g, " ").trim();
const canonicalForTitle = new Map(Object.entries(aliases).flatMap(([id, values]) => values.map(value => [key(value), id])));
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const vowel = { a: "[aàáâä]", e: "[eèéêë]", i: "[iìíîï]", o: "[oòóôö]", u: "[uùúûü]" };
const patternFor = value => value.split(/(1\/2|1\/4)/).map(part => part === "1/2" ? "(?:1\\s*/\\s*2|½)" : part === "1/4" ? "(?:1\\s*/\\s*4|¼)" : [...part].map(char => char === " " ? "[\\s‐‑–—-]+" : char === "/" ? "\\s*/\\s*" : (vowel[char] || escape(char))).join("")).join("");
const wordCharacter = value => !!value && /[\p{L}\p{N}\p{M}_]/u.test(value);

export function technicalTermAliases(term) {
  const title = key(term.title);
  return [...new Set([...(aliases[term.id] || aliases[canonicalForTitle.get(title)] || []), title].map(key))];
}

/** Split into original substrings. No rewriting, lowercasing, or punctuation loss. */
export function technicalTermSegments(text, terms) {
  if (!text) return [];
  const dictionary = new Map();
  for (const term of terms) {
    if (!term || typeof term.id !== "string" || typeof term.title !== "string") continue;
    for (const normalized of technicalTermAliases(term)) {
      if (normalized && normalized.length <= 100) dictionary.set(normalized, term);
    }
  }
  if (!dictionary.size) return [{ text }];
  const variants = [...dictionary.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(variants.map(patternFor).join("|"), "giu");
  const result = []; let end = 0;
  let match;
  while ((match = pattern.exec(text))) {
    const start = match.index, finish = start + match[0].length, matchedKey = key(match[0]);
    const before = [...text.slice(0, start)].at(-1), after = [...text.slice(finish)][0];
    const compactUnit = /^(?:g|kg|ml|tsp|tsps|tbsp|tbsps)$/.test(matchedKey) && /\d/u.test(before || "");
    if ((wordCharacter(before) && !compactUnit) || wordCharacter(after)) {
      pattern.lastIndex = start + 1;
      continue;
    }
    let term = dictionary.get(matchedKey);
    if (!term) continue;
    // The wrap skill is different from gently folding a mixture.
    if (/^fold(?:s|ed|ing)?$/.test(matchedKey) && /\b(?:wrap|tortilla)\b/i.test(text))
      term = terms.find(item => item.id === "fold") || term;
    if (start > end) result.push({ text: text.slice(end, start) });
    result.push({ text: text.slice(start, finish), term });
    end = finish;
  }
  if (end < text.length) result.push({ text: text.slice(end) });
  return result;
}
