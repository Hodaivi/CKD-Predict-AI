import { useEffect, useRef, useState } from 'react'
import { AssessmentWizard } from './components/AssessmentWizard.tsx'
import { AuthModal } from './components/auth/AuthModal.tsx'
import { FigmaIcon, type FigmaIconName } from './components/FigmaIcons.tsx'
import { HealthChatbot } from './components/HealthChatbot.tsx'
import { HistoryPanel } from './components/history/HistoryPanel.tsx'
import { KidneyCareGuide } from './components/KidneyCareGuide.tsx'
import { BioOrgan3DVisualizer } from './components/spatial/BioOrgan3DVisualizer.tsx'
import { SpatialCard3D } from './components/spatial/SpatialCard3D.tsx'
import { useAuth } from './context/authContextValue.ts'
import { fetchHistory } from './services/ckdApi.ts'
import type {
  ChatClinicalContext,
  CkdPredictPayload,
  CkdPredictResponse,
  HistoryRecord,
} from './types/ckd.ts'
import { getUserInitials } from './utils/authHelpers.ts'
import { evaluateClinicalRedFlags } from './utils/clinicalRedFlags.ts'
import './App.css'

type AppView = 'home' | 'assessment' | 'history' | 'guide'
type AssessmentLaunchMode = 'quick' | 'deep'

interface NavItem {
  label: string
  icon: FigmaIconName
  view: AppView
}

const CURRENT_YEAR = new Date().getFullYear()

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Tổng quan', icon: 'grid', view: 'home' },
  { label: 'Kiểm tra sức khỏe', icon: 'check', view: 'assessment' },
  { label: 'Lịch sử theo dõi', icon: 'chart', view: 'history' },
  { label: 'Cẩm nang chăm sóc thận', icon: 'book', view: 'guide' },
] as const

const AUTH_GATE_MESSAGE =
  'Vui lòng đăng nhập hoặc tạo tài khoản miễn phí để bắt đầu kiểm tra và lưu trữ hồ sơ sức khỏe của riêng bạn.'

function getLatestRiskMeta(record: HistoryRecord): {
  label: string
  tone: 'low' | 'mid' | 'high'
} {
  if (record.predicted_group === 'ckd') {
    return { label: 'Nguy cơ cao', tone: 'high' }
  }
  if (record.predicted_group === 'elevated') {
    return { label: 'Nên đi khám sớm', tone: 'high' }
  }
  if (record.predicted_group === 'moderate') {
    return { label: 'Cần theo dõi thêm', tone: 'mid' }
  }
  return { label: 'Nguy cơ thấp', tone: 'low' }
}

function buildContextFromHistoryRecord(
  record: HistoryRecord | null
): ChatClinicalContext | null {
  if (!record) return null
  const summary = record.summary ?? {}
  const inputs: ChatClinicalContext['inputs'] = {}
  const keys = ['age', 'bp', 'al', 'bgr', 'sc', 'hemo', 'htn', 'dm'] as const
  for (const k of keys) {
    const val = summary[k]
    if (typeof val === 'number' || typeof val === 'string') {
      inputs[k] = val
    }
  }

  let redFlags: string[] = []
  if (
    typeof summary.age === 'number' &&
    typeof summary.bp === 'number' &&
    typeof summary.al === 'number' &&
    typeof summary.bgr === 'number' &&
    typeof summary.sc === 'number' &&
    typeof summary.hemo === 'number' &&
    (summary.htn === 'yes' || summary.htn === 'no') &&
    (summary.dm === 'yes' || summary.dm === 'no')
  ) {
    const reconstructedPayload: CkdPredictPayload = {
      age: summary.age,
      bp: summary.bp,
      al: summary.al as CkdPredictPayload['al'],
      bgr: summary.bgr,
      sc: summary.sc,
      hemo: summary.hemo,
      htn: summary.htn,
      dm: summary.dm,
    }
    redFlags = evaluateClinicalRedFlags(reconstructedPayload).map(
      (f) => `${f.title} (${f.measuredValue})`
    )
  }

  return {
    risk_probability: record.score,
    risk_level: record.predicted_group,
    egfr: typeof summary.egfr_value === 'number' ? summary.egfr_value : undefined,
    stage: typeof summary.egfr_stage === 'string' ? summary.egfr_stage : undefined,
    inputs: Object.keys(inputs).length > 0 ? inputs : undefined,
    red_flags: redFlags.length > 0 ? redFlags : undefined,
  }
}

function App() {
  const { user, token, openAuthModal, logout } = useAuth()
  const [view, setView] = useState<AppView>('home')
  const [wizardSessionKey, setWizardSessionKey] = useState(1)
  const [initialMode, setInitialMode] = useState<AssessmentLaunchMode>('deep')
  const [startAtQuestions, setStartAtQuestions] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [latestLiveContext, setLatestLiveContext] =
    useState<ChatClinicalContext | null>(null)
  const [latestHistory, setLatestHistory] = useState<{
    token: string
    record: HistoryRecord | null
  } | null>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!user || !token) return
    if (view !== 'home' && latestHistory?.token === token) return
    const controller = new AbortController()
    fetchHistory({ authToken: token, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setLatestHistory({
            token,
            record: data.records[0] ?? null,
          })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLatestHistory({ token, record: null })
        }
      })
    return () => {
      controller.abort()
    }
  }, [user, token, view, latestHistory?.token])

  const displayedLatestRecord =
    user && token && latestHistory?.token === token ? latestHistory.record : null
  const latestMeta = displayedLatestRecord
    ? getLatestRiskMeta(displayedLatestRecord)
    : null
  const activeClinicalContext =
    latestLiveContext ?? buildContextFromHistoryRecord(displayedLatestRecord)

  useEffect(() => {
    if (!userMenuOpen && !mobileNavOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuOpen &&
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false)
        setMobileNavOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [userMenuOpen, mobileNavOpen])

  const navigate = (nextView: AppView) => {
    setView(nextView)
    setUserMenuOpen(false)
    setMobileNavOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const requireAuthThen = (action: () => void) => {
    if (user) {
      action()
      return
    }
    setMobileNavOpen(false)
    openAuthModal('login', AUTH_GATE_MESSAGE, action)
  }

  const startAssessment = (
    mode: AssessmentLaunchMode,
    skipIntro = false
  ) => {
    requireAuthThen(() => {
      setInitialMode(mode)
      setStartAtQuestions(skipIntro)
      setWizardSessionKey((prev) => prev + 1)
      navigate('assessment')
    })
  }

  const handleOpenHistory = () => {
    requireAuthThen(() => {
      navigate('history')
    })
  }

  const handleNavSelect = (targetView: AppView) => {
    if (targetView === 'assessment') {
      setMobileNavOpen(false)
      if (view !== 'assessment') {
        startAssessment('deep', false)
      }
      return
    }
    if (targetView === 'history') {
      handleOpenHistory()
      return
    }
    navigate(targetView)
  }

  const handleAssessmentComplete = (
    payload: CkdPredictPayload,
    result: CkdPredictResponse
  ) => {
    const flags = evaluateClinicalRedFlags(payload).map(
      (f) => `${f.title} (${f.measuredValue})`
    )
    setLatestLiveContext({
      risk_probability: result.probability_model_ckd,
      risk_level: result.predicted_group,
      egfr: result.egfr_value ?? undefined,
      stage: result.egfr_stage ?? undefined,
      inputs: {
        age: payload.age,
        bp: payload.bp,
        al: payload.al,
        bgr: payload.bgr,
        sc: payload.sc,
        hemo: payload.hemo,
        htn: payload.htn,
        dm: payload.dm,
      },
      red_flags: flags.length > 0 ? flags : undefined,
    })
  }

  const handleLogout = async () => {
    setUserMenuOpen(false)
    setMobileNavOpen(false)
    setLatestLiveContext(null)
    if (view === 'assessment' || view === 'history') {
      navigate('home')
    }
    await logout()
  }

  return (
    <div className="figma-shell">
      <div className="spatial-ambient-aura no-print" aria-hidden="true">
        <div className="spatial-aura-orb spatial-aura-orb--emerald" />
        <div className="spatial-aura-orb spatial-aura-orb--sky" />
        <div className="spatial-aura-orb spatial-aura-orb--amber" />
      </div>

      <a href="#figma-main-content" className="skip-link">
        Chuyển đến nội dung chính
      </a>

      {/* Top Navigation Bar 3 phần cân đối */}
      <header className="figma-topbar no-print">
        <div className="figma-topbar-inner">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault()
              navigate('home')
            }}
            className="figma-brand-link"
            aria-label="KidneyCare - Trang chủ"
          >
            <span className="figma-brand-mark" aria-hidden="true">
              <img
                src="/logo-light.png"
                alt=""
                width={28}
                height={28}
                className="figma-brand-logo-img"
              />
            </span>
            <span className="figma-brand-wordmark" translate="no">
              KidneyCare<span className="figma-brand-dot">.</span>
            </span>
          </a>

          <nav className="figma-topnav" aria-label="Điều hướng ứng dụng">
            {NAV_ITEMS.map((item) => {
              const isActive = view === item.view
              return (
                <button
                  key={item.view}
                  type="button"
                  data-nav-view={item.view}
                  aria-current={isActive ? 'page' : undefined}
                  className={`figma-topnav-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleNavSelect(item.view)}
                >
                  <FigmaIcon name={item.icon} size={18} />
                  <span>{item.label}</span>
                  {isActive && <span className="figma-topnav-dot" aria-hidden="true" />}
                </button>
              )
            })}
          </nav>

          <div className="figma-topbar-right">
            <span className="figma-topbar-status">
              <span className="figma-status-dot" aria-hidden="true" />
              <span>Chăm sóc sớm</span>
            </span>

            {!user ? (
              <div className="figma-guest-actions">
                <button
                  id="topbar-auth-btn"
                  type="button"
                  className="btn btn-primary figma-auth-cta-btn"
                  onClick={() => {
                    setMobileNavOpen(false)
                    openAuthModal('login')
                  }}
                >
                  Đăng nhập / Đăng ký
                </button>
              </div>
            ) : (
              <div className="figma-logged-actions">
                <div ref={userMenuRef} className="figma-user-menu-wrap">
                  <button
                    id="topbar-user-menu-btn"
                    type="button"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    className="figma-user-chip"
                    onClick={() => {
                      setMobileNavOpen(false)
                      setUserMenuOpen((prev) => !prev)
                    }}
                  >
                    {user.avatar_url ? (
                      <img
                        src={user.avatar_url}
                        alt=""
                        width={36}
                        height={36}
                        className="figma-avatar-img"
                      />
                    ) : (
                      <span className="figma-avatar-badge" aria-hidden="true">
                        {getUserInitials(user.full_name)}
                      </span>
                    )}
                    <span className="figma-user-name">{user.full_name}</span>
                    <span className="figma-user-caret" aria-hidden="true">
                      ▾
                    </span>
                  </button>

                  {userMenuOpen && (
                    <div
                      id="topbar-user-dropdown"
                      className="figma-user-dropdown"
                      role="menu"
                    >
                      <div className="figma-user-dropdown-head">
                        <span className="figma-user-dropdown-name">{user.full_name}</span>
                        <span className="figma-user-dropdown-email">{user.email}</span>
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        className="figma-user-dropdown-item"
                        onClick={handleOpenHistory}
                      >
                        Lịch sử theo dõi của tôi
                      </button>
                      <button
                        id="topbar-logout-btn"
                        type="button"
                        role="menuitem"
                        className="figma-user-dropdown-item figma-user-dropdown-item--danger"
                        onClick={handleLogout}
                      >
                        Đăng xuất
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              className="figma-mobile-menu-btn"
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileNavOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
              onClick={() => {
                setUserMenuOpen(false)
                setMobileNavOpen((prev) => !prev)
              }}
            >
              <FigmaIcon name={mobileNavOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </div>
      </header>

      {/* Ngăn kéo điều hướng trên Mobile / Tablet */}
      {mobileNavOpen && (
        <>
          <div
            className="figma-mobile-drawer-backdrop no-print"
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
          />
          <nav
            id="mobile-nav-drawer"
            className="figma-mobile-drawer no-print"
            aria-label="Điều hướng trên di động"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = view === item.view
              return (
                <button
                  key={item.view}
                  type="button"
                  data-mobile-nav-view={item.view}
                  aria-current={isActive ? 'page' : undefined}
                  className={`figma-mobile-drawer-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleNavSelect(item.view)}
                >
                  <FigmaIcon name={item.icon} size={20} />
                  <span>{item.label}</span>
                  {isActive && <span className="figma-topnav-dot" aria-hidden="true" />}
                </button>
              )
            })}
          </nav>
        </>
      )}

      {/* Vùng nội dung chính căn giữa */}
      <div className="figma-main-col">

        <main id="figma-main-content" className="figma-content">
          <div key={view} className="view-transition-enter">
            {view === 'home' && (
              <div className="figma-home-stack">
                <div className="figma-home-topbar">
                  <div className="figma-top-kicker">
                    <span className="figma-kicker-dot" aria-hidden="true" />
                    <span>Ngày mai khỏe mạnh hơn bắt đầu từ hôm nay</span>
                  </div>

                  {latestMeta && (
                    <button
                      type="button"
                      className="figma-latest-pill"
                      onClick={handleOpenHistory}
                    >
                      <span
                        className={`figma-latest-dot figma-latest-dot--${latestMeta.tone}`}
                        aria-hidden="true"
                      />
                      <span>
                        Kiểm tra gần nhất:{' '}
                        <strong className="figma-latest-level">{latestMeta.label}</strong>
                      </span>
                      <span className="figma-latest-sep" aria-hidden="true">
                        •
                      </span>
                      <span className="figma-latest-cta">Xem lịch sử →</span>
                    </button>
                  )}
                </div>

                {/* Asymmetric Editorial Hero + BioOrgan3DVisualizer */}
                <section className="figma-hero" aria-labelledby="hero-heading" data-enter="">
                  <div className="figma-hero-body">
                    <div className="figma-hero-eyebrow">
                      HIỂU RÕ HƠN. AN TÂM HƠN.
                    </div>
                    <h1 id="hero-heading" className="figma-hero-title">
                      Kiểm tra sức khỏe thận
                      <br className="figma-hero-br" /> của bạn trong 2 phút.
                    </h1>
                    <p className="figma-hero-desc">
                      Lắng nghe các tín hiệu sức khỏe qua hướng dẫn từng bước nhẹ nhàng.
                      Không thuật ngữ phức tạp, mang lại cái nhìn rõ ràng cho bạn và gia
                      đình.
                    </p>
                    <div className="figma-hero-actions">
                      <button
                        type="button"
                        data-cta-source="hero"
                        className="btn btn-primary figma-hero-cta"
                        onClick={() => startAssessment('quick', false)}
                      >
                        <span>Bắt đầu kiểm tra ngay</span>
                        <FigmaIcon name="arrow" size={20} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary figma-hero-secondary"
                        onClick={() => navigate('guide')}
                      >
                        Tìm hiểu 8 chỉ số
                      </button>
                    </div>
                  </div>

                  <div className="figma-hero-visual" data-enter="delay">
                    <BioOrgan3DVisualizer variant="hero" />
                  </div>
                </section>

                {/* 2 Thẻ chọn hình thức kiểm tra SpatialCard3D */}
                <section className="figma-modes-section" aria-labelledby="modes-heading">
                  <div className="figma-modes-header">
                    <div>
                      <h2 id="modes-heading" className="figma-section-title">
                        Chọn cách kiểm tra phù hợp với bạn
                      </h2>
                      <p className="figma-section-sub">
                        Hãy chọn hình thức bạn muốn bắt đầu. Hệ thống sẽ hướng dẫn từng bước
                        cụ thể.
                      </p>
                    </div>
                    <span className="figma-pill-tag">Miễn phí · Lưu lịch sử riêng tư</span>
                  </div>

                  <div className="figma-mode-grid">
                    <SpatialCard3D
                      as="button"
                      type="button"
                      glowColor="emerald"
                      stretch
                      maxTiltDeg={6}
                      data-home-mode="quick"
                      bodyClassName="figma-mode-card"
                      onClick={() => startAssessment('quick', false)}
                    >
                      <span className="figma-mode-icon figma-mode-icon--teal spatial-z-2">
                        <FigmaIcon name="check" size={28} />
                      </span>
                      <span className="figma-mode-kicker figma-mode-kicker--teal spatial-z-1">
                        Sàng lọc nhanh 1 phút
                      </span>
                      <h3 className="figma-mode-title spatial-z-2">
                        Kiểm tra nhanh qua triệu chứng
                      </h3>
                      <p className="figma-mode-desc spatial-z-1">
                        Vài câu hỏi đơn giản về tuổi, huyết áp và các dấu hiệu thường gặp.
                        Chưa cần phiếu xét nghiệm.
                      </p>
                      <div className="figma-mode-footer spatial-z-1">
                        <span className="figma-mode-time">
                          <FigmaIcon name="clock" size={16} />
                          <span>Khoảng 1–2 phút</span>
                        </span>
                        <span className="figma-mode-arrow figma-mode-arrow--teal">
                          <FigmaIcon name="arrow" size={20} />
                        </span>
                      </div>
                    </SpatialCard3D>

                    <SpatialCard3D
                      as="button"
                      type="button"
                      glowColor="sky"
                      stretch
                      maxTiltDeg={6}
                      data-home-mode="deep"
                      bodyClassName="figma-mode-card"
                      onClick={() => startAssessment('deep', false)}
                    >
                      <span className="figma-mode-icon figma-mode-icon--sky spatial-z-2">
                        <FigmaIcon name="lab" size={28} />
                      </span>
                      <span className="figma-mode-kicker figma-mode-kicker--sky spatial-z-1">
                        Đánh giá chuyên sâu
                      </span>
                      <h3 className="figma-mode-title spatial-z-2">
                        Phân tích chi tiết qua 8 chỉ số
                      </h3>
                      <p className="figma-mode-desc spatial-z-1">
                        Đã có phiếu xét nghiệm máu và nước tiểu gần đây? Hãy nhập 8 chỉ số
                        để nhận phân tích trực quan và lời khuyên.
                      </p>
                      <div className="figma-mode-footer spatial-z-1">
                        <span className="figma-mode-time">
                          <FigmaIcon name="clock" size={16} />
                          <span>Khoảng 3–5 phút</span>
                        </span>
                        <span className="figma-mode-arrow figma-mode-arrow--sky">
                          <FigmaIcon name="arrow" size={20} />
                        </span>
                      </div>
                    </SpatialCard3D>
                  </div>
                </section>

                {/* Khung nhắc nhẹ y khoa */}
                <div className="figma-awareness-box" role="note">
                  <span className="figma-awareness-icon" aria-hidden="true">
                    <FigmaIcon name="heart" size={20} />
                  </span>
                  <div>
                    <h3 className="figma-awareness-title">
                      Hiểu sớm một chút giúp bạn chủ động hơn rất nhiều.
                    </h3>
                    <p className="figma-awareness-desc">
                      Những thay đổi ở thận thường diễn ra âm thầm. Kiểm tra sức khỏe định
                      kỳ giúp bạn yên tâm và trao đổi kịp thời với bác sĩ.
                    </p>
                  </div>
                </div>

                {/* Thẻ gợi ý cẩm nang (chuyển từ đáy sidebar trước đây) */}
                <div className="figma-home-tip-card">
                  <div className="figma-home-tip-lead">
                    <span className="figma-home-tip-icon" aria-hidden="true">
                      <FigmaIcon name="leaf" size={20} />
                    </span>
                    <div>
                      <h3 className="figma-home-tip-title">Từng bước nhỏ. Khỏe mạnh hơn.</h3>
                      <p className="figma-home-tip-desc">
                        Hiểu rõ sức khỏe thận hôm nay sẽ giúp bạn an tâm và chủ động hơn cho
                        ngày mai.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="figma-home-tip-link"
                    onClick={() => navigate('guide')}
                  >
                    <span>Xem cẩm nang chăm sóc</span>
                    <FigmaIcon name="arrow" size={16} />
                  </button>
                </div>

                {/* Hàng chân trang tin cậy */}
                <div className="figma-trust-row">
                  <span className="figma-trust-item">
                    <FigmaIcon name="shield" size={16} />
                    <span>Riêng tư &amp; an toàn trên thiết bị</span>
                  </span>
                  <span className="figma-trust-sep" aria-hidden="true" />
                  <span className="figma-trust-item">
                    <FigmaIcon name="chart" size={16} />
                    <span>Phân tích giải thích trực quan (XAI)</span>
                  </span>
                  <span className="figma-trust-sep" aria-hidden="true" />
                  <span className="figma-trust-item">
                    <FigmaIcon name="heart" size={16} />
                    <span>Thiết kế tận tâm vì người bệnh</span>
                  </span>
                </div>
              </div>
            )}

            {view === 'assessment' && (
              <AssessmentWizard
                key={wizardSessionKey}
                embedded
                initialMode={initialMode}
                startAtQuestions={startAtQuestions}
                onExit={() => navigate('home')}
                onOpenHistory={() => navigate('history')}
                onAssessmentComplete={handleAssessmentComplete}
              />
            )}

            {view === 'history' && (
              <HistoryPanel
                embedded
                onClose={() => navigate('home')}
                onStartNewAssessment={() => startAssessment('deep', false)}
              />
            )}

            {view === 'guide' && (
              <KidneyCareGuide
                onStartAssessment={(mode) => startAssessment(mode, false)}
              />
            )}
          </div>

          <footer className="figma-footer no-print">
            <span>
              Thiết kế vì sự an tâm của bạn. Kết quả chỉ mang tính tham khảo, không thay thế
              chẩn đoán hay lời khuyên của bác sĩ
            </span>
            <span className="figma-footer-dot" aria-hidden="true">
              {' '}
              •{' '}
            </span>
            <span>© {CURRENT_YEAR} KidneyCare</span>
          </footer>
        </main>
      </div>

      <AuthModal onNavigateHome={() => navigate('home')} />
      <HealthChatbot clinicalContext={activeClinicalContext} />
    </div>
  )
}

export default App
