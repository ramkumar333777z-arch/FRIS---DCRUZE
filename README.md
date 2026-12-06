# FRIS — Firmware Risk Intelligence System

**Powered by Blockchain and Agentic AI.**

FRIS is a firmware security assessment platform for routers, CCTV cameras, IoT
devices, servers and embedded systems. It combines device discovery, CVE
intelligence, firmware analysis, patch verification and a transparent risk model,
then records each assessment in a tamper-evident audit log.

> **Current status: Phase 11 — integration, hardening and production readiness.**
> All twelve workflow steps are implemented and connected: registration, organization
> scoping, discovery, firmware evidence, the three agents, the orchestrator, the risk
> engine, the blockchain audit, recommendations and the PDF report. Phase 11 added an
> end-to-end suite that drives the real HTTP API from registration to report, fixed
> two defects found by that review (a stored-factor shape that made assessment history
> answer `500`, and a re-anchor that could erase a confirmed transaction), and audited
> the security posture. Results and remaining limits:
> [documentation/TESTING.md](documentation/TESTING.md).

---

## 1. What exists today

| Area | Status |
| --- | --- |
| Backend skeleton (FastAPI, config, logging, request IDs, CORS) | Working |
| Twelve-table schema via two Alembic migrations (up/down verified) | Working |
| `GET /api/v1/system/health`, `GET /api/v1/system/info` | Working |
| Auth API: register, login, `/auth/me` — bcrypt + JWT | Working |
| Organisation-scoped query layer (`services/inventory_service.py`) | Working |
| Demonstration seed with database-level demo labelling | Working |
| Nmap discovery: scope gate, authorisation, scan history, device upsert | Working |
| Device registration + inventory filters (`/devices`) | Working |
| Firmware metadata and server-side artifact hashing (`verified` vs `unverified`) | Working |
| Dashboard metrics and charts computed from stored rows (`/dashboard/summary`) | Working |
| CVE Intelligence Agent: NVD 2.0 client, CPE matching, execution records | Working |
| Offline mode and failed lookups recorded with their reason (no invented findings) | Working |
| Firmware Analysis Agent: container, entropy, signatures, components, indicators | Working |
| Skipped analysis runs stored with their reason (no artifact never means "clean") | Working |
| Patch Verification Agent: NVD range check, advisory reference, five patch states | Working |
| Skipped patch runs stored with their reason (nothing to check ≠ all patched) | Working |
| Orchestrator: three agents in order, isolated failures, per-agent run detail | Working |
| Risk engine: weighted factors, sum-to-score, stored hash, recomputable | Working |
| Blockchain audit: Solidity registry, Hardhat tests, anchor + verify round-trip | Working |
| Honest unconfigured state (`not_configured`, no transaction hash) | Working |
| Recommendations: rules with a cited evidence source, idempotent per device | Working |
| PDF report built from stored rows (score, findings, patches, recommendations) | Working |
| Backend test suite (250 tests) | Passing |
| End-to-end workflow suite (7 tests, registration → PDF → audit) | Passing |
| Contract suite (7 tests) | Passing |
| Landing page: hero, pipeline, capabilities, agents, stack, team, contact | Working |
| Register, sign in, sign out, protected `/dashboard` routes | Working |
| Dashboard overview + platform status, scheduled modules listed with phases | Working |
| Device discovery, firmware metadata and dashboard screens | Working |

Everything the interface displays is fetched from the running API. There are no
hardcoded metrics and no fabricated device, vulnerability or transaction data.

The dashboard reads real rows, so an organization with no scans sees zeros. Any
risk, CVE or patch figure stays at zero until the remaining analysis agents exist,
because nothing in the product fabricates an assessment.

### Demonstration data

`backend/scripts/seed_demo.py` loads a sample organization so the schema can be
explored before discovery exists. It is labelled in three places so it can never
be mistaken for a real assessment:

- `organizations.is_demo = true` for the seeded organization;
- `devices.data_source = 'demo'` on every seeded device;
- vulnerability rows use `source = 'demo_seed'` and `evidence_confidence = 'unverified'`.

No blockchain transaction is invented: the one audit row is stored as
`not_configured` with a NULL transaction hash. See
[documentation/SETUP.md](documentation/SETUP.md) for how to load or remove it.

---

## 2. Repository layout

```
FRIS/
├── backend/
│   ├── app/
│   │   ├── api/v1/routes/     HTTP endpoints (system, auth)
│   │   ├── core/              settings, logging, bcrypt/JWT helpers, domain errors
│   │   ├── database/          engine, session, declarative base, timestamp mixin
│   │   ├── models/            all 12 tables (devices, firmware, findings, risk, audit)
│   │   ├── schemas/           Pydantic request/response contracts
│   │   ├── services/          business logic reused by routes and agents
│   │   ├── agents/            three agents (Phases 5–7)
│   │   ├── orchestrator/      central agent sequencing (Phase 8)
│   │   ├── risk_engine/       transparent scoring (Phase 8)
│   │   └── main.py            application factory
│   ├── migrations/            Alembic environment and versions
│   ├── scripts/               seed_demo.py (demonstration dataset)
│   ├── alembic.ini
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── auth/              auth provider, route guard, session storage
│   │   ├── components/        small reusable UI pieces
│   │   ├── data/              contact + team content you maintain
│   │   ├── pages/             route screens
│   │   ├── layouts/           public, auth and dashboard shells
│   │   ├── services/          typed API client
│   │   ├── hooks/             data-loading hooks
│   │   ├── types/             TypeScript contracts mirroring the backend
│   │   ├── styles/            Tailwind entry + design tokens
│   │   └── assets/
│   ├── vite.config.ts
│   └── .env.example
├── blockchain/                Solidity + Hardhat registry (tests, local node)
├── documentation/             architecture, setup, API reference, phase plan
└── README.md
```

Architecture, data model and design decisions:
[documentation/ARCHITECTURE.md](documentation/ARCHITECTURE.md).

---

## 3. Requirements

- **Python 3.11+** (tested on 3.14)
- **Node.js 20+** and npm (tested on Node 26 / npm 11)
- Git Bash, PowerShell or any terminal
- Windows (tested) or Kali/Linux/macOS
- **Nmap 7.x** — required only for discovery. Install it (Windows installer from
  nmap.org, `sudo apt install nmap` on Kali) and make sure it is on `PATH`.
  Manual device registration and every other feature work without it.
- Internet access for CVE lookups (NVD). Optional: a free `NVD_API_KEY` raises
  NVD's rate limit; without one the client spaces requests 6 seconds apart. Set
  `CVE_OFFLINE_MODE=true` to disable lookups entirely.

No database server is needed: development and the test suite use SQLite.
PostgreSQL is a connection-string change, but it is not part of the tested path.

---

## 4. Run it

### 4.1 Backend (terminal 1)

```bash
cd backend

# 1. Create an isolated virtual environment (a private Python install for this project)
python -m venv .venv

# 2. Install dependencies
#    Windows / Git Bash:
./.venv/Scripts/python.exe -m pip install -r requirements-dev.txt
#    Kali / Linux / macOS:
#    ./venv/bin/python -m pip install -r requirements-dev.txt   (path differs: .venv/bin/python)

# 3. Create your local configuration from the template
cp .env.example .env

# 4. Generate a real SECRET_KEY and write it into .env
python -c "import secrets,pathlib;p=pathlib.Path('.env');t=p.read_text();p.write_text(t.replace('SECRET_KEY=replace-me-with-a-random-48-byte-value','SECRET_KEY='+secrets.token_urlsafe(48)))"

# 5. Create the database tables (runs both migrations)
./.venv/Scripts/python.exe -m alembic upgrade head

# 6. Load clearly-labelled demonstration data (optional, skip for an empty install)
./.venv/Scripts/python.exe -m scripts.seed_demo

# 7. Start the API
./.venv/Scripts/python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API: <http://127.0.0.1:8000>
- Interactive docs: <http://127.0.0.1:8000/docs>
- Health: <http://127.0.0.1:8000/api/v1/system/health>

On Kali/Linux the interpreter path is `.venv/bin/python`, and `pip` is normally
usable directly inside an activated venv (`source .venv/bin/activate`).

### 4.2 Frontend (terminal 2)

```bash
cd frontend
npm install          # already done if the folder has node_modules
npm run dev
```

Open <http://127.0.0.1:5173> for the landing page, then create an account at
`/register`. The dev server proxies `/api/*` to the backend on port 8000, so the
browser makes same-origin requests and CORS stays out of the way.

### 4.3 Run the tests

```bash
cd backend
./.venv/Scripts/python.exe -m pytest        # Windows — expects 250 passed
# .venv/bin/python -m pytest                # Kali/Linux
./.venv/Scripts/python.exe -m ruff check app tests   # lint
```

Windows users: the first `python -m pip` may be blocked by an Application
Control policy if `python` resolves to the Microsoft Store stub. Use
`python -m venv` (as above) rather than the `pip` shim.

---

## 5. Configuration

All backend settings live in one typed file, `backend/app/core/config.py`, and are
overridden by environment variables or `backend/.env`. See
[`backend/.env.example`](backend/.env.example) for every key. The frontend reads
only `VITE_API_BASE_URL` (see `frontend/.env.example`).

Secrets are never committed: `.env`, `*.key`, `*.pem` and the local database are
git-ignored.

---

## 6. Security posture

- Only assess networks and devices you own or are explicitly authorised to test.
- Discovery will use safe, standard host/service detection — never exploitation,
  credential attacks or stealth scanning.
- Firmware artifacts are accepted only from authorised sources and are hashed
  before analysis.
- CVE findings must come from NVD records with product/version matching; the
  platform will never invent a CVE or infer impact from a similar product name.
- No blockchain transaction is sent without an explicitly configured network and
  a user confirmation.
- No firmware image, password or confidential device detail is written on-chain;
  only hashes and assessment metadata.

---

## 7. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `pip: Permission denied` | Use `python -m pip` inside the project venv instead of the global `pip` shim. |
| `ImportError: DLL load failed ... _collections_cy` | A Windows Application Control policy blocks SQLAlchemy 2.1's compiled module. `requirements.txt` pins SQLAlchemy `<2.1`, which uses a pure-Python fallback. Re-run the install. |
| `sqlite3.OperationalError: no such table: users` | The migration has not run. From `backend/`: `./.venv/Scripts/python.exe -m alembic upgrade head`. |
| Registration answers 409 | That email already exists. Sign in instead, or use another address. |
| Signed out immediately after sign-in | The browser blocked `localStorage`, or `SECRET_KEY` changed between issuing and verifying the token (restart the API after editing `.env`). |
| Frontend shows "The API did not respond" | The backend is not running, or is on another port. Start it on 127.0.0.1:8000; the Vite proxy targets that address. |
| `Port 8000 is already in use` | Another process owns the port: `netstat -ano \| findstr :8000`, then stop that process or start the API with `--port 8001` (and update the proxy in `vite.config.ts`). |
| `Port 5173 is already in use` | Vite was configured with `strictPort`; stop the other dev server rather than silently switching ports. |

More detail: [documentation/SETUP.md](documentation/SETUP.md).

---

## 8. Documentation

- [Architecture & design](documentation/ARCHITECTURE.md)
- [Setup guide (beginner, step by step)](documentation/SETUP.md)
- [API reference](documentation/API.md)
- [Phase plan](documentation/PHASE-PLAN.md)
- [Database guide](documentation/DATABASE.md)
- [Agents](documentation/AGENTS.md)
- [Testing report & known limitations](documentation/TESTING.md)
- [Demonstration guide](documentation/DEMO.md)
- [Blockchain module notes](blockchain/README.md)

---

## 9. Known limitations

The full list, with the reason for each, is in
[documentation/TESTING.md](documentation/TESTING.md#known-limitations). In short:

- **No API rate limiting.** Authentication, discovery and agent routes accept
  repeated requests. Put FRIS behind a reverse proxy that limits `/api/v1/auth/login`
  before exposing it beyond a trusted network.
- **JWT sessions cannot be revoked** server-side; `logout` discards the token in the
  browser, and the 8-hour expiry is the real limit.
- **One role (`owner`) per organization** is enforced by the schema; there is no
  member management UI yet.
- **Firmware analysis is static and bounded** — container, entropy, signatures and
  strings. Binwalk, YARA and recursive extraction are not installed, and every
  analysis records that in its limitations.
- **Blockchain anchoring is opt-in and off by default.** With no chain configured the
  audit row is `not_configured` and the UI says **Blockchain Not Connected**; no
  transaction hash is ever invented.
- **SQLite is the only tested database.** The models are PostgreSQL-compatible, but
  no PostgreSQL run is part of the suite.
- **Discovery needs Nmap** on the machine running the backend, and only private
  address space is accepted unless an operator changes the setting.
