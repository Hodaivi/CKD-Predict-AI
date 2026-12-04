import type { CkdFieldName, CkdPredictPayload } from '../types/ckd.ts'

export interface ClinicalRedFlag {
  id: string
  field: CkdFieldName
  title: string
  measuredValue: string
  thresholdText: string
  detail: string
  actionHint: string
}

function formatViDecimal(val: number): string {
  return String(val).replace('.', ',')
}

/**
 * Đánh giá các ngưỡng lâm sàng nguy hiểm cấp tính (Clinical Red Flags)
 * từ 8 chỉ số đầu vào, chạy song song với mô hình dự đoán CKD-8.
 */
export function evaluateClinicalRedFlags(
  payload: CkdPredictPayload
): ClinicalRedFlag[] {
  const flags: ClinicalRedFlag[] = []

  // 1. Creatinine huyết thanh tăng rõ rệt (> 4.0 mg/dL)
  if (typeof payload.sc === 'number' && payload.sc > 4.0) {
    flags.push({
      id: 'redflag-sc-critical',
      field: 'sc',
      title: 'Creatinine huyết thanh tăng rất cao',
      measuredValue: `${formatViDecimal(payload.sc)} mg/dL`,
      thresholdText: 'Ngưỡng cảnh báo: > 4,0 mg/dL',
      detail:
        'Chỉ số Creatinine máu vượt xa ngưỡng an toàn thường gặp, gợi ý suy giảm chức năng lọc cầu thận rõ rệt hoặc tổn thương thận cấp/mạn cần đánh giá trực tiếp.',
      actionHint:
        'Nên đến cơ sở y tế có chuyên khoa Thận – Tiết niệu hoặc phòng khám Nội sớm để bác sĩ kiểm tra điện giải đồ, eGFR và xét nghiệm lại.',
    })
  }

  // 2. Huyết áp tâm trương rất cao (>= 120 mmHg)
  if (typeof payload.bp === 'number' && payload.bp >= 120) {
    flags.push({
      id: 'redflag-bp-critical',
      field: 'bp',
      title: 'Huyết áp tâm trương tăng rất cao',
      measuredValue: `${formatViDecimal(payload.bp)} mmHg`,
      thresholdText: 'Ngưỡng cảnh báo: ≥ 120 mmHg',
      detail:
        'Huyết áp tâm trương từ 120 mmHg trở lên tiềm ẩn nguy cơ tăng huyết áp cấp tính, có thể gây tổn thương cơ quan đích (thận, tim mạch, não).',
      actionHint:
        'Hãy đo lại huyết áp sau khi nghỉ ngơi 15 phút; nếu vẫn ở mức ≥ 120 mmHg hoặc kèm đau đầu, khó thở, đau ngực, cần đi khám y tế ngay.',
    })
  }

  // 3. Đường huyết tăng rất cao (>= 300 mg/dL) hoặc hạ đường huyết nguy hiểm (<= 54 mg/dL)
  if (typeof payload.bgr === 'number' && payload.bgr >= 300) {
    flags.push({
      id: 'redflag-bgr-high',
      field: 'bgr',
      title: 'Đường huyết tăng rất cao',
      measuredValue: `${formatViDecimal(payload.bgr)} mg/dL`,
      thresholdText: 'Ngưỡng cảnh báo: ≥ 300 mg/dL',
      detail:
        'Đường huyết tăng cao đáng kể (≥ 300 mg/dL) có thể dẫn đến mất nước hoặc rối loạn chuyển hóa cấp tính nếu không được kiểm soát kịp thời.',
      actionHint:
        'Liên hệ bác sĩ điều trị hoặc đến cơ sở y tế gần nhất để kiểm tra lại đường huyết và hướng dẫn xử trí an toàn.',
    })
  } else if (typeof payload.bgr === 'number' && payload.bgr <= 54) {
    flags.push({
      id: 'redflag-bgr-low',
      field: 'bgr',
      title: 'Hạ đường huyết mức độ nguy hiểm',
      measuredValue: `${formatViDecimal(payload.bgr)} mg/dL`,
      thresholdText: 'Ngưỡng cảnh báo: ≤ 54 mg/dL',
      detail:
        'Đường huyết dưới hoặc bằng 54 mg/dL là mức hạ đường huyết đáng kể, dễ gây choáng váng, run tay chân, lú lẫn.',
      actionHint:
        'Cần kiểm tra lại ngay và trao đổi với nhân viên y tế; nếu có biểu hiện mệt lả, vã mồ hôi hoặc lơ mơ, cần được hỗ trợ y tế ngay.',
    })
  }

  // 4. Hemoglobin thấp nặng (< 8.0 g/dL)
  if (typeof payload.hemo === 'number' && payload.hemo < 8.0) {
    flags.push({
      id: 'redflag-hemo-critical',
      field: 'hemo',
      title: 'Thiếu máu mức độ nặng (Hemoglobin thấp)',
      measuredValue: `${formatViDecimal(payload.hemo)} g/dL`,
      thresholdText: 'Ngưỡng cảnh báo: < 8,0 g/dL',
      detail:
        'Nồng độ Hemoglobin dưới 8,0 g/dL phản ánh tình trạng thiếu máu rõ rệt, thường gặp khi chức năng tạo hồng cầu liên quan đến thận bị ảnh hưởng hoặc mất máu.',
      actionHint:
        'Cần đi khám chuyên khoa sớm để xác định nguyên nhân thiếu máu và cân nhắc điều trị hỗ trợ phù hợp.',
    })
  }

  return flags
}
