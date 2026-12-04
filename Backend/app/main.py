"""
CKD Predict AI - FastAPI Backend

Chuc nang:
- Khoi tao API va nap mo hinh CKD-8 Random Forest.
- Cau hinh CORS cho React Frontend.
- Kiem tra trang thai Backend.
- Tiep nhan 8 thong so va du doan CKD/non-CKD kem giai thich Tree-Path (Saabas).
- Ho tro luong sang loc nhanh theo quy tac tham khao va luu lich su SQLite opt-in.
- Tra ket qua bang tieng Viet de hieu.

Run:
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
"""

from contextlib import asynccontextmanager
import logging
import os
import sqlite3

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware

from .auth import (
    SmtpNotConfiguredError,
    SmtpSendError,
    generate_otp_code,
    generate_session_token,
    hash_otp_code,
    hash_password,
    hash_token,
    log_smtp_config_status,
    normalize_identifier,
    send_reset_otp_email,
    verify_google_credential,
    verify_password,
    verify_session_jwt,
)
from .core import FEATURES, Predictor, THRESHOLD
from .egfr import calculate_egfr_ckd_epi_2021
from .history_db import (
    DuplicateAccountError,
    clear_records,
    create_password_reset,
    create_session,
    create_user,
    delete_record,
    delete_session,
    get_otp_cooldown_remaining_seconds,
    get_user_by_email,
    get_user_by_token_hash,
    get_valid_password_reset,
    init_db,
    insert_record,
    list_records,
    log_database_status,
    mark_password_reset_used,
    update_user_password,
    upsert_google_user,
)
from .quick_screening import evaluate_quick_screening
from .routers.chat import router as chat_router
from .schemas import (
    AuthLoginInput,
    AuthRegisterInput,
    AuthResponse,
    CKDInput,
    CKDResult,
    ForgotPasswordInput,
    ForgotPasswordResponse,
    GoogleAuthInput,
    HealthResponse,
    HistoryCreateInput,
    HistoryDeleteResponse,
    HistoryListResponse,
    HistoryRecord,
    LogoutResponse,
    QuickScreeningInput,
    QuickScreeningResult,
    ResetPasswordInput,
    ResetPasswordResponse,
    UserPublic,
)


# ============================================================
# 1. LOGGING
# ============================================================

logger = logging.getLogger("ckd_backend")


# ============================================================
# 2. LIFESPAN - NAP MO HINH & SQLITE KHI KHOI DONG
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    logger.info("Dang khoi tao CKD Predict AI Backend...")

    # Predictor se kiem tra:
    # - File mo hinh
    # - SHA-256
    # - Phien ban scikit-learn
    # - Cac dac trung dau vao
    app.state.predictor = Predictor()
    init_db()
    log_database_status()
    log_smtp_config_status()

    logger.info("Da nap mo hinh CKD va khoi tao co so du lieu thanh cong.")

    yield

    logger.info("Dang dung CKD Predict AI Backend...")


# ============================================================
# 3. KHOI TAO FASTAPI
# ============================================================

app = FastAPI(
    title="CKD Predict AI - Research API",
    version="0.2.0",
    description=(
        "API ho tro phan loai CKD/non-CKD "
        "bang Machine Learning va sang loc nhanh theo quy tac tham khao. "
        "Day la he thong nghien cuu va giao duc, "
        "khong thay the chan doan cua bac si."
    ),
    lifespan=lifespan,
)


# ============================================================
# 4. CAU HINH CORS
# ============================================================

DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173,"
    "http://127.0.0.1:5173"
)


def parse_cors_origins() -> list[str]:
    """Read comma-separated ALLOWED_ORIGINS (or CKD_CORS_ORIGINS), deduplicated and trimmed."""
    raw = (
        os.getenv("ALLOWED_ORIGINS", "").strip()
        or os.getenv("CKD_CORS_ORIGINS", "").strip()
        or DEFAULT_CORS_ORIGINS
    )
    seen: set[str] = set()
    origins: list[str] = []
    for item in raw.split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            origins.append(cleaned)
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
    max_age=600,
)

app.include_router(chat_router)


def _build_deep_recommendations(predicted_group: str) -> list[str]:
    if predicted_group == "ckd":
        return [
            "Mang theo các kết quả xét nghiệm gốc để trao đổi trực tiếp với bác sĩ chuyên khoa Nội hoặc Thận – Tiết niệu.",
            "Theo dõi huyết áp, đường huyết đều đặn và tránh tự ý dùng thuốc giảm đau hay thực phẩm chức năng khi chưa hỏi bác sĩ.",
            "Không tự suy diễn kết quả mô hình nghiên cứu thành chẩn đoán xác định hoặc tự điều chỉnh phác đồ điều trị.",
        ]
    return [
        "Tiếp tục khám sức khỏe định kỳ và xét nghiệm chức năng thận theo lịch hẹn của bác sĩ.",
        "Duy trì chế độ ăn uống cân bằng, giảm muối, uống đủ nước theo thể trạng và kiểm soát bệnh nền nếu có.",
        "Nếu xuất hiện triệu chứng bất thường như phù chân, tiểu ít hoặc mệt mỏi kéo dài, hãy đi khám ngay dù điểm mô hình thấp.",
    ]


# ============================================================
# 5. TRANG CHU API
# ============================================================

@app.get("/", tags=["System"])
def home():

    return {
        "application": "CKD Predict AI",
        "version": "0.1.0",
        "status": "running",
        "description": (
            "He thong ho tro du doan CKD/non-CKD "
            "bang Machine Learning."
        ),
        "documentation": "/docs",
        "health_check": "/health",
        "prediction_endpoint": "/predict",
        "quick_screening_endpoint": "/predict/quick-screening",
        "history_endpoint": "/history",
        "disclaimer": (
            "Chi phuc vu nghien cuu va giao duc. "
            "Khong thay the chan doan y khoa."
        ),
    }


# ============================================================
# 6. HEALTH CHECK
# ============================================================

@app.get(
    "/health",
    response_model=HealthResponse,
    tags=["System"],
)
def health(request: Request):

    predictor = request.app.state.predictor

    return HealthResponse(
        status="ok",
        model_loaded=True,
        model_version=predictor.model_version,
    )


# ============================================================
# 7. DU DOAN CHUYEN SAU (CKD-8 RANDOM FOREST + TREE-PATH EXPLAIN)
# ============================================================

@app.post(
    "/predict",
    response_model=CKDResult,
    tags=["Machine Learning"],
)
def predict(
    payload: CKDInput,
    request: Request,
):

    # Khong ghi log thong tin suc khoe cua nguoi dung.
    # Pydantic kiem tra du lieu qua CKDInput.

    predictor = request.app.state.predictor

    # Chuyen du lieu tu Pydantic sang dictionary, chi trich xuat dung 8 dac trung cho mo hinh ML.
    input_data = payload.model_dump()
    model_input = {k: input_data[k] for k in FEATURES}

    # Goi mo hinh CKD-8 Random Forest.
    probability = float(
        predictor.score(model_input)
    )

    # Kiem tra gia tri xac suat.
    if not 0.0 <= probability <= 1.0:
        logger.error("Model returned invalid probability.")
        raise RuntimeError(
            "Model returned invalid probability."
        )

    # Su dung nguong da chot tu Buoc 4.
    predicted_group = (
        "ckd"
        if probability >= THRESHOLD
        else "non_ckd"
    )

    # Tao thong diep de hieu cho nguoi benh.
    if predicted_group == "ckd":

        display_title = (
            "Ket qua goi y ban nen kiem tra "
            "suc khoe than"
        )

        display_message = (
            "Mot so chi so ban cung cap tuong tu "
            "nhom can duoc danh gia them trong "
            "bo du lieu nghien cuu. "
            "Ban nen trao doi voi nhan vien y te."
        )

    else:

        display_title = (
            "Mo hinh chua nhan dien dau hieu "
            "thuoc nhom CKD"
        )

        display_message = (
            "Ket qua nay khong co nghia ban "
            "chac chan khong mac benh than. "
            "Neu co dau hieu bat thuong, "
            "hay tham khao y kien nhan vien y te."
        )

    explain_data = (
        predictor.explain(model_input, top_k=5)
        if hasattr(predictor, "explain")
        else {"method": "unavailable", "base_value": None, "top_factors": []}
    )

    egfr_data = (
        calculate_egfr_ckd_epi_2021(
            sc_mg_dl=payload.sc,
            age=payload.age,
            gender=payload.gender,
        )
        if payload.gender in ("male", "female")
        else {}
    )

    return CKDResult(
        predicted_group=predicted_group,
        probability_model_ckd=round(
            probability, 6
        ),
        decision_threshold=THRESHOLD,
        model_version=predictor.model_version,
        display_title=display_title,
        display_message=display_message,
        disclaimer=(
            "Cong cu chi phuc vu nghien cuu, "
            "khong thay the chan doan cua bac si. "
            "Benh than man tinh can duoc "
            "danh gia boi nhan vien y te."
        ),
        probability_note=(
            "Diem mo hinh duoc tinh tren "
            "du lieu UCI CKD, khong phai "
            "xac suat mac benh thuc te "
            "da duoc kiem dinh lam sang."
        ),
        explanation_method=explain_data.get("method", "tree_path_saabas"),
        base_value=explain_data.get("base_value"),
        top_factors=explain_data.get("top_factors", []),
        recommendations=_build_deep_recommendations(predicted_group),
        egfr_value=egfr_data.get("egfr_value"),
        egfr_stage=egfr_data.get("egfr_stage"),
        egfr_explanation_vi=egfr_data.get("egfr_explanation_vi"),
    )


# ============================================================
# 8. SANG LOC NHANH (RULE-BASED CHECKLIST, KHONG DUNG ML)
# ============================================================

@app.post(
    "/predict/quick-screening",
    response_model=QuickScreeningResult,
    tags=["Quick Screening"],
)
def quick_screening(payload: QuickScreeningInput):
    result = evaluate_quick_screening(payload.model_dump())
    return QuickScreeningResult(**result)


# ============================================================
# 9. XAC THUC NGUOI DUNG (AUTH) & PHAN QUYEN LICH SU CUC BO
# ============================================================


def _extract_bearer_token(request: Request) -> str | None:
    auth_header = request.headers.get("Authorization", "").strip()
    if not auth_header:
        return None
    parts = auth_header.split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập không hợp lệ.",
        )
    return parts[1].strip()


def _require_user(request: Request) -> tuple[dict, str]:
    token = _extract_bearer_token(request)
    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập để thực hiện thao tác này.",
        )
    if verify_session_jwt(token) is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập đã hết hạn hoặc không hợp lệ.",
        )
    user = get_user_by_token_hash(hash_token(token))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập đã hết hạn hoặc không hợp lệ.",
        )
    return user, token


@app.post(
    "/auth/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Auth"],
)
def register_account(payload: AuthRegisterInput):
    normalized = normalize_identifier(payload.email)
    if get_user_by_email(normalized) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email hoặc số điện thoại này đã được đăng ký.",
        )

    pw_hash = hash_password(payload.password)
    try:
        user = create_user(
            full_name=payload.full_name,
            email=normalized,
            password_hash=pw_hash,
            auth_provider="local",
        )
    except (DuplicateAccountError, sqlite3.IntegrityError):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email hoặc số điện thoại này đã được đăng ký.",
        )

    token = generate_session_token(user_id=int(user["id"]), email=user["email"])
    create_session(user_id=user["id"], token_hash=hash_token(token))
    return AuthResponse(token=token, user=UserPublic(**user))


@app.post(
    "/auth/login",
    response_model=AuthResponse,
    tags=["Auth"],
)
def login_account(payload: AuthLoginInput):
    normalized = normalize_identifier(payload.email)
    user_row = get_user_by_email(normalized)
    if user_row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu chưa chính xác.",
        )
    if not user_row.get("password_hash"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tài khoản này sử dụng đăng nhập Google. Vui lòng bấm Tiếp tục với Google.",
        )
    if not verify_password(payload.password, user_row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu chưa chính xác.",
        )

    token = generate_session_token(
        user_id=int(user_row["id"]),
        email=user_row["email"],
    )
    create_session(user_id=int(user_row["id"]), token_hash=hash_token(token))
    public_user = UserPublic(
        id=int(user_row["id"]),
        full_name=user_row["full_name"],
        email=user_row["email"],
        auth_provider=user_row.get("auth_provider") or "local",
        avatar_url=user_row.get("avatar_url"),
        created_at=user_row["created_at"],
    )
    return AuthResponse(token=token, user=public_user)


@app.post(
    "/auth/google",
    response_model=AuthResponse,
    tags=["Auth"],
)
def login_with_google(payload: GoogleAuthInput):
    try:
        google_info = verify_google_credential(payload.credential)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        )

    user = upsert_google_user(
        google_sub=google_info["sub"],
        email=google_info["email"],
        full_name=google_info["full_name"],
        avatar_url=google_info["avatar_url"],
    )
    token = generate_session_token(user_id=int(user["id"]), email=user["email"])
    create_session(user_id=int(user["id"]), token_hash=hash_token(token))
    return AuthResponse(token=token, user=UserPublic(**user))


@app.get(
    "/auth/me",
    response_model=UserPublic,
    tags=["Auth"],
)
def get_current_user(request: Request):
    user, _ = _require_user(request)
    return UserPublic(**user)


@app.post(
    "/auth/logout",
    response_model=LogoutResponse,
    tags=["Auth"],
)
def logout_account(request: Request):
    token = _extract_bearer_token(request)
    deleted = 0
    if token:
        deleted = delete_session(hash_token(token))
    return LogoutResponse(status="ok", logged_out=deleted > 0 or token is None)


@app.post(
    "/auth/forgot-password",
    response_model=ForgotPasswordResponse,
    tags=["Auth"],
)
def forgot_password(payload: ForgotPasswordInput):
    normalized = normalize_identifier(payload.email)
    user_row = get_user_by_email(normalized)
    if user_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Email này chưa được đăng ký tài khoản. Bạn hãy kiểm tra lại hoặc tạo tài khoản mới.",
        )
    if user_row.get("auth_provider") == "google" and not user_row.get("password_hash"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tài khoản này đăng nhập bằng Google, vui lòng chọn Tiếp tục với Google để đăng nhập.",
        )

    cooldown_remaining = get_otp_cooldown_remaining_seconds(
        email=normalized,
        cooldown_seconds=60,
    )
    if cooldown_remaining > 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Bạn vừa yêu cầu gửi mã xác nhận. Vui lòng đợi thêm {cooldown_remaining} giây trước khi gửi lại.",
        )

    otp_code = generate_otp_code()
    try:
        send_reset_otp_email(normalized, otp_code)
    except (SmtpNotConfiguredError, SmtpSendError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    create_password_reset(
        email=normalized,
        otp_hash=hash_otp_code(normalized, otp_code),
        ttl_minutes=10,
    )
    return ForgotPasswordResponse(
        status="ok",
        message=(
            "Mã xác nhận 6 chữ số đã được gửi đến email của bạn "
            "(có hiệu lực trong 10 phút). Vui lòng kiểm tra cả hộp thư đến và thư rác."
        ),
        cooldown_seconds=60,
    )


@app.post(
    "/auth/reset-password",
    response_model=ResetPasswordResponse,
    tags=["Auth"],
)
def reset_password(payload: ResetPasswordInput):
    normalized = normalize_identifier(payload.email)
    otp_code = payload.otp_code.strip()
    if not otp_code.isdigit() or len(otp_code) != 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã xác nhận phải gồm đúng 6 chữ số.",
        )

    otp_hash = hash_otp_code(normalized, otp_code)
    reset_row = get_valid_password_reset(email=normalized, otp_hash=otp_hash)
    if reset_row is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã xác nhận không đúng hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.",
        )

    user_row = get_user_by_email(normalized)
    if user_row is None or (user_row.get("auth_provider") == "google" and not user_row.get("password_hash")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không thể đặt lại mật khẩu cho tài khoản này.",
        )

    new_hash = hash_password(payload.new_password)
    updated = update_user_password(email=normalized, new_password_hash=new_hash)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài khoản để cập nhật mật khẩu.",
        )
    mark_password_reset_used(int(reset_row["id"]))
    return ResetPasswordResponse(
        status="ok",
        message="Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.",
    )


@app.get(
    "/history",
    response_model=HistoryListResponse,
    tags=["History"],
)
def get_history(request: Request):
    user, _ = _require_user(request)
    records = list_records(limit=50, user_id=int(user["id"]))
    return HistoryListResponse(count=len(records), records=records)


@app.post(
    "/history",
    response_model=HistoryRecord,
    status_code=status.HTTP_201_CREATED,
    tags=["History"],
)
def create_history(payload: HistoryCreateInput, request: Request):
    user, _ = _require_user(request)
    created = insert_record(
        mode=payload.mode,
        predicted_group=payload.predicted_group,
        score=payload.score,
        model_version=payload.model_version,
        label=payload.label,
        summary=payload.summary,
        user_id=int(user["id"]),
    )
    return HistoryRecord(**created)


@app.delete(
    "/history/{record_id}",
    response_model=HistoryDeleteResponse,
    tags=["History"],
)
def remove_history_item(record_id: int, request: Request):
    user, _ = _require_user(request)
    deleted = delete_record(record_id, user_id=int(user["id"]))
    if deleted == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Khong tim thay ban ghi lich su.",
        )
    return HistoryDeleteResponse(deleted_count=deleted)


@app.delete(
    "/history",
    response_model=HistoryDeleteResponse,
    tags=["History"],
)
def remove_all_history(request: Request):
    user, _ = _require_user(request)
    deleted = clear_records(user_id=int(user["id"]))
    return HistoryDeleteResponse(deleted_count=deleted)
