import type { LabReportMockData } from '../../config/indicatorGuides.ts'

interface LabReportExampleProps {
  data: LabReportMockData
}

export function LabReportExample({ data }: LabReportExampleProps) {
  return (
    <div
      className="lab-mock"
      role="region"
      aria-label={data.reportTitle}
    >
      <div className="lab-mock-header">
        <span className="lab-mock-title">{data.reportTitle}</span>
        <span className="lab-mock-badge">
          {data.badgeText ?? 'Ví dụ minh họa'}
        </span>
      </div>

      <div className="lab-mock-table-wrap">
        <table className="lab-mock-table">
          <caption className="lab-mock-caption">{data.reportTitle}</caption>
          <thead>
            <tr>
              <th scope="col">Tên chỉ số</th>
              <th scope="col">Giá trị mẫu</th>
              <th scope="col">Đơn vị</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr
                key={row.testName}
                className={row.highlight ? 'lab-mock-row-highlight' : undefined}
              >
                <td>{row.testName}</td>
                <td className="lab-mock-num">{row.sampleValue}</td>
                <td className="lab-mock-unit" translate="no">
                  {row.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="lab-mock-note">
        {data.note} (Số liệu minh họa không tự điền vào ô nhập và không phải kết quả
        chẩn đoán.)
      </p>
    </div>
  )
}
