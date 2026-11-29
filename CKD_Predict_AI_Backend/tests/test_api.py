"""Fast API contract tests with an isolated predictor (no model-loading bypass in production)."""
import pytest
from fastapi.testclient import TestClient
from app.main import app

VALID = {"age": 55, "htn": "yes", "dm": "no", "bp": 80, "sc": 1.3, "al": 1, "bgr": 120, "hemo": 12.5}

class FakePredictor:
    model_version = "test-double"
    def __init__(self, score): self.value = score
    def score(self, values): return self.value

@pytest.fixture
def client():
    # TestClient without context manager avoids model lifespan; production startup stays strict.
    return TestClient(app)

def test_health(client):
    app.state.predictor = FakePredictor(0.2)
    r = client.get('/health')
    assert r.status_code == 200
    assert r.json()['model_loaded'] is True

def test_high_result(client):
    app.state.predictor = FakePredictor(0.35)
    r = client.post('/predict', json=VALID)
    assert r.status_code == 200
    assert r.json()['predicted_group'] == 'ckd'
    assert r.json()['decision_threshold'] == .35

def test_low_result(client):
    app.state.predictor = FakePredictor(0.34)
    r = client.post('/predict', json=VALID)
    assert r.status_code == 200
    assert r.json()['predicted_group'] == 'non_ckd'

def test_invalid_urine_albumin(client):
    r = client.post('/predict', json={**VALID,'al': 200})
    assert r.status_code == 422

def test_reject_missing_field(client):
    r = client.post('/predict',json={k:v for k,v in VALID.items() if k!='sc'})
    assert r.status_code == 422

def test_reject_extra_field(client):
    r = client.post('/predict',json={**VALID,'patient_name':'do not store'})
    assert r.status_code == 422

def test_reject_nan_and_infinity(client):
    for val in ['NaN','Infinity']:
        assert client.post('/predict',json={**VALID,'sc':val}).status_code == 422

def test_normalize_yes_no(client):
    app.state.predictor = FakePredictor(0.2)
    r = client.post('/predict',json={**VALID,'htn':' YES '})
    assert r.status_code == 200

def test_reject_unknown_history(client):
    r = client.post('/predict',json={**VALID,'htn':'unknown'})
    assert r.status_code == 422
