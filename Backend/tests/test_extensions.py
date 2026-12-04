"""Tests for Explainable AI (Saabas tree-path), Quick Screening, and SQLite opt-in history."""
from fastapi.testclient import TestClient

from app.core import Predictor
from app.main import app


def test_saabas_explainability_exact_sum():
    predictor = Predictor()
    sample = {
        "age": 62,
        "htn": "yes",
        "dm": "no",
        "bp": 80,
        "sc": 1.3,
        "al": 0,
        "bgr": 115,
        "hemo": 13.5,
    }
    prob = predictor.score(sample)
    exp = predictor.explain(sample, top_k=5)

    assert exp["method"] == "tree_path_saabas"
    assert exp["base_value"] is not None
    total_reconstructed = exp["base_value"] + sum(exp["all_contributions"].values())
    assert abs(total_reconstructed - prob) < 1e-4
    assert len(exp["top_factors"]) == 5
    for factor in exp["top_factors"]:
        assert factor["direction"] in ("increase", "decrease", "neutral")
        assert len(factor["explanation_vi"]) > 10


def test_predict_includes_top_factors_and_recommendations():
    with TestClient(app) as client:
        res = client.post(
            "/predict",
            json={
                "age": 70,
                "htn": "yes",
                "dm": "yes",
                "bp": 95,
                "sc": 2.5,
                "al": 3,
                "bgr": 180,
                "hemo": 10.2,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["predicted_group"] == "ckd"
        assert data["explanation_method"] == "tree_path_saabas"
        assert len(data["top_factors"]) == 5
        assert len(data["recommendations"]) >= 2


def test_quick_screening_levels_and_non_ml_flag():
    with TestClient(app) as client:
        low = client.post(
            "/predict/quick-screening",
            json={
                "age": 28,
                "bp_high": False,
                "htn": False,
                "dm": False,
                "edema": False,
                "fatigue": False,
                "poor_appetite": False,
            },
        )
        assert low.status_code == 200
        low_json = low.json()
        assert low_json["uses_ml_model"] is False
        assert low_json["screening_level"] == "low"
        assert low_json["score_points"] == 0

        high = client.post(
            "/predict/quick-screening",
            json={
                "age": 66,
                "bp_high": True,
                "htn": True,
                "dm": True,
                "edema": True,
                "fatigue": True,
                "poor_appetite": True,
            },
        )
        assert high.status_code == 200
        high_json = high.json()
        assert high_json["uses_ml_model"] is False
        assert high_json["screening_level"] == "elevated"
        assert high_json["score_points"] == 10


def test_opt_in_history_sqlite_crud(tmp_path, monkeypatch):
    db_file = tmp_path / "test_history.sqlite3"
    monkeypatch.setenv("CKD_HISTORY_DB_PATH", str(db_file))

    with TestClient(app) as client:
        # Unauthenticated /history requires authentication (401)
        unauth = client.get("/history")
        assert unauth.status_code == 401

        reg = client.post(
            "/auth/register",
            json={
                "full_name": "Nguoi Dung Thu",
                "email": "crud_tester@example.com",
                "password": "password123",
            },
        )
        assert reg.status_code == 201
        headers = {"Authorization": f"Bearer {reg.json()['token']}"}

        # Must start empty (no auto-save on /predict)
        empty = client.get("/history", headers=headers)
        assert empty.status_code == 200
        assert empty.json()["count"] == 0

        create_res = client.post(
            "/history",
            headers=headers,
            json={
                "mode": "deep_ml",
                "predicted_group": "ckd",
                "score": 0.925,
                "model_version": "CKD-8-RF-step4-2026",
                "label": "Mẫu giả lập TC-B",
                "summary": {"age": 62, "sc": 1.3},
            },
        )
        assert create_res.status_code == 201
        created_id = create_res.json()["id"]

        listed = client.get("/history", headers=headers)
        assert listed.status_code == 200
        assert listed.json()["count"] == 1
        assert listed.json()["records"][0]["label"] == "Mẫu giả lập TC-B"

        del_one = client.delete(f"/history/{created_id}", headers=headers)
        assert del_one.status_code == 200
        assert del_one.json()["deleted_count"] == 1

        # Add one and clear all
        client.post(
            "/history",
            headers=headers,
            json={
                "mode": "quick_screening",
                "predicted_group": "low",
                "score": 0.1,
                "model_version": "quick_screening_rule_based",
                "label": "Sàng lọc nhanh",
                "summary": {},
            },
        )
        del_all = client.delete("/history", headers=headers)
        assert del_all.status_code == 200
        assert del_all.json()["deleted_count"] == 1
        assert client.get("/history", headers=headers).json()["count"] == 0


def test_calibrated_probabilities_avoid_zero_and_hundred():
    with TestClient(app) as client:
        # Ca trung bình-nặng: không chạm trần cứng 1.0
        res_mid = client.post(
            "/predict",
            json={
                "age": 54,
                "htn": "yes",
                "dm": "no",
                "bp": 88,
                "sc": 1.45,
                "al": 1,
                "bgr": 138,
                "hemo": 11.6,
                "gender": "female",
            },
        )
        assert res_mid.status_code == 200
        p_mid = res_mid.json()["probability_model_ckd"]
        assert 0.50 < p_mid <= 0.985

        # Ca cực đoan vẫn kẹp tại <= 0.985
        res_extreme = client.post(
            "/predict",
            json={
                "age": 72,
                "htn": "yes",
                "dm": "yes",
                "bp": 120,
                "sc": 6.5,
                "al": 5,
                "bgr": 320,
                "hemo": 7.5,
            },
        )
        assert res_extreme.status_code == 200
        p_ext = res_extreme.json()["probability_model_ckd"]
        assert 0.90 <= p_ext <= 0.985

        # Ca khỏe mạnh: kẹp >= 0.015 và nằm vùng rất thấp hợp lý
        res_healthy = client.post(
            "/predict",
            json={
                "age": 32,
                "htn": "no",
                "dm": "no",
                "bp": 75,
                "sc": 0.9,
                "al": 0,
                "bgr": 95,
                "hemo": 14.8,
                "gender": "male",
            },
        )
        assert res_healthy.status_code == 200
        p_healthy = res_healthy.json()["probability_model_ckd"]
        assert 0.015 <= p_healthy <= 0.15
