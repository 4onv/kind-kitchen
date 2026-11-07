# Kind Kitchen

A native cooking companion for adults with developmental disabilities, built for CommuniHacks 2026 problem #21, Parents for Community Living.

**The active app is in [`mobile/`](mobile/README.md).** It runs on iPhone through Expo Go, with an iOS build configuration for later standalone distribution. The earlier browser prototype is retained in the repository root; its setup is in [the web prototype notes](docs/WEB_PROTOTYPE.md).

## What the phone app does

- Four complete recipes with 67 small steps, ingredient checklists, meal illustrations, and visual cooking guides.
- One action at a time, tappable explanations of cooking words, teaspoons, tablespoons, and cups.
- Safety checks before risky actions; knife and hot-oven instructions require a trusted helper acknowledgement.
- Read-aloud guidance, slower voice, larger instructions, screen-reader labels, and Reduced Motion support.
- Saved favourites, resumable cooking progress, and foreground timers stored on the device.
- Gemini-assisted matching within the curated recipe library, with an explicit local-search fallback.
- ElevenLabs narration adapter with device speech fallback. ElevenLabs credentials are still needed to enable its voice.

## Start developing

Use Node.js 22.13+ and npm. In `mobile/`:

```sh
npm ci
npm start
```

Install Expo Go on an iPhone on the same Wi-Fi and scan the terminal QR code. See [mobile setup](mobile/README.md) for pairing, troubleshooting, and Apple distribution.

Connected features use the dependency-free [`server/`](server/README.md). Copy `server/.env.example` to `server/.env`, configure provider credentials and a separate pairing token, then run from the repository root:

```sh
node --env-file=server/.env server/index.mjs
```

Provider keys stay on the server. Never commit `.env` files or put provider keys into `EXPO_PUBLIC_*` variables. The mobile app stores its separate development pairing token in SecureStore. Production distribution needs HTTPS and per-user authentication.

## Checks

```sh
cd mobile
npm run check
npm test
npx expo export --platform all
```

Tests cover recipe references, helper gates, measurements, API authentication, validation, rate limits, provider fallbacks, and narration caching.

## Current boundaries

This is a development prototype with a curated library, illustrated animations, and spoken instructions. It does not yet provide unrestricted recipe imports, real demonstration videos, speech commands, cloud accounts, or background timer notifications. App Store signing and submission have not been performed. Gemini's key/model check succeeded during development, but live generation returned service errors/timeouts; local search remains usable. ElevenLabs live playback awaits credentials.

Recipes and accessibility need partner review and testing with intended users before independent real-world cooking. An in-app acknowledgement cannot verify that a helper is present. UI text addresses adults respectfully and supports choice and independence.

Copilot assisted with recipe and glossary data. The resulting content, safety gates, native app, and provider integration were reviewed and checked separately.
