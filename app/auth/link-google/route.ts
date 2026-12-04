import { NextRequest, NextResponse } from "next/server"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { authCallbackUrl, getCanonicalSiteUrl, safeReturnPath } from "@/lib/supabase/auth-redirects"
import { getGoogleProviderCapability } from "@/lib/supabase/auth-capabilities"

const LINK_COOKIE = "morrow-google-link-user"

export async function POST(request: NextRequest) {
  const siteUrl = getCanonicalSiteUrl()
  if (!siteUrl) {
    return NextResponse.redirect(new URL("/settings?auth=callback-unconfigured", request.nextUrl))
  }
  if (request.headers.get("origin") !== siteUrl.origin) {
    return NextResponse.redirect(new URL("/settings?auth=google-origin-mismatch", request.nextUrl))
  }
  const supabase = await createSupabaseServerClient()
  if (!supabase) return NextResponse.redirect(new URL("/settings?auth=unconfigured", request.url))

  if (await getGoogleProviderCapability() === false) {
    return NextResponse.redirect(new URL("/settings?auth=google-provider-disabled", request.url))
  }

  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return NextResponse.redirect(new URL("/sign-in?next=%2Fsettings", request.url))

  const callback = authCallbackUrl(safeReturnPath(request.nextUrl.searchParams.get("next"), "/settings"), "link-google")
  if (!callback) return NextResponse.redirect(new URL("/settings?auth=callback-unconfigured", request.url))

  const { data, error: linkError } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: callback },
  })
  if (linkError || !data.url) {
    console.error("[auth/link-google] Identity linking could not start", {
      code: linkError?.code ?? "missing_redirect_url",
      status: linkError?.status ?? null,
    })
    return NextResponse.redirect(new URL("/settings?auth=google-link-failed", request.url))
  }

  const response = NextResponse.redirect(data.url)
  response.cookies.set(LINK_COOKIE, user.id, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/auth/callback",
    maxAge: 10 * 60,
  })
  return response
}
