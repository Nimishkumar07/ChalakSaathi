# Final M5.3 release verification — November 30, 2026 (IST)

Release branch: **release/m53-final**, functional source exactly **2b06be848a3aff8d23c839cc7f41d3282159c3c6**. Documentation candidate d0eddc3 was literally cloned locally; the final evidence update changes documentation only. M5.4 8d98ab6 is retained on **experimental/m54-natural-voice**, excluded from release ancestry. Main/public release remains a6176a1 pending developer checkpoint approval. No force push/history rewrite, functional change, dependency upgrade or public publication occurred. Developer README improvements are incorporated into the release README; the original uncommitted main-worktree README remains untouched.

## Actual agent-executed release checks

| Check | Command / observed result |
| --- | --- |
| Dependency installation | npm ci in each release package; passed, lockfiles unchanged |
| Backend complete suite | M2_TEST_MONGODB_URI=mongodb://127.0.0.1:27018; npm test -- --maxWorkers=1 --minWorkers=1: **247 passed, 0 failed/skipped, 11 files, 51.97 s** |
| Frontend complete suite | npm test -- --maxWorkers=1 --minWorkers=1: **84 passed, 0 failed/skipped, 6 files, 73.71 s** |
| Production build | npm run build: **PASS**, 1644 modules, 11.08 s; JS437.96 kB/gzip132.31, CSS60.02 kB/gzip12.45 |
| Private restored image build | M5.3 source, production frontend build passed in5.10 s; no old M5.4 image used |
| Clean source clone | git clone --no-hardlinks --single-branch --branch release/m53-final D:/ChalakSaathi .verification/m53-final-clone; no .env, dependencies or dist copied into clone |
| Keyless Docker | docker-compose -p chalaksaathi-m53-final-clone -f .verification/m53-final/docker-compose.keyless.yml up -d --build: **PASS**; isolated loopback3012, own retained Mongo volume; overlay only changes contexts/host binding |
| Runtime defaults | actual config browser/browser, Sarvam/Gemini keys absent, paid budget0; authenticated speech/config browser/browser; nginx -t passed; health DB connected |
| Missing-key boundary | actual authenticated POST speech/transcribe returns503 SPEECH_DISABLED before provider work; no paid call |
| Actual financial API verification | ignored helper node backend/.verification/verify-final-api.mjs prepare http://localhost:3012: **PASS**; original505000→475000 paise, confirmed balance1025000; multi-capture300000→345000→365000→375000, confirmed balance1125000; one batch per scenario |
| Financial and owner safeguards | no owner totals/write/event before explicit confirmation; actual linked-owner REST/WebSocket agreement, polling transport,0 foreign events; duplicate confirmation reuses same batch;20 queries no unexpected429 |
| Restart | helper restart-watch; docker-compose ... restart mongo backend; helper resume: **PASS**; established socket reconnected, both heroes retained, duplicate replay unchanged, partial320000 draft/category recovered to365000 then cancelled without changing confirmed375000 |
| Browser fallback | existing speech/enhancedSpeech automated simulations cover browser providers, all four STT/TTS combinations, missing config, provider errors, review, cancellation, playback cleanup; physical acceptance separately reported below |
| Source equivalence | all70 application source files equal M5.3 and clean clone; package manifests/lockfiles/root Compose unchanged from2b06be8 |
| Bounded credential/artifact check |134candidate files,299reachable blobs and4served JS/CSS assets:0supported credential-pattern/exact local-key/known verification-token matches;0prohibited env/dependency/build artifacts. Not a comprehensive security certification |
| Whitespace | git diff --check passed; normal Windows line-ending warnings only |

These are release M5.3 **331 automated cases**, not M5.4's360. Real Mongo financial integration29 and Socket.IO integration11 are included. Provider HTTP/audio lifecycle mocks are not physical recognition tests. No new paid STT/TTS/live Gemini call or rendered screenshot was performed. Prior browser-access restrictions remain respected. Production dependency disclosures remain unchanged: backend0, frontend2moderate React Router findings; full development trees8findings each. See the retained advisory identifiers/applicability sections; no dependency upgrade or new audit result is implied.

## Private restore and compatibility evidence

The private candidate remains **http://localhost:3010** on the SAME chalaksaathi-m53-keyless project/Mongo volume. Schemas, indexes, financial payloads, confirmation recovery and expense storage are unchanged between2b06be8 and8d98ab6; no migration is required. Before/after full-document SHA256 digests matched for all existing workspaces(10),users(20),vehicles(10),trips(10),expense batches(10) and the lifetime usage record(1). No in-flight committing sessions existed. Existing browser auth identities were not rotated; verification creates only a separate normal scoped auth session. No volume reset or record cleanup occurred. Existing voice-session records remain; ordinary expiry/TTL behavior is unchanged.

M5.4's extra automatic submission field is rejected by M5.3's strict API schema; its hashed automatic replay cannot be promoted to a new explicit replay. Reload the driver and owner tabs to load M5.3 assets; do not keep using a stale M5.4 tab. Existing explicit replay/commit compatibility is retained. If a stale experimental request reports conflict, recover/read the session and ledger first; do not resend a confirmation with a new ID just to bypass a conflict. No automatic pending draft is saved by restoring the runtime.

Authenticated private config reports Sarvam/Sarvam; the existing backend-only key is present, Gemini off, same single authorized workspace. Settings retain saaras:v4/hi-IN/transcribe and bulbul:v4-flash/hi-IN/aayan_hi_conversational/pace0.95. **Lifetime cap3000 paise (₹30), reserved2602 paise (₹26.02), remaining398 paise (₹3.98)**. No reset/increase or new paid agent call. Authorized workspace ledger at verification:6batches,total1125000paise,balance375000paise, unchanged by restoration. Reservation totals are conservative safeguards, not a vendor invoice. Browser/typed fallback remains usable if budget is exhausted. Private settings/keys/counters are not included in public defaults.

## Evaluator startup and publication plan

After the approved publication, clone the public repository and run **docker-compose up --build** on this host (docker compose up --build where supported); open localhost:3000. No .env/API key is required. Browser STT/TTS and typed input are evaluator defaults. Use fictional data and preserve Docker volumes. Enhanced Sarvam requires separately secured opt-in backend configuration; review every recognized transcript, manual Send and then explicit financial confirmation.

The complete reviewed release diff is main...release/m53-final; the changes after2b06be8 are documentation only. Main is an ancestor, so the intended integration is a fast-forward of release/m53-final after developer approval, retaining all M5.3/milestone history and excluding M5.4. Reconcile the preserved user README edit before switching/updating the dirty main worktree; its product text is already integrated here. Then push the approved main checkpoint normally, verify the unauthenticated public commit/clone and update submission URLs/assets as needed. No push, merge into main, public deployment or submission was performed in this task. Final commit is reported in the handoff rather than self-referenced inside its own tree.

Release limits remain manual recording Stop/Send, browser/voice availability, optional paid budget/provider dependence, finite deterministic parsing, prototype demo identity and single-process infrastructure. No automatic stopping/submission, streaming speech, comprehensive speech/noise/cross-device accuracy or live Gemini claim. Video/PDF/final dashboard submission remain developer actions. M5.3 functional acceptance is already supplied; await approval of this exact final release checkpoint before publication.

---

## Final release decision — November 30, 2026 (IST)

**M5.3 checkpoint 2b06be8 is approved as the final functional baseline.** The current release branch is release/m53-final. M5.4 checkpoint 8d98ab6 is NOT approved and is preserved unchanged on experimental/m54-natural-voice; no history rewrite or force push. The previously published main remains unchanged pending checkpoint approval. Historical reports below remain historical.

Developer-performed M5.3 physical acceptance: **11 PASS / 1 PARTIAL / 0 FAIL**. Natural Hindi, Hinglish, monetary accuracy, clarification recovery, multiple expenses, correction, TTS naturalness, amount pronunciation, response speed, financial persistence and owner synchronization passed. Microphone/playback interaction was PARTIAL: manual recording stop and transcript Send are still required. Sarvam significantly improved the actual experience on the developer-tested setup; no comprehensive accuracy, noisy-environment, cross-device or measured latency claim follows. Browser/device details were not supplied.

Developer-performed M5.4 results, excluded from release:

| Check | Result |
| --- | --- |
| Automatic end-of-speech detection | FAIL |
| Automatic submission without Send | FAIL |
| Natural pauses without clipping | PARTIAL |
| Correction and clarification accuracy | PARTIAL |
| Spoken confirmation does not save | PASS |
| Explicit confirmation and owner synchronization | PASS |
| Silent capture and microphone cleanup | PARTIAL |
| Playback interruption | NOT TESTED |
| Cancellation and stale response prevention | NOT TESTED |

M5.4 was worse overall according to the developer. Its 255 backend +105 frontend (360 total) automated cases are experimental evidence only, **not M5.3 release evidence**. No automatic end-of-speech, automatic Sarvam transcript submission, Natural mode preference or streaming voice feature is released. No further feature development is authorized here.

---

# Testing and acceptance
Automated: Hindi/English digits, common number words, multiple expenses, inline and follow-up correction, missing amount/category, ambiguity, cancel, invalid/negative amounts, unknown command, query totals, date filters, schema rejection, missing Gemini key, provider timeout, stale revision, duplicate/concurrent confirmation, DB failure and commit recovery, tenant/role isolation, unauthorized sockets, persistence. Test rule-only path and mock Gemini only in automated tests. Hero scenario: 5050 pending -> 4750 corrected -> exactly one batch -> 10250 balance with 15000 advance. Verify no write before confirmation.
Manual: actual Chrome microphone and Hindi TTS, Android if available, background noise and accents, permission denial, no speech, unsupported browser, offline, mic stops during TTS, retry, mobile widths, owner sync. Record browser/device and actual results; never claim unperformed tests passed.
Docker: fresh clone in disposable directory, no .env, docker compose up --build, open localhost:3000, health, keyless supported voice commands, restart and verify persistence. Never delete existing volumes; down -v only on explicitly disposable test project. Check secrets and logs. Submission: public repo, video <=180s public/unlisted, PDF <=30 pages <=10MB searchable text, optional HTTPS deployment. No fabricated metrics or links.


## M2 reproducible checks
Use `docker-compose` on this host. Keep the main database unchanged; the integration suite creates a new `chalaksaathi_m2_test_<uuid>` database on a dedicated MongoDB service and retains its synthetic records for inspection.

```powershell
# Project root: isolated real MongoDB, loopback-only test port 27018
docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait
# backend directory: default wrapper enables the real DB suite
npm run test:integration
# backend directory: all unit + integration tests together
$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'
npm test
# frontend directory
npm test
npm run build
```

Without `M2_TEST_MONGODB_URI`, plain backend `npm test` explicitly skips the financial integration file; do not report that as persistence verification. The dedicated wrapper fails if its DB is unavailable instead of silently substituting mocks. No test drops databases or deletes main records/volumes. Stop the dedicated test service with `docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml stop` when finished; retain its volume.

`node scripts/verify-m2-api.mjs prepare <origin>` verifies the actual Nginx/auth/financial hero and a separate complex-fixture workspace, then retains ignored ephemeral demo credentials in `.verification/m2-api-state.json`. Restart only that verification stack's backend/Mongo, then run `node scripts/verify-m2-api.mjs resume <origin>`. It checks persistent balance, one batch, durable replay/draft, owner agreement and cancellation with no write. Never commit the ignored credentials. See walkthrough for the exact isolated snapshot/build commands and observed results.

## M3 driver UI checks
The same commands above now run 114 backend tests (including 21 real MongoDB tests) and 31 frontend tests (12 preserved speech tests and 19 product UI cases). `frontend/tests/product.test.jsx` labels its HTTP and speech fixtures as simulated; it does not prove physical microphone capture or real persistence. Production Chrome typed acceptance, Docker/restart checks, responsive observations and device/audio instructions are recorded in the M3 section of `walkthrough.md`. New driver routes: `/driver`, `/driver/expenses`, `/driver/trip`, `/settings`; temporary owner verification: `/owner`. Do not create a fresh workspace merely to recover a lost confirmation response.

## M3 physical voice acceptance — developer-performed

On November 28, 2026, the project developer reported **8/8 actual physical voice acceptance checks passed** and **fully approved M3**. These are user-performed manual results, separate from the agent-executed 114 backend / 31 frontend automated tests and typed production-browser verification. The agent did not execute or independently observe these physical checks. Browser/device details were not supplied in this acceptance update.

| Physical manual check | Developer-reported result |
| --- | --- |
| Hindi playback | PASS |
| Microphone capture | PASS |
| Multiple expenses | PASS |
| Voice correction | PASS |
| Voice confirmation | PASS |
| Balance query | PASS |
| Voice cancellation | PASS |
| Audio feedback prevention | PASS |

This acceptance covers these eight checks only. It does not establish comprehensive speech accuracy, noisy-environment validation, cross-device compatibility or live Gemini verification. Historical reports of tests not run by the agent remain unchanged below. The developer authorized progression to M4.


## M4 reproducible verification

Preserve M3's developer-performed 8/8 manual voice acceptance above. M4 automated checks are separate: 123 backend tests (114 baseline plus 9 actual Socket.IO/MongoDB cases) and 47 frontend tests (31 baseline plus 16 simulated owner cases). Frontend fixtures do not prove physical audio or actual persistence. The existing owner-role baseline assertion now expects the finished Fleet overview heading instead of the removed temporary-M4 notice; its workspace/authorization checks remain.

Run the same dedicated MongoDB startup and backend/frontend commands above. Real-time tests use unique retained `chalaksaathi_m4_test_<uuid>` databases, real clients on loopback ephemeral HTTP ports and both WebSocket/polling transports. They verify linked roles, token/identity rejection and connection expiry, private rooms, real save notification, no pending/cancel/failed/diagnostic event, duplicate/recovered notifications, settlement directions and safe emitter failure.

For an isolated keyless snapshot (see walkthrough), run from backend:

```powershell
node scripts/verify-m4.mjs prepare http://localhost:3004
# Keep restart-watch running; restart only this isolated backend in another terminal.
node scripts/verify-m4.mjs restart-watch http://localhost:3004
# root, second terminal:
docker-compose -p chalaksaathi-m4-keyless -f .verification/m4-keyless/docker-compose.yml restart backend
# backend, after restart:
node scripts/verify-m4.mjs resume http://localhost:3004
```

The script stores ephemeral auth only in ignored `.verification/m4-api-state.json`. It verifies hero totals, transports through Nginx, replay, cancellation, isolation, a missed-update catch-up and reconnect after restart. One local notification latency sample is informational, never an SLA. Do not commit state credentials. For the two-browser check, start a fresh explicit driver demo, use Open owner in new tab at the bottom of the driver page, keep both tabs and verify owner stays unchanged for pending/corrected drafts and refreshes after user confirmation. Do not infer a shared workspace from independently opened tabs. See walkthrough for actual observed results and outstanding browser checks.

## M4 browser follow-up — November 29, 2026

The developer replied Done after the required synthetic confirmation. This final save action was user-performed; the agent did not bypass automatic review. On handback the agent verified the actual populated owner UI with Live status: the ₹4,750 hero batch plus an additional ₹3,000 fuel batch, ₹7,750 confirmed and ₹7,250 remaining. Trip detail showed a server-derived ₹7,250 return estimate. The fuel filter returned ₹7,200 across the two real fuel entries. No data was cleared to reproduce a zero/hero state. On November29 the developer explicitly confirmed: the already-open owner tab updated automatically after the save, without clicking Refresh or reloading. This is developer-performed manual real-time acceptance, separate from the agent readback and automated tests. No transition latency was measured; automatic refetch/reconnect and financial semantics also have the separate real integration and simulated UI coverage above.

Actual Chrome responsive inspection covered320px ledger/overview/navigation,390px overview,768px trip register,1024px trip detail and1440px overview. A small CSS-only follow-up fixes mid-word navigation wrapping at320px using stacked icon/labels and56px targets. The final production reload and actual Tab/Enter navigation passed with visible focus. `npm run build` passed in13.29s (1640 modules; JS418.89kB/gzip126.17kB, CSS57.94kB/gzip12.11kB); `docker-compose up -d --build --wait` passed. The123 backend and47 frontend passes are the recorded November28 runs; unchanged functional code did not require repeating those suites for this styling fix. Physical device, comprehensive accuracy/noise/cross-device speech and live Gemini claims remain excluded. M5 has not started.

## M4 manual acceptance — developer-performed, approved

On November 29, 2026 (IST), the project developer explicitly confirmed **8/8 M4 manual acceptance checks passed** and approved progression to M5. These results were developer-performed, separate from the agent's 123 backend/47 frontend automated tests, simulated UI fixtures and typed browser readback.

| Developer-performed check | Result |
| --- | --- |
| Owner dashboard remained unchanged before confirmation | PASS |
| Confirmation successfully saved the expense batch | PASS |
| Driver balance became ₹10,250 | PASS |
| Owner dashboard updated automatically without manual refresh | PASS |
| Owner confirmed expenses became ₹4,750 | PASS |
| Owner ledger contained all three expense items | PASS |
| Driver and owner financial totals matched | PASS |
| Refreshing both tabs preserved the saved data | PASS |

The agent did not independently execute these manual checks. M3's separately reported 8/8 physical microphone/TTS acceptance remains preserved. Neither checklist establishes comprehensive speech accuracy, noisy-environment validation, cross-device compatibility or live Gemini verification.

## M5 final verification — November 29, 2026 (IST)

**Current status: conditionally complete; developer acceptance pending.** This section supersedes earlier historical statements that M5 had not started. The complete change/security/file report is at the top of [walkthrough.md](walkthrough.md). M3 developer-performed physical 8/8 and M4 developer-performed manual 8/8 remain approved and are not agent-executed tests.

### Agent-executed automated results

| Check | Final result | Evidence scope |
| --- | --- | --- |
| Backend, `npm test` with dedicated real MongoDB URI | **131 passed, 0 failed, 0 skipped**; 8 files | 22 financial integration + 10 actual Socket.IO integration + 99 other backend tests |
| Frontend, `npm test` | **54 passed, 0 failed, 0 skipped**; 4 files | Simulated HTTP, browser speech APIs and socket fixtures; no physical audio claim |
| Frontend production build | **PASS** | Local `npm run build` and final Docker build; latest Docker output 1641 modules, JS 421.85kB/gzip 127.02kB, CSS 60.02kB/gzip 12.45kB |
| Lint | Not configured | Neither package defines a lint script |
| Backend `npm audit --omit=dev --json` | **0 advisories**, exit 0 | Production dependencies |
| Frontend `npm audit --omit=dev --json` | **2 moderate package findings**, exit 1 | React Router 6.30.6; applicability below |
| Full `npm audit --json`, each package | **8 findings each: 5 moderate, 1 high, 2 critical**, exit 1 | Includes unresolved development toolchain; not a clean full audit |
| Keyless isolated Docker + Nginx/MongoDB/Socket.IO | **PASS** | Port 3005; no .env, Gemini key, source node_modules or source dist required |
| Hero, duplicate/cancel/isolation/reconnect/backend restart | **PASS** | Actual API, real database, websocket and polling; exact Hindi fixtures |
| Final repository review | **PASS within stated scope** | `git status --short`, source diff review, `git diff --check`, candidate-file/served-bundle secret-pattern and ignored-artifact checks |

The 123 backend/47 frontend baseline was retained and expanded by 8/7 tests respectively. Backend additions cover security limits, origins, anonymous Gemini isolation and exact punctuated Hindi; frontend additions cover stalled requests, empty/failed recognition and uncertain-confirmation recovery. An intermediate owner cleanup assertion race was corrected by waiting for the same cleanup assertions, without removing checks. Final counts above are from the successful full runs, not sums of retries. Finalization changed documentation only and did not repeat completed automated suites unnecessarily.

Commands actually used (working directory indicated):

```powershell
# Root
docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait
# backend/
$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'
npm test
# frontend/
npm test
npm run build
# Each package directory
npm audit --json
npm audit fix --ignore-scripts
npm audit --omit=dev --json
# Root
git status --short
git diff --check
```

The production audits were retried with permitted registry access after sandboxed network failures; failed network calls were not accepted as audit results. Compatible `npm audit fix --ignore-scripts` attempts left manifests/lockfiles unchanged and advisories unresolved. No major/forced upgrade was used. Preserve dedicated UUID test databases and volumes; integration commands do not delete the main ledger.

### Exact Hindi API fixtures and keyless restart reproduction

These are automated text fixtures, not transcriptions captured by the agent:

1. Initial advance 1500000 paise; `डीजल में 4500, पंचर में 350 और खाने में 200 रुपये लगे।` → pending 505000.
2. `नहीं, डीजल में 4200 लगे थे।` → pending 475000; no financial success or batch before confirmation.
3. `हां सेव कर दो` → exactly one batch: fuel 420000, maintenance 35000, food 20000; balance 1025000; authorized owner receives persisted-batch invalidation.
4. Replaying the same request/commit does not create another batch; cancellation does not write. A separate ₹25 food save while disconnected intentionally leaves the verification workspace at 477500 total, 1022500 remaining, two batches. After restart, replay still leaves two batches.

The original observed-M0 inline correction fixture (`डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे`) continues to yield 365000 paise with the incorrect 400 replaced. Missing fields, invalid/negative/zero/ambiguous amounts, overspend settlement, concurrency/CAS, DB failure and lost acknowledgement, date/category filters and Kolkata boundaries remain covered by the backend suite.

```powershell
# Root: existing isolated source snapshot, separate named volume, loopback 3005
# See walkthrough for the initial copy/exclusion commands and port substitution.
docker-compose -p chalaksaathi-m5-keyless -f .verification/m5-keyless/docker-compose.yml up -d --build
# backend/
node scripts/verify-m5.mjs prepare http://localhost:3005
node scripts/verify-m5.mjs restart-watch http://localhost:3005
# Root, while the watcher is connected
docker-compose -p chalaksaathi-m5-keyless -f .verification/m5-keyless/docker-compose.yml restart backend
# backend/
node scripts/verify-m5.mjs resume http://localhost:3005
# Root: read-only service check
Invoke-RestMethod http://localhost:3005/api/v1/health
```

`prepare`, `restart-watch`, `resume` all returned PASS in the completed verification run. Rerunning `prepare` creates additional isolated synthetic workspaces; do not treat it as read-only. Auth state is stored only in ignored `.verification/m5-api-state.json`. Source snapshot contained zero `.env*` and no dist/node_modules before build; Docker used lockfile-based npm-ci stages with valid dependency cache reuse. No claim of a cache-free build is made. Port 3000 still serves the prior M4 build; use **http://localhost:3005** for M5. HTTP 200 SPA shells were verified on primary/diagnostic routes; real DB health, proxy, security headers and foreign-Origin 403 were checked. HTTP shell availability does not prove rendered-route behavior.

### Browser evidence and pending responsive checks

Before the browser restriction, native Chrome screenshots in the session showed M4 home at 320×800 and M5 home at 320×667: the M5 microphone, status and parked notice were fully visible, the ₹15,000 no longer wrapped, and bottom navigation was visible. A 1440px M5 landing screenshot was also observed. These are viewport emulation, **not physical-device testing**. No PNG screenshot export completed. There are no fabricated or substituted image files.

Finalization reconfirmed HTTP service availability, then browser inventory returned browser access host unavailable. Automatic approval review rejected native Chrome binding because the current origin could not be confidently verified. No alternate automation, injected script or security bypass was attempted. Remaining checks are **PENDING DEVELOPER VERIFICATION**:

| Width | M5 status |
| --- | --- |
| 320px | Home visually checked at 320×667; pending/corrected/saved and owner/ledger states pending |
| 360px | Pending |
| 375px | Pending |
| 390px | Pending; historical M4 results are not substituted |
| 412px | Pending |
| 768px | Pending |
| 1024px | Pending |
| 1440px | Landing observed only; driver/owner states pending |

Manual instructions, on the M5 origin:

1. Open **http://localhost:3005**, verify the address, choose an explicitly new fictional driver demo. Leave existing data untouched. Set Hindi in Settings if necessary. In Chrome DevTools Device Toolbar choose Responsive. Use widths **320, 360, 375, 390, 412** at height **667** (also try your actual phone height), then **768, 1024, 1440** at height **900**. These desktop dimensions are emulation.
2. At each width inspect home: full 108px microphone and parked message where reasonably possible, unbroken balance, readable Hindi, no horizontal page overflow, focus visibility and bottom-navigation/content clearance. Scroll to the last control to check bottom padding. Real safe-area/keyboard behavior requires the physical phone.
3. Open the linked owner using **“मालिक का हिसाब नए टैब में देखें”** at the bottom of the driver page, rather than creating an unrelated owner workspace. Return to the driver and type the exact initial Hindi fixture above. Check all three pending items and 5050 total, then type the correction including its comma. Expect fuel 4200, maintenance 350, food 200, total 4750; the assistant/pending review should come before typing. Confirm/correct/cancel controls must remain reachable. Do not save an incorrect preview.
4. When satisfied, **the developer** explicitly confirms the synthetic batch by voice or the save button. Verify saved feedback, one batch and 10250 balance; inspect the populated linked owner and its ledger. At narrow widths navigate Overview/Trips/Expenses, apply Fuel and date filters, use Tab/Enter, and ensure date inputs and navigation fit. This is a targeted M5 layout/flow check; the previously approved M4 8/8 remains historical acceptance, not a demand to repeat the full checklist.
5. Capture actual images of mobile home, initial pending, corrected preview, saved state, populated owner overview and narrow owner ledger. Use DevTools “Capture screenshot” or a native screenshot manually; record viewport, browser/version, device/emulation, date and filename. Suggested names: `m5-320-home.png`, `m5-375-pending.png`, `m5-375-corrected.png`, `m5-375-saved.png`, `m5-1440-owner.png`, `m5-320-owner-ledger.png`. Do not claim an image exists until saved and checked. Report any horizontal scroll, overlap or inaccessible controls.

### Targeted physical regression — developer to perform

Use a safely parked device, a fresh fictional workspace and the M5 build. Record actual device/browser, microphone permission, Hindi voice availability, date and each result. Only these changed/risk-relevant checks remain; do not relabel the approved M3/M4 results as new M5 tests.

1. **Hindi capture:** tap the microphone and speak the initial Hindi fixture. Expect actual recognized text, three expense rows and 5050 pending; no saved batch yet.
2. **Correction/punctuation:** say “नहीं, डीजल में 4200 लगे थे।” and check the actual recognized transcript and 4750 preview. Recognition may omit punctuation; separately type the exact comma-containing phrase to test that parser path. If recognition differs, report the actual text rather than claiming punctuated speech recognition passed.
3. **Explicit voice confirmation:** only after reviewing correct amounts, say “हां सेव कर दो”. Expect one successful saved batch and 10250 balance. Do not resubmit the expense if the outcome is uncertain; use Check save status.
4. **Hindi playback/feedback:** hear the Hindi reply and confirm the microphone is stopped during it; use Replay and Stop, then tap mic during playback and verify synthesis stops before listening. No self-transcribed assistant response or extra submission.
5. **Interruption/error recovery:** stop capture once; then allow one empty/no-speech capture or deny microphone access. Expect an honest error, no listening state stuck on, and a working typed fallback or explicit retry after correcting permission. Check that typing clears the previous speech error. No automatic save. Network/lost-response behavior already has simulated/real-backend coverage; do not create repeated real expense entries to test it.
6. **Physical mobile visibility:** on the intended phone at normal text size and with the software keyboard opened/closed, verify mic/parked message, reachable pending controls and unobscured final form controls. Report device-specific limitations. Desktop emulation does not establish this result.

### Security applicability and remaining limitations

The full focused assessment, advisory links, affected ranges and development advisory IDs are in [walkthrough.md](walkthrough.md). Installed React Router / React Router DOM are 6.30.6. **GHSA-wrjc-x8rr-h8h6 (CVE-2026-53669)** covers untrusted navigation destinations (>=6.0.0,<7.18.0): current destinations are constant internal paths or backend-owned hex trip IDs, with no transcript/query/return URL input. **GHSA-337j-9hxr-rhxg (CVE-2026-53666)** covers specific manual SSR/hydration error handling (>=6.4.0,<7.18.0): this client-only Declarative BrowserRouter/createRoot app has no such path. Publisher fixes are >=7.18.0; no compatible 6.x patch was identified. The dependencies remain vulnerable versions; reassess if navigation inputs or SSR are introduced. This is a documented applicability assessment, not removal of advisories or an exploit guarantee.

The dev findings affect Vitest/mocker/tinypool/nested Vite/vite-node/esbuild and backend nodemon/minimatch. Keep development/test servers private and trusted test fixtures only; production uses static Nginx and backend dependencies installed with `--omit=dev`. A separately tested toolchain upgrade is still needed. Source and served-bundle pattern checks found no secret matches; only `.env.example` is tracked, and ignored verification credentials/build output are excluded. This does not certify all secret formats/history. Rate limits are single-process, demo auth is intentionally limited, optional Gemini quota needs controls before public enablement, and public HTTPS/proxy configuration has not been deployed or tested. Do not claim comprehensive speech accuracy, noisy-environment validation, offline recognition, cross-device compatibility, live Gemini or production-grade authentication.

M5 acceptance remains conditional on developer review of these evidence gaps/residual risks and the targeted physical checks. No release-blocking defect was confirmed by the completed local verification. Any financial mismatch, pre-confirmation write or speech-feedback regression discovered manually reopens the milestone. No M6 work, public deployment, push or submission is authorized by this report.

## M5.1 hotfix verification — November 29, 2026 (IST)

**179 backend tests and 63 frontend tests passed, zero failures/skips.** M5.1 implementation is ready for developer acceptance; new physical speech checks are pending. The developer reported M5 targeted acceptance passed before the exploratory issues that triggered M5.1. This does not turn the hotfix's simulated speech fixtures into microphone results. Historical M3/M4 approvals and the M5 report remain preserved.

### Evidence and exact results

| Check | Actual result |
| --- | --- |
| Original M5 baseline after initial fixes | 131 backend / 54 frontend PASS |
| Final backend full `npm test` with dedicated MongoDB | **179/179 PASS**, 9 files, including **25 financial MongoDB** and **10 actual Socket.IO/MongoDB** tests |
| Final frontend full `npm test` | **63/63 PASS**, 5 files; network 5, resource 2, speech 19, owner 16, product 21 |
| Added regressions | +48 backend (45 natural/control/alternatives/rate tests + 3 real financial cases); +9 frontend (network 1, owner resource 2, speech 4, product 2) |
| Final production build | PASS, 1641 modules, JS 425.17kB/gzip 128.31kB, CSS 60.02kB/gzip 12.45kB, local build 6.52s |
| Isolated production Docker | PASS, `chalaksaathi-m51-keyless`, loopback **3006**, own retained volume; zero snapshot `.env*` and no prebuilt dist before build; npm-ci stages use unchanged lockfiles/cache |
| Sustained usage | PASS, **20 cycles / 40 sequential voice-equivalent turns / 160 linked driver+owner reads**, 200 sequence requests plus setup, no unexpected 429 |
| Active abuse protection | PASS, actual production voice endpoint reached 60/min and returned 429/`voice-turns`/Retry-After 59–60s; driver reads and linked owner stayed available and replay left exactly one batch |
| Hero/recovery | PASS, 505000 pending → 475000 corrected → one persisted batch → 1025000 balance; no pre-confirmation write; cancellation does not alter confirmed totals; missed-update catch-up, restart and durable replay passed |
| Browser capture / new physical voice | Not performed; existing browser URL-verification restriction respected |
| Live Gemini | Not performed; mocked configured/unavailable/timeout/schema/grounding/quota/control paths are tested |
| Dependency audit | Not repeated: no package/lockfile changes; M5 production/dev findings remain documented, not claimed resolved |
| Final review | Source/status reviewed, secret/artifact check and `git diff --check`; no volumes/data deleted or public actions performed |

Controlled old-M5 reproduction on port 3005: 205 sequential `/api/v1/health` requests produced **199×200 and 6×429**, because one request was already in its 200/15min IP window. First failure had `RATE_LIMITED`, Retry-After 186 seconds. Matching Express backend log entries confirm its source. This does **not** identify the exact failed endpoint in the developer's browser: browser network capture was unavailable. Old source applied this same bucket to all voice and read routes, and DriverProvider issued three reads after every conversation result. Current code removes that amplification for drafts/queries, verifies auth once, separates authenticated identities/policies and preserves anonymous/new-demo abuse protection. See walkthrough for the complete policy table and cause/limit distinctions.

Frontend tests verify twenty repeated legitimate query commands still produce twenty distinct turns but **zero extra trip/summary/history reads**, completed-vs-interim events, detached duplicate callbacks, overlap prevention, primary-text/alternative handling, Retry-After gating, explicit same-ID confirmation/cancel retry, rate-specific Hindi UI, owner refresh coalescing (20 invalidations → one catch-up read), and cooldown before manual/polling reads. Real-Mongo tests verify alternative-sensitive durable replay, partial-draft commit renewal, and the single cancel-only cleanup beyond the 100-turn session cap. No original assertion was weakened.

### Commands executed / reproduction

```powershell
# Existing dedicated real MongoDB service remains separate from demo data.
# backend/
$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'
npm test
# frontend/
npm test
npm run build
# Root: separate snapshot excluded .env*, node_modules, dist and coverage
New-Item -ItemType Directory -Force .verification/m51-keyless
robocopy backend .verification/m51-keyless/backend /E /XD node_modules coverage /XF .env .env.* /NFL /NDL /NJH /NJS /NP
robocopy frontend .verification/m51-keyless/frontend /E /XD node_modules dist coverage /XF .env .env.* /NFL /NDL /NJH /NJS /NP
# Root docker-compose.yml was copied to the snapshot; only the frontend
# binding changed from 3000:80 to 127.0.0.1:3006:80.
docker-compose -p chalaksaathi-m51-keyless -f .verification/m51-keyless/docker-compose.yml up -d --build
# backend/: creates isolated fictional verification workspaces
node scripts/verify-m51.mjs prepare http://localhost:3006
node scripts/verify-m51-rate.mjs http://localhost:3006
node scripts/verify-m51.mjs restart-watch http://localhost:3006
# Root, while restart-watch is connected
docker-compose -p chalaksaathi-m51-keyless -f .verification/m51-keyless/docker-compose.yml restart backend
# backend/
node scripts/verify-m51.mjs resume http://localhost:3006
# Root: old-M5 repro log read, not a main-project restart
docker-compose -p chalaksaathi-m5-keyless -f .verification/m5-keyless/docker-compose.yml logs --tail 12 backend
git status --short
git diff --check
```

`prepare`, sustained, `rate`, restart-watch and resume all passed. These scripts send real HTTP/database requests using synthetic isolated accounts, not browser audio. `prepare` intentionally adds a separate ₹25 saved expense after the original hero to verify missed-update recovery, leaving **477500 confirmed / 1022500 balance / two batches** in its verification workspace. Its later 20 one-rupee drafts are explicitly cancelled; confirmed total remains 477500. The rate-guard script uses a *different* workspace with exactly one ₹3000 batch; repeated same-ID confirmations do not duplicate it. Ignored `.verification/m51-api-state.json` contains transient auth and must not be shared or committed. Reruns create further isolated fixtures; no cleanup of existing records/volumes is performed. If integration MongoDB is not running, use the existing root `docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait` command first.

Current production policy values are documented in API_SPEC.md and walkthrough: anonymous IP 200/15min, fresh demo IP 30/15min; verified workspace/role/user overall 600/min, reads 240/min, turns/cancel 60/min, session creation 20/min, role switches 20/min. Middleware tests force counters active even though ordinary `NODE_ENV=test` suites skip production counters. Real port-3006 checks verify the actual production configuration. These bounded tests do not measure fleet-scale capacity, rate-limit fairness across deployed proxies or live provider quota. Counters are per-process and reset on restart. No production build warning occurred; existing React Router future-flag notices remain in UI tests. Neither package defines lint checks.

### Keyless language fixtures

All are **automated text fixtures**, with no claim that a microphone recognized them:

- `डीजल में तीन हजार लगे`, `तीन हजार का डीजल भरवाया`, `डीजल डलवाया तीन हजार का` → fuel 300000 paise.
- `पंचर बनवाने में साढ़े चार सौ लगे` → maintenance 45000; `ढाबे पर दो सौ खर्च हुए` → food 20000.
- `teen hazaar ka diesel bharwaya` and `puncture banwane mein saadhe chaar sau lage` have the same grounded amounts.
- `आज कितना खर्च हुआ` → today's expense query; `मेरे पास कितने पैसे बचे हैं`, `अब कितना बचा है`, `कितना एडवांस बाकी है` → remaining balance (not original advance).
- Pending approvals: `हाँ`, `हां`, `कर दो`, `ठीक है`, `सेव कर दो`, `yes`, `haan`, `kar do`.
- Pending cancellations: `नहीं`, `नही`, `ना`, `nahi`, `nahin`, `no`, `रहने दो`, `छोड़ो`, `अभी नहीं`, `मत लिखो`, `मत सेव करो`.
- Corrections take precedence over cancellation: `नहीं, डीजल 4200 था`, `नहीं डीजल में 4200 लगे थे`, `नहीं, खाना 200 नहीं 300 था`, `डीजल की रकम बदलकर 4200 कर दो`.
- One-field partial recovery: existing food 200 remains intact while `diesel 3000 aur toll` is clarified; `toll 100` or `100` completes a **330000-paise** pending list. Nothing is confirmed until explicit approval. Corrections to existing rows during clarification keep confirmation blocked.
- `diesel 400 450` and invalid/negative/zero amounts are not guessed. Disagreeing recognition alternatives (including unresolved phrases with different explicit money, or yes/no) retain the draft and ask for clarification. Numeric/spoken equivalents can be accepted without replacing the primary transcript.

Configured Gemini receives unfamiliar meaningful phrasing where appropriate; invalid output, invented amounts/categories, failure/429 and model-supplied control authority remain rejected or clarified. This is deterministic/injected-provider evidence only. The browser may return just one wrong but syntactically valid amount: user review and explicit confirmation remain essential.

### Targeted developer-performed physical acceptance — M5.1

Use the **M5.1 build at http://localhost:3006**, not the unchanged main/M5 containers on 3000/3005. Use fictional data while safely parked. Record device/browser/version, actual recognized primary text and any alternatives, intended amount, observed pending/confirmed totals, status/error code and result. Do not expose bearer headers or keys in screenshots/network exports.

1. **Natural phrasing:** start a fresh driver workspace and open its linked owner using the driver button (do not independently create an owner workspace). Speak several amount-first/verb/fraction examples above in your ordinary Hindi/Hinglish. Verify actual transcript and correct pending rows; if recognition differs, record the actual text and correct it rather than claiming accuracy.
2. **Contextual negative:** with a pending expense, say standalone “नहीं” (optionally “ना”/“अभी नहीं”). Expect pending cleared and confirmed totals unchanged. Start another draft; say “नहीं, डीजल 4200 था”. Expect a correction, not cancellation or an added rejected amount. Never confirm a wrong recognized preview.
3. **Hero and explicit voice confirmation:** in a fresh zero-expense workspace, speak the 5050 hero, correct to 4750, then explicitly say “कर दो” or “हां सेव कर दो”. Expect exactly one batch, balance 10250 and matching linked owner. Hear Hindi TTS, confirm mic is stopped during it, then tap mic during playback and check speech stops before capture. No assistant-feedback transcript should be submitted.
4. **Conversational recovery:** try a missing amount, a mixed phrase with one missing field and an unclear amount. Expect an actionable Hindi prompt and retained draft, with confirmation blocked until resolved. Fill the missing field, inspect the full list, then cancel. Confirmed totals must remain unchanged. If the browser supplies disagreeing alternatives, expect clarification; do not mark that physical check passed when alternatives were not available.
5. **Sustained interaction/network:** perform at least 20 consecutive parked query/draft/correction/cancel interactions with the linked owner open. Check the Network panel for actual API status codes and no recurring unexpected 429. For an observed 429, record URL, `error.code/policy` and Retry-After without tokens; wait until allowed and explicitly retry. Do not repeatedly tap confirmation or re-enter the same expense to overcome a limit. No write is retried automatically.
6. **Error/mobile sanity:** stop capture or allow one no-speech failure, then retry or type; the previous speech error should clear. Verify microphone, parked notice, pending actions and typed fallback remain accessible on the actual phone, including keyboard opening. Browser permission, accents and noisy environments remain device/provider dependent.

No new physical PASS is recorded by the agent. The earlier M3/M4 and M5 targeted acceptance are preserved independently. A remaining wrong financial total, save before confirmation, unexpected duplicate, or microphone/TTS feedback regression is a release blocker; report it and reopen M5.1. Live Gemini, comprehensive speech/noise accuracy, cross-device compatibility, public HTTPS and browser screenshot gaps remain unverified. Stop after M5.1 developer review; M6/public deployment/push/submission require separate authorization.

## M5.2 conversational recovery — November 29, 2026 (IST)

**Implementation/automated verification complete; physical developer acceptance pending.** The developer's port-3006 M5.1 results were **natural speech FAIL, contextual cancellation PARTIAL, financial correctness PASS, conversational recovery FAIL, sustained use without unexpected 429 PASS, speech/UI recovery PASS**: 3 passed, 1 partial, 2 failed. These are developer-observed physical results, not agent tests. Exact device/browser/test date were not supplied. Historical M3/M4/M5/M5.1 reports remain intact; M5.2 fixtures do not retroactively convert failed physical checks into passes.

### Automated and actual local results

| Gate | Actual result |
| --- | --- |
| Full backend suite with dedicated MongoDB | **215 passed / 0 failed / 0 skipped**, 10 files, including 26 real financial + 11 actual Socket.IO/MongoDB integration cases |
| Full frontend suite | **64 passed / 0 failed / 0 skipped**, 5 files; speech 20, owner 16, product 21, network 5, resource 2 |
| Baseline | Existing 179/63 preserved; added 34 focused recovery cases, 1 real financial case, 1 real socket case, 1 frontend multi-final-segment case |
| Production build | PASS, 1641 modules; JS 425.20kB/gzip 128.33kB, unchanged CSS 60.02kB/gzip 12.45kB; local build 12.43s |
| Isolated keyless Docker | PASS, `chalaksaathi-m52-keyless`, loopback **3007**, own retained volume; no snapshot .env, source dist/node_modules or Gemini key required. Valid npm-ci cache layers reused; not a cache-free build claim |
| Four developer-primary fixtures | PASS as automated text/engine/API checks with safe expectations below; physical microphone not used |
| Natural multi-capture persistence/owner | PASS, 3000 → 3450 → 3650 → 3750 pending, no ExpenseBatch before confirmation, exactly one confirmed batch, ₹11250 balance; actual linked-owner notification and matching server totals |
| Restart and rejection/cancel recovery | PASS, established owner socket reconnect, 320000-paise pending draft + maintenance clarification survive restart; amount-only reply completes 365000 pending; rejecting another unresolved proposal preserves valid rows, whole-draft cancellation leaves confirmed ₹3750 unchanged |
| Repeated interaction | PASS, 20 sequential read-only query turns with linked owner reads on actual production stack, no unexpected 429; M5.1 endpoint limits/cooldown tests retained |
| Git/credentials | PASS `git diff --check`; 120 candidate files and two served JS/CSS assets checked with no secret-pattern/known-verification-token matches. Only `.env.example` tracked; no generated artifacts. Snapshot source matches current source; runtime health/MongoDB connected |
| Physical speech / rendered browser / live Gemini | Not newly tested by the agent; browser restrictions respected; configured/provider cases use injected clients |

Original hero 5050 → 4750 → exactly one batch → 10250 remains covered alongside the new 3750 scenario. Tests retain integer-paise, malformed/negative/zero money, CAS/stale revisions, same-ID conflict/replay, concurrent confirmation, tenant/role isolation, DB failure/uncertain outcome, expiry, rate limiting, microphone/TTS overlap and provider grounding/timeout behavior. No existing assertion was weakened. Two intermediate baseline failures (a control phrase reaching generic missing-category recovery, and a Hindi prompt assertion) were fixed in implementation; final results above are the successful complete runs.

### Exact failure-path fixtures

The developer supplied these actual primary transcripts; prior engine behavior and new results are detailed at the top of walkthrough.md:

1. `3000 का डीजल भरवारा`: prior filler contamination rejected the amount; now fuel **300000 paise** pending, without changing primary words. Bounded Hindi verb/polite filler handling does not silently discard arbitrary unknown words or fuzzy-match numbers.
2. `पिक्चर बनाने में 4.500 लगे`: category and number are uncertain. No inferred maintenance or guessed ₹450/₹4500/₹4.50. Ask for money; after explicit `साढ़े चार सौ`, ask for category; only explicit `पंचर` creates the 45000-paise pending item.
3. `पंचर बनवाने में 430 सौ रुपए लगे`: prior parser produced pending ₹43000. New parser refuses that malformed numeric coefficient; maintenance remains known, and amount-only `साढ़े चार सौ` supplies 45000 paise. No number is silently repaired to 430 or another value.
4. `खाने में 400 लगे`: clear primary is accepted as **40000 paise** with irrelevant/unparseable/equivalent secondary wording. The developer did not supply the original secondary texts: `खाने में कुछ अस्पष्ट लगे` is a representative automated fixture, not fabricated physical evidence. Genuine 400/500 or food/fuel conflict still asks for only the uncertain field; confidence cannot choose.

Additional automated checks cover new complete/incomplete additions during unresolved clarification, bounded queues, amount-only/category-only replies, preserved deferred items, explicit और with repeated categories, negative-word corrections, contextual rejection vs cancellation, add/correct disagreement, read-only preservation, candidate amounts, unlocalizable mixed/repeated-category conflict, twenty-item correction limits, whole-expression Gemini grounding and optional-provider failure paths. Frontend simulation verifies word boundaries across multiple final segments and alternatives, retaining all earlier final-only/in-flight/retry/TTS guards. These are not accent/noise/physical-device accuracy measurements.

### Reproducible commands

```powershell
# Existing dedicated real integration MongoDB; main DB remains untouched.
# If not already running, from the project root:
docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait
# backend/
$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'
npm test
# frontend/
npm test
npm run build
# Root: isolated snapshot, no destructive mirror/delete flags
New-Item -ItemType Directory -Force .verification/m52-keyless
robocopy backend .verification/m52-keyless/backend /E /XD node_modules coverage .verification /XF .env .env.* /NFL /NDL /NJH /NJS /NP
robocopy frontend .verification/m52-keyless/frontend /E /XD node_modules dist coverage /XF .env .env.* /NFL /NDL /NJH /NJS /NP
# Root compose file was copied into the snapshot, changing only its frontend
# port binding from 3000:80 to 127.0.0.1:3007:80.
docker-compose -p chalaksaathi-m52-keyless -f .verification/m52-keyless/docker-compose.yml up -d --build
# backend/: these commands create isolated synthetic records; not read-only
node scripts/verify-m52.mjs prepare http://localhost:3007
node scripts/verify-m52.mjs restart-watch http://localhost:3007
# Root, with restart-watch connected
docker-compose -p chalaksaathi-m52-keyless -f .verification/m52-keyless/docker-compose.yml restart backend
# backend/
node scripts/verify-m52.mjs resume http://localhost:3007
# Root
git status --short
git diff --check
```

`prepare`, established-socket restart-watch and `resume` returned PASS. The script is restricted to the isolated loopback port 3007 and stores auth only in ignored `.verification/m52-api-state.json`. Complete the sequence within the 15-minute pending-session TTL; if it expires, run prepare again for a fresh synthetic workspace rather than resetting/removing data. On repeat resume, already-cancelled recovery state is safe; the exact earlier confirmation remains replayable while authorized. All existing/main/M5/M5.1 volumes, plus the M5.2 volume and synthetic databases, were retained. No commit/push/deploy/submit was performed. No package/lockfile changes or new dependency audit; the previously documented dependency advisories remain unresolved. Neither package has lint configured.

### M5.2 physical acceptance — developer to perform on port 3007

Use **http://localhost:3007**, a safely parked device and fictional data. Start a new isolated demo explicitly; open the linked owner with the driver button so both tabs share that workspace. Tap the microphone for each capture and wait for the assistant to finish. Record actual recognized primary/alternatives, intended/observed values, browser/device, date and PASS/FAIL/PARTIAL; do not publish auth headers, keys or verification tokens. Do not confirm a wrong preview.

1. **Clear primary and alternatives:** speak “3000 का डीजल भरवारा” or your natural refuelling wording. Expect fuel ₹3000, with the recognized words visible. Test “खाने में 400 लगे”: irrelevant secondary wording alone should not reject a clear primary. If the browser actually reports 400 vs 500 or another meaningful conflict, expect a targeted choice and repeat the correct amount explicitly. If secondary alternatives are unavailable, record that rather than claiming this physical branch passed.
2. **Malformed money recovery:** test the supplied corrupted forms separately without confirming them. `4.500` must not become a guessed amount/category; answer the amount and category explicitly. `पंचर ...430 सौ...` should retain maintenance and ask only its amount; reply “साढ़े चार सौ” and verify ₹450. Existing other pending items must remain.
3. **Exact multi-capture save:** in a fresh zero-expense workspace, say “तीन हजार का डीजल भरवाया” → ₹3000; “पंचर बनवाने में साढ़े चार सौ लगे” → ₹3450; “और खाने में दो सौ” → ₹3650; “नहीं खाना तीन सौ का था” → ₹3750. Owner stays unchanged until “हाँ कर दो”. Then expect one batch: fuel ₹3000, maintenance ₹450, food ₹300; remaining ₹11250 and automatic linked-owner update. Observe Hindi TTS with mic stopped; a new mic tap must stop playback before capture, without recording the assistant's reply.
4. **Continue through clarification:** start a draft with fuel ₹3000, introduce malformed maintenance money, then add food ₹200 while maintenance is unresolved. Expect ₹3200 in valid pending rows and the maintenance question still active. Reply ₹450 to get ₹3650 and review. Separately exercise an additional incomplete item/amount-only reply if needed; no save is permitted while an unresolved question remains.
5. **Contextual नहीं:** during clarification, standalone “नहीं” rejects only that unresolved proposal; valid pending/deferred rows survive. During complete-draft review it cancels the draft. “नहीं खाना तीन सौ का था” corrects the intended unique row. “रहने दो” cancels the whole draft in either state. Queries preserve the draft; confirmed totals never change due to rejection/cancellation. Report actual failures instead of reusing M5.1/M3/M4 results as new M5.2 passes.

Browser recognition can still return a single wrong but valid amount, ignore maxAlternatives or expose unhelpful confidence. This hotfix improves interpretation and recovery; it does not establish comprehensive accent/noise accuracy, cross-device reliability, offline speech or live Gemini operation. Several indistinguishable/repeated-category conflicts require a whole-utterance restatement or an unambiguous target. No live Gemini key was supplied/tested; if supplied securely later, bounded local provider smoke tests remain separate. Do not paste keys into chat or put them in frontend variables, logs or Git.

**Await M5.2 developer physical acceptance before M6.** Any wrong total, saved-before-confirmation result, duplicate batch, loss of unrelated draft items or microphone/TTS feedback regression reopens the hotfix. Existing historical acceptance reports remain preserved.

## M5.2 physical acceptance — developer-performed, approved

Acceptance received November 29, 2026 (IST) in the M6 request. The developer explicitly reported **5/5 physical checks passed** and fully approved M5.2:

| Physical check | Developer-reported result |
| --- | --- |
| Natural speech | PASS |
| Malformed money recovery | PASS |
| Multi-turn conversation | PASS |
| Continue during clarification | PASS |
| Contextual cancellation | PASS |

These are developer-performed manual results, separate from the agent's 215 backend / 64 frontend automated passes. No additional observations, test date, device or browser details were supplied. The agent did not independently observe these checks. They do not establish comprehensive speech accuracy, noisy-environment validation, cross-device compatibility or live Gemini operation. Historical M5.1 failures and M3/M4 acceptance remain preserved. This update supersedes prior M5.2 acceptance-pending statements; **M5.2 is the approved frozen functional baseline**.

## M6 literal-clone and final release verification

Agent-executed November29,2026 (IST). Reviewed application baseline remains `9bfe9a3`; local release checkpoint **`32ec7505f268c2daa6188c3e994a6eb1fcaf6fc8`** includes the acceptance/docs and port-restricted release verification helper. The later evidence-only documentation commit is discoverable with `git log -1`; it does not alter application source/images. No remote/public repository has been created or pushed. No infrastructure/HTTPS deployment, video, finished PDF or submission was performed.

### Exact commands and observed results

```powershell
# Root: literal local Git clone, not a source snapshot
git clone --no-hardlinks --branch main D:/ChalakSaathi .verification/m6-clone-32ec750
git -C .verification/m6-clone-32ec750 rev-parse HEAD
# Output:32ec7505f268c2daa6188c3e994a6eb1fcaf6fc8
# Before building: no copied .env/node_modules/dist/verification credentials.
# Generated only docker-compose.verify.yml inside that disposable clone,
# preserving stock docker-compose.yml; sole config change:
# frontend "3000:80" -> "127.0.0.1:3008:80".
docker-compose -p chalaksaathi-m6-clone -f .verification/m6-clone-32ec750/docker-compose.verify.yml up -d --build
node backend/scripts/verify-m6.mjs prepare http://localhost:3008
node backend/scripts/verify-m6.mjs restart-watch http://localhost:3008
# While watcher connected, separate command:
docker-compose -p chalaksaathi-m6-clone -f .verification/m6-clone-32ec750/docker-compose.verify.yml restart mongo backend
node backend/scripts/verify-m6.mjs resume http://localhost:3008
docker-compose -p chalaksaathi-m6-clone -f .verification/m6-clone-32ec750/docker-compose.verify.yml ps
docker-compose -p chalaksaathi-m6-clone -f .verification/m6-clone-32ec750/docker-compose.verify.yml exec -T frontend nginx -t
```

All final commands exited0; prepare/restart-watch/resume returned PASS. Host helper uses the existing host's Node/socket.io-client dev dependency as a test client; no dependencies were copied into the clone. Docker installed frontend dependencies with npm ci and rebuilt Vite:1641 modules,3.40s,JS425.20kB/gzip128.33kB,CSS60.02kB/gzip12.45kB. Backend production npm-ci layer was cached. This is a literal source clone and real build, not a cache-free build claim. Initial sandbox Docker access was denied; approved Docker access succeeded. No failed network/audit attempt was counted as a clean pass.

| Check | Actual M6 result |
| --- | --- |
| App/MongoDB/Nginx | PASS; actual connected DB via /api/v1/health; Mongo healthy, Nginx configuration valid |
| Landing and direct SPA paths | HTTP200/#root for8 routes: /, /driver, /driver/expenses, /driver/trip, /settings, /owner, /owner/trips, /owner/expenses. Shell responses only; no new rendered browser evidence |
| Original hero |505000→475000 pending; owner0 batches until explicit confirmation; exactly one475000 batch,1025000 balance; same-ID replay unchanged |
| M5.2 multi-turn |300000→345000→365000→375000 pending; owner0/noevent before confirmation; one375000 batch,1125000 balance; category values300000/45000/30000 |
| Actual transports/authorization | Linked-owner notification; WebSocket and polling through Nginx; unrelated workspace0 events |
| Physical failure fixtures | All4 automated primary fixtures pass safely, including no guessing for4.500/430सौ and representative irrelevant secondary. Not new physical audio tests |
| Repeated reads |20 query turns plus linked-owner reads, no unexpected429 |
| Actual Mongo/backend restart | Established owner socket disconnect/reconnect passed; both confirmed scenarios and original confirmations replay without duplicates |
| Draft recovery |320000 pending +maintenance clarification persisted; amount-only450 completes365000 pending; rejection preserves it; full cancellation leaves confirmed375000 unchanged |
| Keyless production | Backend key-presence booleans false for GEMINI_API_KEY/GOOGLE_API_KEY; NODE_ENV production. No public backend/Mongo mappings; only127.0.0.1:3008→80 |
| Automated suites | Recorded M5.2 **215 backend /64 frontend,0 failures/skips**, preserved, not rerun in M6; only docs and verification helper changed. New Docker production build above actually ran |

The isolated project owns **chalaksaathi-m6-clone_mongo-data**; existing project services/volumes and synthetic records were preserved. Auth state is ignored `.verification/m6-api-state.json`; never commit or show it. The root evaluator command/config remains `docker compose up --build`,localhost3000; this Windows host used standalone docker-compose v5.7.1. Public-repository clone/startup remains pending until an actual public remote is authorized.

### Focused release/security review

Used security-audit skill guidance for bounded source/history/config/dependency review, not a comprehensive penetration test. No application/dependency changes. HTTP/Socket auth uses scoped opaque expiring tokens; roles/trips/workspaces checked server-side; socket rooms server-owned and expiry-checked. Headers permit browser same-host/port origins; Origin is not CLI authentication. Request payload16KB, bounded transcripts and schema validation retained. General public200/15min; new demo30/15min; authenticated600/min, reads240/min, voice60/min, sessions/role-switch20/min per verified identity. In-memory limits reset on process restart and do not establish distributed abuse resistance.

Gemini remains rules-first, backend-only, grounded/Zod-validated, bounded-context/timeout with deterministic control authority. Anonymous diagnostics cannot use Gemini or persist. Authenticated public demo creation could still consume a configured provider budget, so release stays keyless. Logging omits authorization/transcript bodies and sensitive DB/provider details. Production runs Node server and Nginx, no Vite/Vitest/nodemon servers. Mongo/backend expose no host ports. Git/Docker ignore .env files; Docker backend copies only src and production dependencies, frontend final image only static assets/Nginx.

Source/history evidence at9bfe9a3:259 unique blobs scanned with no supported secret-pattern match; seven milestone commits;64 JS/JSX/CSS application source files totaling5474 lines, excluding tests/docs/lockfiles/dependencies/generated outputs. `git log --numstat -- backend/src frontend/src` shows incremental implementation. This exceeds300 tracked implementation lines but does not independently certify authorship. Final expanded review:124 candidate files,267 reachable history blobs and two served assets had no supported secret-pattern or known-verification-token matches; local document links passed, including the dynamic owner trip HTTP shell. Application/config/dependency diff from approved baseline is empty. Clean Git checkpoint review follows; pattern checks cannot guarantee every arbitrary secret format. A chat-exposed Gemini credential was not used/copied; developer must revoke/replace it securely. No key value is recorded here; live Gemini remains **not tested**.

M6 refreshed audits with npm registry access (audit files ignored under .verification/m6):

| Command, each package directory | Backend | Frontend |
| --- | --- | --- |
| npm audit --omit=dev --json |0 findings,exit0 |2 moderate package findings,exit1 |
| npm audit --json |8:5 moderate,1 high,2 critical;exit1 |8:5 moderate,1 high,2 critical;exit1 |

No compatible/forced upgrades were attempted in M6. Previously assessed React Router6.30.6 **GHSA-wrjc-x8rr-h8h6/CVE-2026-53669** (untrusted navigation) and **GHSA-337j-9hxr-rhxg/CVE-2026-53666** (manual SSR/hydration error paths) remain unresolved. Re-inspection found constant/backend-owned routes and createRoot/BrowserRouter, no untrusted redirect input, SSR/hydration or new affected paths. Preserve the earlier full advisory IDs/version ranges/mitigations below and in TESTING. Dev toolchain high/critical findings remain real unresolved dependency findings; keep trusted dev/test runs private and plan separately tested maintenance. This is an applicability assessment, not remediation or production certification.

### Changes and outstanding gates

M6 files: README.md; docs/TESTING.md,walkthrough.md,IMPLEMENTATION_PLAN.md; new docs/SUBMISSION.md,DEMO_SCRIPT.md,PITCH_CONTENT.md and backend/scripts/verify-m6.mjs. No voice/financial/application modules, environment defaults, dependencies/lockfiles or default Compose configuration changed. The checkpoint was explicitly requested; no push/publication/deployment/submission occurred.

**No confirmed release-blocking local functional defect was found within these checks.** Mandatory submission gates still outstanding: developer review/risk acceptance; choose GitHub owner and authorize publication; verify unauthenticated public repo and public-clone startup; record/upload actual <=180s public/unlisted video; render/review searchable PDF<=30pages/10MB (confirm dashboard requirements); replace/verify links and manually submit before supplied deadline November30,2026,11:59PM IST. Video and finished PDF are not produced by Markdown content alone. Optional hosting target/domain/budget must be approved before provisioning; live URL unavailable. Browser screenshot matrix/noise/cross-device accuracy/live Gemini remain explicit non-passed evidence gaps. No Round3 development. Final developer review is required.

## M5.3 experimental branch — November30,2026 (IST)

Feature worktree .verification/m53-worktree, branch feat/sarvam-speech-provider, base a6176a1. Main/public release and developer README edit preserved; no merge/push. Final full checks: **247 backend /84 frontend passed,zero failures/skips**,11/6files; preserved215/64 and added29 focused backend provider/context +3 real financial integration +20 simulated frontend audio/configuration cases. Real MongoDB/Socket.IO remain mandatory. Source details, commands/results, isolated keyless3010/restart/both hero checks and final build evidence are at the current top of walkthrough. Existing5second20-query test timed out in intermediate host-load runs; final one-worker run passed without changing assertions. No lint configured/dependency upgrades.

```powershell
# backend/
$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'
npm test -- --maxWorkers=1 --minWorkers=1
# frontend/
npm test -- --maxWorkers=1 --minWorkers=1
npm run build
```

All four STT/TTS configurations passed **simulated** capture/review/response/playback and auto-speak-off tests. No live human recordings supplied. Separate actual TTS: two successful bulbul:v4-flash MP3 HTTP calls from authorized synthetic server responses,450/11250,73/50characters,82944/44928bytes,2054/878ms. Valid MP3/no-store, no persisted/audio-listened claim; ledger unchanged.123paise reservation under300cap; published-price estimate₹0.246 excludingGST, actual bill unverified. No live Sarvam STT/mode comparison or new physical capture/voice acceptance. After testing, runtime key removed/browser defaults restored. Browser restriction respected.

Use [M53_SPEECH_EVALUATION.md](M53_SPEECH_EVALUATION.md) for official sources, secure private-workspace setup,26commands, full observation fields and the targeted acceptance checklist. Actual providerHTTP success is not pronunciation/accuracy/noise/cross-device/SLA proof. Backend budget counters/UUID integration databases/volumes retained. New feature remains pending developer approval; prior M3/M4/M5.2 acceptance remains historical, not new M5.3 passes.

M5.3 final evidence: backend247/247 (44.86s),frontend84/84 (43.98s),zero skipped/failed. Final build1644modules,JS437.96kB/gzip132.31kB,CSS60.02kB/gzip12.45kB;local51.64s/Docker4.92s samples. Final keyless API prepare/restart-watch/resume passed after the negative-amount-context fix; source matches snapshot.134candidate/two served assets had no supported credential-pattern/exact known-key/token matches; no prohibited Git artifacts,git diff --check passed. Only a local feature-branch checkpoint; main/public release unchanged.
