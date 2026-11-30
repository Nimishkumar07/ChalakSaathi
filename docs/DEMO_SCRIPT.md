# ChalakSaathi — video script (maximum 180 seconds)

Release baseline: **M5.3 2b06be8**. Use manual Stop, review and Send for **every** Sarvam utterance, including confirmation. Do not demonstrate automatic silence stopping or automatic transcript submission. The examples describe expected validated values, never prerecorded substitutes. Optional enhanced speech uses saaras:v4 STT and bulbul:v4-flash TTS with private backend configuration; browser/typed fallback remains available. If the existing recorded demo does not show Sarvam, label it accurately and do not imply it does.

Target **170 seconds**, leaving10 seconds of margin. This is a recording plan, not a recorded video. Record actual app/microphone results, not mocked screens or substituted audio. Use a safely parked setting, fictional demo, supporting browser and working Hindi TTS. Start recording only after testing microphone permissions; hide tokens, developer tools, environment files and private tabs. Make text readable on a phone. If a capture fails, correct it honestly or re-record; never fabricate successful recognition.

| Time | Actual screen/action | Suggested narration |
| --- | --- | --- |
| 0–15s | Landing, product name | “ChalakSaathi helps truck drivers record trip expenses in Hindi or Hinglish, while parked, and share a confirmed ledger with a small fleet owner.” |
| 15–30s | Explicit new driver demo;₹15000, zero saved;open linked owner | “Cash notes are easy to miss. This fictional workspace starts with a ₹15000 advance. The linked owner sees only confirmed expenses.” |
| 30–48s | Mic: तीन हजार का डीजल भरवाया | “I speak naturally. The app shows the recognized words and fuel ₹3000 for review. Nothing has been saved.” |
| 48–66s | Next mic: पंचर बनवाने में साढ़े चार सौ लगे | “A separate capture adds maintenance ₹450 to the same draft:₹3450.” |
| 66–82s | Mic: और खाने में दो सौ | “Food ₹200 brings the draft to₹3650.” |
| 82–100s | Mic: नहीं खाना तीन सौ का था;show food300,total3750 | “I correct food to₹300. It replaces the prior amount instead of adding another expense.” |
| 100–119s | Briefly show unchanged linked owner;return andmic:हाँकरदो | “Only explicit confirmation permits a database write.” Speak **हाँ कर दो** with natural spaces. |
| 119–137s | Saved state, linked owner autoupdate,ledger;balancequery if time | “One batch,₹3750 confirmed,₹11250 remaining. The owner automatically reloads the same persisted totals. Reload preserves the record.” |
| 137–154s | Separate unsaved capture:पंचर बनवाने में430सौ रुपए लगे,answerसाढ़ेचारसौ;cancelरहनेदो | “Malformed money is not guessed. The assistant asks only the amount. I can answer or cancel; cancellation leaves the confirmed ledger unchanged.” Use natural spacing when speaking; do not confirm this demo draft. |
| 154–170s | Architecture diagram and verified repo/endcard | “Rules work without an AI key. Optional Gemini parses only; the backend validates integer paise, confirmation and replay-safe writes.247 backend and84 frontend automated checks passed; M5.3 physical acceptance was eleven pass and one partial. This is a prototype, with browser speech limits.” |

If time/recognition latency exceeds the slot, omit the optional balance query or shorten narration; do not speed financial previews beyond readability. Keep total <=180 seconds including intro/outro. The exact scenario must show actual₹3750/₹11250 results in a fresh workspace; never reuse a nonzero ledger as if fresh. If mentioning the original hero, it is a separate fresh-workspace₹4750/₹10250 example; do not mix amounts.

Before upload: listen to Hindi audio, confirm no mic/TTS feedback, review all totals and owner transition, remove personal tabs/credentials, check duration and public/unlisted accessibility. No submission URLs exist until the developer records/uploads and verifies them. No noisy-road, universal accuracy, production-scale, user-adoption or live Gemini claim belongs in the narration.
