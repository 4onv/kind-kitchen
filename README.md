# Kind Kitchen

A native cooking companion for adults with developmental disabilities, built for CommuniHacks 2026 problem #21, Parents for Community Living.

**The active app is in [`mobile/`](mobile/README.md).** It supports iPhone and Android through Expo Go, with build profiles for later standalone distribution. The hosted browser preview uses the same app code. The API runs in the cloud and connects automatically; end users do not need a laptop or pairing code.

[Open the web preview](https://kind-kitchen-communihacks.xuechuifengxiaoxiami.chatgpt.site) · [Phone preview releases](https://expo.dev/accounts/4onv/projects/kind-kitchen). Use Expo Go with SDK 58 support. The iPhone preview and natural voice have been confirmed on the user's phone; App Store distribution is not yet configured.

Expo Go preview access is limited to the project owner and members of its Expo organization. Testers must accept an organization invitation and sign in with that account. The public browser preview needs no Expo account.

## What the phone app does

- Four starter recipes with 67 small steps, plus Gemini recipe requests that create new guided recipes with preparation cards and plain-language explanations.
- One action at a time, tappable explanations of cooking words, teaspoons, tablespoons, and cups.
- Four preparation pages: dish cover, all ingredients and allergy labels, skills and tools, then helper review. Cooking keeps its short action cards. Underlined cooking words open a lesson without losing the step or timer; 54 built-in lessons cover techniques and measurements.
- Visual skill lessons explain marked spoons, metric cups, level measurements, liquid marks, and scales. Step-specific skill cards open Learn and return to the same cooking step and timer.
- Offline skill search in Learn, including related cooking words and explanations from saved recipes.
- Safety checks before risky actions; knife and hot-oven instructions require a trusted helper acknowledgement.
- Read-aloud guidance, slower voice, larger instructions, screen-reader labels, and Reduced Motion support.
- A browsable recipe library, allergy labels, ingredient and equipment cards, saved favourites, resumable progress, and foreground timers with an offline completion chime.
- Ask Gemini for a recipe by name or ingredients. New recipes include timers, vocabulary help, safety gates, and a helper review before cooking; accepted results save on the phone.
- Exact searches for Kung Pao Chicken, Taco/Tacos, and Fries reuse Gemini-drafted guides with edited instructions. Fries uses a clearly named frozen product and oven method. They open without another provider call; modified requests still use Gemini.
- ElevenLabs natural narration through the hosted API, with built-in device voice as an automatic fallback and an offline option.
- Voice control is an optional, remembered setting. While enabled, it keeps attempting to listen in the foreground, pauses in the background, and resumes on return. Turning it off stops capture. During narration, use a complete wake phrase such as “Hey Kitchen, pause”, “Hey Kitchen, next step”, or “Hey Kitchen, repeat”, or tap Pause reading. Native recognition has recording and network-processing gaps; it is not gapless. Safety checks need explicit confirmation; voice commands cannot skip them or an unfinished timer.
- Recent searches stored privately for each signed installation in the hosted database, with local history available offline. Reopen, filter, or clear searches without deleting saved recipes.

## Start developing

Use Node.js 22.13+ and npm. In `mobile/`:

```sh
npm ci
npm start
```

For local development, install Expo Go on an iPhone or Android on the same Wi-Fi and scan the terminal QR code. Published EAS previews load from Expo hosting instead. See [mobile setup](mobile/README.md) for troubleshooting and standalone distribution.

Published connected features use the [hosted API](server/CLOUD.md), with signed app sessions and durable usage limits. For isolated server development, the local API is still available. Copy `server/.env.example` to `server/.env`, configure provider credentials and a separate local token, then run:

```sh
node --env-file=server/.env server/index.mjs
```

Starter recipes and lessons include 38 real photographs and four labelled ingredient illustrations; see [image credits](mobile/PHOTO_CREDITS.md). Searched dishes request a relevant, licensed Wikimedia Commons photograph separately from recipe generation. The server keeps image bytes in R2, metadata and request coordination in D1, and credits with the image. The phone downloads pictures separately for reuse; picture failure never discards the recipe or substitutes an unrelated tool photo. Photographs are dish examples, not proof that their ingredients exactly match the guide. Gemini image generation is an optional server mode that needs paid image access; the current free Gemini key cannot use it. Code-drawn measurement diagrams are labelled as illustrations, never actual size. Reference photographs use Cloudinary for optimized delivery, with the bundled image visible immediately and retained on error or timeout; searched dish photos keep their separate Commons/R2 delivery. See [hackathon integrations](docs/HACKATHON_INTEGRATIONS.md).

Tiger Data is connected through an [authenticated HTTPS bridge](integrations/tiger-data/README.md) hosted independently on Render. It stores validated shared recipe copies, photo attribution and aggregate cache counts. D1 remains the fast first lookup; a Tiger hit fills D1, and newly generated guides are mirrored to Tiger when the bridge is available. Live recipe read-through and app-to-Tiger photo writes were verified on 8 November 2026. The free Render service can sleep; timeouts fall back to D1/Gemini. The approved free-tier database connection uses encrypted TLS without certificate verification; credentials stay on the servers.

Provider keys stay on the server. Never commit `.env` files or put provider keys into `EXPO_PUBLIC_*` variables. The app stores its short-lived cloud session in SecureStore. The public demo has conservative usage caps; broad production release still needs device attestation, account controls, and partner usability review.

## Checks

```sh
cd mobile
npm run check
npm test
npx expo export --platform all
```

Search corrects common food-word typos before matching. Ready recipes and previously completed requests are reused without another Gemini call. Validated shared guides persist for reuse by other installations, while personal search history remains private. Full requests retain toppings, dietary modifiers and serving amounts when matching. New requests use Gemini 3.1 Flash-Lite first, with 3.6 Flash available as fallback; both attempts share a 60-second deadline. New guides support up to 100 separate actions, usually 12 words or fewer per action; essential measurements and safety details are never truncated to meet that target.

Tests cover recipe references, helper gates, measurements, API authentication, validation, rate limits, provider fallbacks, narration caching, and cancellation during speech requests or playback.

## Current boundaries

This is a development prototype with starter recipes, Gemini-created recipe drafts, sourced photographs, labelled ingredient illustrations, and spoken instructions. Public HTTPS recipe webpages can be imported only when the provider confirms that it retrieved the page; video and reel import is not supported. It does not provide demonstration videos, cloud accounts, or background timer notifications. Voice commands use a defined set of phrases, not unrestricted cooking conversation. Browser speech recognition or Gemini transcription needs network access; native microphone behavior still needs physical-device testing. App Store signing and submission have not been performed. Live Gemini requests have produced validated banana-yogurt, pasta, and taco guides. Ordinary meat dishes use clearly disclosed fully cooked ingredients; unsupported cooking methods remain restricted. Provider outages or drafts that fail instruction checks can still prevent generation. Starter and locally saved recipes remain usable. ElevenLabs narration is connected; the phone voice also works offline.

Recipes and accessibility need partner review and testing with intended users before independent real-world cooking. An in-app acknowledgement cannot verify that a helper is present. UI text addresses adults respectfully and supports choice and independence.

Copilot assisted with recipe and glossary data. The resulting content, safety gates, native app, and provider integration were reviewed and checked separately.
