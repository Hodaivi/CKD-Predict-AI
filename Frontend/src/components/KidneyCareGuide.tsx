import { FigmaIcon } from './FigmaIcons.tsx'
import { IndicatorsDirectory } from './IndicatorsDirectory.tsx'
import { SpatialCard3D } from './spatial/SpatialCard3D.tsx'

interface KidneyCareGuideProps {
  onStartAssessment: (mode: 'quick' | 'deep') => void
}

const GUIDE_CARDS = [
  {
    title: 'Thận thực hiện vai trò gì trong cơ thể?',
    text: 'Hai quả thận giúp lọc bỏ chất thải và lượng nước dư thừa ra khỏi máu mỗi ngày. Ngoài ra, thận còn góp phần điều hòa huyết áp và giữ cân bằng các khoáng chất quan trọng.',
  },
  {
    title: 'Sức khỏe thận thường được kiểm tra bằng cách nào?',
    text: 'Thông qua xét nghiệm máu (kiểm tra Creatinine) và xét nghiệm nước tiểu (kiểm tra đạm Albumin). Bác sĩ sẽ xem xét kết hợp các chỉ số này theo thời gian để đánh giá chức năng thận chính xác nhất.',
  },
  {
    title: 'Ai nên trao đổi với bác sĩ về việc tầm soát định kỳ?',
    text: 'Những người có tiền sử tiểu đường, tăng huyết áp, bệnh tim mạch hoặc có người thân từng mắc bệnh thận nên kiểm tra định kỳ, vì dấu hiệu suy giảm chức năng thận giai đoạn đầu thường rất âm thầm.',
  },
  {
    title: 'Về công cụ hỗ trợ theo dõi sức khỏe này',
    text: 'Mức độ ước tính trên hệ thống chỉ nhằm mục đích giúp bạn đọc hiểu các chỉ số thuận tiện hơn tại nhà, không thay thế cho việc thăm khám, xét nghiệm chuyên sâu hay kết luận chẩn đoán của bác sĩ.',
  },
] as const

export function KidneyCareGuide({ onStartAssessment }: KidneyCareGuideProps) {
  return (
    <div className="figma-guide-wrap">
      <div className="figma-guide-header">
        <p className="figma-eyebrow-plain">Hiểu biết cơ bản giúp bạn chủ động hơn</p>
        <h1 className="figma-page-title">Cẩm nang chăm sóc sức khỏe thận</h1>
        <p className="figma-page-lead">
          Thận làm việc thầm lặng mỗi ngày để bảo vệ cơ thể. Nắm rõ những kiến thức cơ
          bản dưới đây sẽ giúp bạn tự tin hơn khi trao đổi cùng bác sĩ.
        </p>
      </div>

      <div className="figma-guide-list">
        {GUIDE_CARDS.map((card, index) => (
          <SpatialCard3D
            key={card.title}
            as="article"
            stretch
            maxTiltDeg={5}
            glowColor="emerald"
            bodyClassName="figma-guide-card"
          >
            <div className="figma-guide-card-inner">
              <span className="figma-guide-num spatial-z-2" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h2 className="figma-guide-card-title spatial-z-1">{card.title}</h2>
                <p className="figma-guide-card-text">{card.text}</p>
              </div>
            </div>
          </SpatialCard3D>
        ))}
      </div>

      <div className="figma-guide-directory">
        <IndicatorsDirectory />
      </div>

      <div className="figma-panel figma-guide-cta-box">
        <div>
          <h2 className="figma-guide-card-title">Sẵn sàng kiểm tra các chỉ số của bạn?</h2>
          <p className="figma-guide-card-text">
            Chọn kiểm tra nhanh nếu bạn chưa có phiếu xét nghiệm, hoặc phân tích chi tiết
            với 8 chỉ số trên phiếu khám.
          </p>
        </div>
        <div className="figma-guide-cta-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onStartAssessment('quick')}
          >
            Kiểm tra nhanh (2 phút)
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onStartAssessment('deep')}
          >
            <span>Phân tích 8 chỉ số</span>
            <FigmaIcon name="arrow" size={18} />
          </button>
        </div>
      </div>

      <p className="figma-guide-ref">
        Tìm hiểu thêm kiến thức y khoa phổ thông tại{' '}
        <a
          className="figma-guide-link"
          href="https://www.niddk.nih.gov/health-information/kidney-disease"
          target="_blank"
          rel="noreferrer"
        >
          Viện Quốc gia về Bệnh Đái tháo đường, Tiêu hóa và Thận Hoa Kỳ (NIDDK)
        </a>
        .
      </p>
    </div>
  )
}
