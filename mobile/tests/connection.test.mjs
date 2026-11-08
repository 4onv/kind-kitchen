import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resolveServerBase,
  normalizeServerBase,
  parseConnection,
  connectionFromLink,
  recipeMatches,
} from "../src/connection.ts";

test("blank or corrupt saved settings cannot erase the configured API address", () => {
  assert.equal(
    resolveServerBase("", "http://192.168.0.184:8787/"),
    "http://192.168.0.184:8787",
  );
  assert.equal(
    resolveServerBase("broken", "https://kitchen.example/api"),
    "https://kitchen.example/api",
  );
  assert.equal(
    resolveServerBase("", "", "192.168.0.184:8081"),
    "http://192.168.0.184:8787",
  );
  assert.equal(resolveServerBase("", "", "untrusted.example:8081"), "");
  assert.equal(normalizeServerBase("https://name:password@example.com"), null);
});
test("launch pairing binds credentials to the trusted API host", () => {
  const token = "test-only-pairing-token-12345678",
    base = "http://192.168.0.184:8787";
  assert.deepEqual(
    connectionFromLink(
      `exp://192.168.0.184:8081/--/connect?pair=${token}`,
      base,
    ),
    { base, token },
  );
  assert.equal(
    connectionFromLink(`exp://other.example/--/connect?pair=${token}`, base),
    null,
  );
  assert.equal(
    connectionFromLink(`https://192.168.0.184/?pair=${token}`, base),
    null,
  );
  assert.equal(parseConnection({ base, token: "short" }), null);
  assert.equal(connectionFromLink("not a url", base), null);
});
test("library search matches multiple ingredients without requiring an exact phrase", () => {
  assert.equal(recipeMatches("apple", ["Pineapple pizza"]), false);
  assert.equal(recipeMatches("pineapple", ["Pineapple pizza"]), true);
  assert.equal(
    recipeMatches("banana yogurt", ["Creamy yogurt bowl", "banana", "honey"]),
    true,
  );
  assert.equal(
    recipeMatches("a recipe with banana", ["Banana breakfast", "yogurt"]),
    true,
  );
  assert.equal(
    recipeMatches("tomato pasta", ["Tomato sandwich", "bread"]),
    false,
  );
});
