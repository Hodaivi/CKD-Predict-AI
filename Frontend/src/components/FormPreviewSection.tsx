import { DocumentSearchIcon, InfoCircleIcon } from './Icons'

/**
 * Khu vực xem trước biểu mẫu ở mức tiết chế,
 * chỉ hiển thị dữ liệu minh họa mẫu và không trình bày kết quả dự đoán giả.
 */
export function FormPreviewSection() {
  return (
    <section
      id="xem-truoc"
      className="section section-sage"
      aria-labelledby="preview-heading"
    >
      <div className="container preview-grid">
        <div className="preview-intro">
          <span className="section-eyebrow">Xem trước giao diện</span>
          <h2 id="preview-heading" className="section-title">
            Minh họa cách nhập liệu từng bước
          </h2>
          <p className="section-desc">
            Khung bên cạnh minh họa cách nhập một chỉ số sức khỏe. Khi kiểm tra chính
            thức, bạn sẽ nhập từng chỉ số của mình và đối chiếu lại trước khi xem kết
            quả.
          </p>
        </div>

        <div
          className="preview-frame"
          aria-label="Khung minh họa giao diện nhập một chỉ số mẫu"
        >
          <div className="preview-frame-bar">
            <span className="preview-step-tag">Bước 5 / 8 (Minh họa)</span>
            <span className="preview-readonly-tag">Dữ liệu minh họa · Chưa nhập thật</span>
          </div>

          <div className="preview-field-mock">
            <div className="preview-label-row">
              <span className="preview-field-label">Creatinine máu</span>
              <span className="preview-field-unit">
                Đơn vị: <span translate="no">mg/dL</span>
              </span>
            </div>

            <div className="preview-input-box" aria-hidden="true">
              <span className="preview-input-placeholder">Ví dụ minh họa: 1.1</span>
              <span className="preview-input-suffix" translate="no">
                mg/dL
              </span>
            </div>

            <div className="preview-helper">
              <DocumentSearchIcon size={18} />
              <span>
                Tra mục <strong>Creatinine</strong> trên phiếu xét nghiệm sinh hóa máu.
              </span>
            </div>
          </div>

          <div className="preview-footnote">
            <InfoCircleIcon size={18} />
            <span>
              Đây chỉ là dữ liệu minh họa giao diện, chưa phải biểu mẫu nhập liệu hoặc kết
              quả phân tích thật.
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
