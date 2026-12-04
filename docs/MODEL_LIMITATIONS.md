# CKD Predict AI (KidneyCare) – Giới hạn mô hình và Lưu ý Y khoa

- **Cập nhật lần cuối:** 2026-12-04
- **Nguồn đối chiếu:** [Backend/app/model/manifest.json](../Backend/app/model/manifest.json), [Backend/app/core.py](../Backend/app/core.py), [ml_training/CKD_Predict_AI_Full_Pipeline.ipynb](../ml_training/CKD_Predict_AI_Full_Pipeline.ipynb), [Frontend/src/utils/clinicalRedFlags.ts](../Frontend/src/utils/clinicalRedFlags.ts).

---

## 1. Thông số mô hình đã khóa và hiệu chỉnh

- **Mã phiên bản:** `CKD-8-RF-step4-2026`
- **Tệp artifact:** [Backend/app/model/ckd_step4_ckd-8_rf.joblib](../Backend/app/model/ckd_step4_ckd-8_rf.joblib)
- **SHA-256 hiện tại:** `500dc9a9f0615ee09cec1e05c1d649511edb61f9771c083da854648f4aaf39b8`
- **Phiên bản thư viện:** `scikit-learn == 1.6.1` (khóa chặt khi khởi động tại `Predictor.__init__`)
- **Kiến trúc & Hiệu chỉnh xác suất:**
  - Bộ phân lớp nền: `RandomForestClassifier(n_estimators=120, min_samples_leaf=4, n_jobs=1, random_state=42)` (tham số `min_samples_leaf=4` giúp tránh các nút lá thuần nhất 100% quá sớm trên các ca ranh giới).
  - Hiệu chỉnh xác suất: `CalibratedClassifierCV(estimator=rf_ckd8, method="sigmoid", cv=5)` (Platt Scaling).
  - Kẹp biên lâm sàng ở Backend (`Backend/app/core.py`): `[0.015, 0.985]` (`PROB_CLIP_MIN = 0.015`, `PROB_CLIP_MAX = 0.985`) — hiển thị từ `1,5%` đến `98,5%`, tránh tuyệt đối hóa `0%` hoặc `100%`.
- **Ngưỡng quyết định (Decision Threshold):** `0.35` (`THRESHOLD = 0.35`, ưu tiên giảm bỏ sót ca có nguy cơ).
- **8 đặc trưng đầu vào bắt buộc:** `["age", "htn", "dm", "bp", "sc", "al", "bgr", "hemo"]` (trường `gender` chỉ dùng tính eGFR, không đưa vào mô hình ML).
- **Tập dữ liệu huấn luyện:** `UCI CKD 400 rows / 320 train / 80 test` (theo `manifest.json`).
- **Kết quả đánh giá trên tập holdout (`n = 80`, ngưỡng `0.35`) sau hiệu chỉnh:**
  - **Accuracy:** `0.9875` (`79/80`, Confusion Matrix: `50 TP, 29 TN, 1 FP, 0 FN`)
  - **F1-Score:** `0.9901`
  - **ROC-AUC:** `0.9980`
  - **Brier Score:** `0.0147`

---

## 2. Giới hạn dữ liệu UCI CKD và Đặc tính phân phối xác suất

1. **Độ nhạy cao trên tập dữ liệu UCI CKD (vì sao các ca "nguy cơ trung bình" thực tế vẫn có điểm cao):**
   - Bộ dữ liệu gốc UCI CKD gồm 400 mẫu với 250 ca CKD thực thể nặng (`~62.5%`) và 150 ca non-CKD rất khỏe mạnh; gần như không có "vùng xám tiền lâm sàng" dày đặc như ngoài cộng đồng.
   - Trong không gian cây quyết định của UCI CKD, các ngưỡng tách chính nằm quanh `hemo < 13.0 g/dL`, `sc > 1.2 mg/dL`, `al >= 1`, `htn = yes`, `dm = yes`. Do đó, nếu một hồ sơ có đồng thời `sc >= 1.25–1.3 mg/dL` và `hemo <= 12.5 g/dL` (nhất là ở nữ giới có ngưỡng hemoglobin sinh lý bình thường `12.0–15.5 g/dL`), mô hình vẫn có thể xếp xác suất khá cao (`~80%–94%`).
   - Trên giao diện Frontend, xác suất được giữ **1 chữ số thập phân** (`53,1%`, `84,2%`, `97,8%`) để phản ánh đúng mức chuyển dịch mượt khi chạy What-If thay vì làm tròn số nguyên gây nhảy bậc.
2. **Huyết áp (`bp`, đơn vị `mmHg`):**
   - UCI CKD (ID 336) chỉ ghi một trường số `bp` (thường tương ứng huyết áp tâm trương trong ngữ cảnh bộ dữ liệu) và không hỗ trợ định dạng `120/80`.
   - Hệ thống từ chối chuỗi `120/80` và hướng dẫn người dùng đối chiếu đúng cột đo trước khi gửi.
3. **Albumin nước tiểu (`al`, thang `0–5`):**
   - Dùng thang bán định lượng `0–5` (`Mức 0` đến `Mức 5`) của que nhúng nước tiểu trong UCI CKD; **không phải** tỷ số `ACR` (mg/g) hay nồng độ định lượng mg/L.
   - Không tự quy đổi từ đơn vị khác sang thang `0–5`; `al = 0` luôn được bảo toàn hợp lệ.
4. **Không tự động quy đổi đơn vị xét nghiệm (`sc`, `bgr`, `hemo`):**
   - `sc`: bắt buộc `mg/dL` (không nhập `µmol/L`).
   - `bgr`: bắt buộc `mg/dL` (không nhập `mmol/L`).
   - `hemo`: bắt buộc `g/dL` (không nhập `g/L`).
5. **Giới hạn kỹ thuật vs. Khoảng bình thường y tế:**
   - Biên Pydantic (`age: 1–110`, `bp: 30–250`, `sc: 0.1–100`, `bgr: 10–800`, `hemo: 1–25`) chỉ là rào chắn chống lỗi nhập liệu kỹ thuật, **không phải** khoảng sinh lý bình thường.

---

## 3. Giới hạn diễn giải các thành phần bổ trợ

1. **Nhóm `ckd` / `non_ckd` và xác suất ước tính:**
   - Dù đã được hiệu chỉnh bằng Platt Scaling trên dữ liệu UCI CKD và kẹp biên `[1,5%, 98,5%]`, xác suất này chỉ phản ánh mức tương đồng với mẫu nghiên cứu 400 dòng UCI CKD, **không** phải chẩn đoán xác định bệnh và không thay thế thăm khám chuyên khoa Thận – Tiết niệu.
2. **Giải thích XAI cục bộ (Tree-Path Saabas):**
   - Tính bằng trung bình đóng góp đường đi cây quyết định (`tree_path_saabas`) trên các estimator nền của `CalibratedClassifierCV` và căn chỉnh đơn điệu về xác suất đã hiệu chỉnh + kẹp biên. Saabas giải thích **cách mô hình cân nhắc 8 biến cho hồ sơ cụ thể đó**, không chứng minh quan hệ nhân quả sinh học.
3. **eGFR (CKD-EPI 2021) & Phân độ KDIGO G1–G5:**
   - Công thức `calculate_egfr_ckd_epi_2021` chỉ kích hoạt khi có giới tính sinh học (`male`/`female`) và Creatinine (`sc`), áp dụng cho người trưởng thành ở trạng thái thận ổn định; không áp dụng cho tổn thương thận cấp (AKI), phụ nữ mang thai hoặc người có khối cơ bất thường.
4. **Cảnh báo Cờ Đỏ lâm sàng (`evaluateClinicalRedFlags`):**
   - Quy tắc ngưỡng cấp cứu (`sc > 4.0`, `bp >= 120`, `bgr >= 300` hoặc `<= 54`, `hemo < 8.0`) chỉ là cảnh báo an toàn tham khảo; người dùng vẫn phải đi khám ngay khi có triệu chứng thực tế dù không kích hoạt cờ đỏ.
5. **Sàng lọc nhanh (`POST /predict/quick-screening`) & Trợ lý AI Chatbot (`POST /api/chat`):**
   - Sàng lọc nhanh dùng điểm quy tắc triệu chứng (không dùng ML).
   - Chatbot AI (Google Gemini hoặc Rule-Based Fallback) chỉ giải thích giáo dục sức khỏe và nhắc khám chuyên khoa; **tuyệt đối không kê đơn thuốc hoặc thay thế bác sĩ**.
6. **Phạm vi sử dụng:** Hệ thống là sản phẩm nghiên cứu học thuật trên tập UCI CKD (chưa thực hiện thử nghiệm lâm sàng đa trung tâm trên bệnh nhân Việt Nam), không dùng thay thế thiết bị y tế hay quyết định điều trị độc lập.
