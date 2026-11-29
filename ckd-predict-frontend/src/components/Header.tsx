import { useEffect, useRef, useState } from 'react'
import { CloseIcon, HeartPulseIcon, MenuIcon } from './Icons'

export type HeaderTriggerSource = 'header' | 'mobile-menu'

interface HeaderProps {
  onStartAssessment: (source: HeaderTriggerSource) => void
  onOpenHistory?: () => void
}

export function Header({ onStartAssessment, onOpenHistory }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  const handleNavClick = () => {
    setMenuOpen(false)
  }

  const handleCtaClick = () => {
    const source: HeaderTriggerSource = menuOpen ? 'mobile-menu' : 'header'
    setMenuOpen(false)
    onStartAssessment(source)
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#top" className="brand-link" aria-label="Sức khỏe Thận - Trang chủ">
          <span className="brand-mark" aria-hidden="true">
            <HeartPulseIcon size={22} />
          </span>
          <span className="brand-text">
            <span className="brand-name">Sức khỏe Thận</span>
            <span className="brand-sub">Trợ lý đánh giá nguy cơ</span>
          </span>
        </a>

        <button
          ref={menuButtonRef}
          type="button"
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <CloseIcon size={22} /> : <MenuIcon size={22} />}
          <span>Menu</span>
        </button>

        <nav
          id="primary-navigation"
          className={`primary-nav ${menuOpen ? 'is-open' : ''}`}
          aria-label="Điều hướng chính"
        >
          <ul className="nav-list">
            <li>
              <a href="#quy-trinh" className="nav-link" onClick={handleNavClick}>
                Cách thực hiện
              </a>
            </li>
            <li>
              <a href="#chi-so" className="nav-link" onClick={handleNavClick}>
                8 chỉ số
              </a>
            </li>
            <li>
              <a href="#xem-truoc" className="nav-link" onClick={handleNavClick}>
                Xem mẫu
              </a>
            </li>
            <li>
              <a href="#nghien-cuu" className="nav-link" onClick={handleNavClick}>
                Lưu ý y khoa
              </a>
            </li>
            {onOpenHistory && (
              <li>
                <button
                  type="button"
                  className="nav-link nav-link-btn"
                  data-nav-action="history"
                  onClick={() => {
                    setMenuOpen(false)
                    onOpenHistory()
                  }}
                >
                  Lịch sử theo dõi
                </button>
              </li>
            )}
          </ul>
          <button
            type="button"
            className="btn btn-primary header-cta"
            data-cta-source="header"
            onClick={handleCtaClick}
          >
            Bắt đầu kiểm tra
          </button>
        </nav>
      </div>
    </header>
  )
}
