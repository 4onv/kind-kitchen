# Kind Kitchen mobile app

Native React Native + Expo app for iPhone, iPad and Android. The earlier web prototype remains in the repository root; the phone app is in `mobile/` and its private provider proxy is in `server/`.

## Run on an iPhone today

1. Install the compatible Expo Go app on your phone. This project targets Expo SDK 57.
2. Connect the phone and computer to the same Wi-Fi.
3. In `mobile`, run `npm ci` then `npm start`.
4. Scan the terminal QR code with the iPhone Camera. Open it in Expo Go. If Expo asks for an account, sign in to the same Expo account in the CLI and phone app.
5. If the network blocks device-to-device connections, an Expo tunnel or development build is needed. This is a native development preview, not an App Store installation.

The recipe library, guides, favourites, saved progress, and device voice work without the API server. Device speech on iPhone may require Silent Mode to be off.

## Gemini and ElevenLabs

See `../server/README.md`. Keep both provider keys in `server/.env`, never in the app bundle. Set `EXPO_PUBLIC_API_URL` to the computer's LAN address; this URL is public configuration, not a secret. Enter the server's separate pairing token in Settings > Connection settings. The token is stored in iOS Keychain/Android Keystore through SecureStore. The browser compatibility preview stores its token only in memory.

Search uses Gemini to match the curated library; it does not generate unreviewed food preparation instructions or claim to search the entire web. When Gemini is unavailable, local search is explicitly identified. Narration tries ElevenLabs if paired and falls back to device speech. Voice mode means spoken guidance, not speech-command recognition.

## Features and limits

- Four complete recipes, detailed microsteps, ingredient checklists, saved meals, and resumable progress.
- Mandatory acknowledgement before risky instructions, with a trusted helper for knives and heat. This acknowledgement cannot verify that a helper is physically present.
- Original vector diagrams, animated visual aids, and metric measurement explanations. Animations are illustrations, not real instructional videos. Reduced Motion is respected.
- Larger instructions, slower voice, replay/stop, screen-reader labels, large touch targets, foreground countdowns, and cooking screen-awake support.
- Timers use elapsed wall time and resume correctly after foregrounding. They do not send background notifications. Food readiness must be checked by a helper.
- Local device storage; no caregiver accounts, cloud sync, unrestricted recipe imports, or production onboarding yet.

Partner review and usability testing with adults who have varied support needs are required before independent real-world use. Recipe images/diagrams do not establish allergy safety or safe temperatures.

## Verify

    npx tsc --noEmit
    npx expo export --platform ios --platform android
    node --test tests/catalog.test.mjs ../server/api.test.mjs

## Standalone Apple distribution

`eas.json` includes development, internal preview, and production profiles. Configure your own bundle ID, Expo project, Apple Developer account, certificates, and privacy declarations before running an EAS iOS build. App Store publication requires Apple review; no signing or store submission has been performed.

## Design

Warm paper backgrounds, restrained sage and clay accents, clear adult language, and one action per cooking screen. The app keeps technology and provider setup out of the cooking flow; connection controls are in helper settings.
