# CKD Predict AI (KidneyCare) – Đánh giá trạng thái hiện tại hệ thống

- **Cập nhật lần cuối:** 2026-12-04
- **Phạm vi:** Tổng hợp trực tiếp trạng thái mã nguồn, mô hình ML, cơ sở dữ liệu, chatbot AI và kết quả kiểm thử trong `d:\CKD_Predict_AI\`.

---

## 1. Tổng quan cấu trúc dự án

- **Tên ứng dụng:** KidneyCare (CKD Predict AI) — Hệ thống nghiên cứu & giáo dục hỗ trợ sàng lọc, đánh giá nguy cơ bệnh thận mạn tính (CKD), ước tính eGFR (CKD-EPI 2021) và hỏi đáp sức khỏe thận cá nhân hóa (không phải thiết bị chẩn đoán y khoa).
- **Cấu trúc workspace (`d:\CKD_Predict_AI`):**
  - `Backend/` — FastAPI Backend, mô hình ML, script migrate DB, test suite `pytest`.
  - `Frontend/` — React + TypeScript + Vite SPA, `oxlint`, unit tests `.mjs`.
  - `ml_training/` — Notebook huấn luyện & hiệu chỉnh [CKD_Predict_AI_Full_Pipeline.ipynb](../ml_training/CKD_Predict_AI_Full_Pipeline.ipynb).
  - `docs/` — Bộ tài liệu kỹ thuật, tiến độ, bàn giao và báo cáo kiểm thử.
  - `.venv/` — Python `3.13.17` virtualenv dùng chung.
  - `.gitignore`, `README.md`, `start-local.ps1`.

---

## 2. Tình trạng Frontend (`Frontend/`)

- **Ngăn xếp thực tế (`Frontend/package.json`):** React `^19.3.1`, React DOM `^19.3.1`, TypeScript `~7.0.2`, Vite `^8.4.0`, Oxlint `^1.94.0`.
- **Giao diện & Luồng người dùng (`Frontend/src/`):**
  - **Top Navigation Bar (`App.tsx`):** Thanh điều hướng trên cùng màu xanh ngọc đậm `#0B3B32` (thay sidebar cũ) với 4 tab (`Tổng quan`, `Kiểm tra sức khỏe`, `Lịch sử theo dõi`, `Cẩm nang chăm sóc thận`), menu drawer trên `< 1024px`, logo KidneyCare tách nền (`/logo-light.png` trên nền tối, `/logo.png` trên nền sáng & favicon).
  - **Biểu mẫu lâm sàng 1 trang (`AssessmentWizard.tsx`):** Bố cục 8/4 trực tiếp (bỏ màn intro thừa), thẻ tóm tắt giá trị đang nhập dạng sticky, hướng dẫn tra cứu 8 chỉ số, cảnh báo số thập phân, chọn giới tính sinh học (`male`/`female`) để tính eGFR, thanh nút nộp sticky mobile tự ẩn khi gần khu vực kết quả (`IntersectionObserver`).
  - **Sàng lọc nhanh (`QuickScreeningFlow.tsx`):** Gọi `POST /predict/quick-screening` đánh giá triệu chứng theo quy tắc.
  - **Kết quả, Cờ Đỏ, XAI, What-If & In A4 (`AssessmentResult.tsx`, `VolumetricRiskDial3D.tsx`, `EgfrCard.tsx`, `FactorImpactChart.tsx`, `WhatIfSimulator.tsx`, `clinicalRedFlags.ts`):**
    - Hiển thị xác suất giữ **1 chữ số thập phân** chuẩn tiếng Việt (`53,1%`, `84,2%`, `97,8%`).
    - Cảnh báo **Cờ Đỏ lâm sàng** nổi bật khi `sc > 4.0`, `bp >= 120`, `bgr >= 300` hoặc `<= 54`, `hemo < 8.0`.
    - Thẻ eGFR CKD-EPI 2021 + KDIGO G1–G5, biểu đồ đóng góp yếu tố Saabas, mô phỏng What-If gọi lại `/predict` mượt mà.
    - Chế độ in A4 / PDF (`@media print`) tự động ẩn topbar, chatbot, What-If và hiển thị tiêu đề phiếu tóm tắt + bảng 8 chỉ số.
  - **Lịch sử & xu hướng (`HistoryPanel.tsx`):** Thẻ Delta `"So sánh với lần kiểm tra trước"` (nguy cơ %, eGFR, SC) và biểu đồ SVG song song (`Nguy cơ & eGFR`).
  - **Xác thực UX (`AuthModal.tsx`):** Reset state sạch mỗi lần mở/đóng + `key={authModalMode}` + `autoComplete="new-password"` tránh autofill trình duyệt, thanh đo độ mạnh mật khẩu 4 vạch, kiểm tra khớp mật khẩu, validate email/họ tên inline, chuyển nhanh sang Đăng nhập khi trùng email, checkbox bảo mật, loading spinner.
  - **Trợ lý AI nổi (`HealthChatbot.tsx`):** Widget góc dưới phải `#0B3B32` (ẩn khi `@media print`), tự đồng bộ `clinical_context` từ kết quả vừa phân tích hoặc bản ghi lịch sử gần nhất, badge nguồn (`Gemini AI` / `Tư vấn cục bộ`), gợi ý nhanh theo ngữ cảnh, hỗ trợ phím `Escape` để thu gọn.
  - **Loại bỏ OCR:** Đã gỡ bỏ hoàn toàn thành phần tải ảnh/quét OCR phiếu xét nghiệm.

---

## 3. Tình trạng Backend & Cơ sở dữ liệu (`Backend/`)

- **Ngăn xếp thực tế (`Backend/requirements.txt`):** FastAPI `0.128.2`, Uvicorn `0.38.0`, Pydantic `2.12.5`, `scikit-learn == 1.6.1`, `pymysql >= 1.1.0`, `psycopg2-binary >= 2.9.9`, `cryptography >= 42.0.0`, `google-genai >= 1.0.0`, `pytest`, `httpx`.
- **Các nhóm Endpoint đã hoạt động:**
  - Hệ thống & ML: `GET /`, `GET /health`, `POST /predict` (8 chỉ số + `gender` tùy chọn → dự đoán + eGFR + Saabas + recommendations), `POST /predict/quick-screening`.
  - Xác thực: `POST /auth/register`, `POST /auth/login`, `POST /auth/google`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password` (SMTP Gmail OTP 6 chữ số + cooldown).
  - Lịch sử theo tài khoản: `GET /history`, `POST /history`, `DELETE /history/{id}`, `DELETE /history`.
  - Trợ lý AI Chatbot: `POST /api/chat` (`Backend/app/routers/chat.py`).
- **Cơ sở dữ liệu (`Backend/app/history_db.py`, `Backend/migrate_sqlite_to_mysql.py`):**
  - Tự động chọn MySQL (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=ckd_predict_db` kèm `CREATE DATABASE IF NOT EXISTS`) hoặc PostgreSQL (`DATABASE_URL`), fallback SQLite (`ckd_history.sqlite3`) nếu chưa cấu hình DB ngoài.
  - 4 bảng: `users`, `user_sessions`, `assessment_history`, `password_resets`.
- **Bảo mật & CORS:**
  - CORS cấu hình qua `ALLOWED_ORIGINS` (`http://localhost:5173,http://127.0.0.1:5173`), cho phép `GET, POST, DELETE, OPTIONS` và header `Content-Type, Authorization`.
  - Bí mật lưu trong `Backend/.env` (đã loại khỏi Git qua `.gitignore`).

---

## 4. Tình trạng Machine Learning & Notebook (`ml_training/`, `Backend/app/model/`)

- **Master Notebook:** [ml_training/CKD_Predict_AI_Full_Pipeline.ipynb](../ml_training/CKD_Predict_AI_Full_Pipeline.ipynb) (`22` cells, 6 phần hoàn chỉnh, chạy sạch trên `.venv`).
- **Artifact hiện tại:** [Backend/app/model/ckd_step4_ckd-8_rf.joblib](../Backend/app/model/ckd_step4_ckd-8_rf.joblib), phiên bản `CKD-8-RF-step4-2026`, `scikit-learn == 1.6.1`, ngưỡng cố định `0.35`.
- **SHA-256 hiện tại (`manifest.json`):** `500dc9a9f0615ee09cec1e05c1d649511edb61f9771c083da854648f4aaf39b8`.
- **Hiệu chỉnh & kẹp biên:** `RandomForestClassifier(n_estimators=120, min_samples_leaf=4, n_jobs=1, random_state=42)` bọc bằng `CalibratedClassifierCV(method="sigmoid", cv=5)`, kết hợp kẹp biên lâm sàng `[0.015, 0.985]` trong `Backend/app/core.py`.
- **Chỉ số Holdout (`n = 80`, ngưỡng `0.35`):** Accuracy `0.9875` (`50 TP, 29 TN, 1 FP, 0 FN`), F1-Score `0.9901`, ROC-AUC `0.9980`, Brier Score `0.0147`.

---

## 5. Kết quả kiểm thử đã xác minh gần nhất

| Hạng mục kiểm thử | Kết quả | Chi tiết xác minh thực tế |
| :--- | :---: | :--- |
| Backend `pytest` | **31/31 PASS** | Bao gồm `test_api.py`, `test_auth.py`, `test_chat.py`, `test_dual_db_and_cors.py`, `test_egfr_and_reset.py`, `test_extensions.py`, `test_manifest.py`, `test_real_model.py`. |
| Frontend Lint (`oxlint src`) | **PASS** | `0 warnings`, `0 errors` trên toàn bộ `42 files` trong `Frontend/src/`. |
| Frontend Build (`tsc -b && vite build`) | **PASS** | TypeScript strict + Vite build thành công (`51 modules transformed`). |
| Notebook `CKD_Predict_AI_Full_Pipeline.ipynb` | **PASS** | Thực thi đầy đủ `22/22` cells, xuất lại artifact `.joblib` và cập nhật `manifest.json` khớp SHA-256. |
| API Chatbot Gemini (`POST /api/chat`) | **PASS** | Đã tích hợp `google-genai` (`gemini-3.5-flash-lite` + fallback `gemini-3.5-flash` + rule-based fallback); kiểm thử unit & phản hồi ngữ cảnh lâm sàng qua `test_chat.py`. |

> **Ghi chú:** Các báo cáo kiểm thử chi tiết theo mốc phát triển ban đầu (2026-11-29) vẫn được lưu trữ tại [docs/testing/](./testing/) kèm ghi chú cập nhật trạng thái hiện tại.
