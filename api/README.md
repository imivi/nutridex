# Nutridex API

This is a FastAPI server performing CRUD operations for the frontend.

## Setup & Running

Managed with `uv`:

`uv run fastapi dev`

```bash
# Run server
uv run uvicorn main:app --reload --port 8000
```

At every application startup, the server automatically executes:
- Alembic database migrations up to `head` (`alembic upgrade head`), ensuring all schema tables, indexes, and full-text search triggers are up to date.
- Default admin initialization (`DEFAULT_ADMIN_PASSWORD` from `.env`) and development seed data if in development mode.

## Database Migrations (Alembic)

Database schema changes are managed via Alembic.

```bash
# Check current migration revision
alembic current

# Run all pending migrations
alembic upgrade head

# Create a new migration revision
alembic revision -m "add_new_column_to_food"

# Revert last migration
alembic downgrade -1
```
