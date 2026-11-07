# Kind Kitchen mobile API

Dependency-free Node 22.13+ server for the native app. Only this server holds Gemini and ElevenLabs credentials. Never put provider keys in Expo public environment variables or mobile source.

## Run

1. Copy `.env.example` to `.env` in this folder.
2. Set `MOBILE_API_TOKEN` to a randomly generated value of at least 24 characters. Configure the same token in the app's connection settings, not committed source.
3. Add provider keys locally. ElevenLabs also requires a voice ID available to your account.
4. The app owns `catalog.json`: an array of `{id,title,description,tags:string[]}`. IDs must match the mobile app's bundled recipes.
5. From the repository root: `node --env-file=server/.env server/index.mjs`.

The default listener is `0.0.0.0:8787`, so a phone on the same Wi-Fi can use `http://YOUR_COMPUTER_LAN_IP:8787`. Use only a trusted development network. A production app needs an HTTPS deployment, per-user authentication, managed quotas, and persistent abuse controls; the shared development token is not a production access system.

## Contract

- `GET /health`: public status `{ok:true,service:"kind-kitchen-mobile",recipes:number}`.
- `POST /search`, JSON `{query:string}`: `{recipes:string[],provider:"gemini"|"local",message:string}`. Query is 1–180 characters. The server never generates recipe instructions. Gemini can only rank existing IDs; invalid IDs or provider failures cause a transparent local-search fallback. These results do not certify allergy suitability.
- `POST /narrate`, JSON `{text:string,slow?:boolean}`: MP3 bytes (`audio/mpeg`). Text is 1–1,800 characters. A 503 means the mobile app should offer device narration and label it accordingly. Narration sends the supplied text to ElevenLabs. Use instructional text only.

POST requests require `Authorization: Bearer <MOBILE_API_TOKEN>` and `Content-Type: application/json`. Errors are `{error:string}`. Native requests with no `Origin` are accepted; browsers require an exact origin in `ALLOWED_ORIGINS`. Provider errors and credentials are never sent to clients or printed.

Gemini calls time out after 12 seconds. ElevenLabs calls time out after 30 seconds. Narration uses Eleven Flash v2.5 with speed 0.8 for slow mode. A process-local cache holds at most 40 clips / 20 MB, with an 8 MB maximum response. Requests have a 12 KB body limit, four active-request slots, and 60 authenticated requests per IP per minute. The client must implement a longer timeout than the provider timeout and stop playback when changing steps.

## Verify

`node --test server/api.test.mjs`

Tests stub provider calls; real provider access must be checked after keys are configured. Documentation checked: [Gemini quickstart](https://ai.google.dev/gemini-api/docs/quickstart), [ElevenLabs speech API](https://elevenlabs.io/docs/api-reference/text-to-speech/convert), [voice speed settings](https://elevenlabs.io/docs/api-reference/voices/settings/get).
