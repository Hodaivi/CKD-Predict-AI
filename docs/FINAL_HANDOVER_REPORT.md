# CKD Predict AI (KidneyCare) – Báo cáo bàn giao tổng kết (Final Handover Report)

- **Ngày cập nhật bàn giao:** 2026-12-04
- **Phạm vi:** Hệ thống Full-stack **KidneyCare (CKD Predict AI)** — React + TypeScript Frontend, FastAPI Backend, Pipeline ML (`CKD-8-RF-step4-2026` đã hiệu chỉnh), CSDL đa nền tảng (MySQL / PostgreSQL / SQLite) và Trợ lý AI Google Gemini.
- **Thư mục dự án:** `d:\CKD_Predict_AI` (cấu trúc chuẩn hóa gồm `Backend/`, `Frontend/`, `ml_training/`, `docs/`, `.venv/`).

---

## 1. Tóm tắt thành phần và tính năng đã hoàn thiện

1. **Học máy & Hiệu chỉnh xác suất (`ml_training/`, `Backend/app/core.py`):**
   - Hợp nhất toàn bộ quy trình EDA, huấn luyện, so sánh, hiệu chỉnh và xuất mô hình trong [CKD_Predict_AI_Full_Pipeline.ipynb](../ml_training/CKD_Predict_AI_Full_Pipeline.ipynb) (`22` cells).
   - Mô hình triển khai `CKD-8-RF-step4-2026`: `RandomForestClassifier(n_estimators=120, min_samples_leaf=4, random_state=42)` bọc `CalibratedClassifierCV(method="sigmoid", cv=5)` (Platt Scaling), khóa phiên bản `scikit-learn == 1.6.1`, ngưỡng quyết định `0.35`.
   - Holdout test (`n = 80`): Accuracy `0.9875`, F1-Score `0.9901`, ROC-AUC `0.9980`, Brier Score `0.0147` (`50 TP, 29 TN, 1 FP, 0 FN`).
   - Áp dụng kẹp biên lâm sàng `[0.015, 0.985]` trong Backend (`Predictor.score`) và giải thích đóng góp biến cục bộ Tree-Path Saabas (`Predictor.explain`) trên toàn bộ các fold estimator nền.

2. **Backend FastAPI (`Backend/app/`):**
   - **Dự đoán & eGFR (`main.py`, `egfr.py`, `quick_screening.py`):** `GET /health`, `POST /predict` (8 chỉ số + trường tùy chọn `gender` để tính eGFR CKD-EPI 2021 và phân độ KDIGO G1–G5), `POST /predict/quick-screening` (sàng lọc triệu chứng theo quy tắc).
   - **Xác thực & Quản lý tài khoản (`auth.py`, `main.py`):** Đăng ký/đăng nhập (PBKDF2 + HS256 JWT), Google OAuth 2.0 (`POST /auth/google`), hồ sơ (`GET /auth/me`), đăng xuất (`POST /auth/logout`), quên/đặt lại mật khẩu qua OTP 6 chữ số gửi qua SMTP Gmail thật (`POST /auth/forgot-password`, `POST /auth/reset-password`).
   - **Cơ sở dữ liệu đa nền tảng (`history_db.py`, `migrate_sqlite_to_mysql.py`):** Hỗ trợ MySQL (`pymysql`, tự động tạo DB `ckd_predict_db`), PostgreSQL (`DATABASE_URL`), và SQLite fallback (`ckd_history.sqlite3`) với 4 bảng (`users`, `user_sessions`, `assessment_history`, `password_resets`); lịch sử `/history` phân tách chặt theo `user_id`.
   - **Trợ lý AI Chatbot (`routers/chat.py`):** Endpoint `POST /api/chat` sử dụng SDK chính thức `google-genai` (`gemini-3.5-flash-lite` mặc định + fallback sang `gemini-3.5-flash`), kèm bộ quy tắc y khoa dự phòng (`source: "fallback"`) đảm bảo luôn trả về HTTP 200; không kê đơn thuốc, ưu tiên nhắc khám ngay khi có `red_flags`.
   - **Loại bỏ OCR:** Đã gỡ bỏ hoàn toàn chức năng và endpoint quét OCR phiếu xét nghiệm theo yêu cầu kiểm thử của dự án.

3. **Frontend React + Vite (`Frontend/src/`):**
   - **Điều hướng & Thương hiệu (`App.tsx`):** Top Navigation Bar `#0B3B32` gồm 4 tab (`Tổng quan`, `Kiểm tra sức khỏe`, `Lịch sử theo dõi`, `Cẩm nang chăm sóc thận`), drawer mobile `< 1024px`, logo KidneyCare tách nền (`/logo-light.png`, `/logo.png`).
   - **Biểu mẫu lâm sàng 1 trang (`AssessmentWizard.tsx`):** Bố cục 8/4 trực tiếp (không màn intro thừa), live sticky summary card, mobile sticky bar tự ẩn theo `IntersectionObserver`, kiểm tra chuẩn hóa số liệu chặt chẽ.
   - **Màn hình Kết quả & An toàn y khoa (`AssessmentResult.tsx`, `clinicalRedFlags.ts`, `WhatIfSimulator.tsx`):**
     - Hiển thị xác suất giữ **1 chữ số thập phân** chuẩn tiếng Việt (`53,1%`, `84,2%`, `97,8%`) trên thước đo 3D, văn bản kết quả, What-If, lịch sử và chatbot.
     - Cảnh báo Cờ Đỏ (`sc > 4.0`, `bp >= 120`, `bgr >= 300` hoặc `<= 54`, `hemo < 8.0`).
     - Phiếu tóm tắt in A4 / PDF (`@media print`).
   - **Lịch sử xu hướng & Auth UX (`HistoryPanel.tsx`, `AuthModal.tsx`):** Thẻ Delta so sánh lần kiểm tra trước + biểu đồ xu hướng SVG song song (`Nguy cơ & eGFR`); modal xác thực tích hợp password strength meter, confirm password, inline validation và chặn autofill nhầm.
   - **Widget Chatbot nổi (`HealthChatbot.tsx`):** Góc dưới phải màn hình, tự đồng bộ `clinical_context`, hiển thị nguồn phản hồi (`Gemini AI` / `Tư vấn cục bộ`), ẩn khi in A4.

---

## 2. Phiên bản thành phần & Thông số kỹ thuật

- **Python / Backend:** Python `3.13.17` (`.venv`), FastAPI `0.128.2`, Uvicorn `0.38.0`, Pydantic `2.12.5`, `scikit-learn == 1.6.1`, `google-genai >= 1.0.0`, `pymysql >= 1.1.0`, `psycopg2-binary >= 2.9.9`.
- **Mô hình:** `CKD-8-RF-step4-2026` ([ckd_step4_ckd-8_rf.joblib](../Backend/app/model/ckd_step4_ckd-8_rf.joblib)), SHA-256 `500dc9a9f0615ee09cec1e05c1d649511edb61f9771c083da854648f4aaf39b8`, ngưỡng `0.35`, hiệu chỉnh `CalibratedClassifierCV(method='sigmoid', cv=5)`.
- **Frontend:** React `^19.3.1`, React DOM `^19.3.1`, TypeScript `~7.0.2`, Vite `^8.4.0`, Oxlint `^1.94.0`.

---

## 3. Kết quả kiểm thử xác nhận trước bàn giao

| Hạng mục kiểm thử | Kết quả | Chi tiết quan sát được |
| :--- | :---: | :--- |
| Backend `pytest` | **31/31 PASS** | Đã chạy đủ 8 tệp kiểm thử (`test_api.py`, `test_auth.py`, `test_chat.py`, `test_dual_db_and_cors.py`, `test_egfr_and_reset.py`, `test_extensions.py`, `test_manifest.py`, `test_real_model.py`). |
| Frontend Lint (`oxlint src`) | **PASS** | `0 warnings`, `0 errors` trên `42 files`. |
| Frontend Build (`tsc -b && vite build`) | **PASS** | Biên dịch TypeScript + Vite sạch lỗi (`51 modules transformed`). |
| Pipeline Notebook | **PASS** | Thực thi thành công `22/22` cells, khớp SHA-256 trong `manifest.json`. |

---

## 4. Hướng dẫn cấu hình & chạy cục bộ

1. **Cấu hình môi trường:**
   - Sao chép [Backend/.env.example](../Backend/.env.example) thành `Backend/.env` và điền thông tin kết nối DB (MySQL hoặc để trống để dùng SQLite), `JWT_SECRET_KEY`, `GEMINI_API_KEY` (nếu dùng Gemini Chatbot), và SMTP/Google OAuth nếu cần.
   - *(Tùy chọn)* Chuyển dữ liệu từ SQLite sang MySQL bằng `python Backend/migrate_sqlite_to_mysql.py`.
2. **Khởi động nhanh cả Backend & Frontend (Windows PowerShell):**
```powershell
cd d:\CKD_Predict_AI
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```
3. **Chạy kiểm thử độc lập:**
```powershell
# Backend
cd d:\CKD_Predict_AI\Backend
..\.venv\Scripts\python.exe -m pytest -v

# Frontend
cd d:\CKD_Predict_AI\Frontend
npm run lint -- src
npm run build
```

---

## 5. Tài liệu liên quan & Giới hạn Y khoa

- Kiến trúc hệ thống: [ARCHITECTURE.md](./ARCHITECTURE.md)
- Hợp đồng API đầy đủ: [API_INTEGRATION.md](./API_INTEGRATION.md)
- Giới hạn mô hình & lưu ý y khoa: [MODEL_LIMITATIONS.md](./MODEL_LIMITATIONS.md)
- Tiến độ & trạng thái: [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md), [PROJECT_CURRENT_STATUS.md](./PROJECT_CURRENT_STATUS.md)

> **Tuyên bố bắt buộc:** Hệ thống là nguyên mẫu phục vụ nghiên cứu và giáo dục sức khỏe trên tập dữ liệu UCI CKD (`400` mẫu). Sản phẩm **chưa được kiểm định lâm sàng** trên bệnh nhân Việt Nam và **không thay thế** chẩn đoán hoặc chỉ định điều trị của bác sĩ chuyên khoa.
