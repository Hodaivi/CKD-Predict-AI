# CKD Predict AI – Đánh giá tiến độ hiện tại & Lộ trình tiếp theo

- **Ngày đánh giá:** 2026-11-29
- **Vai trò:** Senior Software Engineer & Technical Project Reviewer
- **Phạm vi:** Kiểm tra trực tiếp workspace `d:\CKD_Predict_AI_Backend_Buoc6`, chạy lại các kiểm thử và endpoint thực tế (không chỉnh sửa mã nguồn, không thay đổi mô hình/ngưỡng/cấu hình, không xóa/ghi đè tệp hiện có).
- **Quy ước phân loại bằng chứng:**
  - `VERIFIED`: Đã trực tiếp đọc mã nguồn, chạy lệnh hoặc gọi endpoint thực tế và quan sát kết quả.
  - `REPORTED`: Chỉ được ghi nhận trong báo cáo/tài liệu trước đó, chưa chạy lại toàn phần ở phiên đánh giá này.
  - `NOT VERIFIED`: Chưa có công cụ hoặc chưa thực hiện kiểm tra thực tế ở môi trường hiện tại.
  - `FAILED`: Đã kiểm tra và phát hiện lỗi chức năng/sai hỏng.

---

## 1. Tổng quan dự án

- **Tên dự án:** CKD Predict AI – Nguyên mẫu nghiên cứu & giáo dục hỗ trợ đánh giá nguy cơ bệnh thận mạn tính từ 8 chỉ số cơ bản trên bộ dữ liệu UCI Chronic Kidney Disease (không phải thiết bị hay công cụ chẩn đoán y khoa).
- **Vị trí trên máy (`VERIFIED`):**
  - Workspace gốc: `d:\CKD_Predict_AI_Backend_Buoc6` (không phải kho Git, chỉ chạy cục bộ trên `127.0.0.1`).
  - Frontend: `d:\CKD_Predict_AI_Backend_Buoc6\ckd-predict-frontend`
  - Backend: `d:\CKD_Predict_AI_Backend_Buoc6\CKD_Predict_AI_Backend_Buoc6`
  - Virtualenv Python: `d:\CKD_Predict_AI_Backend_Buoc6\.venv`
  - Tài liệu & báo cáo: `d:\CKD_Predict_AI_Backend_Buoc6\docs` (gồm 9 tệp markdown + 3 báo cáo trong `docs/testing/`)
  - Hỗ trợ khởi động: `d:\CKD_Predict_AI_Backend_Buoc6\start-local.ps1` và `d:\CKD_Predict_AI_Backend_Buoc6\README.md`
- **Vị trí tiến độ hiện tại:** Toàn bộ khối phát triển kỹ thuật (`7.1`–`7.6`) và rà soát audit ban đầu (`7.7.1`–`7.7.3` trong [FINAL_REVIEW_77.md](./FINAL_REVIEW_77.md)) đã hoàn thành. Dự án đang ở điểm dừng chờ người dùng phê duyệt để xử lý các tinh chỉnh tài liệu/portability nhẹ, đóng gói backup/ZIP sạch (`7.7.4`) và biên soạn tài liệu bảo vệ đồ án (`7.7.5`).

---

## 2. Tình trạng Frontend (`VERIFIED`)

- **Ngăn xếp thực tế (`package-lock.json`):** React `19.3.1`, React DOM `19.3.1`, TypeScript `7.0.2`, Vite `8.4.0`, Oxlint `1.95.0` (`package.json` khai báo `^1.94.0`).
- **Mức độ hoàn thiện chức năng (`28` file `.ts`/`.tsx` trong `src/`):**
  - **Trang chủ (`App.tsx`, `Header`, `ProcessTimeline`, `IndicatorsDirectory`, `FormPreviewSection`, `ResearchNotice`, `Footer`):** Đã hoàn chỉnh theo phong cách Editorial Clinical Calm (`#FAF8F4`, `#EEF3EE`, `#0F5C56`, `#162421`, `Lora`, `Be Vietnam Pro`), khôi phục focus đúng nút CTA nguồn sau khi thoát Wizard.
  - **Luồng nhập 8 thông số (`AssessmentWizard.tsx`, `wizardState.ts`):** Dùng pure reducer quản lý 8 bước (`age, htn, dm, bp, sc, al, bgr, hemo`), các component `NumberField`, `YesNoField`, `AlbuminField`, `IndicatorGuide` (8 hướng dẫn tra cứu), `ExitConfirmDialog`, hỗ trợ `Tôi không biết` (không tự điền lại giá trị cũ khi tắt), và cảnh báo chuẩn hóa `1,200`/`1.200`.
  - **Màn hình Kiểm tra lại (`AssessmentReview.tsx`) & Kết quả (`AssessmentResult.tsx`):** Chia 2 nhóm, cho phép sửa trực tiếp kèm snapshot khôi phục khi hủy sửa, bắt buộc xác nhận tương thích UCI (`bp`, `al`) và xác nhận cuối trước khi gọi API thật; màn hình kết quả hiển thị đầy đủ nhóm phân loại (`ckd`/`non_ckd`), điểm `probability_model_ckd`, ngưỡng `0,35`, 8 thông số đã gửi và các lưu ý y khoa trung thực (không dùng màu đỏ/xanh lá khẳng định bệnh hay khỏe mạnh).
- **Vận hành cục bộ:** Server Vite đang chạy tại `http://localhost:5173/` (`HTTP 200`, `1496 B`).

---

## 3. Tình trạng Backend (`VERIFIED`)

- **Môi trường & Ngăn xếp thực tế (`.venv` Python `3.13.17`):** FastAPI `0.128.2`, Uvicorn `0.38.0`, Pydantic `2.12.5`, Starlette `0.50.0`, httpx `0.28.1`, pytest `9.2.0` (`pip check`: `No broken requirements found`).
- **Hợp đồng API & Bảo mật (`app/main.py`, `app/schemas.py`):**
  - Endpoint `GET /`, `GET /health`, `POST /predict` đã hoạt động trên `http://127.0.0.1:8000`.
  - Schema `CKDInput` khóa `extra="forbid"`, kiểm tra miền 8 trường và `allow_inf_nan=False`.
  - CORS giới hạn `allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"]`, `allow_methods=["GET", "POST"]`, `allow_headers=["Content-Type"]`.
  - Mã nguồn ứng dụng không ghi dữ liệu sức khỏe vào log, file hay cơ sở dữ liệu.
- **Xác minh thực tế các endpoint đang chạy:**
  - `GET http://127.0.0.1:8000/` → `200 OK` (`application: "CKD Predict AI"`, `version: "0.1.0"`, `status: "running"`).
  - `GET http://127.0.0.1:8000/health` → `200 OK` (`status: "ok"`, `model_loaded: true`, `model_version: "CKD-8-RF-step4-2026"`).
- **Điểm lưu ý:** 4 chuỗi phản hồi trong `app/main.py` (`display_title`, `display_message`, `disclaimer`, `probability_note`) đang viết tiếng Việt không dấu (giữ nguyên theo ràng buộc, chờ người dùng quyết định).

---

## 4. Tình trạng Machine Learning (`VERIFIED` vận hành + `REPORTED` chỉ số holdout)

- **Artifact & Tính toàn vẹn (`VERIFIED`):**
  - Mô hình `CKD-8-RF-step4-2026` (`CKD_Predict_AI_Backend_Buoc6/app/model/ckd_step4_ckd-8_rf.joblib`), `scikit-learn 1.6.1`, SHA-256 `661157574579e48c22f0a8f005b953697e947c8c7e2fd45a64e6a6be0c741fa4`, ngưỡng cố định `0.35`, thứ tự `FEATURES = ["age", "htn", "dm", "bp", "sc", "al", "bgr", "hemo"]` khớp `manifest.json` (`test_manifest.py` & `scripts.verify_model` PASS).
- **Suy luận trực tiếp trên mô hình thật qua `POST http://127.0.0.1:8000/predict` (`VERIFIED`):**
  - `TC-A` (`age:25, htn:"no", dm:"no", bp:75, sc:0.9, al:0, bgr:95, hemo:14.5`) → `predicted_group: "non_ckd"`, `probability_model_ckd: 0.0`, `decision_threshold: 0.35`.
  - `TC-B` (`age:62, htn:"yes", dm:"no", bp:80, sc:1.3, al:0, bgr:115, hemo:13.5`) → `predicted_group: "ckd"`, `probability_model_ckd: 0.925`, `decision_threshold: 0.35`.
  - `TC-C` (`age:70, htn:"yes", dm:"yes", bp:95, sc:2.5, al:3, bgr:180, hemo:10.2`) → `predicted_group: "ckd"`, `probability_model_ckd: 1.0`, `decision_threshold: 0.35`.
- **Chỉ số huấn luyện & holdout (`REPORTED`):** Tập gốc UCI CKD `400 rows / 320 train / 80 test` (`manifest.json`); holdout nội bộ Bước 5 đạt `79/80` (`50 TP, 29 TN, 1 FP, 0 FN` theo `CKD_Predict_AI_Backend_Buoc6/README.md`). Lưu ý quan trọng: 3 ca giả lập `TC-A/B/C` chỉ chứng minh tính nhất quán luồng phần mềm, **không** chứng minh độ chính xác mô hình `100%` và không thay thế kiểm định lâm sàng.

---

## 5. Tình trạng tích hợp API (`VERIFIED`)

- **Kiến trúc tích hợp (`src/config/api.ts`, `src/services/apiClient.ts`, `src/services/ckdApi.ts`, `.env.example`):**
  - Đọc `VITE_API_BASE_URL` (mặc định `http://127.0.0.1:8000`), không gửi custom header ngoài `Content-Type` khi `POST`.
  - Kiểm tra schema tại runtime (`validateHealthResponse`, `validatePredictResponse`): từ chối `NaN`, `Infinity`, điểm ngoài `[0, 1]`, sai ngưỡng `0.35`, `predicted_group` không hợp lệ hoặc chuỗi bắt buộc bị rỗng; Frontend tuyệt đối không tự phân loại lại thay Backend.
- **Loading, Timeout, Cancel, Error & Retry (`VERIFIED` qua code + unit test + Playwright):**
  - Timeout `15000ms` kết hợp `AbortController`, khóa nút tránh double-click, tăng `activeRequestId` chặn stale response.
  - **Không có automatic retry** cho `POST /predict`; khi gặp lỗi (`HTTP 422/5XX`, network error, timeout, JSON hỏng, sai schema), dữ liệu 8 thông số vẫn được giữ trong RAM để người dùng chủ động sửa hoặc thử gửi lại thủ công.
  - **Giới hạn kỹ thuật:** `AbortController` chỉ hủy kết nối phía trình duyệt và bỏ qua phản hồi cũ trên giao diện, **không** bảo đảm tiến trình Python ở server dừng tính toán ngay tức thì.

---

## 6. Kết quả kiểm thử đã xác minh (Đối chiếu mục 3 yêu cầu)

| Hạng mục kiểm thử | Kết quả | Phân loại | Bằng chứng thực tế quan sát được |
| :--- | :---: | :---: | :--- |
| Backend `pytest` | **11/11 PASS** | `VERIFIED` | Chạy `.venv\Scripts\python.exe -m pytest -v`: 11/11 PASS trong `11.06s` (9 test `test_api.py`, 1 `test_manifest.py`, 1 `test_real_model.py`; 1 `DeprecationWarning` từ Starlette). |
| Backend `verify_model` & `pip check` | **PASS** | `VERIFIED` | Nạp `CKD-8-RF-step4-2026` khớp SHA-256; `No broken requirements found`. |
| Frontend `validation.test.mjs` | **11/11 PASS** | `VERIFIED` | Chạy `node tests/validation.test.mjs` → `EXIT=0`. |
| Frontend `wizardState.test.mjs` | **6/6 PASS** | `VERIFIED` | Chạy `node tests/wizardState.test.mjs` → `EXIT=0` (xác minh `E08`, `E09`, sửa/hủy sửa snapshot, stale response). |
| Frontend `ckdApi.test.mjs` | **6/6 PASS** | `VERIFIED` | Chạy `node tests/ckdApi.test.mjs` → `EXIT=0` (schema, 422/500/503, JSON hỏng, network error, timeout, abort). |
| Frontend Build (`tsc -b && vite build`) | **PASS** | `VERIFIED` | `44 modules transformed`, `2.69s`, `EXIT=0`. |
| Frontend Lint (`oxlint src`) | **PASS** | `VERIFIED` | `0 warnings`, `0 errors` trên `28 files`, `181ms`, `EXIT=0`. |
| `npm audit --omit=dev` (và `npm audit` full) | **0 vulnerabilities** | `VERIFIED` | Cả 2 lệnh chạy trực tiếp đều trả về `found 0 vulnerabilities`. |
| API thật `TC-A`, `TC-B`, `TC-C` | **PASS** | `VERIFIED` | Đã gọi trực tiếp `POST http://127.0.0.1:8000/predict` và đối chiếu kết quả (`non_ckd 0.0`, `ckd 0.925`, `ckd 1.0`). |
| Playwright Live Regression (`regression_60_76.js`) | **PASS** | `VERIFIED` | Đã chạy lại trên Chromium: toàn bộ nhóm `A`, `B_ui`, `C`, `D`, `E` + gửi `/predict` thật tới màn hình `AssessmentResult` thành công. |
| Toàn bộ 60 kịch bản chi tiết, mạng lỗi (422/500/503/abort/schema), Zoom 200%, 5 viewport & 12 ảnh `final-system/` | **60/60 PASS** | `REPORTED` | 12 ảnh minh chứng PNG tồn tại trên đĩa; toàn bộ chạy ở cuối Bước 7.6 ngay trước đợt rà soát này, chưa chạy lại đầy đủ phần mô phỏng lỗi bằng `page.route` trong phiên hiện tại. |
| Độ chính xác holdout mô hình `79/80` (`50 TP, 29 TN, 1 FP, 0 FN`) | **Tài liệu gốc** | `REPORTED` | Ghi nhận từ `CKD_Predict_AI_Backend_Buoc6/README.md` và `manifest.json`; không đánh giá lại dataset gốc. |
| Quét lỗ hổng CVE các gói Python (`pip-audit`/`safety`) | Chưa chạy | `NOT VERIFIED` | Công cụ `pip-audit` và `safety` chưa cài đặt trong `.venv`. |
| Bảo đảm Backend dừng xử lý khi trình duyệt abort & Hardening production (HTTPS/Auth/Rate-limit) | Chưa kiểm chứng | `NOT VERIFIED` | Ngoài cơ chế `AbortController` phía client và ngoài phạm vi nguyên mẫu cục bộ. |
| Lỗi chức năng đã kiểm tra (`FAILED`) | **0** | `VERIFIED` | Không ghi nhận test nào bị `FAILED`. |

---

## 7. Các vấn đề còn tồn tại

Chi tiết đầy đủ đã lập trong [FINAL_REVIEW_77.md](./FINAL_REVIEW_77.md) với **0 Critical, 0 High, 3 Medium, 3 Low, 2 Informational**:

1. **`AUD-01` (Medium) — 60 liên kết `file:///d:/CKD_Predict_AI_Backend_Buoc6/...`:** Cứng đường dẫn tuyệt đối trong `README.md`, `ARCHITECTURE.md`, `API_INTEGRATION.md`, `FINAL_HANDOVER_REPORT.md`, `frontend-acceptance-test.md`, `system-e2e-test.md` → sẽ gãy liên kết khi đóng gói sang máy khác.
2. **`AUD-02` (Medium) — Lệch đường dẫn `.venv` & README Frontend mặc định:** `CKD_Predict_AI_Backend_Buoc6/README.md` ghi `.venv` bên trong folder Backend (thực tế nằm ở thư mục cha `d:\CKD_Predict_AI_Backend_Buoc6\.venv`); `ckd-predict-frontend/README.md` vẫn là template React + Vite mặc định.
3. **`AUD-03` (Medium) — Tải Google Fonts từ mạng ngoài (`index.html`):** Thẻ `<link>` tải font tĩnh từ `fonts.googleapis.com` (không gửi dữ liệu sức khỏe), nhưng chưa được ghi chú ngoại lệ rõ ràng trong tài liệu riêng tư/offline.
4. **`AUD-04` (Low) — Tài sản template & symbol dư:** `src/assets/hero.png`, `react.svg`, `vite.svg`, `public/icons.svg` không được sử dụng; `EXPECTED_MODEL_VERSION` (`api.ts`), `CKD_MODEL_THRESHOLD` (`assessmentFields.ts`), `checkBackendHealth` (`ckdApi.ts`) chưa được dùng trên UI.
5. **`AUD-05` (Low) — Tài liệu trùng & `.gitignore` chưa đủ:** `frontend-acceptance-test.md` trùng 2 bản giống nhau; `FINAL_HANDOVER_REPORT.md` ghi `Oxlint ^1.94.0` (lock thực tế `1.95.0`); `ckd-predict-frontend/.gitignore` chưa bỏ qua `.env` và `.playwright-cli/`.
6. **`AUD-06` (Low) — Diễn đạt tài liệu cần chuẩn xác hơn:** Làm rõ `AbortController` chỉ hủy phía client, phân biệt rõ manual retry vs không auto-retry, ghi nhận `NOT VERIFIED` cho Python CVE audit và phạm vi `TC-A/B/C`.
7. **`AUD-07` & `AUD-08` (Informational):** Chuỗi trả về Backend chưa có dấu tiếng Việt (`app/main.py`, giữ nguyên nếu chưa được phê duyệt); pytest có 1 `DeprecationWarning` từ Starlette; `validatePredictResponse` kiểm tra `model_version` khác rỗng thay vì khớp cứng `EXPECTED_MODEL_VERSION`.

---

## 8. Danh sách công việc chưa hoàn thành

- Chỉnh sửa đồng bộ bộ tài liệu để sửa `AUD-01`, `AUD-02`, `AUD-05`, `AUD-06` (sau khi người dùng phê duyệt).
- Quyết định và xử lý `AUD-03` (Google Fonts), `AUD-04` (tài sản template Vite dư) và `AUD-07` (tiếng Việt không dấu ở Backend).
- Chạy lại trọn bộ E2E `system_e2e_76.js` (bao gồm network interception) ngay sau lần chỉnh sửa cuối cùng để mọi kết quả đều ở trạng thái `VERIFIED`.
- Tạo bản sao lưu an toàn (Backup) tách biệt khỏi thư mục gốc (`7.7.4`).
- Đóng gói file ZIP bàn giao sạch (loại `.venv`, `node_modules`, cache, file tạm; giữ model `.joblib`, `manifest.json`, `requirements.txt`, `package-lock.json`, mã nguồn, `tests/`, `docs/`, ảnh minh chứng chuẩn) và kiểm tra lại cấu trúc ZIP (`7.7.4`).
- Biên soạn tài liệu chuẩn bị bảo vệ đồ án (`docs/DEFENSE_PREPARATION.md`) gồm giải thích thuật toán, chỉ số đánh giá, ngưỡng `0.35`, kịch bản demo và câu hỏi phản biện (`7.7.5`).

---

## 9. Đánh giá mức độ sẵn sàng bàn giao

- **Mức độ hiện tại:** **Sẵn sàng về mặt kỹ thuật cốt lõi, đang ở trạng thái `READY WITH MINOR ISSUES` để bàn giao chính thức.**
- Hệ thống phần mềm (Frontend + Backend + ML) hoạt động ổn định, không có lỗi nghiêm trọng hay lỗi bảo mật rò rỉ dữ liệu sức khỏe. Điểm nghẽn duy nhất trước khi bàn giao là các lỗi portability/sai lệch nhỏ trong tài liệu (`AUD-01`–`AUD-06`), cùng bước đóng gói ZIP sạch và tài liệu bảo vệ đồ án chưa được thực hiện.

---

## 10. Lộ trình thực hiện tiếp theo

Vì công đoạn rà soát mã nguồn (`7.7.1`), xác minh vận hành cục bộ (`7.7.2`) và đối chiếu tài liệu (`7.7.3`) đã hoàn thành, lộ trình từ hiện tại đến lúc bàn giao hoàn chỉnh gồm **4 giai đoạn**:

### Giai đoạn 1: Chốt quyết định & Hoàn thiện tài liệu / Dọn tài sản dư

- **1. Mã nhiệm vụ:** `NEXT-01`
- **2. Nội dung cần thực hiện:** Chuẩn hóa toàn bộ tài liệu dự án (sửa 60 link `file:///` sang link tương đối, sửa hướng dẫn `.venv` trong `CKD_Predict_AI_Backend_Buoc6/README.md`, viết `ckd-predict-frontend/README.md`, thống nhất 1 bản `frontend-acceptance-test.md`, cập nhật `oxlint 1.95.0` và các làm rõ kỹ thuật `AUD-06`).
- **3. Lý do cần thực hiện:** Tránh gãy liên kết và tránh người chấm/người nhận bàn giao chạy nhầm lệnh `.venv` khi mở dự án trên máy khác.
- **4. Mức độ ưu tiên:** High
- **5. Các bước thực hiện:** Chờ phê duyệt → chuyển link `file:///` sang Markdown relative path → cập nhật 2 README con & các ghi chú kỹ thuật (`AbortController`, retry, `TC-A/B/C`, Python CVE `NOT VERIFIED`) → kiểm tra chéo tất cả link nội bộ.
- **6. Tiêu chí nghiệm thu:** 0 liên kết `file:///`; toàn bộ lệnh cài đặt/chạy/test trong mọi README khớp thực tế 100%.
- **7. Sản phẩm đầu ra:** Bộ `README.md` và `docs/*.md` đã đồng bộ, không phụ thuộc đường dẫn máy cục bộ.
- **8. Trạng thái hiện tại:** Pending (Chờ phê duyệt).

---

- **1. Mã nhiệm vụ:** `NEXT-02`
- **2. Nội dung cần thực hiện:** Dọn tài sản template Vite dư (`hero.png`, `react.svg`, `vite.svg`, `public/icons.svg`), rà soát hằng số dư (`AUD-04`) và bổ sung `.env`, `.playwright-cli/` vào `ckd-predict-frontend/.gitignore`.
- **3. Lý do cần thực hiện:** Giữ cây mã nguồn bàn giao gọn sạch, không mang theo rác template mặc định hoặc nguy cơ lộ cấu hình cục bộ.
- **4. Mức độ ưu tiên:** Medium
- **5. Các bước thực hiện:** Chờ phê duyệt → xóa 4 tệp ảnh/SVG không tham chiếu → cập nhật `.gitignore` → chạy `npm run build` và `npm run lint -- src`.
- **6. Tiêu chí nghiệm thu:** Không còn asset template thừa; `build` và `lint` đạt 0 lỗi/0 cảnh báo.
- **7. Sản phẩm đầu ra:** Cây thư mục `ckd-predict-frontend/` gọn sạch và `.gitignore` chuẩn hóa.
- **8. Trạng thái hiện tại:** Pending (Chờ phê duyệt).

---

- **1. Mã nhiệm vụ:** `NEXT-03`
- **2. Nội dung cần thực hiện:** Thực hiện quyết định của người dùng về 2 điểm cần phê duyệt riêng: giữ hay self-host Google Fonts (`AUD-03`) và giữ nguyên hay thêm dấu tiếng Việt cho 4 chuỗi phản hồi trong `app/main.py` (`AUD-07`).
- **3. Lý do cần thực hiện:** Đảm bảo tuân thủ tuyệt đối PHẦN 2 (không tự ý sửa Backend API contract hay tài nguyên mạng ngoài khi chưa được duyệt).
- **4. Mức độ ưu tiên:** Medium
- **5. Các bước thực hiện:** Nhận chỉ thị từ người dùng → nếu giữ nguyên, ghi chú minh bạch vào `ARCHITECTURE.md` / `MODEL_LIMITATIONS.md`; nếu được duyệt sửa, chỉnh tối thiểu theo phạm vi được cấp quyền.
- **6. Tiêu chí nghiệm thu:** Phản ánh chính xác quyết định đã duyệt vào mã nguồn/tài liệu mà không ảnh hưởng luồng API.
- **7. Sản phẩm đầu ra:** Bản cấu hình font & chuỗi phản hồi Backend thống nhất với tài liệu.
- **8. Trạng thái hiện tại:** Pending (Chờ quyết định người dùng).

---

### Giai đoạn 2: Tái kiểm thử xác nhận trước đóng gói

- **1. Mã nhiệm vụ:** `NEXT-04`
- **2. Nội dung cần thực hiện:** Chạy lại toàn bộ test Backend (`pytest`, `verify_model`) và Frontend (`validation.test.mjs`, `wizardState.test.mjs`, `ckdApi.test.mjs`, `build`, `lint`, `system_e2e_76.js` đầy đủ cả Backend thật và network interception) sau lần chỉnh sửa cuối.
- **3. Lý do cần thực hiện:** Đưa toàn bộ trạng thái `REPORTED` ở Mục 6 về `VERIFIED` sau chỉnh sửa cuối trước khi niêm phong gói bàn giao.
- **4. Mức độ ưu tiên:** High
- **5. Các bước thực hiện:** Bật Backend `127.0.0.1:8000` & Frontend `127.0.0.1:5173` → chạy đủ suite unit/pytest/build/lint → chạy `system_e2e_76.js` và `regression_60_76.js` → cập nhật `FINAL_HANDOVER_REPORT.md` & `PROJECT_PROGRESS.md`.
- **6. Tiêu chí nghiệm thu:** 100% kiểm thử PASS (`0 FAILED`), không có console/page error, ảnh chụp mới sạch đẹp.
- **7. Sản phẩm đầu ra:** Bằng chứng kiểm thử `VERIFIED` cho mọi hạng mục sau lần sửa cuối.
- **8. Trạng thái hiện tại:** Pending (Chờ hoàn thành Giai đoạn 1).

---

### Giai đoạn 3: Sao lưu & Đóng gói bàn giao sạch (7.7.4)

- **1. Mã nhiệm vụ:** `NEXT-05`
- **2. Nội dung cần thực hiện:** Tạo bản sao lưu (backup) đầy đủ của thư mục dự án ở vị trí tách biệt an toàn.
- **3. Lý do cần thực hiện:** Bảo vệ nguyên trạng dữ liệu gốc trước mọi thao tác lọc/đóng gói hoặc nộp bài.
- **4. Mức độ ưu tiên:** High
- **5. Các bước thực hiện:** Chọn vị trí backup được duyệt → sao chép không ghi đè thư mục gốc → đối chiếu số lượng tệp trọng yếu (`.joblib`, `manifest.json`, `src/`, `docs/`).
- **6. Tiêu chí nghiệm thu:** Bản backup độc lập tồn tại nguyên vẹn, thư mục gốc không bị mất tệp.
- **7. Sản phẩm đầu ra:** Thư mục sao lưu riêng biệt.
- **8. Trạng thái hiện tại:** Pending (Chờ phê duyệt).

---

- **1. Mã nhiệm vụ:** `NEXT-06`
- **2. Nội dung cần thực hiện:** Đóng gói file ZIP bàn giao sạch (loại `.venv`, `node_modules`, `.pytest_cache`, `__pycache__`, `dist`, `.agents`, `.playwright`, ảnh/log tạm rời rạc) và kiểm chứng lại nội dung bên trong ZIP.
- **3. Lý do cần thực hiện:** Tạo gói nộp/chuyển giao nhẹ, dễ cài đặt lại trên máy khác mà vẫn đầy đủ mã nguồn, artifact mô hình, `requirements.txt`, `package-lock.json`, `tests/` và `docs/`.
- **4. Mức độ ưu tiên:** High
- **5. Các bước thực hiện:** Tạo danh sách tệp cần đóng gói → nén ZIP → kiểm tra danh sách tệp bên trong ZIP bằng script kiểm tra tự động → thử giải nén ra thư mục tạm để xác nhận cấu trúc sạch.
- **6. Tiêu chí nghiệm thu:** File ZIP mở đọc tốt, đủ model artifact + manifest + lockfiles + docs + 12 ảnh minh chứng chuẩn; kích thước không phình bởi `node_modules`/`.venv`.
- **7. Sản phẩm đầu ra:** File ZIP bàn giao đã được kiểm chứng.
- **8. Trạng thái hiện tại:** Pending (Chờ hoàn thành `NEXT-04` & `NEXT-05`).

---

### Giai đoạn 4: Chuẩn bị trình bày & bảo vệ đồ án (7.7.5)

- **1. Mã nhiệm vụ:** `NEXT-07`
- **2. Nội dung cần thực hiện:** Biên soạn tài liệu chuẩn bị bảo vệ đồ án `docs/DEFENSE_PREPARATION.md` gồm 12 nội dung cốt lõi (giới thiệu đề tài, lý do chọn, kiến trúc, tiền xử lý/validation, Random Forest & 8 đặc trưng UCI, Accuracy/Precision/Recall/F1/Confusion Matrix `79/80`, lý do ngưỡng `0.35`, giao tiếp Frontend–Backend, kịch bản demo `TC-A/B/C`, giới hạn nghiên cứu và bộ câu hỏi phản biện).
- **3. Lý do cần thực hiện:** Giúp sinh viên/nhóm thực hiện trình bày mạch lạc, tự tin và đúng chuẩn học thuật/y khoa trước hội đồng.
- **4. Mức độ ưu tiên:** Medium
- **5. Các bước thực hiện:** Tổng hợp số liệu đã xác minh từ `manifest.json`, Backend README và các tài liệu kỹ thuật → viết kịch bản Demo trực tiếp → soạn bộ Q&A phản biện không phóng đại giá trị lâm sàng.
- **6. Tiêu chí nghiệm thu:** Đủ 12 mục theo PHẦN 7.7.5 của kế hoạch rà soát, mọi con số đều có nguồn thực tế xác minh, không khẳng định mô hình thay thế bác sĩ.
- **7. Sản phẩm đầu ra:** Tài liệu `docs/DEFENSE_PREPARATION.md`.
- **8. Trạng thái hiện tại:** Pending (Chờ phê duyệt).

---

## 11. Đề xuất nhiệm vụ nên thực hiện ngay & Kết luận

### Nhiệm vụ đề xuất thực hiện ngay
Sau khi bạn xem và phê duyệt các quyết định cho `AUD-01` đến `AUD-07`, nên thực hiện ngay **`NEXT-01` (Chuẩn hóa và sửa lỗi portability trong toàn bộ tài liệu)**.

### Kết luận thực tế
1. **Dự án hiện đang ở giai đoạn nào?**
   Dự án đang ở **Giai đoạn 7.7 (Final Review & Project Handover)**: đã hoàn tất phát triển kỹ thuật (`7.1`–`7.6`) và hoàn tất bước kiểm toán đọc-only ban đầu (`7.7.1`–`7.7.3`), đang chờ phê duyệt trước khi sửa nhẹ tài liệu, đóng gói (`7.7.4`) và chuẩn bị bảo vệ (`7.7.5`).
2. **Đã hoàn thành bao nhiêu phần việc có bằng chứng?**
   Toàn bộ phần **ứng dụng chạy được & kiểm thử cốt lõi** đã hoàn thành với bằng chứng `VERIFIED` đầy đủ: Backend (`11/11` pytest, `verify_model`, `/health`, `/predict` trên `TC-A/B/C`), Frontend (`11/11` validation, `6/6` wizardState giải quyết `E08`/`E09`, `6/6` API client, `build` & `lint` sạch, `npm audit` `0 vulnerabilities`, Playwright regression chạy luồng thật tới `AssessmentResult`). Còn lại phần tinh chỉnh tài liệu (`AUD-01`–`AUD-06`), chạy lại trọn vẹn `system_e2e_76.js` sau sửa đổi, đóng gói ZIP và tài liệu bảo vệ.
3. **Còn những việc quan trọng nào?**
   (a) Sửa 60 link tuyệt đối `file:///` & đồng bộ hướng dẫn `.venv` / README Frontend (`NEXT-01`); (b) Chốt quyết định người dùng về Google Fonts (`AUD-03`) và tiếng Việt có dấu ở Backend (`AUD-07`); (c) Tạo backup & đóng gói ZIP sạch (`NEXT-05`, `NEXT-06`); (d) Soạn tài liệu bảo vệ đồ án (`NEXT-07`).
4. **Bước tiếp theo nên thực hiện là gì?**
   Phê duyệt các mục `AUD-01`–`AUD-07` để triển khai ngay **`NEXT-01`**.
5. **Vì sao nên ưu tiên bước đó?**
   Vì tài liệu (`README.md`, `docs/`) là giao diện đầu tiên người chấm hoặc giảng viên tiếp cận khi mở gói bàn giao trên máy khác; sửa dứt điểm link gãy `file:///` và sai lệch đường dẫn `.venv` trước khi chạy lại bộ test cuối (`NEXT-04`) và đóng gói ZIP (`NEXT-06`) giúp tránh việc đóng gói lặp lại nhiều lần và bảo đảm tính nhất quán 100% giữa tài liệu với mã nguồn.
