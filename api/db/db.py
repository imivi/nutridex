import os
from pathlib import Path
import sqlite3
from typing import Generator
from dotenv import find_dotenv, load_dotenv

API_DIR = Path(__file__).resolve().parent

# Load environment variables from .env file
_dotenv_path = find_dotenv(usecwd=True)
if _dotenv_path:
    load_dotenv(_dotenv_path)
else:
    for candidate in [
        Path.cwd() / ".env",
        API_DIR / ".env",
        API_DIR.parent / ".env",
    ]:
        if candidate.exists():
            load_dotenv(candidate)
            break

DB_PATH = Path(os.getenv("DATABASE_PATH", str(API_DIR.parent / "data" / "nutridex.db")))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)
INIT_SQL_PATH = API_DIR / "init.sql"
SEED_SQL_PATH = API_DIR / "seed.sql"
SEED_DEV_SQL_PATH = API_DIR / "seed_dev.sql"


def should_seed_dev() -> bool:
    seed_dev_env = os.getenv("SEED_DEV")
    if seed_dev_env is not None:
        return seed_dev_env.lower() in ("true", "1", "yes")

    env = os.getenv("ENV", os.getenv("ENVIRONMENT", os.getenv("APP_ENV", "development"))).lower()
    return env not in ("production", "prod")


def create_admin_if_no_users(conn: sqlite3.Connection) -> None:
    """Create a default admin user on first launch if no users exist in the database."""
    from services.user_service import hash_password

    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM user")
    if cursor.fetchone()[0] == 0:
        raw_password = (
            os.getenv("DEFAULT_ADMIN_PASSWORD")
            or os.getenv("ADMIN_PASSWORD")
            or "admin"
        ).strip()
        if not raw_password:
            raw_password = "admin"

        password_hash = hash_password(raw_password)
        cursor.execute(
            """
            INSERT INTO user (id, username, password_hash, is_admin)
            VALUES (1, 'admin', ?, 1)
            """,
            (password_hash,),
        )
        conn.commit()


def run_sql_script(db_path: Path, script_path: Path) -> None:
    if not script_path.exists():
        return
    sql_text = script_path.read_text(encoding="utf-8")
    with sqlite3.connect(db_path, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(sql_text)
        conn.commit()


def init_and_seed_db() -> None:
    with sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA journal_mode = WAL;")

    run_sql_script(DB_PATH, INIT_SQL_PATH)
    run_sql_script(DB_PATH, SEED_SQL_PATH)

    with sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        create_admin_if_no_users(conn)

    if should_seed_dev():
        run_sql_script(DB_PATH, SEED_DEV_SQL_PATH)


def get_db() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
    finally:
        conn.close()
