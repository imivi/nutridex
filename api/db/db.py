from pathlib import Path
import sqlite3
from typing import Generator
from config import settings

API_DIR = Path(__file__).resolve().parent

DB_PATH = (
    Path(settings.database_path)
    if settings.database_path
    else (API_DIR.parent / "data" / "nutridex.db")
)
DB_PATH.parent.mkdir(parents=True, exist_ok=True)
INIT_SQL_PATH = API_DIR / "init.sql"
SEED_SQL_PATH = API_DIR / "seed.sql"
SEED_DEV_SQL_PATH = API_DIR / "seed_dev.sql"


def should_seed_dev() -> bool:
    return settings.is_development


def create_admin_if_no_users(conn: sqlite3.Connection) -> None:
    """Create a default admin user on first launch if no users exist in the database."""
    from services.user_service import hash_password

    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM user")
    if cursor.fetchone()[0] == 0:
        raw_password = (settings.default_admin_password or "admin").strip() or "admin"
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


def run_migrations() -> None:
    """Run all pending database migrations via Alembic up to head."""
    from alembic.config import Config
    from alembic import command

    alembic_ini_path = API_DIR.parent / "alembic.ini"
    alembic_cfg = Config(str(alembic_ini_path))
    alembic_cfg.set_main_option("script_location", str(API_DIR.parent / "alembic"))
    command.upgrade(alembic_cfg, "head")


def init_and_seed_db() -> None:
    with sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA journal_mode = WAL;")

    # Run Alembic schema migrations
    run_migrations()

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
