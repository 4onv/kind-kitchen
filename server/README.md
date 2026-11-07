# Kind Kitchen mobile API

Dependency-free Node 22.13+ server for the native app. Provider credentials stay here, never in Expo public variables or mobile source. Natural voice uses ElevenLabs through this server; device narration remains available without a provider account.

## Run

1. Copy `.env.example` to `.env` in this folder.
2. Set `MOBILE_API_TOKEN` to a random value of at least 24 characters. For easier phone setup, also set `MOBILE_PAIR_CODE` to a randomly generated six-digit string. Share the code privately with the person pairing their phone. The full token remains available for manual connection settings.
3. Add `GEMINI_API_KEY` locally. Never commit it.
4. Keep `catalog.json` IDs aligned with the bundled mobile recipes.
5. From the repository root: `node --env-file=server/.env server/index.mjs`.

The listener defaults to `0.0.0.0:8787`, so a phone on the same Wi-Fi can use `http://YOUR_COMPUTER_LAN_IP:8787`. Production needs HTTPS, per-user authentication, managed quotas, and persistent abuse controls; the shared development token is not production authentication.

## Contract

- `GET /health`: public status `{ok:true,service:"kind-kitchen-mobile",recipes:number}`.
- `POST /pair`, JSON `{code:string}`: returns `{token:string}` after matching the configured six-digit `MOBILE_PAIR_CODE`. No bearer token is needed for this bootstrap endpoint. Pairing is disabled with 503 when the code is blank or invalid. Incorrect codes return a generic 401. Five failed attempts per socket IP or thirty globally within ten minutes lock pairing with 429 and `Retry-After`; successful pairing does not reset failed-attempt counts. Forwarded IP headers are not trusted.
- `GET /connection`: bearer-authenticated status `{ok:true,recipeSearch:boolean,naturalVoice:boolean}`. These flags report configured provider credentials, not a live availability check; the endpoint makes no provider requests and returns no secrets.
- `POST /recipe`, JSON `{query:string}`: `{recipe,provider:"gemini",message}`. Accepts 1–180 characters and creates a new guide beyond the built-in catalog. This is query-based Gemini generation, not a claimed web search. Failed generation is an error, never an invented fallback recipe.
- `POST /search`, JSON `{query:string}`: legacy catalog ranking `{recipes:string[],provider:"gemini"|"local",message}`. It ranks known IDs and clearly labels local fallback.
- `POST /narrate`, JSON `{text:string,slow?:boolean}`: returns an MP3 from ElevenLabs. Requires `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` on the server. Without credentials it returns 503; the phone automatically uses device speech instead.

POST requests require `Content-Type: application/json`; all endpoints except `/health` and `/pair` require `Authorization: Bearer <MOBILE_API_TOKEN>`. Errors are `{error:string}`. Native requests have no `Origin`; browser previews need an exact allowed origin. Raw provider errors and provider credentials never reach clients. Successful `/pair` returns the mobile access token only, with `Cache-Control: no-store`.

Pairing is intended for a trusted development LAN. Its code grants the same shared access as the manual token; keep it private and clear `MOBILE_PAIR_CODE` after setup to disable new pairing. Rotate `MOBILE_API_TOKEN` to revoke already paired devices. Limits are process-local and reset when the server restarts; use HTTPS and persistent, per-user authentication before public deployment.

New recipe errors: 400 invalid query; 422 unsuitable preparation; 429 request limit; 502 generated content failed instruction checks; 503 missing/unavailable/timed-out Gemini. The client should use a timeout of at least 135 seconds and discard stale requests after navigation or cancellation.

## Generated guides

`services.recipe` first checks the bundled reusable guide library for the complete queries `Kung Pao Chicken`, `Taco`, or `Tacos`, ignoring case and repeated/outer whitespace only. These are captured Gemini drafts edited for clearer actions, explicit helper roles, complete tools, and temperature/cooling checks. Their original draft hashes and edit provenance are recorded in `recipe-library.json`. Each edited record is normalized and validated on load. Responses are cloned, include `cached:true`, and say that a previously generated guide is ready; they do not claim fresh generation or make a provider call. Requests with changes such as “without peanuts”, a different protein, or a serving count do not match these aliases and continue through normal generation. Authentication and quota checks still apply before this service runs. Helper review remains required.

`recipe-plan.mjs` asks for 8–60 short, concrete microsteps, exact amounts, tool names, observations, separate measuring/adding/operating/waiting actions, and a recipe-specific glossary. New prompts require five separate opening handwashing screens: wet, apply soap, rub for 20 seconds, rinse, and dry. Tool washing/rinsing/drying also gets separate screens. Validation checks the complete opening sequence (and accepts older combined handwash guides with soap and a timer), all shapes, ranges, glossary references, and timers. Duration instructions need a matching countdown in seconds. Timer completion is only a reminder to check food; it does not establish doneness or temperature.

Before strict validation, an explicit metric-cup quantity's redundant parenthetical mL label is calculated using the guide's 250 mL metric cup, consistently in ingredients and instructions. For example, `1/4 metric cup (60 mL)` becomes `1/4 metric cup (62.5 mL)`. The primary cup amount is unchanged; US/unspecified cups, standalone mL quantities, ingredients, temperatures and timers are never reinterpreted by this normalization. Other conversion errors receive a specific correction hint.

Sharp tools, hot items, appliances, and related actions require a helper gate. Recognized measurement and technique terms receive curated plain-language definitions, replacing model definitions for those terms. Ingredient names add conservative common-allergen flags; users must still inspect every label. These checks cannot prove a recipe is safe or detect every ambiguous instruction. The app must require a trusted helper to review every new AI guide before cooking.

This learning prototype rejects requests to prepare raw animal foods, deep-fry, pressure-cook, preserve/ferment food, flambé, and similar high-risk methods. Ordinary dish names such as Kung Pao Chicken and Taco can become clearly disclosed adaptations using fully cooked ready-to-eat meat or canned beans. The ingredient list and description must explain the adaptation; the prompt preserves explicitly requested proteins. A model's over-refusal or unsafe/unspecified ingredient draft may use the existing one correction attempt, but the final guide must still pass every safety check. Narrow protective phrases such as “do not use raw chicken” are distinguished from actual instructions; raw ingredient names remain rejected independently.

Warm guides containing cooked animal ingredients require a digital food thermometer in the tool list and a separate helper-gated check for **74°C (165°F)**. The timer does not replace this check. This reheating guidance follows [Health Canada's food safety and you](https://www.canada.ca/en/health-canada/services/general-food-safety-tips/food-safety-you.html). Allergen flags and label checks remain essential; no medical or allergy-safety guarantees are made. IDs are derived from normalized guide content, and model-supplied source URLs are not accepted. Only actual provider citation metadata may populate `sources`.

One Gemini request normally generates a guide through `generateContent` and `gemini-flash-latest` by default (`GEMINI_RECIPE_MODEL` can override it). The sole second attempt can either correct a parsed draft that fails validation or over-refuses an ordinary dish, with that draft quoted as untrusted data and specific repair guidance, or use `gemini-3.5-flash-lite` after a primary HTTP 429/503 capacity response or timeout. When a distinct fallback is enabled, the primary gets at most 35 seconds, leaving time for the alternate model. Set `GEMINI_RECIPE_FALLBACK_MODEL` to override that fallback or leave it empty to disable. **There are at most two provider attempts total, sharing one 120-second deadline**, including any correction or fallback. A fallback draft must pass the same validator; it cannot receive a third correction attempt. Explicit unsupported user methods are rejected before generation; malformed provider JSON, non-timeout network errors, and other HTTP failures are not retried. Current Gemini 3 models use low thinking effort; an explicit legacy 2.5 Flash/Lite override uses its compatible zero thinking budget. Unknown model families keep their provider thinking default. Each response has a 400 KB cap, and output is structurally bounded. Successful guides are cached for an hour, up to 20 queries, to avoid unnecessary provider usage. No Google Search tool is enabled: grounding has a separate Search Suggestions display requirement that needs dedicated native UI before adoption.

Requests have a 12 KB body limit, four concurrent slots, 60 authenticated requests per IP per minute, and at most 6 new-guide requests per IP per minute. Legacy catalog calls use 12 seconds. The ElevenLabs adapter uses 30 seconds, bounded MP3 response sizes and a bounded process-local cache. Identical text, speed, voice and model reuse cached audio to save credits.

## Verify

`node --test server/*.test.mjs`

Provider tests use controlled stubs. Physical-device narration and live Gemini availability are separate checks.

Implementation references: [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output), [Flash-Lite capabilities](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [Generate Content thinking settings](https://ai.google.dev/gemini-api/docs/generate-content/thinking), [Interactions API](https://ai.google.dev/api/interactions-api), [Google Search grounding](https://ai.google.dev/gemini-api/docs/google-search), [Health Canada's safe recipe style guide](https://www.canada.ca/en/health-canada/services/food-nutrition/food-safety/education/safe-recipe-style-guide.html), and [safe food handling](https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-food-handling-home.html).
