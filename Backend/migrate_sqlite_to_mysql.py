"""Chuyển toàn bộ dữ liệu từ SQLite (ckd_history.sqlite3) sang MySQL an toàn bằng INSERT IGNORE.

Cách chạy (sau khi điền DB_PASSWORD thật trong Backend/.env):
    cd d:\\CKD_Predict_AI\\Backend
    d:\\CKD_Predict_AI\\.venv\\Scripts\\python.exe migrate_sqlite_to_mysql.py
"""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import sqlite3
import sys

from app.auth import load_backend_env
from app.history_db import (
    DEFAULT_DB_PATH,
    _connect_mysql,
    _init_mysql_schema,
    get_mysql_config,
)


_TABLE_MIGRATION_SPECS: list[tuple[str, tuple[str, ...]]] = [
    (
        "users",
        (
            "id",
            "full_name",
            "email",
            "password_hash",
            "auth_provider",
            "google_sub",
            "avatar_url",
            "created_at",
        ),
    ),
    (
        "user_sessions",
        ("token_hash", "user_id", "created_at", "expires_at"),
    ),
    (
        "assessment_history",
        (
            "id",
            "user_id",
            "created_at",
            "mode",
            "predicted_group",
            "score",
            "model_version",
            "label",
            "summary_json",
        ),
    ),
    (
        "password_resets",
        ("id", "email", "otp_code", "expires_at", "used", "created_at"),
    ),
]


def _normalize_sqlite_users_select(sqlite_conn: sqlite3.Connection, cols: tuple[str, ...]) -> str:
    existing = {
        row[1] for row in sqlite_conn.execute("PRAGMA table_info(users)").fetchall()
    }
    select_parts: list[str] = []
    for col in cols:
        if col in existing:
            select_parts.append(col)
        elif col == "auth_provider":
            select_parts.append("'local' AS auth_provider")
        else:
            select_parts.append(f"NULL AS {col}")
    return ", ".join(select_parts)


def migrate_sqlite_to_mysql(sqlite_path: Path, cfg: dict) -> dict[str, dict[str, int]]:
    """Copy all rows from SQLite into MySQL idempotently using INSERT IGNORE."""
    if not sqlite_path.is_file():
        raise FileNotFoundError(f"Không tìm thấy file SQLite nguồn: {sqlite_path}")

    _init_mysql_schema(cfg)

    sqlite_conn = sqlite3.connect(str(sqlite_path))
    sqlite_conn.row_factory = sqlite3.Row
    mysql_conn = _connect_mysql(cfg, include_db=True)

    report: dict[str, dict[str, int]] = {}
    try:
        sqlite_tables = {
            row[0]
            for row in sqlite_conn.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            ).fetchall()
        }

        with mysql_conn.cursor() as mcur:
            for table_name, cols in _TABLE_MIGRATION_SPECS:
                if table_name not in sqlite_tables:
                    report[table_name] = {"source": 0, "inserted": 0, "skipped": 0}
                    continue

                if table_name == "users":
                    select_cols = _normalize_sqlite_users_select(sqlite_conn, cols)
                else:
                    select_cols = ", ".join(cols)

                rows = sqlite_conn.execute(
                    f"SELECT {select_cols} FROM {table_name}"
                ).fetchall()

                col_list = ", ".join(cols)
                placeholders = ", ".join(["%s"] * len(cols))
                insert_sql = (
                    f"INSERT IGNORE INTO {table_name} ({col_list}) "
                    f"VALUES ({placeholders})"
                )

                inserted = 0
                for row in rows:
                    values = tuple(row[col] for col in cols)
                    mcur.execute(insert_sql, values)
                    if mcur.rowcount > 0:
                        inserted += 1

                source_count = len(rows)
                report[table_name] = {
                    "source": source_count,
                    "inserted": inserted,
                    "skipped": source_count - inserted,
                }

        mysql_conn.commit()
    except Exception:
        mysql_conn.rollback()
        raise
    finally:
        sqlite_conn.close()
        mysql_conn.close()

    return report


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Di chuyển dữ liệu từ SQLite sang MySQL (INSERT IGNORE)."
    )
    parser.add_argument(
        "--sqlite-path",
        type=Path,
        default=DEFAULT_DB_PATH,
        help="Đường dẫn tới file SQLite nguồn (mặc định: ckd_history.sqlite3).",
    )
    args = parser.parse_args()

    load_backend_env()
    # Đảm bảo không bị chặn nếu terminal đang đặt CKD_HISTORY_DB_PATH
    os.environ.pop("CKD_HISTORY_DB_PATH", None)

    cfg = get_mysql_config()
    if cfg is None:
        print(
            "[LỖI CẤU HÌNH] Chưa thiết lập mật khẩu MySQL thật trong Backend/.env.\n"
            "Vui lòng mở Backend/.env và thay DB_PASSWORD=your_mysql_password bằng mật khẩu MySQL của máy bạn, sau đó chạy lại.",
            file=sys.stderr,
        )
        return 1

    print(
        f"Bắt đầu di chuyển dữ liệu từ {args.sqlite_path} -> MySQL "
        f"{cfg['host']}:{cfg['port']}/{cfg['database']}..."
    )
    report = migrate_sqlite_to_mysql(args.sqlite_path, cfg)
    for table_name, stats in report.items():
        print(
            f"  - {table_name}: nguồn={stats['source']} | "
            f"đã chèn mới={stats['inserted']} | bỏ qua do trùng={stats['skipped']}"
        )
    print("Hoàn tất di chuyển dữ liệu sang MySQL!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
