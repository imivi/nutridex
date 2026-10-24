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
- `init.sql`: Creates `user`, `food`, `logged_foods`, and `logged_food` tables if they don't already exist.
- `seed.sql`: Seeds default reference foods and a default test user (`admin` / `password123`) using idempotent `INSERT OR IGNORE` queries.
