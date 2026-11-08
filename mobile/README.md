# Kind Kitchen mobile app

Native React Native + Expo app for iPhone, iPad and Android. The app is in `mobile/`; its hosted provider service is documented in `server/CLOUD.md`. A web preview uses the same app code.

## Development preview

1. Install the compatible Expo Go app on your phone. This project targets Expo SDK 58.
2. Connect the phone and computer to the same Wi-Fi.
3. In `mobile`, run `npm ci` then `npm start`.
4. Scan the terminal QR code with the iPhone Camera. Open it in Expo Go. If Expo asks for an account, sign in to the same Expo account in the CLI and phone app.
5. If the network blocks device-to-device connections, an Expo tunnel or development build is needed. This is a native development preview, not an App Store installation.

The recipe library, guides, favourites, saved progress, and device voice work without the API server. Device speech on iPhone may require Silent Mode to be off.

Published EAS previews in Expo Go require the project owner or membership in the owning Expo organization. Testers can use the Viewer role and must accept their invitation, then sign into Expo Go with that member account. Public asset URLs do not remove this Expo Go restriction. Standalone test builds use a different distribution process. See [Expo's access policy](https://expo.dev/changelog/expo-go-loading-changes-may-2026).

## Automatic online connection

The published app uses the HTTPS API at `/api/mobile` on the Kind Kitchen hosted site. It obtains and renews a short-lived session automatically, stored in SecureStore on the phone. No helper laptop, pairing code, provider key, or same-Wi-Fi requirement is part of the published app. `EXPO_PUBLIC_API_URL` can override the service address for developers; never put provider keys in Expo variables. Configure Gemini and ElevenLabs only as server runtime secrets. See `../server/CLOUD.md` for deployment, quotas, and session handling.

Typing filters the recipe library. Tap Find a recipe to reuse an exact completed request immediately, or ask Gemini for a new guide with microsteps, timers, hazard checks, and vocabulary explanations. Validated guides are shared persistently through the server; personal history remains private. Toppings, dietary restrictions and serving amounts stay part of the match, so cheese pizza and pineapple pizza are distinct requests. Related ingredient matches are browse suggestions, not substitutions.

You can also paste a public HTTPS recipe webpage. Gemini uses URL Context, and a guide is accepted only when provider metadata confirms successful retrieval of that page. The source stays on the recipe. Video and reel import is not supported. Some sites block access or do not expose recipe details; try another public recipe page or search by dish name. New AI recipes require helper review before cooking. The server rejects malformed or incomplete drafts. A second Gemini model can handle overload or timeout within a two-attempt, 60-second total budget. Failures stay in the search screen with retry and ready-recipe choices. Returning home clears filters and shows the full library.

Natural voice sends text through the hosted authenticated `/narrate` endpoint to ElevenLabs. `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` remain server secrets. Playback uses expo-audio with temporary-file cleanup. Failed narration falls back to the phone's voice with a visible notice. Turning off Natural voice avoids remote narration. STOP, navigation, and leaving the app cancel speech.

## Talk to your recipe

Voice control is optional and initially off. Enable it in Settings and allow microphone access; the preference is remembered. While enabled, the app keeps attempting to listen in the foreground, pauses capture in the background, and resumes when it returns. Turning Voice control off stops capture and prevents automatic restart. Opening a recipe does not request microphone access unless voice control has already been enabled. When listening normally, say “ingredients”, “tools”, “start cooking”, “I am done this step”, “repeat”, “previous step”, “start timer”, “pause timer”, or “what can I say”. Say “explain” followed by a known kitchen word for its saved explanation. “Stop listening”, “take a break”, and “I need help” turn listening off. Buttons and read-aloud remain available without enabling the microphone.

While the app is reading, use one complete interruption phrase: **“Hey Kitchen, pause”**, **“Hey Kitchen, next step”**, or **“Hey Kitchen, repeat”**. The app reserves that phrase for the user and removes it from narration. Ordinary commands resume after reading stops. **Pause reading** is also available as an immediate button. Next step still checks the current safety confirmation and any required timer.

Recipe reviews and safety gates use their own explicit spoken confirmations. Generic “yes” or “done” cannot accept them. A required timer must finish before voice commands advance the step. Unknown or negated speech does not trigger an action. This is command-based navigation, not unrestricted AI cooking advice.

Native Expo Go records short foreground clips with expo-audio and sends speech to the authenticated Gemini transcription endpoint. Interruption clips last up to **3 seconds**, followed by transcription and network time; ordinary commands use clips up to 8 seconds. Listening attempts repeat while enabled, including during narration, but recording and transcription happen in turns: there are gaps, and a phone response can take several seconds. This is not gapless or background listening. Server quotas and microphone/network errors can interrupt recognition; buttons remain available. Supported browsers use speech recognition with early wake-command detection, with short audio capture as a fallback.

Silence is not uploaded. During reading, captured audio can include the app's voice or background sounds; only a complete recognized interruption phrase can act. Clips are removed from the phone's temporary storage, and the app does not store recordings or transcripts on its server. Speech recognition services may process audio under their own policies. Backgrounding pauses listening; it resumes in the foreground if the setting remains enabled. The SDK supports playback with recording, but simultaneous playback/capture, echo rejection, and interruption latency have **not yet been verified on physical iPhone or Android devices**. Headphone and speaker behavior still need device testing.

Recent searches combine local request history with a private database list for the current signed installation. The server retains up to 20 successful requests for 30 days; the app's local saved recipes remain until removed. Clearing history keeps saved recipes. Anonymous installations are not cross-device accounts: reinstalling, clearing browser data, or losing a session may create a new history identity.

## Features and limits

Recipe preparation uses four pages: a title and dish picture, all ingredients with allergy labels, skills and tools, then helper review. Amounts and food qualifiers stay alongside each ingredient. Searched dishes request a licensed Commons example photo with visible credits; a missing match never becomes a generic bowl. Downloaded pictures are stored in the app's documents directory on phones and Cache Storage on supported browsers; clearing app/browser storage removes them. Recipe text is saved separately and remains usable when photo search fails. Starter content includes 38 bundled real photographs and four labelled ingredient illustrations. Measuring-spoon illustrations show their markings, not actual size.

Cooking shows the step title, then each short instruction page, with one image per card. Independent actions can page without deleting words, quantities or qualifiers; linked warnings, conditions and timed instructions stay together. Next small part stays within the current step; completing a timed step requires its timer to finish. Voice commands and read-aloud follow the same current card. Measurement help opens in a separate modal rather than filling the instruction card. New generated guides support up to 100 actions, usually 12 words or fewer per action; the target never removes essential measurements, helper roles or safety details.

Learn includes progressive picture lessons and metric measurement diagrams: 1 tsp = 5 mL, 1 tbsp = 15 mL = 3 tsp, half a metric cup = 125 mL, and one metric cup = 250 mL. Diagrams are labelled illustrations, not actual size. Weight and volume are kept distinct; grams are not converted to mL without an ingredient-specific basis. Opening Learn from a cooking step preserves that step and its timer.

- Four starter recipes and generated recipes saved on-device, a compact photo list, individual recipe pages, allergy labels, ingredient and equipment cards, and resumable cooking progress.
- The visible Save recipe on this phone action confirms only after a successful local write. Saved includes the full generated ingredients, tools, steps, timers, and glossary, so reopening does not need another Gemini request. Storage failures remain visible and can be retried; writes are serialized to preserve the latest state.
- Mandatory acknowledgement before risky instructions, with a trusted helper for knives and heat. This acknowledgement cannot verify that a helper is physically present.
- Bundled photographs and labelled ingredient illustrations with visible credits and enlarged views. Tool-reference images and representative food examples are labelled clearly; they are not step-demonstration videos. See PHOTO_CREDITS.md.
- Web and native screens show bundled images immediately, then display decoded Cloudinary copies of the 38 allowlisted photographs. Delivery uses `f_auto,q_auto,c_limit` at 640 or 1280 pixels according to the displayed size and screen density; enlarged views request 1280 pixels. Errors or a two-second timeout retain the bundled photo. The four labelled illustrations stay bundled. No Cloudinary API secret is included in the app, and searched dish photos continue through the separate Commons/R2 path.
- Larger instructions, slower voice, replay/stop, screen-reader labels, large touch targets, foreground countdowns, and cooking screen-awake support.
- Learn includes offline skill search across saved titles, explanations and tips, including related words such as chop/knife and strain/drain. Results retain the picture, explanation and Read this to me action.
- Timers use elapsed wall time and play a bundled offline chime at zero. Start Timer unlocks web audio; pause, reset, dismissal, or navigation stops the chime. Keep the app open while timing: these are foreground timers, without background notifications or restoration after app closure. A timer does not establish food readiness.
- Local recipe storage; no caregiver accounts, cloud recipe sync, or unrestricted recipe imports. The server stores hashed usage counters to limit the public demo.

Partner review and usability testing with adults who have varied support needs are required before independent real-world use. Recipe photos do not establish allergy safety or safe temperatures.

## Verify

    npx tsc --noEmit
    npx expo export --platform ios --platform android
    node --test tests/catalog.test.mjs ../server/*.test.mjs

## Standalone Apple distribution

`eas.json` includes development, internal preview, and production profiles. Configure your own bundle ID, Expo project, Apple Developer account, certificates, and privacy declarations before running an EAS iOS build. App Store publication requires Apple review; no signing or store submission has been performed.

## Design

Daylight blue and white surfaces, fine outlines, soft decorative clouds, and a restrained italic hero take inspiration from UofTHacks. Recipe instructions use plain readable type. Photographs, labelled ingredient illustrations, one-card navigation, and clear adult language carry the cooking flow; provider setup stays outside the app.
