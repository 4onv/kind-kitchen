import type { ImageSourcePropType } from "react-native";
import type { Visual } from "./types";

export type KitchenPhoto = {
  id: string;
  source: ImageSourcePropType;
  title: string;
  caption: string;
  description: string;
  author: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  changes: string;
};

const commons = (filename: string) =>
  `https://commons.wikimedia.org/wiki/${encodeURIComponent("File:" + filename)}`;
const by2 = "https://creativecommons.org/licenses/by/2.0/";
const by3 = "https://creativecommons.org/licenses/by/3.0/";
const bysa2 = "https://creativecommons.org/licenses/by-sa/2.0/";
const bysa3 = "https://creativecommons.org/licenses/by-sa/3.0/";
const bysa4 = "https://creativecommons.org/licenses/by-sa/4.0/";
const resized =
  "Resized and JPEG-compressed for the app. No generated content.";

export const photos: Record<string, KitchenPhoto> = {
  wash: {
    id: "wash",
    source: require("../assets/photos/wash.jpg"),
    title: "Handwashing",
    caption: "Photo of hands being washed.",
    description:
      "A real photograph of hands being washed under a running tap. Follow the written step for soap and washing time.",
    author: "VOA",
    sourceUrl: commons("Hand washing.jpg"),
    license: "Public domain",
    licenseUrl: commons("Hand washing.jpg") + "#Licensing",
    changes: resized,
  },
  spoons: {
    id: "spoons",
    source: require("../assets/photos/spoons.jpg"),
    title: "Measuring spoons",
    caption: "Measuring spoon reference. Read the label on your own spoon.",
    description:
      "A real set of measuring spoons labelled with teaspoon and tablespoon sizes. The photograph is not actual size. Use the measuring spoon named in your recipe, not an eating spoon.",
    author: "Arkrishna",
    sourceUrl: commons("MeasuringSpoons.jpg"),
    license: "Public domain",
    licenseUrl: commons("MeasuringSpoons.jpg") + "#Licensing",
    changes: resized,
  },
  cup: {
    id: "cup",
    source: require("../assets/photos/cup.jpg"),
    title: "Measuring cup",
    caption: "Measuring cup reference. Read the mL marks on your own cup.",
    description:
      "A real measuring cup with millilitre and cup markings. The photograph is not actual size. Use the millilitre amount in the instruction; cup sizes can differ.",
    author: "Batty~commonswiki (attributed by the source)",
    sourceUrl: commons("Simple Measuring Cup.jpg"),
    license: "Public domain",
    licenseUrl: commons("Simple Measuring Cup.jpg") + "#Licensing",
    changes: resized,
  },
  colander: {
    id: "colander",
    source: require("../assets/photos/colander.jpg"),
    title: "Colander",
    caption: "Tool reference: a colander in a sink.",
    description:
      "A real metal colander sitting in a kitchen sink. Its small holes let water drain away. This photo identifies the tool; it does not demonstrate the current action.",
    author: "ParentingPatch",
    sourceUrl: commons("Colander in Sink.JPG"),
    license: "CC BY-SA 3.0",
    licenseUrl: bysa3,
    changes: resized,
  },
  mitt: {
    id: "mitt",
    source: require("../assets/photos/mitt.jpg"),
    title: "Oven mitt",
    caption: "Tool reference: an oven mitt. Your helper handles hot cookware.",
    description:
      "A real red oven mitt. This is a tool reference, not a demonstration of safe oven use. Keep the helper required by the safety check with you.",
    author: "Lymantria",
    sourceUrl: commons("Baking glove.jpg"),
    license: "CC BY-SA 3.0",
    licenseUrl: bysa3,
    changes: resized,
  },
  cut: {
    id: "cut",
    source: require("../assets/photos/cut.jpg"),
    title: "Knife and cutting board",
    caption: "Tool reference. Your helper does the cutting.",
    description:
      "A real knife beside cucumber pieces on a wooden cutting board. This photo identifies the tools; it is not a knife technique demonstration. Follow the helper safety check.",
    author: "MOs810",
    sourceUrl: commons("Board, knife and cucumbers.JPG"),
    license: "CC BY-SA 3.0",
    licenseUrl: bysa3,
    changes: resized,
  },
  bowl: {
    id: "bowl",
    source: require("../assets/photos/bowl.jpg"),
    title: "Mixing bowls",
    caption: "Tool reference: mixing bowls.",
    description:
      "A real photograph of three mixing bowls. This identifies a kitchen tool; it does not show a finished recipe or demonstrate a cooking action.",
    author: "RLiverpool2021",
    sourceUrl: commons("Masoncash cane mixing bowl.jpg"),
    license: "CC BY-SA 4.0",
    licenseUrl: bysa4,
    changes: resized,
  },
  spoon: {
    id: "spoon",
    source: require("../assets/photos/spoon.jpg"),
    title: "Eating spoon",
    caption: "Tool reference: an eating spoon. This is not a measuring spoon.",
    description:
      "A real metal eating spoon. This identifies the tool used for spreading or stirring. It is not a measuring spoon and must not be used to measure a tablespoon amount.",
    author: "Ari Abitbol",
    sourceUrl: commons("Spoon.JPG"),
    license: "Public domain",
    licenseUrl: commons("Spoon.JPG") + "#Licensing",
    changes: resized,
  },
  wrap: {
    id: "wrap",
    source: require("../assets/photos/wrap.jpg"),
    title: "Vegetable and hummus wrap",
    caption: "Photo example · different filling",
    description:
      "A real vegetable and hummus wrap. This example contains cucumber and red pepper. The app recipe has a different filling: use only its listed ingredients.",
    author: "Jennifer",
    sourceUrl: commons(
      "Vegetable and Basil-Garlic Hummus Wrap (4800115998).jpg",
    ),
    license: "CC BY 2.0",
    licenseUrl: by2,
    changes:
      "Cropped to the wrap, resized and JPEG-compressed. No ingredients were added or removed.",
  },
  sandwich: {
    id: "sandwich",
    source: require("../assets/photos/sandwich.jpg"),
    title: "Cucumber and cream-cheese sandwiches",
    caption: "Photo example · your sandwich may look different",
    description:
      "Real cucumber and cream-cheese sandwiches on a plate. This is a serving example. Follow the recipe's ingredients and steps; you do not need to cut your sandwich into these shapes.",
    author: "Bit Boy",
    sourceUrl: commons(
      "Flickr bitboy 204619671--Cucumber sandwiches with tea.jpg",
    ),
    license: "CC BY 2.0",
    licenseUrl: by2,
    changes:
      "Cropped to the foreground sandwich plate and JPEG-compressed. Background tea and table items were cropped out.",
  },
  pizza: {
    id: "pizza",
    source: require("../assets/photos/pizza.jpg"),
    title: "Cheese pizza",
    caption: "Photo example · your pita pizza will be smaller",
    description:
      "A real cheese pizza cut into slices, photographed by Omar Hakeem. This is a serving example, not the app's pita recipe. Follow the recipe's amounts and helper instructions.",
    author: "Omar Hakeem",
    sourceUrl:
      "https://unsplash.com/photos/a-whole-cheese-pizza-cut-into-slices-5NYl1nkd75I",
    license: "Unsplash License",
    licenseUrl: "https://unsplash.com/license",
    changes: resized,
  },
  banana: {
    id: "banana",
    source: require("../assets/photos/banana.jpg"),
    title: "Bananas with yogurt",
    caption: "Photo example · extra fruit is not needed",
    description:
      "Real banana slices beside a jar of yogurt. The example also shows other fruit and mint. You only need the banana and yogurt listed in this app's recipe; use a bowl as instructed.",
    author: "Markus Winkler",
    sourceUrl:
      "https://www.pexels.com/photo/glass-with-chopped-banana-beside-jar-with-cream-3828940/",
    license: "Pexels License",
    licenseUrl: "https://www.pexels.com/license/",
    changes:
      "Cropped toward the banana and yogurt, resized and JPEG-compressed. No food was generated or retouched.",
  },
  saucepan: {
    id: "saucepan",
    source: require("../assets/photos/saucepan.jpg"),
    title: "Saucepan with a lid",
    caption: "Tool reference: a saucepan. Your helper handles hot pots.",
    description: "A real metal saucepan with a handle and lid. This identifies the tool. Follow your recipe for water, food amounts, heat, and helper support.",
    author: "Donovan Govan",
    sourceUrl: commons("Saucepan.jpg"),
    license: "CC BY-SA 3.0",
    licenseUrl: bysa3,
    changes: resized,
  },
  boiling: {
    id: "boiling",
    source: require("../assets/photos/boiling-water.jpg"),
    title: "Boiling water",
    caption: "Photo reference: bubbles in boiling water. Stay back; your helper checks it.",
    description: "A real close-up of water bubbling in a cooking pot. This shows what boiling can look like. It does not tell you when food is safe or how to handle the hot pot.",
    author: "Angelsharum",
    sourceUrl: commons("Water at Boil.jpg"),
    license: "CC BY-SA 3.0",
    licenseUrl: bysa3,
    changes: resized,
  },
  pan: {
    id: "pan",
    source: require("../assets/photos/frying-pan.jpg"),
    title: "Frying pan or skillet",
    caption: "Tool reference: a skillet. Use the amounts in your step.",
    description: "A real frying pan with a little oil in it. The photo does not show an amount to measure or a heat setting. Your helper handles hot cookware as the recipe says.",
    author: "Stangoldsmith",
    sourceUrl: commons("Frying pan.JPG"),
    license: "CC BY 3.0",
    licenseUrl: by3,
    changes: resized,
  },
  stirring: {
    id: "stirring",
    source: require("../assets/photos/stirring.jpg"),
    title: "Stirring with a spoon",
    caption: "Stirring photo example. Your helper handles hot food.",
    description: "A real hand moving a wooden spoon through tomato sauce in a pot. This is a close-up example of stirring, not the exact food or portion in your recipe. Follow the written instruction and helper safety check.",
    author: "NativeForeigner",
    sourceUrl: commons("Bulkpastasauce1.jpg"),
    license: "CC BY-SA 3.0",
    licenseUrl: bysa3,
    changes: "Cropped to the stirring hand, spoon, and sauce; resized and JPEG-compressed. No food or hands were added or retouched.",
  },
  thermometer: {
    id: "thermometer",
    source: require("../assets/photos/thermometer.jpg"),
    title: "Checking food with a thermometer",
    caption: "Photo reference: a food thermometer. Your helper reads the target in your step.",
    description: "A real digital probe thermometer checking chicken in a pan. This shows the tool in food. Follow the temperature and placement in your recipe; do not use a photo to judge whether your own food is ready.",
    author: "USDA",
    sourceUrl: commons("Proper Food Safety Behaviors-Appliences and Thermometers (20120106-OC-AMW-0080).jpg"),
    license: "Public domain",
    licenseUrl: commons("Proper Food Safety Behaviors-Appliences and Thermometers (20120106-OC-AMW-0080).jpg") + "#Licensing",
    changes: resized,
  },
  cleanup: {
    id: "cleanup",
    source: require("../assets/photos/wash-dishes.jpg"),
    title: "Washing kitchen tools",
    caption: "Cleanup photo reference. Let hot tools cool; follow your helper's instructions.",
    description: "A real kitchen sink used to wash and rinse dishes and cooking tools. This identifies the cleanup area. The photo does not demonstrate how to handle sharp or hot tools.",
    author: "Quadell",
    sourceUrl: commons("Hand wash dishes.jpeg"),
    license: "CC BY-SA 3.0",
    licenseUrl: bysa3,
    changes: resized,
  },
  dryHands: {
    id: "dryHands",
    source: require("../assets/photos/dry-hands.jpg"),
    title: "Drying hands",
    caption: "Photo example: drying clean hands with a paper towel.",
    description: "A real close-up of hands being dried with a paper towel after washing. Use the clean towel or paper towel named in your instruction.",
    author: "USDA",
    sourceUrl: commons("Kids Cooking (Team Nutrition) (20210809-FNS-UNC-0003).jpg"),
    license: "Public domain",
    licenseUrl: commons("Kids Cooking (Team Nutrition) (20210809-FNS-UNC-0003).jpg") + "#Licensing",
    changes: resized,
  },
  fridge: {
    id: "fridge",
    source: require("../assets/photos/refrigerator.jpg"),
    title: "Refrigerator",
    caption: "Refrigerator reference. Put away the ingredients named in your step.",
    description: "A real open refrigerator containing food. This identifies where chilled ingredients are stored. Follow the recipe for which ingredients to put away; the pictured contents are not a shopping list.",
    author: "W.carter",
    sourceUrl: commons("Open refrigerator with food at night.jpg"),
    license: "CC BY-SA 4.0",
    licenseUrl: bysa4,
    changes: "Resized and JPEG-compressed. The photographer combined five real exposures for focus and lighting; no generated content.",
  },
  pasta: {
    id: "pasta",
    source: require("../assets/photos/tomato-pasta.jpg"),
    title: "Pasta with tomato sauce",
    caption: "Photo example · your pasta shape and portion may differ",
    description: "A real plate of spaghetti with tomato sauce. This is a serving example. Use only the ingredients and amounts in your own cooking guide.",
    author: "Renee Comet / National Cancer Institute",
    sourceUrl: commons("Pasta (1).jpg"),
    license: "Public domain",
    licenseUrl: commons("Pasta (1).jpg") + "#Licensing",
    changes: resized,
  },
  taco: {
    id: "taco",
    source: require("../assets/photos/beef-taco.jpg"),
    title: "Beef taco",
    caption: "Photo example · toppings differ; follow your ingredient list",
    description: "A real hard-shell beef taco with lettuce, tomato, sour cream, and cheese. Your guide may use different fillings. The pictured toppings are not extra ingredients to add.",
    author: "Evan Swigart",
    sourceUrl: commons("Traditional American taco - Evan Swigart.jpg"),
    license: "CC BY 2.0",
    licenseUrl: by2,
    changes: resized,
  },
  kungpao: {
    id: "kungpao",
    source: require("../assets/photos/kung-pao.jpg"),
    title: "Kung Pao chicken",
    caption: "Photo example · vegetables may differ; follow your ingredient list",
    description: "A real Kung Pao chicken dish with peanuts and vegetables. This restaurant example includes vegetables that may not appear in your guide. Use only your guide's ingredients, and check every allergy label.",
    author: "John Thompson",
    sourceUrl: commons("Kung Pao Chicken - Keung Kee Restaurant, Montreal (6650429089).jpg"),
    license: "CC BY-SA 2.0",
    licenseUrl: bysa2,
    changes: "Cropped to the food plate, omitting background drinks and rice; resized and JPEG-compressed. No food was retouched or generated.",
  },
};

const recipePhotoIds: Record<string, string> = {
  "rainbow-chickpea-wraps": "wrap",
  "banana-yogurt-bowl": "banana",
  "cucumber-cream-cheese-sandwich": "sandwich",
  "warm-pita-pizza": "pizza",
};

/** Match only photographed meal families; unknown food stays an honest tool reference. */
export function getRecipePhoto(recipeId?: string, recipeTitle = ""): KitchenPhoto {
  const known = recipePhotoIds[recipeId || ""];
  if (known) return photos[known];
  const title = recipeTitle.toLowerCase();
  if (/\bkung\s+pao\b/.test(title) && /\bchicken\b/.test(title)) return photos.kungpao;
  if (/\btacos?\b/.test(title) && /\bbeef\b/.test(title)) return photos.taco;
  if (/\b(pasta|spaghetti)\b/.test(title) && /\b(tomato|marinara)\b/.test(title)) return photos.pasta;
  return photos.bowl;
}

export type PhotoContext = { title?: string; instruction?: string; recipeTitle?: string };

/** Specific actions override the generator's broad visual label. All paths have a local photo. */
export function getGuidePhoto(kind: Visual, recipeId?: string, context: PhotoContext = {}): KitchenPhoto {
  const title = (context.title || "").toLowerCase();
  const action = `${title} ${context.instruction || ""}`.toLowerCase();
  const meal = (context.recipeTitle || "").toLowerCase();
  const gathering = kind === "gather" && /\b(gather|collect|tools|equipment)\b/.test(title);
  if (/\b(refrigerator|refrigerate|fridge)\b/.test(action)) return photos.fridge;
  if (!gathering && /\b(thermometer|internal temperature|temperature probe)\b/.test(action)) return photos.thermometer;
  if (/\b(dry|drying)\b/.test(title) && /\bhands?\b/.test(action)) return photos.dryHands;
  if (/\bhands?\b/.test(title) || (kind === "wash" && /\bhands?\b/.test(action))) return photos.wash;
  if (/\b(cleanup|cleaning|washing|wash|rinse|rinsing|dry)\b/.test(title) && /\b(tools?|dishes|workspace|counter|utensils|pots?|pans?)\b/.test(action)) return photos.cleanup;

  // A metric cup instruction must never show a tablespoon merely because visual="measure".
  if (!gathering && (kind === "measure" || kind === "cup" || /\bmeasur(?:e|ing)\b/.test(title))) {
    if (/\b(cups?|jug)\b/.test(action)) return photos.cup;
    if (/\b(tablespoons?|teaspoons?|measuring spoons?|tbsp|tsp)\b/.test(action)) return photos.spoons;
  }
  if (!gathering && (/\bdrain(?:ing)?\b/.test(title) || /\bpour\w*\b.*\bcolander\b/.test(action))) return photos.colander;
  const photographedWarmMeal = ["pasta", "kungpao", "taco"].includes(getRecipePhoto(recipeId, context.recipeTitle).id);
  if ((/\bstir(?:s|ring)?\b/.test(action) || /\bmix(?:es|ing)?\b/.test(title)) && (/\b(pot|pan|skillet|hot|warm)\b/.test(action) || photographedWarmMeal)) return photos.stirring;
  if (/^stir(?:ring)?$/.test(title)) return photos.stirring;
  if (/\bboil(?:s|ing)?\b/.test(title)) return photos.boiling;
  if (kind === "serve") return getRecipePhoto(recipeId, context.recipeTitle);
  if (kind === "heat") {
    if (/\bcool(?:ed|ing)?\b/.test(title) && !/\b(pot|pan|skillet)\b/.test(title)) return getRecipePhoto(recipeId, context.recipeTitle);
    if (/\boven\b/.test(action)) return photos.mitt;
    if (/\b(skillet|frying pan|wok)\b/.test(action)) return photos.pan;
    if (/\b(pot|saucepan)\b/.test(action) || /\b(pasta|spaghetti)\b/.test(meal)) return photos.saucepan;
    return photos.pan;
  }
  if (kind === "measure" && /\b(add|pour)\b/.test(title)) {
    if (/\b(skillet|pan|wok)\b/.test(action)) return photos.pan;
    if (/\b(pot|saucepan)\b/.test(action)) return photos.saucepan;
  }
  // These also make tool and word explanations useful without a recipe context.
  if (/\b(thermometer|internal temperature)\b/.test(title)) return photos.thermometer;
  if (/\b(skillet|frying pan|wok)\b/.test(title)) return photos.pan;
  if (/\b(saucepan|pot)\b/.test(title)) return photos.saucepan;
  if (/\b(colander|strainer|drain)\b/.test(title)) return photos.colander;
  if (kind === "fold" && recipeId && !recipePhotoIds[recipeId]) return photos.bowl;
  const ids: Partial<Record<Visual, string>> = {
    wash: "wash",
    measure: "spoons",
    cup: "cup",
    rinse: "colander",
    mash: "bowl",
    mix: "bowl",
    gather: "bowl",
    spread: "spoon",
    fold: "wrap",
    cut: "cut",
    heat: "pan",
  };
  return photos[ids[kind] || "bowl"] || photos.bowl;
}

export const photoCredits = Object.values(photos);
