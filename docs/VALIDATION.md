# Prototype validation — 7 November 2026

## Verified locally

- Local-save revision: explicit Save waits for storage confirmation; failures remain visible and recoverable. Three storage tests cover serialized writes, write failure recovery, and snapshot serialization. Browser QA saved a real generated pasta fixture, reopened it in a fresh context, and rendered all 31 steps, 8 glossary entries, 20 safety gates, and 4 timers without another recipe request. Failed saving did not mark the recipe Saved; failed removal retained it; retry succeeded. TypeScript and all 14 mobile tests passed, with no browser runtime errors or 320px overflow.

- Deployment evidence: the public HTTPS API issued a session and reported both providers configured (HTTP 200); a recipe request without a session returned 401. Live cloud ElevenLabs narration returned HTTP 200, `audio/mpeg`, 79,037 bytes. A live browser check loaded all four recipes and photographs, connected automatically, and displayed natural voice readiness with zero runtime errors.
- EAS preview group `1197aedc-cea8-4131-81d6-d18b4ee1401b` is published. Both public platform manifests returned HTTP 200 with SDK 58.0.0/runtime 1.0.0; both native bundles and all 13 photo/audio assets matched their manifest SHA-256 hashes. The user confirmed that this preview opens on their iPhone and the natural voice works.
- GitHub Actions passed strict TypeScript, 53 tests, and all-platform export for `6ad2587`: [run](https://github.com/4onv/kind-kitchen/actions/runs/42414557126). Later server changes require their own run.

- Search/local-save revision: 67 automated tests pass, including eight cloud-session/D1 quota tests and three storage tests; mobile TypeScript passes. Server coverage includes exact-dish adaptations, precise bounded corrections, thermometer checks, metric-label normalization, and reusable guides that never substitute for modified requests. The reusable Kung Pao and Taco guides each contain 48 small steps.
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
- Live ElevenLabs verification passed through the authenticated `/narrate` endpoint: a short sentence using George and slower speech returned HTTP 200, `audio/mpeg`, 85,724 bytes, and a valid MP3 signature in about one second. Credentials are stored only in ignored server configuration. The later public-cloud check and user's iPhone confirmation are recorded above.

## Live provider evidence and limits

The public-cloud Kung Pao check returned 503 in about 15 seconds. A bounded diagnostic using the same configuration confirmed both Gemini models returned `503 UNAVAILABLE` with high-demand messages; no draft reached validation. Reusable, edited guides for exact Kung Pao Chicken and Taco/Tacos queries address those known requests without another provider call. Modified requests still require live Gemini availability. These cached responses explicitly identify themselves as previously generated guides.

A real Gemini request produced a validated Easy Banana Yogurt Bowl with 14 steps, one 20-second timer, and eight vocabulary explanations. After refining duration and glossary instructions, a live pasta request passed on its first call in about seven seconds (31 steps, four timers). The exact query `Taco` passed in one live call in about six seconds. A captured live `Kung Pao Chicken` response passed the production generation pipeline when replayed after narrowly correcting its redundant metric-cup mL label; that replay made no provider call. Earlier attempts timed out or failed validation. These checks do not guarantee every future generation will succeed.

Generation normally makes one provider call. A parsed draft that fails validation can receive one corrective attempt with a specific validation issue. Capacity errors or a first-model timeout can switch once to another configured Gemini model. With a distinct fallback, the primary attempt is capped at 35 seconds; all paths share at most two attempts and 120 seconds total. Only validated guides are cached. Updated prompts constrain glossary IDs, timer duration text, and hot-food helper gates. This is recipe generation, not retrieval from recipe websites.

## Still requires device or service access

- The user verified iPhone launch and ElevenLabs voice. VoiceOver, iOS Keychain persistence, physical timer-chime playback, and Android device interaction still need device checks. Browser checks cannot establish these behaviours.
- Expo Doctor passed 19 of 20 checks; the remaining Expo schema check failed due to a remote TLS/network error.
- Apple signing, TestFlight, and App Store submission remain outstanding. EAS project setup is complete.
- Timers require the app to remain running; no background notifications or restoration after closing the app are provided.
- Partner review and usability sessions are needed before independent real-world cooking. A checkbox cannot verify helper presence, and programmatic validation cannot establish the safety or suitability of every generated recipe.

## Dependency audit

The Expo SDK 58 dependency tree reported five moderate npm audit entries in development/build tooling, with no high or critical entries. npm proposed an incompatible Expo downgrade, which was not applied. Provider endpoints use Node built-ins.
