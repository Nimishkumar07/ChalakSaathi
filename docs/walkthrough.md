# ChalakSaathi — M2 implementation and verification

November 28, 2026 (IST). **M2 implemented; automated financial, real MongoDB, Docker/Nginx, restart and typed Chrome UI checks passed. Physical Hindi microphone/TTS retesting remains manual. Stop here for review; M3 has not started.** Prior M1/M0 reports below are historical. M1 implementation approval was supplied in this request; the user reported six of eight manual checks passing, cancellation failing and Hindi TTS partial.

## 1. Implementation summary and changed files

Preserved the existing React/Vite/Express/Mongoose stack, rules-first parsing, optional Gemini, both earlier diagnostics, all 79 backend and seven frontend tests, keyless three-service Docker architecture, Nginx DNS recovery and all existing volumes/data. Added authenticated financial workflows and `/diagnostics/expenses`; no final driver/owner UI, charts, Socket.IO, deployment, push, commit or submission.

| Created/modified | Purpose |
| --- | --- |
| `backend/src/models/index.js` (new) | User, Vehicle, Trip, ExpenseBatch, VoiceSession, DemoWorkspace, AuthSession and required-index initialization |
| `backend/src/services/demoAuth.js` (new) | Opaque-token authentication, scoped role switching, idempotent workspace seeding |
| `backend/src/services/expenses.js` (new) | Authorized atomic batch executor, payload validation/hash/idempotency, summaries/history/queries/IST filters |
| `backend/src/services/financialVoice.js` (new) | Durable session adapter, revision CAS, confirmation intent, request replay, leases and commit recovery |
| `backend/src/routes/financial.js`, `backend/src/utils/http.js` (new) | Strict authenticated routes and safe validation/error helpers |
| `backend/src/app.js`, `backend/src/server.js`, `backend/src/middleware/errorHandler.js` | Wire routes, ensure indexes before listening, generic DB errors/stale-state metadata; rate limiter bypass only in NODE_ENV=test |
| `backend/src/voice/{conversationEngine.js,providers/rulesProvider.js,providers/providerRouter.js,schemas/intentSchema.js}` | Cancellation vocabulary, concise confirmations/corrections, pending-breakdown intent and advance-query filter; diagnostics remain unsaved |
| `backend/tests/financial.integration.test.js` (new) | 20 real isolated MongoDB financial/auth/concurrency/recovery cases |
| `backend/tests/voiceM2.test.js` (new) | 14 cancellation, correction, spoken breakdown and IST-boundary regressions |
| `backend/scripts/run-integration.mjs` (new), `backend/package.json` | Explicit integration command with a dedicated real DB URI |
| `docker-compose.integration.yml` (new) | Dedicated MongoDB 7 test service, own retained volume, loopback port 27018 |
| `frontend/src/pages/ExpenseDiagnostic.jsx` (new) | Minimal driver/owner financial verification, pending preview, persisted ledger, real mic controls, text fallback and Hindi voice selector |
| `frontend/src/App.jsx`, `frontend/src/pages/LandingPage.jsx` | Add diagnostic route/link |
| `frontend/src/hooks/{useVoiceSession.js,useSpeechSynthesis.js}`, `frontend/src/providers/browserSpeechProvider.js`, `frontend/src/utils/speechSupport.js` | Auth/recovery/reset, safe stale-draft refresh, late-response suppression, voice selection, voice updates/interruption handling, rate 0.9 |
| `frontend/tests/speech.test.jsx` | Preserve seven tests; add five auth/recovery/stale-preview/voice-selection/late-audio tests |
| `scripts/verify-m2-api.mjs` (new) | Actual Nginx/API hero, isolation, owner match, complex fixture, restart/replay/draft check |
| `docs/API_SPEC.md`, `docs/TESTING.md`, `docs/walkthrough.md` | Record additive contracts, reproducible checks and M2 evidence |

Existing dependency versions and lockfiles were inspected. Non-force `npm audit fix` found no applicable compatible changes; neither lockfile required modification. No major upgrade/override was introduced.

## 2. Models, indexes and authentication

Every financial document has a required workspace ID. ExpenseBatch embeds 1–20 uniquely identified items with canonical categories, positive safe integer paise, description limit 200, server-computed total, trip/driver/owner/session IDs, stable commitId, payload hash, voice source, NLP provider, confirmedAt and timestamps. Single-item maximum remains 100,000,000 paise. The model recalculates the total before validation; the service independently validates with Zod and recalculates it again. No public client total is trusted.

Required indexes:

- ExpenseBatch **unique `{workspaceId:1,commitId:1}`**, named `workspace_commit_unique`; history `{workspaceId,tripId,confirmedAt:-1,_id:-1}`.
- User unique `{workspaceId,role}`; Trip indexes for assigned-driver active lookup and owner lookup.
- AuthSession unique tokenHash and TTL expiresAt.
- VoiceSession string UUID primary ID, scoped driver/expiry index, TTL purgeAt. The request ledger is bounded to 100 responses and pending items to 20.

`ensureFinancialIndexes()` creates the declared indexes and verifies the financial unique index. Server startup awaits this before listening; financial execution also awaits readiness. It never drops/synchronizes away existing indexes or deletes records. A real duplicate-key integration test verifies MongoDB enforces the commit index.

New workspaces preallocate linked owner/driver/vehicle/trip IDs, then initialize them with `$setOnInsert`; retrying initialization does not reset advances or expenses. Seed: synthetic driver/owner, `DEMO-TRUCK-01`, Delhi→Jaipur trip, 1500000 paise advance, no expenses. Startup does not globally seed/share an account.

Tokens are 32 cryptographically random bytes encoded base64url. Only SHA-256 token hashes are stored in MongoDB. Server checks expiration, workspace readiness, linked user and role on every protected request; tokens expire in 24 hours. Role switching uses the current authorized workspace's linked identities. Unknown/client-supplied user/workspace fields are rejected. An invalid supplied bearer token never falls back to making an authorized workspace switch.

This is demo capability authentication, not production identity: anyone can create an isolated workspace, and anyone holding its token can switch between its two demo identities. SessionStorage retains the token only in that browser tab; it is not an HttpOnly-cookie production login. Do not use real personal data. No token/API key is included in logs, URLs or tracked files.

## 3. Durable conversation and financial recovery

The financial adapter reuses M1 parsing/state transitions on a cloned draft. It handles durable financial execution outside the in-memory engine so no batch can be inserted before MongoDB CAS accepts confirmation. M1 diagnostic routes still have no financial executor and retain truthful `persistenceSkipped` behavior.

For ordinary turns, the adapter reads an owned session, checks expiry/replay/input fingerprint/revision, runs the existing engine, then atomically updates the document only if its revision is unchanged and it is not committing. This atomically stores the new draft, next revision and original response in a bounded replay ledger. Reusing an ID with different transcript/language/revision returns 409. Replaying an accepted input returns the original response rather than rerunning its mutation. Financial clients use returned revisions; they must not assume increments of exactly one.

For explicit confirmation:

1. Validate the owned driver, assigned active trip, complete draft, item IDs/categories/paise and stable payload.
2. CAS the session to **committing**, increment revision, and record the original request fingerprint, immutable confirmed draft/commit ID, provider, confirmation timestamp and 30-second recovery lease. Remove purgeAt while unresolved.
3. Execute one atomic ExpenseBatch insertion. The workspace/commit unique index prevents duplicates; an existing batch must match the authorized identity/trip and canonical payload hash.
4. Only after an acknowledged insert or matching persisted-batch recovery, CAS to completed, clear the pending draft/clarification, store the real batch ID, increment revision and append the original success response.

Crash before step 3: original-request retry or session recovery checks for an existing batch; after the lease expires, it can finish the already recorded confirmation. Crash after step 3/before step 4: recovery finds the real batch by stable ID and completes the session without another insertion. Client loses response: durable replay returns the same saved ID. Concurrent confirmations: one revision CAS wins; others receive replay/409; MongoDB's unique index is the final duplication safeguard. No replica set or multi-document transaction is required.

A definite write rejection (validation/document rejection) preserves the draft and commit ID and returns a clear unsaved response. An ambiguous network/write-concern failure keeps the confirmed payload immutable in committing and returns 503; a missing read is not treated as proof a delayed insert cannot happen. Original-request retry or explicit recovery resolves it. An unrelated cancellation/query/new turn returns 409 while committing and cannot trigger a financial write. A confirmed in-flight operation cannot be retroactively cancelled.

Pending sessions expire after 15 idle minutes. Non-committing sessions/replay responses are eligible for TTL cleanup a day later; committing sessions are retained until resolved. Financial batches persist independently. Recovery is request-driven, without a background worker. The in-process queue remains for M1 but is not the financial concurrency control.

## 4. Endpoints and queries

Implemented: `POST /auth/demo`, `GET /auth/me`; `GET /trips/active`, `/trips/:id`, `/trips/:id/expenses`, `/trips/:id/summary`; `POST /voice/sessions`, `GET /voice/sessions/:id`, `POST /voice/sessions/:id/turn`, `DELETE /voice/sessions/:id`; `GET /owner/dashboard`, `/owner/trips`. All are under `/api/v1`.

No public expense-write shortcut exists. Voice session creation/turn/recovery/cancellation are driver-only. Owners read authorized trip ledger/summary/dashboard and can switch through their workspace's demo identities. Cross-workspace IDs return 404. Date/category filters and bounded history pagination are documented in API_SPEC.

Totals/category counts derive only from persisted batches; pending/cancelled drafts never count. Balance = advance − confirmed expenses, including a legitimate negative overspend. Timestamps are UTC; inclusive calendar from/to and today queries use Asia/Kolkata boundaries. Last-expense queries select the last item of the newest confirmed batch. QUERY_EXPENSES, QUERY_BALANCE/advance and QUERY_LAST_EXPENSE speak server-computed Hindi responses. Read-only turns preserve pending drafts.

## 5. Cancellation, batch lifecycle and speech changes

The exact failed microphone transcript was not supplied; it was requested separately. Source inspection found that the M1 matcher omitted `रहने दो`, `जाने दो`, `नहीं सेव मत करो`, `rehne do`, `jane do`, and `don't save`. Existing supported alternatives were retained. All eleven requested phrases now have intent/state regressions: clear draft and total, cancel, renew the commit ID, reject stale confirmation, then start a clean expense. `नहीं डीजल 4200 था` remains a correction.

Unconfirmed additions extend the pending batch; corrections change its intended item. An actual successful save clears it. New additions get a fresh stable commit ID and exclude every saved/cancelled item. A failed write keeps the draft. M1 diagnostic confirmation remains explicitly unsaved and therefore retains its unconfirmed draft by design.

Up to three pending expenses receive full breakdown/total. Larger additions announce the newly added item(s), pending count and total. `पूरा लंबित हिसाब` / `full breakdown` reads the complete list without saving; the UI always shows every pending item. Corrections announce the corrected item and revised total.

Hindi playback now selects a matching hi-IN voice, offers an explicit voice selector on M2 diagnostics, refreshes voices when the browser list changes, uses rate 0.9, removes grouping commas only in the spoken number text, and reports audio failure/interruption with visible text fallback. Stopped/replaced utterance callbacks cannot finish a newer utterance, and responses arriving after leaving a view cannot play audio. STT-before-TTS guards remain. These are implementation/test results, **not proof Hindi pronunciation or real playback quality is resolved**. No paid provider was added.

## 6. Actual test and build results

| Working directory | Command | Observed result |
| --- | --- | --- |
| project root | `docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait` | Exit 0; separate MongoDB 7 healthy, loopback 27018, own volume |
| backend | `$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'; npm test` | **Exit 0: 113/113**, six files; existing 79 + 14 new voice/date + 20 real MongoDB cases |
| backend | `npm run test:integration` | **Exit 0: 20/20** on dedicated real MongoDB; no mocks substituted for persistence |
| frontend | `npm test` | **Exit 0: 12/12**, including all original seven |
| frontend | `npm run build` | **Exit 0**, Vite 6.4.6, 1,587 modules, JS 298.74 kB (gzip 91.77 kB), local build 3.25 s |
| project root | `rg --files backend/src -g '*.js'` with `node --check` for every returned JS file | Exit 0; includes actual server entry point |
| project root | `git diff --check` | Exit 0, no whitespace errors |

Critical integration uses a new `chalaksaathi_m2_test_<uuid>` database for each run on the dedicated service. Synthetic databases are retained for inspection; no test drops a DB, deletes main records or removes a volume. Tests include real inserts/unique index, atomic multi-item batch, decimals/paise, corrected amounts, cancelled/pending exclusion, overspend/category totals, IST dates/last expense, auth/token expiry/roles/tenant isolation, unassigned/inactive trips, no write shortcut, stable IDs/conflicting payloads, replay/conflicting request IDs/stale/concurrent confirmation, deterministic rules mode, DB rejection/ambiguous network behavior, both insertion crash windows, session reconnect and idempotent seed. Error-window tests inject failures around real MongoDB operations; successful persistence and recovery assertions read the real DB.

During development the first integration harness spread a Supertest response and lost its non-enumerable `body` property, causing 12 harness failures; corrected the helper and reran all cases. Server entry-point syntax checking also caught a duplicated import during editing; corrected it before any M2 image startup. Final passing results above supersede intermediate failures.

## 7. Hero, duplicate and Docker restart evidence

Built a clean current-source snapshot in ignored `.verification/m2-keyless/`, with lockfiles and no `.env`, node_modules, `.git` or existing data. It is a working-tree snapshot rather than a literal clone because this work is uncommitted. Changed only the snapshot's frontend host port to 3002. The independent project `chalaksaathi-m2verify` created its own network and `chalaksaathi-m2verify_mongo-data` volume.

```powershell
docker-compose -p chalaksaathi-m2verify -f .verification/m2-keyless/docker-compose.yml up -d --build --wait
node scripts/verify-m2-api.mjs prepare http://localhost:3002
docker-compose -p chalaksaathi-m2verify -f .verification/m2-keyless/docker-compose.yml restart backend mongo
node scripts/verify-m2-api.mjs resume http://localhost:3002
```

All observed commands exited 0. The prepare check through actual Nginx returned:

```json
{"result":"PASS","heroTotalPaise":475000,"balancePaise":1025000,"heroBatches":1,"ownerMatches":true,"tenantIsolation":true,"complexTotalPaise":365000,"pendingDraftRetainedForRestart":true,"physicalAudioTest":false}
```

Hero: 1500000 advance, 505000 pending, no batch; correction to 475000, no batch; explicit confirmation inserts one batch with fuel 420000 / maintenance 35000 / food 20000 and an actual MongoDB ID. Replayed confirmation returns that same ID and batch count remains one. Voice balance says 10,250 rupees. Both owner history and summary exactly match driver results. Another driver's/owner's tokens cannot access the hero workspace. Complex actual M0 fixture is saved only in a separate fresh workspace and totals 365000.

After an actual backend **and Mongo container restart**, resume returned PASS: same real saved batch ID and one batch, balance 1025000, original confirmation replay, retained unconfirmed 2500-paise toll draft, and cancellation of that draft without a financial write. The prior Nginx DNS-recovery fix remained effective. Unit/integration tests additionally verify recovery when insertion/session completion is interrupted.

The main stack was rebuilt using `docker-compose up -d --build --wait` with all existing volumes retained, and remains available on port 3000. Root, backend and snapshot `.env` were absent; runtime uses rules mode and no Gemini key. Both image builds use existing lockfiles and `npm ci`; Nginx is the production frontend, not a Vite/Vitest server. Isolated synthetic records/volumes and ignored HTTP verification credentials are retained locally. Never add `.verification/` to Git. Final `nginx -t` passed; runtime reported no Gemini key, and the real unique index was inspected. A 15-minute backend/frontend log scan found no error/unhandled/failed entries. The original `node scripts/verify-m1-api.mjs http://localhost:3000` smoke check also passed after the final rebuild.

After verification, `docker-compose -p chalaksaathi-m2verify -f .verification/m2-keyless/docker-compose.yml stop` and `docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml stop` exited 0, stopping only isolated services while retaining every volume/record. The main three-service stack remains running on port 3000 (Mongo healthy). No `down -v`, database drop or main-data cleanup was run.

## 8. Actual Chrome UI verification

Used native Chrome UI automation on Windows because the browser extension host was unavailable. Created a new isolated demo workspace at `http://localhost:3000/diagnostics/expenses`; used typed transcripts with Hindi playback unchecked, **not a simulated microphone test**.

Observed: advance ₹15000; hero pending ₹5050 with zero saved history; correction ₹4750 still zero saved history; Confirm and save produced a real batch ID, completed state, pending ₹0, one persisted batch and balance ₹10250. Added `toll 25`: the preview contained only that new expense while saved balance/history stayed unchanged. Typed `रहने दो`: cancelled state, zero pending, still one batch and balance ₹10250. Switched to Owner view: same workspace, same batch/item amounts and balance. The page detected Microsoft Hemant, Microsoft Kalpana and Google Hindi voices; availability is not playback acceptance.

## 9. Dependency audit findings and safe-fix outcome

Ran `npm audit`, `npm audit --omit=dev`, JSON variants and non-force `npm audit fix` in both apps. Registry responses and local source inspection establish the following; this is a focused dependency assessment, not a complete security audit.

| App/scope | Final findings | Paths and relevance |
| --- | --- | --- |
| Frontend all | **8: 5 moderate, 1 high, 2 critical** | Vitest 2.1.9 → @vitest/mocker 2.1.9, tinypool 1.1.1, Vite 5.4.21 → esbuild 0.21.5, vite-node 2.1.9; plus React Router paths below |
| Frontend `--omit=dev` | **2 moderate** | react-router-dom 6.30.6 → react-router 6.30.6; open redirect on untrusted Link/navigation targets and SSR error hydration advisories |
| Backend all | **8: 5 moderate, 1 high, 2 critical** | Vitest 2.1.9 → mocker/tinypool/Vite/esbuild/vite-node; nodemon 3.1.14 → minimatch 10.2.6 |
| Backend `--omit=dev` | **0** | Docker installs production backend dependencies only |

The actual frontend uses `createRoot` and BrowserRouter, without SSR hydration, and all Link/navigation targets are fixed source constants; it does not accept an untrusted redirect destination. Thus those advisory-specific vulnerable input paths are not exercised by the current code, though affected library versions remain bundled. [React Router redirect advisory](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6), [SSR hydration advisory](https://github.com/advisories/GHSA-337j-9hxr-rhxg).

The Vite 6.4.6 build dependency uses esbuild 0.25.12; vulnerable older Vite/esbuild copies come from Vitest. Vitest/mocker/tinypool paths concern development/test execution and server tooling; this app runs `vitest run` without exposing a test UI/server, and those packages are not copied into the final Nginx image. Nodemon/minimatch is development-only; production runs `node src/server.js` and accepts no attacker-controlled watcher patterns. [Minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249).

Non-force `npm audit fix` reported up-to-date dependencies and did not resolve these findings. The registry recommends Vitest 5.1.2 and react-router-dom 7.18.7 (major upgrades); the current minimatch 10.x line has no patched compatible release (the advisory lists 11.0.1). No forced/major upgrade or cross-major override was made without approval. These findings remain unresolved; avoid exposing development/test servers, and review/approve a separate tested dependency-major upgrade. Raw final audit JSON is retained under ignored `.verification/*audit-m2.json` for inspection.

## 10. Remaining limitations and manual checks

- Physical cancellation STT and Hindi TTS are **not newly accepted**. The exact failed transcript was unavailable, so recognition differences/accent/noise cannot be diagnosed from source alone. User's M1 results remain six of eight manual checks passing, cancellation failed and TTS partial until retested.
- No live Gemini request/key was used. Rules-first deterministic mode passed; model integration retains prior mocked coverage. Vocabulary remains deliberately conservative; incomplete multi-expense phrases ask for separate complete entries rather than guessing.
- Demo identity and token/role switching are intentionally limited and not production authentication. No passwords/registration, owner invite management, real users or production security claim.
- Recovery is request-driven with a 30-second lease. During unresolved confirmation, refresh/retry/recover; do not create another expense to duplicate the uncertainty. Financial docs have durable unique IDs; pending/replay/session records have documented expiry and turn bounds.
- Owner reads cover the demo's one trip (trip listing/dashboard bounded to 100). Final UI, realtime synchronization, trip lifecycle editing and fleet-scale query optimizations are deferred. Owner visibility uses Refresh rather than Socket.IO.
- Dependency findings above remain; upgrades requiring major changes need separate approval. No claim of zero vulnerabilities is made for the complete repository.

Manual acceptance at `/diagnostics/expenses`:

1. Create **New isolated demo workspace**; verify ₹15000 advance and empty history. Use only when safely parked. Keep this tab for paired driver/owner views; the New isolated demo workspace button always creates a separate workspace.
2. Enable Speak Hindi response and choose an available Hindi voice. Try Microsoft and Google voices separately; record browser/version/device/voice, speech rate and actual audible results. Text remains the fallback; no paid speech service is used.
3. Tap Speak (live mic), grant permission yourself, and speak the hero commands. Verify ₹5050 → ₹4750 pending, no saved row until explicit `Haan, save kar do`, then one real batch and ₹10250 balance. Speak `Kitna paisa bacha hai?` and `advance` to hear backend results.
4. Add a new small expense after saving: only new items may appear pending. Say each supported cancellation phrase in separate pending drafts; verify zero pending, cancelled state, unchanged persisted history/balance. Specifically retest the exact phrase that failed in M1 and record its recognized transcript.
5. Test a correction such as `नहीं डीजल 4200 था` separately from cancellation. With four pending items, verify concise feedback and say `पूरा लंबित हिसाब`; the full list must remain visible and no write occurs until confirmation.
6. Switch Owner view in the same workspace and refresh: history, item amounts and balance must match. Switch Driver again or reload: the session can be recovered from MongoDB using Recover session.
7. Test permission denial, no speech, interruption/Stop audio, missing Hindi voice, network loss, rapid repeated taps and a stale draft from a second client. After a stale revision, the changed draft must be displayed before reconfirming.
8. Recheck M0 `/diagnostics/speech` and M1 `/diagnostics/voice-engine`; M1 confirmation must still state that financial saving is disabled. Android, noisy microphone tests and 320/360/390/412px manual checks remain unperformed.

## 11. M2 acceptance status

| Criterion | Status |
| --- | --- |
| M0/M1 tests and diagnostics preserved | PASS: 79 backend and seven frontend baseline tests retained |
| Models, bounded paise validation and unique commit index before financial writes | PASS with real MongoDB index/insert tests |
| Isolated demo workspaces, token hashes/expiry and server-side roles | PASS |
| Idempotent synthetic seed without overwriting expenses | PASS |
| Explicit confirmation → one atomic batch, actual saved ID | PASS |
| Revision CAS, durable replay/conflict checks, concurrent confirmation | PASS |
| Failed-write draft preservation, both crash windows, uncertain outcome recovery | PASS in real-DB tests with injected failure boundaries |
| Saved/cancelled entries excluded from future pending confirmations | PASS in tests and typed UI |
| Queries, overspend, category totals, IST date filters and owner consistency | PASS |
| Keyless Docker, Nginx, backend/Mongo restart and persistent records/drafts | PASS |
| Minimal financial verification interface | PASS in production build and typed Chrome workflow |
| Eleven cancellation phrases recognized/clear/invalidate without write | PASS automated; physical STT retest pending |
| Physical Hindi TTS quality/cancellation acceptance | MANUAL RETEST REQUIRED; no fabricated audio result |
| Dependency investigation and compatible fixes | COMPLETE assessment; no compatible fixes available, listed major upgrades deferred |

**M2 stops here. Await user review and approval before M3.**

---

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
