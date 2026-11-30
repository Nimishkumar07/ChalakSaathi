> **Experimental M5.3 branch only — not merged/published.** Optional Sarvam STT/TTS and clarification-context recovery are being reviewed in `feat/sarvam-speech-provider`, based on public release `a6176a1`. Defaults remain keyless browser speech.247backend/84frontend automated passes and two actual TTS HTTP samples do not establish human STT improvement or new physical acceptance. See [secure setup, observations and26-command evaluation](docs/M53_SPEECH_EVALUATION.md). Keep the verified release until developer approval.

# ChalakSaathi — हर सफ़र का साथी

[Public GitHub repository](https://github.com/Nimishkumar07/ChalakSaathi) · Reviewed release `4b60f17` · Keyless Docker public-clone verification passed.

**Speak. Track. Settle.** A voice-first expense prototype for Indian commercial truck drivers and small fleet owners, built for the Scaler × Wispr Flow Build for Bharat hackathon.

Cash spent on fuel, food and repairs is easy to forget between stops; later reconciliation leaves drivers and owners reconstructing a trip from incomplete notes. ChalakSaathi lets a driver record Hindi/Hinglish expenses while **safely parked**, review and correct them, and explicitly confirm a shared trip ledger. It is not intended for use while driving. This is an evaluated prototype, not a deployed fleet service or measured business outcome.

## Run in Docker — no key or .env required

Install Docker with Compose, start its engine, then run from the repository root:

```sh
docker compose up --build
```

On the developer's Windows host the available equivalent is:

```powershell
docker-compose up --build
```

Open **http://localhost:3000**. Startup needs Docker image/npm registry access; no Gemini, Atlas, AWS or paid service account is required. MongoDB uses a named persistent volume. Stop with `docker compose stop` (legacy: `docker-compose stop`). Keep the volume to retain records; do not remove existing project data. Only Nginx is published on port 3000; backend and MongoDB stay inside the Compose network. The default port binds to host interfaces: use only fictional data and appropriate firewall controls. Port conflicts require freeing that port or a separate verification configuration.

## Try driver and linked owner

1. Choose **Driver Demo** explicitly. A fresh fictional workspace has one sample trip, ₹15,000 advance and no confirmed expenses. No real personal/financial data is needed.
2. Use the microphone in a supporting browser and grant permission, or use the editable text fallback. Review recognized words, each category, amount and total. Never confirm an incorrect preview.
3. Use **Open owner in new tab** from the driver view to open the linked owner ledger. Independently creating another demo produces a different workspace. Popup blocking may require allowing this user-initiated action.
4. Add and correct expenses; the owner stays unchanged while they are pending. Explicitly confirm once. The owner automatically refetches persisted totals. Reload retains saved data; disconnected owners refetch on reconnect with fallback polling.

Example: start a fresh workspace for each scenario.

| Say | Expected pending result |
| --- | --- |
| तीन हजार का डीजल भरवाया | Fuel ₹3000 |
| पंचर बनवाने में साढ़े चार सौ लगे | Add maintenance ₹450; total ₹3450 |
| और खाने में दो सौ | Add food ₹200; total ₹3650 |
| नहीं खाना तीन सौ का था | Replace food with ₹300; total ₹3750 |
| हाँ कर दो | Persist one batch; ₹11250 remaining |
| कितना पैसा बचा है | Read the confirmed balance |

The original hero also works: `Diesel 4500, puncture 350 aur khana 200` → ₹5050; `Diesel 4200 tha` → ₹4750; `Haan save kar do` → one batch, ₹10250 remaining. During clarification, an amount-only answer can fill the missing field and another expense can be added without losing the draft. Malformed `430 सौ` or `4.500` requires clarification, never guessed money. Standalone नहीं rejects the active unresolved proposal during clarification, but cancels a complete draft during review; रहने दो cancels the unconfirmed draft.

## Implemented

- Hindi/Hinglish voice capture, Hindi speech playback, typed fallback, preview, correction, clarification and explicit confirmation.
- Seven categories: fuel, toll, food, maintenance, loading, parking and other; common Hindi/English numbers and Devanagari digits.
- Persistent trip advance, confirmed expense history, category/date filters and server-computed balance/settlement estimate. No payment processing.
- Owner overview, trip details and paginated ledger, authenticated Socket.IO notifications, reconnect and polling recovery.
- Durable drafts, revision checks, stable commit IDs, replay protection and uncertain-save recovery.
- Responsive driver/owner layouts and language/voice settings; representative prior browser checks and remaining coverage limits are documented.

## Architecture and stack

```mermaid
flowchart LR
    Driver[Driver browser: speech or text] --> Nginx[Nginx: static React app and same-origin proxy]
    Owner[Linked owner browser] --> Nginx
    Nginx --> API[Express: auth, validation, conversation engine]
    API --> Rules[Deterministic parser]
    API -. optional parsing only .-> Gemini[Gemini API]
    API --> DB[(MongoDB: scoped drafts and confirmed batches)]
    API --> Socket[Authenticated Socket.IO invalidation]
    Socket --> Owner
```

React 19, React Router 6, Vite 6, Tailwind CSS 4, Lucide; Node.js 22, Express 4, Mongoose 8, Zod 4, Socket.IO 4; optional `@google/genai`; Vitest, Testing Library and Supertest; Docker, MongoDB 7 and Nginx. Compatible lockfiles are committed. Category graphics use CSS and textual breakdowns.

The LLM parses only. Backend authorization, strict schemas and monetary grounding control interpretations; deterministic state transitions control confirmation. All money uses integer paise. Atomic batch writes, unique commit IDs and durable revision/replay safeguards prevent duplicate confirmation. Saved status requires actual database persistence. Role/workspace checks protect HTTP and socket reads. Opaque expiring demo tokens are stored in tab sessionStorage and hashed server-side; this is demo authentication, not production onboarding. Request bodies, transcripts, provider timeouts and endpoint/identity budgets are bounded. No application raw-audio storage is implemented. Logs omit auth and transcript bodies.

## Verification and release state

**M5.2 is fully developer-approved.** Recorded agent verification: **215 backend and 64 frontend tests passed, zero failures/skips**, including real MongoDB/Socket.IO; production build and isolated keyless Docker passed. Developer-performed physical acceptance: **5/5 M5.2 checks passed**. Historical M3 8/8 physical and M4 8/8 manual approval are retained. These manual results are separate from automated fixtures; no comprehensive accuracy/noise/cross-device claim follows.

M6 freezes that functional baseline and prepares a local release checkpoint, literal-clone verification and submission materials. See [current release report](docs/walkthrough.md), [test evidence](docs/TESTING.md) and [submission checklist](docs/SUBMISSION.md). Public GitHub publication and unauthenticated public-clone Docker verification passed; video, finished PDF deck and optional hosting remain outstanding. Supplied deadline: **November 30, 2026, 11:59 PM IST**; developer must review and submit.

Production audit: backend zero findings; frontend two moderate React Router package findings. Current constant/backend-owned navigation and client-only rendering avoid the reviewed advisory paths; vulnerable versions remain installed. Both full development trees retain eight findings each, including high/critical development findings. See [security assessment](docs/TESTING.md#security-applicability-and-remaining-limitations) and walkthrough for IDs, scope and mitigations. Do not expose Vite/Vitest/nodemon development servers. No forced major migration was made immediately before release.

## Local development and configuration

Node.js 22 is used in Docker. In `backend` and `frontend` run `npm ci`. For local backend development, copy `.env.example` to `backend/.env`, set `MONGODB_URI` to a reachable local MongoDB and run `npm run dev`; run `npm run dev` in `frontend`. Vite proxies API/socket traffic to backend port 5000. The example contains all supported runtime configuration: `PORT`, `MONGODB_URI`, `NODE_ENV`, `DEMO_MODE`, optional `GEMINI_API_KEY` and `GEMINI_MODEL`. Integration tests additionally use `M2_TEST_MONGODB_URI`.

Keys are backend-only and optional. Compose intentionally does not inject a host `.env` key. A separately approved local override may pass a securely configured replacement key; never paste keys into chat, frontend variables, logs, images or Git. Revoke any chat-exposed key. No live Gemini success is claimed; model availability, pricing and quota must be checked before use. Leave a public demo keyless unless provider budgets and access controls are independently reviewed.

```powershell
# Root: dedicated integration MongoDB, existing volumes retained
docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait
# backend/
$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'
npm test
# frontend/
npm test
npm run build
```

Without the real MongoDB URI, integration tests are skipped: that is not a persistence pass. Neither package has a lint script.

## Browser and dependency limits

Browser SpeechRecognition/webkitSpeechRecognition is browser/provider-dependent and may send audio to the browser provider over a network. Application keyless startup does **not** mean offline recognition. SpeechSynthesis Hindi availability depends on installed OS/browser voices. Microphone capture needs a supporting browser, permission, a microphone, and localhost or HTTPS; use Chrome as the initial evaluation target. Remote plain HTTP generally cannot capture audio. Typed input remains available.

A single wrong but valid recognized amount can still require user correction. Unknown categories and conflicting amounts are never guessed. Drafts expire after 15 idle minutes, demo tokens after 24 hours; save recovery should reuse the same operation. Browser automation restrictions prevented new M5/M6 screenshot evidence; HTTP shells do not prove rendered layouts. Comprehensive responsive, accessibility and cross-device coverage remains incomplete. The single-process in-memory rate limiter/event emitter is not a scale or abuse-resistance guarantee. Settlement is an estimate, not a transfer.

Third-party components include open-source npm packages and MongoDB/Nginx container images; their upstream licenses/terms apply. Browser speech and optional Google Fonts depend on external service availability; fonts have system fallbacks. Optional Gemini has model-specific terms, quotas and potential usage charges. No price, free-tier guarantee, service SLA or Wispr Flow API integration is claimed. Wispr/Scaler identify the hackathon, not the implemented recognition provider. Hosting/domain/video distribution may have separate costs. See [submission disclosures](docs/SUBMISSION.md).

## Project map and next steps

```text
backend/src/       API, authorization, models, voice engine and socket events
backend/tests/     unit and real MongoDB/Socket.IO integration coverage
backend/scripts/   explicit isolated verification helpers
frontend/src/      pages, hooks, speech adapters, contexts and styles
frontend/tests/    simulated UI, speech lifecycle and network regressions
docs/              specs, acceptance history, submission/demo/pitch content
prompts/           historical milestone instructions
docker-compose.yml keyless evaluator stack, host port 3000
```

Product routes: `/driver`, `/driver/expenses`, `/driver/trip`, `/settings`, `/owner`, `/owner/trips`, `/owner/expenses`; authorized trip detail links use server-owned IDs. Diagnostics: `/diagnostics/speech`, `/diagnostics/voice-engine` (non-persisting, rules-only), `/diagnostics/expenses` (can write fictional expenses after explicit confirmation). `/api/v1/health` reports actual MongoDB connectivity.

Future plans, **not implemented**: production identity/onboarding, field pilot, stronger ingress/provider budgets, independently tested dependency upgrades, broader device/accessibility testing, offline speech/PWA, GPS and fleet-scale deployment. No Round 3 development is included. See [three-minute demo script](docs/DEMO_SCRIPT.md) and [pitch content](docs/PITCH_CONTENT.md). Publication, infrastructure changes and hackathon submission require developer review/authorization.
