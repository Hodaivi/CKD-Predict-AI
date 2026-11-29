import { AlertTriangleIcon, LockClosedIcon } from './Icons'

export function ResearchNotice() {
  return (
    <section
      id="nghien-cuu"
      className="section section-cream"
      aria-labelledby="research-heading"
    >
      <div className="container">
        <aside className="research-callout" role="note" aria-labelledby="research-heading">
          <div className="research-callout-header">
            <span className="research-icon-wrap" aria-hidden="true">
              <AlertTriangleIcon size={24} />
            </span>
            <div>
              <span className="research-eyebrow">Lưu ý y khoa quan trọng</span>
              <h2 id="research-heading" className="research-title">
                Thông tin tham khảo, không thay thế việc khám bác sĩ
              </h2>
            </div>
          </div>

          <p className="research-body">
            Hệ thống phân tích chỉ số sức khỏe thận được xây dựng nhằm hỗ trợ bạn theo dõi
            sức khỏe tại nhà, <strong>không thay thế cho việc thăm khám</strong>, tư vấn
            hay chẩn đoán trực tiếp của bác sĩ chuyên khoa.
          </p>

          <div className="research-privacy-line">
            <LockClosedIcon size={18} />
            <span>
              Thông tin sức khỏe của bạn được giữ riêng tư trên thiết bị này. Hệ thống chỉ
              lưu kết quả để theo dõi sức khỏe về sau khi bạn chủ động bấm nút lưu.
            </span>
          </div>
        </aside>
      </div>
    </section>
  )
}
