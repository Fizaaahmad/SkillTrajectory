# Architecture

## Phase 1 boundaries

The Next.js App Router serves a static landing page and a dynamic, same-origin GET /api/health proxy. The client status component checks once on mount and on manual refresh; there is no polling. A ref prevents concurrent checks, the button stays disabled during a request, and an AbortController cancels work on unmount. Aborted responses cannot overwrite a newer result, including React StrictMode effect replay.

The proxy uses server-only BACKEND_URL, defaults to IPv4 loopback, validates that the address is an HTTP(S) origin without embedded credentials, and disables caching. It validates the full backend readiness payload before reporting success. Safe failure categories reach the UI; raw upstream errors and URLs do not.

Page and status styles live in CSS Modules. Global CSS contains Tailwind integration, shared color variables, base document styles, and reduced-motion handling. No global header/footer/button rules style unrelated future modules.

## Backend and health contract

FastAPI groups operational routes in app/health; app/core contains settings; app/db contains the declarative base, engine, and Alembic head discovery. Synchronous health routes run in FastAPI's worker thread pool. There are no business entities, authentication, CRUD sessions, agents, or AI calls.

GET /health/live returns HTTP 200 with status=alive without querying PostgreSQL. GET /health/ready declares typed 200/503 responses in OpenAPI:

| Condition | status | database | schema | reason |
| --- | --- | --- | --- | --- |
| Extension installed and all migration heads match | ready | connected | ready | null |
| Cannot connect or connection lost | not_ready | unavailable | unknown | database_unavailable |
| Missing extension/version table, empty or mismatched revisions | not_ready | connected | not_ready | schema_not_ready |
| Schema query error | not_ready | connected | not_ready | check_failed |
| Statement cancelled by timeout | not_ready | connected | unknown | check_failed |

Both endpoints return Cache-Control: no-store. The wire field schema uses an internal Pydantic alias to avoid shadowing BaseModel.schema. Readiness warnings contain only a safe reason code. Unanticipated programming errors are not hidden by blanket exception handling.

The frontend proxy returns HTTP 200 with status=ready or HTTP 503 with status=unavailable and a safe reason. It preserves database_unavailable, schema_not_ready, and check_failed; it also distinguishes backend_unavailable, invalid_response, timeout, and configuration_error.

## Database, migrations, and timeouts

PostgreSQL 17 with pgvector runs in Compose, bound to loopback port 15432 with a persistent named volume. The container health check checks server acceptance; the API additionally verifies extension and schema state.

Readiness queries pg_extension and to_regclass, then reads every applied Alembic revision if the version table exists. Expected heads come from Alembic ScriptDirectory over an absolute source-relative migrations path, not a literal revision. Expected heads are cached per process; restart the API after changing migration files.

Phase 1 uses database connections only for readiness, so SQLAlchemy NullPool avoids stale pooled connections, pre-ping, and pool checkout queues. Connect timeout is two seconds, each database statement has a one-second timeout, the Next.js proxy has a seven-second abort timeout, and the browser has nine seconds. The proxy forwards caller cancellation to its fetch. A browser/proxy cancellation does not forcibly cancel an already-running synchronous database call; database timeouts bound ordinary SQL work. DNS retries, OS scheduling, and broken transport behavior can exceed nominal database budgets. A hard wall-clock cancellation framework is outside the needs of a local health endpoint.

Alembic uses its own short-lived NullPool engine with a connection timeout and supports a supplied connection for isolated integration tests. Upgrade enables vector. Downgrade removes the revision but deliberately preserves the extension, since it may predate this project or be shared. No business tables exist. Migrations are explicit operator commands, never implicit application startup actions. Generated empty revisions are tested for Ruff lint/format compliance.

## Configuration and dependency management

Pydantic Settings reads backend/.env using an absolute path, with process environment taking precedence. DATABASE_URL is a SecretStr; its validation errors hide input values. It must use postgresql+psycopg, include one host, username, password, database, and a valid optional port. Only sslmode, sslrootcert, sslcert, sslkey, and application_name URL query parameters are accepted so URL options cannot override timeout/connection destinations. Settings and expected migration heads are cached; restart on configuration changes.

CORS allows configured origins and GET only. The server-side proxy does not depend on browser CORS. Local example passwords and CI credentials are disposable placeholders; real environment files are ignored.

npm/package-lock.json and uv/uv.lock manage dependencies. Pydantic is explicit because application code imports it directly. Testing Library and jsdom are development-only component test tools; Vitest handles helper, route, and DOM tests. ESLint 9 is pinned to match Next.js's current import, React, and accessibility plugin peer ranges; its upstream deprecation is documented in the improvements report rather than forcing incompatible ESLint 10 peers.

CI is configured for Python 3.12/3.14 and Node 22, including real PostgreSQL integration tests in disposable databases. The Python 3.12 job additionally builds/starts both services and runs the opt-in full HTTP connectivity tests, with a bounded readiness wait and process cleanup. The test user needs CREATEDB permission. Frontend/backend run on the host for development. No paid hosting or later-phase AI/analytics dependency is required.
