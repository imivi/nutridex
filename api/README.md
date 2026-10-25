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
- `db/init.sql`: Creates `user`, `food`, `logged_foods`, `logged_food`, `weight`, and `target` tables if they don't already exist.
- `db/seed.sql`: Seeds default reference foods, daily nutrition targets, and test users (`admin` / `password123` with `is_admin = 1`, `user1` and `user2` / `password123` with `is_admin = 0`) using idempotent `INSERT OR IGNORE` queries.
