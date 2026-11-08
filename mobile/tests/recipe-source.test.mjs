import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeRecipeSourceUrl } from "../src/recipeSource.mjs";

test("recipe source links accept public HTTPS pages and normalize them", () => {
  assert.equal(
    normalizeRecipeSourceUrl("  https://www.instagram.com/reel/example/  "),
    "https://www.instagram.com/reel/example/",
  );
  assert.equal(
    normalizeRecipeSourceUrl("https://www.youtube.com/watch?v=recipe"),
    "https://www.youtube.com/watch?v=recipe",
  );
});

test("recipe source links reject insecure, local, credentialed, and oversized URLs", () => {
  for (const value of [
    "http://example.com/recipe",
    "file:///etc/passwd",
    "https://user:password@example.com/recipe",
    "https://localhost/recipe",
    "https://kitchen.local/recipe",
    "https://127.0.0.1/recipe",
    "https://[::1]/recipe",
    `https://example.com/${"a".repeat(2050)}`,
    "not a URL",
  ])
    assert.equal(normalizeRecipeSourceUrl(value), null, value);
});
