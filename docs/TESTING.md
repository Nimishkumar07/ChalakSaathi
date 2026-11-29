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
