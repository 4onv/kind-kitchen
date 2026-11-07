# Mobile cloud API

The native app calls `/api/mobile` on the deployed HTTPS site. It needs no laptop, pairing code, or provider credential. The site must permit anonymous access to these routes; a private Sites authentication gate will block the phone before this handler runs.

## Deployment inputs

- D1 binding: `MOBILE_DB`, selected in `.openai/hosting.json`. Apply the generated Drizzle migration `drizzle/0000_lovely_domino.sql` before serving traffic.
- Required server secret: `MOBILE_SESSION_SECRET`, at least 32 cryptographically random bytes encoded as hex or base64. Changing it invalidates sessions. Never put it in Expo public variables.
- Provider secrets: `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`. Existing model configuration passes through to the shared provider adapters. Provider backups belong in those adapters, not in the mobile app.
- Optional `MOBILE_ALLOWED_ORIGINS`: exact browser origins, comma-separated. Native requests need no Origin. The site's own origin is permitted.
- Emergency controls: `MOBILE_API_DISABLED=true` disables the entire cloud API; `MOBILE_PAID_API_DISABLED=true` disables recipe/voice calls while keeping session and connection checks available.

Missing D1, missing signing secrets, database errors, or exhausted limits fail closed before any paid call. The public demo is deployed with runtime secrets; see `../docs/VALIDATION.md` for live verification evidence.

## Mobile contract

1. `POST /session`, JSON `{}` without credentials, returns `{token,expiresAt}`. `expiresAt` is Unix time in milliseconds; the signed bearer lasts one hour. Store it in secure device storage. Each new session gets a cryptographically random installation ID; client-supplied IDs are ignored.
2. To renew the same installation, send the prior token as `Authorization: Bearer <token>` to `/session`. Correctly signed tokens issued within the last seven days may renew even after expiry. If renewal returns 401, request a new anonymous session. Invalid signatures never renew.
3. `GET /connection` requires the bearer and returns `{ok:true,recipeSearch:boolean,naturalVoice:boolean}`. Flags indicate configured services, not live provider availability.
4. `POST /recipe {query}` and `POST /narrate {text,slow?}` use the bearer. Their contracts and strict recipe validation match the local API. Narration returns MP3. Requests are at most 12 KB, query at most 180 characters, and narration at most 1,800 characters. Provider timeouts and audio bounds come from the shared services.

All responses use `Cache-Control: no-store`; errors contain safe `{error}` messages. On 401 renew automatically; on 429 honor `Retry-After`; narration errors should use device speech. Session renewal should happen before expiry and after app resume, not on every instruction.

## Durable demo controls

D1 stores only counter keys, counts, and expiry timestamps. IPs and signed installation IDs are HMAC-hashed; tokens, provider keys, text, and recipes are not written to D1. Counter increments use atomic capped SQL UPSERTs, so worker restarts and concurrent requests do not reset limits. Each quota has a fixed time window. Previous eligible counters can remain charged when a later quota rejects a request, conservatively reducing usage. Expired counters are removed in bounded batches during session issuance.

- Sessions: 30 per IP/hour, 500 globally/day. This allows several phones and browser reloads on shared Wi-Fi; paid-service caps remain separate.
- Connection checks: 60 per installation/minute.
- Recipes: 3 per installation/10 minutes, 10 per installation/day, 10 per IP/hour, 20 globally/hour, 40 globally/day by default. `MOBILE_RECIPE_DAILY_LIMIT` can set 1–500/day. A guide can use up to two provider attempts, so 40 guides is at most 80 generation attempts. Failed attempts and cache hits conservatively count.
- Narration: 60 requests per installation/hour, 25,000 characters per installation/day, 25,000 per IP/hour, 60,000 globally/day by default. `MOBILE_NARRATION_DAILY_CHAR_LIMIT` can set 1–1,000,000/day. Cache hits count against quotas too.

Only a Cloudflare request carrying platform `request.cf` metadata may use `CF-Connecting-IP`; other requests share the conservative `unverified` IP bucket. Caller `X-Forwarded-For` and device IDs never establish identity. Signed anonymous sessions are not user accounts or device attestation: a determined client can request fresh installations, but IP and global paid-use caps remain. These caps plus provider-account spending limits are the simplest bounded public demo. Add platform app attestation and per-user accounts before a broad production launch.

## Verification

`node --test server/cloud.test.mjs server/api.test.mjs server/recipe-plan.test.mjs`

Cloud tests execute the actual D1 SQL against an in-memory SQLite database and use fake providers. They cover token tampering/expiry/renewal, durable concurrent quotas, spoofed headers, character budgets, CORS, and missing configuration. Physical-device cloud access remains a deployment check.
