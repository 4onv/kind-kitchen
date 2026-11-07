export type Term = {
  id: string;
  name: string;
  meaning: string;
  tip: string;
  emoji: string;
};

export type Step = {
  title: string;
  instruction: string;
  tip: string;
  icon: string;
  terms: string[];
  timerSeconds?: number;
};

export type Recipe = {
  id: string;
  title: string;
  description: string;
  minutes: number;
  servings: number;
  ingredients: { name: string; amount: string }[];
  tools: string[];
  steps: Step[];
};

export const terms: Term[] = [
  {
    id: "rinse",
    name: "Rinse",
    meaning: "Wash food briefly under clean running water.",
    tip: "Rinsing canned chickpeas helps remove some of the canning liquid.",
    emoji: "🚿",
  },
  {
    id: "drain",
    name: "Drain",
    meaning: "Let extra liquid run off the food.",
    tip: "Use a colander over the sink so the liquid drains away safely.",
    emoji: "💧",
  },
  {
    id: "mash",
    name: "Mash",
    meaning: "Press food with a fork until it is partly crushed.",
    tip: "Leave some chickpeas whole for a bit of texture.",
    emoji: "🍴",
  },
  {
    id: "tablespoon",
    name: "Tablespoon",
    meaning: "A measuring spoon that holds 15 millilitres, written as tbsp.",
    tip: "Use a measuring tablespoon for the yogurt.",
    emoji: "🥄",
  },
  {
    id: "fold",
    name: "Fold",
    meaning: "Bring one side of a wrap over its filling.",
    tip: "Fold the bottom edge up first to help keep the filling inside.",
    emoji: "🌯",
  },
  {
    id: "spread",
    name: "Spread",
    meaning: "Move a soft food into a thin, even layer.",
    tip: "A spoon works well for spreading yogurt on a tortilla.",
    emoji: "🥣",
  },
  {
    id: "colander",
    name: "Colander",
    meaning: "A bowl with holes that lets liquid drain from food.",
    tip: "Hold it steady over the sink while draining.",
    emoji: "🧺",
  },
];

export const demoRecipe: Recipe = {
  id: "rainbow-chickpea-wraps",
  title: "Rainbow chickpea wraps",
  description:
    "A fresh, no-cook wrap with chickpeas, crunchy carrot, and lettuce.",
  minutes: 15,
  servings: 2,
  ingredients: [
    { name: "Cooked chickpeas, canned", amount: "1 can, drained" },
    { name: "Wholewheat tortillas", amount: "2" },
    { name: "Plain yogurt", amount: "2 tablespoons" },
    { name: "Carrot, pre-grated", amount: "1 small" },
    { name: "Lettuce leaves, washed", amount: "4" },
    { name: "Lemon juice", amount: "1 teaspoon" },
  ],
  tools: ["Colander", "Two bowls", "Fork", "Spoon", "Measuring spoons"],
  steps: [
    {
      title: "Wash your hands",
      instruction: "Wash your hands with soap and water for 20 seconds.",
      tip: "Clean hands help keep ready-to-eat food safe.",
      icon: "🧼",
      terms: [],
      timerSeconds: 20,
    },
    {
      title: "Drain and rinse the chickpeas",
      instruction:
        "Drain the canned chickpeas in a colander, then rinse them under cool water.",
      tip: "Use cooked, ready-to-eat chickpeas. Ask for help opening the can; its edges can be sharp.",
      icon: "🚿",
      terms: ["drain", "rinse", "colander"],
    },
    {
      title: "Mash the chickpeas",
      instruction: "Mash the chickpeas in a bowl with a fork.",
      tip: "A few whole chickpeas are fine.",
      icon: "🍴",
      terms: ["mash"],
    },
    {
      title: "Mix the yogurt and lemon",
      instruction: "Stir the yogurt and lemon juice together in a small bowl.",
      tip: "Check ingredient labels for allergies, including dairy and wheat.",
      icon: "🥣",
      terms: ["tablespoon"],
    },
    {
      title: "Fill the tortillas",
      instruction:
        "Fill each tortilla with chickpeas, carrot, lettuce, and the yogurt mixture.",
      tip: "Keep the filling in the middle so the wraps are easier to fold.",
      icon: "🌈",
      terms: ["spread"],
    },
    {
      title: "Fold and enjoy",
      instruction: "Fold each tortilla around its filling and enjoy.",
      tip: "Refrigerate leftovers in a covered container and eat within 2 days.",
      icon: "🌯",
      terms: ["fold"],
    },
  ],
};
