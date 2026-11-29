# CKD Predict AI – Theo dõi tiến độ phát triển (Autonomous Development)

- **Cập nhật lần cuối:** 2026-11-29
- **Workspace:** `d:\CKD_Predict_AI_Backend_Buoc6`
- **Backend:** `d:\CKD_Predict_AI_Backend_Buoc6\CKD_Predict_AI_Backend_Buoc6` (FastAPI + CKD-8 Random Forest `CKD-8-RF-step4-2026`, threshold `0.35`, Python `3.13.17`, venv `.venv`)
- **Frontend:** `d:\CKD_Predict_AI_Backend_Buoc6\ckd-predict-frontend` (React `19.3.1` + TypeScript `7.0.2` + Vite `8.4.0`, Design System Editorial Clinical Calm)

## Tổng quan các giai đoạn

| Giai đoạn | Mô tả | Trạng thái | Kết quả tóm tắt |
| :--- | :--- | :---: | :--- |
| **Giai đoạn 1** | Hoàn tất Bước 7.3.6 — Giải quyết `E08` & `E09` vòng đời `preparedPayload` | `DONE` | `wizardState.ts` + `tests/wizardState.test.mjs` (6/6 PASS); 60/60 Acceptance PASS |
| **Giai đoạn 2** | Bước 7.4 — Tích hợp FastAPI Backend (`/health`, `/predict`, validation runtime, AbortController) | `DONE` | `api.ts`, `apiClient.ts`, `ckdApi.ts`, `.env.example`, `tests/ckdApi.test.mjs` (6/6 PASS), `/health` OK |
| **Giai đoạn 3** | Bước 7.5 — Thiết kế & xây dựng màn hình kết quả AI (`AssessmentResult.tsx`) | `DONE` | `AssessmentResult.tsx` + `AssessmentResult.css` đạt WCAG, không dùng màu chẩn đoán đỏ/xanh lá |
| **Giai đoạn 4** | Bước 7.6 — Final System Testing, Security & Code Quality Audit | `DONE` | Backend pytest `11/11 PASS`, Real-Backend E2E `TC-A/B/C` PASS, Resilience tests PASS, Hồi quy Wizard PASS, `npm audit --omit=dev` 0 lỗ hổng |
| **Giai đoạn 5–6** | Tài liệu bàn giao, script khởi động `start-local.ps1` và `FINAL_HANDOVER_REPORT.md` | `DONE` | Đã hoàn thiện toàn bộ tài liệu, `start-local.ps1` (`PS1_PARSE_ERRORS=0`) và `FINAL_HANDOVER_REPORT.md` |
| **Giai đoạn 7.7** | Final Review (`AUD-01..08`), `NEXT-01` chuẩn hóa tài liệu & vận hành kiểm thử | `IN_PROGRESS` | Đã hoàn thành Audit (`FINAL_REVIEW_77.md`, `PROJECT_CURRENT_STATUS.md`) và `NEXT-01`; đang bật server cho người dùng kiểm thử trước khi `7.7.4` đóng gói & `7.7.5` bảo vệ |

## Quyết định kỹ thuật quan trọng
1. **Kiểm thử state/lifecycle không làm lộ production state:** Tách logic state và transitions của `AssessmentWizard` sang pure reducer trong `src/utils/wizardState.ts` để `node tests/wizardState.test.mjs` kiểm chứng trực tiếp `preparedPayload === null` cho `E08`/`E09` và stale-response race condition mà không thêm `window` globals hay test-only hooks vào mã production.
2. **Bảo toàn hợp đồng Backend & CORS:** Backend FastAPI giữ nguyên hoàn toàn (threshold `0.35`, 8 đặc trưng, `CKDInput` `extra="forbid"`, CORS cho phép `GET`, `POST` với `Content-Type`). Frontend không gửi header tùy biến ngoài `Content-Type`.
3. **Quyền riêng tư:** Toàn bộ dữ liệu nhập và kết quả phân tích chỉ tồn tại trong bộ nhớ RAM phiên React; tuyệt đối không lưu `localStorage`, `sessionStorage`, `IndexedDB`, URL query hay log giá trị sức khỏe.
