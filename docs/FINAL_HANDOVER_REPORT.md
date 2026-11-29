# CKD Predict AI – Báo cáo bàn giao tổng kết (Final Handover Report)

- **Ngày lập báo cáo:** 2026-11-29
- **Phạm vi:** Nguyên mẫu nghiên cứu Full-stack **CKD Predict AI** (React Frontend + FastAPI Backend + mô hình CKD-8 Random Forest).
- **Trạng thái kho mã nguồn:** Thư mục cục bộ `d:\CKD_Predict_AI_Backend_Buoc6` (không dùng Git remote, không push GitHub, không deploy công khai).

---

## 1. Tóm tắt công việc đã thực hiện

Đã hoàn thành tự động toàn bộ 6 giai đoạn phát triển, tích hợp, kiểm thử và tài liệu hóa phần còn lại của đồ án **CKD Predict AI** mà không sửa mô hình ML, ngưỡng `0.35`, 8 đặc trưng hay hợp đồng Backend:
- Giải quyết triệt để `E08` và `E09` của Bước 7.3.6 thông qua tách reducer thuần `wizardState.ts` và bộ kiểm thử `tests/wizardState.test.mjs`.
- Triển khai Bước 7.4: tích hợp đầy đủ với FastAPI Backend (`/health`, `/predict`), kiểm tra schema lúc runtime, quản lý vòng đời request (`AbortController`, timeout `15000ms`, chặn double click, chống stale response).
- Triển khai Bước 7.5: thiết kế và xây dựng màn hình kết quả AI `AssessmentResult.tsx` giữ đúng phong cách Editorial Clinical Calm, bảo đảm an toàn y khoa (không dùng ngôn ngữ/màu sắc chẩn đoán khẳng định bệnh hoặc khỏe mạnh).
- Triển khai Bước 7.6: kiểm thử toàn hệ thống với Backend thật (`TC-A`, `TC-B`, `TC-C`), kiểm thử khả năng chịu lỗi mạng bằng network interception, kiểm thử hồi quy Wizard 60 kịch bản, kiểm toán bảo mật/quyền riêng tư và hoàn thiện bộ tài liệu bàn giao + script `start-local.ps1`.

---

## 2. Trạng thái E08 và E09

- **`E08` (PASS):** Bỏ tích checkbox `#confirm-final-review` ẩn khu vực xác nhận trên UI (Playwright) và gọi đồng bộ `SET_FINAL_CONFIRMED(false)` trong `assessmentWizardReducer`, đặt `preparedPayload === null`, `finalConfirmed === false`, `reviewCompleted === false` trong khi vẫn giữ nguyên `formValues` (`tests/wizardState.test.mjs` case 1 PASS).
- **`E09` (PASS):** Bấm `Quay lại câu 8` từ Review đưa `currentStep` về `7`, bỏ tích checkbox và gọi `BACK_TO_LAST_QUESTION`, đặt `preparedPayload === null`, `finalConfirmed === false`, `reviewCompleted === false` và giữ nguyên `formValues` (`tests/wizardState.test.mjs` case 2 + `regression_60_76.js` `E09_ui` PASS).
- Toàn bộ bộ kiểm thử nghiệm thu Frontend đạt **60/60 PASS** ([frontend-acceptance-test.md](./testing/frontend-acceptance-test.md)).

---

## 3. Kết quả Bước 7.4 (Tích hợp FastAPI)

- Tạo cấu hình `src/config/api.ts`, `.env.example`, HTTP client `src/services/apiClient.ts`, dịch vụ `src/services/ckdApi.ts` với runtime schema validation đầy đủ.
- Kiểm tra `GET /health` qua CORS từ trình duyệt: `200 OK`, `model_loaded: true`, `model_version: "CKD-8-RF-step4-2026"`.
- Chặn gửi API khi thiếu xác nhận cuối (`blockedWithoutCheck: true`), không gửi metadata UI, bảo toàn `al: 0` và `sc: '1,300' -> 1.3`.
- Unit test `tests/ckdApi.test.mjs`: **6/6 PASS**; kiểm thử mô phỏng lỗi HTTP 422/500/503, network abort, invalid JSON, invalid schema, cancel & stale response trên Chromium đều **PASS** ([api-integration-test.md](./testing/api-integration-test.md)).

---

## 4. Kết quả Bước 7.5 (Trang kết quả AI)

- Xây dựng [AssessmentResult.tsx](../ckd-predict-frontend/src/components/results/AssessmentResult.tsx) và [AssessmentResult.css](../ckd-predict-frontend/src/components/results/AssessmentResult.css) theo chuẩn Editorial Clinical Calm:
  - Phân biệt rõ nhóm `ckd` (nền vàng hổ phách dịu) và `non_ckd` (nền xanh xô thơm dịu), không dùng màu đỏ/xanh lá chẩn đoán bệnh hay khỏe mạnh.
  - Hiển thị đủ 6 phần (A–F): Tiêu đề, Tóm tắt nhóm phân loại từ mô hình, Điểm `probability_model_ckd` & ngưỡng `0,35` kèm thanh trực quan và giải thích giới hạn, Tám thông số đã gửi theo 2 nhóm, Lưu ý nghiên cứu/UCI/quyền riêng tư, và nút `Đánh giá lại` / `Quay về trang chủ` kèm hộp thoại xác nhận xóa dữ liệu.

---

## 5. Kết quả Bước 7.6 (Kiểm thử toàn hệ thống & Bảo mật)

- Luồng End-to-End thật qua 3 bộ dữ liệu `TC-A`, `TC-B`, `TC-C` khớp 100% từ UI → Request JSON → FastAPI/Random Forest → Response JSON → AssessmentResult DOM ([system-e2e-test.md](./testing/system-e2e-test.md)). Lưu ý: 3 ca `TC-A/B/C` chứng minh tính nhất quán luồng phần mềm, không phải bằng chứng độ chính xác mô hình 100%.
- Rà soát bảo mật & quyền riêng tư:
  - 0 lời gọi `localStorage`, `sessionStorage`, `indexedDB`, `console.log`, `eval(` trong `ckd-predict-frontend/src/`. `ckd-predict-frontend/index.html` có tải font tĩnh Google Fonts (`fonts.googleapis.com`, không truyền dữ liệu sức khỏe).
  - `npm audit --omit=dev` và `npm audit` toàn phần: `found 0 vulnerabilities`. Quét CVE gói Python (`pip-audit`/`safety`): `NOT VERIFIED` (chưa cài công cụ trong `.venv`).
  - CORS giữ nguyên `allow_origins` cho `localhost:5173` & `127.0.0.1:5173`, `allow_methods=["GET","POST"]`, `allow_headers=["Content-Type"]`. `AbortController` chỉ hủy request phía trình duyệt và bỏ qua stale response trên UI.

---

## 6. Danh sách file tạo mới / chỉnh sửa

### Tạo mới
- `ckd-predict-frontend/.env.example`
- `ckd-predict-frontend/src/config/api.ts`
- `ckd-predict-frontend/src/services/apiClient.ts`
- `ckd-predict-frontend/src/services/ckdApi.ts`
- `ckd-predict-frontend/src/utils/wizardState.ts`
- `ckd-predict-frontend/src/components/results/AssessmentResult.tsx`
- `ckd-predict-frontend/src/components/results/AssessmentResult.css`
- `ckd-predict-frontend/tests/wizardState.test.mjs`
- `ckd-predict-frontend/tests/ckdApi.test.mjs`
- `start-local.ps1`
- `README.md`
- `docs/PROJECT_PROGRESS.md`
- `docs/ARCHITECTURE.md`
- `docs/API_INTEGRATION.md`
- `docs/MODEL_LIMITATIONS.md`
- `docs/testing/frontend-acceptance-test.md`
- `docs/testing/api-integration-test.md`
- `docs/testing/system-e2e-test.md`
- `docs/FINAL_HANDOVER_REPORT.md`

### Chỉnh sửa
- `ckd-predict-frontend/src/components/AssessmentWizard.tsx` (dùng `assessmentWizardReducer`, tích hợp `predictCkd` + `AbortController`, nối `AssessmentResult` và dialog xác nhận `restart`/`exit`)
- `ckd-predict-frontend/src/components/assessment/AssessmentReview.tsx` (thay thông báo chưa kết nối bằng nút gửi phân tích thật, loading panel + nút hủy, banner lỗi `#api-error-banner`)
- `ckd-predict-frontend/src/components/AssessmentWizard.css` (style loading spinner, panel trạng thái và lỗi API, hỗ trợ `prefers-reduced-motion`)
- `ckd-predict-frontend/src/components/ExitConfirmDialog.tsx` (hỗ trợ tùy biến tiêu đề/nội dung cho `Đánh giá lại` và `Quay về trang chủ` từ màn kết quả, giữ nguyên mặc định cũ)
- `ckd-predict-frontend/docs/testing/frontend-acceptance-test.md` (cập nhật kết quả `E08`/`E09` -> PASS, `E12` sau tích hợp API)

---

## 7. Kiến trúc cuối cùng

Chi tiết sơ đồ luồng dữ liệu và trách nhiệm module xem tại [docs/ARCHITECTURE.md](./ARCHITECTURE.md). Toàn bộ trạng thái y tế/sức khỏe chỉ lưu tạm thời trên React state trong RAM (`useReducer`), giao tiếp với FastAPI cục bộ trên `127.0.0.1:8000` qua `POST /predict` và `GET /health`.

---

## 8. Phiên bản Backend, Frontend và Mô hình đã kiểm thử

- **Backend:** FastAPI `0.128.2`, Uvicorn `0.38.0`, Pydantic `2.12.5`, Python `3.13.17` (`.venv`), `scikit-learn 1.6.1`.
- **Mô hình:** `CKD-8-RF-step4-2026` (`ckd_step4_ckd-8_rf.joblib`, SHA-256 `661157574579e48c22f0a8f005b953697e947c8c7e2fd45a64e6a6be0c741fa4`, ngưỡng `0.35`, 8 đặc trưng `age, htn, dm, bp, sc, al, bgr, hemo`).
- **Frontend:** React `19.3.1`, TypeScript `7.0.2`, Vite `8.4.0`, Oxlint `1.95.0` (`package.json`: `^1.94.0`), Node `v24.16.0`.

---

## 9. Kết quả Build

- `npm run build` (`tsc -b && vite build`): **PASS** (`44 modules transformed`, `dist/index.html 1.32 kB`, `dist/assets/index-DGA7RM8S.css 39.23 kB`, `dist/assets/index-f30JojAm.js 304.15 kB`, thời gian `530ms`).

---

## 10. Kết quả Lint

- `npm run lint -- src` (`oxlint src`): **PASS** (`0 warnings`, `0 errors` trên `28 files`, `116 rules`, `68ms`).

---

## 11. Kết quả Validation Test

- `node tests/validation.test.mjs`: **11/11 PASS**.

---

## 12. Kết quả Backend pytest

- `pytest -v` trong `CKD_Predict_AI_Backend_Buoc6`: **11/11 PASS** (`test_api.py` 9/9, `test_manifest.py` 1/1, `test_real_model.py` 1/1; chỉ có 1 DeprecationWarning từ Starlette `anyio.abc.BlockingPortal`), cộng thêm `python -m scripts.verify_model` PASS (`Model version: CKD-8-RF-step4-2026`).

---

## 13. Kết quả Component / State Test

- `node tests/wizardState.test.mjs`: **6/6 PASS** (xác minh `E08`, `E09`, vòng đời `preparedPayload`, sửa thông số tạo payload mới, hủy sửa khôi phục snapshot, stale response).

---

## 14. Kết quả Playwright

- **Suite Acceptance 60 kịch bản + Hồi quy sau tích hợp (`regression_60_76.js`):** Khớp và **PASS** các luồng trang chủ, điều hướng, focus restoration, validation UI, modal thoát, `Tôi không biết`, hướng dẫn UCI, Review, hủy sửa, `E09` và gửi API thật.
- **Suite System E2E (`system_e2e_76.js` trên Chromium `158.0.8127.88`):** Tất cả viewports `1440×900`, `1024×768`, `768×1024`, `390×844`, `320×568`, Zoom `200%`, `prefers-reduced-motion`, focus management, storage = 0 và 0 page error đều **PASS**.

---

## 15. Kết quả API Integration

- Unit API test (`node tests/ckdApi.test.mjs`): **6/6 PASS**.
- Playwright Network Interception (tách biệt với Backend thật): **PASS** toàn bộ loading, double-click guard, cancel + stale response, HTTP 422/500/503, network abort, invalid JSON, invalid schema, và retry thành công với Backend thật.

---

## 16. Kết quả System End-to-End (Backend thật)

- **`TC-A`**: Request `age:25, htn:"no", dm:"no", bp:75, sc:0.9, al:0, bgr:95, hemo:14.5` -> Backend `200 OK` (`non_ckd`, `0.0`) -> UI khớp 100% (`PASS`).
- **`TC-B`**: Request `age:62, htn:"yes", dm:"no", bp:80, sc:1.3, al:0, bgr:115, hemo:13.5` (từ `sc='1,300'`) -> Backend `200 OK` (`ckd`, `0.925`) -> UI khớp 100% (`PASS`).
- **`TC-C`**: Request `age:70, htn:"yes", dm:"yes", bp:95, sc:2.5, al:3, bgr:180, hemo:10.2` -> Backend `200 OK` (`ckd`, `1.0`) -> UI khớp 100% (`PASS`).

---

## 17. Lỗi phát hiện và cách khắc phục

1. **Quoting PowerShell trong script Playwright test (`SyntaxError`):** Lỗi cú pháp chuỗi CSS chứa `\\'` khi truyền qua `playwright-cli run-code`; đã sửa bằng `.locator().nth()` và kiểm tra `node --check`.
2. **Hàm callback nút kết quả (`AssessmentWizard.tsx` / `AssessmentResult.tsx`):** Trước khi chạy Playwright, phát hiện `onRequestRestart={() => handleRequestRestart}` trả hàm thay vì gọi hàm; đã sửa sang truyền `handleRequestRestart` / `handleRequestExit` nhận `React.MouseEvent<HTMLButtonElement>`.
3. **Ký tự thừa đầu file `AssessmentReview.tsx` (`67import`):** Xuất hiện `67` tại dòng 1 lúc chạy dev server HMR khiến Vite overlay chặn click; đã xóa ký tự thừa, rebuild và re-run toàn bộ E2E thành công.

---

## 18. Lỗi FAIL hoặc BLOCKED còn lại

- **FAIL:** `0`
- **BLOCKED:** `0` *(Hai test `E08` và `E09` trước đây bị BLOCKED ở Bước 7.3.6 nay đã giải quyết hoàn chỉnh thành PASS).*

---

## 19. Hướng dẫn chạy dự án

Xem chi tiết trong [README.md](../README.md) hoặc chạy trực tiếp launcher an toàn trên Windows PowerShell:

```powershell
cd d:\CKD_Predict_AI_Backend_Buoc6
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```

---

## 20. Danh sách ảnh kiểm chứng

Thư mục `ckd-predict-frontend/.playwright-cli/final-system/` (12 ảnh toàn trang/trạng thái đã kiểm tra trực quan):
- `home-desktop-1440.png`, `home-mobile-390.png`
- `wizard-desktop-1440.png`, `wizard-mobile-390.png`
- `review-desktop-1440.png`, `loading-desktop-1440.png`, `api-error-desktop-1440.png`
- `result-non-ckd-desktop-1440.png`, `result-non-ckd-mobile-390.png`
- `result-ckd-desktop-1440.png`, `result-ckd-mobile-390.png`
- `exit-modal-1440.png`

---

## 21. Các giới hạn y khoa và Machine Learning

Xem chi tiết tại [docs/MODEL_LIMITATIONS.md](./MODEL_LIMITATIONS.md): mô hình học trên 400 dòng UCI CKD (`320 train / 80 test`, holdout nội bộ Bước 5 theo tài liệu gốc đạt `79/80`), chưa ngoại kiểm định lâm sàng; `bp` chưa phân rõ tâm thu/tâm trương; `al` bắt buộc thang `0–5`; không tự quy đổi đơn vị xét nghiệm; `probability_model_ckd` là điểm mô hình thô, không phải xác suất mắc bệnh thực tế.

---

## 22. Những quyết định cần người dùng phê duyệt

1. **Văn bản trả về từ Backend chưa có dấu tiếng Việt (`AUD-07`):** Hiện `app/main.py` trả về `display_title`, `display_message`, `disclaimer`, `probability_note` ở dạng không dấu (ví dụ `"Ket qua goi y ban nen kiem tra suc khoe than"`). Đang giữ nguyên đúng hợp đồng Backend theo ràng buộc; nếu muốn bổ sung dấu tiếng Việt, cần phê duyệt cập nhật 4 chuỗi văn bản trong `CKD_Predict_AI_Backend_Buoc6/app/main.py`.
2. **Tài nguyên font ngoài Google Fonts (`AUD-03`) & triển khai ngoài môi trường cục bộ:** Giao diện giữ font tĩnh Google Fonts (fallback hệ thống khi offline) và chỉ chạy trên `127.0.0.1` với dữ liệu giả lập. Mọi triển khai công khai hoặc thử nghiệm với người dùng thực tế đòi hỏi phê duyệt kiến trúc bảo mật, HTTPS, khóa toàn bộ dependencies và đánh giá pháp lý/y khoa độc lập.
*(Ghi chú Giai đoạn 7.7: Các vấn đề tài liệu `AUD-01`, `AUD-02`, `AUD-05`, `AUD-06` đã được khắc phục trong đợt chuẩn hóa `NEXT-01`.)*

---

## Kết luận nghiệm thu (Section 24)

Tất cả tiêu chí nghiệm thu của **Section 24** đều đã đạt trên trạng thái mã nguồn cuối cùng (Backend thật hoạt động, mô hình thật dự đoán chính xác, runtime response validation hoạt động, E08/E09 đã giải quyết, Build & Lint PASS, 0 lỗi Critical/High).

### Trạng thái cuối cùng: **READY FOR FINAL REVIEW**
*(Ghi chú bắt buộc: Nguyên mẫu nghiên cứu **chưa được kiểm định lâm sàng** và **không được phép** sử dụng chẩn đoán y tế hoặc triển khai công khai.)*
