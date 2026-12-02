import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { getSupabasePublicConfig } from "./config"

export async function updateSupabaseSession(request: NextRequest) {
  const config = getSupabasePublicConfig()
  if (!config) return NextResponse.next({ request })

  let response = NextResponse.next({ request })
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value))
      },
    },
  })

  // getClaims verifies the cookie-backed token and refreshes it when necessary.
  // Network/auth outages should not prevent the current local-only workspace from opening.
  try {
    await supabase.auth.getClaims()
  } catch {
    // Auth UI and protected routes are not enabled in this phase.
  }

  return response
}
