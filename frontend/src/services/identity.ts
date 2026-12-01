const TOKEN_KEY = 'bodyvision_access_token'
const EXPIRY_KEY = 'bodyvision_token_expiry'

export function saveLocalSession(token: string, expiresIn: number) {
  sessionStorage.setItem(TOKEN_KEY, token)
  sessionStorage.setItem(EXPIRY_KEY, String(Date.now() + expiresIn * 1000))
}

export function accessToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_KEY)
  const expiry = Number(sessionStorage.getItem(EXPIRY_KEY) || 0)
  if (!token || !expiry || Date.now() >= expiry) {
    clearLocalSession()
    return null
  }
  return token
}

export function clearLocalSession() {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(EXPIRY_KEY)
}
