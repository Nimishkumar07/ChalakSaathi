# ChalakSaathi — M1 handover and verification

Verified November 28, 2026 (IST). **M1 implementation and automated checks complete; fresh physical microphone/Hindi playback acceptance remains manual. M2 has not started.** The original M0 walkthrough is retained below as historical evidence.

## 1. Existing implementation audit

Read `AGENTS.md`, every specification in `docs/`, `prompts/02_M1_VOICE_ENGINE.md`, and the existing walkthrough before coding. Inspected the source, lockfiles, routes, hooks, containers and tests. Git contained one checkpoint, `5d529e3` (`WIP: M1 voice intelligence engine implementation`), which includes the whole project; the reported 18-file Antigravity diff is not separately recoverable from this history. At takeover, tracked files were clean and this M0 walkthrough was untracked.

The normalizer, Hindi/Hinglish money parser, Zod schema, rules/Gemini providers, router, in-memory conversation engine, diagnostic routes and speech hooks were all present. Both dependencies were installed and locked. There were already 49 passing backend tests (including six M0 health tests); task markers alone did not establish correctness. M0 speech diagnostic and landing routes were retained.

M1 uses `/api/v1/diagnostics/voice-engine/sessions` and `/diagnostics/voice-engine`; it intentionally does not expose M2 authenticated financial routes or create expense models. The diagnostic route supplies no persistence/query executor. Confirmation returns `persistenceSkipped: true`, retains the draft and never returns `savedBatchId` or a completed/saved state. Balance/history queries identify the intent and truthfully explain that actual financial data arrives in M2.

## 2. Missing or incorrect behavior fixed

- Decimal punctuation was removed before parsing (`12.50` became `1250` rupees). Decimal paise now remain intact.
- Sub-window fallback could silently accept part of an invalid, oversized or unknown monetary phrase. It now requires the whole remaining expression; adjacent unrelated numbers are rejected.
- Hindi `दो` / Hinglish `do` was incorrectly treated as filler, breaking `दो हजार`. Number grammar now rejects ambiguous adjacent values and invalid multiplier sequences.
- Inline corrections previously fell back to the explicitly rejected amount when the replacement was invalid. Only the replacement is eligible; the complex fixture uses 450, never 400 + 450.
- Mixed complete/incomplete expense commands could silently discard missing fields. They now leave the draft unchanged and ask the user to repeat each complete expense. This is the simplest safe P0 deviation from a multi-item clarification queue. Single missing category/amount clarification works.
- Duplicate-category removal was ambiguous, removal recognition was gated on unrelated correction words, and item IDs could collide after remove/add. Removal now requires an unambiguous category; server-generated UUID item IDs remain unique. The server also rejects a model-selected item ID when its category is duplicated or inconsistent.
- Async provider calls could allow simultaneous turns through the same revision check. A per-session queue now serializes parsing and transitions before checking revision.
- Only the most recent request was replayable, and response objects could alias the live draft. Replay stores immutable response snapshots, rejects a reused ID with different text, and preserves up to 100 accepted turns per session; new turns beyond that require reset rather than evicting replay protection.
- Stable commit IDs remain unchanged through corrections and are renewed for a new draft, including a clarified draft after cancellation. Cumulative pending batches are capped at 20 items.
- Diagnostic HTTP input now requires a request ID and nonnegative integer revision and rejects unknown fields. Expired sessions are removed on access and the in-memory store is capped at 1,000 sessions.
- Zod provider objects are strict, nested collections bounded, missing-field context checked, and positive integer paise enforced. Gemini output amounts/categories must also occur in the transcript's supported number/category vocabulary. The model cannot authorize CONFIRM/CANCEL, and cannot override deterministic control commands or known invalid/ambiguous amounts.
- Gemini timeout timers are cleared, and raw SDK exception messages are no longer returned to users. The model remains parsing-only, with no DB imports or operations.
- STT callbacks are detached before abort/replace/unmount. A final result stops capture before submitting; late events cannot feed TTS back into the parser. Mic/reset/send controls are guarded while a turn is running. Lost network responses reuse the same request ID on retry; expired session IDs are discarded. Voice-loading listeners/timers are cleaned up.
- Added accessible labels, narrow-input sizing and the parked-use instruction to M1 diagnostics.
- Docker restart testing exposed Nginx caching the old backend IP: the API returned 502 although the backend was healthy. Docker DNS is now resolved dynamically in both API/socket proxy locations. Restart recovery was rerun successfully.

## 3. Files modified or added in this takeover

| Files | Purpose |
| --- | --- |
| `.gitignore` | Ignore isolated `.verification/` snapshots |
| `backend/src/routes/voiceDiagnostic.js` | Required turn contract, expiry cleanup and capacity bound |
| `backend/src/voice/conversationEngine.js` | Turn serialization, replay snapshots, stable IDs, draft limits, truthful executor error handling |
| `backend/src/voice/parsers/hindiNumberParser.js` | Conservative compound-number grammar |
| `backend/src/voice/providers/rulesProvider.js` | Decimal/number safety, corrections, controls, removal and category grounding vocabulary |
| `backend/src/voice/providers/geminiProvider.js` | Grounding validation, timeout cleanup and generic dependency errors |
| `backend/src/voice/providers/providerRouter.js` | Deterministic control authority and safe fallback |
| `backend/src/voice/schemas/intentSchema.js` | Strict bounded structured output |
| `backend/tests/voiceEngine.test.js` | Required HTTP request IDs; replace an ungrounded mocked-model fixture with explicit category/amount |
| `backend/tests/voiceSafety.test.js` (new) | 30 additional safety/API regressions |
| `frontend/package.json`, `frontend/package-lock.json` | Add compatible Vitest, jsdom and React Testing Library development dependencies |
| `frontend/src/hooks/useSpeechRecognition.js` | STT lifecycle and final-result handoff |
| `frontend/src/hooks/useVoiceSession.js` | Processing guards, retry identity and expired-session recovery |
| `frontend/src/utils/speechSupport.js` | Voice-loading listener/timer cleanup |
| `frontend/src/pages/VoiceEngineDiagnostic.jsx` | Disabled busy controls, accessible labels and parked-use text |
| `frontend/nginx.conf` | Recover backend DNS after container restart |
| `frontend/tests/speech.test.jsx` (new) | Seven automated speech-adapter/hook tests using simulated browser APIs |
| `scripts/verify-m1-api.mjs` (new) | Repeatable HTTP/Nginx smoke check using all eight observed transcripts |
| `docs/walkthrough.md` | This audit, verification evidence and remaining manual checks |

No secrets, real personal data, financial records, deployment, push or submission were added. Existing Docker volumes were not deleted.

## 4. Automated tests and production build

Final commands and results:

| Working directory | Exact command | Result |
| --- | --- | --- |
| `backend` | `npm test` | Exit 0; **79/79 passed**, four files: parsers 32, original engine/API 11, added safety/API 30, M0 health 6 |
| `frontend` | `npm test` | Exit 0; **7/7 passed**, one file, jsdom with simulated Web Speech APIs |
| `frontend` | `npm run build` | Exit 0; Vite 6.4.6, 1,586 modules; JS 287.35 kB / gzip 88.53 kB; local build 3.66 s |
| project root | `node scripts/verify-m1-api.mjs http://localhost:3000` | Exit 0; connected health, 3 routes, all 8 fixtures; no persistence success |
| project root | `node scripts/verify-m1-api.mjs http://localhost:3001` | Exit 0 before and after isolated DB/backend restart; 3 HTML routes and all 8 fixtures pass |
| project root | `git diff --check` | No whitespace errors (Git emits line-ending notices for npm files) |

Coverage includes actual transcript fixtures, exact integer-paise items/totals, Hindi/English digits, common Hindi number words, decimal/invalid/negative/oversized amounts, missing fields, ambiguity, inline/follow-up correction, cancellation, unknown commands, today/category query intent filters, strict schema rejection, missing Gemini key, mocked Gemini success/invalid JSON/schema/error/timeout/ungrounded output, deterministic confirmation authority, stale/concurrent turns, replay/conflicting IDs, draft bounds and expiry. An injected test-only executor verifies confirmation ordering, one invocation for concurrent confirmation, failure/exception draft preservation and stable commit IDs; **this is not evidence of financial DB persistence or commit recovery**.

Frontend tests verify duplicate final results, late-event detachment, replacement/unmount cleanup, timeout/permission/unsupported-browser messages, absent Hindi voice behavior, STT-before-TTS, busy guards, lost-response retry identity, network failures and expired-session recovery. They are not microphone/audio measurements.

During iteration, the original suite passed 49/49. One stale-revision HTTP fixture initially reused the same request ID for different text; it was corrected to use a distinct ID. A mocked Gemini test also needed an explicit amount/category after grounding checks were added. Final results above supersede those intermediate failures. One accidental `npm test` at the project root failed because there is no root package.json; tests were rerun in their correct app directories.

Dependency installation reported **8 frontend audit findings (5 moderate, 1 high, 2 critical)**. No forced/breaking upgrade was applied in M1. Backend Docker production installation reported zero audit findings. These are install-time observations, not a complete security audit.

## 5. Docker and persistence verification

Used standalone **`docker-compose`**, as installed on the host. Initial sandbox access to Docker was denied; verification ran with approved Docker access. `docker-compose config --quiet` succeeded. The main stack was rebuilt using `docker-compose up -d --build`; Mongo remained healthy and its existing persistent volume was retained.

For independent startup verification, copied the current source, lockfiles and Docker build inputs (no `.env`, `.git`, node_modules or existing data) into ignored `.verification/m1-keyless/`. This is a **working-tree source snapshot, not a literal Git clone**, because M1 fixes are uncommitted. The only Compose change was host port `3001:80` instead of `3000:80`. New project `chalaksaathi-m1verify` created its own network and `chalaksaathi-m1verify_mongo-data` volume.

Commands from the project root:

```powershell
docker-compose -p chalaksaathi-m1verify -f .verification/m1-keyless/docker-compose.yml config --quiet
docker-compose -p chalaksaathi-m1verify -f .verification/m1-keyless/docker-compose.yml up -d --build
node scripts/verify-m1-api.mjs http://localhost:3001
docker-compose -p chalaksaathi-m1verify -f .verification/m1-keyless/docker-compose.yml restart mongo backend
node scripts/verify-m1-api.mjs http://localhost:3001
docker-compose -p chalaksaathi-m1verify -f .verification/m1-keyless/docker-compose.yml exec -T frontend nginx -t
```

All final commands exited 0. Nginx configuration validation passed. Both image builds used `npm ci` from lockfiles; frontend multi-stage production builds succeeded. The isolated backend reported `geminiConfigured: false`, `DEMO_MODE=true`, and live DB connectivity. Before any infrastructure probe, `db.getCollectionNames()` returned `[]` after all diagnostic confirmations, proving those requests made no MongoDB collection/expense writes.

A synthetic marker was then upserted only into isolated `m1_startup_probe`:

```powershell
docker-compose -p chalaksaathi-m1verify -f .verification/m1-keyless/docker-compose.yml exec -T mongo mongosh --quiet chalaksaathi --eval 'db.m1_startup_probe.updateOne({probeId:1},{ $set: {kind:"infrastructure-only"}},{upsert:true})'
docker-compose -p chalaksaathi-m1verify -f .verification/m1-keyless/docker-compose.yml exec -T mongo mongosh --quiet chalaksaathi --eval 'JSON.stringify({markerCount:db.m1_startup_probe.countDocuments({probeId:1}),collections:db.getCollectionNames()})'
```

After restart the result was `{"markerCount":1,"collections":["m1_startup_probe"]}`. This proves Docker volume persistence only; no expense persistence was implemented. The first restart exposed the cached-IP 502 described above; after the DNS fix, the complete smoke check passed on both sides of another restart. In-memory M1 sessions intentionally do not survive a backend restart.

No `down -v`, volume deletion, database cleanup or existing-project data deletion was performed. The isolated marker/volume and source snapshot are retained for review. After the final smoke pass, `docker-compose -p chalaksaathi-m1verify -f .verification/m1-keyless/docker-compose.yml stop` stopped only the verification containers (exit 0). The main stack remains running on port 3000 for manual checks.

## 6. Diagnostic UI verification and manual instructions

Observed the real page in **Windows Google Chrome**, served by Nginx at `http://localhost:3000/diagnostics/voice-engine`. Browser-extension automation was unavailable, so native Chrome UI automation was used. Turned off Auto-speak, clicked fixture 3, and observed rules provider, revision 1 and draft fuel 300000 / maintenance 45000 / food 20000, total **365000 paise**. Fixture 4 updated fuel to 420000, retaining other items, total **485000 paise**. Fixture 5 displayed the Hindi diagnostic message that database saving is inactive; draft/state stayed pending. The page visibly rendered the parked-use and non-persistence notices. No physical microphone input or audio playback was claimed.

Next manual acceptance checks:

1. Open Chrome at `http://localhost:3000/diagnostics/speech` to recheck M0, then `/diagnostics/voice-engine` for M1. Use only when safely parked. Record Chrome version, Windows/Android device, language and actual outcomes.
2. Enable Auto-speak, select Hindi and grant microphone permission yourself. Speak all eight observed fixtures. Reset between independent additions so drafts do not accumulate unintentionally.
3. For fixture 3, verify fuel ₹3000, maintenance ₹450, food ₹200 and total ₹3650. Say `नहीं डीजल 4200 था`: total should be ₹4850. Say `हां सेव कर दो`: response must explicitly explain that M1 saving is disabled, with the draft retained.
4. Separately say `डीजल`, then `डेढ़ हजार रुपए`: expect fuel ₹1500. Reset; say `₹2500`, then `खाना`: expect food ₹2500. Say cancel: draft disappears.
5. Speak the hero draft `Diesel 4500, puncture 350 aur khana 200`, then `Diesel 4200 tha`: pending totals ₹5050 then ₹4750. M1 confirmation is unsaved and balance is unavailable; the persistent ₹10250 balance acceptance belongs to M2.
6. Verify actual Hindi TTS output/voice availability, that the microphone stops before TTS, and that another tap is required for the next turn. No automatic listening restart is implemented.
7. Test permission denial, silence/timeout, no microphone, unsupported browser, offline/network failure, cancelling/restarting, and rapid repeated taps. On a lost response, retry the same text to reuse its request ID.
8. Check 320/360/390/412px and Android if available, noisy/quiet conditions and accents. These mobile/audio checks were not performed by the agent.

## 7. Limitations and M1 acceptance status

| Criterion | Status | Evidence / limit |
| --- | --- | --- |
| Preserve M0 foundation and speech diagnostic | PASS for automated/HTTP checks | Six health tests; landing and both SPA diagnostic routes served |
| Keyless deterministic supported transcripts | PASS | Eight fixtures in tests and real container HTTP smoke check |
| Complex correction = 365000 paise | PASS | Unit, API, Docker/Nginx and Chrome UI evidence |
| Integer paise, strict provider validation, server totals | PASS | Parser/schema/conversation regressions; Gemini grounding checks |
| Clarification, correction, ambiguity, cancellation | PASS with documented scope | Single missing field supported; incomplete multi-item utterance asks for complete separate entries |
| Optional Gemini success/failure/timeout behavior | PASS with mocked API | No live Gemini call/key used; vocabulary intentionally conservative |
| Concurrent/replayed diagnostic turns and revisions | PASS in one process | Queued transitions, immutable replay, required request contract; persistent CAS belongs to M2 |
| No saved claim/no expense write in diagnostics | PASS | `persistenceSkipped`, no saved batch ID, empty isolated DB after confirmation |
| Frontend production build and adapter tests | PASS | Seven tests; local and Docker Vite builds |
| Keyless Docker startup, Nginx and restart recovery | PASS | Independent source snapshot + separate volume; health/smoke and marker survive restart |
| Real STT/TTS adapter functionality on physical device | MANUAL ACCEPTANCE PENDING | User supplied actual M0 transcripts; no new mic/playback test was fabricated |
| Expense persistence, tenant/role authorization, durable idempotency and commit recovery | M2, NOT IMPLEMENTED | Diagnostic sessions are local, in-memory, opaque-ID capabilities; no auth, financial writer, real balance or ledger |

Rules support a finite vocabulary of common Hindi/Hinglish numbers and category synonyms; unsupported language requests clarification. Gemini is optional and must use that explicit vocabulary for category/amount grounding; its response deadline does not guarantee an underlying network request is cancelled. English STT can be selected, but server responses remain Hindi in M1. No permanent raw audio recording was added. Session TTL is 15 minutes, capacity is 1,000 sessions and 100 accepted turns/session; reset starts a new session. Multi-process session coordination, durable replay, authorization, financial commit recovery, actual date-range aggregation and owner synchronization remain M2/later work.

**Stop at M1. User approval is required before starting M2.** No deploy, publish, push, commit or submission was performed.

---

# ChalakSaathi — Milestone M0 (Foundation) Walkthrough

## 1. Implementation Summary

Milestone M0 establishes the runnable full-stack foundation for **ChalakSaathi** without business logic, authentication, or external API key requirements:

- **Backend (Express + Mongoose + ES Modules):** Separated app initialization (`app.js`) from server startup (`server.js`), configured environment defaults (`config/index.js`), MongoDB connection/disconnect lifecycle (`utils/db.js`), centralized 404/error handling (`middleware/errorHandler.js`), and `GET /api/v1/health` reporting live Mongoose connection state (`200` connected, `503` disconnected).
- **Frontend (React 19 + Vite + Tailwind CSS v4):** Configured CSS-first brand theme tokens (`#101F2C` Midnight Navy, `#F59E0B` Highway Amber, `#16A34A` Success Green, `#F8FAFC` Off White), a minimal landing page (`/`), and a functional browser speech diagnostic page (`/diagnostics/speech`) using native `SpeechRecognition`/`webkitSpeechRecognition` and `SpeechSynthesis`.
- **Docker & Nginx:** Three-service `docker-compose.yml` (`mongo:7` with persistent `mongo-data` volume and `mongosh` healthcheck, `backend` on internal port 5000, `frontend` served by Nginx on host port `3000:80` with `/api/` and `/socket.io/` proxying and SPA fallback).

---

## 2. Files Created and Modified

### Root & Infrastructure
- `d:\ChalakSaathi\.gitignore`
- `d:\ChalakSaathi\.env.example`
- `d:\ChalakSaathi\docker-compose.yml`

### Backend (`d:\ChalakSaathi\backend\`)
- `package.json` & `package-lock.json`
- `Dockerfile` & `.dockerignore`
- `src/config/index.js` — Environment configuration with keyless defaults
- `src/utils/db.js` — Mongoose `connectDB()` and `disconnectDB()`
- `src/middleware/errorHandler.js` — `notFoundHandler` and `errorHandler`
- `src/routes/health.js` — `GET /api/v1/health`
- `src/app.js` — Express app setup (`trust proxy`, Helmet, CORS, JSON parser, Morgan, rate limiter, routes, error handlers)
- `src/server.js` — DB connect, HTTP listen, graceful `SIGTERM`/`SIGINT` shutdown
- `tests/health.test.js` — Vitest + Supertest integration tests (6 tests)

### Frontend (`d:\ChalakSaathi\frontend\`)
- `package.json` & `package-lock.json`
- `Dockerfile` & `.dockerignore`
- `nginx.conf` — Reverse proxy for `/api/` & `/socket.io/`, SPA `try_files` fallback
- `vite.config.js` — React + `@tailwindcss/vite` + dev proxy
- `index.html` — Inter & Noto Sans Devanagari fonts, title
- `src/index.css` — Tailwind v4 `@theme` brand tokens and diagnostic button utilities
- `src/main.jsx` — React 19 entry
- `src/App.jsx` — `BrowserRouter` routes for `/` and `/diagnostics/speech`
- `src/utils/speechSupport.js` — STT/TTS feature detection, async voice loading, Hindi voice filter, STT error mapping
- `src/pages/LandingPage.jsx` — Branded hero, 3-step overview, disabled M2/M4 demo placeholders, link to `/diagnostics/speech`
- `src/pages/SpeechDiagnostic.jsx` — Real STT & TTS diagnostic UI with all 8 sample commands

*(No existing `docs/` or `prompts/` files were modified.)*

---

## 3. Final Dependency Versions

### Backend (`backend/package.json`)
| Package | Version Range | Role |
|---------|--------------|------|
| `express` | `^4.21.2` | HTTP server & routing |
| `mongoose` | `^8.9.5` | MongoDB ODM |
| `cors` | `^2.8.5` | Cross-origin headers |
| `helmet` | `^8.0.0` | Security headers |
| `express-rate-limit` | `^7.5.0` | Request rate limiting |
| `dotenv` | `^16.4.7` | Optional `.env` loading |
| `morgan` | `^1.10.0` | HTTP request logging |
| `vitest` (dev) | `^2.1.8` | Test runner |
| `supertest` (dev) | `^7.0.0` | HTTP assertions |
| `nodemon` (dev) | `^3.1.9` | Dev auto-reload |

### Frontend (`frontend/package.json`)
| Package | Version Range | Role |
|---------|--------------|------|
| `react` | `^19.0.0` | UI library |
| `react-dom` | `^19.0.0` | DOM renderer |
| `react-router-dom` | `^6.28.0` | Client-side routing |
| `lucide-react` | `^0.460.0` | Icons |
| `tailwindcss` (dev) | `^4.0.0` | CSS framework |
| `@tailwindcss/vite` (dev) | `^4.0.0` | Tailwind v4 Vite plugin |
| `@vitejs/plugin-react` (dev) | `^4.3.4` | React Fast Refresh |
| `vite` (dev) | `^6.0.0` | Bundler |

---

## 4. Architectural Decisions

1. **Nginx Reverse Proxy + Express `trust proxy`:** During Docker verification, `express-rate-limit` logged `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` because Nginx sets `X-Forwarded-For`. Added `app.set('trust proxy', 1)` in `backend/src/app.js` so rate limiting accurately identifies client IPs behind the single Nginx hop without errors.
2. **Tailwind v4 CSS-First Theme:** Used `@tailwindcss/vite` with `@theme` tokens in `src/index.css` instead of `tailwind.config.js`.
3. **Docker Compose Command Forms:** The current Windows environment has standalone `docker-compose` (v5.1.1) rather than the `docker compose` CLI subcommand. All Compose files follow standard v2/v3+ `services:` syntax compatible with both `docker compose up --build` and `docker-compose up --build`.
4. **Feedback-Safe Speech Pipeline:** `SpeechDiagnostic.jsx` explicitly stops active `SpeechRecognition` before starting `SpeechSynthesis` and cancels active `SpeechSynthesis` before starting `SpeechRecognition`. If no `hi-*` voice is present in `speechSynthesis.getVoices()`, a warning banner is displayed rather than silently pretending Hindi TTS works.

---

## 5. Commands Executed

| Purpose | Command | Outcome |
|---------|---------|---------|
| Lockfile generation | `cd d:\ChalakSaathi\backend && npm install` | Exit 0 (194 packages) |
| Lockfile generation | `cd d:\ChalakSaathi\frontend && npm install` | Exit 0 (83 packages) |
| Backend tests | `cd d:\ChalakSaathi\backend && npx vitest run` | Exit 0 (6/6 passed) |
| Frontend prod build | `cd d:\ChalakSaathi\frontend && npx vite build` | Exit 0 (dist built in 2.30s) |
| Compose validation | `docker-compose config --quiet` | Exit 0 (`CONFIG_OK`) |
| Docker image build | `docker-compose build` | Exit 0 (backend & frontend built) |
| Stack startup | `docker-compose up -d` | Exit 0 (mongo healthy, backend & frontend up) |
| Backend rebuild after `trust proxy` fix | `docker-compose up -d --build backend` | Exit 0 |
| Health check via Nginx | `Invoke-WebRequest -Uri "http://localhost:3000/api/v1/health" -UseBasicParsing` | HTTP 200 `{"success":true,"status":"ok","db":"connected",...}` |
| Landing & SPA route check | `Invoke-WebRequest` on `/` and `/diagnostics/speech` | Both HTTP 200 with `#root` HTML |
| Container log check | `docker-compose logs --tail=15 backend` | Clean startup & 200 log, no errors |
| Keyless & Git check | `Test-Path .env` & `git status --short` | `.env` does not exist (`False`); only project files untracked |

---

## 6. Actual Test Results

### Backend (`npx vitest run`)
- **Test file:** `tests/health.test.js` — **6 passed, 0 failed** (47ms test execution, 2.22s total)
  - `GET /api/v1/health` returns `200` with `status: "ok"` and `db: "connected"` when `readyState === 1`
  - `GET /api/v1/health` returns `503` with `status: "degraded"` and `db: "disconnected"` when `readyState === 0`
  - Returns required JSON shape (`success`, `status`, `db`, `timestamp`)
  - Returns valid ISO-8601 `timestamp`
  - Returns `404` JSON `{success: false, error: {code: "NOT_FOUND", ...}}` for unknown routes (`/api/v1/nonexistent` and `/`)

### Frontend (`npx vite build`)
- `1581 modules transformed`, `dist/index.html` (0.88 kB), `dist/assets/index-BLGIHxPL.css` (22.55 kB), `dist/assets/index-CxDTUVNK.js` (268.74 kB).

---

## 7. Known Issues and Limitations

1. **Microphone / Browser Speech Tests Require Manual Execution:** The agent environment cannot access a physical microphone or Chrome audio output, so live Hindi STT recognition accuracy and Hindi TTS voice playback on `/diagnostics/speech` remain unverified until manually tested in Chrome.
2. **Docker CLI Syntax on Host:** `docker compose` returns `docker: unknown command: docker compose` on this machine; `docker-compose` (v5.1.1) works.
3. **Browser Compatibility:** `SpeechRecognition` is supported in Chromium-based browsers (Chrome Desktop/Android) and requires `localhost` or HTTPS.

---

## 8. Manual Speech Diagnostic Testing Instructions

1. Open **Google Chrome** and navigate to `http://localhost:3000/diagnostics/speech`.
2. Check the three status cards at the top (**Speech Recognition**, **Speech Synthesis**, **Hindi TTS Voice**).
3. Select **हिन्दी (Hindi)** (`hi-IN`) in the language dropdown, click **Start Listening**, and grant microphone permission when prompted.
4. Speak each of the 8 sample commands listed on the page:
   1. `डीजल में तीन हजार रुपये लगे।`
   2. `Diesel mein 4500 aur puncture mein 350 lage.`
   3. `डीजल में तीन हजार, पंचर में चार सौ, नहीं साढ़े चार सौ और खाना में दो सौ रुपये लगे।`
   4. `Nahi, diesel 4200 tha.`
   5. `Haan, save kar do.`
   6. `Kitna paisa bacha hai?`
   7. `डेढ़ हजार रुपये।`
   8. `पच्चीस सौ रुपये।`
5. Observe interim/final transcripts, confidence percentage, and duration. Note how Chrome transcribes Hindi number words (`डेढ़ हजार`, `पच्चीस सौ`) and Hinglish mixes — this directly informs the M1 parser rules.
6. Tap any sample command to populate the TTS input, click **Speak**, and verify:
   - Audio plays (if a Hindi voice is available) or the missing-Hindi-voice warning is shown clearly.
   - If STT was listening, clicking **Speak** stops the microphone automatically.
7. Test **Stop Listening**, **Clear**, and **English (India)** (`en-IN`) mode.

---

## 9. M0 Acceptance Criteria Status

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Fresh keyless startup without `.env` | **PASS** | `Test-Path .env` is `False`; `docker-compose up -d` started cleanly |
| Three-service Docker Compose (`mongo:7`, `backend`, `frontend`) | **PASS** | `docker-compose ps` shows `mongo` (healthy), `backend`, `frontend` (`0.0.0.0:3000->80`) |
| `GET /api/v1/health` reflects DB connectivity via Nginx | **PASS** | `http://localhost:3000/api/v1/health` returned `200` `{"success":true,"status":"ok","db":"connected",...}`; 503 unit-tested |
| Frontend available at `http://localhost:3000` | **PASS** | HTTP 200 returned for `/` |
| Direct navigation to `/diagnostics/speech` (Nginx SPA routing) | **PASS** | HTTP 200 with React `#root` returned for `/diagnostics/speech` |
| Backend unit/integration tests pass | **PASS** | `npx vitest run`: 6/6 passed |
| Frontend production build succeeds | **PASS** | `npx vite build`: succeeded |
| Container logs free of errors | **PASS** | `docker-compose logs` clean after `trust proxy` fix |
| `package-lock.json` generated for both apps | **PASS** | Both lockfiles present and used by `npm ci` in Dockerfiles |
| Live Hindi STT/TTS browser verification | **MANUAL TEST REQUIRED** | Agent has no mic/audio access; instructions provided in Section 8 |

---

## 10. Recommended Next Steps

1. Run the manual speech diagnostic checklist in Chrome at `http://localhost:3000/diagnostics/speech` and note any STT quirks with Hindi number words or Hinglish.
2. Once verified and approved, provide the **M1 (Voice Engine)** prompt to begin implementing the voice adapters, rule-based/Gemini parsers, and server-side conversation state machine.
