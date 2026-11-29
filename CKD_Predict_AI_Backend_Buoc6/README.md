# CKD Predict AI — Backend, Bước 6

**Mục đích:** Backend FastAPI nghiên cứu cho mô hình **CKD-8 + Random Forest** đã lưu ở Bước 4 và đánh giá ở Bước 5. Không dùng để chẩn đoán bệnh.

## Điều kiện

- Windows 10/11, VS Code, Python **3.13** 64-bit (mô hình gốc huấn luyện với Python 3.13.18 và scikit-learn 1.6.1).
- Chỉ mở model `.joblib` đi kèm từ nguồn tin cậy; joblib có thể thực thi mã tùy ý khi load tệp không đáng tin.
- Chạy **trong thư mục `CKD_Predict_AI_Backend_Buoc6`**.

## Cài đặt trên Windows PowerShell

> **Lưu ý trong workspace tích hợp hiện tại:** Virtual environment `.venv` dùng chung đang được đặt tại thư mục gốc cha (`..\.venv\Scripts\python.exe`), hoặc bạn có thể chạy script `..\start-local.ps1` ở thư mục gốc. Nếu tự thiết lập độc lập bên trong thư mục Backend, dùng bộ lệnh bên dưới:

```powershell
cd CKD_Predict_AI_Backend_Buoc6
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m scripts.verify_model
python -m pytest -q
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Nếu PowerShell không cho phép `Activate.ps1`, có thể không cần kích hoạt venv, thay `python` bằng `.\.venv\Scripts\python.exe` ở những lệnh sau. **Không cài `scikit-learn` bản mới hơn** vì model được xuất từ bản 1.6.1.

Truy cập: `http://127.0.0.1:8000/docs` (Swagger UI), `http://127.0.0.1:8000/health`.

## Thử POST /predict

Tại `/docs`, mở `POST /predict` → **Try it out**, nhập:

```json
{
  "age": 55,
  "htn": "yes",
  "dm": "no",
  "bp": 80,
  "sc": 1.3,
  "al": 1,
  "bgr": 120,
  "hemo": 12.5
}
```

Kết quả trả về: `predicted_group` (`ckd` hoặc `non_ckd`), `probability_model_ckd` (điểm mô hình, không phải xác suất mắc bệnh đã được xác nhận), `decision_threshold` = 0.35, và thông điệp giải thích dễ hiểu.

### Đầu vào / đơn vị

| Trường | Giải thích | Yêu cầu |
|--|--|--|
| age | Tuổi | năm, 1–110 |
| htn | Đã được chẩn đoán tăng huyết áp? | `yes` hoặc `no` |
| dm | Đã được chẩn đoán tiểu đường? | `yes` hoặc `no` |
| bp | Số đo huyết áp UCI | mmHg; dataset chỉ một trường, chưa chứng minh là huyết áp tâm thu hay tâm trương |
| sc | Creatinine huyết thanh | **mg/dL**; không truyền trực tiếp µmol/L |
| al | Đạm nước tiểu theo thang bán định lượng **UCI 0–5** | Không được tự đổi ACR sang thang này |
| bgr | Đường huyết ngẫu nhiên | **mg/dL**; không truyền trực tiếp mmol/L |
| hemo | Hemoglobin | **g/dL**; không truyền trực tiếp g/L |

Đơn vị khác và giá trị `không biết` không được tự suy đoán. API yêu cầu đủ 8 thông số và trả HTTP **422** nếu thiếu hoặc không hợp lệ. Một số miền giá trị chỉ là rào chắn kỹ thuật rộng, **không phải ngưỡng tham chiếu y tế**. Dataset UCI chưa đủ để thiết kế chuẩn xác biểu mẫu nhập cho người bệnh: cần kiểm tra cụ thể BP và loại xét nghiệm albumin trước khi ra mắt giao diện tự nhập.

## Tính năng / phạm vi Bước 6

- `GET /health`: tình trạng model.
- `POST /predict`: nhận 8 trường, validate, tạo dataframe đúng thứ tự cột, tính xác suất lớp 1, phân loại theo ngưỡng 0.35, trả lời tiếng Việt.
- `GET /docs`: giao diện kiểm tra API sẵn có.
- Test API với predictor giả lập để kiểm chứng hợp đồng API; kiểm tra checksum model độc lập.
- **Chưa** triển khai database, tài khoản, SHAP từng người, xuất PDF, CORS công khai hoặc Frontend (sẽ làm ở các bước tiếp theo).
- Không lưu request, không log thông tin sức khỏe; mặc định chỉ mở tại `127.0.0.1`.

## Lưu ý triển khai

- Không gửi dữ liệu bệnh nhân thật vào bản demo công khai.
- Kiểm tra bảo mật, xác thực, HTTPS, quyền truy cập, lưu trữ và chính sách dữ liệu trước khi triển khai internet.
- Ở Bước 5, CKD-8 đạt 79/80 đúng (50 TP, 29 TN, 1 FP, 0 FN) trên holdout nội bộ. Không phải ngoại kiểm định lâm sàng.
- Ngưỡng 0.35 đã khóa từ Bước 4; không điều chỉnh theo test.
- Cần thiết lập phiên bản khóa cho tất cả thư viện trên môi trường deploy chính thức sau khi chạy xác nhận trên Windows; hiện `requirements.txt` khóa scikit-learn và các thành phần API trọng yếu, còn numpy/scipy/joblib/pandas dùng dải tương thích.

## Cấu trúc

```text
app/
  main.py           API routes
  schemas.py        validation
  core.py           model loading, inference
  model/
    ckd_step4_ckd-8_rf.joblib
    manifest.json   SHA256, feature order, sklearn version
scripts/
  verify_model.py
 tests/
  test_api.py
  test_manifest.py
```
