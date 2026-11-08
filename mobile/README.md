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

Typing filters the recipe library. Tap Find a recipe to reuse matching saved recipes immediately, or ask Gemini for a new guide with microsteps, timers, hazard checks, and vocabulary explanations. You can also paste a public HTTPS recipe page, video, or reel link; Gemini uses URL context when available, and the source link stays on the recipe. Some sites block access or do not expose recipe details, so check the generated guide with your helper and try another link or search by dish name if needed. New AI recipes require a helper review before cooking. The server rejects malformed or incomplete drafts. A second Gemini model can handle overload or timeout within a two-attempt, 60-second total budget. Failures stay in the search screen with retry and ready-recipe choices. Returning home clears filters and shows the full library.

Natural voice sends text through the hosted authenticated `/narrate` endpoint to ElevenLabs. `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` remain server secrets. Playback uses expo-audio with temporary-file cleanup. Failed narration falls back to the phone's voice with a visible notice. Turning off Natural voice avoids remote narration. STOP, navigation, and leaving the app cancel speech.

## Talk to your recipe

Voice controls are optional and off by default. Opening a recipe never requests microphone access. To use spoken commands, tap **Turn microphone on** and then allow microphone access. When the app is listening normally, say “ingredients”, “tools”, “start cooking”, “I am done this step”, “repeat”, “previous step”, “start timer”, “pause timer”, or “what can I say”. Say “explain” followed by a known kitchen word for its saved explanation. “Stop listening”, “take a break”, and “I need help” turn listening off. Buttons and read-aloud remain available without enabling the microphone.

While the app is reading, use one complete interruption phrase: **“Hey Kitchen, pause”**, **“Hey Kitchen, next step”**, or **“Hey Kitchen, repeat”**. The app reserves that phrase for the user and removes it from narration. Ordinary commands resume after reading stops. **Pause reading** is also available as an immediate button. Next step still checks the current safety confirmation and any required timer.

Recipe reviews and safety gates use their own explicit spoken confirmations. Generic “yes” or “done” cannot accept them. A required timer must finish before voice commands advance the step. Unknown or negated speech does not trigger an action. This is command-based navigation, not unrestricted AI cooking advice.

Native Expo Go records short foreground clips with expo-audio and sends speech to the authenticated Gemini transcription endpoint. Interruption clips last up to **3 seconds**, followed by transcription and network time; a phone response can take several seconds and is not instant. Ordinary commands use clips up to 8 seconds. Each reading permits at most **6 cloud transcription checks** for interruptions. If that limit is reached, a visible message points to **Pause reading**; ordinary listening returns when reading ends. Supported browsers use speech recognition with early wake-command detection, with short audio capture as a fallback.

Silence is not uploaded. During reading, captured audio can include the app's voice or background sounds; only a complete recognized interruption phrase can act. Clips are removed from the phone's temporary storage, and the app does not store recordings or transcripts on its server. Speech recognition services may process audio under their own policies. Listening stops when the app moves to the background; keep it visible. The SDK supports playback with recording, but simultaneous playback/capture, echo rejection, and interruption latency have **not yet been verified on physical iPhone or Android devices**. Headphone and speaker behavior still need device testing.

Recent searches combine local request history with a private database list for the current signed installation. The server retains up to 20 successful requests for 30 days; the app's local saved recipes remain until removed. Clearing history keeps saved recipes. Anonymous installations are not cross-device accounts: reinstalling, clearing browser data, or losing a session may create a new history identity.

## Features and limits

Recipe preparation uses three sections: Ingredients, Tools, and Ready. Ingredient and tool cards show relevant real photographs where available; uncertain matches retain a labelled card rather than substitute another food. There are 38 bundled photos, including plain yogurt, chickpeas, banana preparation, marked measuring spoons, and a kitchen scale. Measuring-spoon tool cards use distinct size-and-volume illustrations.

Cooking instructions page independent sentences without deleting words, quantities or qualifiers. Warnings, conditions and timed instructions remain together. Next small part stays within the current step; completing a timed step requires its timer to finish. Voice commands follow the same parts. Read-aloud remains available beside the instruction, with optional microphone controls below the activity.

Learn includes progressive picture lessons and metric measurement diagrams: 1 tsp = 5 mL, 1 tbsp = 15 mL = 3 tsp, half a metric cup = 125 mL, and one metric cup = 250 mL. Diagrams are labelled illustrations, not actual size. Weight and volume are kept distinct; grams are not converted to mL without an ingredient-specific basis. Opening Learn from a cooking step preserves that step and its timer.

- Four starter recipes and generated recipes saved on-device, a compact photo list, individual recipe pages, allergy labels, ingredient and equipment checklists, and resumable cooking progress.
- The visible Save recipe on this phone action confirms only after a successful local write. Saved includes the full generated ingredients, tools, steps, timers, and glossary, so reopening does not need another Gemini request. Storage failures remain visible and can be retried; writes are serialized to preserve the latest state.
- Mandatory acknowledgement before risky instructions, with a trusted helper for knives and heat. This acknowledgement cannot verify that a helper is physically present.
- Real bundled photographs with visible source credits and an enlarged photo view. Tool-reference images and representative food examples are labelled clearly; they are not step-demonstration videos. See PHOTO_CREDITS.md.
- Cloudinary delivers optimized web photos and enlarged views at two bounded sizes. Native cards use bundled photos; enlarged native views retain an immediate local placeholder. Network errors/timeouts fall back to bundled copies. The Cloud name is public; no Cloudinary API secret is included in the app.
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

Daylight blue and white surfaces, fine outlines, soft decorative clouds, and a restrained italic hero take inspiration from UofTHacks. Recipe instructions use plain readable type. Real photographs, compact cards, and clear adult language carry the cooking flow; provider setup stays outside the app.
