import { NextRequest, NextResponse } from "next/server"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { getCanonicalSiteUrl, readAuthCallbackCredential, safeReturnPath } from "@/lib/supabase/auth-redirects"

const RECOVERY_COOKIE = "morrow-auth-recovery"
const LINK_COOKIE = "morrow-google-link-user"

function signInError(request: NextRequest) {
  const target = new URL("/sign-in", getCanonicalSiteUrl() ?? request.nextUrl)
  target.searchParams.set("message", "auth-error")
  return NextResponse.redirect(target)
}

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient()
  if (!supabase) return signInError(request)

  const url = new URL(request.url)
  const otpType = url.searchParams.get("type")
  const flow = url.searchParams.get("flow")
  const next = safeReturnPath(url.searchParams.get("next"))
  const isLinkFlow = flow === "link-google"
  const credential = readAuthCallbackCredential(url.searchParams)
  if (["access_denied", "user_cancelled_authorize"].includes(url.searchParams.get("error") ?? "")) {
    const cancelled = new URL(isLinkFlow ? "/settings" : "/sign-in", getCanonicalSiteUrl() ?? request.nextUrl)
    if (isLinkFlow) cancelled.searchParams.set("auth", "google-cancelled")
    return NextResponse.redirect(cancelled)
  }
  const linkUserId = request.cookies.get(LINK_COOKIE)?.value
  const { data: before } = isLinkFlow ? await supabase.auth.getUser() : { data: { user: null } }

  if (credential?.kind === "code") {
    const { error } = await supabase.auth.exchangeCodeForSession(credential.code)
    if (error) return signInError(request)
  } else if (credential?.kind === "token-hash") {
    const { error } = await supabase.auth.verifyOtp({ token_hash: credential.tokenHash, type: credential.type })
    if (error) return signInError(request)
  } else {
    return signInError(request)
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) {
    if (flow === "signup" || otpType === "signup") {
      const confirmed = new URL("/sign-in?message=confirmed", getCanonicalSiteUrl() ?? request.nextUrl)
      return NextResponse.redirect(confirmed)
    }
    return signInError(request)
  }

  if (isLinkFlow) {
    if (!before.user || !linkUserId || before.user.id !== linkUserId || before.user.id !== user.id) {
      return signInError(request)
    }
  }

  const target = new URL(next, request.url)
  if (flow === "recovery" || otpType === "recovery") target.pathname = "/reset-password"
  else if (flow === "email-change" || otpType === "email_change") target.searchParams.set("account", "email-confirmed")
  else if (isLinkFlow) target.searchParams.set("account", "google-connected")

  const response = NextResponse.redirect(target)
  if (flow === "recovery" || otpType === "recovery") {
    response.cookies.set(RECOVERY_COOKIE, user.id, {
      httpOnly: true,
      secure: new URL(request.url).protocol === "https:",
      // The email verification redirect starts cross-site. Strict would withhold
      // this marker on the immediate reset-page request; the update POST still
      // requires the configured Origin and a matching server-verified user.
      sameSite: "lax",
      path: "/",
      maxAge: 10 * 60,
    })
  }
  if (isLinkFlow) response.cookies.delete(LINK_COOKIE)
  return response
}
