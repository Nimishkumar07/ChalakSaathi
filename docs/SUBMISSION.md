## Current final checkpoint

Final functional baseline is approved M5.3 2b06be8 on local release/m53-final, pending final checkpoint/publication approval. Fresh complete suites247backend/84frontend passed (zero skips/failures), production build and actual clean-clone keyless Docker3012/both heroes/owner/restart/replay passed. M5.4 excluded. Private localhost:3010 restored with its original ledger and ₹30 cap; ₹3.98 reservation headroom at verification. Full exact evidence: [walkthrough](walkthrough.md) and [testing](TESTING.md). The existing public URL below still serves the prior published release until the developer-approved push. Demo video/PDF links remain developer-owned outstanding assets; no automatic submission, automatic silence stopping or streaming claim belongs in them.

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

# ChalakSaathi — Round 2 submission package

Prepared November 29, 2026 (IST). Deadline supplied by developer: **November 30, 2026, 11:59 PM IST**. These materials describe an implemented local prototype; submission is not complete and has not been sent. Confirm the actual dashboard requirements before final submission. See [demo script](DEMO_SCRIPT.md), [pitch content](PITCH_CONTENT.md), [testing](TESTING.md) and [release evidence](walkthrough.md).

## Entry content

**Project:** ChalakSaathi — हर सफ़र का साथी. **One line:** A Hindi/Hinglish voice-first expense assistant connecting a truck driver's explicitly confirmed trip expenses with a small fleet owner's ledger.

**Problem:** cash expenses recorded late or incompletely leave drivers and owners reconstructing trip spend and settlement. **Target users:** Indian commercial truck drivers and small fleet owners. This is a problem hypothesis from the product brief, not a completed user research study.

**Implemented solution:** microphone or typed input → rules-first interpretation → visible category/amount review → correction or targeted clarification → explicit confirmation → actual MongoDB persistence → linked-owner refresh. Driver history, trip advance/balance and owner category/date ledger are implemented. A fresh fictional demo starts at ₹15000; creating another demo never resets existing data. Use while safely parked only.

**Differentiators demonstrated:** finite Hindi/Hinglish number handling; multiple expenses per utterance/across turns; amount-only recovery; contextual cancellation; integer-paise server totals; durable drafts and replay-safe confirmation; owner notifications after persistence. These describe features, not market uniqueness or measured superiority.

**Stack/architecture:** React 19/Vite/Tailwind/Lucide; Express/Node22, Mongoose/MongoDB7, Zod, Socket.IO; optional @google/genai. Nginx serves the production SPA and proxies API/socket traffic to an internal backend. Browser speech or optional Sarvam saaras:v4 STT and bulbul:v4-flash TTS handle capture/playback. Enhanced transcripts require manual Stop, review and Send; financial confirmation remains separate. Provider credentials stay backend-only, behind consent, workspace allowlisting and persistent cost protection. The model is a parser only; server validation, authorization, arithmetic and writes remain deterministic.

## Verified links and outstanding assets

| Asset | Status |
| --- | --- |
| Public GitHub URL | **Verified public:** [Nimishkumar07/ChalakSaathi](https://github.com/Nimishkumar07/ChalakSaathi), unauthenticated API and web HTTP200; public HTTPS clone passed |
| Public HTTPS live URL | **Unavailable**; not deployed, optional |
| Demo video URL | **TODO developer:** public/unlisted recording, at most 180 seconds; verify anonymously |
| Pitch deck URL/file | **TODO developer:** text-readable PDF, at most 30 pages / 10 MB per supplied PRD; verify final dashboard limits |
| Local evaluator app | `http://localhost:3000` after `docker compose up --build` |
| Isolated M6 release check | Original local clone3008; actual public-clone check **http://localhost:3009** (loopback only; neither is a public deployment URL) |

## Actual verification

M5.2 frozen application baseline: `9bfe9a3`. Recorded automated evidence: **215 backend / 64 frontend passed, zero failures/skips**, real MongoDB/Socket.IO integration, production build, keyless Docker3007 and restart/replay. Full suites were not rerun for M6 documentation/verification-helper changes. M5.2 **developer-performed physical acceptance 5/5 PASS**: natural speech, malformed-money recovery, multi-turn conversation, continuing during clarification, contextual cancellation. No additional device/browser/test-date observations supplied. Historical M3 physical8/8 and M4 manual8/8 remain distinct. No new agent physical microphone/audio or rendered browser screenshots are claimed.

Literal-clone verification of the M6 release commit, including both hero scenarios, is recorded with exact commands/result/ref in the current walkthrough. HTTP route-shell checks do not establish rendered UI success. The subsequently authorized public publication and actual unauthenticated public-clone check both passed; details below.

## Supplied Round 2 requirement audit

| Requirement | Evidence / status |
| --- | --- |
| Public GitHub repo | **PASS:** public URL verified without authentication; exact reviewed commit and nine reachable milestone/release commits cloned |
| Working voice-first end-to-end prototype | Implemented; developer physical5/5 plus automated215/64 and actual local persisted flows |
| Docker Compose and exposed app port | Committed three-service config, frontend3000; backend/Mongo internal |
| Startup without .env/API key | Compose explicit defaults, keyless images; isolated clone result in walkthrough |
| Complete configuration example | `.env.example`: runtime and optional speech settings; no secret values |
| No committed secrets found | Bounded history scan:259 blobs at baseline, no credential-pattern matches; expanded release scan in walkthrough. Not a guarantee for every possible secret format |
| Approximately300+ original implementation lines | Git contains seven milestone commits at baseline;64 application source files /5474 lines at9bfe9a3, excluding tests, dependencies, generated files, docs and lockfiles. `git log --numstat -- backend/src frontend/src` records incremental work. This proves substantial tracked implementation, not independently certified authorship/originality |
| Clear setup/usage | README quickstart, linked owner, speech limitations, exact examples; submission/demo/pitch documents |

No Wispr Flow SDK/API integration exists: recognition uses browser SpeechRecognition or optional Sarvam. If the actual rules require a specific API integration beyond these supplied requirements, developer must resolve that eligibility question; do not claim compliance with an unverified rule.

## Dependencies, cost and availability

Open-source React/Router/Vite/Tailwind/Lucide, Express/Mongoose/Zod/Socket.IO and test packages; MongoDB7/Nginx/Node container images. Third-party licenses and terms apply; no ownership of upstream code is claimed. Browser STT may use browser-provider network processing and has browser/region/permission availability limits. Hindi TTS depends on installed voices. No raw audio is stored by this application. Optional Google Fonts may use external network; system fallbacks remain.

Gemini is optional, backend-only and absent from evaluator defaults. No live Gemini validation is claimed. A key pasted into chat was not used/copied; revoke and replace it through secure local configuration before any future bounded live test. Do not include keys in deck/video/logs. Model availability, terms, quota and billing require current verification before enabling. No free-tier/pricing/SLA guarantee or paid-provider spend is assumed. Public demo stays keyless. Hosting, domain, TLS operation and video distribution can add costs; no infrastructure was provisioned.

Refreshed M6 npm audits: backend production0; frontend production2 moderate package findings. Each full development tree has8 findings (5 moderate,1 high,2 critical). React Router6.30.6 advisory applicability and IDs are preserved in TESTING/walkthrough: internal/backend-owned navigation and no SSR/hydration reduce current exposure, but vulnerable versions remain. Dev/test servers are not shipped as production processes. Separate tested maintenance is needed; no forced upgrade was made. Residual risks require developer review before public publication.

## Limitations and proposed pilot

This is fictional-data demo authentication (24-hour tokens), single-instance event/rate-limit infrastructure, bounded trip overview and 15-minute draft expiry. It is not production identity, payments, offline speech, background activation, GPS or fleet-scale assurance. Unknown categories/malformed amounts require clarification. One wrong but valid recognized amount still needs user review. Physical5/5 is not comprehensive accuracy, noise, accessibility or cross-device validation. Some requested responsive screenshots remain unavailable under browser restrictions. Public HTTPS/ingress/security/provider budgets have not been validated.

**Proposed pilot, not performed:** seek consent from2 small fleet owners and5 drivers, with anonymized/fictional or explicitly authorized records, only at parked stops. Baseline1 week of usual recording, then1 week using the prototype with manual reconciliation. Proposed feasibility targets:20 supported entries per driver,100% explicit confirmation on saved entries, zero duplicate confirmed batches in reviewed samples, record median entry time and correction/clarification rates. Targets are hypotheses; no achieved savings/adoption/revenue is claimed. Measure transcription separately from parsing and confirmation, report sample size/device/network/noise, and stop/review on any financial mismatch. Do not generalize a tiny pilot to India-wide accuracy.

## Public GitHub publication — authorized and verified

On November29,2026 (IST), the developer approved M6 local preparation and explicitly authorized **Nimishkumar07/ChalakSaathi**, public, using reviewed release **[4b60f173f80def232894268dcc950287ac9aeaaf](https://github.com/Nimishkumar07/ChalakSaathi/commit/4b60f173f80def232894268dcc950287ac9aeaaf)**. Initial branch main was clean at that exact SHA. Both GitHub connector and local Git credential/API account checks confirmed Nimishkumar07. The authenticated repository lookup returned404 before creation. GitHub CLI was unavailable; the connector has no repository-creation/local-history-push capability, so the existing Git credential manager and GitHub REST API were used without printing or writing credentials.

Final prepublication review scanned124 tracked files and257 unique blobs reachable from the approved SHA: **no supported credential-pattern/known-verification-token matches; no tracked .env other than .env.example, generated dependencies/builds or verification artifacts**. `git diff --check` passed. This bounded scan is not a guarantee about arbitrary secret formats. The repository was created public with no initial files, then the exact reviewed commit and its full reachable history were pushed to main. No force push, application change or dependency upgrade occurred.

**Description:** Hindi/Hinglish voice-first trip expenses for truck drivers and small fleets, with explicit confirmation, MongoDB persistence and a live owner ledger.

**Topics:** docker-compose, expense-tracker, express, hackathon, hindi, hinglish, mongodb, react, voice-interface.

Unauthenticated HTTP200 confirmed the public GitHub page and GitHub API (`private:false`, default branch main, expected description/topics). Credential-free clone used no helper or prompt; HEAD exactly matched4b60f173f80def232894268dcc950287ac9aeaaf and contained **nine reachable commits**. The developer must keep it public for the required evaluation period, whose exact duration should be checked on the dashboard.

### Actual public-clone keyless verification

A **new actual HTTPS clone** at `.verification/m6-public-clone`, not a local source copy, had no copied .env/node_modules/dist/verification credentials. Its stock evaluator Compose file remains unchanged (port3000). Only a separate local `docker-compose.public-check.yml` changed the frontend binding to127.0.0.1:3009:80. Independent project **chalaksaathi-m6-public** created its own **chalaksaathi-m6-public_mongo-data** volume. All existing data/volumes were retained. Valid lockfile npm-ci/build layers were reused: this is not a cache-free build or newly rerun full-suite claim.

Commands actually executed from the developer workspace:

```powershell
$env:GIT_TERMINAL_PROMPT='0'
$env:GCM_INTERACTIVE='never'
git -c credential.helper= -c core.askPass= clone --no-checkout https://github.com/Nimishkumar07/ChalakSaathi.git .verification/m6-public-clone
git -C .verification/m6-public-clone checkout --detach 4b60f173f80def232894268dcc950287ac9aeaaf
git -C .verification/m6-public-clone rev-parse HEAD
git -C .verification/m6-public-clone rev-list --count HEAD
# Generated only the separate loopback3009 verification Compose file described above.
docker-compose -p chalaksaathi-m6-public -f .verification/m6-public-clone/docker-compose.public-check.yml up -d --build
# Local ignored HTTP verification client; tokens kept in memory, not printed/stored.
node .verification/m6-public/verify-public.mjs
docker-compose -p chalaksaathi-m6-public -f .verification/m6-public-clone/docker-compose.public-check.yml ps
docker-compose -p chalaksaathi-m6-public -f .verification/m6-public-clone/docker-compose.public-check.yml exec -T frontend nginx -t
```

All final commands exited0. The local verification client used the documented auth/voice/summary/owner API contracts, real isolated MongoDB and actual Nginx:

| Check | Actual public-clone result |
| --- | --- |
| Health | HTTP200, db connected; Mongo healthy; Nginx config valid |
| Landing/direct routes | HTTP200/#root for /, /driver, /owner, /owner/expenses; HTTP shells only, not rendered-browser evidence |
| Synthetic draft | Original hero505000 pending, corrected fuel420000 →475000 pending |
| Before confirmation | Owner batchCount0/confirmed total0; no financial save claim |
| Explicit confirmation | Haan save kar do returned persisted savedBatchId |
| Persisted total | Exactly one475000-paise batch: fuel420000, maintenance35000, food20000; balance1025000 |
| Owner agreement | Driver trip summary and linked-owner dashboard match total/balance |
| Duplicate prevention | Same confirmation request ID/revision/transcript replay returns same batch ID; count remains1 |
| Keyless settings | GEMINI_API_KEY/GOOGLE_API_KEY presence false, NODE_ENV production; no host backend/Mongo mapping |
| Exposure/data | Only127.0.0.1:3009→frontend80; independent retained Mongo volume, existing data untouched |

No new microphone/browser screenshots, live Gemini or public hosting validation was performed. Prior215/64 automated results and approved physical5/5 remain unchanged and were not rerun for this documentation/publication step. Public clone restart/Socket.IO checks were not repeated in this minimal test; their prior M6 local-clone evidence remains separately recorded in walkthrough. The final documentation-only update is committed/pushed after these observations; see main's newest documentation commit for its exact SHA. Publication source remains pinned to the reviewed release above.

## Optional HTTPS plan — no provisioning performed

Ask developer for approved Linux host, domain and budget. Before reusing infrastructure, inspect CPU/RAM/disk, services and ports; do not disrupt RapidPost or existing sites/certificates/databases/volumes. Use a separate directory, Compose project and persistent Mongo volume. Bind the app to a loopback port behind an approved host reverse proxy with a valid HTTPS certificate; never expose backend5000/Mongo27017 or dev servers. Keep frontend/API/socket same-origin and preserve Host, forwarded scheme/address and WebSocket upgrade through both proxy layers; verify one-hop trust assumptions at the actual topology.

After authorized deployment, test HTTPS microphone permissions, origin rejection, CSP, polling/WebSocket, linked-owner refresh, no-write-before-confirmation, one saved batch, restart persistence/replay and keyless fallback. Review ingress limits, process memory/disk, backups and provider budgets before public exposure. Current localhost evidence does not certify hosting. If time is short, leave live URL unavailable and prioritize mandatory repo/video/PDF.

## Final developer checklist

- [x] M5.2 functional baseline approved; physical5/5 recorded separately from215/64 automated results.
- [x] Source feature freeze, evaluator quickstart and factual submission/demo/pitch content prepared.
- [x] Developer reviewed/approved M6 local release preparation and authorized public publication of the exact reviewed release.
- [ ] Revoke the chat-exposed credential; keep optional public demo keyless.
- [x] Nimishkumar07/ChalakSaathi public publication authorized/completed; unauthenticated public URL/clone and minimal keyless startup/confirmed-save/replay checks passed.
- [ ] Record/edit/upload actual video <=180s; check sound, permissions, no credentials/real data, public/unlisted access.
- [ ] Render pitch as searchable-text PDF <=30 pages /10MB; inspect it and verify dashboard limits. PITCH_CONTENT.md is content only, not a finished deck/PDF.
- [ ] Replace placeholders with verified repo/video/PDF links; live URL only if separately deployed and tested.
- [ ] Confirm deadline/rules on official dashboard and review complete submission.
- [ ] Developer submits before November30,2026,11:59PM IST; verify receipt. Agent has not submitted.

**Public repository publication/verification is complete. Mandatory submission remains incomplete until video/PDF, final links/rules/deadline review and developer submission are completed.** No automatic submission or Round3 work is authorized.
