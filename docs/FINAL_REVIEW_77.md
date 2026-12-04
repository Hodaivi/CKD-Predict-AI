# CKD Predict AI – Báo cáo rà soát cuối dự án (Giai đoạn 7.7 – Audit Ban Đầu)

> **Cập nhật trạng thái sau Audit (2026-12-04):** Tài liệu bên dưới là bản chụp lịch sử tại mốc **2026-11-29** (khi kho mã nguồn vẫn mang tên cũ `CKD_Predict_AI_Backend_Buoc6` / `ckd-predict-frontend`). Sau thời điểm này, các điểm tồn đọng `AUD-01..08` trong audit đã được xử lý và dự án đã hoàn tất các nâng cấp Giai đoạn 8 (hợp nhất thư mục `d:\CKD_Predict_AI`, CSDL MySQL/PostgreSQL/SQLite, Auth JWT/Google/SMTP, eGFR + XAI Saabas + Red-Flags, tái thiết kế Top Header & Biểu mẫu 1 trang, Trợ lý AI Gemini `/api/chat`, hiệu chỉnh xác suất Platt Scaling với SHA-256 `500dc9a9f0615ee09cec1e05c1d649511edb61f9771c083da854648f4aaf39b8`, và loại bỏ OCR). Xem trạng thái hiện hành tại [PROJECT_CURRENT_STATUS.md](./PROJECT_CURRENT_STATUS.md) và [FINAL_HANDOVER_REPORT.md](./FINAL_HANDOVER_REPORT.md).

- **Ngày thực hiện audit:** 2026-11-29
- **Vai trò:** Senior Full-stack Engineer, Software Auditor & Technical Project Reviewer
- **Phạm vi lượt rà soát này:** Kiểm tra workspace thực tế, đối chiếu tài liệu, Source Code Audit, xác minh chạy cục bộ, chạy lại kiểm thử và lập báo cáo đề xuất (**chưa chỉnh sửa mã nguồn/tài liệu khác, chưa đóng gói ZIP** theo đúng quy tắc PHẦN 8 & PHẦN 10).
- **Quy ước trạng thái bằng chứng:**
  - `VERIFIED`: Đã trực tiếp đọc file, chạy lệnh hoặc kiểm chứng thực tế trên máy trong đợt rà soát 7.7.
  - `REPORTED`: Chỉ được ghi nhận trong tài liệu bàn giao trước đó, chưa chạy lại toàn bộ trong lượt audit 7.7.
  - `NOT VERIFIED`: Chưa đủ công cụ hoặc nằm ngoài phạm vi kiểm tra để kết luận thực tế.

---

## 1. Tổng quan trạng thái dự án

- **Workspace gốc:** `d:\CKD_Predict_AI_Backend_Buoc6` (không phải kho Git, chạy cục bộ trên Windows, chưa deploy công khai, không push GitHub).
- **Trạng thái tổng thể:** Nguyên mẫu nghiên cứu Full-stack đã kết nối hoạt động thông suốt từ React Frontend (`http://localhost:5173`) tới FastAPI Backend (`http://127.0.0.1:8000`) và mô hình Machine Learning thật.
- **Kiểm tra ràng buộc bất biến (PHẦN 2):**
  - `VERIFIED`: Mô hình giữ nguyên `CKD-8-RF-step4-2026` (`ckd_step4_ckd-8_rf.joblib`, SHA-256 `661157574579e48c22f0a8f005b953697e947c8c7e2fd45a64e6a6be0c741fa4`), ngưỡng `0.35`, `scikit-learn 1.6.1`, đúng 8 đặc trưng theo thứ tự `age, htn, dm, bp, sc, al, bgr, hemo`, CORS (`localhost:5173` & `127.0.0.1:5173`), giao diện trang chủ và phong cách **Editorial Clinical Calm** đều nguyên vẹn.

---

## 2. Cấu trúc workspace thực tế (`VERIFIED`)

```text
d:\CKD_Predict_AI_Backend_Buoc6\
├── .venv\                              (12,828 files — Python 3.13.17 virtualenv dùng chung ở root)
├── .pytest_cache\                      (cache pytest)
├── README.md                           (tài liệu tổng quan ở root)
├── start-local.ps1                     (script khởi động an toàn cục bộ port 8000 & 5173)
├── docs\
│   ├── API_INTEGRATION.md              (3,641 B)
│   ├── ARCHITECTURE.md                 (5,094 B)
│   ├── FINAL_HANDOVER_REPORT.md        (14,564 B)
│   ├── FINAL_REVIEW_77.md              (báo cáo audit này)
│   ├── MODEL_LIMITATIONS.md            (3,812 B)
│   ├── PROJECT_PROGRESS.md             (2,824 B)
│   └── testing\
│       ├── api-integration-test.md     (4,858 B)
│       ├── frontend-acceptance-test.md (26,943 B)
│       └── system-e2e-test.md          (5,478 B)
├── CKD_Predict_AI_Backend_Buoc6\       (Backend FastAPI)
│   ├── app\
│   │   ├── __init__.py
│   │   ├── core.py                     (Predictor, SHA-256 & manifest check, THRESHOLD=0.35)
│   │   ├── main.py                     (FastAPI app, CORS, /, /health, /predict)
│   │   ├── schemas.py                  (CKDInput extra='forbid', CKDResult, HealthResponse)
│   │   └── model\
│   │       ├── ckd_step4_ckd-8_rf.joblib
│   │       └── manifest.json
│   ├── scripts\verify_model.py
│   ├── tests\{test_api.py, test_manifest.py, test_real_model.py}
│   ├── .env.example
│   ├── .gitignore
│   ├── README.md
│   └── requirements.txt
└── ckd-predict-frontend\               (Frontend React + Vite + TypeScript)
    ├── src\                            (28 file .ts/.tsx được oxlint quét + CSS + 3 asset template chưa dùng)
    │   ├── config\{api.ts, assessmentFields.ts, indicatorGuides.ts}
    │   ├── services\{apiClient.ts, ckdApi.ts}
    │   ├── types\ckd.ts
    │   ├── utils\{validation.ts, wizardState.ts}
    │   └── components\
    │       ├── App / Header / Footer / ProcessTimeline / IndicatorsDirectory / FormPreviewSection / ResearchNotice
    │       ├── AssessmentWizard.tsx, AssessmentProgress.tsx, ExitConfirmDialog.tsx
    │       ├── assessment\{NumberField.tsx, YesNoField.tsx, AlbuminField.tsx, IndicatorGuide.tsx, LabReportExample.tsx, AssessmentReview.tsx}
    │       └── results\{AssessmentResult.tsx, AssessmentResult.css}
    ├── tests\{validation.test.mjs, wizardState.test.mjs, ckdApi.test.mjs}
    ├── docs\testing\frontend-acceptance-test.md (bản trùng hash SHA-256 với docs\testing\frontend-acceptance-test.md)
    ├── public\{favicon.svg, icons.svg}
    ├── dist\                           (5 files build output)
    ├── node_modules\                   (1,123 files)
    ├── .playwright-cli\                (123 files, gồm 12 ảnh trong final-system\)
    ├── .agents\                        (1,820 files — local skills)
    ├── .env.example
    ├── .gitignore
    ├── .oxlintrc.json
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── README.md                       (mặc định template Vite)
    └── tsconfig*.json, vite.config.ts
```

---

## 3. Danh sách tài liệu đã đối chiếu (`VERIFIED`)

Tất cả 9 tài liệu liệt kê ở PHẦN 5 cùng `start-local.ps1` và hai `README` con đều đã được đọc trực tiếp:

| # | Tài liệu | Vị trí thực tế | Trạng thái | Ghi chú đối chiếu |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `README.md` | `README.md` (root) | `VERIFIED` | Khớp cấu trúc chạy `.venv` ở root; có 8 link `file:///d:/CKD_Predict_AI_Backend_Buoc6/...` phụ thuộc máy cục bộ (`AUD-01`). |
| 2 | `ARCHITECTURE.md` | `docs/ARCHITECTURE.md` | `VERIFIED` | Sơ đồ luồng và module khớp mã nguồn; có 12 link `file:///` (`AUD-01`). |
| 3 | `API_INTEGRATION.md` | `docs/API_INTEGRATION.md` | `VERIFIED` | Khớp hợp đồng `app/schemas.py` & `ckdApi.ts`; cần làm rõ thêm `AbortController` chỉ hủy phía client (`AUD-06`). |
| 4 | `MODEL_LIMITATIONS.md` | `docs/MODEL_LIMITATIONS.md` | `VERIFIED` | Chính xác thông số từ `manifest.json` và holdout `79/80` (`50 TP, 29 TN, 1 FP, 0 FN`) từ `CKD_Predict_AI_Backend_Buoc6/README.md`. |
| 5 | `PROJECT_PROGRESS.md` | `docs/PROJECT_PROGRESS.md` | `VERIFIED` | Đầy đủ trạng thái Giai đoạn 1–6; cần bổ sung trạng thái Giai đoạn 7.7 sau khi kết thúc. |
| 6 | `FINAL_HANDOVER_REPORT.md` | `docs/FINAL_HANDOVER_REPORT.md` | `VERIFIED` | Có đủ 22 mục; ghi `oxlint ^1.94.0` (thực cài `1.95.0`) và `npm audit --omit=dev` (thiếu ghi chú Python CVE audit) (`AUD-05`, `AUD-06`). |
| 7 | `frontend-acceptance-test.md` | `docs/testing/frontend-acceptance-test.md` | `VERIFIED` | Tồn tại 2 bản giống hệt nhau ở `docs/testing/` và `ckd-predict-frontend/docs/testing/` (`AUD-05`). |
| 8 | `api-integration-test.md` | `docs/testing/api-integration-test.md` | `VERIFIED` | Tách biệt rõ Backend thật với Network Interception; cần phân biệt manual retry vs no auto-retry rõ hơn ở dòng tiêu đề (`AUD-06`). |
| 9 | `system-e2e-test.md` | `docs/testing/system-e2e-test.md` | `VERIFIED` | Đối chiếu `TC-A`, `TC-B`, `TC-C` khớp đầu ra thật của Backend; có 12 ảnh kiểm chứng tại `ckd-predict-frontend/.playwright-cli/final-system/`. |
| 10 | Backend `README.md` | `CKD_Predict_AI_Backend_Buoc6/README.md` | `VERIFIED` | Hướng dẫn `.\.venv\Scripts\Activate.ps1` bên trong folder Backend nhưng `.venv` thực tế đặt ở thư mục cha (`AUD-02`). |
| 11 | Frontend `README.md` | `ckd-predict-frontend/README.md` | `VERIFIED` | Vẫn là template mặc định React+Vite, chưa cập nhật cho dự án (`AUD-02`). |

---

## 4. Kết quả Source Code Audit (7.7.1 – `VERIFIED`)

| Thành phần | Kết quả rà soát | Ghi chú chi tiết |
| :--- | :--- | :--- |
| `App.tsx` | Đạt chuẩn | Quản lý mở/đóng `AssessmentWizard`, khôi phục focus đúng `hero`/`header`/`menu-toggle` sau thoát. |
| `wizardState.ts` | Đạt chuẩn | Pure reducer rõ ràng; `invalidateConfirmationAndSubmission()` reset đồng bộ `finalConfirmed`, `preparedPayload=null`, `reviewCompleted=false`, `isSubmitting=false` và tăng `activeRequestId`. `SUBMIT_SUCCESS`/`SUBMIT_ERROR` bỏ qua mọi stale response khác `activeRequestId`. |
| `AssessmentWizard.tsx` | Đạt chuẩn | `AbortController` dọn dẹp khi unmount, thoát, quay lại, sửa trực tiếp, bỏ xác nhận hoặc bấm hủy. Không lưu storage; không có biến global `window`. |
| `AssessmentReview.tsx` | Đạt chuẩn | Tách 2 nhóm, hiển thị giá trị gốc và giá trị chuẩn hóa (`1,300 -> 1,3 mg/dL`), khóa nút trong khi `isSubmitting`, hiển thị loading + nút hủy và `#api-error-banner` giữ dữ liệu trong RAM khi lỗi. |
| `AssessmentResult.tsx` | Đạt chuẩn | Không tự tính/phân loại lại; dùng đúng `predicted_group`, `probability_model_ckd`, `decision_threshold`, `model_version`; không dùng màu đỏ/xanh lá chẩn đoán; giữ đầy đủ khuyến cáo nghiên cứu. |
| `validation.ts` | Đạt chuẩn | Từ chối chuỗi âm kể cả `-0`, `NaN`, `Infinity`, `1e2`, `120/80`; bảo toàn `al=0`; cảnh báo `1,200`/`1.200`; `buildFinalReviewPayload` xuất đúng 8 key. |
| `config/api.ts`, `apiClient.ts`, `ckdApi.ts` | Đạt chuẩn | Timeout `15000ms`, phân biệt `TIMEOUT`/`ABORTED`/`NETWORK_ERROR`/`HTTP_422`/`HTTP_5XX`/`INVALID_JSON`/`INVALID_SCHEMA`, không retry `POST`, runtime schema check chặt; có hằng số `EXPECTED_MODEL_VERSION` và hàm `checkBackendHealth` chưa được UI sử dụng (`AUD-04`, `AUD-08`). |
| `app/main.py`, `schemas.py`, `core.py`, `manifest.json` | Đạt chuẩn | CORS giới hạn `localhost:5173`/`127.0.0.1:5173`, `CKDInput(extra='forbid')`, kiểm SHA-256 và `sklearn == 1.6.1`, không log thông tin sức khỏe. |

---

## 5. Kết quả kiểm tra Backend (7.7.2 – `VERIFIED`)

- **Runtime:** Python `3.13.17` trong `d:\CKD_Predict_AI_Backend_Buoc6\.venv` đang phục vụ tại `http://127.0.0.1:8000`.
- **`GET http://127.0.0.1:8000/health`:** `200 OK` — `{"status":"ok","model_loaded":true,"model_version":"CKD-8-RF-step4-2026"}`.
- **`POST http://127.0.0.1:8000/predict` (TC-A):** `200 OK` — `predicted_group: "non_ckd"`, `probability_model_ckd: 0.0`, `decision_threshold: 0.35`, `model_version: "CKD-8-RF-step4-2026"`.
- **`python -m scripts.verify_model`:** PASS (`Model version: CKD-8-RF-step4-2026`, demo score `1.0`).
- **`pip check`:** `No broken requirements found`.
- **Các gói Python trọng yếu (`pip list`):** `fastapi 0.128.2`, `uvicorn 0.38.0`, `pydantic 2.12.5`, `scikit-learn 1.6.1`, `numpy 2.5.4`, `pandas 2.3.3`, `scipy 1.18.1`, `joblib 1.6.0`, `starlette 0.50.0`, `pytest 9.2.0`, `httpx 0.28.1`.

---

## 6. Kết quả kiểm tra Frontend (7.7.2 – `VERIFIED`)

- **Runtime:** Vite Dev Server đang chạy tại `http://localhost:5173/` (`HTTP 200`, `1496 B`).
- **Phiên bản thực tế trong `package-lock.json`:** `react 19.3.1`, `react-dom 19.3.1`, `vite 8.4.0`, `typescript 7.0.2`, `oxlint 1.95.0` *(khai báo dải `^1.94.0` trong `package.json`)*.
- **Kiểm tra trên trình duyệt thực tế (Chromium):** Mở trang chủ, điều hướng, khôi phục focus CTA, kiểm tra các trường hợp validation, Exit modal, xác nhận UCI, sửa/hủy sửa Review, `E09`, gửi `POST /predict` thật và mở màn hình `AssessmentResult` thành công không lỗi.

---

## 7. Kết quả chạy lại kiểm thử (Phân biệt `VERIFIED` / `REPORTED` / `NOT VERIFIED`)

| Hạng mục kiểm thử | Kết quả | Trạng thái bằng chứng | Chi tiết |
| :--- | :---: | :---: | :--- |
| `node tests/validation.test.mjs` | **11/11 PASS** | `VERIFIED` | Chạy trực tiếp trong đợt audit 7.7 (`EXIT=0`). |
| `node tests/wizardState.test.mjs` | **6/6 PASS** | `VERIFIED` | Xác minh `E08`, `E09`, hủy sửa snapshot, chặn payload thiếu xác nhận, chống stale response (`EXIT=0`). |
| `node tests/ckdApi.test.mjs` | **6/6 PASS** | `VERIFIED` | Xác minh `checkBackendHealth`, `predictCkd`, runtime validation, 422/500/503/JSON hỏng/network error/timeout/abort (`EXIT=0`). |
| `npm run build` (`tsc -b && vite build`) | **PASS** | `VERIFIED` | `44 modules transformed`, `2.69s`, `EXIT=0`. |
| `npm run lint -- src` (`oxlint src`) | **PASS** | `VERIFIED` | `0 warnings`, `0 errors` trên `28 files` (`116 rules`, `181ms`, `EXIT=0`). |
| Backend `pytest -v` | **11/11 PASS** | `VERIFIED` | `11.06s`, 11/11 PASS (`test_api.py`, `test_manifest.py`, `test_real_model.py`), 1 Starlette `DeprecationWarning`. |
| Backend `verify_model` | **PASS** | `VERIFIED` | Nạp và kiểm SHA-256 mô hình thật thành công. |
| Playwright Live Regression (`regression_60_76.js`) | **PASS** | `VERIFIED` | Chạy trực tiếp trong đợt audit 7.7: toàn bộ `A`, `B_ui`, `C`, `D`, `E` + gọi `/predict` thật thành công. |
| Toàn bộ 60 kịch bản chi tiết + `TC-B`/`TC-C` E2E + mô phỏng lỗi mạng + 12 ảnh `final-system/` | **PASS (theo 7.6)** | `REPORTED` | 12 ảnh PNG đã kiểm tra tồn tại trên đĩa; chuỗi mô phỏng đầy đủ 422/500/503/abort/schema và TC-B/TC-C được ghi nhận từ lần chạy cuối Bước 7.6 ngay trước đợt audit 7.7. |
| Độ chính xác mô hình holdout `79/80` (`50 TP, 29 TN, 1 FP, 0 FN`) | **Tài liệu gốc** | `REPORTED` | Nguồn từ `CKD_Predict_AI_Backend_Buoc6/README.md` và `manifest.json`; không huấn luyện lại hay đánh giá lại trên tập 80 mẫu ở Bước 7.7. |

---

## 8. Kết quả kiểm tra bảo mật và quyền riêng tư

| Hạng mục | Trạng thái | Chi tiết thực tế |
| :--- | :---: | :--- |
| `npm audit --omit=dev` (Frontend prod deps) | `VERIFIED` | `found 0 vulnerabilities` |
| `npm audit` (Frontend cả devDependencies) | `VERIFIED` | `found 0 vulnerabilities` |
| `pip check` (tính nhất quán gói Python) | `VERIFIED` | `No broken requirements found` |
| Lưu trữ trình duyệt & `console.log` (`src/`) | `VERIFIED` | 0 lời gọi `localStorage`, `sessionStorage`, `indexedDB`, `console.log`, `eval(` trong mã nguồn Frontend. |
| Backend logging / DB / file | `VERIFIED` | `app/main.py`, `app/core.py`, `app/schemas.py` không ghi dữ liệu sức khỏe ra log, tệp hay CSDL; CORS giới hạn `localhost:5173` & `127.0.0.1:5173`. |
| Tài nguyên mạng ngoài | `VERIFIED` | `index.html` có tải font từ `fonts.googleapis.com` & `fonts.gstatic.com` (chỉ tải font tĩnh, không gửi dữ liệu sức khỏe — xem `AUD-03`). |
| Quét CVE các gói Python (`pip-audit` / `safety`) | `NOT VERIFIED` | Công cụ `pip-audit` và `safety` chưa được cài trong `.venv`. |
| Bảo mật triển khai công khai (HTTPS, auth, rate limit) | `NOT VERIFIED` | Ngoài phạm vi nguyên mẫu nghiên cứu cục bộ trên `127.0.0.1`. |

---

## 9. Các vấn đề phát hiện (`AUD-01` đến `AUD-08`)

### `AUD-01` — Liên kết tuyệt đối phụ thuộc máy cục bộ trong tài liệu
- **Mức độ:** Medium
- **File liên quan:** `README.md` (8 link), `docs/API_INTEGRATION.md` (3), `docs/ARCHITECTURE.md` (12), `docs/FINAL_HANDOVER_REPORT.md` (7), `docs/testing/frontend-acceptance-test.md` (18), `docs/testing/system-e2e-test.md` (12).
- **Bằng chứng:** Tổng cộng 60 liên kết dùng `file:///d:/CKD_Predict_AI_Backend_Buoc6/...`.
- **Ảnh hưởng:** Khi đóng gói ZIP và mở trên máy khác hoặc GitHub/VS Code ở đường dẫn khác, toàn bộ link markdown sẽ bị gãy.
- **Đề xuất xử lý:** Chuyển sang liên kết tương đối chuẩn Markdown (ví dụ `./docs/ARCHITECTURE.md`, `../CKD_Predict_AI_Backend_Buoc6/...`).
- **Trạng thái:** `OPEN — Chờ phê duyệt`.

### `AUD-02` — Sai lệch đường dẫn `.venv` trong `CKD_Predict_AI_Backend_Buoc6/README.md` & `README.md` Frontend còn mặc định
- **Mức độ:** Medium
- **File liên quan:** `CKD_Predict_AI_Backend_Buoc6/README.md` (dòng 15–16, 24), `ckd-predict-frontend/README.md` (toàn bộ).
- **Bằng chứng:** Backend README hướng dẫn `cd CKD_Predict_AI_Backend_Buoc6` rồi chạy `py -3.13 -m venv .venv` và `.\.venv\Scripts\Activate.ps1`, nhưng thực tế `.venv` đang nằm ở thư mục cha `d:\CKD_Predict_AI_Backend_Buoc6\.venv` (như `start-local.ps1` và root `README.md` sử dụng). `ckd-predict-frontend/README.md` vẫn giữ nguyên nội dung template React + Vite mặc định.
- **Ảnh hưởng:** Người chấm/người nhận bàn giao đọc riêng README con có thể chạy sai đường dẫn venv hoặc hiểu nhầm vai trò Frontend.
- **Đề xuất xử lý:** Cập nhật ghi chú vị trí `.venv` ở thư mục gốc dự án trong `CKD_Predict_AI_Backend_Buoc6/README.md` (hoặc giữ hướng dẫn tương thích cả 2 trường hợp) và thay `ckd-predict-frontend/README.md` bằng hướng dẫn ngắn gọn đúng dự án.
- **Trạng thái:** `OPEN — Chờ phê duyệt`.

### `AUD-03` — Tải Google Fonts từ mạng ngoài trong `index.html` chưa nêu rõ trong tài liệu riêng tư/offline
- **Mức độ:** Medium
- **File liên quan:** `ckd-predict-frontend/index.html` (dòng 15–20).
- **Bằng chứng:** Thẻ `<link href="https://fonts.googleapis.com/...">` gửi request tới máy chủ Google Fonts khi tải trang.
- **Ảnh hưởng:** Không rò rỉ dữ liệu sức khỏe, nhưng nếu trình diễn trong môi trường hoàn toàn offline hoặc kiểm tra strict network boundary thì font fallback về hệ thống và phát sinh request ngoài `127.0.0.1` nếu không giải thích rõ.
- **Đề xuất xử lý:** Ghi rõ ngoại lệ tải font tĩnh từ `fonts.googleapis.com` trong tài liệu kiến trúc/riêng tư (hoặc nhúng font cục bộ nếu người dùng yêu cầu chạy 100% offline).
- **Trạng thái:** `OPEN — Chờ phê duyệt`.

### `AUD-04` — Tài sản template và một số symbol chưa sử dụng trong Frontend
- **Mức độ:** Low
- **File liên quan:** `ckd-predict-frontend/src/assets/{hero.png, react.svg, vite.svg}`, `ckd-predict-frontend/public/icons.svg`, `src/config/api.ts:5` (`EXPECTED_MODEL_VERSION`), `src/config/assessmentFields.ts:8` (`CKD_MODEL_THRESHOLD`), `src/services/ckdApi.ts:172` (`checkBackendHealth` chỉ gọi trong unit test).
- **Bằng chứng:** Kiểm tra tham chiếu chéo trong `src/` và `index.html` cho thấy 4 file ảnh/SVG template không được import hoặc dẫn link ở bất kỳ đâu; `EXPECTED_MODEL_VERSION` và `CKD_MODEL_THRESHOLD` trùng vai trò với `0.35` ở `api.ts`.
- **Ảnh hưởng:** Gây dư thừa nhẹ trong mã nguồn/gói bàn giao; không ảnh hưởng chức năng hay bảo mật.
- **Đề xuất xử lý:** Xóa các file ảnh template Vite dư (`hero.png`, `react.svg`, `vite.svg`, `public/icons.svg`) và dùng thống nhất một hằng số ngưỡng/version nếu được phê duyệt.
- **Trạng thái:** `OPEN — Chờ phê duyệt`.

### `AUD-05` — Dữ liệu thừa trong `docs/`, sai khác phiên bản `oxlint` & thiếu rule trong `.gitignore`
- **Mức độ:** Low
- **File liên quan:** `docs/testing/frontend-acceptance-test.md` & `ckd-predict-frontend/docs/testing/frontend-acceptance-test.md`, `docs/FINAL_HANDOVER_REPORT.md:96`, `ckd-predict-frontend/.gitignore`.
- **Bằng chứng:** Hai file `frontend-acceptance-test.md` có cùng SHA-256 ở 2 vị trí; `FINAL_HANDOVER_REPORT.md` ghi `Oxlint ^1.94.0` trong khi `package-lock.json` cài thực tế `1.95.0`; `ckd-predict-frontend/.gitignore` chưa liệt kê `.env` và `.playwright-cli/`.
- **Ảnh hưởng:** Khó bảo trì đồng bộ tài liệu nếu chỉnh một nơi quên nơi kia; có nguy cơ lỡ commit `.env` hoặc ảnh `.playwright-cli` nếu khởi tạo Git sau này.
- **Đề xuất xử lý:** Thống nhất một bản gốc `docs/testing/frontend-acceptance-test.md`, ghi đúng phiên bản lock (`oxlint 1.95.0`), và bổ sung `.env` / `.playwright-cli/` vào `ckd-predict-frontend/.gitignore`.
- **Trạng thái:** `OPEN — Chờ phê duyệt`.

### `AUD-06` — Độ chính xác diễn đạt kỹ thuật trong tài liệu (PHẦN 6)
- **Mức độ:** Low
- **File liên quan:** `docs/API_INTEGRATION.md`, `docs/testing/api-integration-test.md`, `docs/FINAL_HANDOVER_REPORT.md`.
- **Bằng chứng & Ảnh hưởng:** Cần nêu tường minh hơn 4 điểm từ PHẦN 6: (1) `AbortController` chỉ hủy kết nối phía trình duyệt và bỏ qua stale response trên UI, không chứng minh tiến trình Python ở server dừng tính toán ngay tức thì; (2) Không có automatic retry cho `POST /predict` nhưng hỗ trợ người dùng bấm thử lại thủ công; (3) `npm audit` sạch cho Node nhưng Python CVE audit (`pip-audit`/`safety`) chưa chạy; (4) `TC-A/B/C` chứng minh tính nhất quán luồng phần mềm, không phải chứng minh độ chính xác mô hình 100%.
- **Đề xuất xử lý:** Bổ sung diễn đạt chuẩn xác vào các tài liệu liên quan trước khi đóng gói bàn giao.
- **Trạng thái:** `OPEN — Chờ phê duyệt`.

### `AUD-07` — Chuỗi phản hồi Backend không có dấu tiếng Việt & Starlette DeprecationWarning
- **Mức độ:** Informational
- **File liên quan:** `CKD_Predict_AI_Backend_Buoc6/app/main.py:192-238`, `pytest` output.
- **Bằng chứng:** Backend trả `display_title`, `display_message`, `disclaimer`, `probability_note` không dấu (`"Ket qua goi y..."`); pytest hiện 1 `DeprecationWarning` từ `starlette/testclient.py:45`.
- **Ảnh hưởng:** Frontend đang render đúng nguyên văn từ Backend, người dùng đọc vẫn hiểu nhưng thiếu đồng nhất dấu tiếng Việt so với toàn trang.
- **Đề xuất xử lý:** Giữ nguyên theo ràng buộc PHẦN 2; chỉ thêm dấu tiếng Việt vào `app/main.py` nếu người dùng phê duyệt rõ ràng.
- **Trạng thái:** `OPEN — Quyết định của người dùng`.

### `AUD-08` — `validatePredictResponse` chưa kiểm tra khớp `EXPECTED_MODEL_VERSION`
- **Mức độ:** Informational
- **File liên quan:** `ckd-predict-frontend/src/services/ckdApi.ts:161`, `src/config/api.ts:5`.
- **Bằng chứng:** `validatePredictResponse` kiểm tra `decision_threshold` khớp `0.35` và `model_version` khác rỗng, chưa kiểm tra khớp `CKD-8-RF-step4-2026`.
- **Ảnh hưởng:** Cho phép Backend đổi tên version trong tương lai mà không gãy Frontend, nhưng khiến hằng số `EXPECTED_MODEL_VERSION` trở thành biến dư.
- **Đề xuất xử lý:** Giữ cơ chế linh hoạt (hoặc cảnh báo nếu lệch version) và dọn hằng số dư ở `AUD-04`.
- **Trạng thái:** `OPEN — Informational`.

---

## 10. Danh sách đề xuất sửa lỗi (Chờ phê duyệt trước khi thực hiện)

| Ưu tiên | Mã | Nội dung đề xuất | Phạm vi sửa |
| :---: | :--- | :--- | :--- |
| **P1** | `AUD-01`, `AUD-02`, `AUD-05`, `AUD-06` | Đổi `file:///` sang link Markdown tương đối; thống nhất hướng dẫn `.venv` & `ckd-predict-frontend/README.md`; bỏ bản trùng `frontend-acceptance-test.md`; ghi chính xác phiên bản `oxlint 1.95.0`, phạm vi `AbortController`, Python CVE `NOT VERIFIED`, manual vs auto retry, phạm vi `TC-A/B/C`. | Tài liệu & `.gitignore` (rủi ro vỡ code = 0) |
| **P2** | `AUD-04`, `AUD-08` | Xóa 4 asset template Vite chưa dùng (`hero.png`, `react.svg`, `vite.svg`, `icons.svg`) và dọn hằng số dư. | Tài sản thừa Frontend |
| **P3** | `AUD-03`, `AUD-07` | Chờ quyết định của bạn về việc (a) giữ Google Fonts hay self-host font và (b) giữ nguyên hay Việt hóa có dấu 4 chuỗi trong `app/main.py`. | Cấu hình font / Backend text |

---

## 11. Danh sách việc cần người dùng phê duyệt

1. **Phê duyệt chỉnh sửa tài liệu & dọn rác kỹ thuật (`AUD-01`, `AUD-02`, `AUD-04`, `AUD-05`, `AUD-06`)** trước khi đóng gói.
2. **Quyết định về chuỗi phản hồi Backend (`AUD-07`):** Giữ nguyên chuỗi không dấu trong `app/main.py` theo hợp đồng hiện tại hay cấp quyền bổ sung dấu tiếng Việt?
3. **Quyết định về Google Fonts (`AUD-03`):** Giữ `<link>` Google Fonts trong `index.html` (và ghi chú rõ trong tài liệu) hay chuyển sang font cục bộ?
4. **Phê duyệt phương án đóng gói & backup (Bước 7.7.4):** Xác nhận danh sách file đưa vào và loại trừ khỏi gói ZIP sạch (chi tiết ở Mục 13).
5. **Phê duyệt triển khai tài liệu bảo vệ đồ án (Bước 7.7.5):** Biên soạn tài liệu hướng dẫn thuyết trình và phản biện theo đúng số liệu đã xác minh.

---

## 12. Đánh giá khả năng bàn giao

### Kết luận: **READY WITH MINOR ISSUES**

- **Cơ sở thực tế:** Không phát hiện lỗi `Critical` hoặc `High` nào trong mã nguồn Frontend/Backend; mô hình `CKD-8-RF-step4-2026` hoạt động đúng hợp đồng với ngưỡng `0.35`; toàn bộ kiểm thử tự động trọng yếu (`validation.test.mjs` 11/11, `wizardState.test.mjs` 6/6, `ckdApi.test.mjs` 6/6, `pytest` 11/11, `build`, `lint`, Playwright live regression) đều đã được trực tiếp xác minh **PASS**.
- **Lý do chưa kết luận `READY FOR HANDOVER` ngay ở lượt này:** Còn 3 vấn đề `Medium` ở phần tài liệu (`file:///` links làm gãy liên kết khi chuyển máy, hướng dẫn `.venv` ở README Backend lệch vị trí thực tế, `README.md` của Frontend còn mặc định và chưa nêu rõ ngoại lệ Google Fonts) cần được phê duyệt chỉnh sửa trước khi đóng gói ZIP bàn giao cuối cùng.

---

## 13. Kế hoạch đóng gói (7.7.4) và chuẩn bị bảo vệ (7.7.5)

### Kế hoạch Bước 7.7.4 – Backup & Đóng gói ZIP sạch (thực hiện sau khi bạn duyệt)
1. **Tạo thư mục backup an toàn** bên ngoài hoặc tách riêng (không ghi đè thư mục dự án hiện tại).
2. **Thành phần giữ lại trong gói ZIP bàn giao:**
   - `README.md`, `start-local.ps1`, toàn bộ `docs/` (gồm tài liệu kiến trúc, API, giới hạn, báo cáo kiểm thử và 12 ảnh minh chứng chọn lọc từ `.playwright-cli/final-system/`).
   - `CKD_Predict_AI_Backend_Buoc6/`: `app/` (bao gồm `ckd_step4_ckd-8_rf.joblib` và `manifest.json`), `scripts/`, `tests/`, `requirements.txt`, `.env.example`, `.gitignore`, `README.md`.
   - `ckd-predict-frontend/`: `src/`, `public/`, `tests/`, `index.html`, `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.oxlintrc.json`, `.env.example`, `.gitignore`, `README.md`.
3. **Thành phần loại trừ khỏi ZIP bàn giao:** `.venv/` (12,828 files), `node_modules/` (1,123 files), `.pytest_cache/`, `__pycache__/`, `ckd-predict-frontend/dist/`, `.agents/`, `.playwright/`, và các ảnh/log cũ rời rạc ngoài bộ minh chứng chuẩn trong `.playwright-cli/`.
4. **Kiểm tra sau đóng gói:** Giải nén/liệt kê cây thư mục bên trong file ZIP bằng lệnh kiểm tra để bảo đảm đủ model artifact, requirements, package-lock, docs và không chứa `.venv`/`node_modules`/dữ liệu thừa.

### Kế hoạch Bước 7.7.5 – Tài liệu chuẩn bị bảo vệ đồ án (`docs/DEFENSE_PREPARATION.md`)
Sau khi được phê duyệt, sẽ chuẩn bị bộ tài liệu bảo vệ đầy đủ 12 phần:
1. Giới thiệu & lý do chọn đề tài (nhu cầu công cụ giải thích dễ hiểu cho người bệnh/người lớn tuổi).
2. Kiến trúc Full-stack & luồng dữ liệu End-to-End.
3. Quy trình xử lý & chuẩn hóa dữ liệu (`validation.ts`, cảnh báo `1,200`/`1.200`, bảo toàn `al=0`, từ chối `-0`, `120/80`).
4. Cách mô hình CKD-8 Random Forest hoạt động & ý nghĩa của 8 đặc trưng (`age, htn, dm, bp, sc, al, bgr, hemo`) trên UCI CKD.
5. Giải thích các chỉ số đánh giá (Accuracy, Precision, Recall, F1-score, Confusion Matrix `79/80: 50 TP, 29 TN, 1 FP, 0 FN` từ Bước 5) và lý do chọn ngưỡng `0.35` (giảm bỏ sót dương tính / FN = 0 trên holdout nội bộ).
6. Cơ chế giao tiếp Frontend ↔ Backend, runtime validation, `AbortController`, race condition guard (`activeRequestId`) và quyền riêng tư RAM-only.
7. Kịch bản Demo trực tiếp với `TC-A`, `TC-B`, `TC-C` và các giới hạn y khoa/nghiên cứu trung thực.
8. Bộ câu hỏi phản biện thường gặp từ hội đồng cùng câu trả lời chuẩn xác, không phóng đại giá trị lâm sàng.
