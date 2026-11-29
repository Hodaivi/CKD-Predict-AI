interface AssessmentProgressProps {
  currentStepIndex: number // 0..7 for 8 questions, 8 for review
  totalQuestions: number
  completedCount: number // Số thông số thực sự đã hoàn thành & hợp lệ (0..8)
  currentLabel: string
  currentPhase?: 1 | 2 | 3
  isReview: boolean
}

const PHASES = [
  { id: 1, title: '1. Cơ bản & Bệnh sử' },
  { id: 2, title: '2. Nước tiểu & Huyết áp' },
  { id: 3, title: '3. Xét nghiệm máu' },
] as const

export function AssessmentProgress({
  currentStepIndex,
  totalQuestions,
  completedCount,
  currentLabel,
  currentPhase,
  isReview,
}: AssessmentProgressProps) {
  const clampedCompleted = Math.max(0, Math.min(totalQuestions, completedCount))
  const percentage = Math.round((clampedCompleted / totalQuestions) * 100)
  const progressLabel = isReview
    ? `Tiến độ hoàn thành: ${clampedCompleted} trên ${totalQuestions} thông số`
    : `Tiến độ đánh giá: đã hoàn thành ${clampedCompleted} trên ${totalQuestions} thông số, đang ở câu hỏi ${currentStepIndex + 1}`

  return (
    <div className="wizard-progress" aria-label="Tiến độ đánh giá">
      <ol className="wizard-phase-bar" aria-label="Các nhóm thông tin đánh giá">
        {PHASES.map((phase) => {
          const isCurrent = !isReview && currentPhase === phase.id
          const isDone = isReview || (currentPhase !== undefined && currentPhase > phase.id)
          return (
            <li
              key={phase.id}
              className={`wizard-phase-pill ${isCurrent ? 'is-current' : ''} ${
                isDone ? 'is-done' : ''
              }`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              {phase.title}
            </li>
          )
        })}
      </ol>

      <div className="wizard-progress-meta">
        <span className="wizard-progress-step">
          {isReview
            ? `Kiểm tra lại · Đã hoàn thành ${clampedCompleted}/${totalQuestions} thông số`
            : `Câu hỏi ${currentStepIndex + 1} / ${totalQuestions} · Đã xong ${clampedCompleted}/${totalQuestions}`}
        </span>
        <span className="wizard-progress-label">{currentLabel}</span>
      </div>
      <div
        className="wizard-progress-track"
        role="progressbar"
        aria-label={progressLabel}
        aria-valuemin={0}
        aria-valuemax={totalQuestions}
        aria-valuenow={clampedCompleted}
        aria-valuetext={`${clampedCompleted} trên ${totalQuestions} thông số đã hoàn thành (${percentage}%)`}
      >
        <div
          className={`wizard-progress-fill ${percentage > 0 ? 'has-progress' : ''}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
