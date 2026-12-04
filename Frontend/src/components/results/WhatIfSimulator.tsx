import { useEffect, useState } from 'react'
import { ApiError } from '../../services/apiClient.ts'
import { predictCkd } from '../../services/ckdApi.ts'
import type {
  BiologicalSex,
  CkdPredictPayload,
  CkdPredictResponse,
} from '../../types/ckd.ts'
import { useCountUp } from '../../utils/useCountUp.ts'

interface WhatIfSimulatorProps {
  originalPayload: CkdPredictPayload
  originalResult: CkdPredictResponse
  gender?: BiologicalSex
  className?: string
}

interface SimValues {
  bp: number
  bgr: number
  sc: number
  hemo: number
}

function formatViNumber(val: number, decimals = 1): string {
  const num = Number.isInteger(val) ? String(val) : val.toFixed(decimals)
  return num.replace('.', ',').replace(/,0$/, '')
}

export function WhatIfSimulator({
  originalPayload,
  originalResult,
  gender,
  className,
}: WhatIfSimulatorProps) {
  const [simValues, setSimValues] = useState<SimValues>(() => ({
    bp: originalPayload.bp,
    bgr: originalPayload.bgr,
    sc: originalPayload.sc,
    hemo: originalPayload.hemo,
  }))
  const [simResult, setSimResult] = useState<CkdPredictResponse | null>(null)
  const [simLoading, setSimLoading] = useState(false)
  const [simError, setSimError] = useState<string | null>(null)

  const isModified =
    simValues.bp !== originalPayload.bp ||
    simValues.bgr !== originalPayload.bgr ||
    simValues.sc !== originalPayload.sc ||
    simValues.hemo !== originalPayload.hemo

  useEffect(() => {
    if (!isModified) return

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setSimLoading(true)
      setSimError(null)
      try {
        const nextPayload: CkdPredictPayload = {
          age: originalPayload.age,
          htn: originalPayload.htn,
          dm: originalPayload.dm,
          al: originalPayload.al,
          bp: simValues.bp,
          bgr: simValues.bgr,
          sc: simValues.sc,
          hemo: simValues.hemo,
          ...(gender ? { gender } : {}),
        }
        const res = await predictCkd(nextPayload, { signal: controller.signal })
        if (!controller.signal.aborted) {
          setSimResult(res)
        }
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof ApiError && err.code === 'ABORTED')
        ) {
          return
        }
        setSimError('Không thể cập nhật mô phỏng lúc này. Vui lòng thử kéo lại.')
      } finally {
        if (!controller.signal.aborted) {
          setSimLoading(false)
        }
      }
    }, 300)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [isModified, simValues, originalPayload, gender])

  const handleSliderChange = (field: keyof SimValues, rawVal: string) => {
    const num = Number(rawVal)
    if (!Number.isFinite(num)) return
    const next = { ...simValues, [field]: num }
    setSimValues(next)
    setSimError(null)

    const matchesOriginal =
      next.bp === originalPayload.bp &&
      next.bgr === originalPayload.bgr &&
      next.sc === originalPayload.sc &&
      next.hemo === originalPayload.hemo

    if (matchesOriginal) {
      setSimResult(null)
      setSimLoading(false)
    }
  }

  const handleReset = () => {
    setSimValues({
      bp: originalPayload.bp,
      bgr: originalPayload.bgr,
      sc: originalPayload.sc,
      hemo: originalPayload.hemo,
    })
    setSimResult(null)
    setSimLoading(false)
    setSimError(null)
  }

  const originalPct = Number((originalResult.probability_model_ckd * 100).toFixed(1))
  const originalPctText = formatViNumber(originalPct, 1)
  const activeResult = isModified && simResult ? simResult : originalResult
  const simPct = Number((activeResult.probability_model_ckd * 100).toFixed(1))
  const simPctText = formatViNumber(simPct, 1)
  const animatedSimPct = useCountUp(simPct, {
    durationMs: 420,
    decimals: 1,
    startFromZero: false,
  })
  const animatedSimPctText = animatedSimPct.toFixed(1).replace('.', ',')
  const deltaPct = Number((simPct - originalPct).toFixed(1))
  const absDeltaPctText = formatViNumber(Math.abs(deltaPct), 1)
  const signedDeltaPctText = formatViNumber(deltaPct, 1)

  const bpMin = Math.min(60, Math.floor(originalPayload.bp))
  const bpMax = Math.max(180, Math.ceil(originalPayload.bp))
  const bgrMin = Math.min(70, Math.floor(originalPayload.bgr))
  const bgrMax = Math.max(350, Math.ceil(originalPayload.bgr))
  const scMin = Math.min(0.4, Number(originalPayload.sc.toFixed(1)))
  const scMax = Math.max(6.0, Number(Math.ceil(originalPayload.sc).toFixed(1)))
  const hemoMin = Math.min(7.0, Number(Math.floor(originalPayload.hemo).toFixed(1)))
  const hemoMax = Math.max(18.0, Number(Math.ceil(originalPayload.hemo).toFixed(1)))

  return (
    <section
      id="whatif-simulator-card"
      className={`whatif-card no-print ${className ?? ''}`.trim()}
      aria-labelledby="whatif-heading"
    >
      <div className="whatif-header">
        <div>
          <span className="whatif-mode-pill">
            Mô phỏng giả lập · Không ảnh hưởng kết quả gốc
          </span>
          <h2 id="whatif-heading" className="result-section-heading">
            Thử nghiệm: Nguy cơ sẽ thay đổi thế nào nếu các chỉ số tốt hơn?
          </h2>
          <p className="result-section-sub">
            Kéo các thanh trượt dưới đây (hạ huyết áp, kiểm soát đường huyết hoặc cải thiện
            Creatinine) để xem mức nguy cơ ước tính thay đổi ra sao theo thời gian thực.
          </p>
        </div>
        <button
          id="whatif-reset-btn"
          type="button"
          className="btn btn-secondary whatif-reset-btn"
          disabled={!isModified}
          onClick={handleReset}
        >
          Đặt lại về chỉ số gốc của tôi
        </button>
      </div>

      {/* So sánh Trước & Sau */}
      <div className="whatif-compare-panel" aria-live="polite">
        <div className="whatif-compare-box">
          <span className="whatif-compare-label">Mức nguy cơ ban đầu</span>
          <strong id="whatif-orig-pct" className="whatif-compare-value">
            {originalPctText}%
          </strong>
          {originalResult.egfr_value != null && (
            <span className="whatif-compare-sub">
              eGFR gốc: {formatViNumber(originalResult.egfr_value)} mL/phút/1,73m²
            </span>
          )}
        </div>

        <div className="whatif-compare-arrow" aria-hidden="true">
          →
        </div>

        <div className="whatif-compare-box whatif-compare-box--sim">
          <span className="whatif-compare-label">
            Mức nguy cơ sau khi cải thiện
            {simLoading ? ' (đang tính...)' : ''}
          </span>
          <strong
            id="whatif-sim-pct"
            className={`whatif-compare-value ${
              deltaPct < 0 ? 'is-improved' : deltaPct > 0 ? 'is-higher' : ''
            }`}
          >
            {animatedSimPctText}%
          </strong>
          {activeResult.egfr_value != null && (
            <span id="whatif-sim-egfr" className="whatif-compare-sub">
              eGFR mô phỏng: {formatViNumber(activeResult.egfr_value)} mL/phút/1,73m²
            </span>
          )}
        </div>
      </div>

      <div
        id="whatif-delta-banner"
        className={`whatif-delta-banner ${
          !isModified
            ? 'is-neutral'
            : deltaPct < 0
              ? 'is-improved'
              : deltaPct > 0
                ? 'is-higher'
                : 'is-neutral'
        }`}
      >
        <span
          key={`delta-${isModified}-${simLoading ? 'busy' : `${simPct}-${deltaPct}`}`}
          className={`whatif-delta-content ${isModified && !simLoading ? 'is-bouncing' : ''}`}
        >
          {!isModified
            ? 'Kéo bất kỳ thanh trượt nào bên dưới để mô phỏng sự thay đổi chỉ số sức khỏe.'
            : simLoading
              ? 'Đang tính toán mức nguy cơ giả lập...'
              : deltaPct < 0
                ? `Giảm từ ${originalPctText}% xuống còn ${simPctText}% — Giảm ${absDeltaPctText}% nguy cơ`
                : deltaPct > 0
                  ? `Tăng từ ${originalPctText}% lên ${simPctText}% (+${signedDeltaPctText}% mức nguy cơ)`
                  : `Mức nguy cơ giữ nguyên ở ${simPctText}% với tổ hợp chỉ số này`}
        </span>
      </div>

      {simError && (
        <div className="wizard-error" role="alert">
          {simError}
        </div>
      )}

      {/* 4 thanh trượt cho các chỉ số có thể cải thiện */}
      <div className="whatif-sliders-grid">
        <div className="whatif-slider-item">
          <div className="whatif-slider-top">
            <label htmlFor="whatif-slider-bp" className="whatif-slider-label">
              Huyết áp tâm trương (mmHg)
            </label>
            <span className="whatif-slider-val">{formatViNumber(simValues.bp, 0)} mmHg</span>
          </div>
          <input
            id="whatif-slider-bp"
            type="range"
            min={bpMin}
            max={bpMax}
            step={1}
            value={simValues.bp}
            onChange={(e) => handleSliderChange('bp', e.target.value)}
            className="whatif-range"
          />
          <div className="whatif-slider-bounds">
            <span>{bpMin}</span>
            <span>Gốc: {formatViNumber(originalPayload.bp, 0)} mmHg</span>
            <span>{bpMax}</span>
          </div>
        </div>

        <div className="whatif-slider-item">
          <div className="whatif-slider-top">
            <label htmlFor="whatif-slider-bgr" className="whatif-slider-label">
              Đường huyết ngẫu nhiên (mg/dL)
            </label>
            <span className="whatif-slider-val">
              {formatViNumber(simValues.bgr, 0)} mg/dL
            </span>
          </div>
          <input
            id="whatif-slider-bgr"
            type="range"
            min={bgrMin}
            max={bgrMax}
            step={1}
            value={simValues.bgr}
            onChange={(e) => handleSliderChange('bgr', e.target.value)}
            className="whatif-range"
          />
          <div className="whatif-slider-bounds">
            <span>{bgrMin}</span>
            <span>Gốc: {formatViNumber(originalPayload.bgr, 0)} mg/dL</span>
            <span>{bgrMax}</span>
          </div>
        </div>

        <div className="whatif-slider-item">
          <div className="whatif-slider-top">
            <label htmlFor="whatif-slider-sc" className="whatif-slider-label">
              Creatinine máu (mg/dL)
            </label>
            <span className="whatif-slider-val">{formatViNumber(simValues.sc)} mg/dL</span>
          </div>
          <input
            id="whatif-slider-sc"
            type="range"
            min={scMin}
            max={scMax}
            step={0.1}
            value={simValues.sc}
            onChange={(e) => handleSliderChange('sc', e.target.value)}
            className="whatif-range"
          />
          <div className="whatif-slider-bounds">
            <span>{formatViNumber(scMin)}</span>
            <span>Gốc: {formatViNumber(originalPayload.sc)} mg/dL</span>
            <span>{formatViNumber(scMax)}</span>
          </div>
        </div>

        <div className="whatif-slider-item">
          <div className="whatif-slider-top">
            <label htmlFor="whatif-slider-hemo" className="whatif-slider-label">
              Huyết sắc tố Hemoglobin (g/dL)
            </label>
            <span className="whatif-slider-val">{formatViNumber(simValues.hemo)} g/dL</span>
          </div>
          <input
            id="whatif-slider-hemo"
            type="range"
            min={hemoMin}
            max={hemoMax}
            step={0.1}
            value={simValues.hemo}
            onChange={(e) => handleSliderChange('hemo', e.target.value)}
            className="whatif-range"
          />
          <div className="whatif-slider-bounds">
            <span>{formatViNumber(hemoMin)}</span>
            <span>Gốc: {formatViNumber(originalPayload.hemo)} g/dL</span>
            <span>{formatViNumber(hemoMax)}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
