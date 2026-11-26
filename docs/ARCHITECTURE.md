# Architecture

## Phase 1 boundaries

The Next.js App Router frontend serves a presentation page and a same-origin GET /api/health proxy. The proxy calls FastAPI GET /health/ready with caching disabled and a five-second timeout. The browser never receives database configuration. Service state is checked on mount and by an explicit refresh button.

FastAPI groups routes by feature. app/health owns operational endpoints; app/core owns typed environment settings; app/db owns SQLAlchemy engine configuration and the declarative base. Later business features can add their own packages without a generic service/repository framework.

## Database and migrations

PostgreSQL 17 runs locally in Compose using the versioned pgvector image. SQLAlchemy uses synchronous psycopg connections; FastAPI synchronous routes run in its worker thread pool. The pool checks stale connections; connect and statement timeouts bound normal readiness queries.

Alembic revision 0001 enables the vector extension. No business tables exist. Readiness executes SELECT 1, checks the extension, and verifies alembic_version equals 0001. Update the readiness migration expectation when future migrations are approved. A migration is a separate operator command, never an implicit startup action.

GET /health/live does not access the database. GET /health/ready returns 200 only for a connected, migrated database, otherwise 503. Error responses exclude connection strings and exception details.

## Configuration

Pydantic Settings reads backend/.env and process environment; DATABASE_URL is required. CORS permits configured development origins and GET only. The frontend uses a server-only BACKEND_URL. Compose requires explicit database environment values, binds PostgreSQL to loopback, and stores data in a named volume.

## Dependency and deployment choices

npm and package-lock.json manage frontend dependencies. uv and uv.lock manage backend dependencies. Tailwind handles styling; no component kit or visualization dependency is needed yet. CI validates both projects and the real PostgreSQL integration.

Docker Compose currently manages the database; frontend and backend run on the host for simple hot reload. Deployment, authentication, API versioning for business features, LangChain/LangGraph, OpenAI, SQLGlot, and Recharts are deferred until needed. No hosting service is required.
