"""Tests for Register, Login, strict Google OAuth tokeninfo (/auth/google), HS256 JWTs, /auth/me, Logout, and scoped History."""
from fastapi.testclient import TestClient

import app.auth as auth_mod
from app.main import app

TEST_GOOGLE_CLIENT_ID = "190657977600-ojhjaeu9o9p6l9pm3l3naeveedaq9jkf.apps.googleusercontent.com"


def test_auth_lifecycle_google_and_user_scoped_history(tmp_path, monkeypatch):
    db_file = tmp_path / "test_auth_google_history.sqlite3"
    monkeypatch.setenv("CKD_HISTORY_DB_PATH", str(db_file))
    monkeypatch.setenv("GOOGLE_CLIENT_ID", TEST_GOOGLE_CLIENT_ID)
    monkeypatch.setenv("JWT_SECRET_KEY", "test_jwt_secret_for_pytest_2026")

    def fake_tokeninfo(id_token: str) -> dict:
        if id_token == "valid-google-token-minhanh":
            return {
                "iss": "https://accounts.google.com",
                "aud": TEST_GOOGLE_CLIENT_ID,
                "sub": "google-sub-12345",
                "email": "MinhAnh.Google@Gmail.com",
                "email_verified": "true",
                "name": "Nguyễn Minh Anh",
                "picture": "https://example.com/avatar.png",
            }
        if id_token == "wrong-aud-token":
            return {
                "iss": "https://accounts.google.com",
                "aud": "other-client-id.apps.googleusercontent.com",
                "sub": "google-sub-999",
                "email": "wrongaud@gmail.com",
                "email_verified": "true",
            }
        if id_token == "unverified-email-token":
            return {
                "iss": "https://accounts.google.com",
                "aud": TEST_GOOGLE_CLIENT_ID,
                "sub": "google-sub-888",
                "email": "unverified@gmail.com",
                "email_verified": "false",
            }
        raise ValueError("Mã xác thực Google không hợp lệ hoặc đã hết hạn.")

    monkeypatch.setattr(auth_mod, "_fetch_google_tokeninfo", fake_tokeninfo)

    with TestClient(app) as client:
        # 1. All /history endpoints fail closed (401) when unauthenticated
        assert client.get("/history").status_code == 401
        assert (
            client.post(
                "/history",
                json={
                    "mode": "quick_screening",
                    "predicted_group": "low",
                    "score": 0.1,
                    "model_version": "quick_screening_rule_based",
                    "label": "No auth",
                    "summary": {},
                },
            ).status_code
            == 401
        )
        assert client.delete("/history").status_code == 401

        # 2. Register User A ("Hồ Đại Vĩ") -> returns genuine 3-part HS256 JWT
        reg_a = client.post(
            "/auth/register",
            json={
                "full_name": "Hồ Đại Vĩ",
                "email": "HoDaiVi@Example.com",
                "password": "matkhau123",
            },
        )
        assert reg_a.status_code == 201
        reg_a_json = reg_a.json()
        token_a = reg_a_json["token"]
        assert token_a.count(".") == 2
        assert auth_mod.verify_session_jwt(token_a)["email"] == "hodaivi@example.com"
        assert reg_a_json["user"]["full_name"] == "Hồ Đại Vĩ"
        assert reg_a_json["user"]["email"] == "hodaivi@example.com"
        assert reg_a_json["user"]["auth_provider"] == "local"
        user_a_id = reg_a_json["user"]["id"]

        # Tampered JWT must fail closed (401)
        tampered = token_a[:-4] + "ABCD"
        assert (
            client.get("/auth/me", headers={"Authorization": f"Bearer {tampered}"}).status_code
            == 401
        )

        # Duplicate email rejected (409), wrong password rejected (401)
        assert (
            client.post(
                "/auth/register",
                json={
                    "full_name": "Trung Ten",
                    "email": "hodaivi@example.com",
                    "password": "matkhau123",
                },
            ).status_code
            == 409
        )
        assert (
            client.post(
                "/auth/login",
                json={"email": "hodaivi@example.com", "password": "wrong"},
            ).status_code
            == 401
        )

        # 3. /auth/me + User A saves a scoped history record
        assert (
            client.get("/auth/me", headers={"Authorization": f"Bearer {token_a}"}).json()["id"]
            == user_a_id
        )
        save_a = client.post(
            "/history",
            headers={"Authorization": f"Bearer {token_a}"},
            json={
                "mode": "deep_ml",
                "predicted_group": "ckd",
                "score": 0.95,
                "model_version": "CKD-8-RF-step4-2026",
                "label": "Lan kiem tra cua Vi",
                "summary": {"age": 55, "sc": 2.1, "bp": 90},
            },
        )
        assert save_a.status_code == 201
        record_a_id = save_a.json()["id"]
        assert save_a.json()["user_id"] == user_a_id

        # 4. Google Auth rejects mismatched aud, unverified email, and forged/demo credentials
        assert (
            client.post("/auth/google", json={"credential": "wrong-aud-token"}).status_code == 401
        )
        assert (
            client.post("/auth/google", json={"credential": "unverified-email-token"}).status_code
            == 401
        )
        assert (
            client.post("/auth/google", json={"credential": "forged-demo-credential"}).status_code
            == 401
        )

        # Valid Google ID Token creates Google user cleanly (password_hash=NULL)
        g_res_1 = client.post("/auth/google", json={"credential": "valid-google-token-minhanh"})
        assert g_res_1.status_code == 200
        g_json_1 = g_res_1.json()
        g_token_1 = g_json_1["token"]
        assert g_token_1.count(".") == 2
        assert g_json_1["user"]["auth_provider"] == "google"
        assert g_json_1["user"]["email"] == "minhanh.google@gmail.com"
        assert g_json_1["user"]["full_name"] == "Nguyễn Minh Anh"
        assert g_json_1["user"]["avatar_url"] == "https://example.com/avatar.png"

        # Repeating Google login returns same user id without creating duplicates
        g_res_2 = client.post("/auth/google", json={"credential": "valid-google-token-minhanh"})
        assert g_res_2.status_code == 200
        assert g_res_2.json()["user"]["id"] == g_json_1["user"]["id"]

        # Local password login on a Google-only account returns friendly 401
        g_local_attempt = client.post(
            "/auth/login",
            json={"email": "minhanh.google@gmail.com", "password": "anything"},
        )
        assert g_local_attempt.status_code == 401
        assert "Google" in g_local_attempt.json()["detail"]

        # 5. Google user cannot view or delete User A's history
        list_g = client.get("/history", headers={"Authorization": f"Bearer {g_token_1}"})
        assert list_g.status_code == 200
        assert list_g.json()["count"] == 0
        assert (
            client.delete(
                f"/history/{record_a_id}",
                headers={"Authorization": f"Bearer {g_token_1}"},
            ).status_code
            == 404
        )

        # 6. Logout revokes token_a, then Email Login issues fresh token and sees saved record
        logout_a = client.post("/auth/logout", headers={"Authorization": f"Bearer {token_a}"})
        assert logout_a.status_code == 200
        assert logout_a.json()["logged_out"] is True
        assert (
            client.get("/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code
            == 401
        )

        login_a2 = client.post(
            "/auth/login",
            json={"email": "hodaivi@example.com", "password": "matkhau123"},
        )
        assert login_a2.status_code == 200
        token_a2 = login_a2.json()["token"]
        list_a2 = client.get("/history", headers={"Authorization": f"Bearer {token_a2}"})
        assert list_a2.json()["count"] == 1
        assert list_a2.json()["records"][0]["label"] == "Lan kiem tra cua Vi"
