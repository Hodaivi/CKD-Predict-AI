import type { BiologicalSex } from '../../types/ckd.ts'
import { useCountUp } from '../../utils/useCountUp.ts'

interface EgfrCardProps {
  egfrValue: number
  egfrStage: string
  egfrExplanationVi: string
  gender?: BiologicalSex
}

const KDIGO_STAGES = [
  { code: 'G1', label: '≥ 90' },
  { code: 'G2', label: '60–89' },
  { code: 'G3a', label: '45–59' },
  { code: 'G3b', label: '30–44' },
  { code: 'G4', label: '15–29' },
  { code: 'G5', label: '< 15' },
] as const

function extractStageCode(stageText: string): string {
  const code = stageText.split('-', 1)[0]?.trim()
  return code || 'G1'
}

function getStageToneClass(stageCode: string): string {
  if (stageCode === 'G1' || stageCode === 'G2') return 'is-good'
  if (stageCode === 'G3a' || stageCode === 'G3b') return 'is-mid'
  return 'is-high'
}

export function EgfrCard({
  egfrValue,
  egfrStage,
  egfrExplanationVi,
  gender,
}: EgfrCardProps) {
  const stageCode = extractStageCode(egfrStage)
  const toneClass = getStageToneClass(stageCode)
  const decimals = Number.isInteger(egfrValue) ? 0 : 1
  const animatedEgfr = useCountUp(egfrValue, { durationMs: 1000, decimals })
  const formattedVal = String(animatedEgfr).replace('.', ',')
  const genderLabel = gender === 'female' ? 'Nữ' : gender === 'male' ? 'Nam' : null

  return (
    <section className="result-card egfr-card" aria-labelledby="egfr-card-heading">
      <div className="egfr-header-row">
        <h2 id="egfr-card-heading" className="result-section-heading">
          Chỉ số lọc cầu thận ước tính (eGFR)
        </h2>
        {genderLabel && (
          <span className="egfr-gender-chip">Giới tính: {genderLabel}</span>
        )}
      </div>

      <div className="egfr-readout-box">
        <div className="egfr-number-row">
          <span id="result-egfr-value" className="egfr-big-value">
            {formattedVal}
          </span>
          <span className="egfr-unit">mL/phút/1,73m²</span>
        </div>

        <span id="result-egfr-stage" className={`egfr-stage-badge ${toneClass}`}>
          Mức độ {egfrStage}
        </span>
      </div>

      <div className="egfr-scale-bar" aria-label="Thang đo 6 mức chức năng lọc cầu thận">
        {KDIGO_STAGES.map((st) => {
          const active = st.code === stageCode
          return (
            <div
              key={st.code}
              className={`egfr-scale-step ${active ? `is-active ${toneClass}` : ''}`}
            >
              <span className="egfr-scale-code">{st.code}</span>
              <span className="egfr-scale-range">{st.label}</span>
            </div>
          )
        })}
      </div>

      <p id="result-egfr-explanation" className="result-score-note">
        <strong>Ý nghĩa dễ hiểu:</strong> {egfrExplanationVi}
      </p>

      <p className="egfr-formula-note">
        Tính theo công thức y khoa CKD-EPI 2021 từ tuổi, giới tính sinh học và chỉ số
        Creatinine máu (không phụ thuộc chủng tộc).
      </p>
    </section>
  )
}
