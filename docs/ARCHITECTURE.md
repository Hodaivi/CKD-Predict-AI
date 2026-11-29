# CKD Predict AI – Kiến trúc hệ thống (Architecture)

## 1. Tổng quan luồng dữ liệu End-to-End

```text
React Homepage (App.tsx)
  └── AssessmentWizard (useReducer: wizardState.ts)
        ├── Intro (-1)
        ├── 8 Bước nhập liệu (0..7): NumberField / YesNoField / AlbuminField + IndicatorGuide
        ├── Kiểm tra lại (8): AssessmentReview + buildFinalReviewPayload() + AbortController
        │      │
        │      └── POST http://127.0.0.1:8000/predict (ckdApi.ts / apiClient.ts)
        │             ├── Pydantic CKDInput (extra="forbid")
        │             ├── Predictor.score() -> CKD-8 Random Forest (.joblib)
        │             └── Ngưỡng 0.35 -> CKDResult (JSON)
        │                    │
        │             validatePredictResponse() (Runtime Schema Check)
        │                    │
        └── Kết quả nghiên cứu (9): AssessmentResult (CKD / non-CKD, điểm mô hình, 8 thông số, lưu ý)
```

---

## 2. Cấu trúc thư mục

### Frontend (`ckd-predict-frontend/src/`)
- `config/`
  - [assessmentFields.ts](../ckd-predict-frontend/src/config/assessmentFields.ts): Định nghĩa 8 đặc trưng `CKD_FEATURE_ORDER`, giới hạn kỹ thuật, nhãn tiếng Việt và `CKD_MODEL_THRESHOLD = 0.35`.
  - [indicatorGuides.ts](../ckd-predict-frontend/src/config/indicatorGuides.ts): Hướng dẫn tra cứu 8 chỉ số (không tự quy đổi đơn vị, không tự điền).
  - [api.ts](../ckd-predict-frontend/src/config/api.ts): Đọc `VITE_API_BASE_URL`, chuẩn hóa URL (`127.0.0.1:8000`), timeout `15000ms`.
- `utils/`
  - [validation.ts](../ckd-predict-frontend/src/utils/validation.ts): Parse số nghiêm ngặt (từ chối `-0`, `NaN`, `Infinity`, `1e2`, `120/80`; cảnh báo `1,200`/`1.200`), `buildFinalReviewPayload`.
  - [wizardState.ts](../ckd-predict-frontend/src/utils/wizardState.ts): Pure reducer quản lý toàn bộ vòng đời form, `preparedPayload`, snapshot sửa trực tiếp, `isSubmitting`, `activeRequestId` chống stale response.
- `services/`
  - [apiClient.ts](../ckd-predict-frontend/src/services/apiClient.ts): `requestJson` với `AbortController`, timeout, phân loại lỗi `ApiError` (`TIMEOUT`, `ABORTED`, `NETWORK_ERROR`, `HTTP_422`, `HTTP_5XX`, `INVALID_JSON`, `INVALID_SCHEMA`), không retry `POST`.
  - [ckdApi.ts](../ckd-predict-frontend/src/services/ckdApi.ts): `checkBackendHealth`, `predictCkd`, kiểm tra payload 8 trường và validate runtime schema phản hồi.
- `components/`
  - Trang chủ: `Header`, `ProcessTimeline`, `IndicatorsDirectory`, `FormPreviewSection`, `ResearchNotice`, `Footer`.
  - Wizard & nhập liệu: [AssessmentWizard.tsx](../ckd-predict-frontend/src/components/AssessmentWizard.tsx), `AssessmentProgress`, [ExitConfirmDialog.tsx](../ckd-predict-frontend/src/components/ExitConfirmDialog.tsx), `NumberField`, `YesNoField`, `AlbuminField`, `IndicatorGuide`, [AssessmentReview.tsx](../ckd-predict-frontend/src/components/assessment/AssessmentReview.tsx).
  - Kết quả AI: [AssessmentResult.tsx](../ckd-predict-frontend/src/components/results/AssessmentResult.tsx).

### Backend (`CKD_Predict_AI_Backend_Buoc6/app/`)
- [main.py](../CKD_Predict_AI_Backend_Buoc6/app/main.py): FastAPI app, lifespan load model nghiêm ngặt, CORS cho `localhost:5173` & `127.0.0.1:5173`, endpoints `/`, `/health`, `/predict`.
- [schemas.py](../CKD_Predict_AI_Backend_Buoc6/app/schemas.py): `CKDInput`, `CKDResult`, `HealthResponse`.
- [core.py](../CKD_Predict_AI_Backend_Buoc6/app/core.py): `Predictor` kiểm tra manifest, phiên bản `scikit-learn 1.6.1`, SHA-256 và tính xác suất lớp 1 theo đúng thứ tự `FEATURES`.

---

## 3. Nguyên tắc an toàn và quyền riêng tư

1. **Zero Persistent Health Storage:** Dữ liệu nhập và kết quả dự đoán chỉ tồn tại trong React RAM state (`useReducer`), tự xóa khi thoát Wizard, bắt đầu đánh giá lại hoặc reload trang. Không lưu vào `localStorage`, `sessionStorage`, `IndexedDB`, và mã nguồn ứng dụng không ghi dữ liệu sức khỏe ra log hay CSDL.
2. **Bảo vệ vòng đời Payload & Chống Race Condition:** Mọi thao tác sửa giá trị, bỏ xác nhận cuối (`E08`), quay lại câu 8 (`E09`), hoặc hủy gửi đều hủy `preparedPayload`, kích hoạt `AbortController` ở phía trình duyệt và tăng `activeRequestId` để loại bỏ phản hồi về muộn trên UI *(lưu ý: `AbortController` chỉ hủy request phía client, không bảo đảm tiến trình Python trên server dừng tính toán ngay tức thì)*.
3. **Tin cậy đúng nguồn Backend:** Frontend không tự tính điểm và không tự phân loại lại `predicted_group`; chỉ dùng kết quả từ Backend sau khi qua runtime validation (`validatePredictResponse`).
4. **Tài nguyên tĩnh bên ngoài:** `ckd-predict-frontend/index.html` nạp font chữ tĩnh (`Lora`, `Be Vietnam Pro`) từ Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`), không truyền bất kỳ dữ liệu người dùng nào và fallback sang font hệ thống khi offline.
