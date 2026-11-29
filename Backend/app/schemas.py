"""API schema for an educational CKD classification prototype."""
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


class CKDInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    age: int = Field(ge=1, le=110, description="Tuổi, tính bằng năm")
    htn: Literal["yes", "no"] = Field(description="Đã được chẩn đoán tăng huyết áp?")
    dm: Literal["yes", "no"] = Field(description="Đã được chẩn đoán đái tháo đường?")
    bp: float = Field(ge=30, le=250, allow_inf_nan=False, description="Một chỉ số huyết áp theo định nghĩa UCI (mmHg); chưa xác thực chi tiết cách đo")
    sc: float = Field(ge=0.1, le=100, allow_inf_nan=False, description="Serum creatinine, mg/dL")
    al: int = Field(ge=0, le=5, description="UCI semi-quantitative albumin 0..5, NOT urine ACR")
    bgr: float = Field(ge=10, le=800, allow_inf_nan=False, description="Random blood glucose, mg/dL")
    hemo: float = Field(ge=1, le=25, allow_inf_nan=False, description="Hemoglobin, g/dL")
    gender: Literal["male", "female"] | None = Field(
        default=None,
        description="Giới tính sinh học (chỉ dùng tính eGFR, không đưa vào mô hình ML)",
    )

    @field_validator("htn", "dm", mode="before")
    @classmethod
    def normalize_yes_no(cls, v):
        if isinstance(v, str):
            return v.strip().lower()
        return v

    @field_validator("gender", mode="before")
    @classmethod
    def normalize_gender(cls, v):
        if v is None:
            return None
        if isinstance(v, str):
            cleaned = v.strip().lower()
            return cleaned if cleaned else None
        return v


class FactorContribution(BaseModel):
    feature: str
    label_vi: str
    value_display: str
    contribution: float
    impact_percent: float
    direction: Literal["increase", "decrease", "neutral"]
    explanation_vi: str


class CKDResult(BaseModel):
    predicted_group: Literal["ckd", "non_ckd"]
    probability_model_ckd: float
    decision_threshold: float
    model_version: str
    display_title: str
    display_message: str
    disclaimer: str
    probability_note: str
    explanation_method: str = "tree_path_saabas"
    base_value: float | None = None
    top_factors: list[FactorContribution] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    egfr_value: float | None = None
    egfr_stage: str | None = None
    egfr_explanation_vi: str | None = None


class QuickScreeningInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    age: int = Field(ge=1, le=110, description="Tuổi, tính bằng năm")
    bp_high: bool = Field(description="Huyết áp đo gần đây thường cao (>=140/90)?")
    htn: bool = Field(description="Tiền sử được chẩn đoán tăng huyết áp?")
    dm: bool = Field(description="Tiền sử được chẩn đoán tiểu đường?")
    edema: bool = Field(description="Có phù chân hoặc sưng mắt cá chân?")
    fatigue: bool = Field(description="Mệt mỏi kéo dài bất thường?")
    poor_appetite: bool = Field(description="Chán ăn hoặc buồn nôn kéo dài?")


class QuickScreeningResult(BaseModel):
    mode: Literal["quick_screening_rule_based"]
    uses_ml_model: bool
    screening_level: Literal["low", "moderate", "elevated"]
    score_points: int
    max_points: int
    display_title: str
    display_message: str
    highlighted_factors: list[str]
    recommendations: list[str]
    disclaimer: str


class HistoryCreateInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    mode: Literal["deep_ml", "quick_screening"]
    predicted_group: str = Field(min_length=1, max_length=32)
    score: float = Field(ge=0.0, le=1.0, allow_inf_nan=False)
    model_version: str = Field(min_length=1, max_length=64)
    label: str = Field(default="Lần kiểm tra sức khỏe thận", min_length=1, max_length=120)
    summary: dict[str, Any] = Field(default_factory=dict)


class HistoryRecord(BaseModel):
    id: int
    user_id: int | None = None
    created_at: str
    mode: Literal["deep_ml", "quick_screening"]
    predicted_group: str
    score: float
    model_version: str
    label: str
    summary: dict[str, Any]


class HistoryListResponse(BaseModel):
    count: int
    records: list[HistoryRecord]


class HistoryDeleteResponse(BaseModel):
    deleted_count: int


class AuthRegisterInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class AuthLoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class GoogleAuthInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    credential: str = Field(min_length=10, max_length=8192)


class UserPublic(BaseModel):
    id: int
    full_name: str
    email: str
    auth_provider: Literal["local", "google"] = "local"
    avatar_url: str | None = None
    created_at: str


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class LogoutResponse(BaseModel):
    status: Literal["ok"]
    logged_out: bool


class ForgotPasswordInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    email: str = Field(min_length=3, max_length=120)


class ForgotPasswordResponse(BaseModel):
    status: Literal["ok"]
    message: str
    cooldown_seconds: int = 60


class ResetPasswordInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    email: str = Field(min_length=3, max_length=120)
    otp_code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=6, max_length=128)


class ResetPasswordResponse(BaseModel):
    status: Literal["ok"]
    message: str


class HealthResponse(BaseModel):
    status: Literal["ok"]
    model_loaded: bool
    model_version: str
