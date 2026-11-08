import test from "node:test";
import assert from "node:assert/strict";
import {
  validateRecipePlan,
  recipeSchema,
  normalizeMetricCupLabels,
  generateRecipePlan,
  RecipePlanError,
} from "./recipe-plan.mjs";
import { createServices, createApi } from "./api.mjs";
import { once } from "node:events";

function fixture() {
  const step = (title, instruction, visual = "gather", extra = {}) => ({
    title,
    instruction,
    visual,
    terms: [],
    timer: null,
    safety: null,
    ...extra,
  });
  return {
    title: "Banana yogurt bowl",
    description: "A simple banana and yogurt breakfast.",
    minutes: 10,
    servings: 1,
    category: "Breakfast",
    tags: ["banana", "no-cook"],
    allergens: [],
    ingredients: [
      { name: "Banana", amount: "1 medium banana" },
      { name: "Plain yogurt", amount: "2 tablespoons (30 mL)" },
    ],
    tools: ["Bowl", "Spoon", "15 mL measuring spoon", "Soap", "Clean towel"],
    glossary: [],
    steps: [
      step(
        "Wash your hands",
        "Wash your hands with soap and running water for 20 seconds.",
        "wash",
        { timer: 20 },
      ),
      step("Dry your hands", "Dry your hands with a clean towel.", "wash"),
      step("Set out a bowl", "Put a clean bowl on the table."),
      step("Peel the banana", "Pull the banana skin down with your fingers."),
      step(
        "Break the banana",
        "Break the banana into small pieces with your fingers over the bowl.",
      ),
      step(
        "Measure the yogurt",
        "Fill the 1 tablespoon measuring spoon with yogurt.",
        "measure",
      ),
      step("Add the yogurt", "Put the measured yogurt into the bowl."),
      step(
        "Measure another spoon",
        "Fill the 1 tablespoon measuring spoon with yogurt again.",
        "measure",
      ),
      step(
        "Add the second spoon",
        "Put the measured yogurt into the same bowl.",
      ),
      step("Mix the food", "Stir the banana and yogurt with a spoon.", "mix"),
      step(
        "Put the yogurt away",
        "Put the closed yogurt container back in the refrigerator.",
      ),
      step(
        "Enjoy your breakfast",
        "Eat your banana yogurt bowl with a spoon.",
        "serve",
      ),
    ],
  };
}
const response = (recipe, metadata = {}) =>
  Response.json({
    candidates: [
      {
        content: {
          parts: [
            { text: JSON.stringify({ status: "ready", reason: "", recipe }) },
          ],
        },
        groundingMetadata: {
          groundingChunks: [
            {
              web: {
                uri: "https://example.com/source",
                title: "Provider source",
              },
            },
          ],
        },
        ...metadata,
      },
    ],
  });

test("a detailed 100-action guide preserves amounts, timers and sequential IDs without truncation", async () => {
  const draft = fixture();
  draft.servings = 6;
  draft.ingredients[1].amount = "46 tablespoons (690 mL)";
  // Forty-four extra measured spoonfuls plus the original two. Each measure and
  // transfer gets its own screen, exercising the actual larger guide boundary.
  const spoonfuls = Array.from({ length: 44 }, (_, index) => [
    { title: `Measure spoonful ${index + 3}`, instruction: "Fill the 15 mL measuring spoon with yogurt.", visual: "measure", terms: [], timer: null, safety: null },
    { title: `Add spoonful ${index + 3}`, instruction: "Tip the measured yogurt into the bowl.", visual: "measure", terms: [], timer: null, safety: null },
  ]).flat();
  draft.steps.splice(9, 0, ...spoonfuls);
  assert.equal(draft.steps.length, 100);
  let calls = 0;
  const { recipe } = await generateRecipePlan("banana yogurt for six", {
    config: { GEMINI_API_KEY: "test" },
    fetchImpl: async () => { calls++; return response(draft); },
  });
  assert.equal(calls, 1);
  assert.equal(recipe.steps.length, 100);
  assert.deepEqual(recipe.steps.map(step => step.id), Array.from({ length: 100 }, (_, index) => `${recipe.id}-step-${index + 1}`));
  assert.deepEqual(recipe.steps.map(step => step.instruction), draft.steps.map(step => step.instruction));
  assert.equal(recipe.steps[0].timer, 20);
  assert.equal(recipe.ingredients[1].amount, "46 tablespoons (690 mL)");
  assert.equal(recipeSchema.properties.recipe.properties.steps.maxItems, 100);
  draft.steps.push({ ...draft.steps[1] });
  assert.throws(() => validateRecipePlan(draft), error => error.status === 502 && /8-100/.test(error.validationIssue));
});

test("new guides repair definite combined actions while legacy cache validation remains compatible", async () => {
  const draft = fixture();
  draft.steps[5].instruction = "Measure 1 tablespoon (15 mL) of yogurt, then tip it into the bowl.";
  draft.steps.splice(6, 1);
  assert.doesNotThrow(() => validateRecipePlan(draft), "Style alone must not invalidate an existing safe cache entry");
  assert.throws(() => validateRecipePlan(draft, [], { requireAtomicActions: true }), error => /Step 6.*separate physical actions/.test(error.validationIssue));
  const corrected = fixture();
  corrected.steps[5].instruction = "Fill the 15 mL measuring spoon with yogurt.";
  corrected.steps[6].instruction = "Tip the measured yogurt into the bowl.";
  let calls = 0, repair;
  const result = await generateRecipePlan("banana yogurt", {
    config: { GEMINI_API_KEY: "test" },
    fetchImpl: async (_url, options) => {
      calls++;
      if (calls === 2) repair = JSON.parse(options.body).contents[0].parts[0].text;
      return response(calls === 1 ? draft : corrected);
    },
  });
  assert.equal(calls, 2); assert.equal(result.recipe.steps.length, draft.steps.length + 1);
  assert.match(repair, /Step 6.*separate physical actions/);
  assert.match(repair, /Preserve every quantity, destination, timer and safety condition/);
  assert.match(repair, /Do not delete or truncate an action/);
  assert.match(repair, /BEGIN_RECIPE_DATA/);
  assert.equal(result.recipe.steps[5].instruction, corrected.steps[5].instruction);
  assert.equal(result.recipe.steps[6].instruction, corrected.steps[6].instruction);
});

test("atomic-action checks distinguish actual extra actions from ingredients, measurements and safety qualifiers", () => {
  const safety = { title: "Your helper handles the tray", message: "The tray may be hot. Stay at the table while your helper handles it.", helper: true };
  const examples = [
    { instruction: "Stir the banana and yogurt with the spoon." },
    { instruction: "Mix the banana and dry oats in the bowl." },
    { instruction: "Measure the yogurt and mix of fruit with the measuring cup." },
    { instruction: "Measure 1.5 tablespoons (22.5 mL) of yogurt with the measuring spoon." },
    { instruction: "Wait for 20 seconds while your helper watches the bowl.", timer: 20, safety },
    { instruction: "Your helper puts the tray on the table. Do not touch the hot tray.", safety },
    { instruction: "If the bowl is cool, place the bowl on the table." },
  ];
  for (const example of examples) {
    const draft = fixture(); Object.assign(draft.steps[5], example);
    assert.doesNotThrow(() => validateRecipePlan(draft, [], { requireAtomicActions: true }), example.instruction);
  }
  for (const instruction of [
    "Measure the yogurt and put the measured yogurt into the bowl.",
    "Fill the spoon. Tip the measured yogurt into the bowl.",
    "Place the bowl on the table; add the measured yogurt.",
    "Your helper lifts the hot bowl and places the hot bowl on the table.",
  ]) {
    const draft = fixture(); draft.steps[5].instruction = instruction;
    if (/helper/.test(instruction)) draft.steps[5].safety = safety;
    assert.throws(() => validateRecipePlan(draft, [], { requireAtomicActions: true }), error => /separate physical actions/.test(error.validationIssue), instruction);
  }
});

test("counted food slices do not trigger a knife warning, while cutting and hot portions still do", () => {
  const recipe = fixture();
  recipe.steps[4] = { title: "Add cheese", instruction: "Place 2 slices of cheese on the plate.", visual: "mix", terms: [], timer: null, safety: null };
  assert.doesNotThrow(() => validateRecipePlan(recipe));
  for (const instruction of [
    "Slice 2 slices of cheese into smaller pieces.",
    "Place 2 slices of hot pizza on the plate.",
    "Use a knife to move 2 slices of cheese onto the plate.",
    "Cut a slice of bread into squares.",
  ]) {
    recipe.steps[4].instruction = instruction;
    assert.throws(() => validateRecipePlan(recipe), e => /helper/.test(e.validationIssue));
  }
});

test("placing a baking sheet is not a baking interval, while actual baking still needs a timer", () => {
  const recipe = fixture();
  recipe.steps[4] = { title: "Place the crust", instruction: "Your helper places the pre-baked crust on the baking sheet.", visual: "gather", terms: [], timer: null, safety: { title: "Helper handles tray", message: "Stay at the table while your helper handles the baking sheet.", helper: true } };
  assert.doesNotThrow(() => validateRecipePlan(recipe));
  recipe.steps[4].instruction = "Your helper will bake the pizza on the baking sheet.";
  assert.throws(() => validateRecipePlan(recipe), e => /timed action/.test(e.validationIssue));
});

test("generated recipes receive stable IDs, corrected vocabulary, and known allergen flags", () => {
  const a = fixture();
  a.glossary = [
    {
      id: "trick",
      title: "Tablespoon",
      description: "A huge amount.",
      visual: "gather",
      tip: "Guess.",
    },
  ];
  a.steps[5].terms = ["trick"];
  const result = validateRecipePlan(a);
  assert.equal(result.id, validateRecipePlan(a).id);
  assert.equal(result.origin, "gemini");
  assert.match(result.id, /^ai-[a-f0-9]{20}$/);
  assert.ok(result.allergens.includes("Milk"));
  const help = result.glossary.find((t) => t.title === "Tablespoon");
  assert.match(help.description, /15 millilitres/);
  assert.ok(result.steps[5].terms.includes(help.id));
  assert.ok(result.glossary.some((t) => t.title === "Stir"));
  assert.ok(result.steps.every((s) => s.id.startsWith(result.id)));
  assert.deepEqual(result.sources, []);
});

test("missing or inconsistent countdowns are rejected before reaching the app", () => {
  for (const change of [
    (s) => {
      s.timer = null;
    },
    (s) => {
      s.timer = 10;
    },
    (s) => {
      s.timer = -20;
    },
    (s) => {
      s.timer = Infinity;
    },
    (s) => {
      s.instruction = "Wash your hands with soap for twenty seconds.";
    },
    (s) => {
      s.instruction = "Wash your hands with soap for 20 to 30 seconds.";
      s.timer = 30;
    },
  ]) {
    const a = fixture();
    change(a.steps[0]);
    assert.throws(() => validateRecipePlan(a), RecipePlanError);
  }
  const waiting = fixture();
  waiting.steps[2].instruction = "Wait for the food to cool.";
  assert.throws(() => validateRecipePlan(waiting), RecipePlanError);
  const hidden = fixture();
  hidden.steps[2].timer = 30;
  assert.throws(() => validateRecipePlan(hidden), RecipePlanError);
});

test("separate handwashing screens require wetting, soap, a timed rub, rinsing, and drying before food steps", () => {
  const a = fixture();
  const wash = (instruction, extra = {}) => ({
    title: "Wash hands",
    instruction,
    visual: "wash",
    terms: [],
    timer: null,
    safety: null,
    ...extra,
  });
  a.steps.splice(
    0,
    2,
    wash("Wet your hands with warm running water."),
    wash("Put soap on your hands."),
    wash("Rub your soapy hands together for 20 seconds.", { timer: 20 }),
    wash("Rinse your hands with running water."),
    wash("Dry your hands with a clean towel."),
  );
  assert.doesNotThrow(() => validateRecipePlan(a));
  for (const index of [0, 1, 2, 3, 4]) {
    const bad = structuredClone(a);
    bad.steps.splice(index, 1);
    assert.throws(() => validateRecipePlan(bad), RecipePlanError);
  }
  const short = structuredClone(a);
  short.steps[2].instruction = "Rub your hands for 10 seconds.";
  short.steps[2].timer = 10;
  assert.throws(() => validateRecipePlan(short), RecipePlanError);
});

test("knife, appliance and hot steps cannot bypass helper gates through a benign visual key", () => {
  for (const instruction of [
    "Use a knife to cut the banana.",
    "Ask your helper to preheat the oven.",
    "Pour hot water into the bowl.",
    "Open the can with a can opener.",
    "Turn on the blender.",
  ]) {
    const a = fixture();
    a.steps[2].instruction = instruction;
    assert.throws(() => validateRecipePlan(a), RecipePlanError);
    a.steps[2].safety = {
      title: "Wait for your helper",
      message:
        "This tool can hurt. Keep your hands away. Your helper does this action.",
      helper: false,
    };
    assert.throws(() => validateRecipePlan(a), RecipePlanError);
    a.steps[2].safety.helper = true;
    if (!instruction.startsWith("Ask your helper"))
      a.steps[2].instruction = "Ask your helper to " + instruction[0].toLowerCase() + instruction.slice(1);
    assert.doesNotThrow(() => validateRecipePlan(a));
  }
});

test("gathering oven mitts is harmless but protective equipment cannot hide a real hazard", () => {
  for (const instruction of ["Place a clean oven mitt on the table.", "Gather the dry oven mitts and a bowl."]) {
    const a = fixture();
    a.steps[2].title = "Gather oven mitts";
    a.steps[2].instruction = instruction;
    assert.doesNotThrow(() => validateRecipePlan(a));
  }
  for (const instruction of [
    "Use oven mitts to remove the hot pan from the oven.",
    "Put on an oven mitt and open the oven.",
    "Gather oven mitts and turn on the burner.",
    "Pick up the hot oven mitts.",
    "Gather oven mitts and a knife.",
  ]) {
    const a = fixture();
    a.steps[2].instruction = instruction;
    assert.throws(() => validateRecipePlan(a), error => error.status === 502 && /helper/.test(error.validationIssue));
  }
  const visual = fixture();
  visual.steps[2].instruction = "Gather the dry oven mitts.";
  visual.steps[2].visual = "heat";
  assert.throws(() => validateRecipePlan(visual), error => error.status === 502 && /helper/.test(error.validationIssue));
});

const helperGate = { title: "Your helper does this", message: "Keep clear. Your helper handles the food and tools.", helper: true };
const cleanupStep = instruction => ({ title: "Clean the tools", instruction, visual: "wash", terms: [], timer: null, safety: null });

test("warm food handling requires an explicit helper while warm handwashing does not", () => {
  for (const food of ["warm pasta", "warm tomato sauce", "warm serving bowl", "warmed pot", "warm bread", "warm sweet potatoes"]) {
    const a = fixture();
    a.steps[2].instruction = `Your helper puts the ${food} on the table.`;
    assert.throws(() => validateRecipePlan(a), e => e.status === 502 && /warm food\/cookware/.test(e.validationIssue));
    a.steps[2].safety = helperGate;
    assert.doesNotThrow(() => validateRecipePlan(a));
  }
  for (const instruction of ["Wet your hands with warm running water.", "Rinse your hands with warm tap water."]) {
    const a = fixture(); a.steps[2].instruction = instruction; a.steps[2].visual = "wash";
    assert.doesNotThrow(() => validateRecipePlan(a));
  }
});

test("a hazard gate or helper assistance cannot assign a risky action to the learner", () => {
  for (const instruction of [
    "Place the pot on the stove.",
    "Your helper assists you as you place the pot on the stove.",
    "Your helper watches you pour the hot water.",
  ]) {
    const a = fixture(); Object.assign(a.steps[2], { instruction, safety: helperGate });
    assert.throws(() => validateRecipePlan(a), e => e.status === 502 && /actor in the instruction/.test(e.validationIssue));
  }
  for (const instruction of ["Your helper places the pot on the stove.", "Ask your trusted helper to slowly pour the hot water."]) {
    const a = fixture(); Object.assign(a.steps[2], { instruction, safety: helperGate });
    assert.doesNotThrow(() => validateRecipePlan(a));
  }
});

test("manual soapy tool washing must be followed by rinsing before drying", () => {
  const wash = cleanupStep("Wash the used measuring cups and spoon with a soapy sponge.");
  const rinse = cleanupStep("Rinse all soap off the measuring cups and spoon with clean water.");
  const dry = cleanupStep("Dry the clean measuring cups and spoon with a clean towel.");
  for (const sequence of [[rinse, wash, dry], [wash, dry, rinse], [wash], [wash, cleanupStep("Rinse the banana with water."), dry], [wash, cleanupStep("Rinse the soap off your hands."), dry]]) {
    const a = fixture(); a.steps.push(...sequence);
    assert.throws(() => validateRecipePlan(a), e => e.status === 502 && /rinse.*BEFORE drying/.test(e.validationIssue));
  }
  const a = fixture(); a.steps.push(wash, rinse, dry, cleanupStep("Put the clean tools into their drawer."));
  assert.doesNotThrow(() => validateRecipePlan(a));
});

test("combined hot transfers and drying plus storage need separate action screens", () => {
  for (const instruction of [
    "Your helper wears oven mitts, lifts the hot pot, and pours the water into the colander.",
    "Your helper shakes the hot colander and transfers pasta to the bowl.",
  ]) {
    const a = fixture(); Object.assign(a.steps[2], { instruction, safety: helperGate });
    assert.throws(() => validateRecipePlan(a), e => e.status === 502 && /split putting on mitts/.test(e.validationIssue));
  }
  const combined = fixture(); combined.steps.push(cleanupStep("Dry the tools with a towel and return them to storage."));
  assert.throws(() => validateRecipePlan(combined), e => e.status === 502 && /drying and storing/i.test(e.validationIssue));
  const split = fixture();
  for (const instruction of ["Your helper puts on dry oven mitts.", "Your helper lifts the hot pot to the colander in the sink.", "Your helper pours the hot water into the colander."])
    split.steps.push({ ...cleanupStep(instruction), visual: "heat", safety: helperGate });
  assert.doesNotThrow(() => validateRecipePlan(split));
});

test("unusable references, unsafe food preparations, and malformed shape are rejected", () => {
  for (const change of [
    (a) => a.steps[0].terms.push("missing"),
    (a) => (a.ingredients[0].amount = "some"),
    (a) => (a.ingredients[0].name = "Raw chicken"),
    (a) => (a.ingredients[0].name = "Chicken breast"),
    (a) => (a.ingredients[0].name = "Egg"),
    (a) => (a.steps[2].instruction = "Deep-fry the banana."),
    (a) => (a.minutes = NaN),
    (a) => (a.servings = 100),
    (a) => (a.steps = []),
    (a) =>
      (a.glossary = [
        {
          id: "duplicate",
          title: "x",
          description: "x",
          visual: "gather",
          tip: "x",
        },
        {
          id: "duplicate",
          title: "x",
          description: "x",
          visual: "gather",
          tip: "x",
        },
      ]),
  ]) {
    const a = fixture();
    change(a);
    assert.throws(() => validateRecipePlan(a), RecipePlanError);
  }
});

test("Gemini recipe request is structured, bounded, private, and does not claim web search", async () => {
  let sent;
  const result = await generateRecipePlan("banana yogurt", {
    config: { GEMINI_API_KEY: "private-test-key" },
    fetchImpl: async (url, options) => {
      sent = { url, options };
      return response(fixture());
    },
  });
  assert.equal(result.provider, "gemini");
  assert.equal(result.recipe.sources[0].url, "https://example.com/source");
  assert.equal(sent.options.headers["x-goog-api-key"], "private-test-key");
  assert.ok(!sent.options.body.includes("private-test-key"));
  assert.ok(!sent.url.includes("private-test-key"));
  const request = JSON.parse(sent.options.body);
  assert.equal(request.tools, undefined);
  assert.equal(request.generationConfig.responseMimeType, "application/json");
  assert.ok(request.generationConfig.responseJsonSchema);
  assert.match(sent.url, /models\/gemini-3\.1-flash-lite:generateContent$/);
  assert.deepEqual(request.generationConfig.thinkingConfig, { thinkingLevel: "low" });
  assert.match(request.systemInstruction.parts[0].text, /one physical action/);
  assert.match(request.systemInstruction.parts[0].text, /timers whenever/);
  const shape = request.generationConfig.responseJsonSchema.properties.recipe.properties;
  const ids = shape.glossary.items.properties.id.enum;
  assert.equal(ids.length, 30);
  assert.ok(ids.every(id => /^[a-z0-9-]+$/.test(id)));
  assert.deepEqual(shape.steps.items.properties.terms.items.enum, ids);
  assert.match(shape.steps.items.properties.timer.description, /8 minutes = 480/);
  assert.match(shape.steps.items.properties.safety.description, /serving hot food/);
  assert.match(result.message, /helper.*review/);
});

test("rejected pasta draft mistakes stay rejected while explicit durations and per-step helper gates pass", () => {
  const ids = fixture();
  ids.glossary = [{ id: "metric_cup", title: "Metric cup", description: "A measuring cup.", visual: "cup", tip: "Use the marked cup." }];
  assert.throws(() => validateRecipePlan(ids), RecipePlanError);
  ids.glossary[0].id = "term-1";
  ids.steps[5].terms = ["term-1"];
  assert.doesNotThrow(() => validateRecipePlan(ids));

  const waiting = fixture();
  waiting.steps[2] = { title: "Wait for pasta", instruction: "Wait while the pasta cooks.", visual: "heat", terms: [], timer: 480, safety: { title: "Your helper watches the pot", message: "Hot water can burn. Stay at the table. Your helper watches the pot.", helper: true } };
  assert.throws(() => validateRecipePlan(waiting), RecipePlanError);
  waiting.steps[2].instruction = "Wait at the table for 8 minutes while your helper watches the cooking pasta.";
  assert.doesNotThrow(() => validateRecipePlan(waiting));

  for (const instruction of ["Your helper returns the hot drained pasta to the pot.", "Your helper stirs the sauce into the hot pasta.", "Your helper serves the hot pasta into your bowl."]) {
    const hot = fixture();
    hot.steps[2] = { ...hot.steps[2], instruction, visual: "serve" };
    assert.throws(() => validateRecipePlan(hot), RecipePlanError);
    hot.steps[2].safety = { title: "Wait for your helper", message: "Hot food and the pot can burn. Stay at the table. Your helper handles the food and pot.", helper: true };
    assert.doesNotThrow(() => validateRecipePlan(hot));
  }
});

test("unavailable, unsuitable, and malformed provider answers are never presented as generated recipes", async () => {
  for (const fetchImpl of [
    async () => new Response("secret", { status: 503 }),
    async () => {
      throw new DOMException("secret", "TimeoutError");
    },
    async () => Response.json({ steps: [] }),
    async () => response({ ...fixture(), steps: [] }),
  ]) {
    await assert.rejects(
      generateRecipePlan("banana", {
        config: { GEMINI_API_KEY: "secret" },
        fetchImpl,
      }),
      (e) =>
        e instanceof RecipePlanError &&
        [502, 503].includes(e.status) &&
        !e.message.includes("secret"),
    );
  }
  await assert.rejects(
    generateRecipePlan("deep-fried chips", {
      config: {},
      fetchImpl: () => {
        throw Error("Must not call");
      },
    }),
    (e) => e.status === 422,
  );
  await assert.rejects(
    generateRecipePlan("banana", { config: {} }),
    (e) => e.status === 503,
  );
  await assert.rejects(
    generateRecipePlan("banana", {
      config: { GEMINI_API_KEY: "test" },
      fetchImpl: async () =>
        Response.json({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      status: "unsupported",
                      reason: "not suitable",
                      recipe: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
    }),
    (e) => e.status === 422,
  );
});

test("cached recipe results save provider calls and cannot be mutated by clients", async () => {
  let calls = 0;
  const service = createServices({
    catalog: [],
    config: { GEMINI_API_KEY: "test" },
    fetchImpl: async () => {
      calls++;
      return response(fixture());
    },
  });
  const a = await service.recipe("banana");
  a.recipe.title = "changed";
  const b = await service.recipe("BANANA");
  assert.equal(calls, 1);
  assert.equal(b.recipe.title, "Banana yogurt bowl");
});

test("Fries-style long allergen warnings identify the exact field and helper gaps in one repair", async () => {
  const draft = fixture();
  const warning = "May contain wheat or soy depending on the brand; always check the package label";
  assert.equal(warning.length, 79);
  draft.allergens = [warning];
  draft.steps[4] = { title: "Prepare tray", instruction: "Your helper places parchment paper on the baking sheet.", visual: "gather", terms: [], timer: null, safety: null };
  assert.throws(() => validateRecipePlan(draft), error =>
    /allergens\[0\].*60 characters/.test(error.validationIssue) &&
    /Preserve the full package-label warning/.test(error.validationIssue) &&
    /Step 5.*safety object/.test(error.validationIssue));
  const corrected = fixture();
  corrected.allergens = ["Wheat", "Soy"];
  corrected.steps.push({ title: "Helper checks the label", instruction: "Your helper checks the package label because the brand may contain wheat or soy.", visual: "gather", terms: [], timer: null, safety: null });
  let calls = 0;
  const result = await generateRecipePlan("Fries", { config: { GEMINI_API_KEY: "test" }, fetchImpl: async (url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    assert.match(body.systemInstruction.parts[0].text, /ALLERGEN FIELD/);
    if (calls === 2) {
      assert.match(body.contents[0].parts[0].text, /allergens\[0\].*60 characters/);
      assert.match(body.contents[0].parts[0].text, /Step 5.*safety object/);
    }
    return response(calls === 1 ? draft : corrected);
  } });
  assert.equal(calls, 2);
  assert.ok(result.recipe.allergens.includes("Wheat") && result.recipe.allergens.includes("Soy"));
  assert.ok(result.recipe.steps.some(step => /package label.*wheat or soy/.test(step.instruction)));
});

test("one correction repairs an invalid guide, uses the remaining budget, and caches only the valid result", async (t) => {
  let calls = 0,
    clock = 0;
  const requests = [],
    timeouts = [];
  const bad = fixture();
  bad.steps[0].timer = null;
  t.mock.method(AbortSignal, "timeout", (ms) => {
    timeouts.push(ms);
    return new AbortController().signal;
  });
  const corrected = await generateRecipePlan("banana yogurt", {
    config: { GEMINI_API_KEY: "test" },
    now: () => clock,
    fetchImpl: async (url, options) => {
      calls++;
      requests.push(JSON.parse(options.body));
        clock = 30_000;
      return response(calls === 1 ? bad : fixture());
    },
  });
  assert.equal(corrected.provider, "gemini");
  assert.equal(corrected.recipe.steps[0].timer, 20);
  assert.equal(calls, 2);
  assert.deepEqual(timeouts, [25_000, 30_000]);
  const repair = requests[1].contents[0].parts[0].text;
  assert.match(repair, /untrusted DATA/);
  assert.match(repair, /OWN safety object/);
  assert.match(repair, /identical timer in seconds/);
  assert.match(repair, /exact ingredient quantity/);
  assert.equal(requests[1].systemInstruction.parts[0].text, requests[0].systemInstruction.parts[0].text);
  const policy = requests[1].systemInstruction.parts[0].text;
  assert.match(policy, /first FIVE steps/);
  assert.match(policy, /74°C.*165°F/);
  assert.match(policy, /deep-frying/);
  assert.match(policy, /Each step|Every step/);
  assert.match(policy, /12 words or fewer/);
  assert.match(policy, /Use 8-100 very small steps/);
  assert.match(policy, /More words are allowed when a complete measurement, helper role or safety condition needs them/);
  assert.match(policy, /Never shorten by removing a safety check or needed detail/);
  assert.ok(repair.indexOf("\nSpecific validation failure:") < 1400, "Repair reminders must not duplicate the whole system policy.");
  const opening = "\nBEGIN_RECIPE_DATA\n", closing = "\nEND_RECIPE_DATA";
  const draftStart = repair.indexOf(opening) + opening.length;
  assert.ok(draftStart >= opening.length && repair.endsWith(closing));
  assert.deepEqual(JSON.parse(repair.slice(draftStart, -closing.length)), { request: "banana yogurt", draft: { status: "ready", reason: "", recipe: bad } });
  assert.ok(
    repair.includes(
      JSON.stringify({
        request: "banana yogurt",
        draft: { status: "ready", reason: "", recipe: bad },
      }),
    ),
  );
  let cachedCalls = 0;
  const service = createServices({
    catalog: [],
    config: { GEMINI_API_KEY: "test" },
    fetchImpl: async () => response(++cachedCalls === 1 ? bad : fixture()),
  });
  const first = await service.recipe("banana");
  const again = await service.recipe("BANANA");
  assert.equal(cachedCalls, 2);
  assert.equal(first.recipe.id, again.recipe.id);
});

test("two invalid drafts fail closed without a third provider request", async () => {
  let calls = 0;
  const bad = fixture();
  bad.steps[2].instruction = "Your helper opens the oven.";
  await assert.rejects(
    generateRecipePlan("banana", {
      config: { GEMINI_API_KEY: "test" },
      fetchImpl: async () => {
        calls++;
        return response(bad);
      },
    }),
    (e) => e instanceof RecipePlanError && e.status === 502,
  );
  assert.equal(calls, 2);
});

test("multiple countdowns in one step give the correction request a precise actionable failure", async () => {
  const bad = fixture();
  bad.steps[2] = {
    title: "Wait for water", instruction: "Wait at the table for 300 seconds while your helper watches the heating water, checking every 60 seconds.",
    visual: "heat", terms: [], timer: 300,
    safety: { title: "Hot stove", message: "Stay at the table. Your helper watches the hot pot.", helper: true },
  };
  assert.throws(() => validateRecipePlan(bad), error => error.status === 502 && /Step 3.*300, 60/.test(error.validationIssue));
  const requests = [];
  const result = await generateRecipePlan("tomato pasta", {
    config: { GEMINI_API_KEY: "test" },
    fetchImpl: async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return response(requests.length === 1 ? bad : fixture());
    },
  });
  assert.equal(result.provider, "gemini");
  assert.equal(requests.length, 2);
  assert.match(requests[1].contents[0].parts[0].text, /Specific validation failure: Step 3.*different durations/);
  assert.match(requests[1].contents[0].parts[0].text, /Remove periodic 'checking every' intervals/);
  assert.match(requests[0].systemInstruction.parts[0].text, /AVAILABLE ID choices, NOT thirty required entries/);
});

test("non-capacity provider errors, network, malformed, and expired responses do not trigger correction requests", async () => {
  for (const answer of [
    () => new Response("bad request", { status: 400 }),
    () => new Response("unauthorized", { status: 401 }),
    () => new Response("missing model", { status: 404 }),
    () => {
      throw new TypeError("network unavailable");
    },
    () => Response.json({ candidates: [] }),
  ]) {
    let calls = 0;
    await assert.rejects(
      generateRecipePlan("banana", {
        config: { GEMINI_API_KEY: "test" },
        fetchImpl: async () => {
          calls++;
          return answer();
        },
      }),
      (e) => [422, 503].includes(e.status),
    );
    assert.equal(calls, 1);
  }
  let calls = 0,
    clock = 0;
  const bad = fixture();
  bad.steps[0].timer = null;
  await assert.rejects(
    generateRecipePlan("banana", {
      config: { GEMINI_API_KEY: "test" },
      now: () => clock,
      fetchImpl: async () => {
        calls++;
        clock = 60_001;
        return response(bad);
      },
    }),
    (e) => e.status === 503 && /taking too long/.test(e.message),
  );
  assert.equal(calls, 1);
});

function cookedChickenFixture() {
  const a = fixture();
  a.title = "Kung Pao Chicken with fully cooked chicken";
  a.description = "An adapted guide using fully cooked ready-to-eat chicken pieces.";
  a.allergens = ["Peanuts"];
  a.ingredients = [
    { name: "Fully cooked ready-to-eat chicken pieces", amount: "1/2 metric cup (125 mL)" },
    { name: "Peanuts", amount: "1 tablespoon (15 mL)" },
    { name: "Soy sauce", amount: "1 teaspoon (5 mL)" },
  ];
  const step = (instruction, visual = "measure") => ({ title: "Prepare the bowl", instruction, visual, terms: [], timer: null, safety: null });
  a.steps = [...a.steps.slice(0, 2),
    step("Put a clean bowl on the table.", "gather"),
    step("Measure 1/2 metric cup (125 mL) of fully cooked chicken using the measuring cup."),
    step("Put the measured chicken into the bowl."),
    step("Measure 1 tablespoon (15 mL) of peanuts with a measuring spoon."),
    step("Put the measured peanuts into the bowl."),
    step("Measure 1 teaspoon (5 mL) of soy sauce with a measuring spoon."),
    step("Put the measured soy sauce into the bowl."),
    step("Use a spoon to eat from your bowl.", "serve"),
  ];
  return a;
}

test("ordinary dish names can correct an over-refusal or unspecified protein using a disclosed cooked adaptation", async () => {
  const unsupportedResponse = () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ status: "unsupported", reason: "usually made with raw ingredients", recipe: null }) }] } }] });
  for (const query of ["Kung Pao Chicken", "Taco"]) {
    const cooked = cookedChickenFixture();
    if (query === "Taco") { cooked.title = "Taco with fully cooked chicken"; cooked.description = "A taco adaptation using fully cooked ready-to-eat chicken."; }
    for (const first of [unsupportedResponse, () => response({ ...cooked, ingredients: [{ name: "Chicken breast", amount: "125 mL" }] })]) {
      const requests = [];
      const result = await generateRecipePlan(query, { config: { GEMINI_API_KEY: "test" }, fetchImpl: async (_url, options) => { requests.push(JSON.parse(options.body)); return requests.length === 1 ? first() : response(cooked); } });
      assert.equal(requests.length, 2);
      assert.match(result.recipe.title, /fully cooked chicken/);
      assert.match(result.recipe.description, /fully cooked/);
      for (const allergen of ["Peanut", "Soy", "Wheat"]) assert.ok(result.recipe.allergens.includes(allergen));
      assert.equal(result.recipe.allergens.filter(name => /^peanuts?$/i.test(name)).length, 1);
      assert.match(requests[1].contents[0].parts[0].text, /fully.cooked|fully cooked/);
    }
  }
  let calls = 0;
  const bad = { ...cookedChickenFixture(), ingredients: [{ name: "Raw chicken", amount: "125 mL" }] };
  await assert.rejects(generateRecipePlan("Kung Pao Chicken", { config: { GEMINI_API_KEY: "test" }, fetchImpl: async () => { calls++; return response(bad); } }), error => error.status === 422);
  assert.equal(calls, 2);
  for (const query of ["raw chicken tacos", "deep-fried tacos", "pressure-cook chicken"]) {
    await assert.rejects(generateRecipePlan(query, { config: { GEMINI_API_KEY: "test" }, fetchImpl: () => { throw Error("Excluded user method must not call Gemini"); } }), error => error.status === 422);
  }
});

test("protective raw-food warnings do not hide positive unsafe instructions or raw ingredient names", () => {
  const safe = cookedChickenFixture();
  safe.description += " Do not use raw chicken.";
  safe.steps[2].instruction = "Do not use raw chicken. Check that your chicken label says fully cooked.";
  assert.doesNotThrow(() => validateRecipePlan(safe));
  for (const instruction of ["Do not use raw chicken. Then add raw chicken to the bowl.", "Do not use raw chicken, then deep-fry the filling."]) {
    const bad = structuredClone(safe); bad.steps[2].instruction = instruction;
    bad.steps[2].safety = { title: "Helper only", message: "Keep clear. Your helper handles the pan.", helper: true };
    assert.throws(() => validateRecipePlan(bad), error => error.status === 422);
  }
  for (const name of ["Raw chicken", "Not fully cooked chicken", "Fully cooked chicken; do not use raw chicken"]) {
    const bad = structuredClone(safe); bad.ingredients[0].name = name;
    assert.throws(() => validateRecipePlan(bad), error => error.status === 422);
  }
});

test("warm cooked-animal adaptations still require a separate helper thermometer check", () => {
  const a = cookedChickenFixture();
  const safety = { title: "Hot food", message: "Stay clear while your helper handles the hot food.", helper: true };
  a.steps.splice(5, 0, { title: "Helper reheats chicken", instruction: "Your helper reheats the fully cooked chicken for 2 minutes.", visual: "heat", timer: 120, terms: [], safety });
  assert.throws(() => validateRecipePlan(a), error => error.status === 502 && /thermometer/.test(error.validationIssue));
  a.tools.push("Digital food thermometer");
  a.steps.splice(6, 0, { title: "Helper checks temperature", instruction: "Your helper uses the food thermometer to check the middle of the chicken reaches 74°C (165°F).", visual: "heat", timer: null, terms: [], safety });
  assert.doesNotThrow(() => validateRecipePlan(a));
  a.steps[6].instruction = "Your helper looks at the chicken to check it is ready.";
  assert.throws(() => validateRecipePlan(a), error => error.status === 502 && /thermometer/.test(error.validationIssue));
});

test("capacity errors use the verified fallback with only the remaining shared time", async (t) => {
  const timeouts = [];
  t.mock.method(AbortSignal, "timeout", (ms) => {
    timeouts.push(ms);
    return new AbortController().signal;
  });
  for (const status of [429, 503]) {
    let clock = 0;
    const requests = [];
    const result = await generateRecipePlan("banana", {
      config: { GEMINI_API_KEY: "test" },
      now: () => clock,
      fetchImpl: async (url, options) => {
        requests.push({ url, body: JSON.parse(options.body) });
        clock = 30_000;
        return requests.length === 1
          ? new Response("busy", { status })
          : response(fixture());
      },
    });
    assert.equal(result.provider, "gemini");
    assert.equal(requests.length, 2);
    assert.match(requests[0].url, /gemini-3\.1-flash-lite:generateContent$/);
    assert.match(requests[1].url, /gemini-3\.6-flash:generateContent$/);
    assert.deepEqual(requests[1].body.generationConfig.thinkingConfig, { thinkingLevel: "low" });
    assert.deepEqual(requests[1].body.contents, requests[0].body.contents);
  }
  assert.deepEqual(timeouts, [25_000, 30_000, 25_000, 30_000]);
});

test("capacity fallback never creates a third call, skips invalid output, and caches only success", async () => {
  for (const second of [() => new Response("busy", { status: 503 }), () => response({ ...fixture(), steps: [] })]) {
    let calls = 0;
    await assert.rejects(generateRecipePlan("banana", {
      config: { GEMINI_API_KEY: "test" },
      fetchImpl: async () => ++calls === 1 ? new Response("busy", { status: 503 }) : second(),
    }), (error) => [502, 503].includes(error.status));
    assert.equal(calls, 2);
  }
  let calls = 0;
  const service = createServices({
    catalog: [], config: { GEMINI_API_KEY: "test" },
    fetchImpl: async () => ++calls === 1 ? new Response("busy", { status: 503 }) : response(fixture()),
  });
  const a = await service.recipe("banana");
  const b = await service.recipe("BANANA");
  assert.equal(calls, 2);
  assert.equal(a.recipe.id, b.recipe.id);
  for (const fallback of ["", "gemini-3.1-flash-lite", "models/gemini-3.1-flash-lite"]) {
    let disabledCalls = 0;
    await assert.rejects(generateRecipePlan("banana", {
      config: { GEMINI_API_KEY: "test", GEMINI_RECIPE_FALLBACK_MODEL: fallback },
      fetchImpl: async () => { disabledCalls++; return new Response("busy", { status: 503 }); },
    }), (error) => error.status === 503);
    assert.equal(disabledCalls, 1);
  }
});

test("primary timeout or timed-out body reading switches to Flash within the two-attempt deadline", async (t) => {
  for (const timeoutDuringBody of [false, true]) {
    let clock = 0;
    const calls = [], timeouts = [];
    const mock = t.mock.method(AbortSignal, "timeout", ms => {
      timeouts.push(ms);
      const controller = new AbortController();
      if (timeouts.length === 1) controller.abort(new DOMException("Expired", "TimeoutError"));
      return controller.signal;
    });
    const result = await generateRecipePlan("banana", {
      config: { GEMINI_API_KEY: "test" }, now: () => clock,
      fetchImpl: async url => {
        calls.push(url);
        if (calls.length === 1) {
          clock = 25_000;
          if (!timeoutDuringBody) throw new DOMException("Expired", "TimeoutError");
          return new Response(new ReadableStream({ start(controller) { controller.error(new DOMException("Aborted body", "AbortError")); } }));
        }
        return response(fixture());
      },
    });
    assert.equal(result.provider, "gemini");
    assert.equal(calls.length, 2);
    assert.match(calls[1], /gemini-3\.6-flash:generateContent$/);
    assert.deepEqual(timeouts, [25_000, 35_000]);
    mock.mock.restore();
  }
});

test("explicit legacy Flash overrides use a compatible thinking budget", async () => {
  let request;
  await generateRecipePlan("banana", {
    config: { GEMINI_API_KEY: "test", GEMINI_RECIPE_MODEL: "gemini-2.5-flash-lite" },
    fetchImpl: async (_url, options) => { request = JSON.parse(options.body); return response(fixture()); },
  });
  assert.deepEqual(request.generationConfig.thinkingConfig, { thinkingBudget: 0 });
});

test("provided source links enable URL context and require confirmed retrieval before attribution", async () => {
  let request;
  const sourceUrl = "https://example.com/Recipes/Yogurt?servings=ABC";
  const result = await generateRecipePlan("Create a guide from this link", {
    config: { GEMINI_API_KEY: "test" },
    sourceUrl,
    fetchImpl: async (_url, options) => {
      request = JSON.parse(options.body);
      return response(fixture(), { urlContextMetadata: { urlMetadata: [{
        retrievedUrl: sourceUrl,
        urlRetrievalStatus: "URL_RETRIEVAL_STATUS_SUCCESS",
      }] } });
    },
  });
  assert.deepEqual(request.tools, [{ url_context: {} }]);
  assert.ok(request.contents[0].parts[0].text.includes(sourceUrl));
  assert.deepEqual(result.recipe.sources[0], {
    title: "Your link: example.com",
    url: sourceUrl,
  });
});

test("a source recipe is rejected without successful retrieval of its exact page", async () => {
  const sourceUrl = "https://example.com/Recipes/Yogurt?id=ABC";
  const unsuccessful = [
    undefined,
    { urlMetadata: {} },
    ...["URL_RETRIEVAL_STATUS_ERROR", "URL_RETRIEVAL_STATUS_PAYWALL", "URL_RETRIEVAL_STATUS_UNSAFE", "URL_RETRIEVAL_STATUS_UNSPECIFIED"].map(urlRetrievalStatus => ({ urlMetadata: [{ retrievedUrl: sourceUrl, urlRetrievalStatus }] })),
    { urlMetadata: [{ retrievedUrl: sourceUrl.toLowerCase(), urlRetrievalStatus: "URL_RETRIEVAL_STATUS_SUCCESS" }] },
    { urlMetadata: [{ retrievedUrl: "https://example.com/other", urlRetrievalStatus: "URL_RETRIEVAL_STATUS_SUCCESS" }] },
  ];
  for (const urlContextMetadata of unsuccessful) {
    let calls = 0;
    await assert.rejects(generateRecipePlan("A guide from this page", {
      config: { GEMINI_API_KEY: "test" }, sourceUrl,
      fetchImpl: async () => { calls++; return response(fixture(), { urlContextMetadata }); },
    }), error => error.status === 422 && /page could not be read/.test(error.message));
    assert.equal(calls, 1, "Unverified page contents must not trigger a paid repair or be accepted through grounding citations");
  }
});

test("each repair attempt must independently retrieve its supplied source page", async () => {
  const sourceUrl = "https://example.com/recipe";
  const invalid = fixture();
  invalid.title = "";
  let calls = 0;
  await assert.rejects(generateRecipePlan("A guide from this page", {
    config: { GEMINI_API_KEY: "test" }, sourceUrl,
    fetchImpl: async () => {
      calls++;
      return calls === 1
        ? response(invalid, { urlContextMetadata: { urlMetadata: [{ retrievedUrl: sourceUrl, urlRetrievalStatus: "URL_RETRIEVAL_STATUS_SUCCESS" }] } })
        : response(fixture());
    },
  }), error => error.status === 422 && /page could not be read/.test(error.message));
  assert.equal(calls, 2);
});

test("generator validates and normalizes a source URL before provider calls", async () => {
  let calls = 0;
  await assert.rejects(generateRecipePlan("A guide from this page", {
    config: { GEMINI_API_KEY: "test" }, sourceUrl: "https://kitchen.internal/recipe",
    fetchImpl: async () => { calls++; return response(fixture()); },
  }), error => error.status === 400);
  assert.equal(calls, 0);
  const result = await generateRecipePlan("A guide from this page", {
    config: { GEMINI_API_KEY: "test" }, sourceUrl: " https://EXAMPLE.com/Recipe#ingredients ",
    fetchImpl: async () => response(fixture(), { urlContextMetadata: { urlMetadata: [{ retrievedUrl: "https://example.com/Recipe", urlRetrievalStatus: "URL_RETRIEVAL_STATUS_SUCCESS" }] } }),
  });
  assert.equal(result.recipe.sources[0].url, "https://example.com/Recipe");
});

test("source URLs are forwarded to generation and kept separate in the recipe cache", async () => {
  const urls = [];
  const service = createServices({
    catalog: [],
    config: {},
    generateRecipe: async (_query, options) => {
      urls.push(options.sourceUrl);
      return {
        recipe: validateRecipePlan(fixture(), [
          { title: "Link you provided", url: options.sourceUrl },
        ]),
        provider: "gemini",
      };
    },
  });
  const firstUrl = "https://example.com/first";
  await service.recipe("Create a guide from this link", { sourceUrl: firstUrl });
  await service.recipe("Create a guide from this link", { sourceUrl: firstUrl });
  await service.recipe("Create a guide from this link", { sourceUrl: "https://example.com/second" });
  assert.deepEqual(urls, [firstUrl, "https://example.com/second"]);
});

test("authenticated HTTP recipe endpoint returns new guides, validates requests, and bounds generation calls", async (t) => {
  const token = "recipe-test-token-at-least-24-characters";
  let calls = 0;
  const server = createApi({
    catalog: [],
    config: { MOBILE_API_TOKEN: token, GEMINI_API_KEY: "test" },
    fetchImpl: async () => {
      calls++;
      return response(fixture());
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(
    () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  );
  const call = (query, auth = token) =>
    fetch("http://127.0.0.1:" + server.address().port + "/recipe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + auth,
      },
      body: JSON.stringify({ query }),
    });
  assert.equal((await call("banana", "wrong")).status, 401);
  assert.equal((await call("")).status, 400);
  const result = await call("banana");
  assert.equal(result.status, 200);
  assert.equal((await result.json()).recipe.origin, "gemini");
  for (let i = 0; i < 4; i++) assert.equal((await call("banana")).status, 200);
  const limited = await call("banana");
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "60");
  assert.equal(calls, 1);
});

test("incorrect explicit metric conversions cannot survive an otherwise valid recipe", () => {
  for (const amount of [
    "1 tablespoon (30 mL)",
    "2 teaspoons = 50 mL",
    "1/2 metric cup (120 mL)",
  ]) {
    const a = fixture();
    a.ingredients[1].amount = amount;
    assert.throws(() => validateRecipePlan(a), RecipePlanError);
  }
  const good = fixture();
  good.ingredients[1].amount = "1/2 metric cup (125 mL)";
  assert.doesNotThrow(() => validateRecipePlan(good));
});

test("redundant metric-cup labels normalize consistently without changing the selected quantity", async () => {
  const a = fixture();
  a.ingredients[1].amount = "1/4 metric cup (60 mL)";
  a.steps[5].instruction = "Measure 1/4 metric cup (60 mL) of yogurt with the measuring cup.";
  assert.throws(() => validateRecipePlan(a), error => error.status === 502 && /62.5/.test(error.validationIssue));
  const normalized = normalizeMetricCupLabels(a);
  assert.equal(normalized.ingredients[1].amount, "1/4 metric cup (62.5 mL)");
  assert.match(normalized.steps[5].instruction, /1\/4 metric cup \(62.5 mL\)/);
  assert.equal(a.ingredients[1].amount, "1/4 metric cup (60 mL)");
  assert.equal(normalized.steps[0].timer, a.steps[0].timer);
  assert.doesNotThrow(() => validateRecipePlan(normalized));
  let calls = 0;
  const result = await generateRecipePlan("yogurt bowl", { config: { GEMINI_API_KEY: "test" }, fetchImpl: async () => { calls++; return response(a); } });
  assert.equal(calls, 1);
  assert.equal(result.recipe.ingredients[1].amount, "1/4 metric cup (62.5 mL)");
});

test("cup normalization cannot reinterpret US or unspecified units, mixed labels, primary amounts, or timers", () => {
  const a = fixture();
  for (const amount of ["1 cup (240 mL)", "1 US cup (240 mL)", "1/4 metric cup (60 mL or 80 mL)", "1 tablespoon (30 mL)", "125 mL", "-1 metric cup (125 mL)"]) {
    a.ingredients[1].amount = amount;
    assert.equal(normalizeMetricCupLabels(a).ingredients[1].amount, amount);
  }
  a.ingredients[1].amount = "1/4 metric cup (60 mL)";
  a.steps[5].instruction = "Measure 1/2 metric cup (120 mL) of yogurt, then use 1 US cup (240 mL) of water.";
  const normalized = normalizeMetricCupLabels(a);
  assert.equal(normalized.ingredients[1].amount, "1/4 metric cup (62.5 mL)");
  assert.equal(normalized.steps[5].instruction, "Measure 1/2 metric cup (125 mL) of yogurt, then use 1 US cup (240 mL) of water.");
  // It preserves distinct primary quantities; it never invents a reconciliation.
  assert.equal(normalized.steps[0].timer, 20);
  a.ingredients[1].amount = "1 tablespoon (30 mL)";
  assert.throws(() => validateRecipePlan(normalizeMetricCupLabels(a)), RecipePlanError);
});

test("mixed quantities and spaced negatives cannot be rewritten as positive fractional suffixes", () => {
  for (const amount of ["1 1/4 metric cups (312.5 mL)", "1 1/4 metric cups (62.5 mL)", "2 1/2 metric cups (625 mL)", "- 1/4 metric cup (60 mL)", "− 1 metric cup (250 mL)", "-1 metric cup (250 mL)"]) {
    const a = fixture();
    a.ingredients[1].amount = amount;
    a.steps[5].instruction = `Measure ${amount} of yogurt.`;
    const normalized = normalizeMetricCupLabels(a);
    assert.equal(normalized.ingredients[1].amount, amount);
    assert.equal(normalized.steps[5].instruction, a.steps[5].instruction);
    assert.throws(() => validateRecipePlan(normalized), error => error.status === 502 && /mixed|positive/i.test(error.validationIssue));
  }
  const decimal = fixture();
  decimal.ingredients[1].amount = "1.25 metric cups (312.5 mL)";
  assert.equal(normalizeMetricCupLabels(decimal).ingredients[1].amount, decimal.ingredients[1].amount);
  assert.doesNotThrow(() => validateRecipePlan(decimal));
});

test("compact units and hard measuring vocabulary receive explicit explanations", () => {
  const a = fixture();
  a.steps[5].instruction = "Use a level tablespoon to measure 15mL of yogurt.";
  a.steps[6].instruction = "Use your kitchen scale to measure 20g of banana.";
  a.steps[7].instruction = "Your helper sets the oven to 180°C.";
  a.steps[7].safety = {
    title: "Wait for your helper",
    message: "The oven can burn. Your helper sets it. Keep your hands away.",
    helper: true,
  };
  const result = validateRecipePlan(a);
  for (const name of [
    "Millilitres (mL)",
    "Grams (g)",
    "Level measuring spoon",
    "Degrees Celsius (°C)",
  ])
    assert.ok(
      result.glossary.some((t) => t.title === name),
      name,
    );
});

test("specific measuring tool definitions take precedence over units in parentheses", () => {
  const a = fixture();
  a.glossary = [
    {
      id: "metric-cup",
      title: "Metric cup (250 mL)",
      description: "Original",
      visual: "cup",
      tip: "Original",
    },
    {
      id: "tablespoon",
      title: "Tablespoon (15 mL measuring spoon)",
      description: "Original",
      visual: "measure",
      tip: "Original",
    },
  ];
  const r = validateRecipePlan(a);
  assert.equal(
    r.glossary.find((t) => t.id.endsWith("-metric-cup")).title,
    "Metric cup",
  );
  assert.equal(
    r.glossary.find((t) => t.id.endsWith("-tablespoon")).title,
    "Tablespoon",
  );
});
