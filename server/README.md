# Kind Kitchen mobile API

Dependency-free Node 22.13+ server for the native app. Provider credentials stay here, never in Expo public variables or mobile source. Natural voice uses ElevenLabs through this server; device narration remains available without a provider account.

## Run

1. Copy `.env.example` to `.env` in this folder.
2. Set `MOBILE_API_TOKEN` to a random value of at least 24 characters. Enter that separate pairing token in the app's connection settings.
3. Add `GEMINI_API_KEY` locally. Never commit it.
4. Keep `catalog.json` IDs aligned with the bundled mobile recipes.
5. From the repository root: `node --env-file=server/.env server/index.mjs`.

The listener defaults to `0.0.0.0:8787`, so a phone on the same Wi-Fi can use `http://YOUR_COMPUTER_LAN_IP:8787`. Production needs HTTPS, per-user authentication, managed quotas, and persistent abuse controls; the shared development token is not production authentication.

## Contract

- `GET /health`: public status `{ok:true,service:"kind-kitchen-mobile",recipes:number}`.
- `POST /recipe`, JSON `{query:string}`: `{recipe,provider:"gemini",message}`. Accepts 1–180 characters and creates a new guide beyond the built-in catalog. This is query-based Gemini generation, not a claimed web search. Failed generation is an error, never an invented fallback recipe.
- `POST /search`, JSON `{query:string}`: legacy catalog ranking `{recipes:string[],provider:"gemini"|"local",message}`. It ranks known IDs and clearly labels local fallback.
- `POST /narrate`, JSON `{text:string,slow?:boolean}`: returns an MP3 from ElevenLabs. Requires `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` on the server. Without credentials it returns 503; the phone automatically uses device speech instead.

POST requests require `Authorization: Bearer <MOBILE_API_TOKEN>` and `Content-Type: application/json`. Errors are `{error:string}`. Native requests have no `Origin`; browser previews need an exact allowed origin. Raw provider errors and credentials never reach clients.

New recipe errors: 400 invalid query; 422 unsuitable preparation; 429 request limit; 502 generated content failed instruction checks; 503 missing/unavailable/timed-out Gemini. The client should use a timeout of at least 135 seconds and discard stale requests after navigation or cancellation.

## Generated guides

`recipe-plan.mjs` asks for 8–60 short, concrete microsteps, exact amounts, tool names, observations, separate measuring/adding/operating/waiting actions, and a recipe-specific glossary. New prompts require five separate opening handwashing screens: wet, apply soap, rub for 20 seconds, rinse, and dry. Tool washing/rinsing/drying also gets separate screens. Validation checks the complete opening sequence (and accepts older combined handwash guides with soap and a timer), all shapes, ranges, glossary references, and timers. Duration instructions need a matching countdown in seconds. Timer completion is only a reminder to check food; it does not establish doneness or temperature.

Sharp tools, hot items, appliances, and related actions require a helper gate. Recognized measurement and technique terms receive curated plain-language definitions, replacing model definitions for those terms. Ingredient names add conservative common-allergen flags; users must still inspect every label. These checks cannot prove a recipe is safe or detect every ambiguous instruction. The app must require a trusted helper to review every new AI guide before cooking.

This learning prototype rejects raw animal foods, deep-frying, pressure-cooking, home preserving/fermentation, flambé, and similar high-risk preparations. Fully cooked/canned animal ingredients need explicit descriptors. No medical or allergy-safety guarantees are made. IDs are derived from normalized guide content, and model-supplied source URLs are not accepted. Only actual provider citation metadata may populate `sources`.

One Gemini request normally generates a guide through the stable `generateContent` endpoint and `gemini-flash-latest` by default (`GEMINI_RECIPE_MODEL` can override it). If the parsed first draft fails instruction validation, the server allows exactly one correction request with the draft quoted as untrusted data. Both attempts share a single 120-second deadline. Unsupported preparations, malformed provider JSON, and network/provider failures are not retried; a second invalid draft still fails. Low thinking effort reduces unnecessary reasoning latency, each response has a 400 KB cap, and output is structurally bounded. Successful guides are cached for an hour, up to 20 queries, to avoid unnecessary provider usage. No Google Search tool is enabled: grounding has a separate Search Suggestions display requirement that needs dedicated native UI before adoption.

Requests have a 12 KB body limit, four concurrent slots, 60 authenticated requests per IP per minute, and at most 6 new-guide requests per IP per minute. Legacy catalog calls use 12 seconds. The ElevenLabs adapter uses 30 seconds, bounded MP3 response sizes and a bounded process-local cache. Identical text, speed, voice and model reuse cached audio to save credits.

## Verify

`node --test server/api.test.mjs server/recipe-plan.test.mjs`

Provider tests use controlled stubs. Physical-device narration and live Gemini availability are separate checks.

Implementation references: [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output), [Interactions API](https://ai.google.dev/api/interactions-api), [Google Search grounding](https://ai.google.dev/gemini-api/docs/google-search), [Health Canada's safe recipe style guide](https://www.canada.ca/en/health-canada/services/food-nutrition/food-safety/education/safe-recipe-style-guide.html), and [safe food handling](https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-food-handling-home.html).
