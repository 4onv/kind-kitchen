# Prototype validation — 7 November 2026

## Verified locally

- TypeScript strict checking passes for the native app.
- All 12 catalog/API tests pass, covering references, measurements, helper gates, authentication, request validation, local fallback, timeouts, rate limits, and narration caching.
- Expo dependency compatibility check passes. An incorrectly hoisted SDK 58 asset peer dependency was corrected by explicitly pinning the SDK 57 compatible `expo-asset` dependency.
- Production JavaScript/Hermes exports succeed for iOS, Android, and the browser compatibility preview. This is not a signed iOS application build.
- Automated interaction checks in Edge at a 390 × 844 touch viewport complete all 67 steps and all 10 safety gates. They cover ingredient checklists, local search/no results, favourites, timer pause, glossary, persisted resume after reload, completion, larger instructions, and a 320-pixel viewport. No runtime or console errors remain in the checked flow.
- Original meal and instruction illustrations were visually reviewed at phone size.
- Provider credentials and the local pairing token are ignored by Git and absent from the staged source.

## Still requires device or service access

- Physical iPhone interaction, VoiceOver, iOS Keychain persistence, and real speaker playback have not been verified on a phone. Browser compatibility checks cannot establish native accessibility or audio behaviour.
- Gemini key/model listing returns HTTP 200; generation requests returned HTTP 503 or timed out. The live API returns labelled local matches successfully. No successful Gemini-generated search response is claimed.
- ElevenLabs requests have automated contract/cache coverage; live playback awaits provider credentials and a voice ID. Device narration is the fallback.
- Apple signing, EAS project setup, TestFlight, and App Store submission remain outstanding.
- Partner review and usability sessions are needed before independent real-world cooking.

## Dependency audit

The current Expo SDK 57 dependency tree reports four moderate npm audit entries through the build-tool chain (`minimatch`, `glob`, `@expo/fingerprint`, and `expo`), with no high or critical entries. npm proposes an incompatible Expo downgrade; it was not applied. Review the upstream compatible fix before release. Provider endpoints use only Node built-ins.
