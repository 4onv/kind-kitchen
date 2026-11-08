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
    assert.match(photo.sourceUrl, /^https:\/\//);
    assert.match(photo.licenseUrl, /^https:\/\//);
  }
});

test("cup measurements do not show tablespoons and measured transfers can show their pan", () => {
  assert.equal(getGuidePhoto("measure", "generated", { title: "Measure sauce", instruction: "Measure 1/2 metric cup (125 mL) of sauce." }).id, "cup");
  assert.equal(getGuidePhoto("measure", "generated", { title: "Measure oil", instruction: "Measure 1 tablespoon (15 mL) of oil." }).id, "measuringPair");
  assert.equal(getGuidePhoto("measure", "generated", { title: "Add sauce", instruction: "Your helper pours the measured sauce into the hot skillet." }).id, "pan");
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
