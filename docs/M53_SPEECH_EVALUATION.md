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

# M5.3 speech evaluation and secure local setup

November30,2026 (IST). **Experimental branch only: feat/sarvam-speech-provider**, isolated from reviewed public release `a6176a106c9932976e7ec4ed7639caa5d99e6998`. Main/public release and the developer's existing README edit were preserved. Do not merge/publish this branch without explicit approval. The developer reports the successful release demo is already recorded; that is not M5.3 physical acceptance. Submission deadline remains November30,2026,11:59PM IST. Keep the verified release if enhanced speech fails or physical testing cannot be completed in time.

## Official documentation checked

- [Saaras model](https://docs.sarvam.ai/api/api-guides-tutorials/models/saaras) and [REST STT](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/rest-api): `saaras:v4`, multipart `/speech-to-text`, `file`, `model`, `language_code`, `mode`; short clips, native PCM WAV supported. Modes transcribe/codemix/verbatim are configurable. No benchmark superiority or measured best mode is claimed.
- [Bulbul model](https://docs.sarvam.ai/api/api-guides-tutorials/models/bulbul), [REST TTS](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api) and [official voices](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices): `bulbul:v4-flash`, `/text-to-speech`, MP3 output, `aayan_hi_conversational` selected from the Hindi conversational catalog. Other explicitly supported catalog choices: `amit_hi_conversational`, `roopa_hi_conversational`. Existing browser voice selection remains independent.
- [Pricing](https://docs.sarvam.ai/api/getting-started/pricing): observed pay-as-you-go STT₹0.49/minute, billed per second; Bulbul v4 Flash₹2/1000 characters; excludes GST. These are published rates checked on this date, not a free-tier guarantee or verified invoice. Recheck account/model/prices before enabling paid use.

## Secure opt-in configuration

Default Compose remains **keyless browser STT + browser TTS**. Gemini remains independently optional/off. No dependency or service was added. `.env.example` lists all speech variables, with browser defaults and zero cost budget. Keys belong only in an ignored local environment file, never frontend variables/images/Git/logs/chat.

```ini
STT_PROVIDER=browser
TTS_PROVIDER=browser
SARVAM_API_KEY=
SARVAM_STT_MODEL=saaras:v4
SARVAM_STT_LANGUAGE=hi-IN
SARVAM_STT_MODE=transcribe
SARVAM_TTS_MODEL=bulbul:v4-flash
SARVAM_TTS_LANGUAGE=hi-IN
SARVAM_TTS_SPEAKER=
SARVAM_TTS_PACE=0.95
SARVAM_ALLOWED_WORKSPACES=
SARVAM_GLOBAL_BUDGET_PAISE=0
```

Empty speaker selects official `aayan_hi_conversational`. Supported STT languages are hi-IN/en-IN; TTS is Hindi. Models are intentionally limited to the requested v4 models. Invalid model/mode/voice/pace fails closed. Modes transcribe/codemix/verbatim are implemented; **transcribe is a provisional default, not selected by a human-recording comparison**.

To enable locally, create a private fictional workspace while keyless, obtain its workspace ID (not a bearer token) from your authorized session, and allowlist only that ID. Choose the providers independently, set the key locally, and choose an explicit positive lifetime reservation cap in integer paise. In the UI, expand “वैकल्पिक Sarvam आवाज़”, read the third-party processing disclosure and explicitly consent/check availability. There is no paid call or permission prompt on initial load. Browser fallback remains one explicit action; typed input stays available.

Use the checked-in `docker-compose.sarvam.example.yml` **only with an isolated loopback base configuration/project**, as used below. It passes only backend speech configuration from a separately ignored env file. Do not enable it on the unrestricted public demo or reuse a production/main Compose project. For example, once your local isolated base exists:

```powershell
# Replace the base/env paths with your own isolated files; do not print compose
# config/environment values when a key is configured.
docker-compose --env-file .env.sarvam.local -p chalaksaathi-m53-private -f .verification/m53-keyless/docker-compose.yml -f docker-compose.sarvam.example.yml up -d --build
```

The actual automated candidate uses an isolated snapshot at the parent workspace's `.verification/m53-keyless`, project `chalaksaathi-m53-keyless`, loopback3010 and its own retained Mongo volume. Its locally generated live overlay held a **key placeholder only**, one synthetic workspace ID, both Sarvam providers and a300-paise (₹3) reservation cap. It loaded the already securely configured developer env file. Only two live TTS requests were made. The overlay was then removed from the running configuration: **the candidate is back to browser/browser with both Sarvam and Gemini keys absent**. No environment file was copied into the branch/snapshot; no values are recorded here.

### Cost and data controls

Both endpoints require a current authenticated driver, configured provider/key, explicit workspace allowlist and positive budget. Per-workspace combined speech limit12/minute, at most2 simultaneous paid jobs per process, existing authenticated global limits retained. A MongoDB `SpeechUsage` document atomically reserves a **deployment-wide lifetime** total before calling the vendor:2paise per started STT second and1paise per synthesized character. This deliberately overestimates the checked published rates. Failures/cancellations are not refunded; reserving does not claim a vendor charge. Process restart, new token or new workspace cannot reset the counter. Multiple deployments/databases and other clients using the same vendor account need separate account-level budget controls. Do not reset/delete counters or volumes to replenish a budget.

Recording is user initiated, native supported MIME is negotiated with MediaRecorder, tracks are released, and the browser decodes/resamples to mono16kHz16-bit PCM WAV. Capture stops after10seconds; backend validates exact WAV structure/data length and a12second/384044-byte maximum. Malformed MIME/header/size/duration is rejected before paid usage. Local decoding is bounded5seconds, permission wait12seconds, client request18seconds, provider15seconds. No streaming service/Python infrastructure or new dependencies.

Cloud transcripts are displayed for review and require explicit Send before a conversation turn, including spoken confirmation. No uncertain transcript is silently sent or saved. An STT/provider error does not resubmit a previous command. Financial confirmation and persistence remain separate unchanged contracts.

TTS accepts only a current session/request/revision reference and loads the authorized persisted assistant response; it rejects arbitrary text, foreign/expired/stale/committing sessions. Hindi words and number pronunciation text are formatted deterministically from that response. Server financial totals are never recalculated by a model or speech service. Long responses (>600 generated characters) use browser playback. MP3 responses are no-store. Browser playback remains the fallback for provider/timeouts/audio failures; stale/foreign response references are not spoken as fallback.

One response blob (<=1MB) is held in browser memory for replay eligibility of60seconds, replaced on response change and discarded on provider/token/unmount changes. No localStorage/IndexedDB/audio database or server financial-audio cache. Object URLs and active audio are released on completion/stop/interruption. Static settings voice tests stay on the existing browser adapter. Auto-speak off generates no audio without explicit replay; changing it off stops pending playback. Mic starts cancel synthesis and playback; speech playback cancels capture. No automatic listening restart. Application non-retention is not a promise about Sarvam/browser-provider retention policies; review their terms before private use.

## Clarification regression: actual evidence vs reconstruction

Developer-reported primary texts: `पंचर बनाने में 450 लगे` → amount question; `आरएस 400` →400/450 conflict; `400` →incorrectly asks category again. Exact original alternatives were **not supplied**. With no conflicting alternatives, the original first phrase is already clear; do not attribute every initial amount question to STT or this parser.

The real old engine was reproduced using explicit **synthetic alternatives**450/400 for the first phrase and450 for the next amount-only response. The second conflict queued a new category-less unresolved expense behind the established maintenance question. A clean400 completed maintenance but left the artificial extra question; the next amount answer asked category. This reproduces the state-loss mechanism without inventing an original browser recording.

Fix: an amount-only conflicting answer now retains the active known category and existing correction target rather than appending another incomplete proposal. Deferred valid items/other draft rows survive. Currency prefixes आरएस/आर एस/Rs./INR/₹ normalize safely; numbers are never fuzzily repaired. A clean400 resolves exactly one maintenance40000-paise item, with no residual question or preconfirmation write. Genuine category changes, explicit new additions and queued unrelated incomplete items retain their prior safeguards. Typed and real MongoDB/CAS persistence tests cover this path.

## Actual verification types

| Configuration | Automated simulated lifecycle | Actual M5.3 human/provider observations |
| --- | --- | --- |
| Browser STT + Browser TTS | PASS; all baseline and new capture/response guards | No new human M5.3 check; previous M5.2 physical acceptance remains separate |
| Sarvam STT + Browser TTS | PASS; capture, review-required transcript, explicit submission and browser playback | No human recordings supplied; no live STT call |
| Browser STT + Sarvam TTS | PASS; browser capture to referenced playback and interruption | Two actual TTS HTTP requests from typed/synthetic authorized responses; microphone/audible output not tested |
| Sarvam STT + Sarvam TTS | PASS; simulated capture/review/playback, cleanup and auto-speak-off | TTS HTTP results only; no live combined STT→TTS or human acceptance |

Agent live TTS observations, same isolated authorized server responses:

| Response | Characters | HTTP/format | Audio bytes | End-to-end request ms |
| --- | --- | --- | --- | --- |
| Pending maintenance₹450 |73 |200,audio/mpeg,valid MP3 signature,no-store |82944 |2054 |
| Confirmed balance₹11250 |50 |200,audio/mpeg,valid MP3 signature,no-store |44928 |878 |

**No audio was persisted or listened to by the agent.** Pronunciation, monetary audibility, naturalness, Hinglish quality, playback startup latency and microphone feedback remain physical checks. Two samples are not an SLA. Actual server ledger stayed one375000-paise batch/1125000 balance.123 total characters reserved123paise (₹1.23) under the₹3 cap; published pay-as-you-go estimate₹0.246 before GST, actual account bill/credits not inspected. An initial local overlay-generation mistake yielded browser defaults because the allowlist name was malformed; the guard prevented any provider call. Corrected local overlay produced the two successes; this was a verification-fixture fix, not bypassing the guard.

## Human comparative matrix — all observations pending

Safely park. Use fictional data and an explicitly isolated workspace. For amount-only/correction/confirmation commands establish the indicated context first. Do not mix the original₹4750 hero with the separate₹3750 scenario. For each command record: device/browser/date; actual primary and supplied alternatives; expected vs actual category/paise; clarification asked; errors; STT request time, interpretation time, TTS request/playback-start time separately; observer result. Never log keys/auth headers.

Compare browser recognition on repeated spoken commands with Sarvam transcribe/codemix/verbatim using developer-controlled recordings when available. Browser SpeechRecognition cannot accept an arbitrary audio file through this app, so label separate browser captures as non-identical audio; do not pretend a paired waveform benchmark. No recordings were supplied in this milestone. Do not choose a winning mode until actual monetary-error observations justify it.

| # | Command | Required context / expected interpretation |
| --- | --- | --- |
|1|डीजल में 3000 लगे|Fresh draft;fuel300000paise|
|2|तीन हजार का डीजल भरवाया|Fresh;fuel300000|
|3|Diesel mein 4500 lage|Fresh;fuel450000|
|4|पंचर बनाने में 450 लगे|Fresh;maintenance45000,unless real conflicting evidence|
|5|पंचर बनवाने में चार सौ लगे|Fresh;maintenance40000|
|6|पंचर बनवाने में साढ़े चार सौ लगे|Fresh;maintenance45000|
|7|आरएस 400|Active maintenance amount question;40000,category retained|
|8|आर एस 450|Same context;45000|
|9|Rs. 400|Same context;40000|
|10|₹400|Same context;40000|
|11|डेढ़ हजार रुपए|Active fuel amount question;150000|
|12|टोल में 250 लगे|Fresh;toll25000|
|13|खाने में दो सौ लगे|Fresh;food20000|
|14|unloading 500|Fresh;loading50000|
|15|अनलोडिंग में 700 लगे|Fresh;loading70000|
|16|Diesel 4500, puncture 350 aur khana 200|Fresh;three items,total505000|
|17|नहीं डीजल 4200 था|After#16;replace fuel,total475000|
|18|नहीं खाना तीन सौ का था|After fuel3000+maintenance450+food200;food30000,total375000|
|19|कितना पैसा बचा है|After one confirmed375000 batch/1500000advance;1125000balance|
|20|हां सेव कर दो|Complete reviewed draft only;one batch,explicit confirmation;cloud transcript requires Send|
|21|नहीं|During amount clarification;reject only active proposal,keep other valid rows|
|22|रहने दो|Cancel whole unconfirmed draft;confirmed ledger unchanged|
|23|पंचर 430 सौ|Clarify maintenance amount;never guess430/43000|
|24|पिक्चर बनाने में 4.500 लगे|No invented maintenance or amount;clarify unknown fields|
|25|खाने में 400 लगे; then separately 450|Record actual400/450 transcription contrast;real alternative conflict must clarify|
|26|डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे|Fresh;fuel300000,maintenance45000,food20000,total365000;replace400|

The table specifies words to say; do not dictate punctuation as words. Record natural Hindi/Hinglish speech and the actual returned words. A syntactically valid wrong amount can still require human correction; this work does not establish acoustic improvement.

## Short acceptance checklist before any merge

1. Reproduce the amount-question/conflict/clean400 sequence; no lost category, correction target, other draft rows or phantom queue. Also reject4.500/430सौ safely.
2. Run the matrix with real audio; compare transcribe/codemix/verbatim and record actual monetary errors. Default remains provisional until evaluated.
3. Check all four STT/TTS combinations physically: pronunciation450/3750/11250 and decimal/negative balances, Hinglish category words, response matching, explicit review/confirmation and persistent owner agreement.
4. Interrupt during permission, recording, decoding, transcription, synthesis and playback. Verify tracks stop, late results/audio stay suppressed, manual replay reuses audio, auto-speak-off stays silent, and a new microphone capture never records the assistant. Test permission denial/network/timeout/quota/missing-key fallback.
5. Confirm keyless Docker still starts with no env/key and public main remains unchanged. If enhanced speech is unreliable or deadline testing is incomplete, retain the already verified public release. Developer approval is required before merge/publish; no hackathon submission is performed here.
