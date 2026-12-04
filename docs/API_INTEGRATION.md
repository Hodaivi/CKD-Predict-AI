# CKD Predict AI (KidneyCare) – Tài liệu tích hợp API

- **Cập nhật lần cuối:** 2026-12-04
- **Phạm vi:** Tích hợp giữa React Frontend (`Frontend/src/`) và FastAPI Backend (`Backend/app/`).

---

## 1. Cấu hình kết nối & CORS

- **Base URL mặc định:** `http://127.0.0.1:8000` (đọc từ `VITE_API_URL` hoặc `VITE_API_BASE_URL` trong [Frontend/src/config/api.ts](../Frontend/src/config/api.ts), timeout mặc định `API_TIMEOUT_MS = 15000`).
- **Biến môi trường Backend** ([Backend/.env.example](../Backend/.env.example)):
  - **Cơ sở dữ liệu:** `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=ckd_predict_db` (MySQL), hoặc `DATABASE_URL` (PostgreSQL/MySQL), fallback tự động về SQLite (`Backend/ckd_history.sqlite3`) nếu chưa cấu hình MySQL/PostgreSQL.
  - **CORS:** `ALLOWED_ORIGINS` (hoặc `CKD_CORS_ORIGINS`), mặc định `http://localhost:5173,http://127.0.0.1:5173`.
  - **Xác thực:** `JWT_SECRET_KEY`, `GOOGLE_CLIENT_ID`.
  - **SMTP OTP Quên mật khẩu:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_NAME`.
  - **Trợ lý AI Chatbot:** `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `OPENAI_API_KEY` (tùy chọn).
- **Chính sách CORS trên Backend** ([Backend/app/main.py](../Backend/app/main.py)):
  - `allow_origins`: đọc từ `ALLOWED_ORIGINS` / `CKD_CORS_ORIGINS`
  - `allow_credentials`: `False`
  - `allow_methods`: `["GET", "POST", "DELETE", "OPTIONS"]`
  - `allow_headers`: `["Content-Type", "Authorization"]`
  - `max_age`: `600`

---

## 2. Hợp đồng API (API Contract)

### 2.1. Hệ thống & Mô hình ML

#### `GET /health`
- **Response (`200 OK` – `HealthResponse`):**
```json
{
  "status": "ok",
  "model_loaded": true,
  "model_version": "CKD-8-RF-step4-2026"
}
```
- **Runtime Validation (`validateHealthResponse`):** Bắt buộc `status === "ok"`, `model_loaded === true`, và `model_version` khác rỗng.

#### `POST /predict`
- **Request (`CKDInput`, `extra="forbid"`):** 8 đặc trưng bắt buộc khớp `FEATURES = ["age", "htn", "dm", "bp", "sc", "al", "bgr", "hemo"]` kèm trường tùy chọn `gender`:
```json
{
  "age": 54,
  "htn": "yes",
  "dm": "no",
  "bp": 80,
  "sc": 1.45,
  "al": 1,
  "bgr": 115,
  "hemo": 11.6,
  "gender": "female"
}
```
  - Giới hạn miền (`Backend/app/schemas.py`): `age: int [1..110]`, `htn: "yes"|"no"`, `dm: "yes"|"no"`, `bp: float [30..250]`, `sc: float [0.1..100]`, `al: int [0..5]`, `bgr: float [10..800]`, `hemo: float [1..25]`, `gender: "male"|"female"|null` (chỉ dùng để tính eGFR CKD-EPI 2021, **không** đưa vào mô hình ML).
- **Xác suất & Kẹp biên lâm sàng (`Backend/app/core.py`):**
  - Mô hình `CalibratedClassifierCV(method="sigmoid", cv=5)` trả về xác suất đã hiệu chỉnh, sau đó được kẹp biên `[0.015, 0.985]` (`PROB_CLIP_MIN = 0.015`, `PROB_CLIP_MAX = 0.985`) để tránh khẳng định tuyệt đối `0%` hoặc `100%`.
  - Phân nhóm theo ngưỡng cố định `THRESHOLD = 0.35`: `"ckd"` nếu `probability >= 0.35`, ngược lại `"non_ckd"`.
- **Response (`200 OK` – `CKDResult`):**
  - `predicted_group`: `"ckd" | "non_ckd"`
  - `probability_model_ckd`: `float` trong `[0.015, 0.985]` (cũng phục vụ mô phỏng What-If trên giao diện kết quả)
  - `decision_threshold`: `0.35`
  - `model_version`: `"CKD-8-RF-step4-2026"`
  - `display_title`, `display_message`, `disclaimer`, `probability_note`
  - `explanation_method`: `"tree_path_saabas"`
  - `base_value`: `float | null`
  - `top_factors`: danh sách `FactorContribution` (`feature`, `label_vi`, `value_display`, `contribution`, `impact_percent`, `direction`, `explanation_vi`)
  - `recommendations`: `string[]` (khuyến nghị tiếng Việt theo phân nhóm)
  - `egfr_value`, `egfr_stage`, `egfr_explanation_vi`: chỉ số eGFR (mL/phút/1,73 m²) và phân độ KDIGO G1–G5 khi có `gender`.

#### `POST /predict/quick-screening`
- **Mục đích:** Sàng lọc nhanh triệu chứng & yếu tố nguy cơ theo quy tắc (không sử dụng mô hình ML).
- **Request (`QuickScreeningInput`, `extra="forbid"`):** `age: int [1..110]`, `bp_high: bool`, `htn: bool`, `dm: bool`, `edema: bool`, `fatigue: bool`, `poor_appetite: bool`.
- **Response (`200 OK` – `QuickScreeningResult`):** `mode: "quick_screening_rule_based"`, `uses_ml_model: false`, `screening_level: "low" | "moderate" | "elevated"`, `score_points`, `max_points`, `display_title`, `display_message`, `highlighted_factors`, `recommendations`, `disclaimer`.

---

### 2.2. Xác thực & Quản lý tài khoản (`/auth/*`)

Tất cả xử lý mật khẩu sử dụng PBKDF2-SHA256 và token phiên HS256 JWT (lưu phiên trong bảng `user_sessions`). Header xác thực cho các endpoint cần đăng nhập: `Authorization: Bearer <token>`.

| Endpoint | Phương thức | Mô tả |
| :--- | :---: | :--- |
| `/auth/register` | `POST` | Đăng ký tài khoản mới (`full_name`, `email`, `password`), trả về `AuthResponse` (`access_token`, `user`). |
| `/auth/login` | `POST` | Đăng nhập bằng `email` và `password`. |
| `/auth/google` | `POST` | Xác thực Google ID Token (`credential`) qua Google `tokeninfo` với `GOOGLE_CLIENT_ID`. |
| `/auth/me` | `GET` | Lấy thông tin người dùng hiện tại từ Bearer JWT (`UserPublic`). |
| `/auth/logout` | `POST` | Thu hồi token phiên hiện tại trong bảng `user_sessions`. |
| `/auth/forgot-password` | `POST` | Tạo mã OTP 6 chữ số (có thời gian chờ cooldown) và gửi qua SMTP Gmail (`SMTP_HOST/USER/PASSWORD`). |
| `/auth/reset-password` | `POST` | Xác minh OTP từ email và cập nhật mật khẩu mới. |

---

### 2.3. Lịch sử theo dõi sức khỏe (`/history`)

Mỗi bản ghi gắn chặt với `user_id` của người dùng đã xác thực (`Authorization: Bearer <token>`):

- `GET /history` — Trả về `HistoryListResponse` (`count`, `records`) sắp xếp mới nhất trước.
- `POST /history` — Lưu một kết quả `deep_ml` hoặc `quick_screening` (`HistoryCreateInput`: `mode`, `predicted_group`, `score`, `model_version`, `label`, `summary`).
- `DELETE /history/{record_id}` — Xóa một bản ghi thuộc quyền sở hữu của người dùng hiện tại.
- `DELETE /history` — Xóa toàn bộ lịch sử đánh giá của người dùng hiện tại.

---

### 2.4. Trợ lý AI Tư vấn Sức khỏe Thận (`/api/chat`)

Đăng ký qua router [Backend/app/routers/chat.py](../Backend/app/routers/chat.py).

- **Endpoint:** `POST /api/chat`
- **Request (`ChatRequest`):**
  - `message`: chuỗi câu hỏi (`1..1200` ký tự, bắt buộc không rỗng).
  - `history`: tối đa `10` lượt hội thoại gần nhất (`{ "role": "user" | "assistant", "content": "..." }`).
  - `clinical_context` *(tùy chọn)*: ngữ cảnh đánh giá gần nhất (`risk_probability`, `risk_level`, `egfr`, `stage`, `inputs`, `red_flags`).
- **Response (`200 OK` – `ChatResponse`):**
  - `reply`: câu trả lời tiếng Việt ngắn gọn, rõ ý.
  - `source`: `"gemini" | "openai" | "fallback"`.
  - `used_clinical_context`: `boolean`.
  - `disclaimer`: thông báo miễn trừ trách nhiệm giáo dục sức khỏe.
- **Cơ chế xử lý 2 tầng:**
  1. Nếu có `GEMINI_API_KEY` hợp lệ, dùng SDK chính thức `google-genai` (mặc định `gemini-3.5-flash-lite` và tự thử fallback sang `gemini-3.5-flash` khi model quá tải), với `system_instruction` bắt buộc không kê đơn thuốc và ưu tiên cảnh báo `red_flags`. Hỗ trợ tùy chọn `OPENAI_API_KEY`.
  2. Nếu chưa cấu hình API key, hết quota hoặc gặp lỗi mạng/timeout, tự động chuyển sang bộ quy tắc y khoa dự phòng (`source: "fallback"`) phân tích trực tiếp các chỉ số trong `clinical_context` và **luôn trả về HTTP 200**.

> **Lưu ý:** Chức năng quét OCR phiếu xét nghiệm (`/api/ocr-lab-report` và `ocr_lab.py`) đã được loại bỏ hoàn toàn khỏi hệ thống theo yêu cầu người dùng; toàn bộ các chỉ số xét nghiệm được nhập và kiểm tra trực tiếp trên biểu mẫu chuẩn hóa.

---

## 3. Runtime Validation & Error Handling ở Frontend

Thực hiện tại [Frontend/src/services/apiClient.ts](../Frontend/src/services/apiClient.ts) và [Frontend/src/services/ckdApi.ts](../Frontend/src/services/ckdApi.ts):

1. **Kiểm tra trước khi gửi (`assertValidPredictPayload` + `buildFinalReviewPayload`):** Chặn nếu thiếu bất kỳ trường nào trong 8 chỉ số bắt buộc, còn trạng thái `Tôi không biết`, thiếu xác nhận cảnh báo số thập phân hoặc thiếu xác nhận tương thích UCI (`bp`, `al`).
2. **Kiểm tra phản hồi runtime (`validatePredictResponse`):**
   - `predicted_group` chỉ chấp nhận `"ckd"` hoặc `"non_ckd"`.
   - `probability_model_ckd` phải là số hữu hạn trong `[0, 1]`.
   - `decision_threshold` phải hữu hạn và khớp `0.35` (`Math.abs(threshold - 0.35) <= 1e-6`).
   - Kiểm tra hợp lệ cho `top_factors`, `recommendations`, và các trường văn bản bắt buộc.
3. **Xử lý lỗi & hủy yêu cầu:**
   - Timeout mặc định `15000ms` kết hợp `AbortController` và biến đếm chống stale response (`activeRequestId`). Lưu ý: `AbortController` chỉ hủy kết nối phía trình duyệt và bỏ qua phản hồi về muộn trên UI, không bảo đảm tiến trình Python trên server dừng tính toán ngay tức thì.
   - Phân loại rõ `TIMEOUT`, `ABORTED`, `NETWORK_ERROR`, `HTTP_401`, `HTTP_422`, `HTTP_5XX`, `HTTP_ERROR`, `INVALID_JSON`, `INVALID_SCHEMA`.
   - **Không có automatic retry** cho `POST /predict`; dữ liệu người dùng nhập luôn được giữ trong form để kiểm tra và gửi lại thủ công khi cần.
