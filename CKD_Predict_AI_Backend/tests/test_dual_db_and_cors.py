"""Tests for Dual PostgreSQL/SQLite database abstraction and ALLOWED_ORIGINS CORS config."""
import sys
import types

import pytest

import app.history_db as db_mod
from app.main import parse_cors_origins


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
    assert db_mod._adapt_sql("SELECT * FROM users WHERE email = ?", True) == (
        "SELECT * FROM users WHERE email = %s"
    )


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
