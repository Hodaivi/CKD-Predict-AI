import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  fetchCurrentUser,
  loginUser,
  loginWithGoogle,
  logoutUser,
  registerUser,
} from '../services/ckdApi.ts'
import type {
  AuthLoginPayload,
  AuthRegisterPayload,
  UserPublic,
} from '../types/ckd.ts'
import { AUTH_TOKEN_STORAGE_KEY } from '../utils/authHelpers.ts'
import {
  AuthContext,
  type AuthContextValue,
  type AuthModalMode,
} from './authContextValue.ts'

function readStoredToken(): string | null {
  try {
    const val = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
    return val && val.trim() !== '' ? val.trim() : null
  } catch {
    return null
  }
}

function writeStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readStoredToken())
  const [user, setUser] = useState<UserPublic | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(
    () => readStoredToken() !== null
  )
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login')
  const [authModalHint, setAuthModalHint] = useState<string | null>(null)
  const pendingSuccessActionRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const stored = readStoredToken()
    if (!stored) {
      return
    }

    let active = true
    ;(async () => {
      try {
        const me = await fetchCurrentUser({ authToken: stored })
        if (active) {
          setUser(me)
          setToken(stored)
        }
      } catch {
        if (active) {
          writeStoredToken(null)
          setToken(null)
          setUser(null)
        }
      } finally {
        if (active) {
          setAuthLoading(false)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [])

  const openAuthModal = useCallback(
    (
      mode: AuthModalMode = 'login',
      hint: string | null = null,
      onSuccess?: () => void
    ) => {
      pendingSuccessActionRef.current = onSuccess ?? null
      setAuthModalMode(mode)
      setAuthModalHint(hint)
      setAuthModalOpen(true)
    },
    []
  )

  const closeAuthModal = useCallback(() => {
    pendingSuccessActionRef.current = null
    setAuthModalOpen(false)
    setAuthModalHint(null)
  }, [])

  const completeAuth = useCallback((nextToken: string, nextUser: UserPublic) => {
    writeStoredToken(nextToken)
    setToken(nextToken)
    setUser(nextUser)
    setAuthModalOpen(false)
    setAuthModalHint(null)
    const pendingAction = pendingSuccessActionRef.current
    pendingSuccessActionRef.current = null
    if (pendingAction) {
      pendingAction()
    }
  }, [])

  const login = useCallback(
    async (payload: AuthLoginPayload) => {
      const res = await loginUser(payload)
      completeAuth(res.token, res.user)
    },
    [completeAuth]
  )

  const register = useCallback(
    async (payload: AuthRegisterPayload) => {
      const res = await registerUser(payload)
      completeAuth(res.token, res.user)
    },
    [completeAuth]
  )

  const loginWithGoogleCredential = useCallback(
    async (credential: string) => {
      const res = await loginWithGoogle({ credential })
      completeAuth(res.token, res.user)
    },
    [completeAuth]
  )

  const logout = useCallback(async () => {
    const activeToken = token
    pendingSuccessActionRef.current = null
    writeStoredToken(null)
    setToken(null)
    setUser(null)
    if (activeToken) {
      try {
        await logoutUser({ authToken: activeToken })
      } catch {
        // Phiên trên trình duyệt đã được xóa
      }
    }
  }, [token])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      authLoading,
      authModalOpen,
      authModalMode,
      authModalHint,
      openAuthModal,
      closeAuthModal,
      setAuthModalMode,
      login,
      register,
      loginWithGoogleCredential,
      logout,
    }),
    [
      user,
      token,
      authLoading,
      authModalOpen,
      authModalMode,
      authModalHint,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      loginWithGoogleCredential,
      logout,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
