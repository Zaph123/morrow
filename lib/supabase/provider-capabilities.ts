export type ProviderCapability = true | false | null

/** Reads only the public Auth settings shape; null means it could not be verified. */
export function readGoogleCapability(settings: unknown): ProviderCapability {
  if (!settings || typeof settings !== "object") return null
  const external = (settings as { external?: unknown }).external
  if (!external || typeof external !== "object") return null
  const google = (external as { google?: unknown }).google
  return typeof google === "boolean" ? google : null
}
