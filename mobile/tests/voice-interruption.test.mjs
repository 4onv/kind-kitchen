import { test } from "node:test";
import assert from "node:assert/strict";
import { createVoiceInterruptionController } from "../src/voiceInterruptionController.ts";
import { parseRecipeInterruption } from "../src/recipeCommands.ts";
import { allowNarrationRecording, narrationAllowsRecording } from "../src/voiceAudioMode.ts";

const turn = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const clip = { audioBase64: "AAAA", mimeType: "audio/mp4", durationMs: 3000 };
function setup(overrides = {}) {
  const heard = [], errors = [];
  const controller = createVoiceInterruptionController({
    capture: async () => null, transcribe: async () => "", canListen: () => true,
    accepts: (text, spoken) => parseRecipeInterruption(text, spoken) !== null,
    onInterruption: (text, spoken) => { heard.push({ text, spoken }); },
    onError: message => errors.push(message), pause: async () => {}, ...overrides,
  });
  return { controller, heard, errors };
}

test("reading echo and unprefixed commands are ignored, while an explicit wake command interrupts", async () => {
  const values = ["Say done when you finish", "next step", "Hey Kitchen, pause"];
  const s = setup({ capture: async () => ({ transcript: values.shift() || "" }) });
  const end = await s.controller.begin("Say done when you finish.");
  await turn();
  assert.deepEqual(s.heard, [{ text: "Hey Kitchen, pause", spoken: "Say done when you finish." }]);
  await end();
});

test("a newer listener waits for microphone cleanup; the old cleanup cannot stop its replacement", async () => {
  const cleanup = deferred(); let captures = 0, latestSignal;
  const s = setup({ capture: signal => {
    captures++; latestSignal = signal;
    return new Promise(resolve => signal.addEventListener("abort", () => {
      if (captures === 1) cleanup.promise.then(() => resolve(null)); else resolve(null);
    }, { once: true }));
  } });
  const endOld = await s.controller.begin("First reading");
  const replacing = s.controller.begin("New reading");
  await turn(); assert.equal(captures, 1);
  cleanup.resolve(); const endNew = await replacing;
  assert.equal(captures, 2); assert.equal(latestSignal.aborted, false);
  await endOld(); assert.equal(latestSignal.aborted, false);
  await endNew(); assert.equal(latestSignal.aborted, true);
});

test("stopping or backgrounding discards a late transcription without triggering a command", async () => {
  const pending = deferred(); let signal;
  const s = setup({ capture: async () => clip, transcribe: (_clip, input) => { signal = input; return pending.promise; } });
  const end = await s.controller.begin("Read this step."); await turn();
  await end(); assert.equal(signal.aborted, true);
  pending.resolve("Hey Kitchen, next step"); await turn();
  assert.deepEqual(s.heard, []);
});

test("overlapping replacements start only the latest capture after the old microphone closes", async () => {
  const cleanup = deferred(); let captures = 0, latestReading;
  const s = setup({ capture: (signal, reading) => {
    captures++; latestReading = reading;
    return new Promise(resolve => signal.addEventListener("abort", () => {
      if (captures === 1) cleanup.promise.then(() => resolve(null)); else resolve(null);
    }, { once: true }));
  } });
  const endOriginal = await s.controller.begin("Original");
  const first = s.controller.begin("Superseded"), second = s.controller.begin("Latest");
  await turn(); assert.equal(captures, 1);
  cleanup.resolve(); const [endFirst, endSecond] = await Promise.all([first, second]);
  assert.equal(captures, 2); assert.equal(latestReading, "Latest");
  await endOriginal(); await endFirst(); await endSecond();
});

test("manual step changes invalidate results before narration cleanup has finished", async () => {
  const pending = deferred(); let narrationCurrent = true;
  const s = setup({ capture: async () => clip, transcribe: async () => pending.promise });
  const end = await s.controller.begin("The previous step", () => narrationCurrent);
  await turn(); narrationCurrent = false;
  pending.resolve("Hey Kitchen, next step"); await turn();
  assert.deepEqual(s.heard, []);
  await end();
});

test("an interruption callback can await its own narration cleanup without deadlocking", async () => {
  const pending = deferred(); let end, completed = false;
  const s = setup({
    capture: async () => pending.promise,
    onInterruption: async () => { await end(); completed = true; },
  });
  end = await s.controller.begin("A long reading");
  pending.resolve({ transcript: "Hey Kitchen, repeat" });
  await turn(); assert.equal(completed, true);
});

test("cloud interruption attempts are bounded and a new reading receives a fresh budget", async () => {
  let requests = 0;
  const s = setup({ capture: async () => clip, transcribe: async () => { requests++; return "ordinary narration"; }, maxTranscriptions: 2 });
  const end = await s.controller.begin("Instructions"); await turn();
  assert.equal(requests, 2); assert.equal(s.errors.length, 1); assert.deepEqual(s.heard, []);
  await end();
  const endAgain = await s.controller.begin("Another step"); await turn();
  assert.equal(requests, 4); assert.equal(s.errors.length, 2);
  await endAgain();
});

test("overlapping narration audio holds cannot disable each other's recording session", () => {
  assert.equal(narrationAllowsRecording(), false);
  const endFirst = allowNarrationRecording(), endSecond = allowNarrationRecording();
  endFirst(); endFirst(); assert.equal(narrationAllowsRecording(), true);
  endSecond(); assert.equal(narrationAllowsRecording(), false);
});
