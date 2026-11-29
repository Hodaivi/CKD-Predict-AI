export const AUTH_TOKEN_STORAGE_KEY = 'kidneycare_auth_token'

/**
 * Lấy 2 chữ cái viết tắt từ họ tên đầy đủ (VD: "Hồ Đại Vĩ" -> "HV", "An" -> "AN").
 */
export function getUserInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0)
  if (parts.length === 0) return 'TV'
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  const firstChar = parts[0].charAt(0)
  const lastChar = parts[parts.length - 1].charAt(0)
  return `${firstChar}${lastChar}`.toUpperCase()
}
