import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/apiClient.ts'
import { sendChatMessage } from '../services/ckdApi.ts'
import type { ChatClinicalContext, ChatHistoryTurn } from '../types/ckd.ts'
import { CloseIcon } from './Icons.tsx'
import './HealthChatbot.css'

interface HealthChatbotProps {
  clinicalContext: ChatClinicalContext | null
}

interface ChatUiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

const GENERAL_QUICK_SUGGESTIONS: readonly string[] = [
  'Giải thích kết quả xét nghiệm của tôi',
  'Chế độ ăn tốt cho người có nguy cơ thận mạn',
  'Chỉ số Creatinine bao nhiêu là đáng lo?',
  'Cách kiểm soát huyết áp để bảo vệ thận',
] as const

const PERSONALIZED_QUICK_SUGGESTIONS: readonly string[] = [
  'Giải thích kết quả xét nghiệm của tôi',
  'Tôi cần chuẩn bị gì khi đi khám bác sĩ?',
  'Chế độ ăn phù hợp với chỉ số hiện tại',
  'Làm sao cải thiện Creatinine & eGFR?',
] as const

const INITIAL_ASSISTANT_MESSAGE: ChatUiMessage = {
  id: 'welcome-msg',
  role: 'assistant',
  content:
    'Chào bạn! Mình là **Trợ lý KidneyCare**. Bạn có thể hỏi về cách đọc các chỉ số thận (Creatinine, eGFR, Albumin), chế độ ăn uống hoặc cách theo dõi huyết áp – đường huyết hằng ngày.',
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    return <span key={idx}>{part}</span>
  })
}

function renderFormattedReply(content: string): React.ReactNode {
  const blocks = content.split(/\n{2,}/)
  return blocks.map((block, bIdx) => {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    const isBulletLine = (line: string) => /^([-*•]|\d+\.)\s+/.test(line)
    const stripBulletPrefix = (line: string) =>
      line.replace(/^([-*•]|\d+\.)\s+/, '')

    const bulletLines = lines.filter(isBulletLine)
    if (bulletLines.length > 0 && bulletLines.length === lines.length) {
      const isOrdered = /^\d+\.\s+/.test(bulletLines[0])
      const ListTag = isOrdered ? 'ol' : 'ul'
      return (
        <ListTag
          key={bIdx}
          className={`chatbot-msg-list ${isOrdered ? 'is-ordered' : ''}`.trim()}
        >
          {bulletLines.map((line, lIdx) => (
            <li key={lIdx}>{renderInlineBold(stripBulletPrefix(line))}</li>
          ))}
        </ListTag>
      )
    }

    return (
      <div key={bIdx} className="chatbot-msg-block">
        {lines.map((line, lIdx) => {
          if (/^#{1,4}\s+/.test(line)) {
            return (
              <p key={lIdx} className="chatbot-msg-heading">
                {renderInlineBold(line.replace(/^#{1,4}\s+/, ''))}
              </p>
            )
          }
          if (isBulletLine(line)) {
            return (
              <div key={lIdx} className="chatbot-msg-bullet-line">
                <span aria-hidden="true">•</span>
                <span>{renderInlineBold(stripBulletPrefix(line))}</span>
              </div>
            )
          }
          return (
            <p key={lIdx} className="chatbot-msg-para">
              {renderInlineBold(line)}
            </p>
          )
        })}
      </div>
    )
  })
}

export function HealthChatbot({ clinicalContext }: HealthChatbotProps) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatUiMessage[]>([
    INITIAL_ASSISTANT_MESSAGE,
  ])
  const [inputValue, setInputValue] = useState('')
  const [sending, setSending] = useState(false)
  const [errorText, setErrorText] = useState<string | null>(null)
  const [lastSource, setLastSource] = useState<
    'gemini' | 'openai' | 'fallback' | null
  >(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [open, messages, sending])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 60)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const hasConnectedContext = Boolean(
    clinicalContext &&
      (clinicalContext.risk_probability !== undefined ||
        clinicalContext.egfr !== undefined ||
        (clinicalContext.inputs && Object.keys(clinicalContext.inputs).length > 0))
  )

  const riskPercentText =
    clinicalContext?.risk_probability !== undefined
      ? `${(clinicalContext.risk_probability * 100).toFixed(1).replace('.', ',')}%`
      : null
  const egfrText =
    clinicalContext?.egfr !== undefined
      ? `${String(Number(clinicalContext.egfr.toFixed(1))).replace('.', ',')}`
      : null

  const statusText = hasConnectedContext
    ? `Đã kết nối hồ sơ đo gần nhất (${
        [
          riskPercentText ? `Nguy cơ: ${riskPercentText}` : null,
          egfrText ? `eGFR: ${egfrText}` : null,
        ]
          .filter(Boolean)
          .join(' • ') || 'Đã có dữ liệu'
      })`
    : 'Chế độ tư vấn chung • Hãy kiểm tra 8 chỉ số để nhận phân tích cá nhân hóa'

  const handleClearChat = () => {
    abortControllerRef.current?.abort()
    setMessages([INITIAL_ASSISTANT_MESSAGE])
    setErrorText(null)
    setLastSource(null)
    setSending(false)
  }

  const quickSuggestions = hasConnectedContext
    ? PERSONALIZED_QUICK_SUGGESTIONS
    : GENERAL_QUICK_SUGGESTIONS

  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim()
    if (!trimmed || sending) return

    const userMsg: ChatUiMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    }

    const recentHistory: ChatHistoryTurn[] = messages
      .filter((m) => m.id !== INITIAL_ASSISTANT_MESSAGE.id)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }))

    setMessages((prev) => [...prev, userMsg])
    setInputValue('')
    setErrorText(null)
    setSending(true)

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const response = await sendChatMessage(
        {
          message: trimmed,
          history: recentHistory,
          clinical_context: clinicalContext,
        },
        { signal: controller.signal }
      )
      if (controller.signal.aborted) return

      setLastSource(response.source)
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.reply,
        },
      ])
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof ApiError && err.code === 'ABORTED')
      ) {
        return
      }
      setErrorText(
        err instanceof ApiError
          ? err.userMessage
          : 'Không thể kết nối trợ lý AI lúc này. Vui lòng thử lại sau giây lát.'
      )
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      if (!controller.signal.aborted) {
        setSending(false)
      }
    }
  }

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void submitQuestion(inputValue)
  }

  return (
    <div className="chatbot-root no-print">
      {open && (
        <section
          id="kidneycare-chatbot-panel"
          className="chatbot-panel"
          aria-label="Trợ lý hỏi đáp sức khỏe thận KidneyCare"
        >
          {/* Header xanh ngọc đậm đồng bộ thương hiệu */}
          <header className="chatbot-header">
            <div className="chatbot-header-brand">
              <span className="chatbot-header-avatar" aria-hidden="true">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 6V2H8" />
                  <path d="m8 18-4 4V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2Z" />
                  <path d="M2 12h2" />
                  <path d="M9 11v2" />
                  <path d="M15 11v2" />
                  <path d="M20 12h2" />
                </svg>
              </span>
              <div className="chatbot-header-copy">
                <div className="chatbot-header-title-row">
                  <h2 className="chatbot-header-title">Trợ lý KidneyCare</h2>
                  {lastSource && (
                    <span
                      className={`chatbot-source-badge ${
                        lastSource === 'gemini' || lastSource === 'openai'
                          ? 'is-ai'
                          : 'is-fallback'
                      }`}
                    >
                      {lastSource === 'gemini'
                        ? 'Gemini AI'
                        : lastSource === 'openai'
                          ? 'AI Chat'
                          : 'Tư vấn cục bộ'}
                    </span>
                  )}
                </div>
                <span className="chatbot-header-sub">
                  Hỗ trợ giải thích chỉ số &amp; chăm sóc thận
                </span>
              </div>
            </div>

            <div className="chatbot-header-actions">
              <button
                type="button"
                className="chatbot-header-icon-btn"
                title="Xóa đoạn chat"
                aria-label="Xóa lịch sử trò chuyện"
                onClick={handleClearChat}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
              </button>
              <button
                type="button"
                className="chatbot-header-icon-btn"
                title="Thu nhỏ khung chat"
                aria-label="Thu nhỏ trợ lý sức khỏe"
                onClick={() => setOpen(false)}
              >
                <CloseIcon size={16} />
              </button>
            </div>
          </header>

          {/* Thanh trạng thái kết nối ngữ cảnh */}
          <div
            className={`chatbot-context-bar ${
              hasConnectedContext ? 'is-connected' : 'is-general'
            }`}
          >
            <span className="chatbot-context-dot" aria-hidden="true" />
            <span className="chatbot-context-text">{statusText}</span>
          </div>

          {/* Luồng tin nhắn */}
          <div className="chatbot-messages" role="log" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chatbot-msg-row ${
                  msg.role === 'user' ? 'is-user' : 'is-assistant'
                }`}
              >
                <div className="chatbot-msg-bubble">
                  {msg.role === 'assistant'
                    ? renderFormattedReply(msg.content)
                    : msg.content}
                </div>
              </div>
            ))}

            {sending && (
              <div className="chatbot-msg-row is-assistant">
                <div
                  className="chatbot-msg-bubble chatbot-typing-bubble"
                  aria-label="Trợ lý đang trả lời"
                >
                  <span className="chatbot-typing-dot" />
                  <span className="chatbot-typing-dot" />
                  <span className="chatbot-typing-dot" />
                </div>
              </div>
            )}

            {errorText && (
              <div className="chatbot-error-notice" role="alert">
                {errorText}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Các nút câu hỏi gợi ý nhanh */}
          <div className="chatbot-chips" aria-label="Câu hỏi gợi ý nhanh">
            {quickSuggestions.map((chip) => (
              <button
                key={chip}
                type="button"
                className="chatbot-chip-btn"
                disabled={sending}
                onClick={() => void submitQuestion(chip)}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Ô nhập câu hỏi */}
          <form onSubmit={handleFormSubmit} className="chatbot-input-bar">
            <input
              ref={inputRef}
              id="chatbot-question-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Nhập câu hỏi về sức khỏe thận..."
              maxLength={1200}
              disabled={sending}
              className="chatbot-input"
            />
            <button
              id="chatbot-send-btn"
              type="submit"
              disabled={sending || inputValue.trim().length === 0}
              className="chatbot-send-btn"
              aria-label="Gửi câu hỏi"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </svg>
            </button>
          </form>

          <p className="chatbot-footer-disclaimer">
            Thông tin chỉ mang tính tham khảo giáo dục sức khỏe, không thay thế chẩn đoán y
            khoa.
          </p>
        </section>
      )}

      {!open && (
        <button
          id="kidneycare-chatbot-launcher"
          type="button"
          className="chatbot-launcher-btn"
          aria-expanded={open}
          aria-controls="kidneycare-chatbot-panel"
          onClick={() => setOpen(true)}
        >
          <span className="chatbot-launcher-icon" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              <path d="M12 7v4" />
              <path d="M10 9h4" />
            </svg>
          </span>
          <span>Hỏi đáp sức khỏe</span>
        </button>
      )}
    </div>
  )
}
