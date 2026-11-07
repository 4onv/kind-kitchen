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
const { photos, getGuidePhoto, getRecipePhoto } = exports;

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
  assert.equal(getGuidePhoto("measure", "generated", { title: "Measure oil", instruction: "Measure 1 tablespoon (15 mL) of oil." }).id, "spoons");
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
