"use client"

import { createBrowserClient } from "@supabase/ssr"

import { getSupabasePublicConfig } from "./config"

/** Returns null until the public Supabase settings are configured. */
export function createSupabaseBrowserClient() {
  const config = getSupabasePublicConfig()
  if (!config) return null

  return createBrowserClient(config.url, config.publishableKey)
}
