import assert from 'node:assert/strict'
import { CKD_FEATURE_ORDER } from '../src/config/assessmentFields.ts'
import { ApiError } from '../src/services/apiClient.ts'
import {
  checkBackendHealth,
  clearAllHistory,
  deleteHistoryRecord,
  fetchHistory,
  predictCkd,
  predictQuickScreening,
  saveHistoryRecord,
  validateHealthResponse,
  validatePredictResponse,
} from '../src/services/ckdApi.ts'

const results = []

async function test(name, fn) {
  try {
    await fn()
    results.push({ name, status: 'PASS' })
  } catch (err) {
    results.push({
      name,
      status: 'FAIL',
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

const VALID_PAYLOAD = {
  age: 62,
  htn: 'yes',
  dm: 'no',
  bp: 80,
  sc: 1.3,
  al: 0,
  bgr: 115,
  hemo: 13.5,
}

const VALID_PREDICT_RESPONSE = {
  predicted_group: 'ckd',
  probability_model_ckd: 0.925,
  decision_threshold: 0.35,
  model_version: 'CKD-8-RF-step4-2026',
  display_title: 'Ket qua goi y ban nen kiem tra suc khoe than',
  display_message: 'Thong diep nghien cuu',
  disclaimer: 'Chi phuc vu nghien cuu',
  probability_note: 'Diem mo hinh UCI',
}

await test('1. validateHealthResponse chấp nhận hợp đồng đúng và từ chối model_loaded=false', () => {
  const ok = validateHealthResponse({
    status: 'ok',
    model_loaded: true,
    model_version: 'CKD-8-RF-step4-2026',
  })
  assert.equal(ok.model_loaded, true)

  assert.throws(
    () =>
      validateHealthResponse({
        status: 'ok',
        model_loaded: false,
        model_version: 'CKD-8-RF-step4-2026',
      }),
    (err) => err instanceof ApiError && err.code === 'INVALID_SCHEMA'
  )
})

await test('2. validatePredictResponse giữ nguyên predicted_group & score, chặn NaN/Infinity/ngoài [0,1]/sai ngưỡng', () => {
  const valid = validatePredictResponse(VALID_PREDICT_RESPONSE)
  assert.equal(valid.predicted_group, 'ckd')
  assert.equal(valid.probability_model_ckd, 0.925)
  assert.equal(valid.decision_threshold, 0.35)

  for (const badPatch of [
    { probability_model_ckd: Number.NaN },
    { probability_model_ckd: Number.POSITIVE_INFINITY },
    { probability_model_ckd: -0.01 },
    { probability_model_ckd: 1.05 },
    { decision_threshold: 0.5 },
    { predicted_group: 'healthy' },
    { model_version: '' },
    { display_title: null },
  ]) {
    assert.throws(
      () => validatePredictResponse({ ...VALID_PREDICT_RESPONSE, ...badPatch }),
      (err) => err instanceof ApiError && err.code === 'INVALID_SCHEMA'
    )
  }
})

await test('3. predictCkd gửi đúng 8 key (giữ al=0), chỉ gửi header Content-Type và gọi fetch đúng 1 lần', async () => {
  let callCount = 0
  let capturedUrl = ''
  let capturedInit = null

  const mockFetch = async (url, init) => {
    callCount += 1
    capturedUrl = url
    capturedInit = init
    return new Response(JSON.stringify(VALID_PREDICT_RESPONSE), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const res = await predictCkd(VALID_PAYLOAD, {
    baseUrl: 'http://127.0.0.1:8000',
    fetchImpl: mockFetch,
  })

  assert.equal(callCount, 1)
  assert.equal(capturedUrl, 'http://127.0.0.1:8000/predict')
  assert.equal(capturedInit.method, 'POST')
  assert.deepEqual(Object.keys(capturedInit.headers), ['Content-Type'])
  const sentBody = JSON.parse(capturedInit.body)
  assert.deepEqual(Object.keys(sentBody), [...CKD_FEATURE_ORDER])
  assert.equal(sentBody.al, 0)
  assert.equal(sentBody.sc, 1.3)
  assert.equal(res.predicted_group, 'ckd')
})

await test('4. checkBackendHealth dùng GET không gửi custom header và đọc model_version', async () => {
  let capturedInit = null
  const mockFetch = async (_url, init) => {
    capturedInit = init
    return new Response(
      JSON.stringify({
        status: 'ok',
        model_loaded: true,
        model_version: 'CKD-8-RF-step4-2026',
      }),
      { status: 200 }
    )
  }

  const health = await checkBackendHealth({
    baseUrl: 'http://127.0.0.1:8000/',
    fetchImpl: mockFetch,
  })
  assert.equal(capturedInit.method, 'GET')
  assert.equal(capturedInit.headers, undefined)
  assert.equal(health.model_version, 'CKD-8-RF-step4-2026')
})

await test('5. Xử lý đúng HTTP 422, HTTP 500, HTTP 503, JSON hỏng và Network Error (không retry)', async () => {
  for (const [status, expectedCode] of [
    [422, 'HTTP_422'],
    [500, 'HTTP_5XX'],
    [503, 'HTTP_5XX'],
  ]) {
    let calls = 0
    await assert.rejects(
      () =>
        predictCkd(VALID_PAYLOAD, {
          fetchImpl: async () => {
            calls += 1
            return new Response('err', { status })
          },
        }),
      (err) => err instanceof ApiError && err.code === expectedCode && err.status === status
    )
    assert.equal(calls, 1)
  }

  // Invalid JSON
  await assert.rejects(
    () =>
      predictCkd(VALID_PAYLOAD, {
        fetchImpl: async () => new Response('not-json{', { status: 200 }),
      }),
    (err) => err instanceof ApiError && err.code === 'INVALID_JSON'
  )

  // Network Error
  await assert.rejects(
    () =>
      predictCkd(VALID_PAYLOAD, {
        fetchImpl: async () => {
          throw new TypeError('Failed to fetch')
        },
      }),
    (err) => err instanceof ApiError && err.code === 'NETWORK_ERROR'
  )
})

await test('6. Xử lý Timeout và AbortController từ phía người dùng', async () => {
  const stallingFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        reject(new DOMException('Aborted', 'AbortError'))
      })
    })

  // Timeout
  await assert.rejects(
    () =>
      predictCkd(VALID_PAYLOAD, {
        timeoutMs: 30,
        fetchImpl: stallingFetch,
      }),
    (err) => err instanceof ApiError && err.code === 'TIMEOUT'
  )

  // Caller AbortController
  const ac = new AbortController()
  setTimeout(() => ac.abort(), 20)
  await assert.rejects(
    () =>
      predictCkd(VALID_PAYLOAD, {
        timeoutMs: 5000,
        signal: ac.signal,
        fetchImpl: stallingFetch,
      }),
    (err) => err instanceof ApiError && err.code === 'ABORTED'
  )
})

await test('7. validatePredictResponse xử lý top_factors & Quick Screening / History APIs', async () => {
  const withExplain = validatePredictResponse({
    ...VALID_PREDICT_RESPONSE,
    explanation_method: 'tree_path_saabas',
    base_value: 0.62,
    top_factors: [
      {
        feature: 'sc',
        label_vi: 'Creatinine máu',
        value_display: '1,3 mg/dL',
        contribution: 0.21,
        impact_percent: 45.2,
        direction: 'increase',
        explanation_vi: 'Creatinine máu góp phần tăng điểm đánh giá.',
      },
    ],
    recommendations: ['Khám định kỳ'],
  })
  assert.equal(withExplain.top_factors?.length, 1)

  const qs = await predictQuickScreening(
    {
      age: 35,
      bp_high: false,
      htn: false,
      dm: false,
      edema: false,
      fatigue: false,
      poor_appetite: false,
    },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            mode: 'quick_screening_rule_based',
            uses_ml_model: false,
            screening_level: 'low',
            score_points: 0,
            max_points: 10,
            display_title: 'Thap',
            display_message: 'Khong co dau hieu',
            highlighted_factors: ['Khong co'],
            recommendations: ['Kham dinh ky'],
            disclaimer: 'Bang sang loc tham khao',
          }),
          { status: 200 }
        ),
    }
  )
  assert.equal(qs.uses_ml_model, false)
  assert.equal(qs.screening_level, 'low')

  const saved = await saveHistoryRecord(
    {
      mode: 'deep_ml',
      predicted_group: 'ckd',
      score: 0.925,
      model_version: 'CKD-8-RF-step4-2026',
      label: 'Test',
      summary: { age: 62 },
    },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            id: 1,
            created_at: '2026-11-29T00:00:00Z',
            mode: 'deep_ml',
            predicted_group: 'ckd',
            score: 0.925,
            model_version: 'CKD-8-RF-step4-2026',
            label: 'Test',
            summary: { age: 62 },
          }),
          { status: 201 }
        ),
    }
  )
  assert.equal(saved.id, 1)

  const list = await fetchHistory({
    fetchImpl: async () =>
      new Response(JSON.stringify({ count: 1, records: [saved] }), { status: 200 }),
  })
  assert.equal(list.count, 1)

  const delOne = await deleteHistoryRecord(1, {
    fetchImpl: async () =>
      new Response(JSON.stringify({ deleted_count: 1 }), { status: 200 }),
  })
  assert.equal(delOne.deleted_count, 1)

  const delAll = await clearAllHistory({
    fetchImpl: async () =>
      new Response(JSON.stringify({ deleted_count: 1 }), { status: 200 }),
  })
  assert.equal(delAll.deleted_count, 1)
})

await test('8. Auth APIs (register/login/google/me/logout) và gửi Bearer token khi xem lịch sử', async () => {
  const {
    registerUser,
    loginUser,
    loginWithGoogle,
    fetchCurrentUser,
    logoutUser,
  } = await import('../src/services/ckdApi.ts')

  const fakeAuth = {
    token: 'tok-abc-123',
    user: {
      id: 7,
      full_name: 'Hồ Đại Vĩ',
      email: 'vi@example.com',
      auth_provider: 'local',
      avatar_url: null,
      created_at: '2026-11-30T00:00:00Z',
    },
  }

  const reg = await registerUser(
    { full_name: 'Hồ Đại Vĩ', email: 'vi@example.com', password: 'secret123' },
    { fetchImpl: async () => new Response(JSON.stringify(fakeAuth), { status: 201 }) }
  )
  assert.equal(reg.token, 'tok-abc-123')
  assert.equal(reg.user.full_name, 'Hồ Đại Vĩ')

  const loggedIn = await loginUser(
    { email: 'vi@example.com', password: 'secret123' },
    { fetchImpl: async () => new Response(JSON.stringify(fakeAuth), { status: 200 }) }
  )
  assert.equal(loggedIn.user.id, 7)

  const gRes = await loginWithGoogle(
    { credential: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxMjMifQ.demo' },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            token: 'g-tok-999',
            user: {
              id: 8,
              full_name: 'Minh Anh',
              email: 'ma@gmail.com',
              auth_provider: 'google',
              avatar_url: 'https://example.com/a.png',
              created_at: '2026-11-30T00:00:00Z',
            },
          }),
          { status: 200 }
        ),
    }
  )
  assert.equal(gRes.user.auth_provider, 'google')
  assert.equal(gRes.user.avatar_url, 'https://example.com/a.png')

  let capturedAuthHeader = null
  const me = await fetchCurrentUser({
    authToken: 'tok-abc-123',
    fetchImpl: async (_url, init) => {
      capturedAuthHeader = init?.headers?.Authorization ?? null
      return new Response(JSON.stringify(fakeAuth.user), { status: 200 })
    },
  })
  assert.equal(capturedAuthHeader, 'Bearer tok-abc-123')
  assert.equal(me.email, 'vi@example.com')

  let historyAuthHeader = null
  await fetchHistory({
    authToken: 'tok-abc-123',
    fetchImpl: async (_url, init) => {
      historyAuthHeader = init?.headers?.Authorization ?? null
      return new Response(JSON.stringify({ count: 0, records: [] }), { status: 200 })
    },
  })
  assert.equal(historyAuthHeader, 'Bearer tok-abc-123')

  const out = await logoutUser({
    authToken: 'tok-abc-123',
    fetchImpl: async () =>
      new Response(JSON.stringify({ status: 'ok', logged_out: true }), { status: 200 }),
  })
  assert.equal(out.logged_out, true)
})

await test('9. predictCkd hỗ trợ gender + eGFR và API Quên mật khẩu hoạt động đúng', async () => {
  const { requestPasswordReset, confirmPasswordReset } = await import(
    '../src/services/ckdApi.ts'
  )

  let sentBodyWithGender = null
  const egfrRes = await predictCkd(
    { ...VALID_PAYLOAD, gender: 'female' },
    {
      fetchImpl: async (_url, init) => {
        sentBodyWithGender = JSON.parse(init.body)
        return new Response(
          JSON.stringify({
            ...VALID_PREDICT_RESPONSE,
            egfr_value: 46.8,
            egfr_stage: 'G3a - Giảm nhẹ đến trung bình',
            egfr_explanation_vi: 'Độ lọc cầu thận giảm nhẹ đến trung bình.',
          }),
          { status: 200 }
        )
      },
    }
  )
  assert.equal(sentBodyWithGender.gender, 'female')
  assert.equal(egfrRes.egfr_value, 46.8)
  assert.equal(egfrRes.egfr_stage, 'G3a - Giảm nhẹ đến trung bình')

  const fp = await requestPasswordReset(
    { email: 'vi@example.com' },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            status: 'ok',
            message: 'Mã xác nhận đã được gửi tới email.',
            cooldown_seconds: 60,
          }),
          { status: 200 }
        ),
    }
  )
  assert.equal(fp.cooldown_seconds, 60)

  const rp = await confirmPasswordReset(
    { email: 'vi@example.com', otp_code: '123456', new_password: 'newpassword123' },
    {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ status: 'ok', message: 'Đặt lại mật khẩu thành công!' }),
          { status: 200 }
        ),
    }
  )
  assert.equal(rp.status, 'ok')
})

await test('10. API /auth/* giữ nguyên detail từ Backend và không dùng thông báo lỗi của luồng dự đoán', async () => {
  const { requestPasswordReset } = await import('../src/services/ckdApi.ts')

  // Backend 404 detail
  await assert.rejects(
    () =>
      requestPasswordReset(
        { email: 'missing@example.com' },
        {
          fetchImpl: async () =>
            new Response(
              JSON.stringify({ detail: 'Email này chưa được đăng ký tài khoản.' }),
              { status: 404 }
            ),
        }
      ),
    (err) =>
      err instanceof ApiError &&
      err.status === 404 &&
      err.userMessage === 'Email này chưa được đăng ký tài khoản.'
  )

  // Backend 503 detail
  await assert.rejects(
    () =>
      requestPasswordReset(
        { email: 'vi@example.com' },
        {
          fetchImpl: async () =>
            new Response(
              JSON.stringify({
                detail: 'Không thể gửi email lúc này, vui lòng kiểm tra lại cấu hình máy chủ gửi thư.',
              }),
              { status: 503 }
            ),
        }
      ),
    (err) =>
      err instanceof ApiError &&
      err.status === 503 &&
      err.userMessage.includes('cấu hình máy chủ gửi thư')
  )

  // Non-JSON 500 on /auth/* must NOT mention "Hệ thống phân tích"
  await assert.rejects(
    () =>
      requestPasswordReset(
        { email: 'vi@example.com' },
        { fetchImpl: async () => new Response('Internal error', { status: 500 }) }
      ),
    (err) =>
      err instanceof ApiError &&
      !err.userMessage.includes('Hệ thống phân tích') &&
      err.userMessage.includes('email')
  )

  // Network Error on /auth/* must NOT mention "hệ thống phân tích"
  await assert.rejects(
    () =>
      requestPasswordReset(
        { email: 'vi@example.com' },
        {
          fetchImpl: async () => {
            throw new TypeError('Failed to fetch')
          },
        }
      ),
    (err) =>
      err instanceof ApiError &&
      !err.userMessage.includes('hệ thống phân tích') &&
      err.userMessage.includes('máy chủ xác thực')
  )
})

console.log(JSON.stringify(results, null, 2))
if (results.some((r) => r.status !== 'PASS')) {
  process.exitCode = 1
}
