# Kind Kitchen mobile app

Native React Native + Expo app for iPhone, iPad and Android. The earlier web prototype remains in the repository root; the phone app is in `mobile/` and its private provider proxy is in `server/`.

## Run on an iPhone today

1. Install the compatible Expo Go app on your phone. This project targets Expo SDK 58.
2. Connect the phone and computer to the same Wi-Fi.
3. In `mobile`, run `npm ci` then `npm start`.
4. Scan the terminal QR code with the iPhone Camera. Open it in Expo Go. If Expo asks for an account, sign in to the same Expo account in the CLI and phone app.
5. If the network blocks device-to-device connections, an Expo tunnel or development build is needed. This is a native development preview, not an App Store installation.

The recipe library, guides, favourites, saved progress, and device voice work without the API server. Device speech on iPhone may require Silent Mode to be off.

## Gemini and narration

See `../server/README.md`. Keep the Gemini API key in `server/.env`, never in the app bundle. Set `EXPO_PUBLIC_API_URL` to the computer's LAN address. Pair using the private development QR code or enter the separate pairing token in Settings > Connection settings. SecureStore keeps the token on the phone; it is never committed.

Typing filters your saved library. Press the search arrow to ask Gemini for a new recipe with clear microsteps, timers, hazard checks, and vocabulary explanations. This generates a recipe from the request; it is not advertised as a search of third-party recipe websites. New AI recipes require a helper review before starting, and the server rejects malformed instructions or unsupported high-risk preparations. A provider failure is shown honestly; starter and saved recipes remain available.

Natural voice sends the words being read to the private server's authenticated `/narrate` endpoint, which calls ElevenLabs. Configure `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` only in `server/.env`. Playback uses expo-audio; temporary audio is removed afterward. Failed or unconfigured narration automatically falls back to expo-speech and the phone's built-in voice. Turning off Natural voice avoids remote narration calls. STOP, navigation, and leaving the app cancel pending speech and playback. Voice mode reads steps aloud; it does not recognize spoken commands.

## Features and limits

- Four starter recipes and generated recipes saved on-device, detailed microsteps, ingredient checklists, saved meals, and resumable progress.
- Mandatory acknowledgement before risky instructions, with a trusted helper for knives and heat. This acknowledgement cannot verify that a helper is physically present.
- Real bundled photographs with visible source credits and an enlarged photo view. Tool-reference images and representative food examples are labelled clearly; they are not step-demonstration videos. See PHOTO_CREDITS.md.
- Larger instructions, slower voice, replay/stop, screen-reader labels, large touch targets, foreground countdowns, and cooking screen-awake support.
- Timers use elapsed wall time and update after foregrounding while the app remains running. They do not send background notifications or restore after the app is closed. Food readiness must be checked by a helper.
- Local device storage; no caregiver accounts, cloud sync, unrestricted recipe imports, or production onboarding yet.

Partner review and usability testing with adults who have varied support needs are required before independent real-world use. Recipe photos do not establish allergy safety or safe temperatures.

## Verify

    npx tsc --noEmit
    npx expo export --platform ios --platform android
    node --test tests/catalog.test.mjs ../server/*.test.mjs

## Standalone Apple distribution

`eas.json` includes development, internal preview, and production profiles. Configure your own bundle ID, Expo project, Apple Developer account, certificates, and privacy declarations before running an EAS iOS build. App Store publication requires Apple review; no signing or store submission has been performed.

## Design

Warm paper backgrounds, restrained sage and clay accents, clear adult language, and one action per cooking screen. The app keeps technology and provider setup out of the cooking flow; connection controls are in helper settings.
