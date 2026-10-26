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


def init_and_seed_db() -> None:
    with sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0) as conn:
        conn.execute("PRAGMA journal_mode = WAL;")

    run_sql_script(DB_PATH, INIT_SQL_PATH)
    run_sql_script(DB_PATH, SEED_SQL_PATH)


def get_db() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
    finally:
        conn.close()
