import { useId, useState } from 'react'
import type { IndicatorGuideContent } from '../../config/indicatorGuides.ts'
import { DocumentSearchIcon } from '../Icons.tsx'
import { LabReportExample } from './LabReportExample.tsx'

interface IndicatorGuideProps {
  guide: IndicatorGuideContent
  shortLabel: string
}

export function IndicatorGuide({ guide, shortLabel }: IndicatorGuideProps) {
  const [isOpen, setIsOpen] = useState(false)
  const panelId = useId()

  return (
    <div className="guide-wrapper">
      <button
        type="button"
        className="guide-toggle-btn"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <DocumentSearchIcon size={18} />
        <span>
          {isOpen
            ? `Thu gọn hướng dẫn ${shortLabel}`
            : `Xem hướng dẫn tìm ${shortLabel}`}
        </span>
      </button>

      {/* Luôn giữ phần tử tham chiếu bởi aria-controls trong DOM, dùng hidden khi thu gọn */}
      <div id={panelId} className="guide-panel" hidden={!isOpen}>
        <div className="guide-section">
          <h2 className="guide-subheading">Cách tra cứu</h2>
          <p className="guide-text">{guide.whereToFind}</p>
        </div>

        <div className="guide-section">
          <h2 className="guide-subheading">Lưu ý quan trọng</h2>
          <p className="guide-text">{guide.watchOut}</p>
        </div>

        {guide.labExample && <LabReportExample data={guide.labExample} />}

        <p className="guide-source-note">
          <strong>Lưu ý thêm:</strong> {guide.sourceDistinction}{' '}
          {guide.referenceUrl && guide.referenceLabel && (
            <a
              href={guide.referenceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="guide-source-link"
            >
              {guide.referenceLabel}
            </a>
          )}
        </p>
      </div>
    </div>
  )
}
