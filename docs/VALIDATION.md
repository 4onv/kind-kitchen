# Prototype validation — 7 November 2026

## Verified locally

- Expo SDK 58 is installed with compatible dependencies. The running iPhone manifest reports SDK 58.0.0. TypeScript strict checking and Expo dependency compatibility checking pass.
- Native iOS, Android, and browser JavaScript exports succeed with the real photo assets. GitHub Actions also passed dependency installation, strict type checking, all 27 tests, and all-platform export for commit `84bf4de`. This is not a signed iOS application build. [CI run](https://github.com/4onv/kind-kitchen/actions/runs/42405489416).
- All 27 catalog and API tests pass, covering ingredient/glossary references, measurements, helper gates, authentication, request limits, malformed provider output, unsafe preparations, timer durations, vocabulary, cache behaviour, and bounded corrective generation.
- Twelve real photographs are bundled (937 KB), visually reviewed, and documented with source and licence information in `mobile/PHOTO_CREDITS.md`. Generated cooking illustrations have been removed.
- Automated Edge interactions at a 390 × 844 touch viewport pass for photo credits, photo enlargement, a controlled generated-recipe response, mandatory helper review, a timer, a hazard acknowledgement, custom vocabulary, saved recipes, and restored cooking progress. No runtime errors occurred.
- The captured, validated live Gemini banana-yogurt guide renders all 14 steps and its timer in the app. This UI check replays the actual response through a mocked transport to avoid extra provider usage. Navigation during a pending search remains on the chosen screen when the response arrives.
- The earlier starter-recipe check completed all 67 steps and 10 safety gates, including ingredient lists, search, favourites, timer pause, glossary, resume, completion, larger text, and a 320-pixel viewport. That broader check preceded the SDK/photo/generation update; it is not a physical device test.
- Narration now uses device speech only. No ElevenLabs credentials or remote narration calls are needed by the phone app.

## Live provider evidence and limits

A real Gemini request produced a validated Easy Banana Yogurt Bowl with 14 steps, one 20-second timer, and eight vocabulary explanations. Warm-recipe requests were not consistently successful: earlier attempts timed out or failed instruction validation, and the final bounded live attempt returned a provider error. These failures are displayed honestly; starter and saved recipes remain available.

Generation normally makes one provider call. A parsed draft that fails instruction validation can receive one corrective attempt, with both attempts sharing a 120-second deadline. Provider errors and unsupported recipes are not retried automatically. Only validated guides are cached. This is recipe generation by name or ingredients, not retrieval from recipe websites.

## Still requires device or service access

- Physical iPhone interaction, VoiceOver, iOS Keychain persistence, deep-link pairing, and real speaker playback have not been verified on a phone. Browser checks cannot establish native accessibility or audio behaviour.
- Expo Doctor passed 19 of 20 checks; the remaining Expo schema check failed due to a remote TLS/network error.
- Apple signing, EAS project setup, TestFlight, and App Store submission remain outstanding.
- Timers require the app to remain running; no background notifications or restoration after closing the app are provided.
- Partner review and usability sessions are needed before independent real-world cooking. A checkbox cannot verify helper presence, and programmatic validation cannot establish the safety or suitability of every generated recipe.

## Dependency audit

The Expo SDK 58 dependency tree reported five moderate npm audit entries in development/build tooling, with no high or critical entries. npm proposed an incompatible Expo downgrade, which was not applied. Provider endpoints use Node built-ins.
