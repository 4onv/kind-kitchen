import { test } from "node:test";
import assert from "node:assert/strict";
import { createUtteranceMeter, createVoiceInputController } from "../src/voiceInputController.ts";

const turn = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const clip = { audioBase64: "AAAA", mimeType: "audio/mp4", durationMs: 1000 };
function setup(overrides = {}) {
  const states = [], transcripts = [];
  const controller = createVoiceInputController({
    permission: async () => {}, capture: async () => null, transcribe: async () => "next",
    onTranscript: text => { transcripts.push(text); }, onState: state => states.push(state),
    pause: () => new Promise(resolve => setTimeout(resolve, 1)), ...overrides,
  });
  return { controller, states, transcripts };
}

test("silence is never marked as speech and an utterance ends after a real pause", () => {
  const quiet = createUtteranceMeter();
  for (let ms = 0; ms <= 8000; ms += 160) assert.equal(quiet.sample(-80, ms), false);
  assert.equal(quiet.hasSpeech(), false); assert.equal(quiet.hasMeter(), true);
  const voice = createUtteranceMeter();
  assert.equal(voice.sample(-20, 160), false);
  assert.equal(voice.sample(-25, 320), false);
  assert.equal(voice.sample(-75, 1000), false);
  assert.equal(voice.sample(-75, 1400), true);
  assert.equal(voice.hasSpeech(), true);
  const missing = createUtteranceMeter(); missing.sample(undefined, 8000);
  assert.equal(missing.hasSpeech(), false); assert.equal(missing.hasMeter(), false);
});

test("suspend waits for microphone cleanup and nested narration holds cannot restart it early", async () => {
  const cleanup = deferred(); let calls = 0, capturedSignal;
  const s = setup({ capture: signal => {
    calls++; capturedSignal = signal;
    return new Promise(resolve => signal.addEventListener("abort", () => { cleanup.promise.then(() => resolve(null)); }, { once: true }));
  } });
  assert.equal(await s.controller.start(), true); await turn();
  let released = false;
  const suspended = s.controller.suspend().then(() => { released = true; });
  const secondHold = s.controller.suspend();
  assert.equal(capturedSignal.aborted, true); await turn(); assert.equal(released, false);
  cleanup.resolve(); await suspended; await secondHold;
  s.controller.resume(); await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(calls, 1);
  await s.controller.stop(); s.controller.resume();
  assert.equal(s.states.at(-1).status, "off");
});

test("stop cancels an in-flight transcription and ignores a late result", async () => {
  const pending = deferred(); let requestSignal;
  const s = setup({ capture: async () => clip, transcribe: (_clip, signal) => { requestSignal = signal; return pending.promise; } });
  await s.controller.start(); await turn();
  await s.controller.stop(); assert.equal(requestSignal.aborted, true);
  pending.resolve("I am done"); await turn();
  assert.deepEqual(s.transcripts, []); assert.equal(s.states.at(-1).active, false);
});

test("final browser transcripts bypass upload and command narration can suspend without deadlocking", async () => {
  let captures = 0, uploads = 0; const spoken = [];
  let s;
  s = setup({
    capture: async () => { captures++; return { transcript: "  I am done  " }; },
    transcribe: async () => { uploads++; return "wrong"; },
    onTranscript: async text => {
      await s.controller.suspend(); spoken.push(text); s.controller.resume();
      await s.controller.stop();
    },
  });
  await s.controller.start(); await turn();
  assert.equal(captures, 1); assert.equal(uploads, 0); assert.deepEqual(spoken, ["I am done"]);
  assert.equal(s.states.at(-1).status, "off");
});

test("permission denial and a stopped permission request never start microphone capture", async () => {
  let captures = 0;
  const denied = setup({ permission: async () => { throw Error("Allow microphone access."); }, capture: async () => { captures++; return null; } });
  assert.equal(await denied.controller.start(), false);
  assert.equal(denied.states.at(-1).status, "error"); assert.equal(captures, 0);
  const permission = deferred();
  const stopped = setup({ permission: () => permission.promise, capture: async () => { captures++; return null; } });
  const starting = stopped.controller.start(); await stopped.controller.stop(); permission.resolve();
  assert.equal(await starting, false); assert.equal(captures, 0);
});

test("silence does not upload, and pauses suppress microphone access until explicitly resumed", async () => {
  let captures = 0, uploads = 0;
  const s = setup({ capture: async () => { captures++; return null; }, transcribe: async () => { uploads++; return "next"; } });
  s.controller.setPaused(true); await s.controller.start();
  await new Promise(resolve => setTimeout(resolve, 5)); assert.equal(captures, 0);
  s.controller.setPaused(false); await new Promise(resolve => setTimeout(resolve, 5));
  await s.controller.stop(); assert.ok(captures > 0); assert.equal(uploads, 0);
});

test("rapid restart waits for the previous microphone to close and duplicate start is ignored", async () => {
  const cleanup = deferred(); let captures = 0;
  const s = setup({ capture: signal => {
    captures++;
    return new Promise(resolve => signal.addEventListener("abort", () => {
      if (captures === 1) cleanup.promise.then(() => resolve(null)); else resolve(null);
    }, { once: true }));
  } });
  await s.controller.start(); await turn();
  const stopping = s.controller.stop(); const restarting = s.controller.start();
  assert.equal(await s.controller.start(), false);
  await turn(); assert.equal(captures, 1);
  cleanup.resolve(); await stopping; assert.equal(await restarting, true); await turn();
  assert.equal(captures, 2); assert.equal(s.states.at(-1).status, "listening");
  await s.controller.stop();
});
