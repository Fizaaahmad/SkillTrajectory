# SkillTrajectory

An AI Career Intelligence Platform for evidence-driven career decisions, initially for software engineers moving into AI engineering.

Phase 1 contains the local development foundation only. No authentication, job ingestion, business modules, or AI calls are implemented.

## Prerequisites

Node.js 22 LTS, npm 10+, Python 3.12–3.14, uv, and Docker with Compose.
If uv is missing, install it with `python -m pip install --user uv`. If its executable is not on PATH, use `python -m uv` wherever the commands below use `uv`. This requires a working Python installation rather than an unconfigured Windows Store alias.

In the existing Windows workspace, uv is installed in `backend/.venv` rather than on PATH. From the `backend` directory, use:

```powershell
.\.venv\Scripts\uv.exe sync --locked
.\.venv\Scripts\uv.exe run alembic upgrade head
.\.venv\Scripts\uv.exe run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Use this executable path anywhere the commands below use `uv` if uv is not on PATH.

## Local startup (PowerShell)

From the repository root:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env.local)) { Copy-Item frontend/.env.example frontend/.env.local }
docker compose up -d --wait db
Set-Location backend
uv sync --locked
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal, from the root:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open http://localhost:3000. API documentation: http://localhost:8000/docs.
Health endpoints: http://localhost:8000/health/live and http://localhost:8000/health/ready.
The landing page checks readiness when opened and when **Check connection** is clicked.

The example password is a public local-only placeholder, not a credential for any deployed system. Change it locally if desired, keeping the Compose and backend settings consistent. URL-encode special characters in DATABASE_URL. Existing Docker volumes retain their original database credentials.

On macOS/Linux, use `cp` in place of `Copy-Item` and `cd` for `Set-Location`.

## Checks

```powershell
Set-Location backend
uv run ruff check .
uv run ruff format --check .
uv run pytest
$env:RUN_DB_TESTS = "1"
uv run pytest -m integration
Remove-Item Env:RUN_DB_TESTS
Set-Location ../frontend
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

Unit tests isolate database dependencies. The explicitly enabled integration test requires a migrated PostgreSQL instance and verifies vector operations and migration state. The GitHub Actions workflow is configured to run both; remote execution has not yet been verified.

## Configuration and operations

- Root .env configures Compose; backend/.env configures FastAPI; frontend/.env.local configures the server-only BACKEND_URL.
- Backend commands run from backend so settings and migration paths resolve correctly.
- Database binds to loopback and persists in a named Docker volume.
- The default host database port is 15432 to avoid common local PostgreSQL conflicts.
- Liveness reports a running API process. Readiness returns 503 for connection errors, missing pgvector, or an unexpected migration revision.
- Migrations run explicitly; application startup does not change the database.
- Stop the servers with Ctrl+C; stop PostgreSQL with `docker compose down`. This preserves database data.
- Do not commit .env files, real credentials, or personal data.
- Lockfiles are committed. Upgrade deliberately with `uv lock --upgrade` or npm dependency updates, then run all checks.

See [product requirements](docs/PRODUCT_REQUIREMENTS.md), [architecture](docs/ARCHITECTURE.md), and [roadmap](docs/IMPLEMENTATION_ROADMAP.md).

The dated [Phase 1 review report](PHASE_1_REPORT.md) records the implementation review and its verification limits before the initial commit. Browser visual/accessibility verification remains outstanding.
