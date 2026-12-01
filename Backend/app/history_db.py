"""Multi-database storage layer: MySQL (pymysql), PostgreSQL (psycopg2), and SQLite fallback."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hmac
import json
import logging
import os
from pathlib import Path
import re
import sqlite3
import sys
from urllib.parse import unquote, urlparse

logger = logging.getLogger("ckd_backend")

DEFAULT_DB_PATH = Path(__file__).resolve().parents[1] / "ckd_history.sqlite3"
_PG_INITIALIZED_URLS: set[str] = set()
_MYSQL_INITIALIZED_KEYS: set[tuple[str, int, str, str]] = set()
_PLACEHOLDER_DB_PASSWORDS = frozenset({"your_mysql_password"})
_MYSQL_DB_NAME_RE = re.compile(r"^[A-Za-z0-9_]+$")


class DuplicateAccountError(Exception):
    """Raised when registering an email that already exists in the database."""


def get_db_path() -> Path:
    custom = os.getenv("CKD_HISTORY_DB_PATH", "").strip()
    return Path(custom) if custom else DEFAULT_DB_PATH


def get_database_url() -> str | None:
    """Return normalized postgresql:// URI if DATABASE_URL is configured for PostgreSQL."""
    raw = os.getenv("DATABASE_URL", "").strip()
    if not raw:
        return None
    if raw.startswith("postgres://"):
        return "postgresql://" + raw[len("postgres://") :]
    if raw.startswith("postgresql://"):
        return raw
    return None


def get_mysql_config() -> dict | None:
    """Return normalized MySQL connection config dict if configured, else None.

    Priority:
    1. PostgreSQL via DATABASE_URL takes precedence -> returns None.
    2. mysql:// or mysql+pymysql:// via DATABASE_URL -> parsed MySQL config.
    3. CKD_HISTORY_DB_PATH (used by pytest / isolated SQLite runs) -> returns None.
    4. DB_HOST + DB_NAME with non-placeholder DB_PASSWORD -> MySQL config.
    """
    if get_database_url() is not None:
        return None

    raw_url = os.getenv("DATABASE_URL", "").strip()
    if raw_url.startswith(("mysql://", "mysql+pymysql://")):
        normalized = (
            "mysql://" + raw_url[len("mysql+pymysql://") :]
            if raw_url.startswith("mysql+pymysql://")
            else raw_url
        )
        parsed = urlparse(normalized)
        db_name = parsed.path.lstrip("/") or "ckd_predict_db"
        return {
            "host": parsed.hostname or "127.0.0.1",
            "port": parsed.port or 3306,
            "user": unquote(parsed.username) if parsed.username else "root",
            "password": unquote(parsed.password) if parsed.password is not None else "",
            "database": db_name,
        }

    if os.getenv("CKD_HISTORY_DB_PATH", "").strip():
        return None

    db_host = os.getenv("DB_HOST", "").strip()
    db_name = os.getenv("DB_NAME", "").strip()
    if not db_host or not db_name:
        return None

    db_password = os.getenv("DB_PASSWORD", "")
    if db_password.strip() in _PLACEHOLDER_DB_PASSWORDS:
        return None

    try:
        db_port = int(os.getenv("DB_PORT", "3306").strip() or "3306")
    except ValueError:
        db_port = 3306
    db_user = os.getenv("DB_USER", "").strip() or "root"

    return {
        "host": db_host,
        "port": db_port,
        "user": db_user,
        "password": db_password,
        "database": db_name,
    }


def is_postgres() -> bool:
    return get_database_url() is not None


def is_mysql() -> bool:
    return get_mysql_config() is not None


def _adapt_sql(sql: str, use_percent_s: bool) -> str:
    return sql.replace("?", "%s") if use_percent_s else sql


def _is_unique_violation(exc: Exception) -> bool:
    if isinstance(exc, sqlite3.IntegrityError):
        return True
    if getattr(exc, "pgcode", None) == "23505":
        return True
    args = getattr(exc, "args", None)
    if args and args[0] == 1062:
        return True
    name = type(exc).__name__
    return name in ("IntegrityError", "UniqueViolation")


def _validate_mysql_db_name(db_name: str) -> str:
    clean = db_name.strip()
    if not _MYSQL_DB_NAME_RE.match(clean):
        raise ValueError(
            f"Tên database MySQL không hợp lệ ({clean!r}). Chỉ cho phép chữ cái, số và dấu gạch dưới."
        )
    return clean


def _connect(*, foreign_keys: bool = True) -> sqlite3.Connection:
    """Direct SQLite connection helper (used by local fallback and SQLite unit tests)."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute(f"PRAGMA foreign_keys = {'ON' if foreign_keys else 'OFF'}")
    return conn


def _connect_postgres(pg_url: str):
    try:
        import psycopg2
        from psycopg2.extras import RealDictCursor
    except ImportError as exc:
        raise RuntimeError(
            "DATABASE_URL được cấu hình cho PostgreSQL nhưng chưa cài đặt psycopg2-binary."
        ) from exc
    return psycopg2.connect(pg_url, cursor_factory=RealDictCursor)


def _connect_mysql(cfg: dict, *, include_db: bool = True):
    try:
        import pymysql
        from pymysql.cursors import DictCursor
    except ImportError as exc:
        raise RuntimeError(
            "MySQL được cấu hình nhưng chưa cài đặt pymysql."
        ) from exc

    kwargs = {
        "host": cfg["host"],
        "port": int(cfg["port"]),
        "user": cfg["user"],
        "password": cfg["password"],
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": False,
        "connect_timeout": 10,
    }
    if include_db:
        kwargs["database"] = cfg["database"]
    return pymysql.connect(**kwargs)


class _DBSession:
    """Unified context manager wrapping MySQL (pymysql), PostgreSQL (psycopg2), or SQLite."""

    def __init__(self, *, foreign_keys: bool = True):
        pg_url = get_database_url()
        mysql_cfg = None if pg_url is not None else get_mysql_config()
        self.postgres = pg_url is not None
        self.mysql = mysql_cfg is not None
        self._pg_url = pg_url
        self._mysql_cfg = mysql_cfg
        self._foreign_keys = foreign_keys
        self._conn = None

    def __enter__(self) -> "_DBSession":
        if self.postgres and self._pg_url is not None:
            self._conn = _connect_postgres(self._pg_url)
        elif self.mysql and self._mysql_cfg is not None:
            self._conn = _connect_mysql(self._mysql_cfg, include_db=True)
        else:
            self._conn = _connect(foreign_keys=self._foreign_keys)
        return self

    def __exit__(self, exc_type, _exc_val, _exc_tb) -> None:
        if self._conn is None:
            return
        try:
            if exc_type is not None:
                self._conn.rollback()
        finally:
            self._conn.close()
            self._conn = None

    def execute(self, sql: str, params: tuple | list = ()):
        assert self._conn is not None
        use_percent_s = self.postgres or self.mysql
        adapted = _adapt_sql(sql, use_percent_s)
        if use_percent_s:
            cur = self._conn.cursor()
            cur.execute(adapted, params)
            return cur
        return self._conn.execute(adapted, params)

    def insert_returning_id(self, sql: str, params: tuple | list = ()) -> int:
        assert self._conn is not None
        if self.postgres:
            stmt = _adapt_sql(sql.rstrip().rstrip(";") + " RETURNING id", True)
            cur = self._conn.cursor()
            cur.execute(stmt, params)
            row = cur.fetchone()
            if row is None:
                raise RuntimeError("PostgreSQL INSERT RETURNING id returned no row.")
            return int(row["id"] if isinstance(row, dict) else row[0])
        if self.mysql:
            stmt = _adapt_sql(sql, True)
            cur = self._conn.cursor()
            cur.execute(stmt, params)
            return int(cur.lastrowid)
        cur = self._conn.execute(sql, params)
        return int(cur.lastrowid)

    def commit(self) -> None:
        assert self._conn is not None
        self._conn.commit()


def _open_db(*, foreign_keys: bool = True) -> _DBSession:
    return _DBSession(foreign_keys=foreign_keys)


def log_database_status() -> None:
    """Log database engine at startup without leaking credentials."""
    pg_url = get_database_url()
    if pg_url is not None:
        parsed = urlparse(pg_url)
        host = parsed.hostname or "unknown-host"
        db_name = parsed.path.lstrip("/") or "postgres"
        msg = f"[DB READY] PostgreSQL host={host} db={db_name}"
        logger.info(msg)
        print(msg, file=sys.stderr, flush=True)
        return

    mysql_cfg = get_mysql_config()
    if mysql_cfg is not None:
        msg = (
            f"[DB READY] MySQL host={mysql_cfg['host']} port={mysql_cfg['port']} "
            f"db={mysql_cfg['database']}"
        )
        logger.info(msg)
        print(msg, file=sys.stderr, flush=True)
        return

    db_path = get_db_path()
    msg = f"[DB READY] Local SQLite path={db_path}"
    logger.info(msg)
    print(msg, file=sys.stderr, flush=True)
    if (
        not os.getenv("CKD_HISTORY_DB_PATH", "").strip()
        and os.getenv("DB_HOST", "").strip()
        and os.getenv("DB_PASSWORD", "").strip() in _PLACEHOLDER_DB_PASSWORDS
    ):
        notice = (
            "[DB NOTICE] DB_PASSWORD in .env is still placeholder 'your_mysql_password' -> "
            "using local SQLite until real MySQL password is set."
        )
        logger.warning(notice)
        print(notice, file=sys.stderr, flush=True)


def _init_mysql_schema(cfg: dict) -> None:
    key = (cfg["host"], int(cfg["port"]), cfg["user"], cfg["database"])
    if key in _MYSQL_INITIALIZED_KEYS:
        return

    db_name = _validate_mysql_db_name(cfg["database"])
    conn_init = _connect_mysql(cfg, include_db=False)
    try:
        with conn_init.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn_init.commit()
    except Exception:
        conn_init.rollback()
        raise
    finally:
        conn_init.close()

    conn = _connect_mysql(cfg, include_db=True)
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    full_name VARCHAR(255) NOT NULL,
                    email VARCHAR(255) NOT NULL UNIQUE,
                    password_hash VARCHAR(255) NULL,
                    auth_provider VARCHAR(32) NOT NULL DEFAULT 'local',
                    google_sub VARCHAR(255) NULL UNIQUE,
                    avatar_url TEXT NULL,
                    created_at VARCHAR(64) NOT NULL
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS user_sessions (
                    token_hash VARCHAR(255) PRIMARY KEY,
                    user_id INT NOT NULL,
                    created_at VARCHAR(64) NOT NULL,
                    expires_at VARCHAR(64) NOT NULL,
                    INDEX idx_user_sessions_user_id (user_id),
                    CONSTRAINT fk_user_sessions_user
                        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS assessment_history (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    user_id INT NULL,
                    created_at VARCHAR(64) NOT NULL,
                    mode VARCHAR(64) NOT NULL,
                    predicted_group VARCHAR(64) NOT NULL,
                    score DOUBLE NOT NULL,
                    model_version VARCHAR(128) NOT NULL,
                    label VARCHAR(255) NOT NULL,
                    summary_json LONGTEXT NOT NULL,
                    INDEX idx_history_user_id (user_id),
                    CONSTRAINT fk_history_user
                        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS password_resets (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    email VARCHAR(255) NOT NULL,
                    otp_code VARCHAR(255) NOT NULL,
                    expires_at VARCHAR(64) NOT NULL,
                    used TINYINT(1) NOT NULL DEFAULT 0,
                    created_at VARCHAR(64) NOT NULL,
                    INDEX idx_password_resets_email (email)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """
            )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    _MYSQL_INITIALIZED_KEYS.add(key)


def _init_postgres_schema(pg_url: str) -> None:
    if pg_url in _PG_INITIALIZED_URLS:
        return
    with _open_db() as db:
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT,
                auth_provider TEXT NOT NULL DEFAULT 'local',
                google_sub TEXT UNIQUE,
                avatar_url TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS user_sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS assessment_history (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                created_at TEXT NOT NULL,
                mode TEXT NOT NULL,
                predicted_group TEXT NOT NULL,
                score DOUBLE PRECISION NOT NULL,
                model_version TEXT NOT NULL,
                label TEXT NOT NULL,
                summary_json TEXT NOT NULL
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS password_resets (
                id SERIAL PRIMARY KEY,
                email TEXT NOT NULL,
                otp_code TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )
        db.commit()
    _PG_INITIALIZED_URLS.add(pg_url)


def init_db() -> None:
    pg_url = get_database_url()
    if pg_url is not None:
        _init_postgres_schema(pg_url)
        return

    mysql_cfg = get_mysql_config()
    if mysql_cfg is not None:
        _init_mysql_schema(mysql_cfg)
        return

    with _connect(foreign_keys=False) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT,
                auth_provider TEXT NOT NULL DEFAULT 'local',
                google_sub TEXT UNIQUE,
                avatar_url TEXT,
                created_at TEXT NOT NULL
            )
            """
        )

        # Idempotent schema upgrade if an earlier local SQLite users table exists
        user_cols = {
            row["name"]: dict(row)
            for row in conn.execute("PRAGMA table_info(users)").fetchall()
        }
        needs_user_rebuild = (
            "auth_provider" not in user_cols
            or "google_sub" not in user_cols
            or "avatar_url" not in user_cols
            or user_cols.get("password_hash", {}).get("notnull", 0) == 1
        )
        if needs_user_rebuild:
            conn.execute(
                """
                CREATE TABLE users_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT,
                    auth_provider TEXT NOT NULL DEFAULT 'local',
                    google_sub TEXT UNIQUE,
                    avatar_url TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            has_provider = "auth_provider" in user_cols
            has_sub = "google_sub" in user_cols
            has_avatar = "avatar_url" in user_cols
            conn.execute(
                f"""
                INSERT INTO users_new (id, full_name, email, password_hash, auth_provider, google_sub, avatar_url, created_at)
                SELECT
                    id,
                    full_name,
                    email,
                    password_hash,
                    {"auth_provider" if has_provider else "'local'"},
                    {"google_sub" if has_sub else "NULL"},
                    {"avatar_url" if has_avatar else "NULL"},
                    created_at
                FROM users
                """
            )
            conn.execute("DROP TABLE users")
            conn.execute("ALTER TABLE users_new RENAME TO users")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS user_sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS assessment_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                created_at TEXT NOT NULL,
                mode TEXT NOT NULL,
                predicted_group TEXT NOT NULL,
                score REAL NOT NULL,
                model_version TEXT NOT NULL,
                label TEXT NOT NULL,
                summary_json TEXT NOT NULL
            )
            """
        )
        history_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(assessment_history)").fetchall()
        }
        if "user_id" not in history_cols:
            conn.execute(
                "ALTER TABLE assessment_history ADD COLUMN user_id INTEGER REFERENCES users (id) ON DELETE CASCADE"
            )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS password_resets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL,
                otp_code TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


# ============================================================
# Users & Sessions
# ============================================================


def _row_to_public_user(row) -> dict:
    return {
        "id": int(row["id"]),
        "full_name": row["full_name"],
        "email": row["email"],
        "auth_provider": row["auth_provider"] or "local",
        "avatar_url": row["avatar_url"],
        "created_at": row["created_at"],
    }


def create_user(
    *,
    full_name: str,
    email: str,
    password_hash: str | None = None,
    auth_provider: str = "local",
    google_sub: str | None = None,
    avatar_url: str | None = None,
) -> dict:
    init_db()
    created_at = datetime.now(timezone.utc).isoformat()
    with _open_db() as db:
        try:
            user_id = db.insert_returning_id(
                """
                INSERT INTO users (full_name, email, password_hash, auth_provider, google_sub, avatar_url, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    full_name,
                    email,
                    password_hash,
                    auth_provider,
                    google_sub,
                    avatar_url,
                    created_at,
                ),
            )
            db.commit()
        except Exception as exc:
            if _is_unique_violation(exc):
                raise DuplicateAccountError("Duplicate email or google_sub") from exc
            raise
    return {
        "id": user_id,
        "full_name": full_name,
        "email": email,
        "auth_provider": auth_provider,
        "avatar_url": avatar_url,
        "created_at": created_at,
    }


def get_user_by_email(email: str) -> dict | None:
    init_db()
    with _open_db() as db:
        row = db.execute(
            """
            SELECT id, full_name, email, password_hash, auth_provider, google_sub, avatar_url, created_at
            FROM users WHERE email = ?
            """,
            (email,),
        ).fetchone()
    return dict(row) if row is not None else None


def get_user_by_google_sub(google_sub: str) -> dict | None:
    init_db()
    with _open_db() as db:
        row = db.execute(
            """
            SELECT id, full_name, email, password_hash, auth_provider, google_sub, avatar_url, created_at
            FROM users WHERE google_sub = ?
            """,
            (google_sub,),
        ).fetchone()
    return dict(row) if row is not None else None


def upsert_google_user(
    *,
    google_sub: str,
    email: str,
    full_name: str,
    avatar_url: str | None,
) -> dict:
    init_db()
    by_sub = get_user_by_google_sub(google_sub)
    if by_sub is not None:
        with _open_db() as db:
            db.execute(
                """
                UPDATE users
                SET full_name = ?, avatar_url = ?
                WHERE id = ?
                """,
                (full_name or by_sub["full_name"], avatar_url or by_sub["avatar_url"], by_sub["id"]),
            )
            db.commit()
            updated = db.execute(
                "SELECT id, full_name, email, auth_provider, avatar_url, created_at FROM users WHERE id = ?",
                (by_sub["id"],),
            ).fetchone()
        return _row_to_public_user(updated)

    by_email = get_user_by_email(email)
    if by_email is not None:
        with _open_db() as db:
            db.execute(
                """
                UPDATE users
                SET google_sub = ?, avatar_url = COALESCE(?, avatar_url)
                WHERE id = ?
                """,
                (google_sub, avatar_url, by_email["id"]),
            )
            db.commit()
            updated = db.execute(
                "SELECT id, full_name, email, auth_provider, avatar_url, created_at FROM users WHERE id = ?",
                (by_email["id"],),
            ).fetchone()
        return _row_to_public_user(updated)

    return create_user(
        full_name=full_name,
        email=email,
        password_hash=None,
        auth_provider="google",
        google_sub=google_sub,
        avatar_url=avatar_url,
    )


def get_user_by_id(user_id: int) -> dict | None:
    init_db()
    with _open_db() as db:
        row = db.execute(
            "SELECT id, full_name, email, auth_provider, avatar_url, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    return _row_to_public_user(row) if row is not None else None


def create_session(*, user_id: int, token_hash: str, ttl_days: int = 7) -> None:
    init_db()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=ttl_days)
    with _open_db() as db:
        db.execute(
            """
            INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at)
            VALUES (?, ?, ?, ?)
            """,
            (token_hash, user_id, now.isoformat(), expires_at.isoformat()),
        )
        db.commit()


def get_user_by_token_hash(token_hash: str) -> dict | None:
    init_db()
    with _open_db() as db:
        row = db.execute(
            """
            SELECT u.id, u.full_name, u.email, u.auth_provider, u.avatar_url, u.created_at, s.expires_at
            FROM user_sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (token_hash,),
        ).fetchone()
        if row is None:
            return None
        try:
            expires_at = datetime.fromisoformat(row["expires_at"])
        except ValueError:
            expires_at = datetime.min.replace(tzinfo=timezone.utc)
        if expires_at <= datetime.now(timezone.utc):
            db.execute("DELETE FROM user_sessions WHERE token_hash = ?", (token_hash,))
            db.commit()
            return None
    return _row_to_public_user(row)


def delete_session(token_hash: str) -> int:
    init_db()
    with _open_db() as db:
        cur = db.execute(
            "DELETE FROM user_sessions WHERE token_hash = ?",
            (token_hash,),
        )
        db.commit()
        return int(cur.rowcount)


# ============================================================
# Password Resets (Hashed 6-digit OTP + 60s spam cooldown)
# ============================================================


def get_otp_cooldown_remaining_seconds(*, email: str, cooldown_seconds: int = 60) -> int:
    init_db()
    with _open_db() as db:
        row = db.execute(
            """
            SELECT created_at
            FROM password_resets
            WHERE email = ?
            ORDER BY id DESC
            LIMIT 1
            """,
            (email,),
        ).fetchone()
    if row is None:
        return 0
    try:
        created_at = datetime.fromisoformat(row["created_at"])
    except ValueError:
        return 0
    elapsed = (datetime.now(timezone.utc) - created_at).total_seconds()
    remaining = int(cooldown_seconds - elapsed)
    return remaining if remaining > 0 else 0


def create_password_reset(*, email: str, otp_hash: str, ttl_minutes: int = 10) -> dict:
    init_db()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=ttl_minutes)
    created_at_str = now.isoformat()
    expires_at_str = expires_at.isoformat()
    with _open_db() as db:
        db.execute(
            "UPDATE password_resets SET used = 1 WHERE email = ? AND used = 0",
            (email,),
        )
        reset_id = db.insert_returning_id(
            """
            INSERT INTO password_resets (email, otp_code, expires_at, used, created_at)
            VALUES (?, ?, ?, 0, ?)
            """,
            (email, otp_hash, expires_at_str, created_at_str),
        )
        db.commit()
    return {
        "id": reset_id,
        "email": email,
        "expires_at": expires_at_str,
        "used": 0,
        "created_at": created_at_str,
    }


def get_valid_password_reset(*, email: str, otp_hash: str) -> dict | None:
    init_db()
    with _open_db() as db:
        row = db.execute(
            """
            SELECT id, email, otp_code, expires_at, used, created_at
            FROM password_resets
            WHERE email = ? AND used = 0
            ORDER BY id DESC
            LIMIT 1
            """,
            (email,),
        ).fetchone()
    if row is None:
        return None
    if not hmac.compare_digest(str(row["otp_code"]), otp_hash):
        return None
    try:
        expires_at = datetime.fromisoformat(row["expires_at"])
    except ValueError:
        return None
    if expires_at <= datetime.now(timezone.utc):
        return None
    return dict(row)


def mark_password_reset_used(reset_id: int) -> None:
    init_db()
    with _open_db() as db:
        db.execute(
            "UPDATE password_resets SET used = 1 WHERE id = ?",
            (reset_id,),
        )
        db.commit()


def update_user_password(*, email: str, new_password_hash: str) -> bool:
    init_db()
    with _open_db() as db:
        user_row = db.execute(
            "SELECT id FROM users WHERE email = ?",
            (email,),
        ).fetchone()
        if user_row is None:
            return False
        user_id = int(user_row["id"])
        cur = db.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (new_password_hash, user_id),
        )
        db.execute(
            "DELETE FROM user_sessions WHERE user_id = ?",
            (user_id,),
        )
        db.commit()
        return int(cur.rowcount) > 0


# ============================================================
# Assessment History (Scoped strictly by authenticated user_id)
# ============================================================


def insert_record(
    *,
    mode: str,
    predicted_group: str,
    score: float,
    model_version: str,
    label: str,
    summary: dict,
    user_id: int,
) -> dict:
    init_db()
    created_at = datetime.now(timezone.utc).isoformat()
    summary_text = json.dumps(summary, ensure_ascii=False)
    with _open_db() as db:
        record_id = db.insert_returning_id(
            """
            INSERT INTO assessment_history (
                user_id, created_at, mode, predicted_group, score, model_version, label, summary_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                created_at,
                mode,
                predicted_group,
                float(score),
                model_version,
                label,
                summary_text,
            ),
        )
        db.commit()
    return {
        "id": record_id,
        "user_id": user_id,
        "created_at": created_at,
        "mode": mode,
        "predicted_group": predicted_group,
        "score": float(score),
        "model_version": model_version,
        "label": label,
        "summary": summary,
    }


def list_records(limit: int = 50, user_id: int | None = None) -> list[dict]:
    init_db()
    if user_id is None:
        return []
    with _open_db() as db:
        rows = db.execute(
            """
            SELECT id, user_id, created_at, mode, predicted_group, score, model_version, label, summary_json
            FROM assessment_history
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ?
            """,
            (int(user_id), int(limit)),
        ).fetchall()

    results = []
    for row in rows:
        try:
            summary = json.loads(row["summary_json"])
        except Exception:
            summary = {}
        results.append(
            {
                "id": int(row["id"]),
                "user_id": int(row["user_id"]),
                "created_at": row["created_at"],
                "mode": row["mode"],
                "predicted_group": row["predicted_group"],
                "score": float(row["score"]),
                "model_version": row["model_version"],
                "label": row["label"],
                "summary": summary if isinstance(summary, dict) else {},
            }
        )
    return results


def delete_record(record_id: int, user_id: int) -> int:
    init_db()
    with _open_db() as db:
        cur = db.execute(
            "DELETE FROM assessment_history WHERE id = ? AND user_id = ?",
            (record_id, user_id),
        )
        db.commit()
        return int(cur.rowcount)


def clear_records(user_id: int) -> int:
    init_db()
    with _open_db() as db:
        cur = db.execute(
            "DELETE FROM assessment_history WHERE user_id = ?",
            (user_id,),
        )
        db.commit()
        return int(cur.rowcount)
