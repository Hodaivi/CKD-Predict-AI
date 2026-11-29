interface TimelineStep {
  number: string
  title: string
  description: string
  hint: string
}

const TIMELINE_STEPS: TimelineStep[] = [
  {
    number: '01',
    title: 'Chuẩn bị phiếu khám gần nhất',
    description:
      'Chuẩn bị thông tin cá nhân và phiếu xét nghiệm máu, nước tiểu gần đây của bạn.',
    hint: '8 thông số cơ bản',
  },
  {
    number: '02',
    title: 'Nhập từng chỉ số theo hướng dẫn',
    description:
      'Điền tuần tự từng chỉ số với chữ lớn, đơn vị rõ ràng và gợi ý tra cứu đi kèm.',
    hint: 'Thao tác từng bước',
  },
  {
    number: '03',
    title: 'Xem kết quả phân tích & lời khuyên',
    description:
      'Kiểm tra lại thông tin đã nhập để nhận phần phân tích dễ hiểu và gợi ý theo dõi phù hợp.',
    hint: 'Tham khảo dễ hiểu',
  },
]

export function ProcessTimeline() {
  return (
    <section
      id="quy-trinh"
      className="section section-sage"
      aria-labelledby="process-heading"
    >
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">Quy trình sử dụng</span>
          <h2 id="process-heading" className="section-title">
            Ba bước rõ ràng, dễ theo dõi
          </h2>
          <p className="section-desc">
            Thiết kế tuần tự từng phần giúp người bệnh và người lớn tuổi thao tác thuận tiện.
          </p>
        </div>

        <ol className="timeline-list">
          {TIMELINE_STEPS.map((step) => (
            <li key={step.number} className="timeline-item">
              <div className="timeline-marker" aria-hidden="true">
                <span className="timeline-number">{step.number}</span>
              </div>
              <div className="timeline-body">
                <span className="timeline-hint">{step.hint}</span>
                <h3 className="timeline-title">{step.title}</h3>
                <p className="timeline-desc">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
