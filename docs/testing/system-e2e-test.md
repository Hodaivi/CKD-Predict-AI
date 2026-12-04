# CKD Predict AI – Báo cáo kiểm thử toàn hệ thống (System E2E Test – Bước 7.6)

> **Ghi chú lịch sử (Cập nhật 2026-12-04):** Đây là biên bản E2E gốc mốc **2026-11-29** trước khi mô hình được hiệu chỉnh xác suất Platt Scaling (`min_samples_leaf=4` + `CalibratedClassifierCV`) và kẹp biên lâm sàng `[0.015, 0.985]`. Vì vậy các giá trị thô cũ `0` và `1` trong bảng `TC-A`/`TC-C` dưới đây thuộc phiên bản trước hiệu chỉnh; ở phiên bản hiện tại xác suất luôn nằm trong `[0.015, 0.985]` và hiển thị 1 chữ số thập phân. Xem hiện trạng tại [MODEL_LIMITATIONS.md](../MODEL_LIMITATIONS.md) và [PROJECT_CURRENT_STATUS.md](../PROJECT_CURRENT_STATUS.md).

- **Ngày kiểm thử:** 2026-11-29
- **Luồng kiểm thử đầy đủ:** `React Homepage → AssessmentWizard (useReducer) → Validation → AssessmentReview → apiClient/ckdApi → FastAPI (/predict) → Predictor → CKD-8 Random Forest (.joblib) → Runtime Response Validation → AssessmentResult`
- **Phạm vi dữ liệu:** Chỉ sử dụng 3 bộ dữ liệu giả lập `TC-A`, `TC-B`, `TC-C` (không dùng dữ liệu bệnh nhân thật).

---

## 1. Đối chiếu End-to-End Frontend ↔ Backend thật

| Bộ dữ liệu | Payload chuẩn hóa Frontend gửi | Phản hồi trực tiếp FastAPI | Kết quả hiển thị trên Frontend | Trạng thái |
| :--- | :--- | :--- | :--- | :---: |
| **TC-A** | `{"age":25,"htn":"no","dm":"no","bp":75,"sc":0.9,"al":0,"bgr":95,"hemo":14.5}` *(sau khi sửa `age` trực tiếp từ 26 → 25)* | `200 OK`, `predicted_group: "non_ckd"`, `probability_model_ckd: 0`, `decision_threshold: 0.35`, `model_version: "CKD-8-RF-step4-2026"` | Badge `Nhóm phân loại mô hình: Nhóm non-CKD`, điểm `0`, ngưỡng `0,35`, `25 năm`, `0,9 mg/dL`, `Mức 0`, cảnh báo không khẳng định khỏe mạnh | **PASS** |
| **TC-B** | `{"age":62,"htn":"yes","dm":"no","bp":80,"sc":1.3,"al":0,"bgr":115,"hemo":13.5}` *(nhập gốc `sc='1,300'`, `al='0'`)* | `200 OK`, `predicted_group: "ckd"`, `probability_model_ckd: 0.925`, `decision_threshold: 0.35`, `model_version: "CKD-8-RF-step4-2026"` | Badge `Nhóm phân loại mô hình: Nhóm CKD (cần đánh giá thêm)`, điểm `0,925`, ngưỡng `0,35`, `1,3 mg/dL`, `Mức 0`, cảnh báo không chẩn đoán bệnh | **PASS** |
| **TC-C** | `{"age":70,"htn":"yes","dm":"yes","bp":95,"sc":2.5,"al":3,"bgr":180,"hemo":10.2}` | `200 OK`, `predicted_group: "ckd"`, `probability_model_ckd: 1`, `decision_threshold: 0.35`, `model_version: "CKD-8-RF-step4-2026"` | Badge `Nhóm phân loại mô hình: Nhóm CKD (cần đánh giá thêm)`, điểm `1`, ngưỡng `0,35`, `70 năm`, `Mức 3` | **PASS** |

---

## 2. Responsive, Accessibility, Focus & Lifecycle trên màn hình kết quả

| Hạng mục kiểm thử | Kết quả | Chi tiết đo thực tế trên Playwright |
| :--- | :---: | :--- |
| Focus khi vào màn hình kết quả | **PASS** | `document.activeElement.id === 'result-heading'` (`resultFocusOnHeading: true`). |
| Viewports `1440×900`, `1024×768`, `768×1024`, `390×844`, `320×568` | **PASS** | Cả 5 viewport đều `scrollWidth <= innerWidth` (`noOverflow: true`) và nút thao tác `height >= 44px` (`tapOk: true`). |
| Zoom `200%` (`1280×800`) | **PASS** | `resultZoom200: true`, vùng bấm `#result-home-btn` và `#result-restart-btn` đạt `>= 44px`. |
| `Đánh giá lại` (Cancel dialog & Confirm dialog) | **PASS** | Hủy dialog giữ nguyên kết quả (`cancelRestartKeptResult: true`); xác nhận xóa sạch kết quả và đưa về câu 1 rỗng (`restartedEmpty: true`). |
| `Quay về trang chủ` từ kết quả | **PASS** | Xác nhận dialog xóa dữ liệu, quay về Homepage và khôi phục focus về CTA Hero (`exitFromResultRestoredHeroFocus: true`). |
| `prefers-reduced-motion: reduce` | **PASS** | `.hero-content` có `animationDuration: "0s"`, CSS vô hiệu hóa animation spinner & progress bar. |
| Quyền riêng tư & `reload()` | **PASS** | `localStorage: 0`, `sessionStorage: 0`, `IndexedDB: 0`, `location.search: ""`, 0 request ngoài, 0 log dữ liệu sức khỏe, reload xóa sạch state (`reloadClearsResult: true`). |

---

## 3. Ảnh chụp kiểm chứng System E2E (`ckd-predict-frontend/.playwright-cli/final-system/`)

1. [home-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/home-desktop-1440.png)
2. [home-mobile-390.png](../../ckd-predict-frontend/.playwright-cli/final-system/home-mobile-390.png)
3. [wizard-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/wizard-desktop-1440.png)
4. [wizard-mobile-390.png](../../ckd-predict-frontend/.playwright-cli/final-system/wizard-mobile-390.png)
5. [review-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/review-desktop-1440.png)
6. [loading-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/loading-desktop-1440.png)
7. [api-error-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/api-error-desktop-1440.png)
8. [result-non-ckd-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/result-non-ckd-desktop-1440.png)
9. [result-non-ckd-mobile-390.png](../../ckd-predict-frontend/.playwright-cli/final-system/result-non-ckd-mobile-390.png)
10. [result-ckd-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/result-ckd-desktop-1440.png)
11. [result-ckd-mobile-390.png](../../ckd-predict-frontend/.playwright-cli/final-system/result-ckd-mobile-390.png)
12. [exit-modal-1440.png](../../ckd-predict-frontend/.playwright-cli/final-system/exit-modal-1440.png)
