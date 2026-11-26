# SkillTrajectory — Phase 1 Improvements

Date: 2026-11-26 (Asia/Karachi). Baseline: initial commit `4d65f2c`.

## Scope and status

Resolved the Phase 1 implementation issues identified in PHASE_1_REPORT.md that apply to this local foundation. No authentication, ingestion, AI calls, agents, career/business modules, or Phase 2 functionality was added.

All changes remain in the working tree for review. No staging, commit, or push was performed. The initial Git baseline already existed when this task began, so the original report's source-control finding is historical.

## Issues resolved and reasons for the changes

### Alembic revision coupling and migration maintenance

- Added `app/db/migrations.py` to discover all current heads through Alembic ScriptDirectory, using a source-relative absolute migration path.
- Readiness compares the complete applied revision set with the discovered head set. It handles missing version tables, empty revision sets, unknown revisions, and multiple heads without embedding a revision ID in application code or tests.
- Application creation fails early if no migration heads can be found, rather than exposing a broken readiness dependency after accepting requests.
- Migration head discovery is cached per process. Restart the API after changing migration files; normal database revision changes are checked on every request.
- Alembic supports an externally supplied connection, enabling real migration tests on isolated temporary databases.
- The initial migration's downgrade now preserves the vector extension. Extensions can predate this project or be shared; a downgrade should not remove infrastructure whose ownership is unknown. Downgrading still removes the applied Alembic revision, making readiness fail until upgraded again.
- Added Alembic's explicit path separator setting to remove its deprecation warning.
- Corrected migration-template spacing, quoting, and unused-import annotations. A generated empty migration is tested against both Ruff lint and format checks.

No new application migration or business table was introduced.

### Connectivity, schema classification, contracts, and safe diagnostics

- Readiness first queries PostgreSQL's extension catalog and checks whether the version table exists. A successful query establishes connectivity; a missing table is a schema state, not a connection failure.
- Added typed Pydantic liveness/readiness response models and documented HTTP 503 responses in OpenAPI. The wire property `schema` uses a non-conflicting internal field alias.
- Responses explicitly distinguish:
  - `database_unavailable`: connection refused, connection lost, or invalidated connection.
  - `schema_not_ready`: missing extension/version table or mismatched migration heads.
  - `check_failed`: query/permission/schema errors or statement cancellation after connecting.
- Statement timeout failures report a connected database with unknown schema state; the API does not claim schema correctness when the check was interrupted.
- Both API health endpoints and the frontend proxy disable caching.
- Warning logs contain only safe reason codes. Neither HTTP responses nor readiness logs include raw SQL, database URLs, credentials, or driver exception text.
- The frontend proxy validates status codes and the complete readiness payload, preserves safe diagnostic categories, and rejects malformed/inconsistent JSON instead of reporting success.
- Invalid backend addresses, unreachable services, invalid responses, and timeouts have distinct safe frontend results.
- Unexpected programming errors are not concealed behind a catch-all backend exception handler.

### Database configuration validation

- DATABASE_URL is now a SecretStr. Pydantic validation messages hide input values, and settings representations redact credentials.
- Configuration requires the supported `postgresql+psycopg` driver, one explicit host, username, password, database name, and a valid optional port.
- Allowed URL query options are limited to TLS configuration and application_name. Duplicate query values, invalid sslmode values, destination overrides, and timeout overrides are rejected.
- Settings fail at application import/startup for invalid configuration. This avoids discovering malformed URL/driver configuration in a request dependency.
- backend/.env resolves relative to the backend source directory, independently of the shell's working directory. Process environment still takes precedence.

### Coordinated timeouts and connection lifecycle

- Phase 1 only uses database connections for health checks. SQLAlchemy NullPool removes pooled checkout queues, stale pooled connections, and additional pre-ping waits without introducing a separate health-engine abstraction.
- Database connection establishment has a two-second timeout; statements have a one-second server timeout.
- The normal readiness path uses catalog/version queries rather than an additional SELECT 1. A small number of bounded statements leaves margin inside the proxy's seven-second abort timeout.
- The browser allows nine seconds, longer than the proxy, and the proxy forwards caller cancellation to its upstream fetch.
- The API engine is constructed during lifespan startup without opening a database connection and disposed in a finally block at shutdown. Liveness still works during database outages.
- README and architecture documentation state the limits honestly: these are coordinated normal-operation budgets, not a universal hard deadline for every DNS, scheduling, or broken-transport condition. Client cancellation does not forcibly terminate synchronous server work; PostgreSQL's statement timeout bounds ordinary SQL execution.

### Overlapping frontend requests and status presentation

- Initial requests keep the refresh button disabled.
- A ref guards synchronous repeated actions and prevents concurrent checks, independently of React state scheduling.
- Pending requests are aborted on unmount. Abort and mounted-state guards prevent late responses from updating unmounted components or overwriting a newer request during StrictMode effect replay.
- A completed request re-enables refresh, including errors and timeouts.
- Database, schema, backend, invalid-response, configuration, and timeout failures have specific messages rather than one generic unavailable label.
- Invalid JSON and malformed payloads are classified as invalid responses.
- The status panel retains a live region and adds aria-busy. It remains a load/manual-refresh snapshot; automatic polling is intentionally unnecessary for this phase.

### Dependency consistency

- Declared Pydantic explicitly because the application imports it directly.
- Added development-only Testing Library React/DOM and jsdom dependencies for actual component interaction tests; no runtime component framework or business dependency was added.
- Added an ESM Vitest configuration with the source alias. Removed unsupported esbuild configuration discovered during type checking; no warning suppression is used.
- Pinned ESLint 9.39.5 to satisfy the installed Next.js import, React, and accessibility plugin peer ranges. Registry metadata confirmed these plugins currently declare support through ESLint 9. Forcing ESLint 10 produced peer override warnings. The ESLint 9 upstream deprecation is recorded below.
- Synchronized uv.lock and package-lock.json and completed a fresh npm ci. Also tested the backend in a freshly created isolated Python 3.12 environment.
- Investigated the two packages previously described as unexplained extraneous dependencies. They belong to Sharp's optional FreeBSD/WebContainer WASM chain. A fresh Windows npm install reproduced unused top-level copies even though those platform-specific parents are absent.
- Preserved their valid cross-platform lockfile entries and removed only the unused local copies. Final npm ls --all completed successfully with no dependency problems, and npm ls --depth=0 showed no extraneous packages. No postinstall cleanup hook or unnecessary direct dependency was added to work around npm's platform behavior.

### CSS maintainability

- Moved landing-page styles into page.module.css and status-panel styles into service-status.module.css.
- Global CSS now contains only the Tailwind import, shared tokens, basic document styles, box sizing, and reduced-motion behavior.
- Header, footer, button, article, and page-specific heading styles no longer apply globally to unrelated components.
- Kept the requested Tailwind integration and the existing visual design. No design system or component-kit dependency was introduced.

### Documentation and CI

- Updated README with current health behavior, timeout limits, configuration validation, temporary-database test requirements, and opt-in full-service test commands.
- Updated ARCHITECTURE.md to describe the actual implementation.
- Marked PHASE_1_REPORT.md and the original validation document as historical snapshots rather than rewriting their original observations.
- Aligned Compose's fallback database port with the environment template: 15432.
- Changed the frontend environment example and CI database host to explicit IPv4 loopback.
- Expanded backend CI to Python 3.12 and 3.14.
- Added a Python 3.12 CI step that builds/starts both applications, waits for readiness, runs the HTTP-chain tests, and cleans up its processes.
- Existing startup guidance uses guarded environment-file creation and documents the local uv executable/Python module fallback. Real environment files were not overwritten.
- Restoring next dev generated local frontend/AGENTS.md guidance. Added precise Git/Prettier ignores so this generated checkout artifact is not included in the deliverable.

## Files modified or added

| Area | Files |
| --- | --- |
| Backend configuration and lifecycle | backend/app/core/config.py; backend/app/main.py; backend/app/db/session.py |
| Migration discovery and health contract | backend/app/db/migrations.py (new); backend/app/health/router.py |
| Alembic | backend/alembic.ini; backend/migrations/env.py; backend/migrations/script.py.mako; backend/migrations/versions/0001_enable_vector.py |
| Backend dependencies | backend/pyproject.toml; backend/uv.lock |
| Backend tests | backend/tests/test_config.py (new); backend/tests/test_migrations.py (new); backend/tests/test_database.py; backend/tests/test_health.py |
| Frontend behavior | frontend/src/lib/health.ts; frontend/src/app/api/health/route.ts; frontend/src/components/service-status.tsx |
| Frontend styling | frontend/src/app/globals.css; frontend/src/app/page.tsx; frontend/src/app/page.module.css (new); frontend/src/components/service-status.module.css (new) |
| Frontend tests and configuration | frontend/src/lib/health.test.ts; frontend/src/app/api/health/route.test.ts (new); frontend/src/components/service-status.test.tsx (new); frontend/src/lib/connectivity.integration.test.ts (new); frontend/vitest.config.mts (new); frontend/tsconfig.json |
| Frontend dependencies/environment template | frontend/package.json; frontend/package-lock.json; frontend/.env.example |
| Local infrastructure and CI | compose.yaml; .github/workflows/ci.yml |
| Generated-artifact exclusions | .gitignore; frontend/.prettierignore |
| Documentation | README.md; docs/ARCHITECTURE.md; docs/PHASE_1_VALIDATION.md; PHASE_1_REPORT.md; PHASE_1_IMPROVEMENTS.md (new) |

Ignored virtual-environment, node_modules, temporary tooling, test, and build artifacts also changed as part of verification; these are not deliverable source changes.

## Test and verification results

Environment: Windows; Node.js 22.23.2; npm 10.9.8; Python 3.14.6 and isolated Python 3.12.16. The local Docker database uses the project's pgvector/PostgreSQL image.

| Verification | Result |
| --- | --- |
| Full backend suite, Python 3.14 | 37 passed |
| Full backend suite, fresh isolated Python 3.12 from uv.lock | 37 passed |
| Backend warnings treated as errors | Passed on both Python runs |
| Real PostgreSQL integration subset within each backend run | 6 passed: empty schema, upgrades/vector readiness, downgrade/recovery, missing extension/unknown revision, statement timeout, connection refusal |
| Ruff lint | Passed |
| Ruff format check | Passed |
| Generated empty Alembic revision lint/format | Passed |
| Fresh npm ci | Passed; platform-specific optional-package behavior investigated and documented |
| Final npm dependency graph | npm ls --all passed; no extraneous local packages after targeted cleanup |
| Frontend default unit/component suite | 29 passed; 2 real-service cases deliberately skipped unless opted in |
| Frontend suite with running production frontend, FastAPI, and PostgreSQL | 31 passed, all 4 test files; no skipped cases |
| ESLint | Passed |
| Prettier format check | Passed |
| TypeScript check | Passed |
| Next.js production build | Passed: static landing/not-found, dynamic health proxy |
| npm audit | 0 reported vulnerabilities |
| Locked backend runtime dependency audit via isolated pip-audit tool | No known vulnerabilities found |
| Compose configuration/startup | Valid; local database healthy |
| Git whitespace check | Passed |
| Git state | Existing baseline unchanged; changes unstaged, no commit/push |

Backend tests additionally cover invalid/redacted settings, environment precedence, absent migration files, migration head changes/multiple heads, missing version tables, safe error responses/logging, schema-query errors, statement cancellation, and OpenAPI contracts.

Frontend tests cover complete payload validation, invalid JSON, invalid server URLs, upstream failures, cancellation, timeout ordering, proxy status/headers, initial loading, manual refresh, network errors, malformed proxy payloads, unmount cancellation, and StrictMode stale-response protection. Real-service tests verify the rendered landing heading and both layers of database-backed HTTP readiness.

The six PostgreSQL integration cases use uniquely named disposable databases where necessary, created and dropped through the configured local test account. They do not downgrade, drop extensions in, or alter the configured development database. Connection refusal uses a reserved local non-listening port instead of stopping the shared database.

The backend audit used an isolated temporary tool and an exported list of fully pinned runtime versions. It did not add pip-audit to the application or change application dependencies. Audit results reflect known advisories at verification time and are not a guarantee of absence of vulnerabilities.

### Reproduce the verification

From backend, using the local Windows uv executable (or substitute uv / python -m uv):

```powershell
.\.venv\Scripts\uv.exe sync --locked
.\.venv\Scripts\uv.exe run ruff check .
.\.venv\Scripts\uv.exe run ruff format --check .
$env:RUN_DB_TESTS = "1"
$env:PYTHONWARNINGS = "error"
.\.venv\Scripts\uv.exe run pytest
.\.venv\Scripts\uv.exe run --isolated --python 3.12 --locked pytest
Remove-Item Env:RUN_DB_TESTS
Remove-Item Env:PYTHONWARNINGS
```

The PostgreSQL test account needs CREATEDB; Compose's development user has it. Start the database first with docker compose up -d --wait db from the repository root.

From frontend, with frontend/backend servers stopped before installing dependencies or rebuilding their output:

```powershell
npm ci
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npm audit
```

Then start the current backend and production frontend using README commands. From frontend, run every frontend test including the actual HTTP chain:

```powershell
$env:RUN_SERVICE_TESTS = "1"
npm test
Remove-Item Env:RUN_SERVICE_TESTS
```

Default test addresses are frontend port 3000 and backend port 8000. FRONTEND_TEST_URL and BACKEND_TEST_URL can override them. This task used temporary verification servers on ports 3011 and 8011 so it could check the current production build independently of existing developer servers. Those temporary servers were stopped after verification. The previously running frontend development server was restored on port 3000 after dependency installation, and the existing backend on port 8000 returned the updated ready contract. Both served HTTP 200. PostgreSQL remains running; its original vector extension/revision were unchanged, and no temporary integration databases remained.

## Remaining concerns and justification

1. **ESLint 9 upstream deprecation.** Next.js's current import, React, and accessibility plugins declare ESLint 9 peer ranges. Version 9.39.5 gives a consistent, passing dependency graph and zero audit findings; ESLint 10 requires unsupported peer overrides. Upgrade the lint toolchain together when its plugins support the newer major. No application runtime behavior depends on ESLint.
2. **Windows npm optional-package artifact.** Repeating npm ci can recreate unused Sharp WASM fallback copies and mark them extraneous. Their lockfile entries are required for other supported platforms. Preserving correct cross-platform metadata is preferable to deleting valid lock entries, adding unnecessary runtime dependencies, or introducing a custom install hook. The local tree was cleaned and validated; future Windows reinstalls can reproduce this upstream installer limitation.
3. **Browser visual/accessibility QA.** DOM component tests, accessible status markup, HTTP integration tests, and a production build pass. Real-browser responsive rendering, keyboard navigation, and screen-reader behavior have not been manually verified. Adding a browser/download framework solely to claim visual acceptance would not substitute for that review.
4. **Remote Linux CI execution.** Workflow configuration is updated, and equivalent local commands passed on both declared Python boundary versions. The new workflow cannot be verified on GitHub until these changes are approved and pushed. Nothing was published to trigger it.
5. **Timeout scope.** Per-connection and per-statement limits plus nested client timeouts cover ordinary local failures and remove the pool-queue mismatch. They do not promise forcibly cancelling every synchronous call under arbitrary network/OS failure. Adding worker-process isolation or an asynchronous database stack solely for that guarantee is disproportionate to Phase 1.
6. **Local development privileges and extension lifecycle.** The Compose user remains a local superuser; tests need database-creation rights. Least-privilege production roles, backups, and explicit shared-extension decommissioning belong to deployment planning. Downgrade intentionally preserves the extension.
7. **Python 3.13 and other operating systems.** Local tests exercised the minimum and maximum supported Python versions (3.12 and 3.14), not every intermediate/platform combination. CI now covers these boundaries on Linux once approved.
8. **No automatic status polling.** The page displays a load/manual-refresh snapshot by design. A scheduling/polling system is unnecessary for the requested landing page.

These remaining items are documented limits or upstream/deployment concerns, not known failing Phase 1 application behavior. No Phase 2 work was started.
