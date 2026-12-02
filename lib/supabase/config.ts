export type SupabasePublicConfig = {
  url: string
  publishableKey: string
}

export type SupabaseConfigStatus =
  | { configured: true }
  | {
      configured: false
      reason: "missing-url" | "missing-publishable-key" | "invalid-url" | "invalid-publishable-key"
    }

function isValidSupabaseUrl(value: string): boolean {
  try {
    const parsedUrl = new URL(value)
    const isLocalHttp =
      parsedUrl.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(parsedUrl.hostname)
    return parsedUrl.protocol === "https:" || isLocalHttp
  } catch {
    return false
  }
}

export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url || !publishableKey) return null

  if (!isValidSupabaseUrl(url)) return null

  // A browser-visible client accepts only the public publishable key format.
  // Secret/service-role keys belong in server-only code and are not supported here.
  if (!publishableKey.startsWith("sb_publishable_")) return null

  return { url, publishableKey }
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url) return { configured: false, reason: "missing-url" }
  if (!publishableKey) return { configured: false, reason: "missing-publishable-key" }

  if (!isValidSupabaseUrl(url)) return { configured: false, reason: "invalid-url" }

  if (!publishableKey.startsWith("sb_publishable_")) {
    return { configured: false, reason: "invalid-publishable-key" }
  }

  return { configured: true }
}
