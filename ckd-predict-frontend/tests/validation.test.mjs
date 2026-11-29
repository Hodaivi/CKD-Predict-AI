import assert from 'node:assert/strict'
import {
  ASSESSMENT_FIELDS,
  ASSESSMENT_FIELD_MAP,
  CKD_FEATURE_ORDER,
  CKD_MODEL_THRESHOLD,
  INITIAL_CKD_FORM_VALUES,
} from '../src/config/assessmentFields.ts'
import {
  buildFinalReviewPayload,
  normalizeAndValidateForm,
  validateField,
} from '../src/utils/validation.ts'

const results = []

function test(name, fn) {
  try {
    fn()
    results.push({ name, status: 'PASS' })
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err instanceof Error ? err.message : String(err) })
  }
}

test('1. Form rỗng: không tự điền mặc định, báo lỗi đủ 8 trường', () => {
  assert.deepEqual(Object.keys(INITIAL_CKD_FORM_VALUES), [...CKD_FEATURE_ORDER])
  for (const key of CKD_FEATURE_ORDER) {
    assert.equal(INITIAL_CKD_FORM_VALUES[key], '')
  }
  assert.equal(ASSESSMENT_FIELDS.length, 8)
  assert.equal(CKD_MODEL_THRESHOLD, 0.35)

  const res = normalizeAndValidateForm(INITIAL_CKD_FORM_VALUES)
  assert.equal(res.valid, false)
  for (const key of CKD_FEATURE_ORDER) {
    assert.ok(res.errors[key], `Missing error for ${key}`)
  }
})

test('2. Giá trị biên (min và max) của tất cả trường số', () => {
  assert.deepEqual(validateField('age', '1'), { valid: true, value: 1 })
  assert.deepEqual(validateField('age', '110'), { valid: true, value: 110 })
  assert.deepEqual(validateField('bp', '30'), { valid: true, value: 30 })
  assert.deepEqual(validateField('bp', '250'), { valid: true, value: 250 })
  assert.deepEqual(validateField('sc', '0.1'), { valid: true, value: 0.1 })
  assert.deepEqual(validateField('sc', '100'), { valid: true, value: 100 })
  assert.deepEqual(validateField('al', '0'), { valid: true, value: 0 })
  assert.deepEqual(validateField('al', '5'), { valid: true, value: 5 })
  assert.deepEqual(validateField('bgr', '10'), { valid: true, value: 10 })
  assert.deepEqual(validateField('bgr', '800'), { valid: true, value: 800 })
  assert.deepEqual(validateField('hemo', '1'), { valid: true, value: 1 })
  assert.deepEqual(validateField('hemo', '25'), { valid: true, value: 25 })
})

test('3. Albumin (al): 0 hợp lệ, từ chối rỗng, -0, -1 và 6', () => {
  const validZero = validateField('al', '0')
  assert.equal(validZero.valid, true)
  if (validZero.valid) assert.equal(validZero.value, 0)

  assert.equal(validateField('al', '').valid, false)
  assert.equal(validateField('al', '   ').valid, false)
  assert.equal(validateField('al', '-0').valid, false)
  assert.equal(validateField('al', '-1').valid, false)
  assert.equal(validateField('al', '6').valid, false)
})

test('4. Chuỗi số âm bao gồm -0, -0.0, -0,0 bị từ chối ở mọi trường số', () => {
  for (const field of ['age', 'bp', 'sc', 'al', 'bgr', 'hemo']) {
    assert.equal(validateField(field, '-0').valid, false, `${field} should reject -0`)
    assert.equal(validateField(field, '-0.0').valid, false, `${field} should reject -0.0`)
    assert.equal(validateField(field, '-0,0').valid, false, `${field} should reject -0,0`)
    assert.equal(validateField(field, '-5').valid, false, `${field} should reject -5`)
  }
})

test('5. Tuổi (age) có phần thập phân bị từ chối', () => {
  assert.equal(validateField('age', '45.5').valid, false)
  assert.equal(validateField('age', '45,5').valid, false)
  assert.equal(validateField('age', '45.0').valid, false)
})

test('6. NaN, Infinity, -Infinity và ký hiệu khoa học 1e2 bị từ chối', () => {
  for (const bad of ['NaN', 'nan', 'Infinity', '-Infinity', 'inf', '1e2', '1E2']) {
    assert.equal(validateField('sc', bad).valid, false, `sc should reject ${bad}`)
    assert.equal(validateField('age', bad).valid, false, `age should reject ${bad}`)
  }
})

test('7. Huyết áp (bp): từ chối dạng 120/80 và không hướng dẫn tâm thu/tâm trương', () => {
  assert.equal(validateField('bp', '120/80').valid, false)
  const bpConfig = ASSESSMENT_FIELD_MAP.bp
  assert.equal(bpConfig.placeholder?.includes('80'), false)
  assert.equal(bpConfig.helperText.toLowerCase().includes('tâm trương'), false)
  assert.equal(bpConfig.helperText.toLowerCase().includes('tâm thu'), false)
})

test('8. Dấu phẩy và dấu chấm thập phân hợp lệ', () => {
  assert.deepEqual(validateField('sc', '1,2'), { valid: true, value: 1.2 })
  assert.deepEqual(validateField('sc', '1.2'), { valid: true, value: 1.2 })
  assert.deepEqual(validateField('hemo', '13,5'), { valid: true, value: 13.5 })
  assert.deepEqual(validateField('sc', '0.125'), { valid: true, value: 0.125 })
})

test('9. Giá trị dễ nhầm dấu phân cách hàng nghìn (1,200 và 1.200) không bị âm thầm bỏ qua', () => {
  // Với sc: 1.200 nằm trong [0.1, 100] -> hợp lệ nhưng có warning yêu cầu xác nhận
  const scComma = validateField('sc', '1,200')
  assert.equal(scComma.valid, true)
  if (scComma.valid) {
    assert.equal(scComma.value, 1.2)
    assert.ok(scComma.warning, 'Expected warning for 1,200')
  }

  const scDot = validateField('sc', '1.200')
  assert.equal(scDot.valid, true)
  if (scDot.valid) {
    assert.equal(scDot.value, 1.2)
    assert.ok(scDot.warning, 'Expected warning for 1.200')
  }

  // Với bgr: 1,200 -> 1.2 nằm ngoài [10, 800] -> báo lỗi kèm cảnh báo
  const bgrComma = validateField('bgr', '1,200')
  assert.equal(bgrComma.valid, false)

  // Nhiều dấu phân cách -> từ chối
  assert.equal(validateField('bgr', '1,200.5').valid, false)
  assert.equal(validateField('bgr', '1.200.5').valid, false)
})

test('10. Payload hợp lệ đủ 8 trường khớp Pydantic', () => {
  const res = normalizeAndValidateForm({
    age: ' 62 ',
    htn: 'YES',
    dm: 'no',
    bp: '80',
    sc: '1,4',
    al: '0',
    bgr: '115.5',
    hemo: '12,8',
  })

  assert.equal(res.valid, true)
  if (res.valid) {
    assert.deepEqual(res.payload, {
      age: 62,
      htn: 'yes',
      dm: 'no',
      bp: 80,
      sc: 1.4,
      al: 0,
      bgr: 115.5,
      hemo: 12.8,
    })
    assert.deepEqual(res.warnings, {})
  }
})

test('11. buildFinalReviewPayload: đúng 8 key, chuẩn hóa sc=1,300 -> 1.3, giữ al=0, không chứa UI state', () => {
  const validValues = {
    age: '62',
    htn: 'yes',
    dm: 'no',
    bp: '80',
    sc: '1,300',
    al: '0',
    bgr: '115',
    hemo: '13.5',
  }

  // Thiếu finalConfirmed -> chặn
  const noFinal = buildFinalReviewPayload({
    formValues: validValues,
    unknownFields: {},
    confirmedWarnings: { sc: true },
    uciConfirmed: { bp: true, al: true },
    finalConfirmed: false,
  })
  assert.equal(noFinal.ok, false)

  // Thiếu xác nhận cảnh báo số sc -> chặn
  const noWarn = buildFinalReviewPayload({
    formValues: validValues,
    unknownFields: {},
    confirmedWarnings: {},
    uciConfirmed: { bp: true, al: true },
    finalConfirmed: true,
  })
  assert.equal(noWarn.ok, false)

  // Thiếu xác nhận UCI cho bp hoặc al -> chặn
  const noUci = buildFinalReviewPayload({
    formValues: validValues,
    unknownFields: {},
    confirmedWarnings: { sc: true },
    uciConfirmed: { bp: true, al: false },
    finalConfirmed: true,
  })
  assert.equal(noUci.ok, false)

  // Còn trường Tôi không biết -> chặn
  const hasUnknown = buildFinalReviewPayload({
    formValues: validValues,
    unknownFields: { age: true },
    confirmedWarnings: { sc: true },
    uciConfirmed: { bp: true, al: true },
    finalConfirmed: true,
  })
  assert.equal(hasUnknown.ok, false)

  // Đủ mọi điều kiện -> tạo payload chuẩn 8 key
  const okRes = buildFinalReviewPayload({
    formValues: validValues,
    unknownFields: {},
    confirmedWarnings: { sc: true },
    uciConfirmed: { bp: true, al: true },
    finalConfirmed: true,
  })
  assert.equal(okRes.ok, true)
  if (okRes.ok) {
    assert.deepEqual(Object.keys(okRes.payload).sort(), [...CKD_FEATURE_ORDER].sort())
    assert.deepEqual(okRes.payload, {
      age: 62,
      htn: 'yes',
      dm: 'no',
      bp: 80,
      sc: 1.3,
      al: 0,
      bgr: 115,
      hemo: 13.5,
    })
    assert.equal(Number.isInteger(okRes.payload.age), true)
    assert.equal(Number.isInteger(okRes.payload.al), true)
    assert.equal(typeof okRes.payload.bp, 'number')
    assert.equal(typeof okRes.payload.sc, 'number')
    assert.equal(typeof okRes.payload.bgr, 'number')
    assert.equal(typeof okRes.payload.hemo, 'number')
    assert.equal('unknownFields' in okRes.payload, false)
    assert.equal('confirmedWarnings' in okRes.payload, false)
    assert.equal('uciConfirmed' in okRes.payload, false)
    assert.equal('finalConfirmed' in okRes.payload, false)
  }
})

console.log(JSON.stringify(results, null, 2))
const failed = results.filter((r) => r.status === 'FAIL')
if (failed.length > 0) {
  process.exit(1)
}
