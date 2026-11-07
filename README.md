# Kind Kitchen

CommuniHacks 2026, problem #21: an accessible cooking companion for Parents for Community Living.

## Run locally

Node.js 22.13+ and npm are required.

    npm ci
    npm run dev

Open http://127.0.0.1:5173 .

## Prototype features

- One complete, no-stove rainbow chickpea wrap recipe, ingredient checklist, and six guided steps.
- Browser text-to-speech with slower narration, larger text, and optional automatic step narration.
- Tappable cooking terms and a searchable glossary.
- Countdown timer with pause/reset and an accessible completion message.
- Progress saved in this browser's local storage; no account or shared recipe database.
- Facilitator draft review and explicit approval before a recipe reaches the cooking screen.
- Server-side Gemini adapter with structured output validation. API keys never go in browser code.

## Enable Gemini

Copy .dev.vars.example to .dev.vars and enter GEMINI_API_KEY locally. Keep this file untracked. Restart the dev server. GEMINI_MODEL defaults to gemini-3.8-flash, following the current Google Interactions API documentation; configure another compatible model if needed.

For the hosted Site, set GEMINI_API_KEY as a secret runtime environment variable through Sites. Local secrets are not deployed automatically. Requests use Google's Interactions REST API with JSON-schema output. Live calls have not been validated without a key.

The prepared example draft is clearly labelled and works without Gemini. AI drafts require human review of all quantities, temperatures, allergens, and safety instructions. This prototype is not a substitute for supervised accessibility testing with the partner. It has no videos, camera recognition, ElevenLabs, or Cloudinary integration yet; narration uses the browser's built-in speech engine.

## Checks

    node --experimental-strip-types --test tests/recipe.test.mjs
    node node_modules/typescript/bin/tsc --noEmit
    npm run build

Tests cover recipe validation, malformed provider responses, quotas, and server-side credential handling using a stubbed provider. Browser automation was unavailable in the authoring environment; visual and interactive QA still needs a manual pass.

## Demo

1. Check off ingredients and choose Let's make this.
2. Start the handwashing timer and try narration.
3. Advance to the chickpea step and tap drain or colander.
4. Complete all six steps.
5. Open For facilitators, then Open example draft. Review and approve it.

## Implementation

React/TypeScript using the Sites Vinext starter, Cloudflare Worker server routes, Zod validation, Lucide icons, and original SVG illustration. Copilot assisted with the initial typed recipe and glossary data; the main implementation and integration were reviewed separately. The hosted Site is private to its owner by default.
