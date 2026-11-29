import assert from 'node:assert/strict'
import { CKD_FEATURE_ORDER } from '../src/config/assessmentFields.ts'
import {
  assessmentWizardReducer,
  createInitialWizardState,
  WIZARD_STEP_RESULT,
  WIZARD_STEP_REVIEW,
} from '../src/utils/wizardState.ts'

const results = []

function test(name, fn) {
  try {
    fn()
    results.push({ name, status: 'PASS' })
  } catch (err) {
    results.push({
      name,
      status: 'FAIL',
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

function fillValidEightSteps(initialState) {
  let state = assessmentWizardReducer(initialState, { type: 'START_QUESTIONS' })

  // 1. age
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'age',
    value: '62',
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  // 2. htn
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'htn',
    value: 'yes',
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  // 3. dm
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'dm',
    value: 'no',
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  // 4. bp (+ UCI confirm)
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'bp',
    value: '80',
  })
  state = assessmentWizardReducer(state, {
    type: 'SET_UCI_CONFIRMED',
    fieldName: 'bp',
    confirmed: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  // 5. sc = '1,300' (+ decimal warning confirm)
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'sc',
    value: '1,300',
  })
  state = assessmentWizardReducer(state, {
    type: 'SET_WARNING_CONFIRMED',
    fieldName: 'sc',
    confirmed: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  // 6. al = '0' (+ UCI confirm)
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'al',
    value: '0',
  })
  state = assessmentWizardReducer(state, {
    type: 'SET_UCI_CONFIRMED',
    fieldName: 'al',
    confirmed: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  // 7. bgr
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'bgr',
    value: '115',
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  // 8. hemo
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'hemo',
    value: '13.5',
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })

  assert.equal(state.currentStep, WIZARD_STEP_REVIEW)
  return state
}

test('1. E08: Bỏ checkbox xác nhận cuối làm preparedPayload === null và reviewCompleted === false', () => {
  let state = fillValidEightSteps(createInitialWizardState())
  state = assessmentWizardReducer(state, {
    type: 'SET_FINAL_CONFIRMED',
    checked: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_PREPARE_REVIEW' })

  assert.equal(state.reviewCompleted, true)
  assert.deepEqual(state.preparedPayload, {
    age: 62,
    htn: 'yes',
    dm: 'no',
    bp: 80,
    sc: 1.3,
    al: 0,
    bgr: 115,
    hemo: 13.5,
  })

  // Uncheck final confirm checkbox (E08)
  state = assessmentWizardReducer(state, {
    type: 'SET_FINAL_CONFIRMED',
    checked: false,
  })

  assert.equal(state.finalConfirmed, false)
  assert.equal(state.reviewCompleted, false)
  assert.equal(state.preparedPayload, null)
  // Giá trị nhập vẫn được giữ nguyên
  assert.equal(state.formValues.sc, '1,300')
  assert.equal(state.formValues.al, '0')
})

test('2. E09: Quay lại câu 8 từ Review làm preparedPayload === null, finalConfirmed === false', () => {
  let state = fillValidEightSteps(createInitialWizardState())
  state = assessmentWizardReducer(state, {
    type: 'SET_FINAL_CONFIRMED',
    checked: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_PREPARE_REVIEW' })
  assert.ok(state.preparedPayload !== null)

  // Click "Quay lại câu 8" (E09)
  state = assessmentWizardReducer(state, { type: 'BACK_TO_LAST_QUESTION' })

  assert.equal(state.currentStep, 7)
  assert.equal(state.finalConfirmed, false)
  assert.equal(state.reviewCompleted, false)
  assert.equal(state.preparedPayload, null)
  assert.equal(state.formValues.hemo, '13.5')
})

test('3. Chỉnh sửa thông số làm payload cũ mất hiệu lực và xác nhận lại tạo payload mới', () => {
  let state = fillValidEightSteps(createInitialWizardState())
  state = assessmentWizardReducer(state, {
    type: 'SET_FINAL_CONFIRMED',
    checked: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_PREPARE_REVIEW' })
  assert.equal(state.preparedPayload?.age, 62)

  // Sửa trực tiếp trường Tuổi -> 63
  state = assessmentWizardReducer(state, {
    type: 'START_DIRECT_EDIT',
    fieldName: 'age',
    stepIndex: 0,
  })
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'age',
    value: '63',
  })
  assert.equal(state.preparedPayload, null)
  assert.equal(state.finalConfirmed, false)
  assert.equal(state.reviewCompleted, false)

  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_ADVANCE_STEP' })
  assert.equal(state.currentStep, WIZARD_STEP_REVIEW)
  assert.equal(state.preparedPayload, null)

  // Xác nhận lại tạo payload với age = 63
  state = assessmentWizardReducer(state, {
    type: 'SET_FINAL_CONFIRMED',
    checked: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_PREPARE_REVIEW' })
  assert.equal(state.preparedPayload?.age, 63)
  assert.deepEqual(Object.keys(state.preparedPayload), [...CKD_FEATURE_ORDER])
})

test('4. Hủy sửa khôi phục snapshot đầy đủ (giá trị, cảnh báo, UCI confirm)', () => {
  let state = fillValidEightSteps(createInitialWizardState())
  state = assessmentWizardReducer(state, {
    type: 'START_DIRECT_EDIT',
    fieldName: 'sc',
    stepIndex: 4,
  })
  state = assessmentWizardReducer(state, {
    type: 'CHANGE_VALUE',
    fieldName: 'sc',
    value: '999',
  })
  assert.equal(state.confirmedWarnings.sc, false)

  state = assessmentWizardReducer(state, { type: 'CANCEL_DIRECT_EDIT' })
  assert.equal(state.currentStep, WIZARD_STEP_REVIEW)
  assert.equal(state.formValues.sc, '1,300')
  assert.equal(state.confirmedWarnings.sc, true)
  assert.equal(state.editingFromReview, false)
})

test('5. Không bao giờ tạo preparedPayload nếu thiếu điều kiện xác nhận', () => {
  let state = fillValidEightSteps(createInitialWizardState())

  // Chưa tích xác nhận cuối -> preparedPayload phải null
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_PREPARE_REVIEW' })
  assert.equal(state.preparedPayload, null)
  assert.ok(state.finalConfirmError)

  // Tích xác nhận cuối nhưng hủy UCI confirm của bp -> phải chặn
  state = assessmentWizardReducer(state, {
    type: 'SET_UCI_CONFIRMED',
    fieldName: 'bp',
    confirmed: false,
  })
  state = assessmentWizardReducer(state, {
    type: 'SET_FINAL_CONFIRMED',
    checked: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_PREPARE_REVIEW' })
  assert.equal(state.preparedPayload, null)
  assert.equal(state.reviewCompleted, false)
  assert.ok(state.errors.bp)
})

test('6. Bảo vệ stale response và cancel khi đang gửi API', () => {
  let state = fillValidEightSteps(createInitialWizardState())
  state = assessmentWizardReducer(state, {
    type: 'SET_FINAL_CONFIRMED',
    checked: true,
  })
  state = assessmentWizardReducer(state, { type: 'VALIDATE_AND_PREPARE_REVIEW' })
  const payload = state.preparedPayload
  assert.ok(payload !== null)

  const fakeResult = {
    predicted_group: 'ckd',
    probability_model_ckd: 0.925,
    decision_threshold: 0.35,
    model_version: 'CKD-8-RF-step4-2026',
    display_title: 'Test',
    display_message: 'Test',
    disclaimer: 'Test',
    probability_note: 'Test',
  }

  // Request #1 bắt đầu
  state = assessmentWizardReducer(state, {
    type: 'SUBMIT_START',
    requestId: 101,
    payload,
  })
  assert.equal(state.isSubmitting, true)

  // Người dùng hủy giữa chừng -> request cũ về muộn phải bị bỏ qua
  state = assessmentWizardReducer(state, { type: 'SUBMIT_CANCEL' })
  assert.equal(state.isSubmitting, false)

  const afterLateResponse = assessmentWizardReducer(state, {
    type: 'SUBMIT_SUCCESS',
    requestId: 101,
    payload,
    result: fakeResult,
  })
  assert.equal(afterLateResponse.predictionResult, null)
  assert.notEqual(afterLateResponse.currentStep, WIZARD_STEP_RESULT)

  // Request #102 thành công bình thường
  state = assessmentWizardReducer(afterLateResponse, {
    type: 'SUBMIT_START',
    requestId: 102,
    payload,
  })
  state = assessmentWizardReducer(state, {
    type: 'SUBMIT_SUCCESS',
    requestId: 102,
    payload,
    result: fakeResult,
  })
  assert.equal(state.isSubmitting, false)
  assert.equal(state.currentStep, WIZARD_STEP_RESULT)
  assert.deepEqual(state.predictionResult, fakeResult)
})

test('7. LOAD_SAMPLE_PRESET điền dữ liệu mẫu tới Review nhưng vẫn bắt buộc người dùng tự xác nhận cuối', () => {
  const sampleValues = {
    age: '70',
    htn: 'yes',
    dm: 'yes',
    bp: '95',
    sc: '2.5',
    al: '3',
    bgr: '180',
    hemo: '10.2',
  }
  const state = assessmentWizardReducer(createInitialWizardState(), {
    type: 'LOAD_SAMPLE_PRESET',
    values: sampleValues,
  })
  assert.equal(state.currentStep, WIZARD_STEP_REVIEW)
  assert.deepEqual(state.formValues, sampleValues)
  assert.equal(state.uciConfirmed.bp, true)
  assert.equal(state.uciConfirmed.al, true)
  assert.equal(state.finalConfirmed, false)
  assert.equal(state.preparedPayload, null)
})

console.log(JSON.stringify(results, null, 2))
const failed = results.filter((item) => item.status !== 'PASS')
if (failed.length > 0) {
  process.exitCode = 1
}
