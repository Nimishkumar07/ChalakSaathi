# 🚛 ChalakSaathi — हर सफ़र का साथी

### Speak. Track. Settle.

**A Hindi/Hinglish voice-first expense assistant for Indian truck drivers and small fleet owners.**

From diesel and punctures to food and tolls, expenses accumulate throughout a truck journey. Remembering every cash payment and reconciling it with the fleet owner can be difficult.

**ChalakSaathi turns natural conversations into an accurate, shared trip-expense ledger.**

Drivers can speak their expenses in Hindi or Hinglish, review recognized amounts, make corrections and explicitly confirm their entries. Fleet owners see the updated financial records automatically.

Built for **Scaler × Wispr Flow — Build for Bharat Hackathon**.

### How It Works

**🎙️ Speak → 🧠 Understand → ✏️ Correct → ✅ Confirm → 📊 Sync**

1. **Speak naturally:** Record one or multiple trip expenses in Hindi/Hinglish.
2. **Review and clarify:** Inspect extracted categories and amounts; correct misunderstandings through conversation.
3. **Confirm explicitly:** Nothing is saved until the driver approves the complete expense batch.
4. **Track instantly:** The owner dashboard updates after confirmed expenses are persisted.

### Example Conversation

**Driver:** तीन हजार का डीजल भरवाया।

**ChalakSaathi:** डीजल ₹3,000।

**Driver:** पंचर बनवाने में साढ़े चार सौ लगे।

**ChalakSaathi:** पंचर ₹450। कुल ₹3,450।

**Driver:** और खाने में दो सौ।

**ChalakSaathi:** खाने ₹200। कुल ₹3,650।

**Driver:** नहीं, खाना तीन सौ का था।

**ChalakSaathi:** खाने ₹300। अब कुल ₹3,750। सेव कर दूँ?

**Driver:** हाँ, कर दो।

**Result:** One confirmed ₹3,750 expense batch, leaving ₹11,250 from the ₹15,000 trip advance. The linked owner dashboard automatically refreshes its confirmed totals.

> **Prototype and safety:** Use ChalakSaathi only while safely parked. The application uses fictional demo data and is not a production fleet-management service.

### Speech options

Start with browser recognition and browser playback, or type any command. Optional **Sarvam STT (saaras:v4)** and **Sarvam TTS (bulbul:v4-flash)** improve the Hindi experience on the developer-tested setup. Enhanced recording requires **manual Stop → review transcript → Send**. Review categories and amounts, then explicitly confirm the pending batch; recognition alone never saves an expense.

Sarvam is opt-in: backend-only credentials, explicit third-party-processing consent, a workspace allowlist and an atomic persistent lifetime reservation budget are required. No private key is needed for evaluator startup. See [secure optional setup](docs/M53_SPEECH_EVALUATION.md).

### Quick Start

No API key or `.env` file required.

```bash
git clone https://github.com/Nimishkumar07/ChalakSaathi.git
cd ChalakSaathi
docker compose up --build
```

On this Windows host, use **docker-compose up --build** instead. No environment file is required.

Open **http://localhost:3000** to explore the driver and linked owner demo.

[Source code](https://github.com/Nimishkumar07/ChalakSaathi) · [Architecture](docs/ARCHITECTURE.md) · [Testing evidence](docs/TESTING.md)

Stop with `docker compose stop` (legacy: `docker-compose stop`). Keep the volume to retain records; do not remove existing project data. Only Nginx is published on port 3000; backend and MongoDB stay inside the Compose network. The default port binds to host interfaces: use only fictional data and appropriate firewall controls. Port conflicts require freeing that port or a separate verification configuration.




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

**M5.3 is the approved final functional baseline.** Release automated baseline: **247 backend and 84 frontend tests passed, zero failures/skips**, including real MongoDB/Socket.IO; production build and isolated keyless Docker passed. Developer-performed M5.3 physical acceptance: **11 PASS, 1 PARTIAL, 0 FAIL**. Sarvam significantly improved the actual tested voice experience; manual recording stop and Send remain known UX limitations. Historical M3 8/8 physical and M4 8/8 manual approval are retained. These manual results are separate from automated fixtures; no comprehensive accuracy/noise/cross-device claim follows.

The final release branch is prepared locally for developer checkpoint approval. The public repository still contains the previously published release until the approved merge/push. M5.4 automatic stopping/submission failed physical acceptance and is excluded; its experimental branch is preserved. See [release report](docs/walkthrough.md), [test evidence](docs/TESTING.md) and [submission checklist](docs/SUBMISSION.md). Deadline: **November 30, 2026, 11:59 PM IST**.

Production audit: backend zero findings; frontend two moderate React Router package findings. Current constant/backend-owned navigation and client-only rendering avoid the reviewed advisory paths; vulnerable versions remain installed. Both full development trees retain eight findings each, including high/critical development findings. See [security assessment](docs/TESTING.md#security-applicability-and-remaining-limitations) and walkthrough for IDs, scope and mitigations. Do not expose Vite/Vitest/nodemon development servers. No forced major migration was made immediately before release.

## Local development and configuration

Node.js 22 is used in Docker. In `backend` and `frontend` run `npm ci`. For local backend development, copy `.env.example` to `backend/.env`, set `MONGODB_URI` to a reachable local MongoDB and run `npm run dev`; run `npm run dev` in `frontend`. Vite proxies API/socket traffic to backend port 5000. The example includes optional Sarvam speech models, consent/allowlist/budget settings and runtime configuration: `PORT`, `MONGODB_URI`, `NODE_ENV`, `DEMO_MODE`, optional `GEMINI_API_KEY` and `GEMINI_MODEL`. Integration tests additionally use `M2_TEST_MONGODB_URI`.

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
