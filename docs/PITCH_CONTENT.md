# ChalakSaathi — factual pitch content

Suggested **9 slides**, then export a text-readable PDF. This is source content, not a generated deck or inspected PDF. Supplied limits:<=30 pages and10MB; confirm them on the submission dashboard. Use real screenshots only if recorded/exported with permission; no screenshot is required to tell this story accurately. No market research, pilot or revenue has been performed.

## 1 — Product and intended users

**ChalakSaathi — Speak. Track. Settle.** Hindi/Hinglish trip-expense recording for commercial truck drivers and small fleet owners. Safely parked use only. Prototype built for Scaler × Wispr Flow Build for Bharat.

## 2 — Problem hypothesis

Fuel, repairs, food and toll payments occur across a trip. Retrospective cash notes can be incomplete; drivers and owners then reconstruct spend at settlement. Typing at a stop can be inconvenient. These are the brief's problem assumptions; no interview count, percentage loss or survey result is established. Validate with users before claiming business impact.

## 3 — Working solution

Speak → review recognized text and amounts → clarify/correct → explicitly confirm → durable ledger → linked owner refresh. Demonstrated example: fuel3000 +maintenance450 +food200, correct food to300, one₹3750 batch,₹11250 remaining from₹15000. Show actual pending/saved/owner states only. Balance is backend-computed, not an LLM answer invented from context.

## 4 — Reliability and financial design

Rules-first finite Hindi/Hinglish parsing, whole-expression money grounding, targeted clarification and contextual rejection. Integer paise, schema validation, durable drafts, revision/CAS checks, stable commit IDs and replay protection. Model has no database authority. MongoDB batch persistence precedes success; authenticated Socket.IO invalidates owner reads. Demo capability auth and single-process infrastructure are prototype limits, not production security certification.

## 5 — Addressable market: assumptions requiring verification

Initial **beachhead hypothesis**: Hindi-speaking owner-operated/small road-freight fleets that reconcile trip advances and cash spend. No verified India-wide truck/driver/fleet count or market valuation is supplied. Do not present unsourced numerical TAM/SAM as researched fact.

Bottom-up planning model (illustrative assumptions only): SAM = verified reachable small fleets × eligible drivers per fleet; annual revenue opportunity = consenting paying fleets × assumed annual price. For a hypothetical pilot10 fleets ×5 eligible drivers =50 potential users; neither number describes an acquired customer. Hypothetical₹500/fleet/month ×10 fleets =₹60000/year before costs; **this is arithmetic on unvalidated assumptions, not forecast/revenue/pricing commitment**. Replace with dated authoritative transport statistics and actual willingness-to-pay research before making investment claims, or present only the qualitative beachhead. Define geographic/language/fleet-size exclusions and avoid counting all registered vehicles as reachable buyers.

## 6 — Dependencies, cost and availability risks

Optional Sarvam saaras:v4 STT and bulbul:v4-flash MP3 TTS use backend-only credentials, user consent, workspace allowlisting and persistent cost reservation. Manual recording stop, transcript review/Send and explicit confirmation are required. Browser speech/typed fallback stays available. No streaming or automatic end-of-speech/submission is released. Developer observed significantly better Sarvam experience on the tested setup, not a comprehensive benchmark. Browser SpeechRecognition (not Wispr SDK/API) may use network/browser-provider processing and varies by browser/region; Hindi TTS depends on installed voices. No application raw-audio retention. Optional backend Google Gemini uses @google/genai; keyless deterministic mode is the evaluator default. No live Gemini verification, model availability, free-tier allowance or unit-price guarantee is claimed. Recheck provider terms, current model/prices/quotas before enabling. Application uses open-source web/server libraries plus Node/Nginx/Mongo container images and optional Google Fonts; upstream licenses apply. Fonts have system fallbacks. Hosting, domain, monitoring/backups and distribution can incur costs.

Proposed cost model: monthly fixed infrastructure + model requests × current provider price + operational/support cost. Capture measured request volumes in pilot before estimating margin. Do not imply unlimited free speech/API availability. Keep a public demo keyless; provider budgets/access restrictions need separate review. Router production advisories and high/critical dev-toolchain advisories remain documented, with upgrade work deferred to a tested maintenance step.

## 7 — Evidence: distinguish test types

M5.3 release automated baseline:247 backend,84 frontend, zero failures/skips; real MongoDB/Socket.IO; production build; keyless Docker and restart/replay. M6 fresh-clone result/ref appears in walkthrough, with HTTP shells explicitly distinct from rendered UI. Developer-reported M5.3 physical acceptance:11 PASS,1 PARTIAL,0 FAIL (manual stop/Send remain); historical M3/M4 approvals retained. No device/browser details were supplied with M5.2 acceptance. These are not comprehensive speech/noise/cross-device accuracy measurements, user adoption or production load/SLA evidence.

## 8 — Proposed go-to-market and impact validation

No customers/revenue/pilot claimed. Recruit consenting small fleet owners through local transport associations or direct outreach after the hackathon; test at parked stops. Begin with2 owners/5 drivers, baseline usual recording and then a small assisted trial. Proposed feasibility targets:20 supported entries/driver and100% explicit confirmation for sampled saved entries; investigate every financial mismatch or duplicate. Measure median entry time, correction/clarification frequency, omitted expense recall, reconciliation effort and subjective ease; disclose sample size/devices/connectivity and failures. PRD percentage improvements are hypotheses, not achieved outcomes. Interview willingness to pay before choosing subscriptions or another revenue model.

## 9 — Future plans and request

Near term, after release review: pilot consent/privacy design, broader physical/accessibility tests, dependency maintenance, production identity and ingress/provider controls. Later hypotheses: offline/PWA speech options and wider language/fleet support; no background driving assistant, GPS or native integrations implemented. Request feedback and pilot introductions, not a claim of commercial scale. Finish with verified public repo/video URLs only; optional HTTPS URL only after deployment tests. Developer reviews/submits the entry; no Round3 code is included here.
