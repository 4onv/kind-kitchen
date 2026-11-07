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
};

const recipePhotoIds: Record<string, string> = {
  "rainbow-chickpea-wraps": "wrap",
  "banana-yogurt-bowl": "banana",
  "cucumber-cream-cheese-sandwich": "sandwich",
  "warm-pita-pizza": "pizza",
};

/** An unknown recipe gets an honestly labelled tool photo, never an unrelated meal. */
export const getRecipePhoto = (recipeId?: string): KitchenPhoto =>
  photos[recipePhotoIds[recipeId || ""]] || photos.bowl;

export function getGuidePhoto(kind: Visual, recipeId?: string): KitchenPhoto {
  // A newly generated recipe has no verified finished-dish photo. Tool photos
  // remain useful, but a folding step must not borrow an unrelated wrap image.
  if (kind === "fold" && recipeId && !recipePhotoIds[recipeId])
    return photos.bowl;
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
    heat: "mitt",
  };
  if (kind === "serve") return getRecipePhoto(recipeId);
  return photos[ids[kind] || "bowl"] || photos.bowl;
}

export const photoCredits = Object.values(photos);
