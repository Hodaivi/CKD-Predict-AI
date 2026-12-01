interface IndicatorEntry {
  id: string
  label: string
  code: string
  unitOrFormat: string
  plainMeaning: string
}

const GENERAL_INDICATORS: IndicatorEntry[] = [
  {
    id: 'age',
    label: 'Tuổi',
    code: 'age',
    unitOrFormat: 'Năm tuổi',
    plainMeaning: 'Độ tuổi hiện tại của người được đánh giá.',
  },
  {
    id: 'bp',
    label: 'Huyết áp',
    code: 'bp',
    unitOrFormat: 'mmHg',
    plainMeaning: 'Giá trị huyết áp ghi nhận trên phiếu khám sức khỏe.',
  },
  {
    id: 'htn',
    label: 'Tăng huyết áp',
    code: 'htn',
    unitOrFormat: 'Có / Không',
    plainMeaning: 'Tình trạng đã được chẩn đoán hoặc đang điều trị cao huyết áp.',
  },
  {
    id: 'dm',
    label: 'Tiểu đường',
    code: 'dm',
    unitOrFormat: 'Có / Không',
    plainMeaning: 'Tình trạng đã được chẩn đoán hoặc đang điều trị đái tháo đường.',
  },
]

const LAB_INDICATORS: IndicatorEntry[] = [
  {
    id: 'sc',
    label: 'Creatinine máu',
    code: 'sc',
    unitOrFormat: 'mg/dL',
    plainMeaning: 'Chất thải do thận lọc bỏ, dùng để theo dõi khả năng lọc của thận.',
  },
  {
    id: 'al',
    label: 'Albumin nước tiểu',
    code: 'al',
    unitOrFormat: 'Mức 0 – 5',
    plainMeaning: 'Chỉ số đạm niệu theo thang 0 – 5 ghi trên phiếu xét nghiệm.',
  },
  {
    id: 'bgr',
    label: 'Đường huyết ngẫu nhiên',
    code: 'bgr',
    unitOrFormat: 'mg/dL',
    plainMeaning: 'Nồng độ đường trong máu tại thời điểm lấy mẫu xét nghiệm.',
  },
  {
    id: 'hemo',
    label: 'Huyết sắc tố',
    code: 'hemo',
    unitOrFormat: 'g/dL',
    plainMeaning: 'Chỉ số Hemoglobin phản ánh tình trạng thiếu máu liên quan đến thận.',
  },
]

interface DirectoryGroupProps {
  groupLabel: string
  groupSubtitle: string
  tone: 'teal' | 'sky'
  items: IndicatorEntry[]
}

function DirectoryGroup({
  groupLabel,
  groupSubtitle,
  tone,
  items,
}: DirectoryGroupProps) {
  return (
    <div className={`directory-group directory-group--${tone}`}>
      <div className="directory-group-header">
        <span className={`directory-group-badge directory-group-badge--${tone}`}>
          {tone === 'teal' ? 'Thông tin cơ bản' : 'Phiếu xét nghiệm'}
        </span>
        <h3 className="directory-group-title">{groupLabel}</h3>
        <p className="directory-group-sub">{groupSubtitle}</p>
      </div>

      <dl className="directory-rows">
        {items.map((item) => (
          <div key={item.id} className="directory-row">
            <dt className="directory-term">
              <span className="directory-name">{item.label}</span>
              <span className="directory-unit" translate="no">
                {item.unitOrFormat}
              </span>
            </dt>
            <dd className="directory-desc">{item.plainMeaning}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function IndicatorsDirectory() {
  return (
    <section
      id="chi-so"
      className="section section-cream"
      aria-labelledby="indicators-heading"
    >
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">Danh mục tra cứu</span>
          <h2 id="indicators-heading" className="section-title">
            Tám chỉ số sức khỏe cần chuẩn bị
          </h2>
          <p className="section-desc">
            Phân nhóm theo thông tin cá nhân và kết quả xét nghiệm để bạn đối chiếu dễ dàng.
          </p>
        </div>

        <div className="directory-layout">
          <DirectoryGroup
            groupLabel="Nhóm 1 · Thông tin cá nhân & Huyết áp"
            groupSubtitle="Thông tin cơ bản và bệnh sử"
            tone="teal"
            items={GENERAL_INDICATORS}
          />
          <DirectoryGroup
            groupLabel="Nhóm 2 · Phiếu xét nghiệm máu & nước tiểu"
            groupSubtitle="Các chỉ số từ phiếu xét nghiệm"
            tone="sky"
            items={LAB_INDICATORS}
          />
        </div>
      </div>
    </section>
  )
}
