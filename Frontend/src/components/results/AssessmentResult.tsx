import { useState } from 'react'
import {
  ASSESSMENT_FIELD_MAP,
  CKD_FEATURE_ORDER,
} from '../../config/assessmentFields.ts'
import { useAuth } from '../../context/authContextValue.ts'
import { ApiError } from '../../services/apiClient.ts'
import { saveHistoryRecord } from '../../services/ckdApi.ts'
import type {
  BiologicalSex,
  CkdFieldName,
  CkdPredictPayload,
  CkdPredictResponse,
} from '../../types/ckd.ts'
import { useCountUp } from '../../utils/useCountUp.ts'
import { ShieldCheckIcon } from '../Icons.tsx'
import './AssessmentResult.css'
import { EgfrCard } from './EgfrCard.tsx'
import { FactorImpactChart } from './FactorImpactChart.tsx'
import { RiskGaugeChart } from './RiskGaugeChart.tsx'
import { WhatIfSimulator } from './WhatIfSimulator.tsx'

interface AssessmentResultProps {
  result: CkdPredictResponse
  submittedPayload: CkdPredictPayload
  gender?: BiologicalSex
  headingRef: React.RefObject<HTMLHeadingElement | null>
  onRequestRestart: (event: React.MouseEvent<HTMLButtonElement>) => void
  onRequestExitHome: (event: React.MouseEvent<HTMLButtonElement>) => void
  onOpenHistory?: () => void
}

function formatVietnameseNumber(num: number): string {
  return String(num).replace('.', ',')
}

function formatPayloadFieldValue(
  fieldName: CkdFieldName,
  payload: CkdPredictPayload
): string {
  const cfg = ASSESSMENT_FIELD_MAP[fieldName]
  const rawVal = payload[fieldName]

  if (fieldName === 'htn' || fieldName === 'dm') {
    return rawVal === 'yes' ? 'Có' : 'Không'
  }

  if (fieldName === 'al') {
    return `Mức ${rawVal}`
  }

  const numVal = typeof rawVal === 'number' ? rawVal : Number(rawVal)
  const unitSuffix = cfg.unit ? ` ${cfg.unit}` : ''
  return `${formatVietnameseNumber(numVal)}${unitSuffix}`
}

export function AssessmentResult({
  result,
  submittedPayload,
  gender,
  headingRef,
  onRequestRestart,
  onRequestExitHome,
  onOpenHistory,
}: AssessmentResultProps) {
  const { user, token, openAuthModal } = useAuth()
  const [savingHistory, setSavingHistory] = useState(false)
  const [savedRecordId, setSavedRecordId] = useState<number | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const isCkdGroup = result.predicted_group === 'ckd'
  const riskPercent = Math.round(result.probability_model_ckd * 100)
  const animatedRiskPercent = useCountUp(riskPercent, {
    durationMs: 1000,
    decimals: 0,
  })

  const basicFields = CKD_FEATURE_ORDER.filter(
    (name) => ASSESSMENT_FIELD_MAP[name].group === 'personal_and_bp'
  )
  const labFields = CKD_FEATURE_ORDER.filter(
    (name) => ASSESSMENT_FIELD_MAP[name].group === 'lab_results'
  )

  const handleSaveHistory = async () => {
    if (savingHistory || savedRecordId !== null) return
    setSavingHistory(true)
    setSaveError(null)
    try {
      const saved = await saveHistoryRecord(
        {
          mode: 'deep_ml',
          predicted_group: result.predicted_group,
          score: result.probability_model_ckd,
          model_version: result.model_version,
          label: `Phân tích 8 chỉ số (${submittedPayload.age} tuổi · Creatinine ${String(submittedPayload.sc).replace('.', ',')} mg/dL)`,
          summary: {
            age: submittedPayload.age,
            htn: submittedPayload.htn,
            dm: submittedPayload.dm,
            bp: submittedPayload.bp,
            sc: submittedPayload.sc,
            al: submittedPayload.al,
            bgr: submittedPayload.bgr,
            hemo: submittedPayload.hemo,
            ...(gender ? { gender } : {}),
            ...(result.egfr_value != null ? { egfr_value: result.egfr_value } : {}),
            ...(result.egfr_stage ? { egfr_stage: result.egfr_stage } : {}),
          },
        },
        { authToken: token }
      )
      setSavedRecordId(saved.id)
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể lưu kết quả vào sổ theo dõi lúc này. Vui lòng thử lại.'
      )
    } finally {
      setSavingHistory(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const renderSubmittedGroup = (
    title: string,
    fieldNames: CkdFieldName[],
    includeGenderRow = false
  ) => (
    <div className="result-feature-group">
      <h3 className="result-feature-group-title">{title}</h3>
      <dl className="result-feature-list">
        {includeGenderRow && gender && (
          <div className="result-feature-row">
            <dt className="result-feature-name">Giới tính sinh học</dt>
            <dd className="result-feature-value">
              {gender === 'female' ? 'Nữ' : 'Nam'}
            </dd>
          </div>
        )}
        {fieldNames.map((fieldName) => {
          const cfg = ASSESSMENT_FIELD_MAP[fieldName]
          return (
            <div key={fieldName} className="result-feature-row">
              <dt className="result-feature-name">{cfg.shortLabel}</dt>
              <dd className="result-feature-value">
                {formatPayloadFieldValue(fieldName, submittedPayload)}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )

  return (
    <section className="wizard-panel result-panel" aria-labelledby="result-heading">
      {/* A. Tiêu đề kết quả phân tích */}
      <header className="result-header reveal-block reveal-delay-0">
        <div className="result-eyebrow-row">
          <span className="result-eyebrow">
            <ShieldCheckIcon size={18} />
            <span>Thông tin tham khảo sức khỏe · Không thay thế bác sĩ</span>
          </span>
        </div>

        <h1
          id="result-heading"
          ref={headingRef}
          tabIndex={-1}
          className="wizard-heading result-title"
        >
          Kết quả phân tích sức khỏe thận của bạn
        </h1>
      </header>

      {/* B. Tóm tắt nhận định tổng quan */}
      <section
        className={`result-summary-card reveal-block reveal-delay-0 ${
          isCkdGroup ? 'result-summary-card--ckd' : 'result-summary-card--non-ckd'
        }`}
        aria-labelledby="result-group-heading"
      >
        <div className="result-group-badge">
          {isCkdGroup
            ? 'Có dấu hiệu nguy cơ cao (Cần đi khám chuyên khoa)'
            : 'Mức độ nguy cơ thấp (Chỉ số ổn định)'}
        </div>

        <h2 id="result-group-heading" className="result-summary-title">
          {isCkdGroup
            ? 'Bạn nên đi khám chuyên khoa để được bác sĩ kiểm tra kỹ hơn'
            : 'Các chỉ số hiện tại đang ở mức ổn định, cần duy trì theo dõi định kỳ'}
        </h2>

        <p className="result-summary-message">
          {isCkdGroup
            ? 'Một số chỉ số bạn cung cấp đang có dấu hiệu cần được lưu ý. Bạn nên mang phiếu xét nghiệm gốc tới bác sĩ chuyên khoa Nội hoặc Thận – Tiết niệu để được thăm khám trực tiếp.'
            : 'Các chỉ số sức khỏe bạn vừa nhập hiện chưa ghi nhận dấu hiệu nguy cơ nổi bật. Bạn hãy tiếp tục giữ lối sống lành mạnh và khám sức khỏe định kỳ nhé.'}
        </p>

        <p className="result-summary-framing">
          {isCkdGroup
            ? 'Lưu ý: Đánh giá này chỉ mang tính tham khảo sớm, KHÔNG phải chẩn đoán khẳng định bạn mắc bệnh và KHÔNG dùng để tự mua thuốc điều trị.'
            : 'Lưu ý: Đánh giá này mang tính tham khảo tại thời điểm kiểm tra; nếu bạn có triệu chứng mệt mỏi, phù chân hoặc khó chịu kéo dài, hãy vẫn đi khám bác sĩ.'}
        </p>
      </section>

      {/* C. Biểu đồ đồng hồ mức độ nguy cơ ước tính & Chỉ số lọc cầu thận eGFR */}
      <div
        className={`result-comparison-grid reveal-block reveal-delay-0 ${
          result.egfr_value != null ? 'has-egfr' : ''
        }`}
      >
        <section className="result-card" aria-labelledby="result-score-heading">
          <h2 id="result-score-heading" className="result-section-heading">
            Mức độ nguy cơ ước tính
          </h2>

          <RiskGaugeChart
            score={result.probability_model_ckd}
            threshold={result.decision_threshold}
          />

          <div className="result-metrics-grid result-metrics-grid--compact">
            <div className="result-metric-box">
              <span className="result-metric-label">Mức độ nguy cơ ước tính</span>
              <span id="result-score-value" className="result-metric-value">
                {animatedRiskPercent}%
              </span>
            </div>

            <div className="result-metric-box">
              <span className="result-metric-label">Nhận định tổng quan</span>
              <span
                id="result-threshold-value"
                className="result-metric-value result-metric-value--sm"
              >
                {isCkdGroup ? 'Cần khám sớm' : 'Đang ổn định'}
              </span>
            </div>
          </div>

          <p className="result-score-note">
            <strong>Cách hiểu con số này:</strong> Mức ước tính{' '}
            <span className="result-inline-num">{riskPercent}%</span> giúp bạn hình dung
            mức độ cần lưu ý dựa trên 8 chỉ số vừa nhập, không phải kết luận chắc chắn về
            tình trạng bệnh lý. Bác sĩ sẽ kết hợp thêm thăm khám trực tiếp để chẩn đoán
            chính xác nhất cho bạn.
          </p>
        </section>

        {result.egfr_value != null &&
          result.egfr_stage &&
          result.egfr_explanation_vi && (
            <EgfrCard
              egfrValue={result.egfr_value}
              egfrStage={result.egfr_stage}
              egfrExplanationVi={result.egfr_explanation_vi}
              gender={gender}
            />
          )}
      </div>

      {/* C2. Các chỉ số ảnh hưởng chính */}
      {result.top_factors && result.top_factors.length > 0 && (
        <FactorImpactChart
          className="reveal-block reveal-delay-1"
          factors={result.top_factors}
          method={result.explanation_method}
        />
      )}

      {/* C2b. Trình mô phỏng What-If Interactive (không thay đổi kết quả gốc) */}
      <WhatIfSimulator
        className="reveal-block reveal-delay-2"
        originalPayload={submittedPayload}
        originalResult={result}
        gender={gender}
      />

      {/* C3. Lời khuyên chăm sóc & thăm khám an toàn */}
      {result.recommendations && result.recommendations.length > 0 && (
        <section
          className="result-card reveal-block reveal-delay-2"
          aria-labelledby="result-recommendations-heading"
        >
          <h2 id="result-recommendations-heading" className="result-section-heading">
            Lời khuyên chăm sóc &amp; trao đổi với bác sĩ
          </h2>
          <ul className="result-recommendations-list">
            {result.recommendations.map((rec) => {
              const friendlyRec = rec.replace(
                /kết quả mô hình nghiên cứu/gi,
                'kết quả tham khảo này'
              )
              return <li key={rec}>{friendlyRec}</li>
            })}
          </ul>
        </section>
      )}

      {/* D. 8 chỉ số bạn đã cung cấp */}
      <section
        className="result-card reveal-block reveal-delay-3"
        aria-labelledby="result-inputs-heading"
      >
        <h2 id="result-inputs-heading" className="result-section-heading">
          Tám chỉ số bạn đã cung cấp
        </h2>
        <p className="result-section-sub">
          Bảng tổng hợp đúng 8 chỉ số bạn vừa nhập để bạn tiện đối chiếu hoặc in mang theo
          khi đi khám bệnh.
        </p>

        <div className="result-features-columns">
          {renderSubmittedGroup('Thông tin cơ bản', basicFields, true)}
          {renderSubmittedGroup('Kết quả xét nghiệm', labFields)}
        </div>
      </section>

      {/* E. Lưu ý y khoa nhẹ nhàng dành cho người bệnh */}
      <section
        className="result-disclaimer-box reveal-block reveal-delay-3"
        role="note"
        aria-labelledby="result-disclaimer-heading"
      >
        <h2 id="result-disclaimer-heading" className="result-disclaimer-title">
          Lưu ý quan trọng khi xem kết quả
        </h2>
        <p className="result-disclaimer-lead">
          Trợ lý đánh giá nguy cơ giúp bạn đọc hiểu các chỉ số thận thuận tiện hơn tại
          nhà, nhưng không thay thế bác sĩ chuyên khoa.
        </p>
        <ul className="result-disclaimer-list">
          <li>
            <strong>Chỉ mang tính tham khảo:</strong> Kết quả được tổng hợp từ 8 chỉ số
            bạn nhập để gợi ý mức độ cần theo dõi, chưa thể thay thế kết luận khám bệnh
            trực tiếp.
          </li>
          <li>
            <strong>Luôn đối chiếu phiếu gốc:</strong> Khi đi khám, bạn nên mang theo
            phiếu xét nghiệm gốc của bệnh viện để bác sĩ xem đầy đủ đơn vị đo và tiền sử
            sức khỏe.
          </li>
          <li>
            <strong>Không tự ý dùng thuốc:</strong> Tuyệt đối không tự mua thuốc, thực
            phẩm chức năng hay tự ý ngưng thuốc đang uống khi chưa hỏi ý kiến bác sĩ.
          </li>
          <li>
            <strong>Quyền riêng tư của bạn:</strong> Thông tin sức khỏe luôn được giữ
            riêng tư. Kết quả chỉ được lưu vào sổ theo dõi trên thiết bị này khi bạn chủ
            động bấm nút lưu bên dưới.
          </li>
        </ul>
      </section>

      {/* E2. Tiện ích In phiếu kết quả & Lưu sổ theo dõi */}
      <div className="result-utility-bar reveal-block reveal-delay-3">
        <button
          id="result-print-btn"
          type="button"
          className="btn btn-secondary"
          onClick={handlePrint}
        >
          In phiếu kết quả mang đi khám
        </button>

        <button
          id="result-save-history-btn"
          type="button"
          className="btn btn-secondary"
          disabled={savingHistory || savedRecordId !== null}
          onClick={handleSaveHistory}
        >
          {savedRecordId !== null
            ? 'Đã lưu vào sổ theo dõi'
            : savingHistory
              ? 'Đang lưu...'
              : 'Lưu kết quả này để theo dõi sức khỏe về sau'}
        </button>
      </div>

      {saveError && (
        <div className="wizard-error" role="alert">
          {saveError}
        </div>
      )}

      {savedRecordId !== null && (
        <div id="history-saved-notice" className="wizard-ready-notice" role="status">
          <span>
            {user
              ? `Đã lưu kết quả này (lần #${savedRecordId}) vào tài khoản ${user.full_name}.`
              : 'Đã lưu tạm ở chế độ dùng thử. Đăng nhập để lưu trữ và theo dõi biểu đồ sức khỏe dài hạn trên mọi thiết bị.'}
          </span>
          {user && onOpenHistory ? (
            <button
              type="button"
              className="inline-link-btn"
              onClick={onOpenHistory}
            >
              Xem lịch sử theo dõi
            </button>
          ) : (
            !user && (
              <button
                type="button"
                className="inline-link-btn"
                onClick={() =>
                  openAuthModal(
                    'login',
                    'Đăng nhập để lưu trữ và theo dõi biểu đồ sức khỏe dài hạn trên mọi thiết bị.'
                  )
                }
              >
                Đăng nhập để lưu dài hạn
              </button>
            )
          )}
        </div>
      )}

      {/* F. Hành động tiếp theo */}
      <div className="wizard-actions result-actions">
        <button
          id="result-home-btn"
          type="button"
          className="btn btn-secondary"
          onClick={onRequestExitHome}
        >
          Quay về trang chủ
        </button>
        <div className="wizard-actions-right">
          <button
            id="result-restart-btn"
            type="button"
            className="btn btn-primary"
            onClick={onRequestRestart}
          >
            Kiểm tra lại
          </button>
        </div>
      </div>
    </section>
  )
}
