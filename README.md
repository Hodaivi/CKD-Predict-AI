# KidneyCare – Ứng dụng Machine Learning hỗ trợ đánh giá nguy cơ bệnh thận mạn tính (CKD)

> **Lưu ý phạm vi nghiên cứu:** Đây là nguyên mẫu phục vụ **nghiên cứu và giáo dục**, **chưa được kiểm định lâm sàng**, không thay thế bác sĩ và không dùng để tự chẩn đoán hay tự điều trị bệnh.

---

## 1. Giới thiệu tổng quan

**KidneyCare (CKD Predict AI)** là ứng dụng web Full-stack bằng tiếng Việt đời thường, giúp người dùng phổ thông dễ dàng theo dõi sức khỏe thận thông qua hai luồng đánh giá và các công cụ trực quan:

- **Kiểm tra nhanh qua triệu chứng:** Bảng sàng lọc 7 câu hỏi đơn giản theo quy tắc tham khảo (không dùng mô hình ML) cho người chưa có phiếu xét nghiệm.
- **Phân tích chi tiết qua 8 chỉ số:** Suy luận trên mô hình **Random Forest (CKD-8)** kèm ngưỡng phân loại cố định `0.35`, hiển thị **Giải thích chỉ số ảnh hưởng chính (Tree-Path Saabas)** bằng tiếng Việt dễ hiểu.
- **Tính độ lọc cầu thận ước tính (`eGFR`):** Áp dụng công thức **CKD-EPI 2021** (không phân biệt chủng tộc) từ Creatinine máu, tuổi và giới tính sinh học (`Nam` / `Nữ`, tách biệt hoàn toàn khỏi 8 đặc trưng của mô hình ML), phân tầng `G1` → `G5`.
- **Trình mô phỏng tương tác ("What-If Simulator"):** Cho phép kéo thanh trượt điều chỉnh huyết áp, đường huyết, Creatinine, Hemoglobin để xem mức nguy cơ và `eGFR` thay đổi ra sao mà không làm thay đổi kết quả gốc.
- **Xác thực & Lịch sử theo dõi riêng tư:** Đăng nhập / Đăng ký bằng Email, Google Identity Services (OAuth thật), Quên mật khẩu nhận mã OTP 6 chữ số qua Gmail SMTP, và lưu trữ lịch sử opt-in phân quyền theo từng tài khoản (hỗ trợ **MySQL** ở local/VPS, **PostgreSQL** trên Cloud và **SQLite** fallback/kiểm thử).

---

## 2. Công nghệ sử dụng

| Thành phần | Công nghệ chính |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Spatial 3D CSS, Google Identity Services (GIS) |
| **Backend API** | Python 3.11 / 3.13, FastAPI, Uvicorn, Pydantic |
| **Machine Learning** | `scikit-learn == 1.6.1`, `joblib`, `pandas`, `numpy` (mô hình `ckd_step4_ckd-8_rf.joblib`), Master Notebook (`xgboost`, `shap`, `matplotlib`, `seaborn`) |
| **Cơ sở dữ liệu** | Multi-DB: **MySQL** (`pymysql` + `cryptography`), **PostgreSQL** (`psycopg2-binary` qua `DATABASE_URL`), **SQLite** cục bộ/kiểm thử |
| **Bảo mật & Email** | PBKDF2-HMAC-SHA256, HS256 JWT, Gmail TLS SMTP (HTML OTP + băm SHA-256 + cooldown 60s) |
| **Đóng gói & Kiểm thử** | Docker (`Dockerfile`), `pytest`, Node test runner (`.mjs`), Oxlint |

---

## 3. Cấu trúc thư mục

```text
CKD_Predict_AI/
├── .gitignore                          # Chặn .env, .venv, node_modules, dist, *.sqlite3, *.log; giữ file mô hình .joblib
├── README.md                           # Tài liệu hướng dẫn dự án (file này)
├── start-local.ps1                     # Script khởi động nhanh cả Backend và Frontend trên Windows
├── docs/                               # Tài liệu kiến trúc, API, giới hạn mô hình & báo cáo nghiệm thu
├── Backend/                            # Backend FastAPI + Machine Learning
│   ├── app/
│   │   ├── main.py                     # Khởi tạo FastAPI, CORS (ALLOWED_ORIGINS) và các API endpoints
│   │   ├── core.py                     # Nạp mô hình CKD-8 Random Forest & giải thích Tree-Path Saabas
│   │   ├── egfr.py                     # Tính chỉ số eGFR theo công thức CKD-EPI 2021
│   │   ├── quick_screening.py          # Logic sàng lọc nhanh dựa trên triệu chứng
│   │   ├── auth.py                     # Xác thực JWT, Google tokeninfo, OTP hash & Gmail SMTP
│   │   ├── history_db.py               # Tầng Multi-DB (MySQL, PostgreSQL & SQLite) + tự động khởi tạo schema
│   │   ├── schemas.py                  # Pydantic input/output schemas
│   │   └── model/
│   │       ├── ckd_step4_ckd-8_rf.joblib   # File mô hình đã huấn luyện (được giữ lại trong Git)
│   │       └── manifest.json           # Checksum SHA-256, features & ngưỡng 0.35
│   ├── scripts/
│   │   └── verify_model.py             # Script kiểm nhanh suy luận của mô hình CKD-8
│   ├── tests/                          # Bộ kiểm thử pytest (conftest cách ly SQLite tạm, API, Auth, Multi-DB, eGFR, ML)
│   ├── migrate_sqlite_to_mysql.py      # Script di chuyển dữ liệu từ SQLite sang MySQL bằng INSERT IGNORE
│   ├── .env.example                    # Mẫu cấu hình biến môi trường Backend
│   ├── .dockerignore
│   ├── Dockerfile                      # Đóng gói chạy Hugging Face Spaces / Render ($PORT)
│   └── requirements.txt
├── Frontend/                           # Frontend React + TypeScript + Vite
│   ├── public/                         # Biểu tượng ứng dụng (favicon.svg)
│   ├── src/                            # Giao diện Editorial Clinical Calm, Spatial 3D, Wizard 8 bước, What-If, eGFR, Lịch sử
│   ├── tests/                          # Kiểm thử validation, wizardState và API client (.test.mjs)
│   ├── .env.example                    # Mẫu cấu hình biến môi trường Frontend
│   ├── index.html
│   └── package.json
└── ml_training/                        # Quy trình nghiên cứu & huấn luyện mô hình ML
    ├── CKD_Predict_AI_Full_Pipeline.ipynb  # Master Notebook 6 phần (EDA, chống leakage, SHAP, rút gọn đặc trưng, CKD-8)
    ├── data/
    │   └── uci_ckd_raw.csv             # Dữ liệu gốc UCI CKD (400 mẫu x 24 đặc trưng + nhãn)
    └── outputs/                        # Kết quả CV/Test CSV, mô hình thử nghiệm .joblib và 11 biểu đồ figures/*.png
```

---

## 4. Cài đặt & Chạy thử trên máy local

### Bước 1: Tạo file `.env` từ file mẫu `.env.example`

**Backend (`Backend/.env`):**
```powershell
cd Backend
copy .env.example .env
```
Mở `Backend\.env` và điền các giá trị phù hợp:
- **MySQL cục bộ:** Điền `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=<mật_khẩu_mysql>`, `DB_NAME=ckd_predict_db` (hệ thống tự tạo database và 4 bảng khi khởi động; nếu vẫn giữ `your_mysql_password` và để trống `DATABASE_URL` thì tự động dùng SQLite `ckd_history.sqlite3`).
- `GOOGLE_CLIENT_ID=` *(điền Google OAuth Client ID nếu dùng đăng nhập Google)*.
- `JWT_SECRET_KEY=` *(đặt chuỗi bí mật ngẫu nhiên của riêng bạn)*.
- `SMTP_USER=` và `SMTP_PASSWORD=` *(điền Gmail và Mật khẩu ứng dụng 16 ký tự nếu muốn gửi mail OTP thật khi Quên mật khẩu)*.

*(Tùy chọn)* Nếu bạn từng lưu dữ liệu trên SQLite và muốn chuyển sang MySQL:
```powershell
cd Backend
..\.venv\Scripts\python.exe migrate_sqlite_to_mysql.py
```

**Frontend (`Frontend/.env`):**
```powershell
cd ..\Frontend
copy .env.example .env
```
Kiểm tra `Frontend\.env`:
- `VITE_API_URL=http://127.0.0.1:8000`
- `VITE_GOOGLE_CLIENT_ID=` *(cùng Client ID với Backend)*.

---

### Bước 2: Cài đặt thư viện Backend (Python `.venv`)

> **Quan trọng:** Giữ nguyên `scikit-learn==1.6.1` theo `requirements.txt` để tương thích tuyệt đối với file mô hình `ckd_step4_ckd-8_rf.joblib`.

```powershell
# Tại thư mục gốc dự án
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r Backend\requirements.txt
```

### Bước 3: Cài đặt thư viện Frontend (Node.js)

```powershell
cd Frontend
npm install
```

### Bước 4: Khởi chạy ứng dụng

**Cách nhanh trên Windows:**
```powershell
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```

**Hoặc mở 2 terminal chạy thủ công:**
- **Terminal 1 (Backend – `http://127.0.0.1:8000`):**
  ```powershell
  cd Backend
  ..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
  ```
- **Terminal 2 (Frontend – `http://localhost:5173`):**
  ```powershell
  cd Frontend
  npm run dev -- --host 127.0.0.1 --port 5173
  ```

---

## 5. Chạy kiểm thử & Build

```powershell
# 1. Kiểm thử Backend (tại thư mục Backend)
..\.venv\Scripts\python.exe -m pytest -v

# 2. Kiểm thử & Build Frontend (tại thư mục Frontend)
node tests/validation.test.mjs
node tests/wizardState.test.mjs
node tests/ckdApi.test.mjs
npm run build
npm run lint -- src
```

---

## 6. Triển khai lên Cloud (tham khảo)

- **Backend (Hugging Face Spaces Docker / Render):** Dùng sẵn [Backend/Dockerfile](./Backend/Dockerfile). Trên dashboard Cloud, thiết lập các biến môi trường `DATABASE_URL` (PostgreSQL URI), `ALLOWED_ORIGINS` (URL Vercel Frontend), `GOOGLE_CLIENT_ID`, `JWT_SECRET_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_NAME`.
- **Frontend (Vercel):** Đặt Root Directory là `Frontend`, cấu hình `VITE_API_URL` (URL Backend Cloud) và `VITE_GOOGLE_CLIENT_ID`, đồng thời thêm domain Vercel vào **Authorized JavaScript origins** trong Google Cloud Console.
