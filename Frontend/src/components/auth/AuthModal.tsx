import { useCallback, useEffect, useRef, useState } from 'react'
import { GOOGLE_CLIENT_ID } from '../../config/api.ts'
import { useAuth } from '../../context/authContextValue.ts'
import { ApiError } from '../../services/apiClient.ts'
import {
  confirmPasswordReset,
  requestPasswordReset,
} from '../../services/ckdApi.ts'
import { FigmaIcon } from '../FigmaIcons.tsx'
import { ArrowRightIcon, CheckCircleIcon, CloseIcon } from '../Icons.tsx'
import './AuthModal.css'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

type StrengthTone = 'weak' | 'medium' | 'strong' | 'very-strong'

interface PasswordStrengthResult {
  level: 1 | 2 | 3 | 4
  tone: StrengthTone
  label: string
}

function getPasswordStrength(password: string): PasswordStrengthResult {
  if (password.length < 6) {
    return {
      level: 1,
      tone: 'weak',
      label: 'Quá ngắn (tối thiểu 6 ký tự)',
    }
  }

  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasNumber = /\d/.test(password)
  const hasSpecial = /[^A-Za-z0-9]/.test(password)

  if (password.length >= 10 && hasLower && hasUpper && hasNumber && hasSpecial) {
    return {
      level: 4,
      tone: 'very-strong',
      label: 'Rất mạnh',
    }
  }

  if (password.length >= 8 && hasLower && hasUpper && hasNumber) {
    return {
      level: 3,
      tone: 'strong',
      label: 'Mạnh',
    }
  }

  return {
    level: 2,
    tone: 'medium',
    label: 'Trung bình (nên thêm chữ hoa hoặc số)',
  }
}

interface GoogleIdentityApi {
  accounts?: {
    id?: {
      initialize: (cfg: {
        client_id: string
        callback: (res: { credential?: string }) => void
      }) => void
      renderButton: (
        el: HTMLElement,
        opts: {
          theme: string
          size: string
          text: string
          shape?: string
          locale?: string
          width: number
        }
      ) => void
    }
  }
}

interface AuthModalProps {
  onNavigateHome?: () => void
}

export function AuthModal({ onNavigateHome }: AuthModalProps) {
  const { authModalOpen } = useAuth()
  if (!authModalOpen) return null
  return <AuthModalDialog onNavigateHome={onNavigateHome} />
}

function AuthModalDialog({ onNavigateHome }: AuthModalProps) {
  const {
    authModalMode,
    authModalHint,
    closeAuthModal,
    setAuthModalMode,
    login,
    register,
    loginWithGoogleCredential,
  } = useAuth()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false)
  const [touchedFields, setTouchedFields] = useState({
    fullName: false,
    email: false,
    confirmPassword: false,
  })
  const [duplicateEmailError, setDuplicateEmailError] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successBanner, setSuccessBanner] = useState<string | null>(null)

  // Trạng thái nút Google Identity Services (GIS) thật
  const [gisUnavailable, setGisUnavailable] = useState(false)

  // Luồng Quên mật khẩu 2 bước qua Email thật
  const [forgotStage, setForgotStage] = useState<'none' | 'email' | 'otp'>('none')
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [forgotMessage, setForgotMessage] = useState<string | null>(null)
  const [resendCooldown, setResendCooldown] = useState(0)

  const firstInputRef = useRef<HTMLInputElement>(null)
  const googleRealBtnRef = useRef<HTMLDivElement>(null)
  const loginWithGoogleRef = useRef(loginWithGoogleCredential)

  useEffect(() => {
    loginWithGoogleRef.current = loginWithGoogleCredential
  }, [loginWithGoogleCredential])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => {
      window.clearInterval(timer)
    }
  }, [resendCooldown])

  const resetAllFormState = useCallback(() => {
    setFullName('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setAcceptedPrivacy(false)
    setTouchedFields({
      fullName: false,
      email: false,
      confirmPassword: false,
    })
    setDuplicateEmailError(false)
    setForgotStage('none')
    setOtpCode('')
    setNewPassword('')
    setForgotMessage(null)
    setResendCooldown(0)
    setSuccessBanner(null)
    setError(null)
    setGisUnavailable(false)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      firstInputRef.current?.focus()
    }, 30)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        resetAllFormState()
        closeAuthModal()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [authModalMode, forgotStage, submitting, closeAuthModal, resetAllFormState])

  // Nạp và hiển thị nút "Tiếp tục với Google" chuẩn Google Identity Services (GIS)
  useEffect(() => {
    if (forgotStage !== 'none') return
    if (!GOOGLE_CLIENT_ID) return

    let cancelled = false
    let pollInterval: number | null = null
    let attempts = 0

    const tryMountGis = (): boolean => {
      if (cancelled || !googleRealBtnRef.current) return false
      const g = (window as unknown as { google?: GoogleIdentityApi }).google
      const idApi = g?.accounts?.id
      if (!idApi) return false

      const containerWidth = googleRealBtnRef.current.clientWidth || 396
      googleRealBtnRef.current.innerHTML = ''
      idApi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response.credential) return
          setSubmitting(true)
          setError(null)
          try {
            await loginWithGoogleRef.current(response.credential)
          } catch (err) {
            setError(
              err instanceof ApiError
                ? err.userMessage
                : 'Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại.'
            )
          } finally {
            setSubmitting(false)
          }
        },
      })
      idApi.renderButton(googleRealBtnRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        locale: 'vi',
        width: Math.min(416, Math.max(260, containerWidth)),
      })
      setGisUnavailable(false)
      return true
    }

    if (!tryMountGis()) {
      pollInterval = window.setInterval(() => {
        attempts += 1
        if (tryMountGis() || cancelled) {
          if (pollInterval !== null) window.clearInterval(pollInterval)
          return
        }
        if (attempts >= 35) {
          if (pollInterval !== null) window.clearInterval(pollInterval)
          if (!cancelled) setGisUnavailable(true)
        }
      }, 100)
    }

    return () => {
      cancelled = true
      if (pollInterval !== null) window.clearInterval(pollInterval)
    }
  }, [forgotStage, authModalMode])

  const isRegister = authModalMode === 'register'
  const isForgot = forgotStage !== 'none'

  const normalizedFullName = fullName.trim().replace(/\s+/g, ' ')
  const cleanEmailValue = email.trim()
  const fullNameError =
    isRegister && touchedFields.fullName && normalizedFullName.length < 2
      ? 'Họ và tên cần tối thiểu 2 ký tự.'
      : null
  const emailError =
    isRegister && touchedFields.email && !EMAIL_REGEX.test(cleanEmailValue)
      ? 'Vui lòng nhập địa chỉ email hợp lệ.'
      : null
  const passwordsMatch =
    isRegister &&
    password.length >= 6 &&
    confirmPassword.length > 0 &&
    confirmPassword === password
  const confirmPasswordError =
    isRegister && confirmPassword.length > 0 && confirmPassword !== password
      ? 'Mật khẩu xác nhận chưa khớp'
      : null
  const passwordStrength =
    isRegister && password.length > 0 ? getPasswordStrength(password) : null
  const isRegisterFormValid =
    normalizedFullName.length >= 2 &&
    EMAIL_REGEX.test(cleanEmailValue) &&
    password.length >= 6 &&
    confirmPassword === password &&
    acceptedPrivacy

  const switchMode = (nextMode: 'login' | 'register') => {
    if (submitting) return
    resetAllFormState()
    setAuthModalMode(nextMode)
  }

  const handleCloseModal = () => {
    if (submitting) return
    resetAllFormState()
    closeAuthModal()
  }

  const handleBrandNavigateHome = () => {
    if (submitting) return
    handleCloseModal()
    onNavigateHome?.()
  }

  const handleSendResetOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (submitting) return
    setError(null)
    setForgotMessage(null)

    const cleanEmail = email.trim()
    if (cleanEmail.length < 3 || !cleanEmail.includes('@')) {
      setError('Vui lòng nhập địa chỉ email bạn đã dùng để đăng ký.')
      return
    }

    setSubmitting(true)
    try {
      const res = await requestPasswordReset({ email: cleanEmail })
      setForgotMessage(res.message)
      setResendCooldown(res.cooldown_seconds ?? 60)
      setOtpCode('')
      setNewPassword('')
      setForgotStage('otp')
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể gửi email xác nhận lúc này. Vui lòng thử lại sau.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)

    const cleanEmail = email.trim()
    const cleanOtp = otpCode.trim()
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Vui lòng nhập đủ mã xác nhận gồm 6 chữ số trong email.')
      return
    }
    if (newPassword.length < 6) {
      setError('Mật khẩu mới cần có ít nhất 6 ký tự để bảo mật tài khoản.')
      return
    }

    setSubmitting(true)
    try {
      const res = await confirmPasswordReset({
        email: cleanEmail,
        otp_code: cleanOtp,
        new_password: newPassword,
      })
      setForgotStage('none')
      setOtpCode('')
      setNewPassword('')
      setForgotMessage(null)
      setResendCooldown(0)
      setPassword('')
      setAuthModalMode('login')
      setSuccessBanner(res.message)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể đặt lại mật khẩu lúc này. Vui lòng kiểm tra lại mã xác nhận.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)
    setDuplicateEmailError(false)

    const cleanEmail = email.trim()
    if (isRegister) {
      setTouchedFields({
        fullName: true,
        email: true,
        confirmPassword: true,
      })
      if (normalizedFullName.length < 2) {
        setError('Vui lòng nhập họ và tên đầy đủ (ít nhất 2 ký tự).')
        return
      }
      if (!EMAIL_REGEX.test(cleanEmail)) {
        setError('Vui lòng nhập địa chỉ email hợp lệ (ví dụ: tenban@gmail.com).')
        return
      }
      if (password.length < 6) {
        setError('Mật khẩu cần có ít nhất 6 ký tự để bảo mật tài khoản.')
        return
      }
      if (confirmPassword !== password) {
        setError('Mật khẩu xác nhận chưa khớp.')
        return
      }
      if (!acceptedPrivacy) {
        setError('Vui lòng đồng ý chính sách bảo mật dữ liệu sức khỏe của KidneyCare.')
        return
      }
    } else {
      if (cleanEmail.length < 3 || !cleanEmail.includes('@')) {
        setError('Vui lòng nhập địa chỉ email hợp lệ (ví dụ: tenban@gmail.com).')
        return
      }
      if (password.length === 0) {
        setError('Vui lòng nhập mật khẩu của bạn.')
        return
      }
    }

    setSubmitting(true)
    try {
      if (isRegister) {
        await register({
          full_name: normalizedFullName,
          email: cleanEmail,
          password,
        })
      } else {
        await login({
          email: cleanEmail,
          password,
        })
      }
      setPassword('')
      setConfirmPassword('')
    } catch (err) {
      const isDuplicate =
        isRegister &&
        err instanceof ApiError &&
        (err.status === 409 ||
          (err.status === 400 &&
            /tồn tại|đã được|exist|duplicate/i.test(err.userMessage)))
      setDuplicateEmailError(isDuplicate)
      setError(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể hoàn tất thao tác lúc này. Vui lòng thử lại.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="auth-backdrop no-print"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          handleCloseModal()
        }
      }}
    >
      <div
        id="auth-modal-dialog"
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <div className="auth-modal-header">
          <div className="auth-modal-brand-wrap">
            <button
              type="button"
              className="auth-modal-brand-btn"
              onClick={handleBrandNavigateHome}
              disabled={submitting}
              aria-label="KidneyCare - Về trang Tổng quan"
            >
              <span className="auth-modal-brand-icon" aria-hidden="true">
                <img
                  src="/logo.png"
                  alt=""
                  width={34}
                  height={34}
                  className="auth-modal-logo-img"
                />
              </span>
              <span className="auth-modal-brand-copy">
                <span className="auth-modal-brand-name" translate="no">
                  KidneyCare<span className="auth-modal-brand-dot">.</span>
                </span>
                <span className="auth-modal-kicker">Không gian cá nhân</span>
              </span>
            </button>
            <h2 id="auth-modal-title" className="auth-modal-title">
              {isForgot
                ? 'Khôi phục mật khẩu'
                : isRegister
                  ? 'Tạo tài khoản miễn phí'
                  : 'Đăng nhập tài khoản'}
            </h2>
          </div>

          <button
            type="button"
            className="auth-close-btn"
            aria-label="Đóng cửa sổ đăng nhập"
            disabled={submitting}
            onClick={handleCloseModal}
          >
            <CloseIcon size={20} />
          </button>
        </div>

        {!isForgot && (
          <div className="auth-tabs" role="tablist" aria-label="Chọn đăng nhập hoặc đăng ký">
            <button
              id="auth-tab-login"
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={`auth-tab ${!isRegister ? 'is-active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Đăng nhập
            </button>
            <button
              id="auth-tab-register"
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={`auth-tab ${isRegister ? 'is-active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Đăng ký mới
            </button>
          </div>
        )}

        {!isForgot && successBanner && (
          <div id="auth-success-banner" className="auth-success-banner" role="status">
            {successBanner}
          </div>
        )}

        {!isForgot && authModalHint && (
          <div id="auth-modal-hint" className="auth-hint-box" role="note">
            <FigmaIcon name="shield" size={18} />
            <span>{authModalHint}</span>
          </div>
        )}

        {forgotStage === 'email' && (
          <form
            key="forgot-email"
            onSubmit={handleSendResetOtp}
            className="auth-form auth-forgot-panel"
            autoComplete="off"
            noValidate
          >
            <p className="auth-forgot-desc">
              Nhập địa chỉ email bạn đã đăng ký. Hệ thống sẽ gửi mã xác nhận gồm 6 chữ số về
              hộp thư của bạn để đặt lại mật khẩu mới.
            </p>

            <div className="auth-field">
              <label htmlFor="auth-forgot-email" className="auth-label">
                Email đã đăng ký
              </label>
              <input
                ref={firstInputRef}
                id="auth-forgot-email"
                type="email"
                autoComplete="email"
                placeholder="Ví dụ: tenban@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="auth-input"
              />
            </div>

            {error && (
              <div id="auth-error-msg" className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              id="auth-forgot-send-btn"
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={submitting}
            >
              {submitting ? 'Đang gửi email...' : 'Gửi mã xác nhận qua Email'}
            </button>

            <div className="auth-forgot-footer-links">
              <button
                type="button"
                className="auth-forgot-link"
                disabled={submitting}
                onClick={() => switchMode('login')}
              >
                Quay lại đăng nhập
              </button>
            </div>
          </form>
        )}

        {forgotStage === 'otp' && (
          <form
            key="forgot-otp"
            onSubmit={handleConfirmResetPassword}
            className="auth-form auth-forgot-panel"
            autoComplete="off"
            noValidate
          >
            <div className="auth-email-sent-box" role="status">
              <p className="auth-email-sent-title">Kiểm tra hộp thư của bạn</p>
              <p className="auth-email-sent-desc">
                {forgotMessage ??
                  `Chúng tôi đã gửi mã xác nhận 6 chữ số đến email ${email.trim()}. Vui lòng kiểm tra hộp thư đến hoặc thư rác.`}
              </p>
            </div>

            <div className="auth-field">
              <label htmlFor="auth-reset-otp" className="auth-label">
                Mã xác nhận (6 chữ số)
              </label>
              <input
                ref={firstInputRef}
                id="auth-reset-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="______"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="auth-input auth-otp-input"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="auth-reset-new-password" className="auth-label">
                Mật khẩu mới (từ 6 ký tự trở lên)
              </label>
              <div className="auth-password-wrap">
                <input
                  id="auth-reset-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Nhập mật khẩu mới"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="auth-input auth-input--password"
                />
                <button
                  type="button"
                  className="auth-toggle-pw"
                  aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                  onClick={() => setShowNewPassword((prev) => !prev)}
                >
                  {showNewPassword ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
            </div>

            {error && (
              <div id="auth-error-msg" className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              id="auth-reset-submit-btn"
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={submitting}
            >
              {submitting ? 'Đang cập nhật...' : 'Xác nhận đặt lại mật khẩu'}
            </button>

            <div className="auth-forgot-footer-links">
              <button
                type="button"
                id="auth-resend-otp-btn"
                className="auth-forgot-link"
                disabled={submitting || resendCooldown > 0}
                onClick={() => handleSendResetOtp()}
              >
                {resendCooldown > 0
                  ? `Gửi lại mã sau ${resendCooldown}s`
                  : 'Gửi lại mã khác'}
              </button>
              <button
                type="button"
                className="auth-forgot-link"
                disabled={submitting}
                onClick={() => switchMode('login')}
              >
                Quay lại đăng nhập
              </button>
            </div>
          </form>
        )}

        {!isForgot && (
          <>
            {/* Nút Tiếp tục với Google chính thức từ Google Identity Services */}
            <div className="auth-google-section">
              {GOOGLE_CLIENT_ID ? (
                <>
                  <div
                    id="auth-google-gis-slot"
                    ref={googleRealBtnRef}
                    className="auth-google-gis-slot"
                  />
                  {gisUnavailable && (
                    <p className="auth-google-unavailable" role="status">
                      Không thể tải nút đăng nhập Google lúc này. Bạn có thể đăng nhập bằng
                      email ở bên dưới hoặc tải lại trang khi có kết nối mạng.
                    </p>
                  )}
                </>
              ) : (
                <p className="auth-google-unavailable" role="status">
                  Tính năng đăng nhập Google chưa được kích hoạt cấu hình. Vui lòng dùng email bên
                  dưới.
                </p>
              )}
            </div>

            <div className="auth-guest-divider">
              <span>hoặc dùng email của bạn</span>
            </div>

            <form
              key={authModalMode}
              onSubmit={handleSubmit}
              className="auth-form"
              autoComplete={isRegister ? 'off' : 'on'}
              noValidate
            >
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-fullname" className="auth-label">
                    Họ và tên hiển thị
                  </label>
                  <input
                    ref={firstInputRef}
                    id="auth-fullname"
                    name="register-fullname"
                    type="text"
                    autoComplete="off"
                    placeholder="Ví dụ: Nguyen Van A"
                    value={fullName}
                    aria-invalid={fullNameError ? true : undefined}
                    onChange={(e) => setFullName(e.target.value)}
                    onBlur={() => {
                      setFullName((prev) => prev.trim().replace(/\s+/g, ' '))
                      setTouchedFields((prev) => ({ ...prev, fullName: true }))
                    }}
                    className={`auth-input ${fullNameError ? 'is-invalid' : ''}`.trim()}
                  />
                  {fullNameError && (
                    <p className="auth-field-error" role="alert">
                      {fullNameError}
                    </p>
                  )}
                </div>
              )}

              <div className="auth-field">
                <label
                  htmlFor={isRegister ? 'auth-register-email' : 'auth-identifier'}
                  className="auth-label"
                >
                  Email của bạn
                </label>
                <input
                  ref={!isRegister ? firstInputRef : undefined}
                  id={isRegister ? 'auth-register-email' : 'auth-identifier'}
                  name={isRegister ? 'register-email' : 'login-email'}
                  type="email"
                  autoComplete={isRegister ? 'off' : 'email'}
                  placeholder="Ví dụ: tenban@gmail.com"
                  value={email}
                  aria-invalid={emailError ? true : undefined}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (duplicateEmailError) {
                      setDuplicateEmailError(false)
                    }
                  }}
                  onBlur={() => {
                    if (isRegister) {
                      setEmail((prev) => prev.trim())
                      setTouchedFields((prev) => ({ ...prev, email: true }))
                    }
                  }}
                  className={`auth-input ${emailError ? 'is-invalid' : ''}`.trim()}
                />
                {emailError && (
                  <p className="auth-field-error" role="alert">
                    {emailError}
                  </p>
                )}
              </div>

              <div className="auth-field">
                <label
                  htmlFor={isRegister ? 'auth-register-password' : 'auth-password'}
                  className="auth-label"
                >
                  Mật khẩu {isRegister ? '(từ 6 ký tự trở lên)' : ''}
                </label>
                <div className="auth-password-wrap">
                  <input
                    id={isRegister ? 'auth-register-password' : 'auth-password'}
                    name={isRegister ? 'register-password' : 'login-password'}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    placeholder={
                      isRegister ? 'Nhập mật khẩu tối thiểu 6 ký tự' : 'Nhập mật khẩu của bạn'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="auth-input auth-input--password"
                  />
                  <button
                    type="button"
                    className="auth-toggle-pw"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Ẩn' : 'Hiện'}
                  </button>
                </div>

                {passwordStrength && (
                  <div className="auth-strength" aria-live="polite">
                    <div className="auth-strength-bars" aria-hidden="true">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={`auth-strength-bar ${step <= passwordStrength.level
                            ? `is-${passwordStrength.tone}`
                            : ''
                            }`.trim()}
                        />
                      ))}
                    </div>
                    <span className={`auth-strength-label is-${passwordStrength.tone}`}>
                      {passwordStrength.label}
                    </span>
                  </div>
                )}

                {!isRegister && (
                  <div className="auth-password-meta-row">
                    <button
                      id="auth-forgot-link"
                      type="button"
                      className="auth-forgot-link"
                      onClick={() => {
                        resetAllFormState()
                        setForgotStage('email')
                      }}
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                )}
              </div>

              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-register-confirm-password" className="auth-label">
                    Xác nhận mật khẩu
                  </label>
                  <div className="auth-password-wrap">
                    <input
                      id="auth-register-confirm-password"
                      name="register-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Nhập lại mật khẩu phía trên"
                      value={confirmPassword}
                      aria-invalid={confirmPasswordError ? true : undefined}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onBlur={() =>
                        setTouchedFields((prev) => ({
                          ...prev,
                          confirmPassword: true,
                        }))
                      }
                      className={`auth-input auth-input--password ${passwordsMatch ? 'auth-input--password-check' : ''
                        } ${confirmPasswordError ? 'is-invalid' : ''}`.trim()}
                    />
                    {passwordsMatch && (
                      <span
                        className="auth-match-icon"
                        aria-label="Mật khẩu xác nhận đã khớp"
                      >
                        <CheckCircleIcon size={18} />
                      </span>
                    )}
                    <button
                      type="button"
                      className="auth-toggle-pw"
                      aria-label={
                        showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'
                      }
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                    >
                      {showConfirmPassword ? 'Ẩn' : 'Hiện'}
                    </button>
                  </div>
                  {confirmPasswordError && (
                    <p className="auth-field-error" role="alert">
                      {confirmPasswordError}
                    </p>
                  )}
                </div>
              )}

              {isRegister && (
                <label className="auth-consent-label">
                  <input
                    id="auth-privacy-consent"
                    type="checkbox"
                    checked={acceptedPrivacy}
                    onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                    className="auth-consent-checkbox"
                  />
                  <span>
                    Tôi đồng ý lưu trữ dữ liệu kiểm tra sức khỏe riêng tư theo chính sách bảo mật
                    của KidneyCare.
                  </span>
                </label>
              )}

              {error && (
                <div id="auth-error-msg" className="auth-error" role="alert">
                  <p className="auth-error-text">{error}</p>
                  {duplicateEmailError && (
                    <button
                      type="button"
                      className="auth-duplicate-cta"
                      onClick={() => switchMode('login')}
                    >
                      <span>Chuyển sang Đăng nhập ngay</span>
                      <ArrowRightIcon size={15} />
                    </button>
                  )}
                </div>
              )}

              <button
                id="auth-submit-btn"
                type="submit"
                className="btn btn-primary auth-submit-btn"
                disabled={submitting || (isRegister && !isRegisterFormValid)}
              >
                {submitting ? (
                  <>
                    <span className="auth-btn-spinner" aria-hidden="true" />
                    <span>
                      {isRegister
                        ? 'Đang khởi tạo không gian sức khỏe...'
                        : 'Đang xử lý...'}
                    </span>
                  </>
                ) : isRegister ? (
                  'Đăng ký và bắt đầu kiểm tra'
                ) : (
                  'Đăng nhập bằng Email'
                )}
              </button>
            </form>
          </>
        )}

        <p className="auth-privacy-note">
          Thông tin sức khỏe của bạn được bảo mật riêng tư và chỉ hiển thị cho chính tài khoản
          của bạn.
        </p>
      </div>
    </div>
  )
}
