import type { Step, Term, Visual } from "./types";
import { technicalTermSegments } from "./technicalTerms.mjs";

export type MeasurementKind = "tablespoon" | "teaspoon" | "half-teaspoon" | "quarter-teaspoon" | "cup" | "half-cup" | "level-spoon" | "liquid" | "mass" | "scale";
export type SkillCard = { title: string; instruction: string; visual: Visual; measurement?: MeasurementKind; helper?: boolean; photo?: false };
const words = (value: string) => value.toLowerCase().replace(/[½]/g, " 1/2 ").replace(/[¼]/g, " 1/4 ").replace(/[–—-]/g, " ").replace(/\s+/g, " ").trim();

/** Metric measures used by this app, not a claim about every country's cup/spoon. */
export const METRIC_MEASURES = {
  teaspoon: { label: "1 teaspoon", short: "1 tsp", ml: 5 },
  tablespoon: { label: "1 tablespoon", short: "1 tbsp", ml: 15 },
  "half-teaspoon": { label: "½ teaspoon", short: "½ tsp", ml: 2.5 },
  "quarter-teaspoon": { label: "¼ teaspoon", short: "¼ tsp", ml: 1.25 },
  cup: { label: "1 metric cup", short: "1 cup", ml: 250 },
  "half-cup": { label: "½ metric cup", short: "½ cup", ml: 125 },
} as const;

function classifyMeasure(value: string): MeasurementKind | null {
  const text = words(value);
  if (/\b(tare|zero (?:the |a )?scale|kitchen scale|digital scale)\b/.test(text)) return "scale";
  if (/\b(grams?|kilograms?|weigh|weight)\b|\b\d+(?:\.\d+)?\s*(?:g|kg)\b/.test(text)) return "mass";
  if (/\blevel(?:ling|ing)?\b.*\b(spoon|measure|ingredient)|\blevel spoon\b/.test(text)) return "level-spoon";
  if (/\b(?:1\s*\/\s*4|quarter|one quarter)(?: of)?(?: a)?\s*(?:measuring )?(?:teaspoons?|tsp)\b/.test(text)) return "quarter-teaspoon";
  if (/\b(?:1\s*\/\s*2|half|one half)(?: of)?(?: a)?\s*(?:measuring )?(?:teaspoons?|tsp)\b/.test(text)) return "half-teaspoon";
  if (/\b(?:1\s*\/\s*2|half|one half)(?: of)?(?: a)?\s*(?:metric )?cups?\b/.test(text)) return "half-cup";
  if (/\b(tablespoons?|tbsp)\b/.test(text)) return "tablespoon";
  if (/\b(teaspoons?|tsp)\b/.test(text)) return "teaspoon";
  if (/\b(metric cups?|measuring cups?|cups?)\b/.test(text)) return "cup";
  if (/\b(measur(?:e|ing) (?:a )?liquid|millilit(?:re|er)s?|ml|measuring jug)\b/.test(text)) return "liquid";
  return null;
}

/** Term identity wins; an unrelated timer or an ordinary eating spoon is not a measure. */
export function measurementKindFor(term?: Term, instruction = ""): MeasurementKind | null {
  const known: Record<string, MeasurementKind> = {
    tablespoon: "tablespoon", teaspoon: "teaspoon", "half-teaspoon": "half-teaspoon", "quarter-teaspoon": "quarter-teaspoon",
    cup: "cup", "half-cup": "half-cup", "level-spoon": "level-spoon", "measure-liquid": "liquid", "grams-and-ml": "mass", "tare-scale": "scale",
  };
  if (term && known[term.id]) return known[term.id];
  return (term ? classifyMeasure(term.title) : null) || classifyMeasure(instruction);
}

const inferredSkills: Array<[string, RegExp]> = [
  ["quarter-teaspoon", /(?:1\s*\/\s*4|quarter)(?: of)?(?: a)?\s*(?:teaspoons?|tsp)\b/],
  ["half-teaspoon", /(?:1\s*\/\s*2|half)(?: of)?(?: a)?\s*(?:teaspoons?|tsp)\b/],
  ["tablespoon", /\b(?:tablespoons?|tbsp)\b/], ["teaspoon", /\b(?:teaspoons?|tsp)\b/],
  ["half-cup", /(?:1\s*\/\s*2|half)(?: of)?(?: a)?\s*(?:metric )?cups?\b/], ["cup", /\b(?:cups?|measuring jug)\b/],
  ["level-spoon", /\blevel(?:ling|ing)?\b.*\b(?:spoon|teaspoon|tablespoon|tsp|tbsp|measure|flour|salt|sugar)\b/],
  ["measure-liquid", /\b(?:measure|measuring|pour)\b.*\b(?:liquid|water|milk|oil|juice)\b|\b(?:liquid|water|milk|oil|juice)\b.*\b(?:millilit(?:re|er)s?|ml)\b/],
  ["grams-and-ml", /\b(?:grams?|kilograms?|weigh|weight)\b|\b\d+(?:\.\d+)?\s*(?:g|kg)\b/],
  ["tare-scale", /\b(?:tare|scale|scales)\b/], ["drain", /\b(?:drain|draining|strain|straining)\b/],
  ["colander", /\b(?:colander|strainer)\b/], ["rinse", /\b(?:rinse|rinsing)\b/],
  ["mash", /\b(?:mash|mashing)\b/], ["stir", /\b(?:stir|stirring|mix|mixing)\b/],
  ["spread", /\b(?:spread|spreading)\b/], ["fold", /\bfold(?:ing)?\b.*\b(?:wrap|tortilla)\b/],
  ["preheat", /\b(?:preheat|preheating)\b/], ["oven-mitt", /\boven mitts?\b/],
];

/** Pass built-in terms plus this recipe's glossary. Explicit IDs always come first. */
export function getStepSkills(step: Step, availableTerms: readonly Term[]): Term[] {
  const byId = new Map(availableTerms.map(term => [term.id, term]));
  const result: Term[] = [], ids = new Set<string>(), inferredTitles = new Set<string>();
  const add = (term: Term | undefined, explicit = false) => {
    if (!term || ids.has(term.id) || (!explicit && inferredTitles.has(words(term.title)))) return;
    result.push(term); ids.add(term.id); inferredTitles.add(words(term.title));
  };
  for (const id of step.terms || []) add(byId.get(id), true);
  const text = words(`${step.title} ${step.instruction}`);
  for (const [id, pattern] of inferredSkills) if (pattern.test(text)) add(byId.get(id));
  for (const segment of technicalTermSegments(`${step.title} ${step.instruction}`, availableTerms)) add(segment.term);
  // Generated glossary IDs may be namespaced; preserve that ID instead of inventing one.
  const builtinIds = new Set(inferredSkills.map(([id]) => id));
  for (const term of availableTerms) {
    const title = words(term.title).replace(/[^a-z0-9 /]/g, "");
    if (!builtinIds.has(term.id) && title.length >= 3 && (` ${text} `).includes(` ${title} `)) add(term);
  }
  return result;
}

const card = (title: string, instruction: string, visual: Visual, measurement?: MeasurementKind, helper = false): SkillCard => ({ title, instruction, visual, ...(measurement ? { measurement } : {}), ...(helper ? { helper } : {}) });
const spoonLesson = (kind: "tablespoon" | "teaspoon" | "half-teaspoon" | "quarter-teaspoon"): SkillCard[] => {
  const amount = METRIC_MEASURES[kind];
  return [
    card("Find the label", `Choose the measuring spoon marked ${amount.short} or ${amount.ml} mL.`, "measure", kind),
    card("Fill this spoon", `Fill the whole ${amount.short} spoon with the ingredient in your recipe.`, "measure", kind),
    card("For dry ingredients", "Slide the flat edge of a clean spatula across the spoon’s top edge.", "measure", "level-spoon"),
    card("Check how many", "Read your recipe to check how many full spoonfuls you need.", "measure", kind),
  ];
};

/** Short cards explain a skill; they never replace a recipe's amounts or safety gate. */
export function getSkillCards(term: Term): SkillCard[] {
  const kind = measurementKindFor(term);
  if (kind === "tablespoon" || kind === "teaspoon" || kind === "half-teaspoon" || kind === "quarter-teaspoon") return spoonLesson(kind);
  if (kind === "level-spoon") return [
    card("Use a measuring spoon", "Choose the spoon size written in your recipe.", "measure", "teaspoon"),
    card("Fill the spoon", "Scoop your dry ingredient into the measuring spoon.", "measure", "level-spoon"),
    card("Make the top flat", "Slide the flat edge of a clean spatula across the spoon’s top edge.", "measure", "level-spoon"),
  ];
  if (kind === "cup" || kind === "half-cup" || kind === "liquid") return [
    card("Find the mL marks", "Choose a measuring cup with millilitre marks on its side.", "cup", kind === "half-cup" ? "half-cup" : "cup"),
    card("Use a flat surface", "Set the measuring cup on a flat counter.", "cup", "liquid"),
    card("Check the amount", "Find the mL amount written in your recipe.", "cup", kind),
    card("For a cool, thin liquid", "Slowly pour the liquid toward that mark.", "cup", "liquid"),
    card("Look at eye level", "Lower your eyes to the mark to check the bottom of the liquid’s curved surface.", "cup", "liquid"),
  ];
  if (kind === "mass") return [
    card("Grams mean weight", "Use a kitchen scale when your recipe gives an amount in grams, written g.", "gather", "mass"),
    card("Millilitres mean volume", "Use measuring marks when your recipe gives millilitres, written mL.", "cup", "mass"),
    card("Keep the same unit", "Do not swap grams for millilitres: different ingredients have different weights.", "gather", "mass"),
  ];
  if (kind === "scale") return [
    card("Put the scale down", "Set the kitchen scale on a flat counter.", "gather", "scale"),
    card("Turn it on", "Press the scale’s power button.", "gather", "scale"),
    card("Choose grams", "Select g for grams on your scale.", "gather", "scale"),
    card("Add an empty bowl", "Place an empty bowl on the scale.", "gather", "scale"),
    card("Press tare or zero", "Press TARE or ZERO so the display reads 0 g with the bowl still on it.", "gather", "scale"),
    card("Add the ingredient", "Add food slowly until the display shows the number of grams in your recipe.", "gather", "scale"),
  ];
  const common: Record<string, SkillCard[]> = {
    mash: [card("Keep the bowl steady", "Set the bowl of soft, cool food on a flat counter.", "mash"), card("Press down", "Press the flat part of a fork down onto one piece of food.", "mash"), card("Move to another piece", "Lift the fork and press another piece.", "mash")],
    stir: [card("Practise with cool food", "Set a bowl of cool food on a flat counter.", "mix"), card("Hold the bowl", "Hold the side of the bowl with one hand.", "mix"), card("Move the spoon", "Move a spoon slowly around the inside of the bowl.", "mix"), card("Bring food together", "Move the spoon through the middle of the food.", "mix")],
    spread: [card("Use a spoon", "Put a little soft topping on the back of a spoon.", "spread"), card("Touch the bread", "Rest the rounded back of the spoon on the bread.", "spread"), card("Move the topping", "Move the spoon gently from the middle toward an edge.", "spread")],
    fold: [card("Find one edge", "Hold the bottom edge of your tortilla.", "fold"), card("Lift the edge", "Lift that edge over the filling.", "fold"), card("Follow your recipe", "Check which edge your recipe asks you to fold next.", "fold")],
    drain: [card("Check before draining", "Ask your trusted helper to handle any hot food, hot water, or hot cookware.", "heat", undefined, true), card("Find the colander", "A colander is a bowl with small holes that let water out.", "rinse"), card("Set it in the sink", "Place the colander steadily in the empty sink.", "rinse"), card("For cool food only", "Slowly tip the cool food and liquid into the colander.", "rinse")],
    rinse: [card("Use running water", "Turn on a gentle stream of cool tap water.", "rinse"), card("Rinse the food", "Let the running water flow over the food your recipe says to rinse.", "rinse"), card("Keep soap away", "Do not put soap on food.", "rinse")],
    colander: [card("Look for the holes", "A colander is a bowl with small holes in it.", "rinse"), card("Give water a way out", "Place the colander in the sink before draining cool food.", "rinse")],
    preheat: [card("Your helper operates the oven", "Ask your trusted helper to set the oven temperature written in the recipe.", "heat", undefined, true), card("Wait for the signal", "Your helper checks when the oven reaches that temperature.", "heat", undefined, true)],
    "oven-mitt": [card("Check the mitts", "Your helper checks that the oven mitts are dry and undamaged.", "heat", undefined, true), card("Let your helper handle heat", "Your trusted helper wears the mitts to move hot cookware.", "heat", undefined, true)],
    "fold-mixture": [card("Move gently", "Use a spoon to reach the bottom of a cool mixture.", "mix"), card("Lift a little food", "Lift some mixture from the bottom over the top.", "mix"), card("Follow your recipe", "Repeat the gentle movement as your recipe describes.", "mix")],
    peel: [card("Remove the skin", "Peeling means taking the outside skin off food.", "gather"), card("For a banana", "Pull the soft skin down with your fingers.", "gather"), card("Sharp tools need your helper", "Ask your helper to use any peeler or knife.", "cut", undefined, true)],
  };
  if (common[term.id]) return common[term.id];
  const sharpSkills = new Set(["shred", "dice", "mince", "chop", "slice", "grate", "grater", "peeler", "knife", "cutting-board"]);
  const heatSkills = new Set(["saute", "simmer", "boil", "bake", "roast", "broil", "steam", "thermometer", "frying-pan", "saucepan"]);
  if (sharpSkills.has(term.id) || heatSkills.has(term.id)) {
    const missingReference = ["grate", "grater", "peeler", "steam"].includes(term.id);
    return [
      { ...card("What this means", term.description, term.visual, undefined, true), ...(missingReference ? { photo: false as const } : {}) },
      { ...card("With your helper", term.tip, term.visual, undefined, true), ...(missingReference ? { photo: false as const } : {}) },
      card("Keep your space clear", "Keep your hands away while your helper works.", term.visual, undefined, true),
    ].map(item => missingReference ? { ...item, photo: false as const } : item);
  }
  if (["whisk", "blend", "knead", "spatula", "airtight", "ready-to-eat", "thaw", "perishable"].includes(term.id)) return [
    { ...card(term.title, term.description, term.visual), photo: false },
    { ...card("Before you try it", term.tip, term.visual, undefined, term.id === "blend"), photo: false },
  ];
  return [card(term.title, term.description, term.visual), ...(term.tip ? [card("A useful tip", term.tip, term.visual)] : [])];
}
