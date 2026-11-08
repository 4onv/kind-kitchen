# CommuniHacks integrations

Checked against the [event's MLH page](https://www.mlh.com/events/communihacks) and [official Devpost](https://communihacks.devpost.com/) on 7 November 2026. A listed prize track does not guarantee eligibility or an award; the team must follow its submission requirements.

| Service | Meaningful role in Kind Kitchen | Current state |
| --- | --- | --- |
| Gemini | Creates structured cooking guides and transcribes short voice commands; the app validates guides and uses deterministic command handling. | Connected. |
| ElevenLabs | Reads instructions, ingredient lists, and command responses aloud. | Connected, with device-voice fallback. |
| Tiger Data | Could store recent searches and analyze which guides people return to. | Account registered; no database service connected. Current history uses the hosted D1 database. |
| Cloudinary | An optional adapter can optimize allowlisted photographs through its CDN. | Adapter retained but inactive by default. Current web/native screens and enlarged views display bundled images directly; Cloudinary is not an active delivery integration. |
| Vultr | Could host a PostgreSQL-compatible API for Tiger Data if needed. | Not connected; existing app hosting already works independently. |

## Offers relevant to this team

- [Tiger Data's MLH offer](https://www.mlh.com/partners/tigerdata): new signups receive $1,000 in credits valid for 30 days. Verify redemption and billing state in the account before creating a service; this is not a permanent free database.
- [Cloudinary Image and Video API free plan](https://cloudinary.com/pricing): 25 monthly credits, no credit card required. Credits cover storage, transformations, and bandwidth.
- The event's Devpost lists ElevenLabs access with 131,000 credits for one month, Mobbin Pro for three months, n8n Cloud Pro for one month, and Wolfram|One for one month. Redemption is through the organizers; availability in an account must be confirmed separately.

The event includes Gemini, ElevenLabs, Tiger Data, Vultr, and Cloudinary prize categories. Adding an unrelated dependency just to list a sponsor is not a useful product integration. The current deployment does not use Tiger Data yet.

## Images and optional Cloudinary delivery

Current screens use 38 bundled real photographs and four clearly labelled AI-generated ingredient illustrations created with the user's permission. Images display directly on web and native platforms, including enlarged views, without waiting for Cloudinary. Source credits, licence links and accessible descriptions remain available; generated illustrations have separate provenance and are not presented as photographs or actual cooking demonstrations.

The retained adapter uses Cloudinary's [documented remote-fetch API](https://cloudinary.com/documentation/fetch_remote_images) with a fixed allowlist of publicly hosted Kind Kitchen photographs, never arbitrary user-supplied image URLs. An earlier adapter check reduced a pizza photo from 167,948 bytes to 45,304 bytes at 640px with a JPEG response; that result describes the optional adapter, not current default delivery. Only resizing, compression and format negotiation are configured. Re-enabling it would need a deliberate code change and delivery checks before claiming an active sponsor integration.

## Guided cooking and voice

Preparation and cooking use one card and one relevant image at a time. Food names and amounts have separate preparation cards; tools, allergen checks and helper review also have their own cards. Cooking begins with a title card and then short action pages, with measurement help available separately. Gemini requests up to 100 concrete actions, usually 12 words or fewer, while retaining exact measurements, helper roles, safety conditions and timers.

Public recipe webpage import uses Gemini URL Context and requires confirmed retrieval metadata. It does not import videos or reels. Voice control is a remembered opt-in setting: foreground listening attempts repeat, backgrounding pauses them, and returning resumes them while enabled. Native recording and transcription have gaps; this is not continuous streaming recognition. During narration only a complete wake phrase can interrupt. Turning the setting off stops capture, and voice navigation cannot bypass helper gates or unfinished timers.

## Database hosting constraint

The current Sites server runs in a Worker environment with HTTP external connections and no raw TCP. A standard PostgreSQL connection string alone cannot connect it to Tiger Data. Use a documented HTTP data gateway or a separately hosted authenticated API before changing the live database. Provider management API credentials must not be bundled in the phone app. Search history should retain its installation isolation, deletion, and retention limits during any migration.
