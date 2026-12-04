# CKD Predict AI – Báo cáo Final Acceptance Testing Frontend (Bước 7.3.6)

> **Ghi chú lịch sử (Cập nhật 2026-12-04):** Đây là biên bản kiểm thử Acceptance gốc tại mốc **2026-11-29** (trước giai đoạn tái thiết kế Top Header `#0B3B32`, Biểu mẫu 1 trang 8/4, A4 Print, History SVG Trends, Auth UX, Floating Chatbot và hiển thị xác suất 1 chữ số thập phân). Hiện tại ở thư mục `Frontend/`, `oxlint src` đạt `0 warnings / 0 errors` (`42 files`) và `npm run build` (`tsc -b && vite build`) biên dịch thành công `51 modules`. Xem hiện trạng tại [PROJECT_CURRENT_STATUS.md](../PROJECT_CURRENT_STATUS.md).

- **Ngày kiểm thử:** 2026-11-29
- **Giai đoạn:** Trước tích hợp FastAPI Backend (Pre-API Integration)
- **URL kiểm thử trực tiếp:** `http://localhost:5173/` (`127.0.0.1:5173`, Vite v8.4.0 dev server)
- **Trạng thái nguồn kiểm thử:** Thư mục `d:\CKD_Predict_AI_Backend_Buoc6\ckd-predict-frontend` (không phải kho Git nên không có commit hash; `oxlint` quét toàn bộ 23 file trong `src/`).

---

## 1. Môi trường & Công cụ kiểm thử

| Thành phần | Phiên bản / Giá trị thực tế |
| :--- | :--- |
| Hệ điều hành | Windows |
| Node.js | `v24.16.0` |
| npm | `11.13.0` |
| Playwright CLI | `0.1.25` |
| Trình duyệt thực tế | Chromium `158.0.8127.88` |
| Font & Design System | `Lora`, `Be Vietnam Pro`, Editorial Clinical Calm (`#FAF8F4`, `#EEF3EE`, `#0F5C56`, `#162421`) |

### Phạm vi mã nguồn đã đọc và kiểm chứng
- [src/types/ckd.ts](../../ckd-predict-frontend/src/types/ckd.ts)
- [src/config/assessmentFields.ts](../../ckd-predict-frontend/src/config/assessmentFields.ts)
- [src/config/indicatorGuides.ts](../../ckd-predict-frontend/src/config/indicatorGuides.ts)
- [src/utils/validation.ts](../../ckd-predict-frontend/src/utils/validation.ts)
- [src/components/AssessmentWizard.tsx](../../ckd-predict-frontend/src/components/AssessmentWizard.tsx)
- [src/utils/wizardState.ts](../../ckd-predict-frontend/src/utils/wizardState.ts)
- [src/components/assessment/AssessmentReview.tsx](../../ckd-predict-frontend/src/components/assessment/AssessmentReview.tsx)
- [tests/validation.test.mjs](../../ckd-predict-frontend/tests/validation.test.mjs)
- [tests/wizardState.test.mjs](../../ckd-predict-frontend/tests/wizardState.test.mjs)

---

## 2. Kết quả kiểm tra Baseline (Sau lần chạy cuối)

| Lệnh kiểm tra | Kết quả | Chi tiết thực tế quan sát được |
| :--- | :---: | :--- |
| `node tests/validation.test.mjs` | **PASS** | **11/11** test PASS (10 test chuẩn hóa/validation 8 đặc trưng + test 11 `buildFinalReviewPayload`). |
| `node tests/wizardState.test.mjs` | **PASS** | **6/6** test PASS (vòng đời `preparedPayload`, giải quyết `E08`/`E09`, hủy sửa snapshot, chống stale response). |
| `npm run build` (`tsc -b && vite build`) | **PASS** | TypeScript strict mode sạch lỗi; Vite transform `39 modules`. |
| `npm run lint -- src` (`oxlint src`) | **PASS** | `0 warnings`, `0 errors` trên `24 files`. |

---

## 3. Ma trận kiểm thử 60 kịch bản Acceptance Testing

### Tổng hợp kết quả theo nhóm

| Nhóm | Tổng số test | PASS | FAIL | BLOCKED | Ghi chú |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **A. Trang chủ và điều hướng** | 6 | 6 | 0 | 0 | Kiểm thử trực tiếp trên Chromium 1440×900 & 390×844 |
| **B. Validation và chuẩn hóa** | 12 | 12 | 0 | 0 | Kết hợp `validation.test.mjs` và thao tác UI thực tế |
| **C. Luồng Assessment Wizard** | 10 | 10 | 0 | 0 | Bao gồm `Tôi không biết`, Back/Next, Escape, Exit modal |
| **D. Hướng dẫn tra cứu & tương thích UCI** | 8 | 8 | 0 | 0 | Kiểm chứng toàn bộ 8 `IndicatorGuide` và reset xác nhận UCI |
| **E. Màn hình Assessment Review** | 12 | 12 | 0 | 0 | Đã giải quyết `E08`, `E09` qua reducer thuần `wizardState.ts` & `tests/wizardState.test.mjs` |
| **F. Responsive, Zoom 200%, Accessibility** | 8 | 8 | 0 | 0 | 1440, 1024, 768, 390, 320, Zoom 200%, Keyboard, Reduced Motion |
| **G. Quyền riêng tư, lưu trữ & không lỗi runtime** | 4 | 4 | 0 | 0 | 0 byte lưu trữ, 0 `/predict` hoặc `/health`, 0 lỗi Console |
| **Tổng cộng** | **60** | **60** | **0** | **0** | **Toàn bộ 60/60 kịch bản PASS (thêm 6/6 test vòng đời payload trong `wizardState.test.mjs`)** |

---

### Nhóm A – Trang chủ và điều hướng (6/6 PASS)

| Mã | Kịch bản kiểm thử | Kết quả | Bằng chứng thực tế |
| :---: | :--- | :---: | :--- |
| `A01` | Trang chủ tải thành công | **PASS** | `#hero-heading` hiển thị, tiêu đề trang `CKD Predict AI – Hỗ trợ phân tích sức khỏe thận`, ảnh `home-desktop-1440.png` & `home-mobile-390.png` hiển thị đúng Editorial Clinical Calm. |
| `A02` | CTA Hero mở Wizard | **PASS** | Click `[data-cta-source="hero"]` mở màn giới thiệu Wizard (`#wizard-intro-heading` visible). |
| `A03` | CTA Header mở Wizard | **PASS** | Click `[data-cta-source="header"]` ở desktop mở màn giới thiệu Wizard (`#wizard-intro-heading` visible). |
| `A04` | CTA menu mobile mở Wizard | **PASS** | Tại viewport `390×844`, mở `.menu-toggle` rồi click `[data-cta-source="header"]` mở thành công `#wizard-intro-heading`. |
| `A05` | Các liên kết điều hướng cuộn không bị che bởi sticky header | **PASS** | Cả 4 liên kết (`#quy-trinh`, `#chi-so`, `#xem-truoc`, `#nghien-cuu`) đều có `h2.getBoundingClientRect().top >= header.bottom - 1`. |
| `A06` | Thoát Wizard khôi phục focus đúng nút trigger | **PASS** | Thoát từ Wizard trả `document.activeElement` về đúng nút Hero CTA (`data-cta-source="hero"`), Header CTA (`data-cta-source="header"`), và nút `.menu-toggle` trên mobile. |

### Nhóm B – Validation và chuẩn hóa (12/12 PASS)

| Mã | Kịch bản kiểm thử | Kết quả | Bằng chứng thực tế |
| :---: | :--- | :---: | :--- |
| `B01` | Từ chối trường rỗng, không tự điền mặc định | **PASS** | `validation.test.mjs` case 1 PASS (`INITIAL_CKD_FORM_VALUES` đều `''`, báo lỗi đủ 8 trường); Playwright UI submit `age` rỗng hiện `.wizard-error`. |
| `B02` | Từ chối `age` có phần thập phân (`45.5`, `45,5`, `45.0`) | **PASS** | `validation.test.mjs` case 5 PASS; Playwright UI nhập `45.5` và bấm Tiếp tục bị chặn kèm `.wizard-error`. |
| `B03` | Chấp nhận giá trị biên `min` và `max` hợp lệ của 6 trường số | **PASS** | `validation.test.mjs` case 2 PASS (`age: 1/110`, `bp: 30/250`, `sc: 0.1/100`, `al: 0/5`, `bgr: 10/800`, `hemo: 1/25`). |
| `B04` | `bp` từ chối dạng `120/80`, chỉ nhận một số UCI | **PASS** | `validation.test.mjs` case 7 PASS; Playwright UI nhập `120/80` bị chặn và hiển thị `.wizard-error`. |
| `B05` | Chấp nhận dấu chấm và dấu phẩy thập phân (`1,2`, `1.2`, `13,5`, `0.125`) | **PASS** | `validation.test.mjs` case 8 PASS; Playwright UI hoàn tất `TC-B` (`sc: 1,300 -> 1.3`, `hemo: 13.5`) và `TC-A` (`sc: 0.9`, `hemo: 14.5`). |
| `B06` | `Albumin (al) = 0` hợp lệ, không bị coi là thiếu dữ liệu | **PASS** | `validation.test.mjs` case 3 & case 11 PASS (`value: 0`, `payload.al === 0`); Playwright hiển thị `Mức 0` trên Review. |
| `B07` | Chuẩn hóa `htn` & `dm` về `'yes'` / `'no'` khớp Pydantic | **PASS** | `validation.test.mjs` case 10 PASS (`'YES'` -> `'yes'`, `'no'` -> `'no'`). |
| `B08` | Từ chối giá trị ngoài ngưỡng hoặc nhiều dấu phân cách | **PASS** | `validation.test.mjs` case 3 (`al=-1, 6`) & case 9 (`bgr='1,200' -> 1.2 < 10`, `'1,200.5'`, `'1.200.5'` đều `valid: false`). |
| `B09` | Từ chối chuỗi số âm, bao gồm `-0`, `-0.0`, `-0,0` | **PASS** | `validation.test.mjs` case 4 PASS trên cả 6 trường số; Playwright UI nhập `-0` vào `age` bị chặn bởi `.wizard-error`. |
| `B10` | Từ chối `NaN`, `Infinity`, `-Infinity`, ký hiệu khoa học (`1e2`, `1E2`) | **PASS** | `validation.test.mjs` case 6 PASS; Playwright UI nhập `1e2` vào `age` bị chặn bởi `.wizard-error`. |
| `B11` | Cảnh báo chuẩn hóa với giá trị dễ nhầm dấu phân cách (`1,200`, `1.200`, `1,300`) | **PASS** | `validation.test.mjs` case 9 & 11 PASS (`warning` được tạo); Playwright UI hiển thị `.wizard-warning-box` trên `sc = 1,300` (`wizard-input-1440.png`). |
| `B12` | Chỉnh sửa giá trị sau khi xác nhận cảnh báo làm reset `confirmedWarnings` | **PASS** | Playwright kiểm thử trên `sc`: nhập `1,200` -> tích `#confirm-warning-sc` -> sửa thành `1,300` -> `#confirm-warning-sc` trở lại trạng thái chưa tích (`false`). |

### Nhóm C – Luồng Assessment Wizard (10/10 PASS)

| Mã | Kịch bản kiểm thử | Kết quả | Bằng chứng thực tế |
| :---: | :--- | :---: | :--- |
| `C01` | Không có câu hỏi nào được điền hoặc chọn mặc định ban đầu | **PASS** | Playwright kiểm tra `#input-age === ''` và `input:checked` bằng `0` tại `htn`, `dm`, `al`. |
| `C02` | Điều hướng tuần tự Intro → 8 câu hỏi → Review | **PASS** | Hoàn tất đủ luồng `TC-A`, `TC-B`, `TC-C` trên Chromium, dừng tại `#wizard-review-heading`. |
| `C03` | Nút Quay lại giữ nguyên dữ liệu đã nhập trước đó | **PASS** | Tại câu 2 (`htn`) bấm Quay lại -> `#input-age` vẫn giữ `'62'`. |
| `C04` | Bật `Tôi không biết chỉ số này` ngăn không cho đi tiếp | **PASS** | Bật `.wizard-unknown-btn` tại câu 1 rồi submit -> giữ nguyên ở màn câu 1 (`#wizard-step-heading` vẫn là câu hỏi tuổi). |
| `C05` | Bật rồi tắt `Tôi không biết` không âm thầm khôi phục giá trị cũ | **PASS** | Nhập `62` -> bật `Tôi không biết` -> tắt `Tôi không biết` -> `#input-age` bằng `''` (bị xóa sạch). |
| `C06` | Progressbar cập nhật đúng từ `0/8` đến `8/8` | **PASS** | `aria-valuenow="0"` khi chưa xong câu nào và `aria-valuenow="8"` khi vào Review. |
| `C07` | Dialog xác nhận thoát đưa focus an toàn vào nút `Tiếp tục nhập liệu` | **PASS** | Mở Exit dialog -> `document.activeElement` là `'Tiếp tục nhập liệu'` (`exit-modal-1440.png`). |
| `C08` | Exit dialog hỗ trợ `Tab`, `Shift+Tab` và phím `Escape` | **PASS** | `Tab` chuyển sang `'Xác nhận thoát và xóa dữ liệu'`; `Shift+Tab` quay lại `'Tiếp tục nhập liệu'`; `Escape` đóng modal và giữ nguyên `age = '62'`. |
| `C09` | Bấm `Tiếp tục nhập liệu` trong modal đóng dialog và giữ nguyên dữ liệu | **PASS** | Mở modal rồi bấm `.wizard-exit-dialog .btn-primary` -> `#input-age` vẫn là `'62'`. |
| `C10` | Bấm `Xác nhận thoát và xóa dữ liệu` xóa sạch dữ liệu phiên nhập | **PASS** | Xác nhận thoát -> mở lại Wizard từ trang chủ -> `#input-age` rỗng `''`. |

### Nhóm D – Hướng dẫn tra cứu và tương thích UCI (8/8 PASS)

| Mã | Kịch bản kiểm thử | Kết quả | Bằng chứng thực tế |
| :---: | :--- | :---: | :--- |
| `D01` | Tất cả 8 bước đều có `IndicatorGuide` với đủ 3 mục (`Cách tra cứu`, `Lưu ý quan trọng`, `Nguồn & quy ước UCI`) | **PASS** | Playwright mở `.guide-toggle-btn` ở cả 8 trường (`age` → `hemo`): cả 8/8 đều có `hasHowToFind: true`, `hasNote: true`, `hasSource: true`. |
| `D02` | Nội dung hướng dẫn ẩn khi thu gọn và mở đúng `aria-controls` khi bấm | **PASS** | Khi đóng: `getComputedStyle(panel).display === 'none'` & `!isVisible()`; sau khi click toggle: `isVisible() === true`. |
| `D03` | Hướng dẫn tự động đóng lại khi chuyển sang câu hỏi tiếp theo | **PASS** | Mở hướng dẫn ở `age`, chuyển sang `htn` -> panel hướng dẫn ở `htn` đang đóng (`!isVisible()`). |
| `D04` | Ví dụ trong hướng dẫn xét nghiệm chỉ minh họa, không tự điền vào ô nhập | **PASS** | Mở hướng dẫn `sc` trên trình duyệt -> `#input-sc` vẫn rỗng `''`. |
| `D05` | `bp` hợp lệ về số học nhưng thiếu xác nhận UCI bị chặn với cảnh báo riêng | **PASS** | Nhập `bp = 80` không tích `#confirm-uci-bp` -> submit hiển thị `#uci-error-bp` (viền cam phân biệt với lỗi số học, `uci-missing-confirm-1440.png`). |
| `D06` | `al` đã chọn mức nhưng thiếu xác nhận UCI bị chặn với cảnh báo riêng | **PASS** | Chọn `al = 0` không tích `#confirm-uci-al` -> submit hiển thị `#uci-error-al`. |
| `D07` | Thay đổi hoặc xóa giá trị `bp` / `al` bắt buộc hủy xác nhận UCI cũ | **PASS** | Đã tích `#confirm-uci-bp` (`bp=80`), sửa thành `85` -> `#confirm-uci-bp` thành `false`; đã tích `#confirm-uci-al` (`al=0`), chuyển sang `1` -> `#confirm-uci-al` thành `false`. |
| `D08` | Không chứa công thức hay hướng dẫn người dùng tự quy đổi đơn vị lâm sàng | **PASS** | Kiểm tra toàn văn bản 8 guide trên trình duyệt: chứa `'không tự quy đổi'` & `'không tự đoán'`, không chứa hệ số quy đổi (`88.4`, `0.0555`, `chia 18`, `nhân 18`, `0.133`, `0.75`). |

### Nhóm E – Màn hình Assessment Review (12/12 PASS)

| Mã | Kịch bản kiểm thử | Kết quả | Bằng chứng thực tế |
| :---: | :--- | :---: | :--- |
| `E01` | Review chia 8 thông số thành đúng 2 nhóm (`Thông tin cơ bản` và `Kết quả xét nghiệm`) | **PASS** | Playwright kiểm tra `.review-group-title === 2` và `.wizard-review-item === 8` (`review-desktop-1440.png`, `review-mobile-390.png`). |
| `E02` | Hiển thị song song giá trị nhập và giá trị chuẩn hóa không làm tròn sai | **PASS** | Với `sc = '1,300'`, hiển thị `'Giá trị nhập: 1,300'` và `'Giá trị dùng để phân tích: 1,3 mg/dL'`; giữ `'13,5 g/dL'`. |
| `E03` | `Albumin (al = 0)` hiển thị rõ là `Mức 0` | **PASS** | Văn bản trên Review có `'Mức 0'` và trạng thái `'Đã xác nhận tương thích UCI'`. |
| `E04` | Sửa trực tiếp trường đầu (`Tuổi`) quay thẳng về Review và khôi phục focus | **PASS** | Bấm `#edit-btn-age` -> sửa `63` -> Lưu & về Review -> `#wizard-review-heading` hiện, hiển thị `'63 năm'`, `document.activeElement.id === 'edit-btn-age'`. |
| `E05` | Sửa trực tiếp trường cuối (`hemo`) quay thẳng về Review và khôi phục focus | **PASS** | Bấm `#edit-btn-hemo` -> sửa `13.6` -> Lưu -> hiển thị `'13,6 g/dL'`, `document.activeElement.id === 'edit-btn-hemo'`. |
| `E06` | Bấm `Hủy sửa` khôi phục đúng giá trị snapshot ban đầu và focus nút Sửa | **PASS** | Bấm `#edit-btn-hemo` -> nhập tạm `14.9` -> bấm `Hủy sửa` -> Review vẫn hiển thị `'13,5 g/dL'` và `document.activeElement.id === 'edit-btn-hemo'`. |
| `E07` | Chỉnh sửa thông số bất kỳ sau khi đã xác nhận cuối làm reset checkbox cuối | **PASS** | Tích `#confirm-final-review` -> sửa `bgr = 118` -> quay về Review thấy `#confirm-final-review` trở lại chưa tích (`false`). |
| `E08` | Bỏ tích checkbox xác nhận cuối ẩn thông báo sẵn sàng và hủy `preparedPayload` | **PASS** | **Playwright UI + State Test:** Trên Chromium, bỏ tích `#confirm-final-review` ẩn `.wizard-ready-notice` (`visible: false`). `tests/wizardState.test.mjs` case 1 kiểm chứng trực tiếp `SET_FINAL_CONFIRMED(false)` qua `assessmentWizardReducer` làm `preparedPayload === null`, `finalConfirmed === false`, `reviewCompleted === false` và vẫn giữ nguyên `formValues`. |
| `E09` | Quay lại câu 8 từ Review ẩn thông báo sẵn sàng, bỏ chọn checkbox và hủy `preparedPayload` | **PASS** | **Playwright UI + State Test:** Trên Chromium, bấm `Quay lại câu 8` rồi tiến lại Review thấy `#confirm-final-review` chưa tích và `.wizard-ready-notice` ẩn. `tests/wizardState.test.mjs` case 2 kiểm chứng trực tiếp `BACK_TO_LAST_QUESTION` trả `currentStep === 7`, `preparedPayload === null`, `finalConfirmed === false`, `reviewCompleted === false` và giữ nguyên `formValues`. |
| `E10` | Bấm `Xác nhận thông tin` khi chưa tích checkbox bị chặn kèm thông báo lỗi | **PASS** | Playwright bấm submit khi chưa tích `#confirm-final-review` -> hiển thị `#final-confirm-error` và giữ nguyên chưa hoàn tất. |
| `E11` | `buildFinalReviewPayload` xuất đúng 8 key chuẩn Backend và chặn nếu thiếu bất kỳ điều kiện nào | **PASS** | `validation.test.mjs` case 11 và `verify_e2e_payloads.mjs` PASS: đủ 8 key `age, htn, dm, bp, sc, al, bgr, hemo`, không lọt UI state; trả `ok: false` khi thiếu `finalConfirmed`, `uciConfirmed`, `confirmedWarnings`, hoặc còn `unknownFields`. |
| `E12` | Sau xác nhận cuối hoàn tất hợp lệ, không giả lập kết quả AI | **PASS** | *(Bước 7.3.6 ban đầu)* Hiển thị `.wizard-ready-notice` trung thực; *(Sau Bước 7.4–7.5)* Gửi `POST /predict` tới FastAPI thật và mở màn hình `AssessmentResult` hiển thị đúng kết quả từ Backend (`regression_60_76.js` `E12_realResult: true`). |

### Nhóm F – Responsive, Zoom 200%, Accessibility (8/8 PASS)

| Mã | Kịch bản kiểm thử | Kết quả | Bằng chứng thực tế |
| :---: | :--- | :---: | :--- |
| `F01` | Desktop `1440×900` không tràn ngang, nút ≥ 44px | **PASS** | `scrollWidth <= innerWidth`, toàn bộ nút thao tác `height >= 44px`, checkbox `>= 20px`. |
| `F02` | Laptop/Tablet ngang `1024×768` không tràn ngang, bố cục ổn định | **PASS** | `noOverflow: true`, `tapOk: true`, `cbOk: true`. |
| `F03` | Tablet dọc `768×1024` không tràn ngang, kích thước chạm đạt chuẩn | **PASS** | `noOverflow: true`, `tapOk: true`, `cbOk: true`. |
| `F04` | Mobile `390×844` hiển thị gọn, không tràn ngang | **PASS** | `noOverflow: true`, `tapOk: true`, `cbOk: true`; kiểm tra trực quan `home-mobile-390.png` và `review-mobile-390.png`. |
| `F05` | Small Mobile `320×568` không tràn ngang, vùng bấm ≥ 44px | **PASS** | `noOverflow: true`, `tapOk: true`, `cbOk: true`. |
| `F06` | Zoom `200%` (tại viewport `1280×800`) vẫn giữ kích thước tương tác và đọc rõ | **PASS** | Với `document.documentElement.style.zoom = '2'`, tất cả `.wizard-review-edit-btn` vẫn đạt `>= 44px`. |
| `F07` | Điều hướng bằng bàn phím (`Enter`, `Tab`, `Shift+Tab`, `Space`, `ArrowDown`) và nhãn accessibility | **PASS** | Bắt đầu Wizard bằng `Enter`; submit `age` bằng `Enter`; chọn `htn` bằng `Space`; chuyển mức `Albumin` bằng `ArrowDown`; `role="progressbar"` có đủ `aria-valuemin="0"`, `aria-valuemax="8"`, `aria-valuenow`, `aria-valuetext`; 8 nút `Sửa` trên Review có `aria-label="Sửa thông tin <shortLabel>"` ([AssessmentReview.tsx](../../ckd-predict-frontend/src/components/assessment/AssessmentReview.tsx#L223)); checkbox cuối gắn `<label>` đầy đủ. |
| `F08` | Sticky header không che phần tử đang focus và tôn trọng `prefers-reduced-motion: reduce` | **PASS** | Khi hủy sửa trường cuối `hemo`, `edit-btn-hemo.top >= topbar.bottom - 1`; khi bật `reducedMotion: 'reduce'`, `matchMedia` khớp `true` và `.hero-content` có `animationDuration: "0s"`. |

### Nhóm G – Quyền riêng tư, lưu trữ & không lỗi runtime (4/4 PASS)

| Mã | Kịch bản kiểm thử | Kết quả | Bằng chứng thực tế |
| :---: | :--- | :---: | :--- |
| `G01` | Không gọi API `/predict` hoặc `/health` trước khi tích hợp Backend | **PASS** | Network listener trong toàn phiên Playwright ghi nhận `apiRequests: []`. |
| `G02` | Không lưu dữ liệu sức khỏe vào `localStorage`, `sessionStorage`, `IndexedDB`, URL query hay dịch vụ ngoài | **PASS** | Kết thúc kịch bản nhập dữ liệu: `localStorage.length === 0`, `sessionStorage.length === 0`, `location.search === ""`, `indexedDB.databases().length === 0`, `externalRequestsWithHealthData: []`. |
| `G03` | Không có lỗi Console, Page Error, Failed Request hoặc log rò rỉ dữ liệu sức khỏe | **PASS** | `consoleErrors: []`, `consoleWarnings: []`, `pageErrors: []`, `failedRequests: []`, `consoleContainsHealthValues: false`. |
| `G04` | Tải lại trang (`F5 / reload`) xóa sạch state tạm và quay về trang chủ sạch | **PASS** | Sau `page.reload()`, `#hero-heading` hiển thị và màn hình Wizard/Review không còn tồn tại. |

---

## 4. Kiểm thử End-to-End 3 bộ dữ liệu giả lập (TC-A, TC-B, TC-C)

Kiểm thử qua cả 2 lớp: thao tác UI thực tế trên Chromium bằng Playwright và xác minh cấu trúc payload đầu ra từ hàm `buildFinalReviewPayload` (`verify_e2e_payloads.mjs`).

| Bộ dữ liệu | Đầu vào mô phỏng | Kết quả UI Playwright | Payload đầu ra `buildFinalReviewPayload` |
| :--- | :--- | :---: | :--- |
| **TC-A** | `age: 25`, `htn: no`, `dm: no`, `bp: 75`, `sc: 0.9`, `al: 0`, `bgr: 95`, `hemo: 14.5` | **PASS** (`25 năm`, `0,9 mg/dL`, `Mức 0`, hoàn tất xác nhận) | `{"age":25,"htn":"no","dm":"no","bp":75,"sc":0.9,"al":0,"bgr":95,"hemo":14.5}` |
| **TC-B** | `age: 62`, `htn: yes`, `dm: no`, `bp: 80`, `sc: '1,300'`, `al: 0`, `bgr: 115`, `hemo: 13.5` | **PASS** (`Giá trị nhập: 1,300`, chuẩn hóa `1,3 mg/dL`, `Mức 0`, hoàn tất xác nhận) | `{"age":62,"htn":"yes","dm":"no","bp":80,"sc":1.3,"al":0,"bgr":115,"hemo":13.5}` |
| **TC-C** | `age: 70`, `htn: yes`, `dm: yes`, `bp: 95`, `sc: 2.5`, `al: 3`, `bgr: 180`, `hemo: 10.2` | **PASS** (`70 năm`, `2,5 mg/dL`, `Mức 3`, hoàn tất xác nhận) | `{"age":70,"htn":"yes","dm":"yes","bp":95,"sc":2.5,"al":3,"bgr":180,"hemo":10.2}` |

- **Negative Lifecycle Guards (`verify_e2e_payloads.mjs`):** Đã kiểm chứng `buildFinalReviewPayload` trả về `ok: false` khi `finalConfirmed: false`, `uciConfirmed.bp: false`, thiếu `confirmedWarnings.sc`, hoặc còn `unknownFields.hemo: true`.

---

## 5. Ảnh chụp giao diện đã kiểm tra trực quan

Tất cả 8 ảnh chụp được lưu tại `ckd-predict-frontend/.playwright-cli/acceptance-736/` và đã được mở đọc kiểm tra trực quan:

1. [home-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/home-desktop-1440.png) — Trang chủ Desktop `1440×900`.
2. [home-mobile-390.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/home-mobile-390.png) — Trang chủ Mobile `390×844`.
3. [wizard-input-1440.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/wizard-input-1440.png) — Bước nhập liệu `sc = 1,300` kèm cảnh báo chuẩn hóa & hướng dẫn tra cứu mở rộng.
4. [uci-missing-confirm-1440.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/uci-missing-confirm-1440.png) — Trạng thái cảnh báo thiếu xác nhận tương thích UCI cho `bp = 80` (viền cam phân biệt lỗi nhập số).
5. [exit-modal-1440.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/exit-modal-1440.png) — Hộp thoại xác nhận thoát & xóa dữ liệu đang nhập.
6. [review-desktop-1440.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/review-desktop-1440.png) — Màn hình Review Desktop `1440×900` hiển thị đủ 2 nhóm, 8 thông số và chuẩn hóa `1,300 -> 1,3 mg/dL`.
7. [review-mobile-390.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/review-mobile-390.png) — Màn hình Review Mobile `390×844`.
8. [review-confirmed-1440.png](../../ckd-predict-frontend/.playwright-cli/acceptance-736/review-confirmed-1440.png) — Màn hình Review sau xác nhận cuối hiển thị thông báo sẵn sàng tích hợp, không giả lập kết quả AI.

---

## 6. Lỗi phát hiện & Các giới hạn cần lưu ý

### Lỗi sản phẩm
- **Không phát hiện lỗi Critical, High, Medium hoặc Low** trong mã nguồn Frontend ở vòng kiểm thử nghiệm thu này.
- *(Ghi nhận kỹ thuật trong quá trình chụp ảnh)*: Lần chụp đầu tiên của `review-desktop-1440.png` bắt khung hình khi trình duyệt đang cuộn mượt từ `window.scrollTo(0, 0)` khiến sticky header xuất hiện giữa ảnh; sau khi chuyển sang cuộn tức thời `window.scrollTo({ top: 0, behavior: 'instant' })`, ảnh chụp lại hoàn toàn sạch đẹp.

### Giới hạn hạ tầng kiểm thử (Testing Infrastructure)
- `E08` và `E09` đã được giải quyết hoàn toàn bằng cách tách state & transitions của `AssessmentWizard` thành pure reducer kiểm thử trực tiếp trong `src/utils/wizardState.ts` + bộ test `tests/wizardState.test.mjs` (chạy tự động qua Node 24 mà không cần cài đặt thêm Vitest/jsdom hoặc gắn biến toàn cục vào production code).

### Giới hạn y khoa & dữ liệu UCI CKD (Cần giữ nguyên khi tích hợp API)
1. **Huyết áp (`bp`, mmHg):** Bộ dữ liệu UCI CKD (ID 336) không ghi rõ là tâm thu hay tâm trương; giao diện giữ đúng cơ chế xác nhận tương thích UCI và chặn định dạng `120/80`.
2. **Albumin nước tiểu (`al`, thang `0–5`):** Bắt buộc giữ nguyên thang rời rạc `0–5` của UCI, không tự quy đổi từ `mg/L` hay tỷ số `ACR`.
3. **Không tự động quy đổi đơn vị xét nghiệm:** Trường `sc` (`mg/dL`), `bgr` (`mg/dL`), `hemo` (`g/dL`) yêu cầu người dùng nhập đúng đơn vị; nếu phiếu khám ghi đơn vị khác (`µmol/L`, `mmol/L`...) phải dừng lại ở trạng thái `Tôi không biết` chứ không tự tính toán ước lượng.
4. **Ngưỡng phân loại mô hình (`0.35`):** Đã ghi nhận hằng số tham chiếu `CKD_MODEL_THRESHOLD = 0.35` trong `assessmentFields.ts`; kết nối thực tế tới FastAPI (`/predict`, `/health`) và trang kết quả sẽ thực hiện ở bước tiếp theo.

---

## 7. Kết luận nghiệm thu (Section 14)

- Toàn bộ kiểm tra Baseline (`validation.test.mjs` 11/11 PASS, `wizardState.test.mjs` 6/6 PASS, `npm run build` PASS, `oxlint src` 0 lỗi/0 cảnh báo) đều đạt.
- Trong 60 kịch bản nghiệm thu: **60/60 PASS**, **0 FAIL**, **0 BLOCKED**.
- 3 bộ dữ liệu giả lập `TC-A`, `TC-B`, `TC-C` hoàn tất trơn tru trên UI và sinh payload 8 đặc trưng đúng kiểu, đúng thứ tự `CKD_FEATURE_ORDER`, không chứa state phụ UI.
- Không có lỗi Console, không có request ngoài ý muốn, không lưu dữ liệu sức khỏe lên trình duyệt.

### Trạng thái nghiệm thu: **READY FOR API INTEGRATION**
