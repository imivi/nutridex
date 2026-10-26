import os
from pathlib import Path
import sqlite3
from typing import Generator

API_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.getenv("DATABASE_PATH", str(API_DIR / "nutridex.db")))
INIT_SQL_PATH = API_DIR / "init.sql"
SEED_SQL_PATH = API_DIR / "seed.sql"


def run_sql_script(db_path: Path, script_path: Path) -> None:
    if not script_path.exists():
        return
    sql_text = script_path.read_text(encoding="utf-8")
    with sqlite3.connect(db_path) as conn:
        conn.executescript(sql_text)
        conn.commit()


def init_and_seed_db() -> None:
    run_sql_script(DB_PATH, INIT_SQL_PATH)
    run_sql_script(DB_PATH, SEED_SQL_PATH)

    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.cursor()
        # Ensure logged_food has raw_description column
        cursor.execute("PRAGMA table_info(logged_food)")
        cols = [r[1] for r in cursor.fetchall()]
        if "raw_description" not in cols:
            cursor.execute("ALTER TABLE logged_food ADD COLUMN raw_description TEXT")

        # Ensure food_fts is populated from food table
        try:
            cursor.execute("SELECT COUNT(*) FROM food_fts")
            if cursor.fetchone()[0] == 0:
                cursor.execute("INSERT INTO food_fts(food_fts) VALUES('rebuild')")
        except Exception:
            pass

        # Ensure session table exists
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS session (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                expires_at TEXT NOT NULL
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_session_expires_at ON session (expires_at)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_session_user_id ON session (user_id)")

        conn.commit()


def get_db() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()

