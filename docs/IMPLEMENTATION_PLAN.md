# Implementation plan
Solo, estimated 18–25 focused hours, not guaranteed. Nov 27 foundation; Nov 28 voice/expenses/driver; Nov 29 owner/testing/deploy; Nov 30 submission. Reserve submission buffer. Verify actual deadline.
M0 (1–2h): scaffold, Docker, DB, health, speech feasibility. Gate: fresh startup and real browser voice test (manual if agent cannot access mic).
M1 (3–4h): speech adapters, rules, Gemini schema, conversation state. Gate: transcript tests and actual STT/TTS check.
M2 (3–4h): demo auth, expense batches, corrections, confirmation, idempotency, queries. Gate: hero workflow persists exactly once, balance correct.
M3 (3–4h): driver and landing UI, history, trip, localization, errors. Gate: mobile real voice workflow.
M4 (3–4h): owner dashboard, ledger, settlement, polling or sockets. Gate: same workspace updates after confirmation.
M5 (2–3h): automated tests, browser manual checks, authorization, clean Docker startup and persistence. Gate: report evidence and remaining limitations.
M6 (3–4h): README, public repo preparation, pitch deck content, demo script, optional deploy. Gate: verify links and limits; user submits.
Do not start next milestone without approval. If time runs short cut P1/P2, not voice, confirmation, persistence or Docker. No destructive commands on existing data.

## Current status — November 29, 2026 (IST)

| Milestone | Status and gate |
| --- | --- |
| M0–M2 | Approved; historical reports retained in walkthrough |
| M3 | Approved; developer performed 8/8 physical voice checks on November 28 |
| M4 | Approved; developer reported 8/8 manual acceptance, including automatic owner update without Refresh/reload |
| M5 | **Conditionally complete; awaiting explicit developer acceptance.** 131 backend + 54 frontend tests passed, zero skips; production build, isolated keyless Docker on 3005, exact Hindi hero, real MongoDB/Socket.IO and restart/replay passed. No confirmed release-blocking local defect remains. Remaining responsive screenshots/browser coverage and six targeted physical regression checks are listed in TESTING.md; browser automation was rejected because the current URL could not be verified. Two moderate frontend production router findings and separate dev-toolchain findings remain documented. Missing screenshots are an evidence gap, not a fabricated pass. |
| M6 | **Not started / approval required.** Public repository, HTTPS deployment decision/validation, demo video, pitch deck and final submission remain future authorized work. |

The supplied submission deadline is November 30, 2026, 11:59 PM IST. Do not use the original planning estimates above as completed-work claims. Existing M3/M4 approvals remain separate from M5 regression acceptance. No commit, push, deployment, volume deletion or submission was performed for M5. See walkthrough.md for the final implementation, command/results, advisory applicability and scope limitations.

## M5.1 hotfix status — November 29, 2026 (IST)

After developer-reported M5 targeted acceptance, exploratory voice/429 issues triggered M5.1. **Implementation and automated gates complete; targeted physical acceptance pending.** Final results: 179 backend/63 frontend passes, zero failures/skips; production build and separate keyless Docker on 3006 pass. Sustained 20 cycles (40 voice-equivalent turns + 160 linked reads) had no unexpected 429; a separate bounded replay test confirmed rate protection/Retry-After and one actual batch. Natural Hindi, contextual cancellation, partial recovery and alternatives retain existing financial safeguards. See TESTING.md and walkthrough.md for evidence, changed contracts and remaining device/provider limitations. M6 remains not started; no public deployment, push, submission or data deletion was performed.

## M5.2 status — November 29, 2026 (IST)

M5.1 developer physical acceptance reported **3 PASS / 1 PARTIAL / 2 FAIL** (natural speech and conversational recovery failed). M5.2 supersedes its pending acceptance gate. **M5.2 implementation/automated verification complete; developer physical acceptance pending:** 215 backend + 64 frontend passes, zero skips/failures; production build and isolated keyless Docker on 3007 passed. The requested multi-capture ₹3750 scenario persists once with ₹11250 remaining and owner notification. Targeted malformed-number/alternative/clarification/rejection recovery and restart/replay passed as automated/API checks, not physical audio. See TESTING.md/walkthrough.md for exact evidence, commands, changed contracts and the five-step physical checklist. M6 remains not started; no public deployment, push, submission or data removal was performed.

## M6 current status — November 29, 2026 (IST)

M5.2 **fully approved**: developer reported 5/5 physical checks passed (natural speech, malformed-money recovery, multi-turn conversation, continuing during clarification, contextual cancellation). No device/browser/test-date details supplied; no broader accuracy or live Gemini claim. This supersedes historical pending statuses above. M6 is authorized for release checkpoint, literal clone verification, focused security review and submission materials. Functional source is frozen at `9bfe9a3`. No Round 3 development. Public remote absent; publication/HTTPS hosting/submission are not authorized by this preparation step. Final evidence and outstanding gates: SUBMISSION.md and current walkthrough.

M6 local preparation complete: reviewed release checkpoint32ec750; literal clone with independent retained Mongo volume on3008 passed both hero scenarios, actual polling/WebSocket, owner agreement, restart/draft/replay and keyless checks. Production image rebuild passed. Refreshed audits retain0 backend production/2 moderate frontend production and8 full-tree findings per package.215/64 baseline preserved, not rerun. No public remote, live HTTPS URL, recorded video or finished PDF; submission remains incomplete pending the explicit developer checklist in SUBMISSION.md. No Round3.

## M6 publication follow-up — November29,2026 (IST)

Developer approved local preparation and authorized public Nimishkumar07/ChalakSaathi. Publication of reviewed4b60f17 and full reachable history, unauthenticated API/web/clone checks, independent keyless Docker3009, one confirmed synthetic hero, owner agreement and duplicate prevention passed. Documentation update committed/pushed; source/dependencies/data unchanged. Full evidence:SUBMISSION.md. This supersedes historical publication-pending statuses. Video/finished PDF/rules/deadline/final submission remain developer actions; HTTPS/live Gemini unavailable/unverified. No infrastructure or further development.

## M5.3 isolated enhancement — November30,2026 (IST)

Developer authorized feat/sarvam-speech-provider from a6176a1, preserving main and recorded release demo. Targeted clarification/currency-context fix; optional authenticated/private-budget Sarvam STT and referenced-response MP3TTS implemented with browser defaults/fallback and no dependencies.247backend/84frontend passes,zero skips,production build,keyless3010,both real hero/restart/owner/replay checks. Two actual liveTTS HTTP samples passed; no recordings/liveSTT/mode comparison or physical M5.3 approval.26-command matrix and four-configuration physical checklist pending. See M53_SPEECH_EVALUATION/current walkthrough. No merge/push/deploy/submit; retain verified public release if deadline/reliability makes enhanced mode unsuitable. Developer approval required before integration.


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
