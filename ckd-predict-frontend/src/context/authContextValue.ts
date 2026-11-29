import { createContext, useContext } from 'react'
import type {
  AuthLoginPayload,
  AuthRegisterPayload,
  UserPublic,
} from '../types/ckd.ts'

export type AuthModalMode = 'login' | 'register'

export interface AuthContextValue {
  user: UserPublic | null
  token: string | null
  authLoading: boolean
  authModalOpen: boolean
  authModalMode: AuthModalMode
  authModalHint: string | null
  openAuthModal: (
    mode?: AuthModalMode,
    hint?: string | null,
    onSuccess?: () => void
  ) => void
  closeAuthModal: () => void
  setAuthModalMode: (mode: AuthModalMode) => void
  login: (payload: AuthLoginPayload) => Promise<void>
  register: (payload: AuthRegisterPayload) => Promise<void>
  loginWithGoogleCredential: (credential: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
