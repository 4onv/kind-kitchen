# CommuniHacks integrations

Checked against the [event's MLH page](https://www.mlh.com/events/communihacks) and [official Devpost](https://communihacks.devpost.com/) on 7 November 2026. A listed prize track does not guarantee eligibility or an award; the team must follow its submission requirements.

| Service | Meaningful role in Kind Kitchen | Current state |
| --- | --- | --- |
| Gemini | Creates structured cooking guides and transcribes short voice commands; the app validates guides and uses deterministic command handling. | Connected. |
| ElevenLabs | Reads instructions, ingredient lists, and command responses aloud. | Connected, with device-voice fallback. |
| Tiger Data | Could store recent searches and analyze which guides people return to. | Account registered; no database service connected. Current history uses the hosted D1 database. |
| Cloudinary | Delivers the existing real photographs through its CDN: 640px web cards and 1280px enlarged views, with automatic format/quality optimization and bundled fallbacks. Native cards stay local for immediate offline use. | Connected to the `rmhwgovd` product environment. No generated imagery or API secret in the app. |
| Vultr | Could host a PostgreSQL-compatible API for Tiger Data if needed. | Not connected; existing app hosting already works independently. |

## Offers relevant to this team

- [Tiger Data's MLH offer](https://www.mlh.com/partners/tigerdata): new signups receive $1,000 in credits valid for 30 days. Verify redemption and billing state in the account before creating a service; this is not a permanent free database.
- [Cloudinary Image and Video API free plan](https://cloudinary.com/pricing): 25 monthly credits, no credit card required. Credits cover storage, transformations, and bandwidth.
- The event's Devpost lists ElevenLabs access with 131,000 credits for one month, Mobbin Pro for three months, n8n Cloud Pro for one month, and Wolfram|One for one month. Redemption is through the organizers; availability in an account must be confirmed separately.

The event includes Gemini, ElevenLabs, Tiger Data, Vultr, and Cloudinary prize categories. Adding an unrelated dependency just to list a sponsor is not a useful product integration. The current deployment does not use Tiger Data yet.

## Cloudinary delivery

The [documented remote-fetch API](https://cloudinary.com/documentation/fetch_remote_images) uses a fixed map of 23 real photos already hosted publicly by Kind Kitchen. It never accepts user-supplied source URLs. The measured pizza photo decreased from 167,948 bytes to 45,304 bytes at 640px with a JPEG response. Actual savings vary with the photograph and negotiated format. Original credits, license links, accessible descriptions, and local copies are preserved. Only resizing, compression, and format negotiation are used.

## Database hosting constraint

The current Sites server runs in a Worker environment with HTTP external connections and no raw TCP. A standard PostgreSQL connection string alone cannot connect it to Tiger Data. Use a documented HTTP data gateway or a separately hosted authenticated API before changing the live database. Provider management API credentials must not be bundled in the phone app. Search history should retain its installation isolation, deletion, and retention limits during any migration.
