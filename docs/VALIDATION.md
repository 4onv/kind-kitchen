# Prototype validation — 7 November 2026

## Verified locally

- Latest revision: 53 automated tests pass, including eight cloud-session/D1 quota tests; mobile TypeScript passes. Cloud worker type checking and build passed before adding the shared Expo web-preview export.
- Latest 390px/320px browser run verifies automatic cloud-session setup (mock transport), all four recipe detail pages, complete ingredient/equipment checklists, returning home clears filters, ready recipes make no generation request, failed generation preserves the query, retry succeeds with a captured validated fixture, generated recipes retain helper review, and timer completion invokes the same unlocked audio element. No runtime errors. Actual speaker audibility and background alarms are not established by this test.
- Current visual design adapts UofTHacks' daylight blue, fine outlines, and cloud shapes without copying its branding. Recipe cards use bundled real photographs and show declared allergens.
- EAS project `@4onv/kind-kitchen` is configured, with the hosted API in the preview environment. Published app sessions need no pairing code, helper laptop, or manual server address. Hosted web preview uses the same Expo source. Publication and live cloud checks are tracked separately from local checks below.

- Expo SDK 58 is installed with compatible dependencies. The running iPhone manifest reports SDK 58.0.0. TypeScript strict checking and Expo dependency compatibility checking pass.
- Native iOS, Android, and browser JavaScript exports succeed with the real photo assets and ElevenLabs playback integration. GitHub Actions passed dependency installation, strict type checking, all 32 tests, and all-platform export for commit `c7d0fd6`. This is not a signed iOS application build. [CI run](https://github.com/4onv/kind-kitchen/actions/runs/42408324736).
- Expo CLI is authenticated as `4onv`; the running iOS manifest reports SDK 58.0.0 and `extra.expoGo.username` as `4onv`. The iPhone must use this same Expo account.
- All 32 tests pass. The 27 catalog and API tests cover ingredient/glossary references, measurements, helper gates, authentication, request limits, malformed provider output, unsafe preparations, timer durations, vocabulary, cache behaviour, and bounded corrective generation. Five voice-controller tests cover cancellation, superseding speech, pending native stop calls, remote playback, and automatic device fallback.
- Twelve real photographs are bundled (937 KB), visually reviewed, and documented with source and licence information in `mobile/PHOTO_CREDITS.md`. Generated cooking illustrations have been removed.
- Automated Edge interactions at a 390 × 844 touch viewport pass for photo credits, photo enlargement, a controlled generated-recipe response, mandatory helper review, a timer, a hazard acknowledgement, custom vocabulary, saved recipes, and restored cooking progress. No runtime errors occurred.
- The captured, validated live Gemini banana-yogurt guide renders all 14 steps and its timer in the app. This UI check replays the actual response through a mocked transport to avoid extra provider usage. Navigation during a pending search remains on the chosen screen when the response arrives.
- The earlier starter-recipe check completed all 67 steps and 10 safety gates, including ingredient lists, search, favourites, timer pause, glossary, resume, completion, larger text, and a 320-pixel viewport. That broader check preceded the SDK/photo/generation update; it is not a physical device test.
- Natural voice uses the authenticated ElevenLabs server adapter and expo-audio playback, with automatic device speech fallback. Turning off Natural voice uses device speech only. Provider credentials are never included in the mobile bundle. Physical playback and live provider checks remain separate from controller tests.
- Live ElevenLabs verification passed through the authenticated `/narrate` endpoint: a short sentence using George and slower speech returned HTTP 200, `audio/mpeg`, 85,724 bytes, and a valid MP3 signature in about one second. Credentials are stored only in ignored server configuration. Native iPhone speaker playback still requires a device check.

## Live provider evidence and limits

A real Gemini request produced a validated Easy Banana Yogurt Bowl with 14 steps, one 20-second timer, and eight vocabulary explanations. Warm-recipe requests were not consistently successful: earlier attempts timed out or failed instruction validation, and the final bounded live attempt returned a provider error. These failures are displayed honestly; starter and saved recipes remain available.

Generation normally makes one provider call. A parsed draft that fails validation can receive one corrective attempt. Capacity errors or a first-model timeout can switch once to another configured Gemini model. With a distinct fallback, the primary attempt is capped at 35 seconds; all paths share at most two attempts and 120 seconds total. Only validated guides are cached. Updated prompts explicitly constrain glossary IDs, timer duration text, and hot-food helper gates. These changes still need live warm-recipe validation. This is recipe generation, not retrieval from recipe websites.

## Still requires device or service access

- Physical iPhone interaction, VoiceOver, iOS Keychain persistence, and real speaker playback have not been verified on a phone. Browser checks cannot establish native accessibility or audio behaviour.
- Expo Doctor passed 19 of 20 checks; the remaining Expo schema check failed due to a remote TLS/network error.
- Apple signing, TestFlight, and App Store submission remain outstanding. EAS project setup is complete.
- Timers require the app to remain running; no background notifications or restoration after closing the app are provided.
- Partner review and usability sessions are needed before independent real-world cooking. A checkbox cannot verify helper presence, and programmatic validation cannot establish the safety or suitability of every generated recipe.

## Dependency audit

The Expo SDK 58 dependency tree reported five moderate npm audit entries in development/build tooling, with no high or critical entries. npm proposed an incompatible Expo downgrade, which was not applied. Provider endpoints use Node built-ins.
