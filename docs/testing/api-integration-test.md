# CKD Predict AI – Báo cáo kiểm thử tích hợp API (Bước 7.4)

> **Ghi chú lịch sử (Cập nhật 2026-12-04):** Đây là biên bản kiểm thử mốc **Bước 7.4 (2026-11-29)**. Kể từ đó, hệ thống đã được nâng cấp tại `d:\CKD_Predict_AI` với bộ kiểm thử Backend mở rộng (`pytest`: **31/31 PASS** gồm `test_api.py`, `test_auth.py`, `test_chat.py`, `test_dual_db_and_cors.py`, `test_egfr_and_reset.py`, `test_extensions.py`, `test_manifest.py`, `test_real_model.py`), bổ sung eGFR, XAI Saabas, xác thực JWT/Google/SMTP, lịch sử `/history`, chatbot `/api/chat`, và hiệu chỉnh xác suất kẹp biên `[0.015, 0.985]`. Xem hiện trạng tại [PROJECT_CURRENT_STATUS.md](../PROJECT_CURRENT_STATUS.md).

- **Ngày thực hiện:** 2026-11-29
- **Phạm vi:** Tích hợp giữa React Frontend (`http://localhost:5173`) và FastAPI Backend (`http://127.0.0.1:8000`) qua `src/config/api.ts`, `src/services/apiClient.ts`, `src/services/ckdApi.ts`, `src/utils/wizardState.ts`, `AssessmentReview.tsx` và `AssessmentWizard.tsx`.

---

## 1. Kết quả kiểm thử Unit API Client (`tests/ckdApi.test.mjs`)

Chạy trực tiếp qua `node tests/ckdApi.test.mjs`: **6/6 PASS**.

| # | Kịch bản | Kết quả | Chi tiết xác minh |
| :---: | :--- | :---: | :--- |
| 1 | `validateHealthResponse` | **PASS** | Chấp nhận `{status:'ok', model_loaded:true, model_version}`; chặn `model_loaded:false`. |
| 2 | `validatePredictResponse` | **PASS** | Chấp nhận phản hồi hợp lệ; chặn `NaN`, `Infinity`, `-0.01`, `1.05`, `decision_threshold=0.5`, `predicted_group='healthy'`, chuỗi rỗng. |
| 3 | `predictCkd` payload & headers | **PASS** | Gửi `POST /predict` với đúng 8 key `CKD_FEATURE_ORDER`, bảo toàn `al: 0` và `sc: 1.3`, chỉ gửi header `Content-Type`, gọi `fetch` **đúng 1 lần** (không retry). |
| 4 | `checkBackendHealth` GET CORS | **PASS** | Gửi `GET /health` không kèm custom header, chuẩn hóa trailing slash base URL. |
| 5 | HTTP 422, 500, 503, Invalid JSON, Network Error | **PASS** | Ánh xạ đúng mã lỗi `HTTP_422`, `HTTP_5XX`, `INVALID_JSON`, `NETWORK_ERROR`; số lần gọi `fetch` luôn là 1. |
| 6 | Timeout & User AbortController | **PASS** | Phân biệt chính xác `TIMEOUT` (hết giờ chờ) và `ABORTED` (người dùng hủy). |

---

## 2. Kết quả tích hợp trực tiếp với FastAPI Backend thật (Không Mock)

- **Backend Health Check (`GET http://127.0.0.1:8000/health` từ cả PowerShell & trình duyệt Chromium qua CORS):**
  - Status `200 OK`
  - Body: `{"status":"ok","model_loaded":true,"model_version":"CKD-8-RF-step4-2026"}`
- **Backend pytest (`d:\CKD_Predict_AI_Backend_Buoc6\.venv\Scripts\pytest.exe -v`):**
  - **11/11 PASS** (`test_api.py` 9/9, `test_manifest.py` 1/1, `test_real_model.py` 1/1).
- **Gửi dữ liệu giả lập qua UI Chromium tới FastAPI thật (`POST http://127.0.0.1:8000/predict`):**
  - `TC-B`: Gửi `{"age":62,"htn":"yes","dm":"no","bp":80,"sc":1.3,"al":0,"bgr":115,"hemo":13.5}` -> `200 OK`, `predicted_group: "ckd"`, `probability_model_ckd: 0.925`.
  - `TC-A` (sau khi quay lại/khởi tạo lại và sửa `age` trực tiếp từ Review `26 -> 25`): Gửi `{"age":25,"htn":"no","dm":"no","bp":75,"sc":0.9,"al":0,"bgr":95,"hemo":14.5}` -> `200 OK`, `predicted_group: "non_ckd"`, `probability_model_ckd: 0`.
  - `TC-C`: Gửi `{"age":70,"htn":"yes","dm":"yes","bp":95,"sc":2.5,"al":3,"bgr":180,"hemo":10.2}` -> `200 OK`, `predicted_group: "ckd"`, `probability_model_ckd: 1`.
- **Chặn gửi khi chưa đủ điều kiện xác nhận:** Bấm gửi khi chưa tích `#confirm-final-review` -> hiển thị `#final-confirm-error`, 0 request được gửi (`blockedWithoutCheck: true`).

---

## 3. Kiểm thử khả năng chịu lỗi bằng Playwright Network Interception (Mô phỏng lỗi mạng / HTTP)

*(Tách biệt rõ ràng với phần Backend thật ở Mục 2)*:

| Kịch bản mô phỏng (`page.route('**/predict')`) | Kết quả | Quan sát thực tế trên trình duyệt |
| :--- | :---: | :--- |
| Loading + Double-click guard + Cancel (`700ms` delay) | **PASS** | Chỉ gửi 1 request (`interceptedCount: 1`), nút gửi bị khóa, hiện `#api-loading-panel`, nhấn `#cancel-submit-btn` hiện `#api-cancel-notice`. |
| Stale response guard (response trễ `700ms` về sau khi client hủy) | **PASS** | Màn hình kết quả **không** mở (`staleResponseIgnored: true`), dữ liệu nhập giữ nguyên (lưu ý: `AbortController` hủy kết nối phía trình duyệt & bỏ qua stale response trên UI, không khẳng định server dừng xử lý ngay tức thì). |
| HTTP `422 Unprocessable Entity` | **PASS** | Hiện `#api-error-banner`, không hiển thị kết quả giả. |
| HTTP `500 Internal Server Error` | **PASS** | Hiện `#api-error-banner`, giữ nguyên 8 thông số trong RAM. |
| HTTP `503 Service Unavailable` | **PASS** | Hiện `#api-error-banner` (ảnh `api-error-desktop-1440.png`), giữ nguyên 8 thông số. |
| Network Abort (`ERR_FAILED`) | **PASS** | Hiện banner lỗi không thể kết nối tới FastAPI Backend. |
| Invalid JSON (`not-valid-json{`) | **PASS** | Chặn sạch bởi `INVALID_JSON`, hiện `#api-error-banner`. |
| Invalid Schema (`probability_model_ckd: 1.5`) | **PASS** | Chặn sạch bởi runtime validator `INVALID_SCHEMA`, không render kết quả giả. |
| Thử gửi lại thủ công sau lỗi với Backend thật (`page.unroute`, không auto-retry) | **PASS** | Sau khi hết lỗi mô phỏng, người dùng bấm `#submit-assessment-btn` thủ công gửi lại bằng dữ liệu trong RAM tới Backend thật và thành công (`retryAfterErrorSucceededWithRealBackend: true`). |
