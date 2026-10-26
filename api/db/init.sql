-- Schema initialization for Nutridex SQLite database
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    modified_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS food (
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

CREATE TABLE IF NOT EXISTS logged_foods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    raw_text TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    modified_at TEXT NOT NULL DEFAULT (datetime('now')),
    user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    UNIQUE(user_id, day)
);

CREATE TABLE IF NOT EXISTS logged_food (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    food_id INTEGER REFERENCES food(id) ON DELETE SET NULL,
    raw_description TEXT,
    grams REAL NOT NULL,
    user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS weight (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS target (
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

-- Full-Text Search (FTS5) using trigram tokenizer for high-performance fuzzy matching
CREATE VIRTUAL TABLE IF NOT EXISTS food_fts USING fts5(
    description,
    content='food',
    content_rowid='id',
    tokenize='trigram'
);

-- Triggers to keep FTS5 synchronized with food table
CREATE TRIGGER IF NOT EXISTS food_ai AFTER INSERT ON food BEGIN
    INSERT INTO food_fts(rowid, description) VALUES (new.id, new.description);
END;

CREATE TRIGGER IF NOT EXISTS food_ad AFTER DELETE ON food BEGIN
    INSERT INTO food_fts(food_fts, rowid, description) VALUES('delete', old.id, old.description);
END;

CREATE TRIGGER IF NOT EXISTS food_au AFTER UPDATE ON food BEGIN
    INSERT INTO food_fts(food_fts, rowid, description) VALUES('delete', old.id, old.description);
    INSERT INTO food_fts(rowid, description) VALUES (new.id, new.description);
END;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_food_description ON food (description COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_food_user_id ON food (user_id);

CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_session_expires_at ON session (expires_at);
CREATE INDEX IF NOT EXISTS idx_session_user_id ON session (user_id);



