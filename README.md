# ChalakSaathi

Voice-first expense tracking for Indian truck drivers and small fleet owners, built for the Scaler × Wispr Hackathon 2026. Hindi/Hinglish commands use deterministic rules with optional server-side Gemini parsing. Expenses require explicit confirmation; the backend validates, computes integer paise and persists to MongoDB before reporting success. The owner dashboard receives authenticated Socket.IO invalidations and reloads authoritative totals.

## Run the keyless demo

Requirements: Docker with the standalone `docker-compose` command available on this host.

```powershell
docker-compose up -d --build
```

Open http://localhost:3000. Choose the driver or owner demo explicitly. A new demo creates an isolated fictional workspace, sample trip and ₹15,000 advance. Switching roles continues the same ledger. “Open owner in new tab” opens that workspace's authorized owner view; creating an unrelated demo in another tab creates a different ledger.

No `.env` file or API key is required. MongoDB data uses a named volume. Stop with `docker-compose stop`; do not remove volumes containing records you want to retain.

This is a public prototype with fictional data and demo authentication, not a production identity system. Do not enter real personal or financial information. Use only while safely parked. Speech recognition depends on browser/network services; Hindi playback depends on installed voices. Text input remains available. Localhost supports browser microphone testing; public hosting requires HTTPS and separate authorization to deploy.

## Routes

- `/driver`, `/driver/expenses`, `/driver/trip`, `/settings`: driver UI.
- `/owner`, `/owner/trips`, `/owner/expenses`: owner UI; trip detail links use server-provided IDs.
- `/diagnostics/speech`: browser STT/TTS checks.
- `/diagnostics/voice-engine`: anonymous deterministic diagnostic; confirmations never write expenses and optional Gemini is disabled here.
- `/diagnostics/expenses`: authenticated financial diagnostic that can write synthetic expenses after confirmation.
- `/api/v1/health`: actual database connectivity via Nginx.

Technical diagnostics are grouped in the footer/developer tools. These tools are not substitutes for physical audio acceptance.

## Local development and verification

Node.js 22 is used by Docker. Install both trees with `npm ci`. For local backend development, copy `.env.example` to `backend/.env`, set `MONGODB_URI` to your reachable local MongoDB and run `npm run dev` in `backend`; run `npm run dev` in `frontend`. Vite proxies API and Socket.IO requests to port 5000. Keep browser requests on the frontend origin.

Optional `GEMINI_API_KEY` and `GEMINI_MODEL` belong only in the backend environment. The root Compose configuration intentionally starts keyless and does not automatically inject an `.env` key. A separately configured local Compose override may pass backend environment variables; do not put keys in frontend variables, images or Git. No live Gemini verification is claimed.

```powershell
# Root: dedicated integration MongoDB, separate from demo data
docker-compose -p chalaksaathi-m2tests -f docker-compose.integration.yml up -d --wait
# backend/
$env:M2_TEST_MONGODB_URI='mongodb://127.0.0.1:27018'
npm test
# frontend/
npm test
npm run build
```

Without `M2_TEST_MONGODB_URI`, database/socket integration suites are skipped and must not be reported as passed. No lint script is configured. Full test results, remaining dependency advisories, manual acceptance and milestone history are in [docs/TESTING.md](docs/TESTING.md) and [docs/walkthrough.md](docs/walkthrough.md). Architecture, contracts and scope are in `docs/`; milestone prompts are in `prompts/`.

M0–M4 are approved. M5 release hardening is conditionally complete with browser/physical acceptance and documented dependency risks pending developer review; M6, public deployment and hackathon submission require developer approval. Submission deadline supplied by the developer: November 30, 2026, 11:59 PM IST.

Current local hotfix review: **M5.2 on http://localhost:3007**, in a separate keyless verification stack with retained data. Earlier services/volumes were not reset. M5.1 physical testing reported natural-speech/recovery failures; M5.2 now has **215 backend and 64 frontend automated passes**, with targeted developer physical acceptance still pending. See the current TESTING/walkthrough sections; automated text fixtures do not establish microphone accuracy, live Gemini or public-deployment readiness. M6 requires acceptance and separate authorization.
