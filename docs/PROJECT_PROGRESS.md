# CKD Predict AI (KidneyCare) – Theo dõi tiến độ phát triển

- **Cập nhật lần cuối:** 2026-12-04
- **Workspace:** `d:\CKD_Predict_AI`
- **Backend:** `d:\CKD_Predict_AI\Backend` (FastAPI `0.128.2`, Python `3.13.17`, `.venv` chung ở root, `CKD-8-RF-step4-2026` đã hiệu chỉnh Platt Scaling, threshold `0.35`, MySQL/PostgreSQL/SQLite, Google Gemini Chatbot)
- **Frontend:** `d:\CKD_Predict_AI\Frontend` (React `19.3.1` + TypeScript `7.0.2` + Vite `8.4.0`, Top Header `#0B3B32`, Biểu mẫu 1 trang 8/4, A4 Print, History SVG Charts, Floating Chatbot)
- **ML Training:** `d:\CKD_Predict_AI\ml_training\CKD_Predict_AI_Full_Pipeline.ipynb` (`22` cells, kernel `.venv`)

---

## Tổng quan các giai đoạn

| Giai đoạn | Mô tả | Trạng thái | Kết quả tóm tắt |
| :--- | :--- | :---: | :--- |
| **Giai đoạn 1–3 (Bước 7.1–7.5)** | Hoàn thiện UI ban đầu, giải quyết `E08`/`E09` (`wizardState.ts`), tích hợp FastAPI (`/health`, `/predict`) và màn hình `AssessmentResult.tsx` | `DONE` | `validation.test.mjs` (11/11), `wizardState.test.mjs` (6/6), `ckdApi.test.mjs` (6/6), Acceptance 60/60 PASS |
| **Giai đoạn 4 (Bước 7.6)** | System E2E Testing trên Backend thật (`TC-A/B/C`), kiểm thử chịu lỗi mạng, `npm audit` | `DONE` | E2E & resilience tests PASS; `npm audit` 0 vulnerabilities |
| **Giai đoạn 5–7 (Bước 7.7)** | Audit ban đầu ([FINAL_REVIEW_77.md](./FINAL_REVIEW_77.md)), chuẩn hóa tài liệu bàn giao và sửa link tuyệt đối | `DONE` | Đã hoàn thiện audit `AUD-01..08` và chuẩn hóa đường dẫn tương đối trong tài liệu |
| **Giai đoạn 8.1 — Database, Auth & eGFR** | Nâng cấp `history_db.py` đa nền tảng (MySQL / PostgreSQL / SQLite), script `migrate_sqlite_to_mysql.py`, Auth JWT + Google OAuth + SMTP OTP 6 số, eGFR CKD-EPI 2021, XAI Saabas & What-If Simulator | `DONE` | 4 bảng DB (`users`, `user_sessions`, `assessment_history`, `password_resets`); Quick Screening + Sâu + eGFR G1–G5 + What-If hoạt động đồng bộ |
| **Giai đoạn 8.2 — Master Notebook & Dọn dẹp hệ thống** | Hợp nhất pipeline ML thành [CKD_Predict_AI_Full_Pipeline.ipynb](../ml_training/CKD_Predict_AI_Full_Pipeline.ipynb), chuẩn hóa cấu trúc `d:\CKD_Predict_AI` (`Backend/`, `Frontend/`, `ml_training/`, `docs/`), loại bỏ hoàn toàn tính năng quét OCR theo yêu cầu | `DONE` | Master Notebook 22 cells chạy sạch; không còn `ocr_lab.py` hay `/api/ocr-lab-report`; mã nguồn & `.gitignore` gọn sạch |
| **Giai đoạn 8.3 — Tái thiết kế UI/UX Digital Health & Safety** | Chuyển sang Top Navigation Bar `#0B3B32`, Biểu mẫu 1 trang bố cục 8/4 kèm sticky summary, đồng bộ logo tách nền, nâng cấp `AuthModal` (password strength, confirm password, inline validation), thêm Cảnh báo Cờ Đỏ lâm sàng, Phiếu in A4 `@media print` & Biểu đồ xu hướng lịch sử | `DONE` | Mobile responsive `< 1024px`, thanh nộp sticky tự ẩn qua `IntersectionObserver`, Delta cards & biểu đồ SVG song song (`Nguy cơ & eGFR`) |
| **Giai đoạn 8.4 — Trợ lý AI Chatbot (`google-genai`)** | Tích hợp `POST /api/chat` (`Backend/app/routers/chat.py`) với SDK `google-genai` (`gemini-3.5-flash-lite` + fallback `gemini-3.5-flash` + Rule-Based Fallback) và widget `HealthChatbot.tsx` nhận `clinical_context` | `DONE` | Trả lời theo ngữ cảnh 8 chỉ số, eGFR & `red_flags`; không kê đơn; luôn HTTP 200 ngay cả khi offline/hết quota |
| **Giai đoạn 8.5 — Hiệu chỉnh xác suất & 1 chữ số thập phân** | Hiệu chỉnh `RandomForestClassifier(min_samples_leaf=4)` bằng `CalibratedClassifierCV(method="sigmoid", cv=5)`, kẹp biên `[0.015, 0.985]` ở Backend, hiển thị 1 chữ số thập phân ở Frontend (`84,2%`), cập nhật `docs/*.md` | `DONE` | Holdout (`n=80`): Accuracy `0.9875`, F1 `0.9901`, ROC-AUC `0.9980`, Brier `0.0147`; SHA-256 `500dc9...f39b8`; `pytest` `31/31 PASS`, `oxlint` 0 lỗi, `vite build` PASS |

---

## Quyết định kỹ thuật cốt lõi

1. **Hiệu chỉnh & kẹp biên xác suất lâm sàng:** Dùng `min_samples_leaf=4` kết hợp Platt Scaling (`CalibratedClassifierCV(method="sigmoid", cv=5)`) và kẹp biên `[0.015, 0.985]` trong `Backend/app/core.py` để tránh kết quả cứng `0%` / `100%`, đồng thời giữ **1 chữ số thập phân** trên toàn giao diện (`VolumetricRiskDial3D`, `AssessmentResult`, `WhatIfSimulator`, `HistoryPanel`, `HealthChatbot`).
2. **XAI Saabas nhất quán sau hiệu chỉnh:** `Predictor.explain` tính đóng góp cây trên toàn bộ các fold estimator nền của `CalibratedClassifierCV` và căn chỉnh đơn điệu theo xác suất đã hiệu chỉnh + kẹp biên.
3. **Đa nền tảng DB & An toàn dữ liệu:** Hỗ trợ đồng thời MySQL (ưu tiên khi có `DB_PASSWORD` thật), PostgreSQL (`DATABASE_URL`), và SQLite fallback; dữ liệu y tế của người dùng đã đăng nhập tách biệt theo `user_id`, còn khách vãng lai không bị ép đăng nhập.
4. **Chatbot 2 tầng không gián đoạn:** `google-genai` dùng cache client thread-safe và fallback tự động giữa các model Gemini; mọi sự cố mạng/quota tự động rơi về bộ quy tắc y khoa dự phòng tiếng Việt.
5. **Loại bỏ OCR theo quyết định kiểm thử:** Toàn bộ module và UI liên quan quét OCR phiếu xét nghiệm đã được gỡ bỏ sạch để đảm bảo tính tin cậy của dữ liệu nhập trực tiếp và giảm phụ thuộc ngoại vi.
