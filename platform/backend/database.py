"""
database.py — SQLite database for UHPC-ML Platform
Handles user accounts and prediction history.
"""
import sqlite3
import json
from datetime import datetime
from pathlib import Path

DB_PATH = Path("/tmp") / "uhpc_platform.db"


def get_connection():
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create tables if they don't exist."""
    conn = get_connection()
    cur = conn.cursor()

    cur.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            username      TEXT    UNIQUE NOT NULL,
            email         TEXT    UNIQUE NOT NULL,
            hashed_password TEXT  NOT NULL,
            full_name     TEXT    DEFAULT '',
            role          TEXT    DEFAULT 'engineer',
            created_at    TEXT    DEFAULT (datetime('now')),
            is_active     INTEGER DEFAULT 1
        )
    """)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS predictions (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id          INTEGER REFERENCES users(id),
            mix_design       TEXT    NOT NULL,
            predicted_strength REAL,
            confidence_low   REAL,
            confidence_high  REAL,
            label            TEXT    DEFAULT '',
            created_at       TEXT    DEFAULT (datetime('now'))
        )
    """)
    conn.commit()
    conn.close()


# ── User helpers ─────────────────────────────────────────────────────────────

def get_user_by_username(username: str):
    conn = get_connection()
    row = conn.execute(
        "SELECT * FROM users WHERE username = ? AND is_active = 1", (username,)
    ).fetchone()
    conn.close()
    return dict(row) if row else None


def get_user_by_email(email: str):
    conn = get_connection()
    row = conn.execute(
        "SELECT * FROM users WHERE email = ? AND is_active = 1", (email,)
    ).fetchone()
    conn.close()
    return dict(row) if row else None


def get_user_by_id(user_id: int):
    conn = get_connection()
    row = conn.execute(
        "SELECT * FROM users WHERE id = ? AND is_active = 1", (user_id,)
    ).fetchone()
    conn.close()
    return dict(row) if row else None


def create_user(username: str, email: str, hashed_password: str, full_name: str = ""):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO users (username, email, hashed_password, full_name) VALUES (?,?,?,?)",
        (username, email, hashed_password, full_name),
    )
    conn.commit()
    user_id = cur.lastrowid
    conn.close()
    return user_id


# ── Prediction history ────────────────────────────────────────────────────────

def save_prediction(user_id: int, mix_design: dict, predicted_strength: float,
                    confidence_low: float, confidence_high: float, label: str = ""):
    conn = get_connection()
    conn.execute(
        """INSERT INTO predictions
           (user_id, mix_design, predicted_strength, confidence_low, confidence_high, label)
           VALUES (?,?,?,?,?,?)""",
        (user_id, json.dumps(mix_design), predicted_strength,
         confidence_low, confidence_high, label),
    )
    conn.commit()
    conn.close()


def get_user_predictions(user_id: int, limit: int = 20):
    conn = get_connection()
    rows = conn.execute(
        """SELECT id, mix_design, predicted_strength, confidence_low,
                  confidence_high, label, created_at
           FROM predictions WHERE user_id = ?
           ORDER BY created_at DESC LIMIT ?""",
        (user_id, limit),
    ).fetchall()
    conn.close()
    result = []
    for row in rows:
        r = dict(row)
        r["mix_design"] = json.loads(r["mix_design"])
        result.append(r)
    return result
