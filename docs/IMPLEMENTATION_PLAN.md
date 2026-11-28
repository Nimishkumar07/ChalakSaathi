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
