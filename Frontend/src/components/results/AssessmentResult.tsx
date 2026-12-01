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
import { CheckCircleIcon, ShieldCheckIcon } from '../Icons.tsx'
import { SpatialCard3D } from '../spatial/SpatialCard3D.tsx'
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
  const [inputsExpanded, setInputsExpanded] = useState(false)

  const isCkdGroup = result.predicted_group === 'ckd'
  const score = result.probability_model_ckd
  const riskPercent = Math.round(score * 100)
  const riskTone: 'low' | 'mid' | 'high' =
    score < result.decision_threshold ? 'low' : score < 0.65 ? 'mid' : 'high'

  const hasEgfr =
    result.egfr_value != null &&
    Boolean(result.egfr_stage) &&
    Boolean(result.egfr_explanation_vi)
  const hasFactors = Boolean(result.top_factors && result.top_factors.length > 0)
  const hasRecommendations = Boolean(
    result.recommendations && result.recommendations.length > 0
  )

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
    includeGenderRow = false,
    tone: 'teal' | 'sky' = 'teal'
  ) => (
    <div className={`result-feature-group result-feature-group--${tone}`}>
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
    <div className="result-panel" aria-labelledby="result-heading">
      {/* Tiêu đề trang Kết quả */}
      <header className="result-header reveal-block reveal-delay-0">
        <div className="result-eyebrow-row">
          <span className="result-eyebrow">
            <ShieldCheckIcon size={17} />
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

      {/* Hàng 1: Tổng quan Nguy cơ (7 cột) & Chỉ số eGFR (5 cột) */}
      <div
        className={`result-row-overview reveal-block reveal-delay-0 ${
          hasEgfr ? 'has-egfr' : ''
        }`}
      >
        <SpatialCard3D
          as="section"
          stretch
          maxTiltDeg={4.5}
          glowColor={
            riskTone === 'low' ? 'emerald' : riskTone === 'mid' ? 'amber' : 'rose'
          }
          className="result-col-gauge"
          bodyClassName={`result-surface result-accent-top risk-tone--${riskTone} result-overview-card`}
          aria-labelledby="result-score-heading"
        >
          <div className="result-overview-head spatial-z-1">
            <h2 id="result-score-heading" className="result-section-heading">
              Kết quả đánh giá nguy cơ từ hệ thống
            </h2>
            <span
              id="result-threshold-value"
              className={`result-status-chip risk-badge--${riskTone}`}
            >
              {isCkdGroup ? 'Cần khám sớm' : 'Đang ổn định'}
            </span>
          </div>

          <RiskGaugeChart
            score={score}
            threshold={result.decision_threshold}
            scoreValueId="result-score-value"
          />

          <div className={`result-overview-summary risk-tint--${riskTone} spatial-z-1`}>
            <h3 id="result-group-heading" className="result-overview-headline">
              {isCkdGroup
                ? 'Bạn nên mang phiếu xét nghiệm đi khám chuyên khoa để kiểm tra kỹ hơn'
                : 'Các chỉ số hiện tại đang ở mức ổn định, tiếp tục theo dõi định kỳ'}
            </h3>
            <p className="result-overview-text">
              {isCkdGroup
                ? `Mức ước tính ${riskPercent}% cho thấy có một số chỉ số đáng lưu ý cần bác sĩ Nội hoặc Thận – Tiết niệu xem trực tiếp. Kết quả này chỉ giúp tham khảo sớm, không phải kết luận chẩn đoán.`
                : `Mức ước tính ${riskPercent}% hiện chưa ghi nhận dấu hiệu nguy cơ nổi bật từ 8 chỉ số vừa nhập. Hãy duy trì lối sống lành mạnh và thăm khám định kỳ cùng bác sĩ.`}
            </p>
          </div>
        </SpatialCard3D>

        {hasEgfr &&
          result.egfr_value != null &&
          result.egfr_stage &&
          result.egfr_explanation_vi && (
            <div className="result-col-egfr">
              <EgfrCard
                egfrValue={result.egfr_value}
                egfrStage={result.egfr_stage}
                egfrExplanationVi={result.egfr_explanation_vi}
                gender={gender}
              />
            </div>
          )}
      </div>

      {/* Thanh công cụ hành động đặt ngay dưới Hàng 1 để thao tác nhanh */}
      <div className="result-action-bar no-print reveal-block reveal-delay-1">
        <div className="result-action-primary-group">
          <button
            id="result-save-history-btn"
            type="button"
            className="btn result-btn-save"
            disabled={savingHistory || savedRecordId !== null}
            onClick={handleSaveHistory}
          >
            {savedRecordId !== null
              ? 'Đã lưu vào lịch sử theo dõi'
              : savingHistory
                ? 'Đang lưu...'
                : 'Lưu vào lịch sử theo dõi'}
          </button>

          <button
            id="result-print-btn"
            type="button"
            className="btn result-btn-print"
            onClick={handlePrint}
          >
            In / Xuất phiếu kết quả PDF
          </button>

          <button
            id="result-restart-btn"
            type="button"
            className="btn btn-secondary result-btn-restart"
            onClick={onRequestRestart}
          >
            Kiểm tra lại từ đầu
          </button>
        </div>

        <button
          id="result-home-btn"
          type="button"
          className="result-btn-home"
          onClick={onRequestExitHome}
        >
          Quay về trang chủ
        </button>
      </div>

      {saveError && (
        <div className="wizard-error no-print" role="alert">
          {saveError}
        </div>
      )}

      {savedRecordId !== null && (
        <div
          id="history-saved-notice"
          className="wizard-ready-notice no-print"
          role="status"
        >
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

      {/* Hàng 2: Yếu tố ảnh hưởng (Trái) & Khuyến nghị chăm sóc (Phải) */}
      {(hasFactors || hasRecommendations) && (
        <div
          className={`result-row-details ${
            hasFactors && hasRecommendations ? 'has-both' : ''
          }`}
        >
          {hasFactors && result.top_factors && (
            <FactorImpactChart
              className="reveal-block reveal-delay-1"
              factors={result.top_factors}
              method={result.explanation_method}
            />
          )}

          {hasRecommendations && result.recommendations && (
            <section
              className="result-surface result-recommendations-card reveal-block reveal-delay-2"
              aria-labelledby="result-recommendations-heading"
            >
              <div>
                <h2 id="result-recommendations-heading" className="result-section-heading">
                  Khuyến nghị chăm sóc sức khỏe &amp; Bước tiếp theo
                </h2>
                <p className="result-section-sub">
                  Những gợi ý thiết thực giúp bạn trao đổi hiệu quả hơn khi đi khám bác sĩ.
                </p>
              </div>

              <ul className="result-recommendations-list">
                {result.recommendations.map((rec) => {
                  const friendlyRec = rec.replace(
                    /kết quả mô hình nghiên cứu/gi,
                    'kết quả tham khảo này'
                  )
                  return (
                    <li key={rec} className="result-rec-item">
                      <span className="result-rec-icon" aria-hidden="true">
                        <CheckCircleIcon size={16} />
                      </span>
                      <span className="result-rec-text">{friendlyRec}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Hàng 3a: Bộ mô phỏng What-If (viền nét đứt / nền phụ dịu) */}
      <WhatIfSimulator
        className="reveal-block reveal-delay-2"
        originalPayload={submittedPayload}
        originalResult={result}
        gender={gender}
      />

      {/* Hàng 3b: Tám chỉ số đã cung cấp (Thu gọn mặc định, tự động mở khi in PDF) */}
      <section
        className="result-surface result-inputs-card reveal-block reveal-delay-3"
        aria-labelledby="result-inputs-heading"
      >
        <button
          type="button"
          className="result-accordion-trigger"
          aria-expanded={inputsExpanded}
          aria-controls="result-inputs-panel"
          onClick={() => setInputsExpanded((prev) => !prev)}
        >
          <div className="result-inputs-header">
            <h2 id="result-inputs-heading" className="result-section-heading">
              Xem lại chi tiết 8 chỉ số đã nhập
            </h2>
            <p className="result-section-sub">
              Đối chiếu các giá trị bạn vừa cung cấp hoặc in mang theo khi đi khám bác sĩ.
            </p>
          </div>
          <span className="result-accordion-meta">
            <span className="result-accordion-count">8 chỉ số</span>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`result-accordion-chevron ${inputsExpanded ? 'is-open' : ''}`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </button>

        <div
          id="result-inputs-panel"
          className={`result-accordion-panel ${inputsExpanded ? 'is-open' : ''}`}
        >
          <div className="result-accordion-inner">
            <div className="result-features-columns">
              {renderSubmittedGroup('Thông tin cơ bản', basicFields, true, 'teal')}
              {renderSubmittedGroup('Kết quả xét nghiệm', labFields, false, 'sky')}
            </div>
          </div>
        </div>
      </section>

      {/* Hàng 3c: Khung miễn trừ trách nhiệm y tế nền trung tính ở dưới cùng */}
      <section
        className="result-disclaimer-box reveal-block reveal-delay-3"
        role="note"
        aria-labelledby="result-disclaimer-heading"
      >
        <h2 id="result-disclaimer-heading" className="result-disclaimer-title">
          Miễn trừ trách nhiệm &amp; Lưu ý y khoa
        </h2>
        <p className="result-disclaimer-lead">
          KidneyCare là công cụ hỗ trợ đọc hiểu chỉ số tại nhà, không thay thế việc thăm
          khám và chẩn đoán trực tiếp của bác sĩ chuyên khoa.
        </p>
        <ul className="result-disclaimer-list">
          <li>
            <strong>Chỉ mang tính tham khảo:</strong> Kết quả được tổng hợp từ 8 chỉ số
            bạn nhập để gợi ý mức độ theo dõi, không phải kết luận bệnh lý.
          </li>
          <li>
            <strong>Luôn mang theo phiếu gốc:</strong> Khi đi khám, bạn nên mang phiếu xét
            nghiệm gốc của bệnh viện để bác sĩ đối chiếu đầy đủ đơn vị đo và bệnh sử.
          </li>
          <li>
            <strong>Không tự ý điều trị:</strong> Tuyệt đối không tự mua thuốc, thực phẩm
            chức năng hoặc tự ý ngưng thuốc đang dùng khi chưa có chỉ định của bác sĩ.
          </li>
        </ul>
      </section>
    </div>
  )
}
