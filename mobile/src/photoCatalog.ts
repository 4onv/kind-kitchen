import type { ImageSourcePropType } from "react-native";
import type { Visual } from "./types";

export type KitchenPhoto = {
  id: string;
  kind?: "illustration";
  source: ImageSourcePropType;
  title: string;
  caption: string;
  description: string;
  author: string;
  sourceUrl?: string;
  license?: string;
  licenseUrl?: string;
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
  cookedPotatoes: {
    id: "cookedPotatoes",
    kind: "illustration",
    source: require("../assets/illustrations/cooked-potatoes.jpg"),
    title: "Cooked, peeled potatoes",
    caption: "Illustration: cooked, peeled potato pieces. Use the amount in your recipe.",
    description: "AI-generated ingredient illustration of pale cooked, peeled potato pieces in a blue bowl. For canned potatoes, check that your own package says fully cooked and ready to eat, and drain them as instructed. This image cannot show whether your own potatoes are cooked or safe to eat.",
    author: "AI-generated for Kind Kitchen with the built-in image generation tool",
    changes: "Generated on 7 November 2026; resized to 640 pixels and JPEG-compressed. Not a photograph or portion guide.",
  },
  mayonnaise: {
    id: "mayonnaise",
    kind: "illustration",
    source: require("../assets/illustrations/mayonnaise.jpg"),
    title: "Prepared mayonnaise",
    caption: "Illustration: smooth, creamy mayonnaise. Check your own package label.",
    description: "AI-generated ingredient illustration of prepared mayonnaise, an ivory-white creamy condiment, in a blue bowl. This shows the condiment, not eggs or instructions for making it. Check your own package for ingredients and allergens, and use your recipe's amount.",
    author: "AI-generated for Kind Kitchen with the built-in image generation tool",
    changes: "Generated on 7 November 2026; resized to 640 pixels and JPEG-compressed. Not a photograph or portion guide.",
  },
  yellowMustard: {
    id: "yellowMustard",
    kind: "illustration",
    source: require("../assets/illustrations/yellow-mustard.jpg"),
    title: "Prepared yellow mustard",
    caption: "Illustration: yellow mustard condiment. Use the amount in your recipe.",
    description: "AI-generated ingredient illustration of smooth golden-yellow mustard condiment in a blue bowl. This is prepared yellow mustard, not mustard greens, seeds, powder, or a different mustard variety. Check your own package label and use your recipe's amount.",
    author: "AI-generated for Kind Kitchen with the built-in image generation tool",
    changes: "Generated on 7 November 2026; resized to 640 pixels and JPEG-compressed. Not a photograph or portion guide.",
  },
  driedParsley: {
    id: "driedParsley",
    kind: "illustration",
    source: require("../assets/illustrations/dried-parsley.jpg"),
    title: "Dried parsley flakes",
    caption: "Illustration: small, dry parsley flakes. This is not fresh parsley.",
    description: "AI-generated close-up ingredient illustration of small, crinkled olive-green dried parsley flakes in a blue bowl. It is not actual size and does not show a portion to measure. Use dried parsley and the amount in your recipe; fresh leaves are a different ingredient form.",
    author: "AI-generated for Kind Kitchen with the built-in image generation tool",
    changes: "Generated on 7 November 2026; resized to 640 pixels and JPEG-compressed. Not a photograph or portion guide.",
  },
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
  bananaYogurt: {
    id: "bananaYogurt",
    title: "Banana and yogurt in a bowl",
    caption: "Food example: banana pieces in yogurt. Use your recipe’s amounts.",
    description: "A real bowl of plain yogurt with banana pieces and a spoon. There is no extra fruit to add. The example uses slices; follow your guide if it asks you to break the banana by hand.",
    author: "Fatimah Bello",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Banana_and_yogurt.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    changes: "Cropped to the named food, tool, or action; resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/banana-yogurt.jpg"),
  },
  chickpeas: {
    id: "chickpeas",
    title: "Chickpeas in a ready-to-eat salad",
    caption: "Ingredient reference: chickpeas. Other pictured foods are examples only.",
    description: "Real chickpeas in a ready-to-eat salad. The pictured vegetables, dressing, and other foods are not extra ingredients. Use only the chickpeas and amount listed in your guide.",
    author: "Compassionate Action for Animals",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Curry_in_a_Hurry_Chickpea_Bowl_(51383382685).jpg",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    changes: "Resized and JPEG-compressed. No food was added or retouched.",
    source: require("../assets/photos/chickpeas.jpg"),
  },
  bananaWhole: {
    id: "bananaWhole",
    title: "Whole banana",
    caption: "Ingredient reference: one banana with its peel on.",
    description: "A real yellow banana on a white background. This helps identify the ingredient; choose the number and ripeness stated in your recipe.",
    author: "Evan-Amos",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Banana-Single.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/banana-whole.jpg"),
  },
  bananaPeeled: {
    id: "bananaPeeled",
    title: "Peeled banana",
    caption: "Food reference: a banana after its peel has been removed.",
    description: "A real peeled banana on a clean paper towel. This shows the result of peeling, not the hand movement. Follow your step for where to place the banana.",
    author: "Famartin",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:2019-02-07_13_30_47_A_single_peeled_Chiquita_banana_in_the_Franklin_Farm_section_of_Oak_Hill,_Fairfax_County,_Virginia.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/banana-peeled.jpg"),
  },
  yogurt: {
    id: "yogurt",
    title: "Plain yogurt in a glass bowl",
    caption: "Ingredient reference: the white food is plain yogurt; the bowl is only its dish.",
    description: "A real serving of thick plain yogurt in a clear glass bowl. The yogurt is the white food; the bowl is only its dish. The photograph cannot identify ingredients or allergens in your product. Use the type and quantity listed in your guide.",
    author: "Janet Guynn / Alabama Extension",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Plain_Yogurt.jpg",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/plain-yogurt.jpg"),
  },
  bananaMashed: {
    id: "bananaMashed",
    title: "Mashed banana",
    caption: "Food reference: soft banana after mashing.",
    description: "Real mashed banana in a blue bowl. This shows a soft, lumpy result. It is not a demonstration of pressing with a fork.",
    author: "Personal Creations",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Mashed_banana_in_a_bowl_(15279725312).jpg",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0",
    changes: "Cropped to the named food, tool, or action; resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/mashed-banana.jpg"),
  },
  measuringPair: {
    id: "measuringPair",
    title: "Teaspoon and tablespoon",
    caption: "Tool reference: 1 teaspoon = 5 mL; 1 tablespoon = 15 mL.",
    description: "Two real measuring spoons with readable 1 TSP / 5 ml and 1 TBS / 15 ml labels. This photo is not actual size. Read the markings on your own measuring spoon.",
    author: "J.smith",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Teaspoon_%26_tablespoon.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/measuring-pair.jpg"),
  },
  spreading: {
    id: "spreading",
    title: "Spreading with a spoon",
    caption: "Action example: spreading a creamy food onto bread.",
    description: "A real person moving a creamy spread across bread with the back of a spoon. The source identifies cream, not a particular brand or type of cream cheese. Use only your recipe’s spread and amount.",
    author: "Shixart1985",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Person_spreads_cream_on_slice_of_bread_closeup.jpg",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0",
    changes: "Cropped to the named food, tool, or action; resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/spreading-bread.jpg"),
  },
  bread: {
    id: "bread",
    title: "Sliced bread",
    caption: "Ingredient reference: sliced bread. Your bread may look different.",
    description: "A real loaf of brown bread with cut slices. Use the type and number of slices in your recipe, and check your bread’s allergy label.",
    author: "FranHogan",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Fresh_made_bread_05.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/sliced-bread.jpg"),
  },
  lettuce: {
    id: "lettuce",
    title: "Lettuce leaves",
    caption: "Ingredient reference: lettuce leaves.",
    description: "Real green romaine lettuce leaves. Your recipe may use another kind of lettuce. Use its written amount and washing instructions.",
    author: "Rainer Zenz",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Romaine_lettuce.jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/lettuce.jpg"),
  },
  cucumber: {
    id: "cucumber",
    title: "Cucumber",
    caption: "Ingredient reference: a whole cucumber.",
    description: "A real green cucumber on a white background. This identifies the ingredient; follow your guide for washing and helper-supported cutting.",
    author: "WiseMan42",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Cucumber_from_Denmark.jpg",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/cucumber.jpg"),
  },
  fork: {
    id: "fork",
    title: "Eating fork",
    caption: "Tool reference: a fork. The points can press soft food.",
    description: "A real eating fork with four points. This identifies the tool; it does not show a mashing action or demonstrate handling hot food.",
    author: "Susan Slater",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:98_-_IMG_20150816_101452.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/fork.jpg"),
  },
  scale: {
    id: "scale",
    title: "Digital kitchen scale",
    caption: "Tool reference: a kitchen scale with a zero display and TARE button.",
    description: "A real digital scale showing 0 g, with an ON/TARE/OFF control. Your scale may look different. Use the grams in your recipe and follow its zeroing instructions.",
    author: "© Raimond Spekking / CC BY-SA 4.0 (via Wikimedia Commons)",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Digital_kitchen_scale_KE_901-0329.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    changes: "Cropped to the named food, tool, or action; resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/kitchen-scale.jpg"),
  },
  carrot: {
    id: "carrot",
    title: "Grated carrot",
    caption: "Ingredient reference: carrot in small shreds.",
    description: "Real orange carrot shreds on a white plate. This shows what grated carrot looks like, not how to use a sharp grater. Use pre-grated carrot or the helper support stated in your recipe.",
    author: "Tiia Monto",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Grated_carrot_2.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    changes: "Resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/grated-carrot.jpg"),
  },
  cheese: {
    id: "cheese",
    title: "Grated cheese",
    caption: "Ingredient reference: grated cheese. Use your step’s amount.",
    description: "Real yellow grated cheese. This identifies the shredded texture. It does not show mozzarella or dairy-free cheese; check the type and allergy label in your guide.",
    author: "Mack Male from Edmonton, AB, Canada",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Grated_cheese_(331496238).jpg",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
    changes: "Cropped to the named food, tool, or action; resized and JPEG-compressed. No generated content or retouching.",
    source: require("../assets/photos/grated-cheese.jpg"),
  },
};

const recipePhotoIds: Record<string, string> = {
  "rainbow-chickpea-wraps": "wrap",
  "banana-yogurt-bowl": "bananaYogurt",
  "cucumber-cream-cheese-sandwich": "sandwich",
  "warm-pita-pizza": "pizza",
};

const textOf = (value: string) => value.toLowerCase().replace(/[’']/g, "").replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();
const alternativeDairy = /\b(vegan|dairy free|plant based|coconut|almond|soy|soya|oat)\b/;

/** Ingredient references are deliberately narrow: an unknown food gets no misleading substitute. */
export function getIngredientPhoto(name: string): KitchenPhoto | null {
  let text = textOf(name);
  if (/\b(without|no|free from|flavou?red|flavou?ring|powder|flour|juice|smoothie|cake|pancake|muffin|ice cream)\b/.test(text)) return null;
  const prepared = text.replace(/[(),]/g, " ").replace(/\s+/g, " ").trim();
  // Preserve preparation state: raw potatoes, fresh herbs and other condiments must not borrow these images.
  if (/\b(canned|cooked|ready to eat)\b/.test(prepared) && /^(?:(?:canned|fully cooked|cooked|ready to eat|drained|rinsed|peeled|diced|sliced|small|whole)\s+)*potato(?:es)?(?:\s+(?:drained|rinsed|peeled|diced|sliced|pieces))*$/.test(prepared)) return photos.cookedPotatoes;
  if (/^(?:(?:prepared|regular|plain|store bought|commercial|ready to eat)\s+)*(?:mayonnaise|mayo)$/.test(prepared)) return photos.mayonnaise;
  if (/^(?:(?:prepared|ready to eat|bottled|regular|smooth|classic|american)\s+)*yellow mustard$/.test(prepared)) return photos.yellowMustard;
  if (/^(?:(?:dried|dry)\s+parsley(?:\s+(?:flakes|leaves))?|parsley\s+flakes)$/.test(prepared)) return photos.driedParsley;
  // Preparation labels do not change the pictured ingredient; dietary qualifiers do.
  text = text.replace(/^(?:(?:pre washed|ready to eat)\s*,?\s*)+/, "").trim();
  if (/^(?:(?:canned|drained|rinsed|cooked|ready to eat|whole)\s+)*(?:chickpeas?|garbanzo beans?)$/.test(text)) return photos.chickpeas;
  if (/^(?:(?:a|one|small|medium|large|ripe|yellow|fresh|whole|peeled|sliced|chopped|mashed)\s+)*bananas?$/.test(text)) {
    return /\bmashed\b/.test(text) ? photos.bananaMashed : /\b(peeled|sliced|chopped)\b/.test(text) ? photos.bananaPeeled : photos.bananaWhole;
  }
  if (!alternativeDairy.test(text) && /^(?:(?:plain|natural|greek|unsweetened|low fat|full fat|fat free)\s+)*yogh?urt$/.test(text)) return photos.yogurt;
  if (/^(?:(?:fresh|small|medium|large|whole|english|sliced|washed)\s+)*cucumbers?(?:\s+slices)?$/.test(text)) return photos.cucumber;
  if (/^(?:(?:fresh|washed|green|romaine|iceberg|shredded)\s+)*lettuce(?:\s+leaves)?$/.test(text)) return photos.lettuce;
  if (/^(?:(?:fresh|washed|ready|pre|finely)\s+)*(?:grated|shredded)\s+carrots?$/.test(text)) return photos.carrot;
  if (!alternativeDairy.test(text) && /^(?:(?:grated|shredded|yellow|mild|medium|sharp|cheddar)\s+)+(?:cheddar\s+)?cheese$/.test(text)) return photos.cheese;
  if (/^(?:(?:sliced|whole wheat|wheat|wholemeal|whole grain|brown|white|sandwich)\s+)*bread(?:\s+slices)?$/.test(text)) return photos.bread;
  return null;
}

/** Match the actual tool; a fork is never represented by an eating spoon. */
export function getToolPhoto(name: string): KitchenPhoto | null {
  const text = textOf(name);
  if (/\b(scale|scales)\b/.test(text)) return photos.scale;
  if (/\b(tablespoons?|teaspoons?|tbsp|tsp)\b/.test(text)) return photos.measuringPair;
  if (/\bmeasuring spoons?\b/.test(text)) return photos.spoons;
  if (/\bmeasuring (cup|jug)\b/.test(text) || /^metric cup$/.test(text)) return photos.cup;
  if (/\bforks?\b/.test(text)) return photos.fork;
  if (/\bspoons?\b/.test(text)) return photos.spoon;
  if (/\b(colander|strainer)\b/.test(text)) return photos.colander;
  if (/\b(oven mitts?|oven gloves?)\b/.test(text)) return photos.mitt;
  if (/\b(knife|knives|cutting board|chopping board)\b/.test(text)) return photos.cut;
  if (/\b(thermometer|temperature probe)\b/.test(text)) return photos.thermometer;
  if (/\b(skillet|frying pan|wok)\b/.test(text)) return photos.pan;
  if (/\b(saucepan|pot)\b/.test(text)) return photos.saucepan;
  if (/\bbowls?\b/.test(text)) return photos.bowl;
  return null;
}

/** Match only photographed meal families; unknown food stays an honest tool reference. */
export function getRecipePhoto(recipeId?: string, recipeTitle = ""): KitchenPhoto {
  const known = Object.prototype.hasOwnProperty.call(recipePhotoIds, recipeId || "") ? recipePhotoIds[recipeId || ""] : undefined;
  if (known) return photos[known];
  const title = textOf(recipeTitle);
  // A serving example must not contradict an explicitly requested exclusion.
  if (/\b(without|free from|no)\b|\b\w+ free\b/.test(title)) return photos.bowl;
  if (/\bkung\s+pao\b/.test(title) && /\bchicken\b/.test(title) && !/\b(vegan|vegetarian)\b/.test(title)) return photos.kungpao;
  if (/\btacos?\b/.test(title) && /\bbeef\b/.test(title) && !/\b(vegan|vegetarian)\b/.test(title)) return photos.taco;
  if (/\b(pasta|spaghetti)\b/.test(title) && /\b(tomato|marinara)\b/.test(title)) return photos.pasta;
  if (/\bbananas?\b/.test(title) && /\byogh?urt\b/.test(title) && !alternativeDairy.test(title) && !/\b(bread|cakes?|pancakes?|muffins?|smoothies?|frozen|parfaits?|granola|berries|strawberries|strawberry)\b/.test(title)) return photos.bananaYogurt;
  if (/^(?:plain\s+|greek\s+)?yogh?urt(?:\s+bowl)?$/.test(title)) return photos.yogurt;
  return photos.bowl;
}

export type PhotoContext = { title?: string; instruction?: string; recipeTitle?: string };

/** Specific ingredients and actions override broad generator labels. Every path stays offline. */
export function getGuidePhoto(kind: Visual, recipeId?: string, context: PhotoContext = {}): KitchenPhoto {
  const title = textOf(context.title || "");
  const action = textOf(title + " " + (context.instruction || ""));
  const meal = textOf(context.recipeTitle || "");
  const mealPhoto = getRecipePhoto(recipeId, context.recipeTitle);
  const gathering = kind === "gather" && /\b(gather|collect|tools|equipment)\b/.test(title);
  if (/\b(refrigerator|refrigerate|fridge)\b/.test(action)) return photos.fridge;
  if (!gathering && /\b(thermometer|internal temperature|temperature probe)\b/.test(action)) return photos.thermometer;
  if (/\b(dry|drying)\b/.test(title) && /\bhands?\b/.test(action)) return photos.dryHands;
  if (/\bhands?\b/.test(title) || (kind === "wash" && /\bhands?\b/.test(action))) return photos.wash;
  if (/\b(cleanup|cleaning|washing|wash|rinse|rinsing|dry)\b/.test(title) && /\b(tools?|dishes|workspace|counter|utensils|pots?|pans?)\b/.test(action)) return photos.cleanup;

  // Measuring tools take priority over the ingredient being measured.
  if (!gathering && (kind === "measure" || kind === "cup" || /\b(measur(?:e|ing)|weigh|tare|zero)\b/.test(title))) {
    if (/\b(scale|weigh|tare|grams?)\b/.test(action)) return photos.scale;
    if (/\b(cups?|jug)\b/.test(action)) return photos.cup;
    if (/\b(tablespoons?|teaspoons?|tbsp|tsp)\b/.test(action)) return photos.measuringPair;
    if (/\bmeasuring spoons?\b/.test(action)) return photos.spoons;
  }
  if (!gathering && (/\bdrain(?:ing)?\b/.test(title) || /\bpour\w*\b.*\bcolander\b/.test(action))) return photos.colander;
  if (kind === "serve") return mealPhoto;
  if (/\bboil(?:s|ing)?\b/.test(title)) return photos.boiling;
  if (kind === "heat") {
    if (/\bcool(?:ed|ing)?\b/.test(title) && !/\b(pot|pan|skillet)\b/.test(title)) return mealPhoto;
    if (/\boven\b/.test(action)) return photos.mitt;
    if (/\b(skillet|frying pan|wok)\b/.test(action)) return photos.pan;
    if (/\b(pot|saucepan)\b/.test(action) || /\b(pasta|spaghetti)\b/.test(meal)) return photos.saucepan;
    return photos.pan;
  }
  if (kind === "measure" && /\b(add|pour)\b/.test(title)) {
    if (/\b(skillet|pan|wok)\b/.test(action)) return photos.pan;
    if (/\b(pot|saucepan)\b/.test(action)) return photos.saucepan;
  }

  const ingredientFocus = title.replace(/^(?:get|gather|add|open|find|set out|take out|put in|sprinkle|stir|mix|spread|measure)\s+(?:the\s+)?/, "").replace(/\s+(?:gently|slowly)$/, "");
  let namedIngredient = getIngredientPhoto(ingredientFocus);
  // A short title may omit preparation details, but the complete step must establish them.
  if (/^potato(?:es)?$/.test(ingredientFocus) && /\b(canned|cooked|ready to eat)\b/.test(action)) namedIngredient = photos.cookedPotatoes;
  if (ingredientFocus === "parsley" && /\bdried parsley\b/.test(action)) namedIngredient = photos.driedParsley;
  if (ingredientFocus === "mustard" && /\byellow mustard\b/.test(action)) namedIngredient = photos.yellowMustard;
  const incompatible = /\b(without|free from|no|vegan|egg free|plant based)\b/.test(action)
    || (namedIngredient?.id === "cookedPotatoes" && /\b(raw|uncooked|sweet potatoes|fries|chips)\b/.test(action))
    || (namedIngredient?.id === "driedParsley" && /\b(fresh|basil|oregano)\b/.test(action))
    || (namedIngredient?.id === "yellowMustard" && /\b(greens|seeds|powder|dijon|honey|brown)\b/.test(action))
    || (namedIngredient?.id === "mayonnaise" && /\b(chipotle|spicy|sriracha)\b/.test(action));
  if (namedIngredient?.kind === "illustration" && !incompatible && !/\b(knife|knives|hot|oven|skillet|pan|pot|boiling)\b/.test(action) && ["gather", "spread", "measure", "mix"].includes(kind)) return namedIngredient;

  const mixing = /\b(stir(?:s|ring)?|mix(?:es|ing)?)\b/.test(title) || kind === "mix";
  const bananaYogurt = mealPhoto.id === "bananaYogurt" || (/\bbananas?\b/.test(action) && /\byogh?urt\b/.test(action) && !alternativeDairy.test(action) && !/\b(flour|batter|dough|cakes?|pancakes?|muffins?|smoothies?|granola)\b/.test(action + " " + meal));
  if (mixing && bananaYogurt) return photos.bananaYogurt;
  if (mixing && /\byogh?urt\b/.test(action) && !alternativeDairy.test(action)) return photos.yogurt;
  // This action photo contains tomato sauce. Never use it for cold food or other cuisines.
  if (mixing && (/\b(tomato|marinara)\s+(?:pasta\s+)?sauce\b/.test(action) || mealPhoto.id === "pasta")) return photos.stirring;
  if (mixing) return getToolPhoto(action) || photos.spoon;
  if (kind === "mash" || /\bmash(?:ed|ing)?\b/.test(title)) return /\bbananas?\b/.test(action) ? photos.bananaMashed : photos.fork;
  if (/\bpeel(?:ing)?\b/.test(title) && /\bbananas?\b/.test(action)) return photos.bananaPeeled;
  if (/\bbananas?\b/.test(title)) return /\b(piece|pieces|break|cut|add|put)\b/.test(action) ? photos.bananaPeeled : photos.bananaWhole;
  if (/\byogh?urt\b/.test(title) && !alternativeDairy.test(action)) return bananaYogurt && /\b(add|pour|put|mix)\b/.test(title) ? photos.bananaYogurt : photos.yogurt;
  if ((kind === "spread" || /\bspread(?:ing)?\b/.test(title)) && /\b(bread|sandwich)\b/.test(action + " " + meal) && /\b(cream cheese|creamy spread)\b/.test(action) && !alternativeDairy.test(action)) return photos.spreading;
  if (/\b(grated|shredded)\s+carrots?\b/.test(action)) return photos.carrot;
  if (/\b(grated|shredded)\s+(?:cheddar\s+)?cheese\b/.test(action) && !alternativeDairy.test(action) && !/\bmozzarella\b/.test(action)) return photos.cheese;
  if (/\b(cucumber|lettuce|bread)\b/.test(title) && kind !== "cut" && kind !== "fold") {
    if (/\bcucumber\b/.test(title)) return photos.cucumber;
    if (/\blettuce\b/.test(title)) return photos.lettuce;
    return photos.bread;
  }
  const tool = getToolPhoto(title);
  if (tool) return tool;
  if (kind === "gather" && /\bingredients?\b/.test(title) && mealPhoto.id !== "bowl") return mealPhoto;
  if (kind === "fold") return /\b(wrap|tortilla)\b/.test(action + " " + meal) || recipeId === "rainbow-chickpea-wraps" ? photos.wrap : photos.bowl;
  const ids: Partial<Record<Visual, string>> = {
    wash: "wash", measure: "spoons", cup: "cup", rinse: "colander", mash: "fork",
    mix: "spoon", gather: "bowl", spread: "spoon", cut: "cut", heat: "pan",
  };
  return photos[ids[kind] || "bowl"] || photos.bowl;
}

export const photoCredits = Object.values(photos);
