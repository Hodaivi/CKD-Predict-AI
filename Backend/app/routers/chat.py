"""Router trợ lý hỏi đáp sức khỏe thận (KidneyCare Assistant)."""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import os
import threading
from typing import Any, Literal
import urllib.error
import urllib.request

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, field_validator

logger = logging.getLogger("ckd_backend")

router = APIRouter(prefix="/api", tags=["Chat"])

CHAT_DISCLAIMER_VI = (
    "Thông tin chỉ mang tính tham khảo giáo dục sức khỏe, không thay thế chẩn đoán "
    "hay chỉ định điều trị trực tiếp của bác sĩ."
)

_PLACEHOLDER_KEYS = {
    "",
    "your_gemini_api_key",
    "your_openai_api_key",
    "changeme",
    "your-api-key",
}
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
_GEMINI_FALLBACK_MODELS = ("gemini-3.5-flash-lite", "gemini-3.5-flash")
_GEMINI_CLIENT_CACHE: dict[tuple[str, int], Any] = {}
_GEMINI_CLIENT_LOCK = threading.Lock()


class ChatHistoryTurn(BaseModel):
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatClinicalContext(BaseModel):
    model_config = ConfigDict(extra="ignore")

    risk_probability: float | None = Field(default=None, ge=0.0, le=1.0)
    risk_level: str | None = Field(default=None, max_length=64)
    egfr: float | None = Field(default=None, ge=0.0, le=250.0)
    stage: str | None = Field(default=None, max_length=32)
    inputs: dict[str, Any] | None = None
    red_flags: list[str] = Field(default_factory=list)


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    message: str = Field(min_length=1, max_length=1200)
    history: list[ChatHistoryTurn] = Field(default_factory=list, max_length=10)
    clinical_context: ChatClinicalContext | None = None

    @field_validator("message")
    @classmethod
    def validate_non_empty_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Câu hỏi không được để trống.")
        return cleaned


class ChatResponse(BaseModel):
    reply: str
    source: Literal["gemini", "openai", "fallback"]
    used_clinical_context: bool
    disclaimer: str = CHAT_DISCLAIMER_VI


def _get_real_env_key(name: str) -> str:
    raw = os.getenv(name, "").strip()
    if raw.lower() in _PLACEHOLDER_KEYS:
        return ""
    return raw


def _format_num(val: Any, decimals: int = 1) -> str:
    if isinstance(val, (int, float)):
        if float(val).is_integer():
            return str(int(val))
        return str(round(float(val), decimals)).replace(".", ",")
    return str(val)


def _extract_numeric_input(ctx: ChatClinicalContext | None, key: str) -> float | None:
    if ctx is None or not isinstance(ctx.inputs, dict):
        return None
    raw = ctx.inputs.get(key)
    if isinstance(raw, (int, float)) and not isinstance(raw, bool):
        return float(raw)
    try:
        return float(str(raw).replace(",", "."))
    except Exception:
        return None


def _is_yes_flag(ctx: ChatClinicalContext | None, key: str) -> bool | None:
    if ctx is None or not isinstance(ctx.inputs, dict) or key not in ctx.inputs:
        return None
    raw = ctx.inputs.get(key)
    if isinstance(raw, bool):
        return raw
    if isinstance(raw, (int, float)):
        return raw == 1
    normalized = str(raw).strip().lower()
    if normalized in {"yes", "có", "co", "1", "true"}:
        return True
    if normalized in {"no", "không", "khong", "0", "false"}:
        return False
    return None


def _detect_red_flags_from_context(ctx: ChatClinicalContext | None) -> list[str]:
    if ctx is None:
        return []
    alerts: list[str] = [item.strip() for item in ctx.red_flags if str(item).strip()]
    seen = set(alerts)

    sc = _extract_numeric_input(ctx, "sc")
    bp = _extract_numeric_input(ctx, "bp")
    bgr = _extract_numeric_input(ctx, "bgr")
    hemo = _extract_numeric_input(ctx, "hemo")

    if sc is not None and sc > 4.0 and not any("Creatinine" in a for a in alerts):
        msg = f"Creatinine máu tăng rất cao ({_format_num(sc, 2)} mg/dL, > 4,0 mg/dL)"
        if msg not in seen:
            alerts.append(msg)
            seen.add(msg)
    if bp is not None and bp >= 120 and not any("Huyết áp" in a for a in alerts):
        msg = f"Huyết áp tâm trương rất cao ({_format_num(bp, 0)} mmHg, ≥ 120 mmHg)"
        if msg not in seen:
            alerts.append(msg)
            seen.add(msg)
    if bgr is not None and bgr >= 300 and not any("Đường huyết" in a for a in alerts):
        msg = f"Đường huyết tăng rất cao ({_format_num(bgr, 0)} mg/dL, ≥ 300 mg/dL)"
        if msg not in seen:
            alerts.append(msg)
            seen.add(msg)
    elif bgr is not None and bgr <= 54 and not any("đường huyết" in a.lower() for a in alerts):
        msg = f"Hạ đường huyết mức độ nguy hiểm ({_format_num(bgr, 0)} mg/dL, ≤ 54 mg/dL)"
        if msg not in seen:
            alerts.append(msg)
            seen.add(msg)
    if hemo is not None and hemo < 8.0 and not any("Hemoglobin" in a or "Thiếu máu" in a for a in alerts):
        msg = f"Hemoglobin giảm nặng ({_format_num(hemo, 1)} g/dL, < 8,0 g/dL)"
        if msg not in seen:
            alerts.append(msg)
            seen.add(msg)

    return alerts


def _build_clinical_context_summary(ctx: ChatClinicalContext | None) -> str:
    if ctx is None:
        return "Chưa có hồ sơ 8 chỉ số cá nhân của người dùng."

    parts: list[str] = []
    if ctx.risk_probability is not None:
        pct = round(ctx.risk_probability * 100)
        level = ctx.risk_level or ("ckd" if ctx.risk_probability >= 0.35 else "non_ckd")
        parts.append(f"- Xác suất nguy cơ CKD từ mô hình: {pct}% (phân tầng: {level})")
    if ctx.egfr is not None:
        stage_txt = f" - Giai đoạn {ctx.stage}" if ctx.stage else ""
        parts.append(f"- eGFR ước tính: {_format_num(ctx.egfr, 1)} mL/min/1.73m²{stage_txt}")
    if isinstance(ctx.inputs, dict) and ctx.inputs:
        input_labels = [
            ("age", "Tuổi", "tuổi"),
            ("bp", "Huyết áp tâm trương", "mmHg"),
            ("sc", "Creatinine máu", "mg/dL"),
            ("al", "Albumin niệu", "mức 0-5"),
            ("bgr", "Đường huyết", "mg/dL"),
            ("hemo", "Hemoglobin", "g/dL"),
            ("htn", "Tăng huyết áp", ""),
            ("dm", "Tiểu đường", ""),
        ]
        summary_items: list[str] = []
        for k, label, unit in input_labels:
            if k not in ctx.inputs or ctx.inputs[k] is None:
                continue
            val = ctx.inputs[k]
            if k in {"htn", "dm"}:
                yes_flag = _is_yes_flag(ctx, k)
                val_str = "Có" if yes_flag else "Không"
            else:
                val_str = f"{_format_num(val, 2)} {unit}".strip()
            summary_items.append(f"{label}: {val_str}")
        if summary_items:
            parts.append("- Các chỉ số đã nhập: " + "; ".join(summary_items))

    red_flags = _detect_red_flags_from_context(ctx)
    if red_flags:
        parts.append("- CẢNH BÁO NGƯỠNG NGUY HIỂM (RED FLAGS): " + " | ".join(red_flags))

    return "\n".join(parts) if parts else "Chưa có dữ liệu chỉ số cụ thể."


def _build_system_prompt(ctx: ChatClinicalContext | None) -> str:
    ctx_summary = _build_clinical_context_summary(ctx)
    return (
        "Bạn là Trợ lý AI Tư vấn Giáo dục Sức khỏe Thận của hệ thống KidneyCare (CKD Predict AI). "
        "Nhiệm vụ của bạn là giải thích dễ hiểu các chỉ số xét nghiệm (Creatinine, eGFR, Albumin, "
        "Huyết áp, Đường huyết, Hemoglobin) và gợi ý lối sống, dinh dưỡng lành mạnh.\n\n"
        "Quy tắc an toàn y khoa bắt buộc:\n"
        "1. Nếu hồ sơ cá nhân bên dưới có dữ liệu, hãy phân tích trực tiếp dựa trên các con số thực tế đó của người dùng, không bịa đặt số liệu.\n"
        "2. Nếu có bất kỳ dấu hiệu RED FLAGS (chỉ số vượt ngưỡng nguy hiểm), hãy ưu tiên nhắc người dùng đến cơ sở y tế khám ngay ngay từ đầu câu trả lời.\n"
        "3. Tuyệt đối không kê đơn thuốc, không chỉ định liều dùng hay thay thế chẩn đoán của bác sĩ chuyên khoa Thận – Tiết niệu.\n"
        "4. Trả lời ngắn gọn, súc tích (khoảng 120–220 từ) bằng tiếng Việt đồng cảm, chia ý rõ ràng bằng gạch đầu dòng (- ) và từ khóa in đậm (**...**) để dễ đọc trong khung chat nhỏ.\n"
        "5. Luôn nhắc nhẹ kết quả chỉ mang tính tham khảo giáo dục sức khỏe.\n\n"
        f"HỒ SƠ ĐÁNH GIÁ HIỆN TẠI CỦA NGƯỜI DÙNG:\n{ctx_summary}"
    )


def _get_gemini_client(genai_mod: Any, types_mod: Any, api_key: str) -> Any:
    key_digest = hashlib.sha256(api_key.encode("utf-8")).hexdigest()
    cache_key = (key_digest, id(genai_mod.Client))
    cached = _GEMINI_CLIENT_CACHE.get(cache_key)
    if cached is not None:
        return cached

    with _GEMINI_CLIENT_LOCK:
        cached = _GEMINI_CLIENT_CACHE.get(cache_key)
        if cached is not None:
            return cached
        client = genai_mod.Client(
            api_key=api_key,
            http_options=types_mod.HttpOptions(timeout=15000),
        )
        _GEMINI_CLIENT_CACHE[cache_key] = client
        return client


def _call_gemini_chat(
    message: str,
    history: list[ChatHistoryTurn],
    ctx: ChatClinicalContext | None,
) -> str | None:
    api_key = _get_real_env_key("GEMINI_API_KEY")
    if not api_key:
        return None

    configured_model = (
        os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip()
        or DEFAULT_GEMINI_MODEL
    )
    candidate_models: list[str] = []
    for candidate in (configured_model, *_GEMINI_FALLBACK_MODELS):
        if candidate not in candidate_models:
            candidate_models.append(candidate)

    try:
        from google import genai
        from google.genai import types

        client = _get_gemini_client(genai, types, api_key)
        contents: list[types.Content] = []
        for turn in history[-8:]:
            role = "model" if turn.role == "assistant" else "user"
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=turn.content)],
                )
            )
        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=message)],
            )
        )
        config = types.GenerateContentConfig(
            system_instruction=_build_system_prompt(ctx),
            temperature=0.35,
            max_output_tokens=1024,
        )

        for idx, model_name in enumerate(candidate_models):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
                text = (getattr(response, "text", None) or "").strip()
                if text:
                    return text
            except Exception as exc:
                err_text = str(exc)
                is_model_unavailable = "404" in err_text or "NOT_FOUND" in err_text
                if is_model_unavailable and idx < len(candidate_models) - 1:
                    logger.info(
                        "Model Gemini '%s' khong kha dung (%s), thu model tiep theo...",
                        model_name,
                        err_text.splitlines()[0],
                    )
                    continue
                raise
        return None
    except Exception as exc:
        logger.warning("Gemini SDK fallback ve clinical rules: %s", exc)
        return None


def _call_openai_chat(
    message: str,
    history: list[ChatHistoryTurn],
    ctx: ChatClinicalContext | None,
) -> str | None:
    api_key = _get_real_env_key("OPENAI_API_KEY")
    if not api_key:
        return None

    base_url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")
    model = os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"

    messages: list[dict[str, str]] = [
        {"role": "system", "content": _build_system_prompt(ctx)}
    ]
    for turn in history[-8:]:
        messages.append({"role": turn.role, "content": turn.content})
    messages.append({"role": "user", "content": message})

    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.4,
        "max_tokens": 700,
    }
    req = urllib.request.Request(
        f"{base_url}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        text = body["choices"][0]["message"]["content"].strip()
        return text or None
    except Exception as exc:
        logger.warning("OpenAI chat fallback ve rule-based: %s", exc)
        return None


def _format_context_analysis(ctx: ChatClinicalContext) -> list[str]:
    lines: list[str] = []
    if ctx.risk_probability is not None:
        pct = round(ctx.risk_probability * 100)
        if pct >= 35 or ctx.risk_level in {"ckd", "elevated"}:
            lines.append(
                f"- **Mức ước tính nguy cơ CKD: {pct}%** (nhóm cần chú ý, nên mang phiếu xét nghiệm đến gặp bác sĩ Nội hoặc Thận – Tiết niệu để đánh giá trực tiếp)."
            )
        else:
            lines.append(
                f"- **Mức ước tính nguy cơ CKD: {pct}%** (hiện ở mức ổn định, vẫn nên theo dõi sức khỏe định kỳ)."
            )

    if ctx.egfr is not None:
        stage_label = f" — **{ctx.stage}**" if ctx.stage else ""
        if ctx.egfr >= 90:
            egfr_note = "mức lọc cầu thận bình thường"
        elif ctx.egfr >= 60:
            egfr_note = "giảm nhẹ, cần theo dõi định kỳ và kiểm soát huyết áp/đường huyết"
        elif ctx.egfr >= 30:
            egfr_note = "suy giảm chức năng lọc mức độ trung bình, nên khám chuyên khoa Thận sớm"
        else:
            egfr_note = "chức năng lọc suy giảm rõ rệt, cần thăm khám chuyên khoa Thận càng sớm càng tốt"
        lines.append(
            f"- **Chỉ số eGFR: {_format_num(ctx.egfr, 1)} mL/phút/1,73m²**{stage_label} ({egfr_note})."
        )

    sc = _extract_numeric_input(ctx, "sc")
    if sc is not None:
        sc_note = "tăng cao hơn mức bình thường (thường ~0,6–1,3 mg/dL)" if sc > 1.3 else "nằm trong khoảng tham chiếu thường gặp (~0,6–1,3 mg/dL)"
        lines.append(f"- **Creatinine huyết thanh (SC): {_format_num(sc, 2)} mg/dL** ({sc_note}).")

    al = _extract_numeric_input(ctx, "al")
    if al is not None:
        al_note = "âm tính/bình thường" if al == 0 else f"có đạm niệu mức {int(al)}/5, cần theo dõi tổn thương màng lọc cầu thận"
        lines.append(f"- **Albumin niệu: Mức {int(al)}** ({al_note}).")

    bp = _extract_numeric_input(ctx, "bp")
    if bp is not None:
        bp_note = "đang cao (≥ 90 mmHg tâm trương), dễ làm tăng áp lực lên mạch máu thận" if bp >= 90 else "ở mức tương đối ổn định"
        lines.append(f"- **Huyết áp tâm trương: {_format_num(bp, 0)} mmHg** ({bp_note}).")

    bgr = _extract_numeric_input(ctx, "bgr")
    if bgr is not None:
        bgr_note = "cao hơn mức bình thường" if bgr >= 140 else ("thấp cần lưu ý" if bgr < 70 else "trong vùng ổn định")
        lines.append(f"- **Đường huyết: {_format_num(bgr, 0)} mg/dL** ({bgr_note}).")

    hemo = _extract_numeric_input(ctx, "hemo")
    if hemo is not None:
        hemo_note = "thấp hơn mức thông thường, có dấu hiệu thiếu máu nhẹ đến vừa" if hemo < 12.0 else "trong ngưỡng bình thường"
        lines.append(f"- **Hemoglobin: {_format_num(hemo, 1)} g/dL** ({hemo_note}).")

    return lines


def generate_clinical_fallback_reply(
    message: str,
    ctx: ChatClinicalContext | None,
) -> str:
    """Bộ quy tắc tư vấn y khoa giáo dục chuẩn mực khi chưa có LLM API key."""
    q = message.lower().strip()
    sections: list[str] = []

    # 1. Luôn ưu tiên cảnh báo đỏ lâm sàng nếu có
    red_flags = _detect_red_flags_from_context(ctx)
    if red_flags:
        flag_bullets = "\n".join(f"- **{item}**" for item in red_flags)
        sections.append(
            "⚠️ **Lưu ý khẩn từ hồ sơ hiện tại của bạn:**\n"
            f"{flag_bullets}\n"
            "Với các ngưỡng cảnh báo cấp thiết này, bạn **nên đến cơ sở y tế hoặc chuyên khoa Thận – Tiết niệu để bác sĩ kiểm tra trực tiếp càng sớm càng tốt**, đặc biệt nếu thấy mệt nhiều, khó thở, phù chân hoặc đau đầu."
        )

    # 2. Chặn tuyệt đối yêu cầu kê đơn / đổi thuốc
    if any(kw in q for kw in ["thuốc", "uống gì", "kê đơn", "đơn thuốc", "liều", "giảm đau", "kháng sinh", "thực phẩm chức năng"]):
        sections.append(
            "💊 **Về việc dùng thuốc & an toàn thận:**\n"
            "- Tôi **không thể kê đơn thuốc, chỉ định tên thuốc hay thay đổi liều thuốc** giúp bạn vì việc dùng thuốc cần bác sĩ đánh giá trực tiếp chức năng thận (eGFR), điện giải đồ và bệnh nền.\n"
            "- **Nguyên tắc bảo vệ thận:** Tránh tự ý mua thuốc giảm đau kháng viêm (NSAIDs như ibuprofen, diclofenac, naproxen), thuốc nam/thuốc gia truyền không rõ nguồn gốc vì có thể gây tổn thương thận cấp.\n"
            "- Không tự ý ngưng thuốc huyết áp hoặc tiểu đường đang uống khi chưa trao đổi với bác sĩ điều trị."
        )
        sections.append(
            "👉 **Bước nên làm:** Hãy mang phiếu xét nghiệm gốc và danh sách thuốc bạn đang dùng đến gặp bác sĩ để được tư vấn phác đồ an toàn nhất."
        )
        return "\n\n".join(sections)

    # 3. Giải thích kết quả cá nhân của người dùng
    if any(kw in q for kw in ["kết quả", "của tôi", "hồ sơ", "phân tích", "chỉ số của", "đánh giá"]):
        if ctx is not None and (ctx.risk_probability is not None or ctx.egfr is not None or ctx.inputs):
            bullets = _format_context_analysis(ctx)
            sections.append(
                "📋 **Tóm tắt ý nghĩa hồ sơ đo gần nhất của bạn:**\n" + "\n".join(bullets)
            )
            sections.append(
                "🩺 **Gợi ý trao đổi cùng bác sĩ:**\n"
                "- Mang phiếu xét nghiệm gốc (kèm Creatinine, tổng phân tích nước tiểu/Albumin niệu) để bác sĩ đối chiếu đơn vị đo.\n"
                "- Kiểm soát tốt **huyết áp** (giảm ăn mặn) và **đường huyết** nếu có bệnh nền tăng huyết áp hoặc tiểu đường."
            )
            return "\n\n".join(sections)
        sections.append(
            "📋 **Chưa có hồ sơ 8 chỉ số cá nhân để phân tích riêng:**\n"
            "- Bạn hãy vào mục **Kiểm tra sức khỏe** và nhập 8 chỉ số từ phiếu xét nghiệm (`Tuổi`, `Huyết áp`, `Creatinine`, `Albumin niệu`, `Đường huyết`, `Hemoglobin`, `Tăng huyết áp`, `Tiểu đường`).\n"
            "- Ngay sau khi hệ thống tính được xác suất nguy cơ và chỉ số **eGFR**, tôi sẽ kết nối tự động để giải thích chi tiết từng chỉ số cho bạn."
        )
        return "\n\n".join(sections)

    # 4. Hỏi về Creatinine / eGFR / Albumin
    if any(kw in q for kw in ["creatinine", "creatinin", "egfr", "lọc cầu thận", "albumin", "đạm niệu"]):
        personal_note = ""
        sc = _extract_numeric_input(ctx, "sc")
        if sc is not None:
            personal_note = f"- **Chỉ số của bạn hiện tại:** Creatinine là **{_format_num(sc, 2)} mg/dL**"
            if ctx and ctx.egfr is not None:
                personal_note += f", tương ứng **eGFR ≈ {_format_num(ctx.egfr, 1)} mL/phút/1,73m²**."
            personal_note += "\n"
        sections.append(
            "🔬 **Hiểu đúng về Creatinine & eGFR:**\n"
            f"{personal_note}"
            "- **Creatinine huyết thanh (SC):** Khoảng tham chiếu thường gặp ở người trưởng thành là khoảng **0,6 – 1,3 mg/dL** (tương đương ~53 – 115 µmol/L). Khi Creatinine tăng cao liên tục qua nhiều lần đo, khả năng lọc chất thải của thận có thể đang giảm.\n"
            "- **eGFR (Độ lọc cầu thận ước tính):** ≥ 90 là bình thường (G1); 60–89 là giảm nhẹ (G2); 30–59 cần theo dõi chuyên khoa kỹ (G3a–G3b); < 30 cần điều trị chuyên khoa Thận sát sao (G4–G5).\n"
            "- **Lưu ý:** Một lần Creatinine nhích nhẹ có thể do mất nước, vận động nặng hoặc ăn nhiều đạm; bác sĩ thường đánh giá kết hợp cả **Albumin niệu** và xét nghiệm lặp lại sau 3 tháng."
        )
        return "\n\n".join(sections)

    # 5. Hỏi về Huyết áp
    if any(kw in q for kw in ["huyết áp", "cao huyết áp", "tăng huyết áp", "bp", "tim mạch"]):
        bp = _extract_numeric_input(ctx, "bp")
        bp_personal = (
            f"- **Huyết áp tâm trương trong hồ sơ của bạn:** **{_format_num(bp, 0)} mmHg**.\n"
            if bp is not None
            else ""
        )
        sections.append(
            "🩺 **Kiểm soát huyết áp để bảo vệ cầu thận:**\n"
            f"{bp_personal}"
            "- Huyết áp cao kéo dài làm tăng áp lực lên các vi mạch cầu thận, khiến màng lọc dễ bị tổn thương và rò rỉ đạm (Albumin) ra nước tiểu.\n"
            "- **Thói quen hỗ trợ:** Giảm muối dưới **5g muối/ngày** (hạn chế nước mắm mặn, dưa cà muối, đồ hộp, mì ăn liền), vận động nhẹ nhàng đều đặn ~30 phút/ngày, ngủ đủ giấc và hạn chế rượu bia/thuốc lá.\n"
            "- Đo huyết áp tại nhà đúng cách sau khi nghỉ ngơi 5–10 phút và ghi nhật ký mang theo khi tái khám."
        )
        return "\n\n".join(sections)

    # 6. Hỏi về Chế độ ăn / dinh dưỡng / nước uống
    if any(kw in q for kw in ["ăn", "uống", "dinh dưỡng", "thực đơn", "kiêng", "muối", "đạm", "nước"]):
        egfr_hint = ""
        if ctx and ctx.egfr is not None and ctx.egfr < 60:
            egfr_hint = (
                f"- Vì **eGFR của bạn đang ở mức {_format_num(ctx.egfr, 1)} mL/phút (< 60)**, bạn nên hỏi trực tiếp bác sĩ hoặc chuyên gia dinh dưỡng về mức **đạm (protein), kali và phốt pho** phù hợp với giai đoạn thận của mình.\n"
            )
        sections.append(
            "🥗 **Nguyên tắc dinh dưỡng thân thiện với thận:**\n"
            f"{egfr_hint}"
            "- **Giảm muối nhạt vừa phải:** Hạn chế muối, hạt nêm, nước chấm đậm đặc, thực phẩm chế biến sẵn để giúp ổn định huyết áp và giảm phù.\n"
            "- **Chọn đạm lành mạnh, lượng vừa đủ:** Ưu tiên cá, ức gà, trứng, đậu phụ với khẩu phần điều độ; tránh ăn quá nhiều thịt đỏ hoặc dùng bột đạm thể hình khi chưa hỏi bác sĩ.\n"
            "- **Kiểm soát đường & chất béo xấu:** Hạn chế nước ngọt, bánh kẹo ngọt, đồ chiên rán để giảm gánh nặng đường huyết.\n"
            "- **Uống nước đúng thể trạng:** Chia đều lượng nước lọc trong ngày; nếu có dấu hiệu **phù chân, tiểu ít hoặc bác sĩ dặn hạn chế dịch**, cần tuân thủ đúng lượng nước được khuyến cáo."
        )
        return "\n\n".join(sections)

    # 7. Hỏi về Đường huyết / Tiểu đường / Hemoglobin
    if any(kw in q for kw in ["đường huyết", "tiểu đường", "đái tháo đường", "hemoglobin", "thiếu máu", "mệt"]):
        extra = "\n".join(_format_context_analysis(ctx)) if ctx else ""
        sections.append(
            "🩸 **Kiểm soát đường huyết & theo dõi thiếu máu ở sức khỏe thận:**\n"
            f"{extra + chr(10) if extra else ''}"
            "- **Đường huyết cao kéo dài** làm tổn thương các mạch máu nhỏ trong thận. Giữ đường huyết ổn định theo mục tiêu bác sĩ đặt ra là cách hiệu quả để làm chậm tiến triển bệnh thận.\n"
            "- **Hemoglobin thấp (thiếu máu):** Thận khỏe giúp tạo hormone kích thích tủy xương sinh hồng cầu. Nếu Hemoglobin giảm, người bệnh dễ mệt mỏi, hoa mắt — cần khám bác sĩ để tìm đúng nguyên nhân (thiếu sắt, thiếu máu liên quan thận hoặc nguyên nhân khác)."
        )
        return "\n\n".join(sections)

    # 8. Phản hồi tổng quát (kèm tóm tắt hồ sơ nếu đã có)
    if ctx is not None and (ctx.risk_probability is not None or ctx.egfr is not None or ctx.inputs):
        bullets = _format_context_analysis(ctx)
        sections.append(
            "👋 Mình đã xem qua hồ sơ sức khỏe thận gần nhất của bạn:\n"
            + "\n".join(bullets)
            + "\n\nBạn có thể hỏi cụ thể hơn về: **giải thích từng chỉ số**, **chế độ ăn giảm muối/đạm**, **cách theo dõi huyết áp – đường huyết**, hoặc **câu hỏi cần chuẩn bị khi đi khám bác sĩ** nhé."
        )
        return "\n\n".join(sections)

    sections.append(
        "👋 Chào bạn! Mình là **Trợ lý KidneyCare**, sẵn sàng hỗ trợ bạn tìm hiểu về sức khỏe thận bằng ngôn ngữ dễ hiểu.\n"
        "- **Đọc hiểu chỉ số xét nghiệm:** Creatinine, eGFR (G1–G5), Albumin niệu, Huyết áp, Đường huyết và Hemoglobin.\n"
        "- **Chế độ sinh hoạt & dinh dưỡng:** Ăn nhạt, lựa chọn đạm phù hợp, theo dõi huyết áp và đường huyết tại nhà.\n"
        "- **Cá nhân hóa theo hồ sơ:** Hãy thực hiện **Kiểm tra 8 chỉ số** để mình giải thích dựa trực tiếp trên kết quả của bạn."
    )
    return "\n\n".join(sections)


def _generate_chat_reply_sync(payload: ChatRequest) -> tuple[str, Literal["gemini", "openai", "fallback"]]:
    gemini_reply = _call_gemini_chat(payload.message, payload.history, payload.clinical_context)
    if gemini_reply:
        return gemini_reply, "gemini"

    openai_reply = _call_openai_chat(payload.message, payload.history, payload.clinical_context)
    if openai_reply:
        return openai_reply, "openai"

    fallback_reply = generate_clinical_fallback_reply(payload.message, payload.clinical_context)
    return fallback_reply, "fallback"


@router.post("/chat", response_model=ChatResponse)
async def chat_health_assistant(payload: ChatRequest) -> ChatResponse:
    reply, source = await asyncio.to_thread(_generate_chat_reply_sync, payload)
    used_ctx = payload.clinical_context is not None and any(
        [
            payload.clinical_context.risk_probability is not None,
            payload.clinical_context.egfr is not None,
            bool(payload.clinical_context.inputs),
            bool(payload.clinical_context.red_flags),
        ]
    )
    return ChatResponse(
        reply=reply,
        source=source,
        used_clinical_context=used_ctx,
        disclaimer=CHAT_DISCLAIMER_VI,
    )
