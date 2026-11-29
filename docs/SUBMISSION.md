# ChalakSaathi — Round 2 submission package

Prepared November 29, 2026 (IST). Deadline supplied by developer: **November 30, 2026, 11:59 PM IST**. These materials describe an implemented local prototype; submission is not complete and has not been sent. Confirm the actual dashboard requirements before final submission. See [demo script](DEMO_SCRIPT.md), [pitch content](PITCH_CONTENT.md), [testing](TESTING.md) and [release evidence](walkthrough.md).

## Entry content

**Project:** ChalakSaathi — हर सफ़र का साथी. **One line:** A Hindi/Hinglish voice-first expense assistant connecting a truck driver's explicitly confirmed trip expenses with a small fleet owner's ledger.

**Problem:** cash expenses recorded late or incompletely leave drivers and owners reconstructing trip spend and settlement. **Target users:** Indian commercial truck drivers and small fleet owners. This is a problem hypothesis from the product brief, not a completed user research study.

**Implemented solution:** microphone or typed input → rules-first interpretation → visible category/amount review → correction or targeted clarification → explicit confirmation → actual MongoDB persistence → linked-owner refresh. Driver history, trip advance/balance and owner category/date ledger are implemented. A fresh fictional demo starts at ₹15000; creating another demo never resets existing data. Use while safely parked only.

**Differentiators demonstrated:** finite Hindi/Hinglish number handling; multiple expenses per utterance/across turns; amount-only recovery; contextual cancellation; integer-paise server totals; durable drafts and replay-safe confirmation; owner notifications after persistence. These describe features, not market uniqueness or measured superiority.

**Stack/architecture:** React 19/Vite/Tailwind/Lucide; Express/Node22, Mongoose/MongoDB7, Zod, Socket.IO; optional @google/genai. Nginx serves the production SPA and proxies API/socket traffic to an internal backend. Browser speech handles capture/playback. The model is a parser only; server validation, authorization, arithmetic and writes remain deterministic.

## Links — populate only after verification

| Asset | Status |
| --- | --- |
| Public GitHub URL | **Pending authorization/publication**; no remote configured at initial M6 inspection |
| Public HTTPS live URL | **Unavailable**; not deployed, optional |
| Demo video URL | **TODO developer:** public/unlisted recording, at most 180 seconds; verify anonymously |
| Pitch deck URL/file | **TODO developer:** text-readable PDF, at most 30 pages / 10 MB per supplied PRD; verify final dashboard limits |
| Local evaluator app | `http://localhost:3000` after `docker compose up --build` |
| Isolated M6 release check | `http://localhost:3008` (local only; not a public deployment URL) |

## Actual verification

M5.2 frozen application baseline: `9bfe9a3`. Recorded automated evidence: **215 backend / 64 frontend passed, zero failures/skips**, real MongoDB/Socket.IO integration, production build, keyless Docker3007 and restart/replay. Full suites were not rerun for M6 documentation/verification-helper changes. M5.2 **developer-performed physical acceptance 5/5 PASS**: natural speech, malformed-money recovery, multi-turn conversation, continuing during clarification, contextual cancellation. No additional device/browser/test-date observations supplied. Historical M3 physical8/8 and M4 manual8/8 remain distinct. No new agent physical microphone/audio or rendered browser screenshots are claimed.

Literal-clone verification of the M6 release commit, including both hero scenarios, is recorded with exact commands/result/ref in the current walkthrough. HTTP route-shell checks do not establish rendered UI success. A later public publication requires an additional minimal unauthenticated public clone/startup check.

## Supplied Round 2 requirement audit

| Requirement | Evidence / status |
| --- | --- |
| Public GitHub repo | **Outstanding release/submission gate:** no remote/public URL verified |
| Working voice-first end-to-end prototype | Implemented; developer physical5/5 plus automated215/64 and actual local persisted flows |
| Docker Compose and exposed app port | Committed three-service config, frontend3000; backend/Mongo internal |
| Startup without .env/API key | Compose explicit defaults, keyless images; isolated clone result in walkthrough |
| Complete configuration example | `.env.example`: all six runtime variables; no secret values |
| No committed secrets found | Bounded history scan:259 blobs at baseline, no credential-pattern matches; expanded release scan in walkthrough. Not a guarantee for every possible secret format |
| Approximately300+ original implementation lines | Git contains seven milestone commits at baseline;64 application source files /5474 lines at9bfe9a3, excluding tests, dependencies, generated files, docs and lockfiles. `git log --numstat -- backend/src frontend/src` records incremental work. This proves substantial tracked implementation, not independently certified authorship/originality |
| Clear setup/usage | README quickstart, linked owner, speech limitations, exact examples; submission/demo/pitch documents |

No Wispr Flow SDK/API integration exists: recognition is browser SpeechRecognition. If the actual rules require a specific API integration beyond these supplied requirements, developer must resolve that eligibility question; do not claim compliance with an unverified rule.

## Dependencies, cost and availability

Open-source React/Router/Vite/Tailwind/Lucide, Express/Mongoose/Zod/Socket.IO and test packages; MongoDB7/Nginx/Node container images. Third-party licenses and terms apply; no ownership of upstream code is claimed. Browser STT may use browser-provider network processing and has browser/region/permission availability limits. Hindi TTS depends on installed voices. No raw audio is stored by this application. Optional Google Fonts may use external network; system fallbacks remain.

Gemini is optional, backend-only and absent from evaluator defaults. No live Gemini validation is claimed. A key pasted into chat was not used/copied; revoke and replace it through secure local configuration before any future bounded live test. Do not include keys in deck/video/logs. Model availability, terms, quota and billing require current verification before enabling. No free-tier/pricing/SLA guarantee or paid-provider spend is assumed. Public demo stays keyless. Hosting, domain, TLS operation and video distribution can add costs; no infrastructure was provisioned.

Refreshed M6 npm audits: backend production0; frontend production2 moderate package findings. Each full development tree has8 findings (5 moderate,1 high,2 critical). React Router6.30.6 advisory applicability and IDs are preserved in TESTING/walkthrough: internal/backend-owned navigation and no SSR/hydration reduce current exposure, but vulnerable versions remain. Dev/test servers are not shipped as production processes. Separate tested maintenance is needed; no forced upgrade was made. Residual risks require developer review before public publication.

## Limitations and proposed pilot

This is fictional-data demo authentication (24-hour tokens), single-instance event/rate-limit infrastructure, bounded trip overview and 15-minute draft expiry. It is not production identity, payments, offline speech, background activation, GPS or fleet-scale assurance. Unknown categories/malformed amounts require clarification. One wrong but valid recognized amount still needs user review. Physical5/5 is not comprehensive accuracy, noise, accessibility or cross-device validation. Some requested responsive screenshots remain unavailable under browser restrictions. Public HTTPS/ingress/security/provider budgets have not been validated.

**Proposed pilot, not performed:** seek consent from2 small fleet owners and5 drivers, with anonymized/fictional or explicitly authorized records, only at parked stops. Baseline1 week of usual recording, then1 week using the prototype with manual reconciliation. Proposed feasibility targets:20 supported entries per driver,100% explicit confirmation on saved entries, zero duplicate confirmed batches in reviewed samples, record median entry time and correction/clarification rates. Targets are hypotheses; no achieved savings/adoption/revenue is claimed. Measure transcription separately from parsing and confirmation, report sample size/device/network/noise, and stop/review on any financial mismatch. Do not generalize a tiny pilot to India-wide accuracy.

## Public repository approval boundary

Suggested name: **ChalakSaathi**. Suggested description: “Hindi/Hinglish voice-first trip expenses for truck drivers and small fleets, with explicit confirmation, MongoDB persistence and a live owner ledger.” Suggested topics: `hackathon`, `hindi`, `voice-interface`, `expense-tracker`, `react`, `express`, `mongodb`, `docker-compose`.

No owner/account was established from Git (no remote). Developer must select the GitHub owner and approve public publication after reviewing source/history/security/materials. Then, from the root, these are next steps, **not commands already executed**:

```powershell
# After explicit publication approval, select your intended owner, then:
gh repo create OWNER/ChalakSaathi --public --source=. --remote=origin
# Set description/topics in GitHub or with gh repo edit after creating it.
git push -u origin HEAD
```

Replace OWNER; never run placeholders literally. Verify the logged-in account/organization permissions first. Verify repository visibility and links without authentication, clone the actual public URL into another new directory, build/start a separate project/volume/loopback port, and check health plus one confirmed/replayed synthetic scenario. Keep the repo public for the required evaluation period (exact period must be checked on dashboard). No public push or repo creation has occurred during M6 preparation.

## Optional HTTPS plan — no provisioning performed

Ask developer for approved Linux host, domain and budget. Before reusing infrastructure, inspect CPU/RAM/disk, services and ports; do not disrupt RapidPost or existing sites/certificates/databases/volumes. Use a separate directory, Compose project and persistent Mongo volume. Bind the app to a loopback port behind an approved host reverse proxy with a valid HTTPS certificate; never expose backend5000/Mongo27017 or dev servers. Keep frontend/API/socket same-origin and preserve Host, forwarded scheme/address and WebSocket upgrade through both proxy layers; verify one-hop trust assumptions at the actual topology.

After authorized deployment, test HTTPS microphone permissions, origin rejection, CSP, polling/WebSocket, linked-owner refresh, no-write-before-confirmation, one saved batch, restart persistence/replay and keyless fallback. Review ingress limits, process memory/disk, backups and provider budgets before public exposure. Current localhost evidence does not certify hosting. If time is short, leave live URL unavailable and prioritize mandatory repo/video/PDF.

## Final developer checklist

- [x] M5.2 functional baseline approved; physical5/5 recorded separately from215/64 automated results.
- [x] Source feature freeze, evaluator quickstart and factual submission/demo/pitch content prepared.
- [ ] Review exact local release commit and clone evidence in walkthrough; accept documented dependency/privacy limits.
- [ ] Revoke the chat-exposed credential; keep optional public demo keyless.
- [ ] Select repository owner, authorize publication, verify public URL and repeat minimal public-clone startup.
- [ ] Record/edit/upload actual video <=180s; check sound, permissions, no credentials/real data, public/unlisted access.
- [ ] Render pitch as searchable-text PDF <=30 pages /10MB; inspect it and verify dashboard limits. PITCH_CONTENT.md is content only, not a finished deck/PDF.
- [ ] Replace placeholders with verified repo/video/PDF links; live URL only if separately deployed and tested.
- [ ] Confirm deadline/rules on official dashboard and review complete submission.
- [ ] Developer submits before November30,2026,11:59PM IST; verify receipt. Agent has not submitted.

**Mandatory submission remains incomplete until the outstanding public repository/video/PDF and developer review gates are satisfied.** No automatic submission or Round3 work is authorized.
