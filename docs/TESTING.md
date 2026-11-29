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
