import "server-only"

import { getSupabasePublicConfig } from "./config"
import { readGoogleCapability, type ProviderCapability } from "./provider-capabilities"

export async function getGoogleProviderCapability(): Promise<ProviderCapability> {
  const config = getSupabasePublicConfig()
  if (!config) return null
  try {
    const settingsUrl = new URL("/auth/v1/settings", config.url)
    const response = await fetch(settingsUrl, {
      headers: { apikey: config.publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return null
    return readGoogleCapability(await response.json())
  } catch {
    return null
  }
}
