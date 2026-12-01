"""Pytest isolation defaults so test runs never touch real MySQL or production SQLite data."""
from __future__ import annotations

import pytest


@pytest.fixture(autouse=True)
def _isolate_test_database(tmp_path, monkeypatch):
    """Default every test to a clean temporary SQLite file unless explicitly overridden."""
    monkeypatch.setenv(
        "CKD_HISTORY_DB_PATH",
        str(tmp_path / "pytest_isolated.sqlite3"),
    )
