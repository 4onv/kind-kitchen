# Mobile cloud API

The native app calls `/api/mobile` on the deployed HTTPS site. It needs no laptop, pairing code, or provider credential. The site must permit anonymous access to these routes; a private Sites authentication gate will block the phone before this handler runs.

## Deployment inputs

- D1 binding: `MOBILE_DB`, selected in `.openai/hosting.json`. Apply all generated Drizzle migrations before serving traffic; `0001_polite_storm.sql` adds the durable recipe cache and `0002_overrated_black_queen.sql` adds search history.
- Required server secret: `MOBILE_SESSION_SECRET`, at least 32 cryptographically random bytes encoded as hex or base64. Changing it invalidates sessions. Never put it in Expo public variables.
- Provider secrets: `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`. Existing model configuration passes through to the shared provider adapters. Provider backups belong in those adapters, not in the mobile app.
- Optional `MOBILE_ALLOWED_ORIGINS`: exact browser origins, comma-separated. Native requests need no Origin. The site's own origin is permitted.
- Emergency controls: `MOBILE_API_DISABLED=true` disables the entire cloud API; `MOBILE_PAID_API_DISABLED=true` disables new generation/voice calls while keeping session, connection checks, and cached guides available.

Missing D1, missing signing secrets, database errors, or exhausted limits fail closed before any paid call. The public demo is deployed with runtime secrets; see `../docs/VALIDATION.md` for live verification evidence.

## Mobile contract

1. `POST /session`, JSON `{}` without credentials, returns `{token,expiresAt}`. `expiresAt` is Unix time in milliseconds; the signed bearer lasts one hour. Store it in secure device storage. Each new session gets a cryptographically random installation ID; client-supplied IDs are ignored.
2. To renew the same installation, send the prior token as `Authorization: Bearer <token>` to `/session`. Correctly signed tokens issued within the last seven days may renew even after expiry. If renewal returns 401, request a new anonymous session. Invalid signatures never renew.
3. `GET /connection` requires the bearer and returns `{ok:true,recipeSearch:boolean,naturalVoice:boolean}`. Flags indicate configured services, not live provider availability.
4. `POST /recipe {query}` and `POST /narrate {text,slow?}` use the bearer. Their contracts and strict recipe validation match the local API. Narration returns MP3. Requests are at most 12 KB, query at most 180 characters, and narration at most 1,800 characters. Provider timeouts and audio bounds come from the shared services.
5. `POST /voice-command {audio,mimeType,durationMs}` accepts canonical base64 audio, at most 512 KB decoded and a declared duration of at most 12 seconds. The app recorder independently stops at eight seconds for ordinary listening or three seconds during narration. Interruption capture allows at most six transcriptions per reading, then offers the immediate Pause reading button. The server bounds bytes and quotas but does not decode media to verify duration. Gemini returns `{transcript,provider}` in one request with a 15-second deadline. Only the client command parser can act on a transcript. Audio and transcripts are not logged or persisted by the app.
6. `GET /history` returns `{items:[{id,originalQuery,normalizedQuery,recipeId,recipeTitle,outcome,createdAt}]}` for the signed installation only. `createdAt` is Unix milliseconds. Successful recipe requests record history automatically. `POST /history {query,originalQuery?,recipeId,recipeTitle}` records local recipe reuse; metadata is display-only. `DELETE /history` clears only this installation's history. At most 20 successful searches are visible for 30 days; expired rows are physically cleaned up in bounded batches during later writes. Losing the signed session can lose access to that anonymous history; there is no cross-device account sync.

All responses use `Cache-Control: no-store`; errors contain safe `{error}` messages, a machine-readable `code` where relevant, and `retryAfter` seconds on temporary limits. On 401 renew automatically; on 429 honor `Retry-After`; narration errors should use device speech. Session renewal should happen before expiry and after app resume, not on every instruction.

## Durable demo controls

D1 stores quota counters and validated generated guides for seven days, plus successful search text and recipe metadata for the recent-history feature. IPs and signed installation IDs are HMAC-hashed; recipe cache keys hash the full normalized request, retaining dietary modifiers in its identity. Tokens and provider keys are not stored in D1. All quota buckets are admitted in one atomic SQL statement, so a rejected request does not partially charge other counters. Reusable guides and cache hits do not consume generation allowances. Successful cached guides are revalidated after worker restarts; a short lease prevents concurrent workers generating the same request. Expired rows are removed in bounded batches.

- Sessions: 30 per IP/hour, 500 globally/day. This allows several phones and browser reloads on shared Wi-Fi; paid-service caps remain separate.
- Connection checks: 60 per installation/minute.
- New recipe generation defaults: 6 per installation/10 minutes, 20 per installation/day, 40 per IP/hour and globally/hour, 40 globally/day. The IP cap matches the global hourly cap so shared Wi-Fi is not penalized. `MOBILE_RECIPE_DEVICE_SHORT_LIMIT`, `MOBILE_RECIPE_DEVICE_DAILY_LIMIT`, `MOBILE_RECIPE_HOURLY_LIMIT`, and `MOBILE_RECIPE_DAILY_LIMIT` configure bounded caps. The public hackathon runtime uses 60/hour and 120/day. One generation may make up to two provider attempts; failed provider attempts count, while cache hits and rejected admissions do not.
- New narration: 60 requests per installation/hour, 25,000 characters per installation/day, 25,000 per IP/hour, 60,000 globally/day by default. `MOBILE_NARRATION_DAILY_CHAR_LIMIT` can set 1–1,000,000/day. Completed in-memory cache hits do not consume paid admission again. Only the local server joins identical in-flight narration requests; cloud requests do not share unfinished promises across request lifetimes.
- Voice transcription has separate caps: 240 requests per installation/hour, 500 per installation/day, 300 globally/hour, and 1,000 globally/day by default. Silence is filtered on-device, but speech from the speaker can still cause a native interruption transcription. It does not consume recipe-generation allowances.

Cloud recipe requests coordinate through durable cache leases, never through another request's unfinished in-memory promise. The service bounds the cache/generation wait at 65 seconds, cache and admission database operations at two seconds, and the optional history write at two seconds. A failed history or post-generation cache write does not discard a validated guide; failure before paid admission still prevents provider use. These deadlines bound waiting, not necessarily the lifetime of an underlying database operation.

Only a Cloudflare request carrying platform `request.cf` metadata may use `CF-Connecting-IP`; other requests share the conservative `unverified` IP bucket. Caller `X-Forwarded-For` and device IDs never establish identity. Signed anonymous sessions are not user accounts or device attestation: a determined client can request fresh installations, but IP and global paid-use caps remain. These caps plus provider-account spending limits are the simplest bounded public demo. Add platform app attestation and per-user accounts before a broad production launch.

## Verification

`node --test server/cloud.test.mjs server/api.test.mjs server/recipe-plan.test.mjs`

Cloud tests execute the actual D1 SQL against an in-memory SQLite database and use fake providers. They cover token tampering/expiry/renewal, durable concurrent quotas, spoofed headers, character budgets, CORS, and missing configuration. Physical-device cloud access remains a deployment check.
