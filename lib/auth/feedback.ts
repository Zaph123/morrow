type AuthTask = "sign-in" | "sign-up" | "forgot" | "reset" | "resend" | "account";

/** Product copy from structured provider failures; never display raw diagnostics. */
export function authErrorMessage(error: unknown, task: AuthTask): string {
  const detail = error && typeof error === "object" ? error as { code?: string; status?: number; name?: string; message?: string } : {};
  const code = detail.code;
  if (code === "same_password") return "Choose a password different from your current one.";
  if (code === "weak_password") return "This password doesn’t meet the account’s security requirements. Try a different password.";
  if (code === "email_address_invalid") return "Use a different email address.";
  if (code === "email_address_not_authorized") return "We can’t send email to this address right now. Try another address or try again later.";
  if (task === "account" && code === "email_exists") return "We couldn’t use that email address. Try another address.";
  if (code === "validation_failed") return "Check your details and try again.";
  if (code === "request_timeout") return "That request took too long. Please try again.";
  if (code === "signup_disabled") return "Account creation is currently unavailable. Please try again later.";
  if (code === "email_provider_disabled") return "Email sign-in is currently unavailable. Try another sign-in option.";
  if (["reauthentication_needed", "reauthentication_not_valid"].includes(code ?? "")) return "For security, sign in again before changing your account details, then retry.";
  if (code === "over_email_send_rate_limit") {
    return task === "forgot"
      ? "We can’t send another reset email yet. Please try again later."
      : "We can’t send another confirmation email yet. Please try again later.";
  }
  if (detail.status === 429 || ["over_request_rate_limit", "over_sms_send_rate_limit", "too_many_requests"].includes(code ?? "")) {
    return "Too many requests. Please try again later.";
  }
  if (task === "sign-in" && ["invalid_credentials", "user_not_found"].includes(code ?? "")) {
    return "Email or password is incorrect. Check your details and try again.";
  }
  if (code === "email_not_confirmed") return "Confirm your email before signing in. Check your inbox or request another confirmation email.";
  if (task === "reset" && code === "otp_expired") {
    return "Your recovery link has expired or was already used. Request a fresh reset link and try again.";
  }
  if (["session_not_found", "session_expired", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt", "no_authorization"].includes(code ?? "")) {
    return task === "reset"
      ? "We couldn’t verify this recovery session. Request a new reset link and try again."
      : "Your sign-in session could not be verified. Sign in again and retry.";
  }
  if (task === "reset" && code === "recovery_required") return "We couldn’t authorize this password reset. Request a new reset link and try again.";
  if (task === "sign-up" && ["user_already_exists", "email_exists"].includes(code ?? "")) return "We couldn’t create an account with those details. Check them or try signing in.";
  // Supabase's retryable fetch error also covers HTTP 5xx. Only status 0
  // (or an actual fetch/network exception) warrants connection advice.
  if ((detail.name === "AuthRetryableFetchError" && detail.status === 0) ||
      (detail.name === "TypeError" && /fetch|network|load failed/i.test(detail.message ?? ""))) {
    return "We couldn’t connect. Check your connection and try again.";
  }
  if (detail.status && detail.status >= 500 && detail.status <= 599) return "Account services are temporarily unavailable. Please try again.";
  return task === "forgot"
    ? "We couldn’t request a reset email. Please try again."
    : task === "resend"
      ? "We couldn’t request another confirmation email. Please try again."
      : task === "account"
        ? "We couldn’t update your account. Your current details remain in place. Please try again."
        : "We couldn’t complete your request. Please try again.";
}
