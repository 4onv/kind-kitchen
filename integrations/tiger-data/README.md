# Tiger Data shared recipe cache bridge

**Status: connected and verified on 8 November 2026.** The live app uses a free Tiger Shared database through the independent Render Free bridge at `https://kind-kitchen-tiger.onrender.com`. Authenticated readiness, recipe and photo write/read, live app photo mirroring, and live recipe read-through passed. D1 remains the first cache, generation lock and quota store. This repository contains no credentials and does not automatically provision another account or service.

Tiger Data exposes PostgreSQL connection details. This independent Node service connects with `pg`; the Sites Worker calls its narrow HTTPS API. The mobile app never receives the database URL or bridge token. See the official [Tiger Data connection guide](https://www.tigerdata.com/docs/integrate/find-connection-details), [node-postgres TLS configuration](https://node-postgres.com/features/ssl), and [parameterized queries](https://node-postgres.com/features/queries).

## What is stored

- Shared recipe envelopes keyed by the application's existing SHA-256 cache key. The key must include the full normalized request, source identity, and validation-version salt used by the existing cache.
- One UTC daily aggregate row containing hit, miss, and successful-store counts. These count bridge activity, not unique people or all app searches.
- Optional dish/ingredient image attribution, scoped to the same exact recipe hash plus an image ID. The catalogue stores public URLs, names, creators, licenses for real photos, and honest provenance for illustrations. Binary images remain in R2 or the existing asset host; there is no universal ingredient-image guessing or bulk image generation.
- No raw search text, original request, device ID, IP address, session token, or personal search history fields. Recipe titles and cooking instructions are shared content; do not send personal details in recipe content. Hashing cache keys does not make predictable requests secret.

The existing `validateCachedRecipe` function runs on every bridge write and read, and again in the Worker adapter. An invalid stored plan becomes a cache miss. Database rows are not an assertion of human safety review; the app's trusted-helper checks remain required.

## Configure and deploy

1. Obtain a Tiger PostgreSQL service and a separate Node/container host with HTTPS. Choose those services deliberately; this repository does not create accounts or paid resources.
2. From this directory, run `npm ci`. Copy the names in `env.example` into the bridge host's **secret** environment settings. Use a newly generated random base64url token of at least 32 characters; the example is only a placeholder. Never put these secrets in `EXPO_PUBLIC_*` or a tracked file.
3. Set `TIGER_DATABASE_URL` using the service's connection details. `TIGER_TLS_MODE=verify` is the default: TLS encrypts the connection and verifies the server certificate/hostname. The bridge removes URL SSL options so they cannot override its TLS policy. If the service requires a specific CA chain, mount its trusted PEM file and set `TIGER_CA_PATH`. The explicitly approved free-tier demo exception is described below; there is no TLS-off mode.
4. Run `npm run migrate` once with a schema-owner role. It applies `schema.sql`. For normal operation use a different role with `USAGE` on the target schema and only `SELECT, INSERT, UPDATE` on `kind_kitchen_shared_recipes`, `kind_kitchen_cache_stats`, and `kind_kitchen_recipe_images`. The runtime does not need DDL, arbitrary query access, or the Timescale extension.
5. Run `npm start`, or build from the repository root with `docker build -f integrations/tiger-data/Dockerfile -t kind-kitchen-tiger .`. Supply secrets at runtime; do not bake them into the image. The Docker image expects the repository's server/mobile validation modules and copies no environment files.
6. Terminate HTTPS directly with `TLS_CERT_PATH` + `TLS_KEY_PATH`, or set `TLS_TERMINATED_BY_PROXY=1` only when your host exposes a trusted HTTPS reverse proxy and prevents public access to the internal HTTP port. `ALLOW_HTTP_LOOPBACK=1` binds plain HTTP only to `127.0.0.1` for manual development; the production Worker adapter still requires HTTPS.
7. Check `GET /health` for process liveness, then authenticated `GET /ready` for an actual database/schema check. A health response alone is **not** proof of a Tiger Data connection. Only after readiness and a validated test write/read succeed should the integration be described as connected.
8. Set Worker-only secrets `TIGER_BRIDGE_URL=https://your-bridge-host` and the same `TIGER_BRIDGE_TOKEN`. Follow the adapter contract below when wiring the existing D1 cache. Missing/invalid settings disable the adapter without a network call.

Node request bodies are limited to 220 KB; headers/body timeouts, four pooled database connections, query/statement timeouts, and bounded Worker response reads prevent this optional service from indefinitely holding recipe requests. Driver errors are logged only as generic messages. Configure the independent host's access logging so it does not record authorization headers or request bodies.

### Approved free-tier encrypted demo mode

The user explicitly approved `TIGER_TLS_MODE=encrypted-demo` for this demo after reviewing its certificate-verification tradeoff. Set it only in the bridge server's environment. It keeps PostgreSQL TLS encryption on but sets `rejectUnauthorized: false`, so the certificate and server identity are **not verified**. An active intermediary could impersonate the database; this mode must not be described as verified TLS or a trusted CA connection. Tiger's [strict SSL documentation](https://www.tigerdata.com/docs/use-timescale/latest/security/strict-ssl/) explains that free services do not supply publicly signed service certificates.

The exception accepts only valid subdomains of `tsdb.cloud.timescale.com` and rejects query-string host/port overrides. Invalid mode values fail startup. Both modes set `enableChannelBinding: true` to prefer SCRAM-SHA-256-PLUS when the server offers it; this does not require channel binding and does not restore certificate verification. Switch back to `verify` when a trusted certificate or authenticated CA becomes available. The Worker-to-bridge connection remains HTTPS with its separate bearer token, and no database setting enters the mobile app.

## HTTPS API

Every route except `/health` requires `Authorization: Bearer <TIGER_BRIDGE_TOKEN>`. Requests use JSON; there is no SQL endpoint and no browser CORS grant.

| Method and path | Input | Result |
| --- | --- | --- |
| `GET /health` | None | `{ok:true,databaseChecked:false,...}`; liveness only |
| `GET /ready` | None | `{ok:true,databaseChecked:true}` after all three schema tables can be queried |
| `POST /v1/cache/lookup` | `{key:"64 lowercase hex characters"}` | `{value:null}` or `{value: validatedRecipeEnvelope}` |
| `PUT /v1/cache` | `{key,value: validatedRecipeEnvelope}` | `{stored:true}` after successful storage |
| `GET /v1/stats` | None | `{days:[{day,hits,misses,stores}]}`; up to 31 UTC dates; counts are decimal strings |
| `POST /v1/images/lookup` | `{key,id}` | `{image:null}` or `{image: validatedMetadata}` |
| `PUT /v1/images` | `{key,image: metadata}` | `{stored:true}` |

Image metadata fields are `id` (1–100 lowercase letters/digits/dashes/underscores), `kind` (`dish` or `ingredient`), `name`, `url` (public HTTPS delivery URL), `mediaType` (`photo` or `illustration`), and `creator`. Real photos also require `sourceUrl` and `license`; `licenseUrl` is optional. Illustrations require `provenance`, for example “AI-generated dish example”; do not fabricate a photographer or license. Optional attribution URLs must be public HTTPS, without credentials or signed-token parameters. The bridge never downloads these URLs. Extra identity/history fields are rejected.

Unknown routes return 404; unauthorized calls return 401; malformed/extra fields return 400; oversize bodies return 413; invalid recipes return 422. Database outages return a generic 503 without credentials or SQL.

## Worker adapter contract

`server/tiger-data.mjs` exports:

```js
const tiger = createTigerCache({
  config, // TIGER_BRIDGE_URL, TIGER_BRIDGE_TOKEN
  validate: validateCachedRecipe,
});
const hit = await tiger.lookup(hashedKey); // validated envelope or null
const saved = await tiger.store(hashedKey, validatedEnvelope); // boolean
const image = await tiger.lookupImage(hashedKey, 'dish'); // validated metadata or null
const imageSaved = await tiger.storeImage(hashedKey, metadata); // boolean
```

`enabled` indicates valid configuration only, not connectivity. Calls time out after 1.2 seconds by default. Two consecutive failures open a 30-second circuit; lookup returns `null` and store returns `false`. Requests reject redirects, carry no user identifiers, and never send raw cache-query text. Secrets are not logged.

The cloud API constructs this adapter from server-only configuration and passes it through `createServices` into the shared recipe cache. Memory/D1 remain the first lookup and D1 owns the generation lease. An elected D1 miss asks Tiger before generation; a validated Tiger hit warms D1. New validated guides are copied to Tiger with a bounded awaited write. Failure falls back to D1/generation without bypassing its quota checks. The image handler mirrors attribution after successful R2 retrieval/storage. These paths are configured in the live deployment. Existing D1 recipes are not bulk migrated.

Render Free sleeps after inactivity and can take longer to wake than the adapter's timeout. The app still works through D1/Gemini, but a timed-out mirror is not retried durably. This integration is an extra reusable recipe store, not a guaranteed backup. Render auto-deploy is disabled for this bridge; after changing its code, deploy the reviewed GitHub commit explicitly. The current bridge uses Node 24.22.1 and a private secret file for its database URL/token and approved `encrypted-demo` TLS mode.

## Validation

Run `npm test` in this directory. Tests use local HTTP and injected in-memory repositories; they cover authorization, bounded bodies, safe recipe validation, fixed parameterized SQL, TLS settings, timeout/circuit fallback, and secret-free errors. No live database, account, provider, or payment is used by unit tests. Separate live checks passed against the configured Tiger service and Render bridge; the app's egg fried rice read-through took 384 ms in that check, and unauthenticated data access returned 401.
