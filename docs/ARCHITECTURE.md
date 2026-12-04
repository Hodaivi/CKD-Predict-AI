# CKD Predict AI (KidneyCare) – Kiến trúc hệ thống (Architecture)

- **Cập nhật lần cuối:** 2026-12-04
- **Phạm vi:** Kiến trúc Full-stack hợp nhất trong `d:\CKD_Predict_AI\` gồm React Frontend, FastAPI Backend, Pipeline ML (`ml_training/`), Cơ sở dữ liệu đa nền tảng (MySQL / PostgreSQL / SQLite) và Trợ lý AI Gemini.

---

## 1. Tổng quan luồng dữ liệu End-to-End

```text
React SPA (Frontend/src/App.tsx — Top Navigation Bar #0B3B32)
  ├── Tab "Tổng quan" (Dashboard giới thiệu & điều hướng nhanh)
  ├── Tab "Kiểm tra sức khỏe"
  │     ├── Sàng lọc nhanh (QuickScreeningFlow -> POST /predict/quick-screening)
  │     └── Đánh giá chuyên sâu 1 trang 8/4 (AssessmentWizard + Live Sticky Summary)
  │           │  Validate 8 chỉ số + gender tùy chọn -> POST /predict
  │           ▼
  │     FastAPI Backend (Backend/app/main.py)
  │       ├── Pydantic CKDInput (extra="forbid", 8 features + gender)
  │       ├── Predictor.score() -> CKD-8 Calibrated Random Forest (.joblib)
  │       │     └── Platt Scaling (cv=5) + Kẹp biên lâm sàng [0.015, 0.985] + Threshold 0.35
  │       ├── Predictor.explain() -> Tree-Path Saabas (top_factors căn chỉnh theo xác suất)
  │       └── calculate_egfr_ckd_epi_2021() -> eGFR + phân độ KDIGO G1–G5 (khi có gender)
  │           │
  │           ▼  validatePredictResponse() (Runtime Schema Check)
  │     AssessmentResult
  │       ├── VolumetricRiskDial3D (hiển thị 1 chữ số thập phân, vd: 84,2%)
  │       ├── Cảnh báo Cờ Đỏ lâm sàng (clinicalRedFlags.ts: sc, bp, bgr, hemo)
  │       ├── EgfrCard + FactorImpactChart (Saabas XAI) + WhatIfSimulator (POST /predict)
  │       └── Phiếu tóm tắt in A4 / PDF (@media print)
  │
  ├── Tab "Lịch sử theo dõi" (HistoryPanel + AuthContext JWT)
  │     ├── GET / POST / DELETE /history (gắn user_id qua Bearer JWT)
  │     └── Thẻ Delta so sánh lần trước + Biểu đồ xu hướng SVG (Nguy cơ % & eGFR)
  │
  ├── Tab "Cẩm nang chăm sóc thận" (KidneyCareGuide + IndicatorsDirectory)
  │
  └── Trợ lý AI nổi (HealthChatbot -> POST /api/chat)
        └── google-genai (gemini-3.5-flash-lite / fallback gemini-3.5-flash / Rule-Based Fallback)
            nhận clinical_context (risk, egfr, stage, 8 inputs, red_flags)

Lớp lưu trữ (Backend/app/history_db.py):
  MySQL (pymysql, tự tạo DB ckd_predict_db) | PostgreSQL (DATABASE_URL) | SQLite fallback
  └── 4 bảng: users, user_sessions, assessment_history, password_resets
```

---

## 2. Cấu trúc thư mục thực tế

### Root (`d:\CKD_Predict_AI\`)
- `Backend/` — Mã nguồn API FastAPI, mô hình ML `.joblib`, `manifest.json`, script migrate SQLite sang MySQL (`migrate_sqlite_to_mysql.py`) và bộ kiểm thử `pytest`.
- `Frontend/` — Mã nguồn giao diện React + TypeScript + Vite (`src/`, `public/`, `tests/`).
- `ml_training/` — Master Jupyter Notebook [CKD_Predict_AI_Full_Pipeline.ipynb](../ml_training/CKD_Predict_AI_Full_Pipeline.ipynb) huấn luyện, hiệu chỉnh xác suất và xuất đè mô hình sang `Backend/app/model/`.
- `docs/` — Tài liệu kiến trúc, hợp đồng API, giới hạn mô hình, tiến độ, bàn giao và báo cáo kiểm thử.
- `.venv/` — Môi trường ảo Python 3.13.17 dùng chung cho Backend và Notebook.
- `start-local.ps1`, `README.md`, `.gitignore` (chặn `.env`, `*.sqlite3`, `.venv/`, `node_modules/`, `dist/`).

### Frontend (`Frontend/src/`)
- `config/`:
  - [api.ts](../Frontend/src/config/api.ts): Chuẩn hóa `API_BASE_URL`, `GOOGLE_CLIENT_ID`, danh sách endpoint `API_ENDPOINTS`, `API_TIMEOUT_MS = 15000`, `EXPECTED_DECISION_THRESHOLD = 0.35`, `EXPECTED_MODEL_VERSION`.
  - [assessmentFields.ts](../Frontend/src/config/assessmentFields.ts): Định nghĩa 8 đặc trưng `CKD_FEATURE_ORDER`, giới hạn nhập liệu, nhãn tiếng Việt và `CKD_MODEL_THRESHOLD = 0.35`.
  - [indicatorGuides.ts](../Frontend/src/config/indicatorGuides.ts): Hướng dẫn tra cứu 8 chỉ số trên phiếu xét nghiệm.
- `utils/`:
  - [validation.ts](../Frontend/src/utils/validation.ts): Parse & chuẩn hóa số nghiêm ngặt (chặn `NaN`, `Infinity`, `120/80`, cảnh báo phân tách phần nghìn).
  - [wizardState.ts](../Frontend/src/utils/wizardState.ts): Pure reducer quản lý trạng thái form, `preparedPayload`, snapshot sửa trực tiếp, `isSubmitting`, `activeRequestId`.
  - [clinicalRedFlags.ts](../Frontend/src/utils/clinicalRedFlags.ts): Hàm `evaluateClinicalRedFlags` phát hiện ngưỡng nguy hiểm cấp tính (`sc > 4.0`, `bp >= 120`, `bgr >= 300` hoặc `<= 54`, `hemo < 8.0`).
  - [authHelpers.ts](../Frontend/src/utils/authHelpers.ts) & [useCountUp.ts](../Frontend/src/utils/useCountUp.ts): Hỗ trợ kiểm tra độ mạnh mật khẩu, validate form xác thực và hiệu ứng số mượt.
- `services/` & `context/`:
  - [apiClient.ts](../Frontend/src/services/apiClient.ts) & [ckdApi.ts](../Frontend/src/services/ckdApi.ts): HTTP client với `AbortController`, kiểm tra runtime schema phản hồi, phân loại lỗi `ApiError`.
  - [AuthContext.tsx](../Frontend/src/context/AuthContext.tsx) & [authContextValue.ts](../Frontend/src/context/authContextValue.ts): Quản lý phiên JWT người dùng, đăng nhập/đăng ký, Google OAuth, quên/đặt lại mật khẩu.
- `components/`:
  - Điều hướng & trang chính: [App.tsx](../Frontend/src/App.tsx) (Top Navigation Bar màu `#0B3B32`, drawer mobile `< 1024px`, logo KidneyCare tách nền `/logo-light.png` & `/logo.png`), [IndicatorsDirectory.tsx](../Frontend/src/components/IndicatorsDirectory.tsx), [KidneyCareGuide.tsx](../Frontend/src/components/KidneyCareGuide.tsx).
  - Nhập liệu & sàng lọc: [AssessmentWizard.tsx](../Frontend/src/components/AssessmentWizard.tsx) (biểu mẫu 1 trang bố cục 8/4 kèm thẻ tóm tắt sticky và thanh nộp sticky mobile dùng `IntersectionObserver`), `assessment/{NumberField, YesNoField, AlbuminField, IndicatorGuide, LabReportExample, AssessmentReview, QuickScreeningFlow, TermTooltip}.tsx`.
  - Kết quả & mô phỏng: `results/{AssessmentResult, EgfrCard, FactorImpactChart, RiskGaugeChart, WhatIfSimulator}.tsx`, `spatial/{VolumetricRiskDial3D, BioOrgan3DVisualizer, SpatialCard3D}.tsx` (hiển thị xác suất 1 chữ số thập phân, A4 print layout qua `@media print`).
  - Lịch sử, xác thực & AI Chatbot: [HistoryPanel.tsx](../Frontend/src/components/history/HistoryPanel.tsx) (thẻ Delta + biểu đồ SVG song song), [AuthModal.tsx](../Frontend/src/components/auth/AuthModal.tsx) (password strength meter, confirm password, inline validation), [HealthChatbot.tsx](../Frontend/src/components/HealthChatbot.tsx) (widget nổi góc dưới phải, quick chips theo ngữ cảnh, ẩn khi in).

### Backend (`Backend/app/`)
- [main.py](../Backend/app/main.py): Khởi tạo FastAPI (`0.2.0`), nạp `Predictor`, `init_db()`, cấu hình CORS, các route `/`, `/health`, `/predict`, `/predict/quick-screening`, `/auth/*`, `/history`, và gắn `chat_router`.
- [core.py](../Backend/app/core.py): `Predictor` xác thực `manifest.json`, `scikit-learn == 1.6.1`, SHA-256 artifact `.joblib`; suy luận với kẹp biên `[0.015, 0.985]`; tính Tree-Path Saabas trên toàn bộ fold estimator trong `CalibratedClassifierCV`.
- [schemas.py](../Backend/app/schemas.py): Các schema Pydantic (`CKDInput`, `CKDResult`, `QuickScreeningInput`, `HistoryCreateInput`, `AuthRegisterInput`, v.v.).
- [egfr.py](../Backend/app/egfr.py): Công thức `calculate_egfr_ckd_epi_2021` (không phân biệt chủng tộc) và phân độ KDIGO `G1`–`G5`.
- [quick_screening.py](../Backend/app/quick_screening.py): Bộ quy tắc đánh giá sàng lọc nhanh triệu chứng.
- [auth.py](../Backend/app/auth.py): Mã hóa mật khẩu PBKDF2, tạo/xác thực HS256 JWT, xác thực Google token, tạo/gửi OTP 6 chữ số qua SMTP Gmail.
- [history_db.py](../Backend/app/history_db.py): Lớp trừu tượng CSDL hỗ trợ MySQL (`pymysql`), PostgreSQL (`psycopg2`), và SQLite fallback.
- [routers/chat.py](../Backend/app/routers/chat.py): Endpoint `POST /api/chat` tích hợp Google Gemini (`google-genai`), OpenAI-compatible (tùy chọn), và Rule-Based Clinical Fallback.

---

## 3. Nguyên tắc an toàn, bảo mật & quyền riêng tư

1. **Tách biệt ẩn danh & lưu trữ theo tài khoản:** Khách vãng lai vẫn có thể đánh giá sức khỏe thận trên RAM trình duyệt mà không bắt buộc đăng nhập; khi người dùng đăng nhập (JWT Bearer token), lịch sử được lưu tách biệt theo `user_id` trong CSDL (`users` / `assessment_history`).
2. **Bảo vệ bí mật & thông tin y tế:**
   - Toàn bộ khóa bí mật (`GEMINI_API_KEY`, `JWT_SECRET_KEY`, `DB_PASSWORD`, `SMTP_PASSWORD`) đặt trong `Backend/.env` đã được khai báo trong `.gitignore` (chỉ commit `.env.example`).
   - Backend không ghi dữ liệu xét nghiệm cá nhân vào log ứng dụng.
3. **An toàn y khoa & Cờ Đỏ lâm sàng:**
   - Mọi kết quả ML đều đính kèm khuyến cáo không thay thế chẩn đoán bác sĩ; xác suất được hiệu chỉnh Platt Scaling và kẹp biên `[1,5% – 98,5%]`.
   - `evaluateClinicalRedFlags` hiển thị cảnh báo khẩn độc lập với mô hình ML khi có chỉ số vượt ngưỡng nguy hiểm cấp tính.
   - Chatbot AI nhận `red_flags` trong `clinical_context` để nhắc đi khám ngay từ đầu câu trả lời và tuyệt đối không kê đơn thuốc.
4. **Tài nguyên tĩnh bên ngoài:** [Frontend/index.html](../Frontend/index.html) chỉ tải Google Fonts tĩnh và tùy chọn script Google Identity Services (chỉ kích hoạt khi người dùng bấm đăng nhập Google), không gửi dữ liệu xét nghiệm ra ngoài.
