# CKD Predict AI – Frontend (React + TypeScript + Vite)

Giao diện web từng bước tiếng Việt theo phong cách **Editorial Clinical Calm** phục vụ nguyên mẫu nghiên cứu CKD Predict AI (không phải công cụ chẩn đoán y khoa).

## Ngăn xếp công nghệ (`package-lock.json`)
- **React:** `19.3.1` (`react`, `react-dom`)
- **TypeScript:** `7.0.2`
- **Vite:** `8.4.0`
- **Oxlint:** `1.95.0` (`^1.94.0` trong `package.json`)

## Cấu hình môi trường
- Tạo `.env` từ mẫu [`.env.example`](./.env.example):
  ```env
  VITE_API_BASE_URL=http://127.0.0.1:8000
  ```
- Không đặt secrets hoặc dữ liệu nhạy cảm vào biến `VITE_`.

## Chạy và kiểm thử
```powershell
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

```powershell
node tests/validation.test.mjs
node tests/wizardState.test.mjs
node tests/ckdApi.test.mjs
npm run build
npm run lint -- src
```

Xem hướng dẫn tổng thể cả hệ thống và tài liệu bàn giao tại [`../README.md`](../README.md) và [`../docs/`](../docs).
