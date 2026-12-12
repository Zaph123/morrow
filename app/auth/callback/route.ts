import { NextRequest, NextResponse } from "next/server"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { getCanonicalSiteUrl, readAuthCallbackCredential, safeReturnPath } from "@/lib/supabase/auth-redirects"
import {
  EMAIL_CHANGE_INTERMEDIATE_MESSAGE,
  isEmailChangeFlow,
  isVerifiedEmailChangeCompletion,
  isVerifiedEmailChangeIntermediate,
} from "@/lib/auth/email-change-flow"
import { randomUUID } from "node:crypto"

const RECOVERY_COOKIE = "morrow-auth-recovery"
const LINK_COOKIE = "morrow-google-link-user"
const EMAIL_UPDATED_COOKIE = "morrow-auth-email-updated"

const SAFE_AUTH_ERROR_CODES = new Set([
  "otp_expired",
  "bad_code_verifier",
  "flow_state_not_found",
  "invalid_grant",
  "invalid_request",
  "access_denied",
  "user_cancelled_authorize",
])

function safeAuthErrorCode(code: unknown) {
  return typeof code === "string" && SAFE_AUTH_ERROR_CODES.has(code) ? code : "unknown"
}

function logEmailChange(stage: string, details: Record<string, boolean | number | string | null>) {
  console.info("[auth-callback]", JSON.stringify({ flow: "email-change", stage, ...details }))
}

function signInError(request: NextRequest) {
  const target = new URL("/sign-in", getCanonicalSiteUrl() ?? request.nextUrl)
  target.searchParams.set("message", "auth-error")
  return NextResponse.redirect(target)
}

function emailChangeResult(request: NextRequest, authState: "email-confirmation-pending" | "email-updated" | "email-change-link-invalid" | "email-change-failed", verifiedUserId?: string) {
  const target = new URL("/settings", getCanonicalSiteUrl() ?? request.nextUrl)
  let emailEvent: string | null = null
  if (authState === "email-change-link-invalid" || authState === "email-change-failed") {
    target.searchParams.set("auth", authState)
  } else {
    target.searchParams.set("account", authState)
  }
  if (authState === "email-updated" && verifiedUserId) {
    emailEvent = randomUUID()
    target.searchParams.set("email-event", emailEvent)
  }
  const response = NextResponse.redirect(target)
  if (emailEvent) {
    response.cookies.set(EMAIL_UPDATED_COOKIE, `${verifiedUserId}:${emailEvent}`, {
      httpOnly: true,
      secure: target.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 120,
    })
  }
  return response
}

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient()
  if (!supabase) return signInError(request)

  const url = new URL(request.url)
  const otpType = url.searchParams.get("type")
  const flow = url.searchParams.get("flow")
  const next = safeReturnPath(url.searchParams.get("next"))
  const isLinkFlow = flow === "link-google"
  const isEmailChange = isEmailChangeFlow(flow, otpType)
  const callbackMessage = url.searchParams.get("message")
  const providerErrorCode = url.searchParams.get("error_code")
  const credential = readAuthCallbackCredential(url.searchParams)
  if (isEmailChange) {
    logEmailChange("callback-received", {
      credentialKind: credential?.kind ?? "none",
      hasProviderError: Boolean(providerErrorCode || url.searchParams.get("error")),
      hasIntermediateMessage: callbackMessage === EMAIL_CHANGE_INTERMEDIATE_MESSAGE,
    })
  }
  if (isEmailChange && (providerErrorCode || url.searchParams.get("error"))) {
    logEmailChange("provider-error", {
      code: safeAuthErrorCode(providerErrorCode),
      result: providerErrorCode === "otp_expired" ? "link-invalid" : "failed",
    })
    return emailChangeResult(
      request,
      providerErrorCode === "otp_expired" ? "email-change-link-invalid" : "email-change-failed",
    )
  }

  if (
    isEmailChange &&
    !credential &&
    callbackMessage === EMAIL_CHANGE_INTERMEDIATE_MESSAGE
  ) {
    const { data: { user }, error } = await supabase.auth.getUser()
    if (!error && isVerifiedEmailChangeIntermediate({ flow, type: otpType, message: callbackMessage, user })) {
      logEmailChange("intermediate-confirmation-verified", {
        userPresent: Boolean(user),
        pendingNewEmail: Boolean(user?.new_email),
      })
      return emailChangeResult(request, "email-confirmation-pending")
    }
    logEmailChange("intermediate-confirmation-unverified", {
      userPresent: Boolean(user),
      providerError: Boolean(error),
      pendingNewEmail: Boolean(user?.new_email),
    })
    return emailChangeResult(request, "email-change-failed")
  }
  if (isEmailChange && !credential) {
    logEmailChange("credential-missing", { result: "failed" })
    return emailChangeResult(request, "email-change-failed")
  }

  if (["access_denied", "user_cancelled_authorize"].includes(url.searchParams.get("error") ?? "")) {
    const cancelled = new URL(isLinkFlow ? "/settings" : "/sign-in", getCanonicalSiteUrl() ?? request.nextUrl)
    if (isLinkFlow) cancelled.searchParams.set("auth", "google-cancelled")
    return NextResponse.redirect(cancelled)
  }
  const linkUserId = request.cookies.get(LINK_COOKIE)?.value
  const { data: before } = isLinkFlow || isEmailChange
    ? await supabase.auth.getUser()
    : { data: { user: null } }
  if (isEmailChange) {
    logEmailChange("pre-exchange-session", { userPresent: Boolean(before.user) })
  }

  let credentialExchanged = false

  if (credential?.kind === "code") {
    const { error } = await supabase.auth.exchangeCodeForSession(credential.code)
    if (error) {
      if (isEmailChange) {
        logEmailChange("code-exchange-failed", {
          code: safeAuthErrorCode(error.code),
          status: typeof error.status === "number" ? error.status : 0,
        })
        return emailChangeResult(
          request,
          error.code === "otp_expired" ? "email-change-link-invalid" : "email-change-failed",
        )
      }
      return signInError(request)
    }
    credentialExchanged = true
    if (isEmailChange) logEmailChange("code-exchanged", { success: true })
  } else if (credential?.kind === "token-hash") {
    const { error } = await supabase.auth.verifyOtp({ token_hash: credential.tokenHash, type: credential.type })
    if (error) {
      if (isEmailChange) {
        logEmailChange("token-verification-failed", {
          code: safeAuthErrorCode(error.code),
          status: typeof error.status === "number" ? error.status : 0,
        })
        return emailChangeResult(
          request,
          error.code === "otp_expired" ? "email-change-link-invalid" : "email-change-failed",
        )
      }
      return signInError(request)
    }
    credentialExchanged = true
    if (isEmailChange) logEmailChange("token-verified", { success: true })
  } else {
    if (isEmailChange) return emailChangeResult(request, "email-change-failed")
    return signInError(request)
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (isEmailChange) {
    logEmailChange("post-exchange-session", {
      userPresent: Boolean(user),
      providerError: Boolean(userError),
      pendingNewEmail: Boolean(user?.new_email),
    })
  }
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

  if (isEmailChange) {
    if (before.user && before.user.id !== user.id) {
      logEmailChange("identity-mismatch", { previousUserPresent: true, sameUser: false })
      return emailChangeResult(request, "email-change-failed")
    }
    if (user.new_email) {
      logEmailChange("confirmation-still-pending", { pendingNewEmail: true })
      return emailChangeResult(request, "email-confirmation-pending")
    }
    if (isVerifiedEmailChangeCompletion({
      flow,
      type: otpType,
      credentialExchanged,
      beforeUser: before.user,
      user,
    })) {
      logEmailChange("email-change-complete", { sameUser: before.user?.id === user.id, pendingNewEmail: false })
      return emailChangeResult(request, "email-updated", user.id)
    }
    logEmailChange("completion-not-verified", {
      previousUserPresent: Boolean(before.user),
      sameUser: before.user?.id === user.id,
      credentialExchanged,
      pendingNewEmail: Boolean(user.new_email),
    })
    return emailChangeResult(request, "email-change-failed")
  }

  const target = new URL(next, request.url)
  if (flow === "recovery" || otpType === "recovery") target.pathname = "/reset-password"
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
