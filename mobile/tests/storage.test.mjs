import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("../src/storage.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

function storageWith(adapter) {
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require(name) {
      if (name === "@react-native-async-storage/async-storage") return { __esModule: true, default: adapter };
      if (name === "react-native") return { Platform: { OS: "web" } };
      if (name === "./connection") return { parseConnection: (v) => v };
      if (name === "expo-secure-store") return {};
      throw new Error(`Unexpected module ${name}`);
    },
  });
  return exports;
}

test("a slow earlier write cannot overwrite a newer complete recipe snapshot", async () => {
  let release, stored = null;
  const firstWrite = new Promise((resolve) => { release = resolve; });
  const started = [];
  const store = storageWith({
    async setItem(_key, value) {
      started.push(JSON.parse(value).version);
      if (started.length === 1) {
        assert.equal(JSON.parse(value).customRecipes[0].steps.length, 2);
        await firstWrite;
      }
      stored = value;
    },
    async getItem() { return stored; },
  });
  const initial = { version: 1, customRecipes: [{ id: "pasta", steps: ["wash", "cook"] }] };
  const first = store.saveState(initial);
  initial.customRecipes[0].steps.push("mutated after enqueue");
  const last = store.saveState({ version: 2, favorites: ["pasta"], customRecipes: [{ id: "pasta", steps: ["wash", "cook", "serve"], glossary: ["simmer"] }] });
  await Promise.resolve();
  assert.deepEqual(started, [1]);
  let readFinished = false;
  const read = store.readState().then((data) => { readFinished = true; return data; });
  await Promise.resolve();
  assert.equal(readFinished, false);
  release();
  assert.equal(await first, true);
  assert.equal(await last, true);
  assert.deepEqual(started, [1, 2]);
  const restored = JSON.parse(JSON.stringify(await read));
  assert.equal(restored.version, 2);
  assert.deepEqual(restored.favorites, ["pasta"]);
  assert.deepEqual(restored.customRecipes[0].steps, ["wash", "cook", "serve"]);
  assert.deepEqual(restored.customRecipes[0].glossary, ["simmer"]);
});

test("failed storage reports false and does not block later saves", async () => {
  let attempts = 0, stored = null;
  const store = storageWith({
    async setItem(_key, value) {
      if (++attempts === 1) throw new Error("Storage is full");
      stored = value;
    },
    async getItem() { return stored; },
  });
  assert.equal(await store.saveState({ favorites: ["pasta"] }), false);
  assert.equal(stored, null);
  assert.equal(await store.saveState({ favorites: ["pasta"], version: 2 }), true);
  assert.equal((await store.readState()).version, 2);
});

test("snapshot serialization failure returns false without poisoning the queue", async () => {
  const store = storageWith({ async setItem() {}, async getItem() { return null; } });
  const circular = {}; circular.self = circular;
  assert.equal(await store.saveState(circular), false);
  assert.equal(await store.saveState({ favorites: [] }), true);
});
