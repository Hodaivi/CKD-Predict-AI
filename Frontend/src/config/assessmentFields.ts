import type {
  CkdFieldGroup,
  CkdFieldKind,
  CkdFieldName,
  CkdFormValues,
} from '../types/ckd.ts'

export const CKD_MODEL_THRESHOLD = 0.35 as const

export const CKD_FEATURE_ORDER: readonly CkdFieldName[] = [
  'age',
  'htn',
  'dm',
  'bp',
  'sc',
  'al',
  'bgr',
  'hemo',
] as const

/**
 * Giá trị khởi tạo rỗng hoàn toàn: không tự điền số mặc định,
 * không tự chọn Có/Không, không tự gán 0 cho albumin.
 */
export const INITIAL_CKD_FORM_VALUES: CkdFormValues = {
  age: '',
  htn: '',
  dm: '',
  bp: '',
  sc: '',
  al: '',
  bgr: '',
  hemo: '',
}

export interface SamplePreset {
  id: 'healthy' | 'high_risk'
  label: string
  badge: string
  description: string
  values: CkdFormValues
}

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: 'healthy',
    label: 'Dùng thử: Ví dụ người khỏe mạnh',
    badge: 'Ví dụ minh họa chỉ số ổn định',
    description: '25 tuổi, không có bệnh nền, các chỉ số máu và nước tiểu đều ổn định.',
    values: {
      age: '25',
      htn: 'no',
      dm: 'no',
      bp: '75',
      sc: '0.9',
      al: '0',
      bgr: '95',
      hemo: '14.5',
    },
  },
  {
    id: 'high_risk',
    label: 'Dùng thử: Ví dụ người có chỉ số bất thường',
    badge: 'Ví dụ minh họa có chỉ số bất thường',
    description: '70 tuổi, có tăng huyết áp và tiểu đường, Creatinine 2,5 mg/dL, đạm niệu mức 3.',
    values: {
      age: '70',
      htn: 'yes',
      dm: 'yes',
      bp: '95',
      sc: '2.5',
      al: '3',
      bgr: '180',
      hemo: '10.2',
    },
  },
] as const

export interface FieldOption {
  value: string
  label: string
}

export interface SliderConfig {
  min: number
  max: number
  step: number
}

export interface AssessmentFieldConfig {
  name: CkdFieldName
  order: number
  phase: 1 | 2 | 3
  label: string
  questionTitle: string
  inputLabel: string
  shortLabel: string
  group: CkdFieldGroup
  kind: CkdFieldKind
  unit?: string
  min?: number
  max?: number
  inputMode?: 'numeric' | 'decimal'
  placeholder?: string
  helperText: string
  rangeNote: string
  plainTooltip?: string
  referenceRangeNote?: string
  sliderConfig?: SliderConfig
  requiresUciCompatibilityConfirm?: boolean
  options?: readonly FieldOption[]
}

export const ASSESSMENT_FIELDS: readonly AssessmentFieldConfig[] = [
  {
    name: 'age',
    order: 1,
    phase: 1,
    label: 'Tuổi',
    questionTitle: 'Người được đánh giá hiện bao nhiêu tuổi?',
    inputLabel: 'Số tuổi',
    shortLabel: 'Tuổi',
    group: 'personal_and_bp',
    kind: 'integer',
    unit: 'năm',
    min: 1,
    max: 110,
    inputMode: 'numeric',
    placeholder: 'Ví dụ: 55',
    helperText: 'Nhập số tuổi tròn năm. Nếu chưa rõ, bạn có thể chọn Tôi không biết.',
    rangeNote: 'Phạm vi nhập hợp lệ: 1 – 110 tuổi.',
    plainTooltip:
      'Tuổi tác giúp trợ lý sức khỏe đánh giá đúng nguy cơ suy giảm chức năng thận tự nhiên theo thời gian.',
    referenceRangeNote: 'Gợi ý: Bạn có thể kéo thanh trượt bên trên hoặc gõ trực tiếp số tuổi.',
    sliderConfig: { min: 1, max: 110, step: 1 },
  },
  {
    name: 'htn',
    order: 2,
    phase: 1,
    label: 'Tiền sử tăng huyết áp',
    questionTitle: 'Bạn hoặc người thân có từng được chẩn đoán tăng huyết áp không?',
    inputLabel: 'Tiền sử tăng huyết áp',
    shortLabel: 'Tăng huyết áp',
    group: 'personal_and_bp',
    kind: 'yes_no',
    helperText:
      'Chỉ chọn Có hoặc Không nếu đã từng được bác sĩ chẩn đoán hoặc đang uống thuốc huyết áp, không tự đoán qua một lần đo.',
    rangeNote:
      'Nếu chưa chắc chắn, bạn hãy chọn Tôi không biết và hỏi lại người thân hoặc bác sĩ.',
    plainTooltip:
      'Huyết áp cao kéo dài làm tăng áp lực lên các mạch máu nhỏ trong thận, dễ khiến thận mệt mỏi theo thời gian.',
    options: [
      { value: 'yes', label: 'Có' },
      { value: 'no', label: 'Không' },
    ],
  },
  {
    name: 'dm',
    order: 3,
    phase: 1,
    label: 'Tiền sử tiểu đường (đái tháo đường)',
    questionTitle: 'Bạn hoặc người thân có tiền sử tiểu đường không?',
    inputLabel: 'Tiền sử tiểu đường',
    shortLabel: 'Tiểu đường',
    group: 'personal_and_bp',
    kind: 'yes_no',
    helperText:
      'Chỉ chọn Có hoặc Không dựa trên sổ khám bệnh hoặc đơn thuốc điều trị tiểu đường từ bác sĩ.',
    rangeNote:
      'Nếu chưa được bác sĩ chẩn đoán rõ, bạn hãy chọn Tôi không biết.',
    plainTooltip:
      'Đường máu tăng cao lâu ngày có thể làm tổn thương bộ lọc của thận; đây là một trong những yếu tố nguy cơ phổ biến nhất.',
    options: [
      { value: 'yes', label: 'Có' },
      { value: 'no', label: 'Không' },
    ],
  },
  {
    name: 'bp',
    order: 4,
    phase: 2,
    label: 'Huyết áp',
    questionTitle: 'Chỉ số huyết áp ghi trên phiếu khám là bao nhiêu?',
    inputLabel: 'Huyết áp',
    shortLabel: 'Huyết áp',
    group: 'personal_and_bp',
    kind: 'float',
    unit: 'mmHg',
    min: 30,
    max: 250,
    inputMode: 'decimal',
    placeholder: 'Nhập một con số (mmHg)',
    helperText:
      'Chỉ nhập một giá trị huyết áp đơn (mmHg) đã được bác sĩ hoặc phiếu khám ghi rõ (không nhập dạng 120/80 và không dùng dấu chấm/phẩy hàng nghìn).',
    rangeNote:
      'Phạm vi nhập hợp lệ: 30 – 250 mmHg. Nếu phiếu khám ghi hai số, hãy hỏi nhân viên y tế giá trị cần đối chiếu.',
    plainTooltip:
      'Chỉ số huyết áp đơn giúp hệ thống đánh giá áp lực máu tác động lên mạch máu thận.',
    referenceRangeNote:
      'Tham khảo: Mức huyết áp bình thường của người trưởng thành thường nằm trong khoảng ổn định tùy theo tuổi và hướng dẫn của bác sĩ.',
    sliderConfig: { min: 40, max: 200, step: 1 },
    requiresUciCompatibilityConfirm: true,
  },
  {
    name: 'sc',
    order: 5,
    phase: 3,
    label: 'Creatinine máu',
    questionTitle: 'Chỉ số Creatinine máu trên phiếu xét nghiệm là bao nhiêu?',
    inputLabel: 'Chỉ số Creatinine',
    shortLabel: 'Creatinine',
    group: 'lab_results',
    kind: 'float',
    unit: 'mg/dL',
    min: 0.1,
    max: 100,
    inputMode: 'decimal',
    placeholder: 'Ví dụ: 1.1 hoặc 1,1',
    helperText:
      'Nhập đúng số Creatinine máu theo đơn vị mg/dL (dùng dấu chấm hoặc phẩy cho số lẻ, không dùng dấu phân cách hàng nghìn).',
    rangeNote:
      'Phạm vi nhập hợp lệ: 0.1 – 100 mg/dL. Nếu phiếu ghi đơn vị khác, không nên tự quy đổi.',
    plainTooltip:
      'Creatinine là chất thải từ cơ bắp được thận lọc thải mỗi ngày. Khi khả năng lọc của thận suy giảm, chỉ số này trong máu sẽ tăng lên.',
    referenceRangeNote:
      'Tham khảo chung ở người lớn: khoảng 0,6 – 1,3 mg/dL (có thể khác nhẹ tùy phòng xét nghiệm và giới tính).',
    sliderConfig: { min: 0.1, max: 15, step: 0.1 },
  },
  {
    name: 'al',
    order: 6,
    phase: 2,
    label: 'Albumin nước tiểu',
    questionTitle: 'Mức đạm (Albumin) nước tiểu theo thang 0 – 5 là bao nhiêu?',
    inputLabel: 'Mức Albumin nước tiểu',
    shortLabel: 'Albumin nước tiểu',
    group: 'lab_results',
    kind: 'integer',
    unit: 'mức 0 – 5',
    min: 0,
    max: 5,
    inputMode: 'numeric',
    placeholder: 'Chọn mức 0 – 5',
    helperText:
      'Chọn mức đạm niệu từ 0 đến 5 theo thang ghi trên phiếu xét nghiệm. Không tự quy đổi từ chỉ số định lượng khác.',
    rangeNote:
      'Mức 0 là bình thường (khác với bỏ trống). Nếu phiếu dùng ký hiệu khác, bạn hãy chọn Tôi không biết.',
    plainTooltip:
      'Albumin là một loại đạm quan trọng trong máu. Khi thận khỏe, đạm được giữ lại; nếu thận bị tổn thương, đạm có thể thoát ra nước tiểu.',
    referenceRangeNote:
      'Tham khảo chung: Mức 0 cho thấy không phát hiện đạm bất thường trong mẫu nước tiểu.',
    requiresUciCompatibilityConfirm: true,
    options: [
      { value: '0', label: 'Mức 0' },
      { value: '1', label: 'Mức 1' },
      { value: '2', label: 'Mức 2' },
      { value: '3', label: 'Mức 3' },
      { value: '4', label: 'Mức 4' },
      { value: '5', label: 'Mức 5' },
    ],
  },
  {
    name: 'bgr',
    order: 7,
    phase: 3,
    label: 'Đường huyết ngẫu nhiên',
    questionTitle: 'Chỉ số đường huyết bất kỳ trên phiếu xét nghiệm là bao nhiêu?',
    inputLabel: 'Đường huyết ngẫu nhiên',
    shortLabel: 'Đường huyết',
    group: 'lab_results',
    kind: 'float',
    unit: 'mg/dL',
    min: 10,
    max: 800,
    inputMode: 'decimal',
    placeholder: 'Ví dụ: 110',
    helperText:
      'Nhập đúng số đường huyết ngẫu nhiên theo đơn vị mg/dL (không thay thế bằng chỉ số HbA1c hay đường huyết lúc đói nếu chưa rõ).',
    rangeNote:
      'Phạm vi nhập hợp lệ: 10 – 800 mg/dL. Nếu phiếu ghi đơn vị khác, vui lòng không tự đoán.',
    plainTooltip:
      'Lượng đường trong máu đo tại một thời điểm bất kỳ, giúp nhận biết sớm tình trạng đường huyết cao có thể gây hại cho thận.',
    referenceRangeNote:
      'Tham khảo phổ biến: thường dưới 140 mg/dL tùy thời điểm ăn uống trong ngày.',
    sliderConfig: { min: 40, max: 500, step: 1 },
  },
  {
    name: 'hemo',
    order: 8,
    phase: 3,
    label: 'Huyết sắc tố (Hemoglobin)',
    questionTitle: 'Chỉ số huyết sắc tố (Hemoglobin) là bao nhiêu?',
    inputLabel: 'Chỉ số Hemoglobin',
    shortLabel: 'Hemoglobin',
    group: 'lab_results',
    kind: 'float',
    unit: 'g/dL',
    min: 1,
    max: 25,
    inputMode: 'decimal',
    placeholder: 'Ví dụ: 13.5 hoặc 13,5',
    helperText:
      'Tìm dòng Hemoglobin hoặc HGB trên phiếu công thức máu với đơn vị g/dL.',
    rangeNote:
      'Phạm vi nhập hợp lệ: 1 – 25 g/dL. Nếu phiếu dùng đơn vị g/L, hãy hỏi nhân viên y tế trước khi nhập.',
    plainTooltip:
      'Hemoglobin là chất giúp hồng cầu vận chuyển oxy nuôi cơ thể. Thận khỏe hỗ trợ tạo máu tốt, nên khi chức năng thận giảm, chỉ số này thường hạ xuống.',
    referenceRangeNote:
      'Tham khảo chung ở người lớn: khoảng 12,0 – 17,5 g/dL (tùy độ tuổi và giới tính).',
    sliderConfig: { min: 3, max: 20, step: 0.1 },
  },
] as const

export const ASSESSMENT_FIELD_MAP: Record<CkdFieldName, AssessmentFieldConfig> = {
  age: ASSESSMENT_FIELDS[0],
  htn: ASSESSMENT_FIELDS[1],
  dm: ASSESSMENT_FIELDS[2],
  bp: ASSESSMENT_FIELDS[3],
  sc: ASSESSMENT_FIELDS[4],
  al: ASSESSMENT_FIELDS[5],
  bgr: ASSESSMENT_FIELDS[6],
  hemo: ASSESSMENT_FIELDS[7],
}
