const APP_ORIGIN = "https://morrow.invalid"
const EMAIL_OTP_TYPES = ["signup", "ilts nvite", "magiclink", "recovery", "email_change", "email"] as const

export type AuthCallbackCredential =
  | { kind: "code"; code: string }
  | { kind: "token-hash"; tokenHash: string; type: (typeof EMAIL_OTP_TYPES)[number] }

/** Supports both PKCE redirects and templated token-hash email callbacks. */
export function readAuthCallbackCredential(params: URLSearchParams): AuthCallbackCredential | null {
  const code = params.get("code")
  if (code) return { kind: "code", code }
  const tokenHash = params.get("token_hash")
  const type = params.get("type")
  if (tokenHash && type && EMAIL_OTP_TYPES.includes(type as (typeof EMAIL_OTP_TYPES)[number])) {
    return { kind: "token-hash", tokenHash, type: type as (typeof EMAIL_OTP_TYPES)[number] }
  }
  return null
}

/** Only accept same-origin relative destinations. Auth endpoints always return to Home. */
export function safeReturnPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) {
    return fallback
  }

  try {
    const url = new URL(value, APP_ORIGIN)
    if (url.origin !== APP_ORIGIN || url.pathname.startsWith("/auth/")) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}

/** SITE_URL is a server-only canonical origin; do not derive auth callbacks from Host headers. */
export function getCanonicalSiteUrl(): URL | null {
  const configured = process.env.SITE_URL?.trim()
  if (!configured) return null

  try {
    const url = new URL(configured)
    const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    if (url.protocol !== "https:" && !localHttp) return null
    if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) return null
    return new URL(url.origin)
  } catch {
    return null
  }
}

export function authCallbackUrl(next: string, flow?: "signup" | "recovery" | "email-change" | "link-google") {
  const origin = getCanonicalSiteUrl()
  if (!origin) return null
  const callback = new URL("/auth/callback", origin)
  callback.searchParams.set("next", safeReturnPath(next))
  if (flow) callback.searchParams.set("flow", flow)
  return callback.toString()
}
