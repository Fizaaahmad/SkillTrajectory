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

Unit tests isolate database dependencies. Set RUN_DB_TESTS=1 to run PostgreSQL integration tests. They create and drop uniquely named temporary databases, so the configured local test user needs CREATEDB permission (the Compose user has it). They exercise migrations, schema failures, vector operations, downgrade/upgrade recovery, and real statement timeouts without changing the development database. The GitHub Actions workflow is configured to run both suites; remote execution of these changes remains unverified.

Frontend tests cover the health helper, proxy route, and status component. Two real-service tests are skipped by default. With the current frontend, backend, and migrated database running, enable them from frontend:

```powershell
$env:RUN_SERVICE_TESTS = "1"
npm test
Remove-Item Env:RUN_SERVICE_TESTS
```

These use http://127.0.0.1:3000 and http://127.0.0.1:8000 by default. FRONTEND_TEST_URL and BACKEND_TEST_URL can point them to other local test ports. They never start, stop, or migrate services.

## Configuration and operations

- Root .env configures Compose; backend/.env configures FastAPI; frontend/.env.local configures the server-only BACKEND_URL.
- Run backend commands from backend for Alembic's CLI paths. Settings resolve backend/.env relative to the source tree, independently of the working directory.
- Database binds to loopback and persists in a named Docker volume.
- The default host database port is 15432 to avoid common local PostgreSQL conflicts.
- Liveness reports a running API process. Readiness compares all applied revisions against Alembic's current migration heads and checks pgvector. HTTP 503 responses distinguish database unavailability, incomplete schema, and failed checks. Both endpoints declare typed OpenAPI responses and disable caching.
- DATABASE_URL must use postgresql+psycopg and include one host, credentials, and a database. Invalid settings fail at application import/startup without printing the URL. Optional URL query parameters are limited to sslmode, sslrootcert, sslcert, sslkey, and application_name; timeout overrides are intentionally rejected.
- Readiness uses unpooled connections with a two-second connect timeout and one-second statement timeout. The frontend proxy waits seven seconds; the browser waits nine seconds. These provide nested budgets for normal database operations, not a guaranteed wall-clock deadline under every network failure.
- The status display is a snapshot checked on load or manual refresh. Pending checks disable refresh and are cancelled on unmount. Specific failure messages help distinguish backend, database, and migration problems.
- Migrations run explicitly; application startup does not change the database.
- Stop the servers with Ctrl+C; stop PostgreSQL with `docker compose down`. This preserves database data.
- Do not commit .env files, real credentials, or personal data.
- Lockfiles are committed. Upgrade deliberately with `uv lock --upgrade` or npm dependency updates, then run all checks.

See [product requirements](docs/PRODUCT_REQUIREMENTS.md), [architecture](docs/ARCHITECTURE.md), and [roadmap](docs/IMPLEMENTATION_ROADMAP.md).

The dated [Phase 1 review report](PHASE_1_REPORT.md) records the pre-improvement review. See [Phase 1 improvements](PHASE_1_IMPROVEMENTS.md) for fixes and current verification results. Browser visual/accessibility verification remains outstanding.
