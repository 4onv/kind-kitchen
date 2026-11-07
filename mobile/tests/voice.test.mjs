import { test } from "node:test";
import assert from "node:assert/strict";
import { createVoiceController } from "../src/voiceController.ts";

const turn = () => new Promise((resolve) => setImmediate(resolve));
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const connected = {
  base: "http://localhost:8787",
  token: "test-only",
  slow: true,
};

function setup(overrides = {}) {
  const spoken = [],
    played = [];
  const ports = {
    stopDevice: async () => {},
    speakDevice: (text, slow, done) => {
      spoken.push({ text, slow });
      queueMicrotask(done);
    },
    requestAudio: async () => new Uint8Array([1, 2]),
    playAudio: async (audio) => {
      played.push(audio);
    },
    ...overrides,
  };
  return { ...createVoiceController(ports), spoken, played };
}

test("STOP prevents a late response from playing or invoking fallback/completion", async () => {
  const request = deferred();
  let signal,
    done = 0,
    fallback = 0;
  const voice = setup({
    requestAudio: async (_text, _options, inputSignal) => {
      signal = inputSignal;
      return request.promise; // Deliberately ignores abort, like a late network response.
    },
  });
  const pending = voice.speak("Old step", {
    ...connected,
    onDone: () => done++,
    onFallback: () => fallback++,
  });
  await turn();
  await voice.stop();
  assert.equal(signal.aborted, true);
  request.resolve(new Uint8Array([1]));
  await pending;
  assert.equal(voice.played.length, 0);
  assert.equal(voice.spoken.length, 0);
  assert.equal(done + fallback, 0);
});

test("new narration waits for pending native stops and supersedes older text", async () => {
  const stops = [deferred(), deferred()];
  let stopCalls = 0;
  const voice = setup({ stopDevice: () => stops[stopCalls++].promise });
  const old = voice.speak("Old step");
  await turn();
  const latest = voice.speak("New step");
  stops[0].resolve();
  await turn();
  assert.equal(voice.spoken.length, 0);
  stops[1].resolve();
  await Promise.all([old, latest]);
  assert.deepEqual(
    voice.spoken.map((s) => s.text),
    ["New step"],
  );
});

test("server and playback failures automatically use the same slow device narration", async () => {
  for (const failure of ["requestAudio", "playAudio"]) {
    let done = 0,
      fallback = 0;
    const voice = setup({
      [failure]: async () => {
        throw new Error("unavailable");
      },
    });
    await voice.speak("Wash your hands.", {
      ...connected,
      onDone: () => done++,
      onFallback: () => fallback++,
    });
    assert.deepEqual(voice.spoken, [{ text: "Wash your hands.", slow: true }]);
    assert.equal(fallback, 1);
    assert.equal(done, 1);
  }
});

test("stopping active audio propagates cancellation without starting fallback speech", async () => {
  let cancelled = false,
    done = 0;
  const voice = setup({
    playAudio: (_audio, signal) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener(
          "abort",
          () => {
            cancelled = true;
            reject(new Error("stopped"));
          },
          { once: true },
        );
      }),
  });
  const pending = voice.speak("Hot tray", {
    ...connected,
    onDone: () => done++,
  });
  await turn();
  await voice.stop();
  await pending;
  assert.equal(cancelled, true);
  assert.equal(voice.spoken.length, 0);
  assert.equal(done, 0);
});

test("successful server narration completes once; disabled mode makes no server request", async () => {
  let calls = 0,
    done = 0;
  const voice = setup({
    requestAudio: async (_text, options) => {
      calls++;
      assert.equal(options.slow, true);
      return new Uint8Array([1]);
    },
  });
  await voice.speak("Mix", { ...connected, onDone: () => done++ });
  assert.equal(voice.played.length, 1);
  assert.equal(voice.spoken.length, 0);
  assert.equal(done, 1);
  await voice.speak("Serve", { ...connected, enabled: false });
  assert.equal(calls, 1);
  assert.equal(voice.spoken[0].text, "Serve");
});

test("cancelled device narration waits for native stop before releasing the microphone barrier", async () => {
  const nativeStop = deferred();
  let stopCalls = 0, speaking = false, settled = false, done = 0;
  const voice = setup({
    stopDevice: () => ++stopCalls === 1 ? Promise.resolve() : nativeStop.promise,
    speakDevice: () => { speaking = true; },
  });
  const narration = voice.speak("The pan is hot.", { enabled: false, onDone: () => done++ })
    .then(() => { settled = true; });
  await turn();
  assert.equal(speaking, true);
  const stopping = voice.stop();
  await turn();
  assert.equal(settled, false, "capture must remain suspended until native speech stops");
  nativeStop.resolve();
  await Promise.all([stopping, narration]);
  assert.equal(settled, true);
  assert.equal(done, 0);
});
