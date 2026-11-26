# Product requirements

## Vision and audience

SkillTrajectory helps technology professionals connect real market requirements, demonstrated skills, personalized learning roadmaps, and application outcomes. The initial audience is software engineers transitioning into AI engineering.

## Planned capabilities

- Career Profile: capture career direction and evidence of skills.
- Job Market Intelligence: derive requirements from traceable job-market sources.
- Skill Gap Analysis: compare demonstrated skills with target roles.
- Adaptive Learning Roadmap: prioritize learning and revise it as evidence changes.
- Job Application Tracker: record applications and outcomes.
- Agentic AI Career Copilot: assist career workflows with user control.
- Conversational Data Analytics: answer grounded questions over authorized data.
- Proactive Career Intelligence: surface relevant changes and next actions.

These are product intentions, not Phase 1 features.

## Phase 1 acceptance criteria

A modular Next.js and FastAPI monorepo; PostgreSQL with pgvector; explicit Alembic migrations; environment-based configuration; real database readiness; a responsive landing page with connectivity feedback; dependency lockfiles; linting, formatting, automated unit and integration tests; local startup instructions; Git and secret-safe ignores.

No paid hosting is required. No AI API calls, authentication, job ingestion, agents, or business records belong in this phase. External integrations and analytics must wait for later approval.

## Future quality requirements

Maintain source provenance for market evidence, distinguish inferred from demonstrated skills, protect personal career data, and make AI recommendations inspectable. Define measurable business acceptance criteria in each later phase before implementation.
