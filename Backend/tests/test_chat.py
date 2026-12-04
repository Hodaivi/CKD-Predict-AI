from pathlib import Path
import sys
from types import SimpleNamespace

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402


def test_chat_rejects_blank_message():
    with TestClient(app) as client:
        res = client.post("/api/chat", json={"message": "   "})
        assert res.status_code == 422


def test_chat_general_question_returns_structured_fallback(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    with TestClient(app) as client:
        res = client.post(
            "/api/chat",
            json={"message": "Chỉ số Creatinine bao nhiêu là đáng lo?"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["source"] == "fallback"
        assert body["used_clinical_context"] is False
        assert "Creatinine" in body["reply"]
        assert "không thay thế" in body["disclaimer"].lower()


def test_chat_uses_clinical_context_and_surfaces_red_flags(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    with TestClient(app) as client:
        res = client.post(
            "/api/chat",
            json={
                "message": "Giải thích kết quả xét nghiệm của tôi",
                "history": [
                    {"role": "user", "content": "Xin chào"},
                    {"role": "assistant", "content": "Chào bạn!"},
                ],
                "clinical_context": {
                    "risk_probability": 0.84,
                    "risk_level": "ckd",
                    "egfr": 16.5,
                    "stage": "G4",
                    "inputs": {
                        "age": 62,
                        "bp": 122,
                        "al": 3,
                        "bgr": 195,
                        "sc": 4.4,
                        "hemo": 8.9,
                        "htn": "yes",
                        "dm": "yes",
                    },
                    "red_flags": ["Creatinine máu tăng rất cao (4,4 mg/dL)"],
                },
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["source"] == "fallback"
        assert body["used_clinical_context"] is True
        assert "84%" in body["reply"]
        assert "16,5" in body["reply"]
        assert "4,4" in body["reply"]
        assert "cơ sở y tế" in body["reply"].lower()


def test_chat_never_prescribes_medication(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    with TestClient(app) as client:
        res = client.post(
            "/api/chat",
            json={"message": "Bác sĩ kê đơn thuốc giảm đau uống gì giúp tôi được không?"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["source"] == "fallback"
        assert "không thể kê đơn" in body["reply"].lower()
        assert "bác sĩ" in body["reply"].lower()


def test_chat_uses_google_genai_sdk_and_falls_back_on_error(monkeypatch):
    import google.genai as genai_mod

    captured: dict = {}

    class FakeModels:
        def generate_content(self, *, model, contents, config):
            captured["model"] = model
            captured["contents"] = contents
            captured["config"] = config
            return SimpleNamespace(text="- **Kết quả giả lập từ Gemini:** Chỉ số ổn định.")

    class FakeClient:
        def __init__(self, *, api_key, http_options=None):
            captured["api_key"] = api_key
            captured["http_options"] = http_options
            self.models = FakeModels()

    monkeypatch.setenv("GEMINI_API_KEY", "test-fake-gemini-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-2.5-flash")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setattr(genai_mod, "Client", FakeClient)

    with TestClient(app) as client:
        res_ok = client.post(
            "/api/chat",
            json={
                "message": "Giải thích kết quả giúp tôi",
                "history": [
                    {"role": "user", "content": "Tôi mới đo xong"},
                    {"role": "assistant", "content": "Bạn gửi chỉ số nhé"},
                ],
                "clinical_context": {"risk_probability": 0.2, "egfr": 95.0, "stage": "G1"},
            },
        )
        assert res_ok.status_code == 200
        body_ok = res_ok.json()
        assert body_ok["source"] == "gemini"
        assert body_ok["used_clinical_context"] is True
        assert "Gemini" in body_ok["reply"]
        assert captured["model"] == "gemini-2.5-flash"
        assert len(captured["contents"]) == 3
        assert "KidneyCare" in captured["config"].system_instruction

        class RetryOn404Models:
            def __init__(self):
                self.attempts = []

            def generate_content(self, *, model, contents, config):
                self.attempts.append(model)
                if model == "gemini-2.5-flash":
                    raise RuntimeError("404 NOT_FOUND")
                return SimpleNamespace(text="Đã chuyển model dự phòng thành công.")

        retry_models = RetryOn404Models()

        class RetryOn404Client:
            def __init__(self, **kwargs):
                self.models = retry_models

        monkeypatch.setattr(genai_mod, "Client", RetryOn404Client)
        res_retry = client.post(
            "/api/chat",
            json={"message": "Hỏi lại"},
        )
        assert res_retry.status_code == 200
        assert res_retry.json()["source"] == "gemini"
        assert retry_models.attempts == ["gemini-2.5-flash", "gemini-3.5-flash-lite"]

        class BrokenModels:
            def generate_content(self, **kwargs):
                raise RuntimeError("Quota exceeded")

        class BrokenClient:
            def __init__(self, **kwargs):
                self.models = BrokenModels()

        monkeypatch.setattr(genai_mod, "Client", BrokenClient)
        res_fb = client.post(
            "/api/chat",
            json={"message": "Chỉ số Creatinine bao nhiêu là đáng lo?"},
        )
        assert res_fb.status_code == 200
        assert res_fb.json()["source"] == "fallback"
