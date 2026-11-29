# CKD Predict AI – Giới hạn mô hình và Lưu ý Y khoa

Tài liệu này tổng hợp các giới hạn đã được xác minh trực tiếp từ mã nguồn Backend, `manifest.json` và tài liệu huấn luyện gốc tại `CKD_Predict_AI_Backend_Buoc6/`.

---

## 1. Thông số mô hình đã khóa

- **Mã phiên bản:** `CKD-8-RF-step4-2026`
- **Tệp artifact:** `CKD_Predict_AI_Backend_Buoc6/app/model/ckd_step4_ckd-8_rf.joblib`
- **SHA-256:** `661157574579e48c22f0a8f005b953697e947c8c7e2fd45a64e6a6be0c741fa4`
- **Phiên bản thư viện:** `scikit-learn == 1.6.1`
- **Ngưỡng quyết định (Decision Threshold):** `0.35` (cố định từ Bước 4, không điều chỉnh trên Frontend hay theo test)
- **8 đặc trưng bắt buộc:** `age`, `htn`, `dm`, `bp`, `sc`, `al`, `bgr`, `hemo`
- **Tập dữ liệu huấn luyện (theo `manifest.json`):** `UCI CKD 400 rows / 320 train / 80 test`
- **Kết quả kiểm thử nội bộ Bước 5 (theo `CKD_Predict_AI_Backend_Buoc6/README.md`):** `79/80 đúng (50 TP, 29 TN, 1 FP, 0 FN)` trên holdout nội bộ.

---

## 2. Giới hạn dữ liệu UCI CKD và Chính sách nhập liệu

1. **Huyết áp (`bp`, đơn vị `mmHg`):**
   - Dữ liệu UCI CKD (ID 336) chỉ có một trường số `bp` và không nêu rõ đó là huyết áp tâm thu hay tâm trương.
   - Hệ thống từ chối định dạng hai số (`120/80`) và yêu cầu người dùng đánh dấu xác nhận dữ liệu giả lập hoặc giá trị đã xác minh tương thích UCI.
2. **Albumin nước tiểu (`al`, thang `0–5`):**
   - Sử dụng thang bán định lượng `0–5` (`Mức 0` đến `Mức 5`) của UCI CKD; không phải tỷ số `ACR` hay đơn vị `mg/L`.
   - Tuyệt đối không tự quy đổi giá trị xét nghiệm ngoài sang thang `0–5`; `al = 0` là giá trị hợp lệ và luôn được bảo toàn.
3. **Không tự động quy đổi đơn vị xét nghiệm (`sc`, `bgr`, `hemo`):**
   - `sc`: bắt buộc `mg/dL` (không nhập trực tiếp `µmol/L`).
   - `bgr`: bắt buộc `mg/dL` (không nhập trực tiếp `mmol/L`).
   - `hemo`: bắt buộc `g/dL` (không nhập trực tiếp `g/L`).
   - Nếu phiếu xét nghiệm dùng hệ đơn vị khác, hướng dẫn khuyến nghị dừng lại (`Tôi không biết`) và hỏi nhân viên y tế thay vì tự tính toán hoặc đoán số.
4. **Giới hạn kỹ thuật vs. Khoảng bình thường y tế:**
   - Các biên kiểm tra trên schema Pydantic (`age: 1–110`, `bp: 30–250`, `sc: 0.1–100`, `bgr: 10–800`, `hemo: 1–25`) chỉ là rào chắn dữ liệu đầu vào kỹ thuật, **không phải** khoảng tham chiếu bình thường về mặt y khoa.

---

## 3. Giới hạn diễn giải kết quả AI

- **Điểm `probability_model_ckd`** là điểm xác suất đầu ra thô do Random Forest tính trên dữ liệu UCI CKD, **chưa được hiệu chuẩn và chưa được kiểm định lâm sàng như xác suất mắc bệnh thực tế của cá nhân**.
- **Nhóm `ckd` / `non_ckd`** chỉ phản ánh phân loại theo ngưỡng kỹ thuật `0.35`:
  - `ckd` **không** khẳng định người dùng chắc chắn mắc bệnh thận mạn.
  - `non_ckd` **không** đảm bảo người dùng hoàn toàn khỏe mạnh.
- Giao diện kết quả **không** tự sinh thêm giải thích SHAP từng cá nhân, feature importance cá thể hóa, phân giai đoạn bệnh (Stage 1–5) hay khuyến nghị dùng thuốc/điều trị.
- Hệ thống **chưa được kiểm định lâm sàng** và **không được phép** sử dụng làm công cụ chẩn đoán hay triển khai công khai cho bệnh nhân thật khi chưa có phê duyệt và kiểm định y tế phù hợp.
