import type { BiologicalSex } from '../../types/ckd.ts'
import { useCountUp } from '../../utils/useCountUp.ts'
import { SpatialCard3D } from '../spatial/SpatialCard3D.tsx'

interface EgfrCardProps {
  egfrValue: number
  egfrStage: string
  egfrExplanationVi: string
  gender?: BiologicalSex
}

const KDIGO_FIVE_LEVELS = [
  { code: 'G1', label: '≥ 90', tone: 'low' },
  { code: 'G2', label: '60–89', tone: 'low' },
  { code: 'G3', label: '30–59', tone: 'mid' },
  { code: 'G4', label: '15–29', tone: 'high' },
  { code: 'G5', label: '< 15', tone: 'high' },
] as const

function extractStageCode(stageText: string): string {
  const code = stageText.split('-', 1)[0]?.trim()
  return code || 'G1'
}

function mapStageToRulerCode(stageCode: string): string {
  if (stageCode === 'G3a' || stageCode === 'G3b' || stageCode === 'G3') return 'G3'
  return stageCode
}

function getStageTone(stageCode: string): 'low' | 'mid' | 'high' {
  if (stageCode === 'G1' || stageCode === 'G2') return 'low'
  if (stageCode === 'G3a' || stageCode === 'G3b' || stageCode === 'G3') return 'mid'
  return 'high'
}

export function EgfrCard({
  egfrValue,
  egfrStage,
  egfrExplanationVi,
  gender,
}: EgfrCardProps) {
  const stageCode = extractStageCode(egfrStage)
  const rulerCode = mapStageToRulerCode(stageCode)
  const tone = getStageTone(stageCode)
  const decimals = Number.isInteger(egfrValue) ? 0 : 1
  const animatedEgfr = useCountUp(egfrValue, { durationMs: 1000, decimals })
  const formattedVal = String(animatedEgfr).replace('.', ',')
  const genderLabel = gender === 'female' ? 'Nữ' : gender === 'male' ? 'Nam' : null

  return (
    <SpatialCard3D
      as="section"
      stretch
      maxTiltDeg={4.5}
      glowColor="sky"
      bodyClassName="result-surface result-accent-top egfr-card egfr-card--sky"
      aria-labelledby="egfr-card-heading"
    >
      <div className="egfr-top-block">
        <div className="egfr-header-row spatial-z-1">
          <h2 id="egfr-card-heading" className="result-section-heading">
            Chỉ số lọc cầu thận ước tính (eGFR)
          </h2>
          {genderLabel && (
            <span className="egfr-gender-chip">Giới tính: {genderLabel}</span>
          )}
        </div>

        <div className="egfr-readout-box spatial-z-2">
          <div className="egfr-number-row">
            <span id="result-egfr-value" className="egfr-big-value">
              {formattedVal}
            </span>
            <span className="egfr-unit">mL/phút/1,73m²</span>
          </div>

          <span id="result-egfr-stage" className={`egfr-stage-badge risk-badge--${tone}`}>
            Mức độ {egfrStage}
          </span>
        </div>

        <div className="egfr-scale-wrap spatial-z-1">
          <span className="egfr-scale-caption">Thước đo 5 mức lọc cầu thận (G1–G5)</span>
          <div
            className="egfr-scale-bar"
            aria-label="Thang đo 5 mức chức năng lọc cầu thận từ G1 đến G5"
          >
            {KDIGO_FIVE_LEVELS.map((st) => {
              const active = st.code === rulerCode
              return (
                <div
                  key={st.code}
                  className={`egfr-scale-step is-tone-${st.tone} ${
                    active ? `is-active risk-badge--${tone}` : ''
                  }`}
                >
                  <span className="egfr-scale-dot" aria-hidden="true" />
                  <span className="egfr-scale-code">{st.code}</span>
                  <span className="egfr-scale-range">{st.label}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="egfr-bottom-block">
        <p id="result-egfr-explanation" className="result-score-note">
          <strong>Ý nghĩa dễ hiểu:</strong> {egfrExplanationVi}
        </p>

        <p className="egfr-formula-note">
          Tính theo công thức y khoa CKD-EPI 2021 từ tuổi, giới tính sinh học và Creatinine
          máu (không phụ thuộc chủng tộc).
        </p>
      </div>
    </SpatialCard3D>
  )
}
