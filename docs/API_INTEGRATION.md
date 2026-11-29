# CKD Predict AI – Tài liệu tích hợp FastAPI Backend

## 1. Cấu hình kết nối & CORS

- **Base URL mặc định:** `http://127.0.0.1:8000` (qua biến `VITE_API_BASE_URL` trong `ckd-predict-frontend/.env.example`, xử lý tại [src/config/api.ts](../ckd-predict-frontend/src/config/api.ts)).
- **CORS trên Backend** ([app/main.py](../CKD_Predict_AI_Backend_Buoc6/app/main.py#L79-L100)):
  - `allow_origins`: `["http://localhost:5173", "http://127.0.0.1:5173"]`
  - `allow_credentials`: `False`
  - `allow_methods`: `["GET", "POST"]`
  - `allow_headers`: `["Content-Type"]`
  - Frontend tuân thủ chặt: request `GET` không gắn custom headers; request `POST` chỉ gắn `Content-Type: application/json`.

---

## 2. Hợp đồng API (API Contract)

### `GET /health`
- **Response (`200 OK` – `HealthResponse`):**
```json
{
  "status": "ok",
  "model_loaded": true,
  "model_version": "CKD-8-RF-step4-2026"
}
```
- **Runtime Validation (`validateHealthResponse`):** Bắt buộc `status === "ok"`, `model_loaded === true`, và `model_version` là chuỗi khác rỗng.

### `POST /predict`
- **Request (`CKDInput`, `extra="forbid"`):** Đúng 8 khóa khớp `CKD_FEATURE_ORDER`:
```json
{
  "age": 62,
  "htn": "yes",
  "dm": "no",
  "bp": 80,
  "sc": 1.3,
  "al": 0,
  "bgr": 115,
  "hemo": 13.5
}
```
  - Giới hạn hợp lệ (`schemas.py`): `age: int [1..110]`, `htn: "yes"|"no"`, `dm: "yes"|"no"`, `bp: float [30..250]`, `sc: float [0.1..100]`, `al: int [0..5]`, `bgr: float [10..800]`, `hemo: float [1..25]`.
- **Response (`200 OK` – `CKDResult`):**
```json
{
  "predicted_group": "ckd",
  "probability_model_ckd": 0.925,
  "decision_threshold": 0.35,
  "model_version": "CKD-8-RF-step4-2026",
  "display_title": "Ket qua goi y ban nen kiem tra suc khoe than",
  "display_message": "Mot so chi so ban cung cap...",
  "disclaimer": "Cong cu chi phuc vu nghien cuu...",
  "probability_note": "Diem mo hinh duoc tinh tren du lieu UCI CKD..."
}
```

---

## 3. Runtime Validation & Error Handling ở Frontend

Thực hiện tại [apiClient.ts](../ckd-predict-frontend/src/services/apiClient.ts) và [ckdApi.ts](../ckd-predict-frontend/src/services/ckdApi.ts):

1. **Kiểm tra trước khi gửi (`assertValidPredictPayload` + `buildFinalReviewPayload`):** Chặn nếu thiếu bất kỳ trường nào, có trường `Tôi không biết`, thiếu xác nhận cảnh báo số thập phân (`1,300`), thiếu xác nhận UCI (`bp`, `al`), hoặc thiếu xác nhận cuối.
2. **Kiểm tra phản hồi runtime (`validatePredictResponse`):**
   - `predicted_group` chỉ chấp nhận `'ckd'` hoặc `'non_ckd'`.
   - `probability_model_ckd` phải là số hữu hạn trong `[0, 1]`.
   - `decision_threshold` phải hữu hạn và khớp `0.35` (`Math.abs(threshold - 0.35) <= 1e-6`).
   - Các trường văn bản (`model_version`, `display_title`, `display_message`, `disclaimer`, `probability_note`) phải khác rỗng.
3. **Xử lý lỗi & hủy yêu cầu:**
   - Timeout mặc định `15000ms` kết hợp `AbortController` cho phép người dùng nhấn `"Hủy gửi phân tích"` hoặc thoát/sửa giữa chừng. Lưu ý: `AbortController` chỉ hủy kết nối fetch phía trình duyệt và bỏ qua stale response trên UI (`activeRequestId`), không bảo đảm tiến trình Python trên server dừng tính toán ngay tức thì.
   - Phân loại rõ `TIMEOUT`, `ABORTED`, `NETWORK_ERROR`, `HTTP_422`, `HTTP_5XX` (500/503), `HTTP_ERROR`, `INVALID_JSON`, `INVALID_SCHEMA`.
   - **Không có automatic retry** cho `POST /predict`. Khi lỗi xảy ra, dữ liệu 8 thông số vẫn được giữ trong RAM kèm `#api-error-banner` để người dùng có thể chủ động kiểm tra lại và bấm gửi thử lại thủ công.
