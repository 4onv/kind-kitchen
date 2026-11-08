import test from 'node:test';
import assert from 'node:assert/strict';
import { createServices } from './services.mjs';

const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

test('the recipe service returns a bounded error even when an adapter never settles', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const started = deferred();
  const services = createServices({ catalog: [], config: {}, generateRecipe: async () => { started.resolve(); return new Promise(() => {}); } });
  const response = services.recipe('a never-settling dinner');
  const rejected = assert.rejects(response, error => error.status === 503 && error.code === 'RECIPE_TIMEOUT');
  await started.promise;
  t.mock.timers.tick(65001);
  await rejected;
});

test('cloud narration never joins a previous request that lost its continuation', async () => {
  const first = deferred(), started = deferred(); let calls = 0;
  const audio = () => new Response(new Uint8Array([73, 68, 51]), { headers: { 'Content-Type': 'audio/mpeg' } });
  const services = createServices({ catalog: [], config: { MOBILE_DB: {}, ELEVENLABS_API_KEY: 'test', ELEVENLABS_VOICE_ID: 'test' }, fetchImpl: async () => {
    calls++; if (calls === 1) { started.resolve(); return first.promise; } return audio();
  } });
  const old = services.narrate('Read this step.', true);
  await started.promise;
  assert.equal((await services.narrate('Read this step.', true)).byteLength, 3);
  assert.equal(calls, 2);
  assert.equal((await services.narrate('Read this step.', true)).byteLength, 3);
  assert.equal(calls, 2, 'completed audio remains reusable');
  first.resolve(audio()); await old;
});
