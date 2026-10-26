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
    with sqlite3.connect(db_path, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(sql_text)
        conn.commit()


def migrate_foreign_keys_if_needed(conn: sqlite3.Connection) -> None:
    """Ensure existing tables have foreign key constraints defined."""
    cursor = conn.cursor()
    cursor.execute("PRAGMA foreign_key_list(weight)")
    if cursor.fetchall():
        return

    conn.execute("PRAGMA foreign_keys = OFF;")

    # food
    cursor.execute("""
        CREATE TABLE new_food (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            description TEXT NOT NULL,
            calories_100g REAL NOT NULL,
            carbs_100g REAL NOT NULL,
            protein_100g REAL NOT NULL,
            fats_100g REAL NOT NULL,
            fiber_100g REAL NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            modified_at TEXT NOT NULL DEFAULT (datetime('now')),
            user_id INTEGER REFERENCES user(id) ON DELETE CASCADE
        );
    """)
    cursor.execute(
        "INSERT INTO new_food SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id FROM food"
    )
    cursor.execute("DROP TABLE food")
    cursor.execute("ALTER TABLE new_food RENAME TO food")

    # logged_foods
    cursor.execute("""
        CREATE TABLE new_logged_foods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            day TEXT NOT NULL,
            raw_text TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            modified_at TEXT NOT NULL DEFAULT (datetime('now')),
            user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
            UNIQUE(user_id, day)
        );
    """)
    cursor.execute(
        "INSERT INTO new_logged_foods SELECT id, day, raw_text, created_at, modified_at, user_id FROM logged_foods"
    )
    cursor.execute("DROP TABLE logged_foods")
    cursor.execute("ALTER TABLE new_logged_foods RENAME TO logged_foods")

    # logged_food
    cursor.execute("""
        CREATE TABLE new_logged_food (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            day TEXT NOT NULL,
            food_id INTEGER REFERENCES food(id) ON DELETE SET NULL,
            raw_description TEXT,
            grams REAL NOT NULL,
            user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE
        );
    """)
    cursor.execute(
        "INSERT INTO new_logged_food SELECT id, day, food_id, raw_description, grams, user_id FROM logged_food"
    )
    cursor.execute("DROP TABLE logged_food")
    cursor.execute("ALTER TABLE new_logged_food RENAME TO logged_food")

    # weight
    cursor.execute("""
        CREATE TABLE new_weight (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            day TEXT NOT NULL,
            weight_kg REAL NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE
        );
    """)
    cursor.execute(
        "INSERT INTO new_weight SELECT id, day, weight_kg, created_at, user_id FROM weight"
    )
    cursor.execute("DROP TABLE weight")
    cursor.execute("ALTER TABLE new_weight RENAME TO weight")

    # target
    cursor.execute("""
        CREATE TABLE new_target (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            calories REAL,
            protein REAL,
            carbs REAL,
            fats REAL,
            fiber REAL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            modified_at TEXT NOT NULL DEFAULT (datetime('now')),
            user_id INTEGER NOT NULL UNIQUE REFERENCES user(id) ON DELETE CASCADE
        );
    """)
    cursor.execute(
        "INSERT INTO new_target SELECT id, calories, protein, carbs, fats, fiber, created_at, modified_at, user_id FROM target"
    )
    cursor.execute("DROP TABLE target")
    cursor.execute("ALTER TABLE new_target RENAME TO target")

    # Re-create triggers for FTS
    cursor.execute("""
        CREATE TRIGGER IF NOT EXISTS food_ai AFTER INSERT ON food BEGIN
            INSERT INTO food_fts(rowid, description) VALUES (new.id, new.description);
        END;
    """)
    cursor.execute("""
        CREATE TRIGGER IF NOT EXISTS food_ad AFTER DELETE ON food BEGIN
            INSERT INTO food_fts(food_fts, rowid, description) VALUES('delete', old.id, old.description);
        END;
    """)
    cursor.execute("""
        CREATE TRIGGER IF NOT EXISTS food_au AFTER UPDATE ON food BEGIN
            INSERT INTO food_fts(food_fts, rowid, description) VALUES('delete', old.id, old.description);
            INSERT INTO food_fts(rowid, description) VALUES (new.id, new.description);
        END;
    """)

    # Re-create indexes
    cursor.execute(
        "CREATE INDEX IF NOT EXISTS idx_food_description ON food (description COLLATE NOCASE);"
    )
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_food_user_id ON food (user_id);")

    conn.commit()
    conn.execute("PRAGMA foreign_keys = ON;")


def init_and_seed_db() -> None:
    with sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        migrate_foreign_keys_if_needed(conn)

    run_sql_script(DB_PATH, INIT_SQL_PATH)
    run_sql_script(DB_PATH, SEED_SQL_PATH)

    with sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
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
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
    finally:
        conn.close()
