# CommuniHacks integrations

Checked against the [event's MLH page](https://www.mlh.com/events/communihacks) and [official Devpost](https://communihacks.devpost.com/) on 7 November 2026. A listed prize track does not guarantee eligibility or an award; the team must follow its submission requirements.

| Service | Meaningful role in Kind Kitchen | Current state |
| --- | --- | --- |
| Gemini | Creates structured cooking guides and transcribes short voice commands; the app validates guides and uses deterministic command handling. | Connected. |
| ElevenLabs | Reads instructions, ingredient lists, and command responses aloud. | Connected, with device-voice fallback. |
| Tiger Data | Optional shared recipe copy, dish/ingredient photo catalogue, and aggregate cache statistics via an authenticated HTTPS bridge. | Bridge, schema, adapter and tests implemented; no live database or bridge configured. Active cache/history still use D1. |
| Cloudinary | Optimizes the 38 allowlisted reference photographs through its CDN, with automatic format, quality and bounded resizing. | Enabled in web/native photo views. The bundled image is visible immediately and remains available on error or timeout; live delivery verified with the team's cloud. |
| Vultr | Could host a PostgreSQL-compatible API for Tiger Data if needed. | Not connected; existing app hosting already works independently. |

## Offers relevant to this team

- [Tiger Data's MLH offer](https://www.mlh.com/partners/tigerdata): new signups receive $1,000 in credits valid for 30 days. Verify redemption and billing state in the account before creating a service; this is not a permanent free database.
- [Cloudinary Image and Video API free plan](https://cloudinary.com/pricing): 25 monthly credits, no credit card required. Credits cover storage, transformations, and bandwidth.
- The event's Devpost lists ElevenLabs access with 131,000 credits for one month, Mobbin Pro for three months, n8n Cloud Pro for one month, and Wolfram|One for one month. Redemption is through the organizers; availability in an account must be confirmed separately.

The event includes Gemini, ElevenLabs, Tiger Data, Vultr, and Cloudinary prize categories. Adding an unrelated dependency just to list a sponsor is not a useful product integration. The current deployment does not use Tiger Data yet.

## Images and Cloudinary delivery

Current screens use 38 bundled real photographs and four clearly labelled AI-generated ingredient illustrations created with the user's permission. The bundled image displays immediately on web and native platforms. For the photographs, a successfully decoded Cloudinary copy then appears in the same place; error or a two-second timeout keeps the bundled copy visible. The four illustrations stay bundled. Source credits, licence links and accessible descriptions remain available; generated illustrations have separate provenance and are not presented as photographs or actual cooking demonstrations.

The active adapter uses Cloudinary's [documented remote-fetch API](https://cloudinary.com/documentation/fetch_remote_images) with a fixed allowlist of publicly hosted Kind Kitchen photographs, never arbitrary user-supplied image URLs. [Automatic quality and format selection](https://cloudinary.com/documentation/image_optimization) use `f_auto,q_auto`; `c_limit,w_640` or `w_1280` preserves the complete image without upscaling. The rendered width and screen density choose the size, with 1280 pixels used for enlarged views. A live check on 8 November 2026 returned HTTP 200 for the source pizza JPEG (167,948 bytes), a 640-pixel WebP (39,676 bytes), and a 1280-pixel JPEG (98,746 bytes). Only resizing, compression and format negotiation are configured. This CDN path covers reference photographs; searched dish photographs continue through Commons/R2.

## Guided cooking and voice

Preparation uses four pages: a dish cover, ingredients/allergy labels, skills/tools, and helper review. Cooking retains short action pages, with tappable vocabulary and measurement help available separately. Gemini requests up to 100 concrete actions, usually 12 words or fewer, while retaining exact measurements, helper roles, safety conditions and timers. The 54 built-in lessons include shredding, dicing, sautéing, draining, folding mixtures and marked measuring spoons.

Searched dishes now have a Commons-first photo pipeline with license/creator metadata, per-recipe R2 storage and D1 coordination. New photos load independently of recipe text. The optional Gemini image adapter returned HTTP 429 with the team's free-tier key; its image model has no free API tier. Do not claim live Gemini-generated dish images or Cloudflare AI integration. The four bundled ingredient illustrations remain clearly identified.

Public recipe webpage import uses Gemini URL Context and requires confirmed retrieval metadata. It does not import videos or reels. Voice control is a remembered opt-in setting: foreground listening attempts repeat, backgrounding pauses them, and returning resumes them while enabled. Native recording and transcription have gaps; this is not continuous streaming recognition. During narration only a complete wake phrase can interrupt. Turning the setting off stops capture, and voice navigation cannot bypass helper gates or unfinished timers.

## Database hosting constraint

The current Sites server runs in a Worker environment with HTTP external connections and no raw TCP. A standard PostgreSQL connection string alone cannot connect it to Tiger Data. Use a documented HTTP data gateway or a separately hosted authenticated API before changing the live database. Provider management API credentials must not be bundled in the phone app. Search history should retain its installation isolation, deletion, and retention limits during any migration.
