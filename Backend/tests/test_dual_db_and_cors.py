"""Tests for Multi-DB (MySQL / PostgreSQL / SQLite) abstraction, migration, and CORS config."""
import sqlite3
import sys
import types

import pytest

import app.history_db as db_mod
from app.main import parse_cors_origins
from migrate_sqlite_to_mysql import migrate_sqlite_to_mysql


def test_database_url_detection_and_sql_adaptation(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert db_mod.get_database_url() is None
    assert db_mod.is_postgres() is False
    assert db_mod._adapt_sql("SELECT * FROM users WHERE email = ?", False) == (
        "SELECT * FROM users WHERE email = ?"
    )

    monkeypatch.setenv("DATABASE_URL", "postgres://user:pass@db.example.com:5432/ckd")
    assert db_mod.get_database_url() == "postgresql://user:pass@db.example.com:5432/ckd"
    assert db_mod.is_postgres() is True
    assert db_mod.get_mysql_config() is None
    assert db_mod._adapt_sql("SELECT * FROM users WHERE email = ?", True) == (
        "SELECT * FROM users WHERE email = %s"
    )


def test_mysql_config_detection_and_placeholder_fallback(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("CKD_HISTORY_DB_PATH", raising=False)
    monkeypatch.setenv("DB_HOST", "127.0.0.1")
    monkeypatch.setenv("DB_PORT", "3306")
    monkeypatch.setenv("DB_USER", "root")
    monkeypatch.setenv("DB_NAME", "ckd_predict_db")

    # Placeholder password safely falls back to local SQLite
    monkeypatch.setenv("DB_PASSWORD", "your_mysql_password")
    assert db_mod.get_mysql_config() is None
    assert db_mod.is_mysql() is False

    # Real password enables MySQL config
    monkeypatch.setenv("DB_PASSWORD", "secret_mysql_pw")
    cfg = db_mod.get_mysql_config()
    assert cfg == {
        "host": "127.0.0.1",
        "port": 3306,
        "user": "root",
        "password": "secret_mysql_pw",
        "database": "ckd_predict_db",
    }
    assert db_mod.is_mysql() is True

    # Isolated SQLite path (used by pytest) takes precedence over .env DB_HOST
    monkeypatch.setenv("CKD_HISTORY_DB_PATH", "/tmp/pytest.sqlite3")
    assert db_mod.get_mysql_config() is None

    # mysql:// URI via DATABASE_URL also resolves to MySQL config
    monkeypatch.delenv("CKD_HISTORY_DB_PATH", raising=False)
    monkeypatch.setenv("DATABASE_URL", "mysql+pymysql://ckd_user:pw%401@mysql.local:3307/ckd_cloud")
    uri_cfg = db_mod.get_mysql_config()
    assert uri_cfg == {
        "host": "mysql.local",
        "port": 3307,
        "user": "ckd_user",
        "password": "pw@1",
        "database": "ckd_cloud",
    }


def test_postgres_execution_path_queries_and_duplicate_handling(monkeypatch):
    pg_url = "postgresql://u:p@pg.internal:5432/kidneycare"
    monkeypatch.setenv("DATABASE_URL", pg_url)
    db_mod._PG_INITIALIZED_URLS.discard(pg_url)

    executed: list[tuple[str, tuple]] = []
    closed_count = 0

    class FakeIntegrityError(Exception):
        pgcode = "23505"

    class FakeCursor:
        def __init__(self):
            self.rowcount = 1
            self._last_sql = ""
            self._last_params = ()

        def execute(self, sql, params=()):
            self._last_sql = sql
            self._last_params = tuple(params) if params else ()
            executed.append((sql, self._last_params))
            if "INSERT INTO users" in sql and "dup@example.com" in self._last_params:
                raise FakeIntegrityError("duplicate key value")

        def fetchone(self):
            if "RETURNING id" in self._last_sql:
                return {"id": 42}
            return None

        def fetchall(self):
            return []

    class FakeConn:
        def cursor(self):
            return FakeCursor()

        def commit(self):
            pass

        def rollback(self):
            pass

        def close(self):
            nonlocal closed_count
            closed_count += 1

    fake_psycopg2 = types.ModuleType("psycopg2")
    fake_psycopg2.connect = lambda url, cursor_factory=None: FakeConn()
    fake_extras = types.ModuleType("psycopg2.extras")
    fake_extras.RealDictCursor = object()

    monkeypatch.setitem(sys.modules, "psycopg2", fake_psycopg2)
    monkeypatch.setitem(sys.modules, "psycopg2.extras", fake_extras)

    user = db_mod.create_user(
        full_name="Cloud User",
        email="cloud@example.com",
        password_hash="pbkdf2_sha256$1$salt$hex",
    )
    assert user["id"] == 42
    assert any("SERIAL PRIMARY KEY" in sql for sql, _ in executed)
    assert not any("AUTOINCREMENT" in sql or "PRAGMA" in sql for sql, _ in executed)
    assert any(
        "INSERT INTO users" in sql and "VALUES (%s, %s" in sql and "RETURNING id" in sql
        for sql, _ in executed
    )

    with pytest.raises(db_mod.DuplicateAccountError):
        db_mod.create_user(
            full_name="Dup User",
            email="dup@example.com",
            password_hash="pbkdf2_sha256$1$salt$hex",
        )

    rec = db_mod.insert_record(
        mode="deep_ml",
        predicted_group="non_ckd",
        score=0.12,
        model_version="CKD-8-RF-step4-2026",
        label="Cloud Check",
        summary={"age": 35},
        user_id=42,
    )
    assert rec["id"] == 42
    assert any("INSERT INTO assessment_history" in sql and "RETURNING id" in sql for sql, _ in executed)
    assert closed_count >= 3

    db_mod._PG_INITIALIZED_URLS.discard(pg_url)


def _install_fake_pymysql(monkeypatch, *, duplicate_email: str = "dup@example.com"):
    executed: list[tuple[str, tuple, str | None]] = []
    connect_calls: list[dict] = []
    closed_count = 0

    class FakeMySQLError(Exception):
        pass

    class FakeCursor:
        def __init__(self, database: str | None):
            self._database = database
            self.rowcount = 1
            self.lastrowid = 77
            self._last_sql = ""

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def execute(self, sql, params=()):
            self._last_sql = sql
            params_tuple = tuple(params) if params else ()
            executed.append((sql, params_tuple, self._database))
            if "INSERT INTO users" in sql and duplicate_email in params_tuple:
                raise FakeMySQLError(1062, "Duplicate entry for key 'email'")

        def fetchone(self):
            return None

        def fetchall(self):
            if "FROM assessment_history" in self._last_sql:
                return [
                    {
                        "id": 77,
                        "user_id": 77,
                        "created_at": "2026-12-01T00:00:00+00:00",
                        "mode": "deep_ml",
                        "predicted_group": "non_ckd",
                        "score": 0.14,
                        "model_version": "CKD-8-RF-step4-2026",
                        "label": "MySQL Record",
                        "summary_json": '{"age": 40}',
                    }
                ]
            return []

    class FakeConn:
        def __init__(self, database: str | None):
            self._database = database

        def cursor(self):
            return FakeCursor(self._database)

        def commit(self):
            pass

        def rollback(self):
            pass

        def close(self):
            nonlocal closed_count
            closed_count += 1

    fake_pymysql = types.ModuleType("pymysql")
    fake_cursors = types.ModuleType("pymysql.cursors")
    fake_cursors.DictCursor = object()
    fake_pymysql.cursors = fake_cursors

    def fake_connect(**kwargs):
        connect_calls.append(kwargs)
        return FakeConn(kwargs.get("database"))

    fake_pymysql.connect = fake_connect
    monkeypatch.setitem(sys.modules, "pymysql", fake_pymysql)
    monkeypatch.setitem(sys.modules, "pymysql.cursors", fake_cursors)
    return executed, connect_calls, lambda: closed_count


def test_mysql_execution_path_queries_and_duplicate_handling(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("CKD_HISTORY_DB_PATH", raising=False)
    monkeypatch.setenv("DB_HOST", "127.0.0.1")
    monkeypatch.setenv("DB_PORT", "3306")
    monkeypatch.setenv("DB_USER", "root")
    monkeypatch.setenv("DB_PASSWORD", "test_mysql_pw")
    monkeypatch.setenv("DB_NAME", "ckd_predict_db")

    mysql_key = ("127.0.0.1", 3306, "root", "ckd_predict_db")
    db_mod._MYSQL_INITIALIZED_KEYS.discard(mysql_key)

    executed, connect_calls, get_closed_count = _install_fake_pymysql(monkeypatch)

    user = db_mod.create_user(
        full_name="MySQL User",
        email="mysql@example.com",
        password_hash="pbkdf2_sha256$1$salt$hex",
    )
    assert user["id"] == 77
    assert connect_calls[0].get("database") is None
    assert connect_calls[1].get("database") == "ckd_predict_db"
    assert any(
        "CREATE DATABASE IF NOT EXISTS `ckd_predict_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" in sql
        for sql, _, _ in executed
    )
    ddl_sqls = [sql for sql, _, _ in executed if "CREATE TABLE IF NOT EXISTS" in sql]
    assert len(ddl_sqls) == 4
    assert all("AUTO_INCREMENT PRIMARY KEY" in s for s in ddl_sqls if "user_sessions" not in s)
    assert any("email VARCHAR(255) NOT NULL UNIQUE" in s for s in ddl_sqls)
    assert any("token_hash VARCHAR(255) PRIMARY KEY" in s for s in ddl_sqls)
    assert not any("AUTOINCREMENT" in s or "PRAGMA" in s or "SERIAL" in s for s in ddl_sqls)
    assert any("INSERT INTO users" in sql and "VALUES (%s, %s" in sql for sql, _, _ in executed)

    with pytest.raises(db_mod.DuplicateAccountError):
        db_mod.create_user(
            full_name="Dup MySQL User",
            email="dup@example.com",
            password_hash="pbkdf2_sha256$1$salt$hex",
        )

    rec = db_mod.insert_record(
        mode="deep_ml",
        predicted_group="non_ckd",
        score=0.14,
        model_version="CKD-8-RF-step4-2026",
        label="MySQL Record",
        summary={"age": 40},
        user_id=77,
    )
    assert rec["id"] == 77
    assert any(
        "INSERT INTO assessment_history" in sql and "VALUES (%s, %s" in sql
        for sql, _, _ in executed
    )

    records = db_mod.list_records(limit=10, user_id=77)
    assert len(records) == 1
    assert records[0]["summary"] == {"age": 40}
    assert any(
        "FROM assessment_history" in sql and params == (77, 10)
        for sql, params, _ in executed
    )
    assert get_closed_count() >= 5

    db_mod._MYSQL_INITIALIZED_KEYS.discard(mysql_key)


def test_migrate_sqlite_to_mysql_uses_insert_ignore(tmp_path, monkeypatch):
    sqlite_file = tmp_path / "source.sqlite3"
    conn = sqlite3.connect(sqlite_file)
    conn.execute(
        "CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT, auth_provider TEXT NOT NULL DEFAULT 'local', google_sub TEXT UNIQUE, avatar_url TEXT, created_at TEXT NOT NULL)"
    )
    conn.execute(
        "CREATE TABLE user_sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)"
    )
    conn.execute(
        "CREATE TABLE assessment_history (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, created_at TEXT NOT NULL, mode TEXT NOT NULL, predicted_group TEXT NOT NULL, score REAL NOT NULL, model_version TEXT NOT NULL, label TEXT NOT NULL, summary_json TEXT NOT NULL)"
    )
    conn.execute(
        "CREATE TABLE password_resets (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, otp_code TEXT NOT NULL, expires_at TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)"
    )
    conn.execute(
        "INSERT INTO users VALUES (1, 'User Mot', 'u1@example.com', 'hash', 'local', NULL, NULL, '2026-12-01T00:00:00Z')"
    )
    conn.execute(
        "INSERT INTO user_sessions VALUES ('tok1', 1, '2026-12-01T00:00:00Z', '2026-12-08T00:00:00Z')"
    )
    conn.execute(
        "INSERT INTO assessment_history VALUES (5, 1, '2026-12-01T00:00:00Z', 'deep_ml', 'non_ckd', 0.1, 'v1', 'Test', '{\"age\": 30}')"
    )
    conn.execute(
        "INSERT INTO password_resets VALUES (2, 'u1@example.com', 'otphash', '2026-12-01T01:00:00Z', 1, '2026-12-01T00:00:00Z')"
    )
    conn.commit()
    conn.close()

    cfg = {
        "host": "127.0.0.1",
        "port": 3306,
        "user": "root",
        "password": "test_mysql_pw",
        "database": "ckd_predict_db",
    }
    mysql_key = ("127.0.0.1", 3306, "root", "ckd_predict_db")
    db_mod._MYSQL_INITIALIZED_KEYS.discard(mysql_key)

    executed, _, _ = _install_fake_pymysql(monkeypatch, duplicate_email="__none__")
    report = migrate_sqlite_to_mysql(sqlite_file, cfg)

    assert report["users"] == {"source": 1, "inserted": 1, "skipped": 0}
    assert report["user_sessions"] == {"source": 1, "inserted": 1, "skipped": 0}
    assert report["assessment_history"] == {"source": 1, "inserted": 1, "skipped": 0}
    assert report["password_resets"] == {"source": 1, "inserted": 1, "skipped": 0}

    insert_order = [
        sql.split("INTO ", 1)[1].split(" ", 1)[0]
        for sql, _, _ in executed
        if sql.startswith("INSERT IGNORE INTO ")
    ]
    assert insert_order == ["users", "user_sessions", "assessment_history", "password_resets"]
    db_mod._MYSQL_INITIALIZED_KEYS.discard(mysql_key)


def test_parse_cors_origins_reads_allowed_origins(monkeypatch):
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    monkeypatch.delenv("CKD_CORS_ORIGINS", raising=False)
    assert parse_cors_origins() == ["http://localhost:5173", "http://127.0.0.1:5173"]

    monkeypatch.setenv(
        "ALLOWED_ORIGINS",
        "https://kidneycare.vercel.app/, http://localhost:5173, https://kidneycare.vercel.app",
    )
    assert parse_cors_origins() == [
        "https://kidneycare.vercel.app",
        "http://localhost:5173",
    ]
