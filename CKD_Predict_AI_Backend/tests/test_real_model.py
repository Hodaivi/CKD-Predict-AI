
import json
from pathlib import Path

import pytest
import sklearn
from fastapi.testclient import TestClient

from app.main import app

BASE = Path(__file__).resolve().parents[1]

manifest = json.loads(
    (BASE / "app" / "model" / "manifest.json")
    .read_text(encoding="utf-8")
)

pytestmark = pytest.mark.skipif(
    sklearn.__version__ != manifest["sklearn_version"],
    reason="Incompatible scikit-learn version",
)

VALID_INPUT = {
    "age": 55,
    "htn": "yes",
    "dm": "no",
    "bp": 80,
    "sc": 1.3,
    "al": 1,
    "bgr": 120,
    "hemo": 12.5,
}


def test_real_model_integration():
    # Context manager kích hoạt lifespan
    # và nạp model thật khi khởi động.

    with TestClient(app) as client:

        health = client.get("/health")

        assert health.status_code == 200
        assert health.json()["model_loaded"] is True
        assert (
            health.json()["model_version"]
            == manifest["version"]
        )

        response = client.post(
            "/predict",
            json=VALID_INPUT,
            headers={
                "Origin": "http://localhost:5173"
            },
        )

        assert response.status_code == 200

        result = response.json()

        assert result["predicted_group"] in (
            "ckd",
            "non_ckd",
        )

        assert (
            0 <= result["probability_model_ckd"] <= 1
        )

        assert result["decision_threshold"] == 0.35

        assert (
            result["model_version"]
            == manifest["version"]
        )

        assert (
            response.headers["access-control-allow-origin"]
            == "http://localhost:5173"
        )

        invalid = client.post(
            "/predict",
            json={**VALID_INPUT, "al": 9},
        )

        assert invalid.status_code == 422
