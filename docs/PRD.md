# ChalakSaathi — PRD v1.0
## Problem and users
Small Indian fleet owners and long-haul truck drivers struggle to record cash expenses at fuel stations, loading points and rest stops. Delayed entries cause forgotten expenses and settlement disputes. Hindi/Hinglish speech reduces typing and literacy barriers. Use only when safely parked; hands-free does not guarantee safety.
## P0 scope
Demo role selection; actual microphone input and spoken feedback; multi-expense extraction, clarification, correction, cancellation and explicit spoken confirmation; persistent expense history; trip advance, totals and balance; owner dashboard and ledger; keyless Docker startup. Hindi first, English UI option. Owner synchronization via polling or Socket.IO.
## Hero workflow
With a ₹15,000 advance and zero expenses, say “Diesel 4500, puncture 350 aur khana 200.” Pending total ₹5,050. Say “Diesel 4200 tha.” Revised total ₹4,750. Say “Haan save kar do.” Save exactly one batch. Ask “Kitna paisa bacha hai?” Answer ₹10,250. Owner sees the same records.
## Requirements
Categories: fuel, toll, food, maintenance, loading, parking, other. Ask for missing amount/category; never guess. Support common Hindi number words and Devanagari digits. No writes before confirmation. Read-only queries: today, trip, category, last expense, advance and balance. No raw audio retention by default. Report errors truthfully. Demo data must be isolated.
## P1/P2
P1: Socket.IO, check-ins, language settings, PWA, richer filters. P2: native Bluetooth, background activation, offline STT, GPS/ETA, mechanic discovery, production onboarding. Do not implement before core works.
## Success
Working voice-to-record workflow, accurate deterministic totals, fresh clone Docker startup without secrets. Pilot hypotheses only: 70% faster entry, 90% supported command accuracy, 50% fewer missing records, 30% faster settlement. No measured claims until tested.
## Submission
Public repo, public/unlisted YouTube <=3 minutes, text-readable PDF <=30 pages and 10 MB, optional public HTTPS live link. Deck: problem/solution, addressable market, dependencies and cost/availability risks, GTM. Verify market and pricing before claiming. Round 3 continues same idea. Deadline Nov 30, 2026; verify exact time on dashboard. Submit is final after verification.
