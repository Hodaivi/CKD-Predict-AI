import type { CkdFieldName } from '../types/ckd.ts'

export interface LabReportMockRow {
  testName: string
  sampleValue: string
  unit: string
  highlight?: boolean
}

export interface LabReportMockData {
  reportTitle: string
  badgeText?: string
  rows: readonly LabReportMockRow[]
  note: string
}

export interface IndicatorGuideContent {
  fieldName: CkdFieldName
  whereToFind: string
  watchOut: string
  /** Phân biệt rõ thông tin từ tài liệu gốc (UCI / MedlinePlus) với quy ước triển khai */
  sourceDistinction: string
  referenceUrl?: string
  referenceLabel?: string
  labExample?: LabReportMockData
}

export const INDICATOR_GUIDES: Record<CkdFieldName, IndicatorGuideContent> = {
  age: {
    fieldName: 'age',
    whereToFind:
      'Xem số tuổi ghi ở phần đầu sổ khám bệnh hoặc tính theo năm dương lịch hiện tại.',
    watchOut:
      'Chỉ nhập số tuổi nguyên từ 1 đến 110 tuổi, không nhập thêm số lẻ.',
    sourceDistinction:
      'Thông số tuổi giúp trợ lý sức khỏe đối chiếu nguy cơ theo độ tuổi của bạn.',
  },
  htn: {
    fieldName: 'htn',
    whereToFind:
      'Xem mục chẩn đoán bệnh nền trong sổ khám bệnh, giấy ra viện hoặc đơn thuốc huyết áp đang dùng.',
    watchOut:
      'Chỉ chọn Có hoặc Không khi đã từng được bác sĩ xác nhận, không tự suy đoán chỉ từ một lần đo huyết áp.',
    sourceDistinction:
      'Nếu bạn chưa chắc chắn tiền sử bệnh này, hãy chọn Tôi không biết để hỏi lại bác sĩ.',
  },
  dm: {
    fieldName: 'dm',
    whereToFind:
      'Xem mục chẩn đoán đái tháo đường (tiểu đường) trong hồ sơ bệnh án hoặc đơn thuốc hạ đường huyết đang dùng.',
    watchOut:
      'Không tự suy đoán chỉ từ một lần thử đường huyết. Nếu chưa có kết luận của bác sĩ, hãy chọn Tôi không biết.',
    sourceDistinction:
      'Tiền sử tiểu đường cần dựa trên chẩn đoán y khoa đã được xác nhận.',
  },
  bp: {
    fieldName: 'bp',
    whereToFind:
      'Xem giá trị huyết áp đơn (đơn vị mmHg) được nhân viên y tế ghi nhận trên phiếu khám.',
    watchOut:
      'Không nhập dạng hai số có dấu gạch chéo như 120/80. Nếu phiếu chỉ ghi hai số và bạn chưa rõ, hãy hỏi lại điều dưỡng hoặc bác sĩ.',
    sourceDistinction:
      'Hệ thống chỉ nhận một con số huyết áp duy nhất theo đơn vị mmHg để tránh hiểu nhầm số liệu.',
  },
  sc: {
    fieldName: 'sc',
    whereToFind:
      'Tìm dòng "Creatinine" hoặc "CREA" trong bảng kết quả Sinh hóa máu.',
    watchOut:
      'Kiểm tra kỹ đơn vị phải là mg/dL. Nếu phiếu bệnh viện ghi đơn vị µmol/L, bạn đừng tự đổi mà hãy chọn Tôi không biết để hỏi nhân viên y tế.',
    sourceDistinction:
      'Chỉ số Creatinine phản ánh khả năng lọc chất thải của thận tại thời điểm xét nghiệm.',
    labExample: {
      reportTitle: 'Phiếu Sinh hóa máu – Creatinine (Ví dụ minh họa)',
      badgeText: 'Ví dụ minh họa',
      rows: [
        { testName: 'Creatinine (CREA)', sampleValue: '1.1', unit: 'mg/dL', highlight: true },
      ],
      note: 'Chỉ nhập đúng con số ở dòng Creatinine có đơn vị mg/dL.',
    },
  },
  al: {
    fieldName: 'al',
    whereToFind:
      'Tìm dòng Albumin nước tiểu có ghi mức độ từ 0 đến 5 trên phiếu tổng phân tích nước tiểu.',
    watchOut:
      'Hệ thống không tự quy đổi từ kết quả ghi dấu cộng (+) hay chữ âm tính. Nếu phiếu không ghi thang 0 – 5, bạn hãy chọn Tôi không biết.',
    sourceDistinction:
      'Mức 0 đến 5 phản ánh lượng đạm thoát ra nước tiểu từ bình thường đến tăng cao.',
    labExample: {
      reportTitle: 'Ví dụ thang mức Albumin nước tiểu 0 – 5',
      badgeText: 'Ví dụ minh họa',
      rows: [
        {
          testName: 'Albumin nước tiểu',
          sampleValue: 'Mức 1',
          unit: 'Thang 0 – 5',
          highlight: true,
        },
      ],
      note: 'Đây là bảng ví dụ cách đọc mức 0 – 5, không phải kết quả xét nghiệm thực tế của bạn.',
    },
  },
  bgr: {
    fieldName: 'bgr',
    whereToFind:
      'Tìm dòng "Glucose ngẫu nhiên" hoặc "Đường huyết bất kỳ" trên phiếu Sinh hóa máu.',
    watchOut:
      'Kiểm tra đúng đơn vị mg/dL và không thay thế bằng chỉ số đường huyết trung bình 3 tháng (HbA1c) hay đường huyết lúc đói.',
    sourceDistinction:
      'Đo đường huyết tại thời điểm bất kỳ giúp nhận biết nguy cơ đường máu cao ảnh hưởng đến thận.',
    labExample: {
      reportTitle: 'Phiếu Sinh hóa máu – Đường huyết (Ví dụ minh họa)',
      badgeText: 'Ví dụ minh họa',
      rows: [
        {
          testName: 'Đường huyết ngẫu nhiên',
          sampleValue: '112',
          unit: 'mg/dL',
          highlight: true,
        },
        { testName: 'HbA1c (Không dùng thay thế)', sampleValue: '5.8', unit: '%' },
      ],
      note: 'Chỉ dùng đúng dòng Đường huyết ngẫu nhiên có đơn vị mg/dL.',
    },
  },
  hemo: {
    fieldName: 'hemo',
    whereToFind:
      'Tìm dòng "Hemoglobin" hoặc chữ viết tắt "HGB" trong phiếu Tổng phân tích tế bào máu (Công thức máu).',
    watchOut:
      'Kiểm tra đúng đơn vị g/dL. Nếu phiếu ghi đơn vị g/L, bạn không tự chia nhẩm mà hãy chọn Tôi không biết.',
    sourceDistinction:
      'Chỉ số Hemoglobin giúp đánh giá tình trạng thiếu máu thường đi kèm khi chức năng thận suy giảm.',
    labExample: {
      reportTitle: 'Phiếu Công thức máu (Ví dụ minh họa)',
      badgeText: 'Ví dụ minh họa',
      rows: [
        { testName: 'Hemoglobin (HGB)', sampleValue: '13.5', unit: 'g/dL', highlight: true },
      ],
      note: 'Đối chiếu đúng đơn vị g/dL ở dòng HGB / Hemoglobin.',
    },
  },
}
