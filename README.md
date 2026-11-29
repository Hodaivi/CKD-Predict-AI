# KidneyCare – Ứng dụng Machine Learning hỗ trợ đánh giá nguy cơ bệnh thận mạn tính (CKD)

> **Lưu ý phạm vi nghiên cứu:** Đây là nguyên mẫu phục vụ **nghiên cứu và giáo dục**, **chưa được kiểm định lâm sàng**, không thay thế bác sĩ và không dùng để tự chẩn đoán hay tự điều trị bệnh.

---

## 1. Giới thiệu tổng quan

**KidneyCare (CKD Predict AI)** là ứng dụng web Full-stack bằng tiếng Việt đời thường, giúp người dùng phổ thông dễ dàng theo dõi sức khỏe thận thông qua hai luồng đánh giá và các công cụ trực quan:

- **Kiểm tra nhanh qua triệu chứng:** Bảng sàng lọc 7 câu hỏi đơn giản theo quy tắc tham khảo (không dùng mô hình ML) cho người chưa có phiếu xét nghiệm.
- **Phân tích chi tiết qua 8 chỉ số:** Suy luận trên mô hình **Random Forest (CKD-8)** kèm ngưỡng phân loại cố định `0.35`, hiển thị **Giải thích chỉ số ảnh hưởng chính (Tree-Path Saabas)** bằng tiếng Việt dễ hiểu.
- **Tính độ lọc cầu thận ước tính (`eGFR`):** Áp dụng công thức **CKD-EPI 2021** (không phân biệt chủng tộc) từ Creatinine máu, tuổi và giới tính sinh học (`Nam` / `Nữ`, tách biệt hoàn toàn khỏi 8 đặc trưng của mô hình ML), phân tầng `G1` → `G5`.
- **Trình mô phỏng tương tác ("What-If Simulator"):** Cho phép kéo thanh trượt điều chỉnh huyết áp, đường huyết, Creatinine, Hemoglobin để xem mức nguy cơ và `eGFR` thay đổi ra sao mà không làm thay đổi kết quả gốc.
- **Xác thực & Lịch sử theo dõi riêng tư:** Đăng nhập / Đăng ký bằng Email, Google Identity Services (OAuth thật), Quên mật khẩu nhận mã OTP 6 chữ số qua Gmail SMTP, và lưu trữ lịch sử opt-in phân quyền theo từng tài khoản (SQLite ở local, PostgreSQL trên Cloud).

---

## 2. Công nghệ sử dụng

| Thành phần | Công nghệ chính |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Google Identity Services (GIS) |
| **Backend API** | Python 3.11 / 3.13, FastAPI, Uvicorn, Pydantic |
| **Machine Learning** | `scikit-learn == 1.6.1`, `joblib`, `pandas`, `numpy` (mô hình `ckd_step4_ckd-8_rf.joblib`) |
| **Cơ sở dữ liệu** | Dual-Database: **SQLite** (`ckd_history.sqlite3` ở local) & **PostgreSQL** (`psycopg2-binary` qua `DATABASE_URL` trên Cloud) |
| **Bảo mật & Email** | PBKDF2-HMAC-SHA256, HS256 JWT, Gmail TLS SMTP (HTML OTP + băm SHA-256 + cooldown 60s) |
| **Đóng gói & Kiểm thử** | Docker (`Dockerfile`), `pytest`, Node test runner (`.mjs`), Oxlint, Playwright CLI |

---

## 3. Cấu trúc thư mục

```text
CKD_Predict_AI_Backend_Buoc6/
├── .gitignore                          # Chặn .env, .venv, node_modules, *.sqlite3; giữ lại file mô hình .joblib
├── README.md                           # Tài liệu hướng dẫn dự án (file này)
├── start-local.ps1                     # Script khởi động nhanh cả Backend và Frontend trên Windows
├── docs/                               # Tài liệu kiến trúc, API, giới hạn mô hình & báo cáo đánh giá
├── CKD_Predict_AI_Backend_Buoc6/       # Backend FastAPI + Machine Learning
│   ├── app/
│   │   ├── main.py                     # Khởi tạo FastAPI, CORS (ALLOWED_ORIGINS) và các API endpoints
│   │   ├── core.py                     # Nạp mô hình CKD-8 Random Forest & giải thích Saabas
│   │   ├── egfr.py                     # Tính chỉ số eGFR theo công thức CKD-EPI 2021
│   │   ├── quick_screening.py          # Logic sàng lọc nhanh dựa trên triệu chứng
│   │   ├── auth.py                     # Xác thực JWT, Google tokeninfo, OTP hash & Gmail SMTP
│   │   ├── history_db.py               # Tầng Dual-DB (PostgreSQL & SQLite)
│   │   ├── schemas.py                  # Pydantic input/output schemas
│   │   └── model/
│   │       ├── ckd_step4_ckd-8_rf.joblib   # File mô hình đã huấn luyện (được giữ lại trong Git)
│   │       └── manifest.json           # Checksum SHA-256, features & ngưỡng 0.35
│   ├── tests/                          # Bộ kiểm thử pytest cho API, Auth, Dual-DB, eGFR, ML model
│   ├── .env.example                    # Mẫu cấu hình biến môi trường Backend
│   ├── .dockerignore
│   ├── Dockerfile                      # Đóng gói chạy Hugging Face Spaces (7860) / Render ($PORT)
│   └── requirements.txt
└── ckd-predict-frontend/               # Frontend React + TypeScript + Vite
    ├── src/                            # Giao diện, Wizard 8 bước, What-If Simulator, eGFR, AuthModal, Lịch sử
    ├── tests/                          # Kiểm thử validation, wizardState và API client (.test.mjs)
    ├── .env.example                    # Mẫu cấu hình biến môi trường Frontend
    ├── index.html
    └── package.json
```

---

## 4. Cài đặt & Chạy thử trên máy local

### Bước 1: Tạo file `.env` từ file mẫu `.env.example`

**Backend (`CKD_Predict_AI_Backend_Buoc6/.env`):**
```powershell
cd CKD_Predict_AI_Backend_Buoc6
copy .env.example .env
```
Mở `CKD_Predict_AI_Backend_Buoc6\.env` và điền các giá trị phù hợp:
- `DATABASE_URL=` *(để trống để chạy SQLite `ckd_history.sqlite3` ngay ở local)*.
- `GOOGLE_CLIENT_ID=` *(điền Google OAuth Client ID nếu dùng đăng nhập Google)*.
- `JWT_SECRET_KEY=` *(đặt chuỗi bí mật ngẫu nhiên của riêng bạn)*.
- `SMTP_USER=` và `SMTP_PASSWORD=` *(điền Gmail và Mật khẩu ứng dụng 16 ký tự nếu muốn gửi mail OTP thật khi Quên mật khẩu)*.

**Frontend (`ckd-predict-frontend/.env`):**
```powershell
cd ..\ckd-predict-frontend
copy .env.example .env
```
Kiểm tra `ckd-predict-frontend\.env`:
- `VITE_API_URL=http://127.0.0.1:8000`
- `VITE_GOOGLE_CLIENT_ID=` *(cùng Client ID với Backend)*.

---

### Bước 2: Cài đặt thư viện Backend (Python `.venv`)

> **Quan trọng:** Giữ nguyên `scikit-learn==1.6.1` theo `requirements.txt` để tương thích tuyệt đối với file mô hình `ckd_step4_ckd-8_rf.joblib`.

```powershell
# Tại thư mục gốc dự án
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r CKD_Predict_AI_Backend_Buoc6\requirements.txt
```

### Bước 3: Cài đặt thư viện Frontend (Node.js)

```powershell
cd ckd-predict-frontend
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
  cd CKD_Predict_AI_Backend_Buoc6
  ..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
  ```
- **Terminal 2 (Frontend – `http://localhost:5173`):**
  ```powershell
  cd ckd-predict-frontend
  npm run dev -- --host 127.0.0.1 --port 5173
  ```

---

## 5. Chạy kiểm thử & Build

```powershell
# 1. Kiểm thử Backend (tại thư mục CKD_Predict_AI_Backend_Buoc6)
..\.venv\Scripts\python.exe -m pytest -v

# 2. Kiểm thử & Build Frontend (tại thư mục ckd-predict-frontend)
node tests/validation.test.mjs
node tests/wizardState.test.mjs
node tests/ckdApi.test.mjs
npm run build
npm run lint -- src
```

---

## 6. Triển khai lên Cloud (tham khảo)

- **Backend (Hugging Face Spaces Docker / Render):** Dùng sẵn [CKD_Predict_AI_Backend_Buoc6/Dockerfile](./CKD_Predict_AI_Backend_Buoc6/Dockerfile). Trên dashboard Cloud, thiết lập các biến môi trường `DATABASE_URL` (PostgreSQL URI), `ALLOWED_ORIGINS` (URL Vercel Frontend), `GOOGLE_CLIENT_ID`, `JWT_SECRET_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_NAME`.
- **Frontend (Vercel):** Đặt Root Directory là `ckd-predict-frontend`, cấu hình `VITE_API_URL` (URL Backend Cloud) và `VITE_GOOGLE_CLIENT_ID`, đồng thời thêm domain Vercel vào **Authorized JavaScript origins** trong Google Cloud Console.
