import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const exports = {};
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../src/RecipeOverview.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText, {
  exports,
  require: name => name === "react-native" ? { StyleSheet: { create: value => value }, Platform: { OS: "web" } } : {},
});
const { measuringToolLabel, previewTimerLabel } = exports;

test("spoon illustrations describe only an exactly recognized tool capacity", () => {
  for (const [name, expected] of [
    ["Quarter-teaspoon measuring spoon", "¼ tsp · 1.25 mL"],
    ["1/4 tsp (1.25 mL)", "¼ tsp · 1.25 mL"],
    ["½ teaspoon", "½ tsp · 2.5 mL"],
    ["half teaspoon measuring spoon", "½ tsp · 2.5 mL"],
    ["Measuring teaspoon", "1 tsp · 5 mL"],
    ["1 teaspoon (5 mL)", "1 tsp · 5 mL"],
    ["Tablespoon measuring spoon", "1 tbsp · 15 mL"],
    ["1 tablespoon (15 mL)", "1 tbsp · 15 mL"],
  ]) assert.equal(measuringToolLabel(name), expected, name);
  for (const name of [
    "½ tablespoon", "1/8 tsp", "2 teaspoons", "1 1/2 teaspoon", "1/2 tablespoon",
    "Measuring spoons: teaspoon and tablespoon", "Teaspoons", "Teaspoon or tablespoon",
    "1 teaspoon (15 mL)", "Tablespoon (20 mL)", "Half-teaspoon and quarter-teaspoon", "Eating spoon",
  ]) assert.equal(measuringToolLabel(name), null, name);
});

test("step previews preserve timer minutes and remaining seconds", () => {
  assert.equal(previewTimerLabel(20), "20 seconds");
  assert.equal(previewTimerLabel(60), "1 minute");
  assert.equal(previewTimerLabel(90), "1 minute 30 seconds");
  assert.equal(previewTimerLabel(601), "10 minutes 1 second");
});
