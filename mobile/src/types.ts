export type Visual =
  | "wash"
  | "measure"
  | "cup"
  | "rinse"
  | "mash"
  | "mix"
  | "spread"
  | "fold"
  | "cut"
  | "heat"
  | "serve"
  | "gather";
export type Step = {
  id: string;
  title: string;
  instruction: string;
  visual: Visual;
  terms: string[];
  timer?: number;
  safety?: { title: string; message: string; helper: boolean };
};
export type Recipe = {
  origin?: "gemini";
  glossary?: Term[];
  sources?: { title: string; url: string }[];
  id: string;
  title: string;
  description: string;
  minutes: number;
  servings: number;
  category: "No-cook" | "Breakfast" | "Warm meals";
  color: string;
  emoji: string;
  tags: string[];
  allergens: string[];
  ingredients: { id: string; name: string; amount: string; emoji: string }[];
  tools: string[];
  steps: Step[];
};
export type Term = {
  id: string;
  title: string;
  description: string;
  visual: Visual;
  tip: string;
};
