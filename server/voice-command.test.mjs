import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { transcribeVoiceCommand, validateVoiceCommand, MAX_VOICE_BYTES } from './voice-command.mjs';
import { createServices, createApi } from './api.mjs';

const clip = { audio: Buffer.from('fixture-audio').toString('base64'), mimeType: 'audio/mp4', durationMs: 8000 };
const response = transcript => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ transcript }) }] } }] });

test('voice input bounds bytes, duration and canonical base64 before provider use', () => {
  assert.equal(validateVoiceCommand({ ...clip, mimeType: 'audio/x-m4a' }).mimeType, 'audio/mp4');
  assert.equal(validateVoiceCommand({ ...clip, mimeType: 'audio/webm;codecs=opus' }).mimeType, 'audio/webm');
  for (const invalid of [{ durationMs: 0 }, { durationMs: 12001 }, { mimeType: 'text/plain' }, { audio: 'data:audio/mp4;base64,AAAA' }, { audio: 'AB==' }]) {
    assert.throws(() => validateVoiceCommand({ ...clip, ...invalid }));
  }
  assert.throws(() => validateVoiceCommand({ ...clip, audio: Buffer.alloc(MAX_VOICE_BYTES + 1).toString('base64') }), error => error.status === 413);
});

test('transcription is one bounded minimal-thinking request, with only audio and no command execution', async () => {
  let calls = 0;
  const result = await transcribeVoiceCommand(clip, { config: { GEMINI_API_KEY: 'test-key' }, fetchImpl: async (url, options) => {
    calls++; assert.match(url, /gemini-3\.1-flash-lite:generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], 'test-key'); assert.ok(!url.includes('test-key'));
    const body = JSON.parse(options.body);
    assert.equal(body.contents[0].parts[0].inlineData.data, clip.audio);
    assert.equal(body.generationConfig.thinkingConfig.thinkingLevel, 'minimal');
    assert.equal(body.generationConfig.maxOutputTokens, 256); assert.equal(body.tools, undefined);
    assert.equal(body.generationConfig.responseSchema, undefined);
    assert.equal(body.generationConfig.responseJsonSchema.type, 'object');
    assert.equal(body.generationConfig.responseJsonSchema.additionalProperties, false);
    assert.match(body.systemInstruction.parts[0].text, /Do not answer questions/);
    return response(' next\nstep ');
  } });
  assert.deepEqual(result, { transcript: 'next step', provider: 'gemini' }); assert.equal(calls, 1);
  const silent = await transcribeVoiceCommand(clip, { config: { GEMINI_API_KEY: 'test-key' }, fetchImpl: async () => response('') });
  assert.equal(silent.transcript, '');
});

test('invalid, failed and oversized transcription responses fail safely without retries', async () => {
  for (const reply of [() => new Response('private upstream key', { status: 429 }), () => response('x'.repeat(401)),
    () => Response.json({ candidates: [{ content: { parts: [{ text: '{"transcript":"next","action":"skip"}' }] } }] }),
    () => new Response('x'.repeat(16001)), () => { throw Error('private provider details'); }]) {
    let calls = 0;
    await assert.rejects(transcribeVoiceCommand(clip, { config: { GEMINI_API_KEY: 'test-key' }, fetchImpl: async () => { calls++; return reply(); } }), error => error.status === 503 && !/private/.test(error.message));
    assert.equal(calls, 1);
  }
});

test('cached or simultaneous narration bypasses new paid admission', async () => {
  let calls = 0, admitted = 0;
  const services = createServices({ catalog: [], config: { ELEVENLABS_API_KEY: 'test', ELEVENLABS_VOICE_ID: 'test' }, fetchImpl: async () => { calls++; return new Response('ID3', { headers: { 'Content-Type': 'audio/mpeg' } }); } });
  const options = { beforeGenerate: async () => { admitted++; } };
  await Promise.all([services.narrate('Wash hands.', false, options), services.narrate('Wash hands.', false, options)]);
  await services.narrate('Wash hands.', false, { beforeGenerate: async () => { throw Error('quota exhausted'); } });
  assert.equal(calls, 1); assert.equal(admitted, 1);
  await assert.rejects(services.narrate('Different words.', false, { beforeGenerate: async () => { throw Error('quota exhausted'); } }));
  assert.equal(calls, 1);
});

test('local voice endpoint requires auth, accepts larger audio bodies and enforces a separate daily cap', async t => {
  let calls = 0;
  const token = 'test-local-access-token-at-least-24';
  const server = createApi({ catalog: [], config: { MOBILE_API_TOKEN: token, GEMINI_API_KEY: 'test', MOBILE_VOICE_COMMAND_DAILY_LIMIT: '1' }, fetchImpl: async () => { calls++; return response('repeat'); } });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/voice-command`;
  const upload = headers => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ ...clip, audio: Buffer.alloc(16000).toString('base64') }) });
  assert.equal((await upload({})).status, 401);
  const result = await upload({ Authorization: `Bearer ${token}` });
  assert.equal(result.status, 200); assert.equal((await result.json()).transcript, 'repeat');
  const limited = await upload({ Authorization: `Bearer ${token}` });
  assert.equal(limited.status, 429); assert.equal((await limited.json()).code, 'VOICE_SERVICE_LIMIT');
  assert.equal(calls, 1);
});
