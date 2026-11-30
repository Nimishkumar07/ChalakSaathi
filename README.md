<div align="center">
  <h1>🚛 ChalakSaathi</h1>
  <h3>हर सफ़र का साथी</h3>
  <p><strong>Speak. Track. Settle.</strong></p>
  <p>A Hindi/Hinglish voice-first expense assistant<br>for Indian truck drivers and small fleet owners.</p>
  <p>Built for <strong>Scaler × Wispr Flow — Build for Bharat Hackathon</strong></p>
  <p>
    <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&amp;logoColor=white" alt="React 19">
    <img src="https://img.shields.io/badge/Node.js-22-417E38?logo=nodedotjs&amp;logoColor=white" alt="Node.js 22">
    <img src="https://img.shields.io/badge/Express-4-333333?logo=express&amp;logoColor=white" alt="Express 4">
    <img src="https://img.shields.io/badge/MongoDB-7-47A248?logo=mongodb&amp;logoColor=white" alt="MongoDB 7">
    <img src="https://img.shields.io/badge/Docker-keyless-2496ED?logo=docker&amp;logoColor=white" alt="Keyless Docker startup">
    <img src="https://img.shields.io/badge/M5.3_tests-331_passed-16803D" alt="M5.3 automated tests: 331 passed">
  </p>
  <p>
    <a href="https://frontend-production-1f7f99a8.up.railway.app"><strong>🚀 Live Demo</strong></a>
    &nbsp; · &nbsp;
    <a href="https://www.youtube.com/watch?v=0vb03jKtV2s"><strong>▶ Watch Demo</strong></a>
    &nbsp; · &nbsp;
    <a href="https://github.com/Nimishkumar07/ChalakSaathi"><strong>Source Code</strong></a>
  </p>
</div>

> Use only while **safely parked**. This prototype uses fictional demo data and is not a production fleet-management service.

## Contents

[Why ChalakSaathi?](#why-chalaksaathi) · [Try it](#try-it) · [Screenshots](#screenshots) · [Quick Start](#quick-start) · [Architecture](#architecture) · [Live Deployment](#live-deployment) · [Optional Providers](#optional-providers) · [Verification](#verification) · [Security and Limits](#security-and-limits) · [Development](#development)

## Why ChalakSaathi?

From diesel and punctures to food and tolls, expenses accumulate throughout a truck journey. Remembering every cash payment and reconciling it with the fleet owner can be difficult.

**ChalakSaathi turns spoken expenses into a reviewed, shared trip ledger.** Drivers speak Hindi or Hinglish, inspect recognized amounts, clarify or correct them, and explicitly confirm a complete expense batch. The linked owner dashboard refreshes after the expenses are actually persisted.

**🎙️ Speak → 📝 Review → ✏️ Correct → ✅ Confirm → 📊 Sync**

- Multiple expenses and conversational clarification, correction and cancellation.
- Seven categories: fuel, toll, food, maintenance, loading, parking and other.
- Trip advance, confirmed history, category/date filters and server-computed balance.
- Owner overview, trip details and ledger with authenticated Socket.IO updates and polling fallback.
- Browser speech recognition/playback and typed input; secure optional Sarvam STT/TTS and Gemini interpretation.

### Example conversation

Illustrative wording for a fresh fictional trip with a **₹15,000 advance**; actual replies come from validated server state.

| Driver | Reviewed result |
| --- | --- |
| तीन हजार का डीजल भरवाया। | डीजल ₹3,000। |
| पंचर बनवाने में साढ़े चार सौ लगे। | पंचर ₹450। कुल ₹3,450। |
| और खाने में दो सौ। | खाने ₹200। कुल ₹3,650। |
| नहीं, खाना तीन सौ का था। | खाने ₹300। अब कुल ₹3,750। सेव कर दूँ? |
| हाँ, कर दो। | One confirmed ₹3,750 batch; ₹11,250 remaining. |

The correction **replaces** the previous food amount. Nothing enters the confirmed ledger before explicit confirmation. With Sarvam capture, manually stop recording, review the transcript and press **Send**, including for a spoken confirmation. Recognition alone never saves an expense.

The original regression scenario is also verified: `Diesel 4500, puncture 350 aur khana 200` → ₹5,050; `Diesel 4200 tha` → ₹4,750; `Haan save kar do` → one batch and ₹10,250 remaining.

## Try it

1. Open the [live demo](https://frontend-production-1f7f99a8.up.railway.app) or start locally below. Choose **Driver Demo** to create an isolated fictional workspace.
2. Speak using a supporting browser, or type an expense. Review every category, amount and total; correct misunderstandings before saving.
3. Use **Open owner in new tab** from the driver view to open the linked owner ledger. Starting a separate owner demo creates a different workspace.
4. Confirm deliberately once. Pending expenses leave the owner totals unchanged; confirmed records persist across reloads.

Amount-only replies can resolve an active clarification. Malformed `430 सौ` or `4.500` requires clarification rather than guessed money. During clarification, standalone `नहीं` rejects the active unresolved proposal; when reviewing a complete draft, it cancels that draft. `रहने दो` cancels the unconfirmed draft.

## Screenshots

Genuine application screenshots supplied by the developer on November 30, 2026; reproduced without alteration. Click an image to inspect it at full size. The captured example uses **₹3,000 fuel + ₹200 food = ₹3,200**, distinct from the ₹3,750 conversation above.

| Hindi landing page | Driver home |
| --- | --- |
| [![Hindi landing page with introductory text and a labeled illustrative product preview](docs/screenshots/landing.png)](docs/screenshots/landing.png) | [![Driver home with a ₹15,000 advance, no saved expenses and a microphone control](docs/screenshots/driver-home.png)](docs/screenshots/driver-home.png) |
| The landing page's phone graphic is an interface illustration. | Fresh fictional trip and visible voice-entry control. |

| Pending expense review | Populated owner dashboard |
| --- | --- |
| [![Pending fuel ₹3,000 and food ₹200, totaling ₹3,200, awaiting explicit confirmation](docs/screenshots/pending-expenses.png)](docs/screenshots/pending-expenses.png) | [![Owner dashboard showing one confirmed ₹3,200 batch and ₹11,800 remaining](docs/screenshots/owner-dashboard.png)](docs/screenshots/owner-dashboard.png) |
| The pending list is explicitly excluded from saved totals. | One confirmed batch, two expense items and the matching balance. |

Screenshots show captured UI states; they are not recordings of speech recognition or proof of cross-device compatibility.

## Quick Start

Requires Docker with Compose and internet access to download images and packages. **No API key or `.env` file is required.**

```sh
git clone https://github.com/Nimishkumar07/ChalakSaathi.git
cd ChalakSaathi
docker compose up --build
```

For installations with standalone Compose, including the verified Windows host:

```sh
docker-compose up --build
```

Open **http://localhost:3000**. MongoDB uses a persistent named volume; only the Nginx frontend is published, with backend and database internal to Compose. The default host binding is not loopback-only: use fictional data and appropriate firewall controls. If port 3000 is occupied, use a separate configuration rather than deleting existing data.

Stop with `docker compose stop` or `docker-compose stop`. **Keep the volume** to retain records; do not reset existing databases to repeat a demo.

## Architecture

```mermaid
flowchart TD
    Driver["Driver browser: microphone or typed input"] --> Capture["Browser speech recognition"]
    Driver --> Review["Visible transcript: review and Send"]
    Capture --> Review
    Driver -. "optional recorded audio" .-> SarvamSTT["Backend-authorized Sarvam STT: saaras:v4"]
    SarvamSTT -. "transcript for review" .-> Review
    Review --> Proxy["Nginx: React SPA, API and WebSocket proxy"]
    Proxy --> API["Express: authenticated workspace and conversation engine"]
    API --> Rules["Deterministic rules parser"]
    API -. "optional interpretation only" .-> Gemini["Gemini parser"]
    Rules --> Finance["Server validation, integer paise, corrections and explicit confirmation"]
    Gemini -. "Zod-validated and grounded output" .-> Finance
    Finance --> DB[("MongoDB: scoped drafts and atomic confirmed batches")]
    DB --> Saved["Known persisted batch"]
    Saved --> Socket["Authenticated Socket.IO notification"]
    Socket --> Owner["Linked owner: refetch authoritative REST totals"]
    API --> Reply["Validated assistant response"]
    Reply --> BrowserTTS["Browser speech playback"]
    Reply -. "optional current-response reference" .-> SarvamTTS["Backend-authorized Sarvam TTS: bulbul:v4-flash"]
```

**Stack:** React 19, React Router 6, Vite 6, Tailwind CSS 4 and Lucide; Node.js 22, Express 4, Mongoose 8, Zod 4 and Socket.IO 4; Vitest, Testing Library and Supertest; Docker, Nginx and MongoDB 7. Compatible lockfiles are committed. Optional Gemini uses `@google/genai`.

The model parses only. The backend authorizes, validates, calculates and writes. Amounts use **integer paise**; server-owned revisions, stable commit IDs and a unique batch constraint protect against stale or duplicate confirmation. Saved status requires an actual database write. Read-only queries do not save drafts; settlement is an estimate, not a payment.

## Live Deployment

The [public Railway HTTPS demo](https://frontend-production-1f7f99a8.up.railway.app) serves the approved **M5.3** application checkpoint [`cd9b969`](https://github.com/Nimishkumar07/ChalakSaathi/commit/cd9b969209e29cb1a8dc4dc70ac11b6373ba74a2).

- A public Nginx frontend serves the production React SPA and proxies API and Socket.IO traffic over private networking.
- Express and a fresh MongoDB instance are private; MongoDB has persistent storage. Only the frontend has a public HTTPS domain.
- **Browser recognition and browser playback are the defaults. Sarvam and Gemini are intentionally disabled:** no provider keys and a zero paid-speech budget. Typed input remains available.
- Railway-specific proxy configuration is isolated from the evaluator Docker Compose and frozen application source.

Trial-funded hosting is intended to remain available through **December 2, 2026**, subject to remaining credits and platform availability. The [YouTube demo](https://www.youtube.com/watch?v=0vb03jKtV2s) and keyless local startup provide alternative ways to evaluate the project. No production uptime guarantee is claimed.

## Optional Providers

| Capability | Default and public deployment | Secure optional local mode |
| --- | --- | --- |
| Speech recognition | Browser SpeechRecognition, where supported | Sarvam **saaras:v4**, Hindi/Hinglish; manual Stop, transcript review and Send |
| Speech playback | Browser SpeechSynthesis and installed voices | Sarvam **bulbul:v4-flash**, authorized assistant-response MP3 playback |
| Command interpretation | Deterministic rules | Gemini parsing only; backend validation and grounding still apply |

See [`.env.example`](.env.example), [Sarvam setup and evaluation](docs/M53_SPEECH_EVALUATION.md) and the [isolated override example](docker-compose.sarvam.example.yml). Keys stay **backend-only**, outside Git, frontend bundles and logs. Root Compose does not automatically inject a host `.env` key.

Sarvam requires explicit processing consent, an authorized workspace allowlist and a positive, atomic **persistent lifetime reservation budget**. Restarting, switching tokens or creating workspaces does not replenish it. Reservations conservatively bound usage and are not provider invoices; failures and cancellations can still consume a reservation. STT errors permit browser/typed recovery; TTS provider errors can fall back to browser playback. TTS accepts a current server-validated assistant-response reference, not unrestricted caller-supplied text, and spoken amounts are deterministically formatted from validated state.

Provider availability, terms, quotas and costs apply. Do not enable paid providers on an unrestricted public demo. No live Gemini verification or free-tier guarantee is claimed.

## Verification

These evidence types are deliberately separate:

| Evidence | Actual result and scope |
| --- | --- |
| **Automated M5.3 tests** | **247 backend + 84 frontend = 331 passed**, zero failures/skips. Includes real isolated MongoDB and Socket.IO integration; frontend speech/provider cases use simulations. Production build and clean-clone keyless Docker checks passed. |
| **Developer physical acceptance** | **11 PASS, 1 PARTIAL, 0 FAIL.** Hindi/Hinglish, monetary accuracy, clarification, multiple expenses, correction, TTS naturalness/pronunciation, response speed, persistence and owner synchronization passed. Microphone/playback interaction was partial: manual recording stop and transcript Send remain known UX limitations. |
| **Railway HTTPS API checks** | Anonymous access and SPA route shells, DB health, fresh fictional workspaces, both financial scenarios, no writes before confirmation, owner agreement, WebSocket and polling transports, duplicate prevention and persisted records/replay after actual Mongo/backend restarts passed. **Established WebSocket reconnection across that Railway restart was not verified.** |
| **Developer live browser check** | Developer reported PASS for driver-page rendering, typed input and a short Hindi microphone capture. Browser/device details were not supplied. |
| **Screenshots** | Developer-provided captures above; separate from automated assertions and physical-audio testing. |

Historical M3/M4 acceptance and detailed commands remain in [TESTING.md](docs/TESTING.md) and [walkthrough.md](docs/walkthrough.md). Some historical reports describe earlier release states. The released feature set is M5.3; experimental M5.4 automatic stopping/submission is excluded and its 360 automated tests are **not** counted as release evidence.

No comprehensive speech accuracy, noisy-environment validation, cross-device coverage, adoption, measured productivity gain or production-load guarantee follows from these checks.

## Security and Limits

- **Financial safeguards:** strict Zod validation, no invented missing money/categories, explicit confirmation, atomic expense batches, revision checks, duplicate prevention and uncertain-save recovery. A valid but wrongly recognized amount still requires the driver's review/correction.
- **Demo access:** server-issued expiring opaque tokens, hashed server-side and scoped by role/workspace for HTTP and sockets. This is fictional-data demo authentication, not production identity/onboarding. Drafts expire after 15 idle minutes; tokens after 24 hours. Recover an uncertain save before entering the same expense again.
- **Speech/privacy:** microphone capture requires a supporting browser, permission and localhost or HTTPS. Browser recognition may send audio to its provider over a network; keyless does **not** mean offline speech. Hindi playback depends on available voices. The application does not retain raw audio. Optional Sarvam sends audio/text to that provider after consent; browser/typed fallback remains available.
- **Prototype limits:** single-process rate limits and event delivery, bounded trip overview and incomplete responsive/accessibility/device coverage. No payment processing, offline recognition, background listening or production-readiness claim. Manual recording stop/review/Send is the supported Sarvam workflow.
- **Dependency disclosures:** recorded production audit: backend **0 findings**, frontend **2 moderate React Router findings**. Both full development trees retain **8 findings each**, including high/critical dev-toolchain findings. Reviewed constant/backend-owned navigation and client-only rendering do not use the assessed untrusted-navigation or manual SSR/hydration paths, but vulnerable versions remain installed. See [advisory IDs, affected versions and residual risk](docs/TESTING.md#security-applicability-and-remaining-limitations). Do not expose Vite, Vitest or nodemon development servers; dependency maintenance needs separate testing.
- **External dependencies:** upstream open-source licenses and service terms apply. Browser speech, optional Google Fonts, Sarvam and Gemini depend on external availability; fonts have system fallbacks. Hosting/distribution and optional APIs may incur costs. No Wispr Flow SDK/API integration, service SLA or unlimited free speech is claimed; Scaler/Wispr identify the hackathon.

## Development

Use Node.js 22. Run `npm ci` in both `backend/` and `frontend/`. For local development, copy `.env.example` to `backend/.env`, configure a reachable `MONGODB_URI`, then run `npm run dev` in each package. Vite proxies API and socket requests to backend port 5000. Keep development services private and secrets out of version control.

To repeat the real integration tests, start the dedicated test MongoDB without altering other volumes:

```sh
docker compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait
# Use docker-compose instead if standalone Compose is installed.
```

Set `M2_TEST_MONGODB_URI=mongodb://127.0.0.1:27018` in your shell, then run `npm test -- --maxWorkers=1 --minWorkers=1` from `backend/`. From `frontend/`, run `npm test -- --maxWorkers=1 --minWorkers=1` and `npm run build`. Without the real MongoDB URI, integration cases are skipped; that does not verify persistence. Neither package has a lint script.

[Product brief](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [API contract](docs/API_SPEC.md) · [Testing](docs/TESTING.md) · [Demo script](docs/DEMO_SCRIPT.md) · [Pitch content](docs/PITCH_CONTENT.md) · [Submission checklist](docs/SUBMISSION.md)
