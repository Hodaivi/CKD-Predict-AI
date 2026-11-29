"""Tests for CKD-EPI 2021 eGFR calculation, /predict gender isolation, and production OTP forgot/reset password."""
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

import app.auth as auth_mod
import app.main as main_mod
from app.egfr import calculate_egfr_ckd_epi_2021
from app.history_db import _connect, create_password_reset


VALID_SAMPLE = {
    "age": 48,
    "htn": "yes",
    "dm": "no",
    "bp": 80,
    "sc": 1.2,
    "al": 1,
    "bgr": 121,
    "hemo": 15.4,
}


def test_egfr_ckd_epi_2021_math_and_stages():
    g1 = calculate_egfr_ckd_epi_2021(sc_mg_dl=0.7, age=40, gender="female")
    assert g1["egfr_value"] == round(142.0 * (0.9938 ** 40) * 1.012, 1)
    assert g1["egfr_stage"].startswith("G1")

    g2 = calculate_egfr_ckd_epi_2021(sc_mg_dl=1.2, age=60, gender="male")
    assert 60.0 <= g2["egfr_value"] < 90.0
    assert g2["egfr_stage"].startswith("G2")

    g3a = calculate_egfr_ckd_epi_2021(sc_mg_dl=1.5, age=55, gender="male")
    assert 45.0 <= g3a["egfr_value"] < 60.0
    assert g3a["egfr_stage"].startswith("G3a")

    g3b = calculate_egfr_ckd_epi_2021(sc_mg_dl=2.0, age=60, gender="male")
    assert 30.0 <= g3b["egfr_value"] < 45.0
    assert g3b["egfr_stage"].startswith("G3b")

    g4 = calculate_egfr_ckd_epi_2021(sc_mg_dl=3.2, age=65, gender="male")
    assert 15.0 <= g4["egfr_value"] < 30.0
    assert g4["egfr_stage"].startswith("G4")

    g5 = calculate_egfr_ckd_epi_2021(sc_mg_dl=6.5, age=65, gender="female")
    assert g5["egfr_value"] < 15.0
    assert g5["egfr_stage"].startswith("G5")


def test_predict_with_gender_computes_egfr_without_altering_ml_score():
    with TestClient(main_mod.app) as client:
        base_res = client.post("/predict", json=VALID_SAMPLE)
        male_res = client.post("/predict", json={**VALID_SAMPLE, "gender": "male"})
        female_res = client.post("/predict", json={**VALID_SAMPLE, "gender": "female"})
        extra_res = client.post("/predict", json={**VALID_SAMPLE, "gender": "male", "extra": 1})

    assert base_res.status_code == 200
    assert male_res.status_code == 200
    assert female_res.status_code == 200
    assert extra_res.status_code == 422

    b = base_res.json()
    m = male_res.json()
    f = female_res.json()

    assert b["egfr_value"] is None
    assert b["egfr_stage"] is None
    assert m["egfr_value"] is not None
    assert m["egfr_stage"].startswith("G2")
    assert f["egfr_value"] is not None
    assert m["egfr_value"] != f["egfr_value"]

    # Crucial: gender must NOT alter ML probability or classification
    assert m["probability_model_ckd"] == b["probability_model_ckd"]
    assert f["probability_model_ckd"] == b["probability_model_ckd"]
    assert m["predicted_group"] == b["predicted_group"]
    assert f["predicted_group"] == b["predicted_group"]


def test_forgot_and_reset_password_production_lifecycle(tmp_path, monkeypatch):
    db_file = tmp_path / "test_reset_prod.sqlite3"
    monkeypatch.setenv("CKD_HISTORY_DB_PATH", str(db_file))
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "190657977600-ojhjaeu9o9p6l9pm3l3naeveedaq9jkf.apps.googleusercontent.com")
    monkeypatch.setenv("JWT_SECRET_KEY", "test_jwt_secret_for_pytest_2026")
    monkeypatch.setenv("SMTP_USER", "your_gmail@gmail.com")
    monkeypatch.setenv("SMTP_PASSWORD", "your_16_char_app_password")

    monkeypatch.setattr(
        auth_mod,
        "_fetch_google_tokeninfo",
        lambda _tok: {
            "iss": "https://accounts.google.com",
            "aud": "190657977600-ojhjaeu9o9p6l9pm3l3naeveedaq9jkf.apps.googleusercontent.com",
            "sub": "g-sub-reset-test",
            "email": "googleuser@example.com",
            "email_verified": "true",
            "name": "Google User",
        },
    )

    with TestClient(main_mod.app) as client:
        # 1. Missing email -> 404
        missing = client.post("/auth/forgot-password", json={"email": "nobody@example.com"})
        assert missing.status_code == 404

        # 2. Register local user
        reg = client.post(
            "/auth/register",
            json={
                "full_name": "Tran Test",
                "email": "resetuser@example.com",
                "password": "oldpassword1",
            },
        )
        assert reg.status_code == 201
        old_token = reg.json()["token"]

        # 3. Placeholder SMTP fails gracefully with 503 Vietnamese notice and NEVER returns demo_otp
        unconfigured = client.post("/auth/forgot-password", json={"email": "resetuser@example.com"})
        assert unconfigured.status_code == 503
        assert "demo_otp" not in unconfigured.json()
        assert "máy chủ gửi thư" in unconfigured.json()["detail"].lower()

        # 3b. SMTPAuthenticationError is caught cleanly and returns HTTP 503 without crashing
        import smtplib

        monkeypatch.setenv("SMTP_USER", "real.sender@gmail.com")
        monkeypatch.setenv("SMTP_PASSWORD", "wrongapppassword1")

        class _FailAuthSmtp:
            def __init__(self, *_a, **_kw):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *_a):
                return False

            def ehlo(self):
                pass

            def starttls(self):
                pass

            def login(self, *_a):
                raise smtplib.SMTPAuthenticationError(535, b"Username and Password not accepted")

        monkeypatch.setattr(smtplib, "SMTP", _FailAuthSmtp)
        auth_err_res = client.post("/auth/forgot-password", json={"email": "resetuser@example.com"})
        assert auth_err_res.status_code == 503
        assert "smtp" in auth_err_res.json()["detail"].lower() or "máy chủ gửi thư" in auth_err_res.json()["detail"].lower()

        # 4. With real email sender patched, request OTP -> no demo_otp in JSON, hashed OTP in SQLite
        sent_otps: list[str] = []

        def fake_send_otp(to_email: str, otp_code: str) -> None:
            assert to_email == "resetuser@example.com"
            assert len(otp_code) == 6 and otp_code.isdigit()
            sent_otps.append(otp_code)

        monkeypatch.setattr(main_mod, "send_reset_otp_email", fake_send_otp)

        fp = client.post("/auth/forgot-password", json={"email": "resetuser@example.com"})
        assert fp.status_code == 200
        fp_data = fp.json()
        assert fp_data["status"] == "ok"
        assert "demo_otp" not in fp_data
        assert fp_data["cooldown_seconds"] == 60
        assert len(sent_otps) == 1
        otp = sent_otps[0]

        # SQLite must store SHA-256 hex digest, NOT plaintext OTP
        with _connect() as conn:
            row = conn.execute(
                "SELECT otp_code FROM password_resets WHERE email = ? ORDER BY id DESC LIMIT 1",
                ("resetuser@example.com",),
            ).fetchone()
        assert row is not None
        assert row["otp_code"] != otp
        assert len(row["otp_code"]) == 64

        # 5. Immediate repeat request triggers 429 60s spam cooldown
        spam_attempt = client.post("/auth/forgot-password", json={"email": "resetuser@example.com"})
        assert spam_attempt.status_code == 429

        # 6. Wrong OTP -> 400
        bad_otp = client.post(
            "/auth/reset-password",
            json={
                "email": "resetuser@example.com",
                "otp_code": "000000" if otp != "000000" else "999999",
                "new_password": "newpassword2",
            },
        )
        assert bad_otp.status_code == 400

        # 7. Valid OTP -> 200
        ok_reset = client.post(
            "/auth/reset-password",
            json={
                "email": "resetuser@example.com",
                "otp_code": otp,
                "new_password": "newpassword2",
            },
        )
        assert ok_reset.status_code == 200

        # 8. Old session revoked and old password fails
        assert client.get("/auth/me", headers={"Authorization": f"Bearer {old_token}"}).status_code == 401
        assert (
            client.post(
                "/auth/login",
                json={"email": "resetuser@example.com", "password": "oldpassword1"},
            ).status_code
            == 401
        )

        # 9. New password succeeds
        new_login = client.post(
            "/auth/login",
            json={"email": "resetuser@example.com", "password": "newpassword2"},
        )
        assert new_login.status_code == 200

        # 10. Reusing same OTP fails
        reuse = client.post(
            "/auth/reset-password",
            json={
                "email": "resetuser@example.com",
                "otp_code": otp,
                "new_password": "anotherpassword3",
            },
        )
        assert reuse.status_code == 400

        # 11. Google-only account returns friendly message
        g_res = client.post("/auth/google", json={"credential": "valid-google-token"})
        assert g_res.status_code == 200
        g_fp = client.post("/auth/forgot-password", json={"email": "googleuser@example.com"})
        assert g_fp.status_code == 400
        assert "Google" in g_fp.json()["detail"]

        # 12. Expired hashed OTP cannot be used
        created = create_password_reset(
            email="resetuser@example.com",
            otp_hash=auth_mod.hash_otp_code("resetuser@example.com", "123456"),
            ttl_minutes=10,
        )
        past = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
        with _connect() as conn:
            conn.execute("UPDATE password_resets SET expires_at = ? WHERE id = ?", (past, created["id"]))
            conn.commit()
        exp_res = client.post(
            "/auth/reset-password",
            json={
                "email": "resetuser@example.com",
                "otp_code": "123456",
                "new_password": "newpassword4",
            },
        )
        assert exp_res.status_code == 400
