import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const catalogUrl = new URL("../src/photoCatalog.ts", import.meta.url);
const exports = {};
vm.runInNewContext(ts.transpileModule(readFileSync(catalogUrl, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports, require: (path) => path });
const { photos, getGuidePhoto, getRecipePhoto, getIngredientPhoto, getToolPhoto } = exports;

test("all photo choices are bundled JPEGs with source and license attribution", () => {
  for (const photo of Object.values(photos)) {
    const bytes = readFileSync(new URL(photo.source, catalogUrl));
    assert.equal(bytes[0], 0xff, photo.id);
    assert.equal(bytes[1], 0xd8, photo.id);
    assert(photo.author && photo.caption && photo.description && photo.changes, photo.id);
    if (photo.kind === "illustration") {
      assert.match(photo.description, /AI-generated/);
      assert.match(photo.source, /\/illustrations\//);
      assert.equal(photo.sourceUrl, undefined, "Generated assets must not claim a photographer's source");
      assert.equal(photo.licenseUrl, undefined, "No invented third-party licence");
    } else {
      assert.match(photo.sourceUrl, /^https:\/\//);
      assert.match(photo.licenseUrl, /^https:\/\//);
    }
  }
});

test("prepared potato salad ingredients have distinct bundled illustrations", () => {
  for (const [name, id] of [
    ["Canned fully cooked ready-to-eat potatoes (drained)", "cookedPotatoes"],
    ["Canned, fully cooked, ready-to-eat potatoes (drained)", "cookedPotatoes"],
    ["Cooked peeled potato pieces", "cookedPotatoes"],
    ["Prepared mayonnaise", "mayonnaise"],
    ["Store-bought mayonnaise", "mayonnaise"],
    ["Yellow mustard", "yellowMustard"],
    ["Prepared yellow mustard", "yellowMustard"],
    ["Dried parsley", "driedParsley"],
    ["Dried parsley flakes", "driedParsley"],
  ]) {
    const image = getIngredientPhoto(name);
    assert.equal(image?.id, id, name);
    assert.equal(image.kind, "illustration");
  }
  for (const name of ["Raw potatoes", "Potatoes", "Uncooked potatoes", "Canned sweet potatoes", "Potato chips", "Eggs", "Vegan mayonnaise", "Chipotle mayonnaise", "Mustard greens", "Mustard powder", "Mustard seeds", "Dijon mustard", "Honey mustard", "Fresh parsley", "Fresh parsley leaves", "Dried basil", "Dried parsley and oregano"]) assert.equal(getIngredientPhoto(name), null, name);
  assert.equal(getGuidePhoto("gather", "generated", { title: "Get prepared mayonnaise" }).id, "mayonnaise");
  assert.equal(getGuidePhoto("gather", "generated", { title: "Add yellow mustard" }).id, "yellowMustard");
  assert.equal(getGuidePhoto("measure", "generated", { title: "Measure yellow mustard", instruction: "Use 1 teaspoon (5 mL)." }).id, "measuringPair", "Quantity instructions still identify the correct measuring tool");
});

test("cup measurements do not show tablespoons and measured transfers can show their pan", () => {
  assert.equal(getGuidePhoto("measure", "generated", { title: "Measure sauce", instruction: "Measure 1/2 metric cup (125 mL) of sauce." }).id, "cup");
  assert.equal(getGuidePhoto("measure", "generated", { title: "Measure oil", instruction: "Measure 1 tablespoon (15 mL) of oil." }).id, "measuringPair");
  assert.equal(getGuidePhoto("measure", "generated", { title: "Add sauce", instruction: "Your helper pours the measured sauce into the hot skillet." }).id, "pan");
});

test("ingredient-focused mixing uses the correct food reference without changing preparation state", () => {
  assert.equal(getGuidePhoto("mix", "generated", { title: "Stir the mayonnaise", instruction: "Stir the mayonnaise gently for 90 seconds." }).id, "mayonnaise");
  assert.equal(getGuidePhoto("mix", "generated", { title: "Mix yellow mustard", instruction: "Mix the yellow mustard with an eating spoon." }).id, "yellowMustard");
  assert.equal(getGuidePhoto("gather", "generated", { title: "Add parsley", instruction: "Add the dried parsley to the bowl." }).id, "driedParsley");
  assert.equal(getGuidePhoto("mix", "generated", { title: "Mix potatoes", instruction: "Gently mix the fully cooked potatoes in the bowl." }).id, "cookedPotatoes");
  assert.notEqual(getGuidePhoto("mix", "generated", { title: "Mix potatoes", instruction: "Mix raw potatoes with the cooked potatoes." }).id, "cookedPotatoes");
  assert.notEqual(getGuidePhoto("mix", "generated", { title: "Mix mustard greens", instruction: "Mix the mustard greens in a bowl." }).id, "yellowMustard");
  assert.notEqual(getGuidePhoto("mix", "generated", { title: "Mix yellow mustard", instruction: "Use honey mustard instead of yellow mustard." }).id, "yellowMustard");
  assert.notEqual(getGuidePhoto("gather", "generated", { title: "Add parsley", instruction: "Add fresh parsley." }).id, "driedParsley");
  assert.notEqual(getGuidePhoto("mix", "generated", { title: "Stir mayonnaise", instruction: "Stir the vegan mayonnaise." }).id, "mayonnaise");
  assert.equal(getGuidePhoto("cut", "generated", { title: "Cut cooked potatoes", instruction: "Your helper uses a knife." }).id, "cut");
  assert.equal(getGuidePhoto("heat", "generated", { title: "Heat cooked potatoes", instruction: "Your helper uses the frying pan." }).id, "pan");
  assert.equal(getGuidePhoto("mix", "generated", { title: "Mix cooked potatoes", instruction: "Your helper checks the food thermometer." }).id, "thermometer");
});

test("specific heat steps identify the colander, thermometer, and stirring action", () => {
  assert.equal(getGuidePhoto("heat", "generated", { title: "Drain hot pasta", instruction: "Your helper pours the pasta into the colander." }).id, "colander");
  assert.equal(getGuidePhoto("heat", "generated", { title: "Check temperature", instruction: "Your helper checks the chicken with a food thermometer." }).id, "thermometer");
  assert.equal(getGuidePhoto("mix", "generated", { title: "Stir pasta and sauce", instruction: "Your helper gently stirs the food with a wooden spoon.", recipeTitle: "Simple Tomato Pasta" }).id, "stirring");
  assert.equal(getGuidePhoto("heat", "generated", { title: "Cool down check", instruction: "Wait while your helper checks the food.", recipeTitle: "Simple Tomato Pasta" }).id, "pasta");
});

test("hand drying, tool cleanup, and food storage have different references", () => {
  assert.equal(getGuidePhoto("wash", "generated", { title: "Dry hands", instruction: "Dry clean hands with a towel." }).id, "dryHands");
  assert.equal(getGuidePhoto("wash", "generated", { title: "Wash tools", instruction: "Wash the cooking tools with soap." }).id, "cleanup");
  assert.equal(getGuidePhoto("gather", "generated", { title: "Store leftovers", instruction: "Return perishable ingredients to the refrigerator." }).id, "fridge");
});

test("meal examples match their named families without assigning meat photos to other dishes", () => {
  assert.equal(getRecipePhoto("generated", "Kung Pao Chicken").id, "kungpao");
  assert.equal(getRecipePhoto("generated", "Canned-bean tacos with fully cooked beef").id, "taco");
  assert.equal(getRecipePhoto("generated", "Simple Tomato Pasta").id, "pasta");
  for (const title of ["Vegetarian bean tacos", "Kung Pao tofu", "Creamy chicken pasta", "Surprise salad"]) {
    assert.equal(getRecipePhoto("generated", title).id, "bowl", title);
  }
});


test("banana yogurt steps use the actual foods, with distinct peel, measure, add and mix references", () => {
  assert.equal(getRecipePhoto("banana-yogurt-bowl").id, "bananaYogurt");
  assert.equal(getRecipePhoto("generated", "Easy banana yoghurt bowl").id, "bananaYogurt");
  const context = { recipeTitle: "Banana yogurt bowl" };
  assert.equal(getGuidePhoto("gather", "generated", { ...context, title: "Peel the banana", instruction: "Pull the peel away from the banana." }).id, "bananaPeeled");
  assert.equal(getGuidePhoto("gather", "generated", { ...context, title: "Put banana pieces in the bowl", instruction: "Break the banana into small pieces." }).id, "bananaPeeled");
  assert.equal(getGuidePhoto("cup", "generated", { ...context, title: "Measure yogurt", instruction: "Spoon plain yogurt into a measuring cup to 125 mL." }).id, "cup");
  assert.equal(getGuidePhoto("gather", "generated", { ...context, title: "Add yogurt", instruction: "Scrape the yogurt into the bowl of banana." }).id, "bananaYogurt");
  assert.equal(getGuidePhoto("mix", "generated", { ...context, title: "Mix breakfast", instruction: "Stir the banana and yogurt with your spoon." }).id, "bananaYogurt");
  assert.equal(getGuidePhoto("mash", "generated", { title: "Mash banana", instruction: "Press the banana with the back of a fork." }).id, "bananaMashed");
});

test("ingredient references avoid unrelated foods and allergy-sensitive substitutions", () => {
  for (const [name, id] of [["Ripe banana", "bananaWhole"], ["Plain yogurt", "yogurt"], ["Unsweetened Greek yoghurt", "yogurt"], ["Canned chickpeas", "chickpeas"], ["Garbanzo beans", "chickpeas"], ["Cucumber", "cucumber"], ["Lettuce leaves", "lettuce"], ["Grated carrot", "carrot"], ["Grated cheese", "cheese"], ["Whole wheat bread", "bread"]]) {
    assert.equal(getIngredientPhoto(name)?.id, id, name);
  }
  for (const name of ["Banana bread", "Coconut yogurt", "Dairy-free yogurt", "Vegan grated cheese", "Grated mozzarella", "Cream cheese", "Peanut butter", "Plain yogurt or dairy-free alternative", "Banana flour", "Banana and yogurt", "Vegetable soup"]) {
    assert.equal(getIngredientPhoto(name), null, name);
  }
  for (const title of ["Peanut-free Kung Pao chicken", "Banana yogurt smoothie", "Dairy-free banana yogurt bowl", "Banana yogurt pancakes", "Vegan beef tacos"]) assert.equal(getRecipePhoto("generated", title).id, "bowl", title);
});

test("cold yogurt and other cuisines never receive the tomato stirring photo", () => {
  assert.equal(getGuidePhoto("mix", "generated", { title: "Stir yogurt", instruction: "Stir plain yogurt slowly." }).id, "yogurt");
  assert.equal(getGuidePhoto("mix", "generated", { title: "Stir chicken", instruction: "Your helper stirs the chicken in the hot pan.", recipeTitle: "Kung Pao Chicken" }).id, "spoon");
  assert.equal(getGuidePhoto("mix", undefined, { title: "Stir", instruction: "Move the spoon around in the bowl." }).id, "spoon");
  assert.equal(getGuidePhoto("spread", "generated", { title: "Spread cream cheese", instruction: "Spread the cream cheese on bread with a spoon." }).id, "spreading");
  assert.equal(getGuidePhoto("spread", "generated", { title: "Spread peanut butter", instruction: "Spread peanut butter on bread." }).id, "spoon");
  assert.equal(getGuidePhoto("mash", "generated", { title: "Mash chickpeas", instruction: "Press soft chickpeas with a fork." }).id, "fork");
});

test("tool lookup distinguishes measuring tools, eating tools and scale zeroing", () => {
  for (const [name, id] of [["Fork", "fork"], ["Eating spoon", "spoon"], ["1 tablespoon measuring spoon", "measuringPair"], ["Measuring spoons", "spoons"], ["Measuring cup (125 mL)", "cup"], ["Digital kitchen scale", "scale"], ["Colander", "colander"]]) assert.equal(getToolPhoto(name)?.id, id, name);
  assert.equal(getToolPhoto("Phone stand"), null);
  assert.equal(getGuidePhoto("measure", "generated", { title: "Zero the scale", instruction: "Press TARE. Check that the display says 0 g." }).id, "scale");
});

test("starter preparation labels match carrot and wheat bread without changing food types", () => {
  assert.equal(getIngredientPhoto("Pre-washed, ready-to-eat shredded carrot")?.id, "carrot");
  assert.equal(getIngredientPhoto("Wheat bread")?.id, "bread");
  for (const name of ["Ready-to-eat wheat pita bread", "Ready-to-eat mozzarella slices", "Wheat tortillas", "Ready-to-eat dairy-free yogurt", "Pre-washed, ready-to-eat carrot without salt", "Gluten-free wheat bread"]) {
    assert.equal(getIngredientPhoto(name), null, name);
  }
});
