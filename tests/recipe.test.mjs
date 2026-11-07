import { test } from "node:test";
import assert from "node:assert/strict";
import { recipeSchema } from "../lib/recipe-schema.ts";
import { demoRecipe } from "../lib/recipe.ts";
import { adaptRecipe } from "../lib/gemini.ts";

test("demo recipe satisfies the same schema used for generated and saved recipes", () => {
  assert.equal(recipeSchema.safeParse(demoRecipe).success, true);
});
test("rejects unusable cooking steps and unreasonable timers", () => {
  assert.equal(
    recipeSchema.safeParse({ ...demoRecipe, steps: [] }).success,
    false,
  );
  assert.equal(
    recipeSchema.safeParse({
      ...demoRecipe,
      steps: [{ ...demoRecipe.steps[0], timerSeconds: -1 }],
    }).success,
    false,
  );
});
test("adapts provider output while keeping credentials server-side and assigning a draft identity", async () => {
  let sent;
  const result = await adaptRecipe(
    "A complete source recipe",
    "test-key",
    "test-model",
    async (url, options) => {
      sent = { url, ...options };
      return Response.json({
        steps: [
          { type: "thought", content: [{ type: "text", text: "ignored" }] },
          {
            type: "model_output",
            content: [{ type: "text", text: JSON.stringify(demoRecipe) }],
          },
        ],
      });
    },
  );
  assert.match(result.id, /^draft-/);
  assert.equal(result.title, demoRecipe.title);
  assert.equal(sent.headers["x-goog-api-key"], "test-key");
  assert.equal(JSON.parse(sent.body).model, "test-model");
  assert.equal(
    JSON.parse(sent.body).response_format.mime_type,
    "application/json",
  );
  assert.ok(!sent.url.includes("test-key"));
});
test("rejects malformed model output instead of publishing it", async () => {
  await assert.rejects(
    adaptRecipe("source", "key", "model", async () =>
      Response.json({
        steps: [
          {
            type: "model_output",
            content: [{ type: "text", text: '{"steps":[]}' }],
          },
        ],
      }),
    ),
    /incomplete/,
  );
});
test("returns actionable quota failure", async () => {
  await assert.rejects(
    adaptRecipe(
      "source",
      "key",
      "model",
      async () => new Response("", { status: 429 }),
    ),
    /quota/,
  );
});
