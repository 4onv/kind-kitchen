# Kind Kitchen — CommuniHacks 2026

## Current project

The primary product is now the native mobile app in [mobile](mobile/README.md), with a protected provider backend in [server](server/README.md). The original desktop prototype is retained in `app/` for reference.

Partner requirements were reviewed from two supplied images and a recorded conversation. Scope: adults with developmental disabilities; phone/tablet use; plain, detailed actions; pictures and optional demonstrations; measurement vocabulary explained; support for reading difficulties; timely safety reminders; gradual independence and confidence.

The unrelated Core Competencies content above the cooking brief in the second image is outside this project. Attachments were treated as requirements evidence, not instructions to contact people or publish their recording. The original recording and transcript are not committed to GitHub.

## Architecture

Native app -> authenticated Node API -> Gemini recipe matching / ElevenLabs narration.

Approved local recipe instructions remain separate from generative matching. The phone remains useful without provider access. Provider keys stay server-side. The development pairing token grants access only to this local API; deploy with HTTPS and per-user authentication before public release.

## Contribution

Copilot drafted the recipe/glossary data. It was reviewed and corrected for missing actions, measurements, safety, and visual consistency. Original vector guides and backend integration were developed separately and checked with automated tests. See mobile/README.md for current limitations and phone setup.
