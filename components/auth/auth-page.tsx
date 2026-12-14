"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useForm, useWatch } from "react-hook-form";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { AuthFormFrame, AuthFormHeading } from "@/components/auth/auth-form-frame";
import { authErrorMessage } from "@/lib/auth/feedback";
import { useRouter } from "next/navigation";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { validateNewPassword } from "@/lib/auth/password-policy";
import type { ProviderCapability } from "@/lib/supabase/provider-capabilities";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";

type Mode = "sign-in" | "sign-up" | "forgot" | "reset";
type Feedback = { kind: "error" | "success"; title?: string; text: string } | null;
type AuthFormValues = { email: string; password: string; confirmPassword: string };

function subscribeToAuthFragment(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getAuthFragmentError() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (!params.get("error")) return null;
  return params.get("error_code") === "otp_expired"
    ? "This email link has expired or was already used. Request a fresh confirmation email and try again."
    : "This authentication link could not be completed. Request a fresh link and try again.";
}

export function AuthPage({
  mode,
  configured,
  googleCapability = null,
  callbackUrl,
  next = "/",
  notice,
  noticeKind = "error",
  recoveryAvailable = false,
}: {
  mode: Mode;
  configured: boolean;
  googleCapability?: ProviderCapability;
  callbackUrl: string | null;
  next?: string;
  notice?: string;
  noticeKind?: "error" | "success";
  recoveryAvailable?: boolean;
}) {
  const router = useRouter();
  const {
    control,
    register,
    handleSubmit,
    getValues,
    reset,
    setError,
    trigger,
    formState: { errors: fieldErrors, isSubmitting, touchedFields, submitCount },
  } = useForm<AuthFormValues>({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    shouldUseNativeValidation: false,
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });
  const passwordValue = useWatch({ control, name: "password", defaultValue: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(
    notice
      ? {
          kind: noticeKind,
          title: mode === "sign-in" && noticeKind === "error" ? "Sign-in link issue" : undefined,
          text: notice,
        }
      : null,
  );
  const [accepted, setAccepted] = useState(false);
  const [resending, setResending] = useState(false);
  const resendPending = useRef(false);
  const [resetComplete, setResetComplete] = useState(false);
  const completionHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // Focus announces completion once, without a duplicate live-region message.
    if (resetComplete) completionHeading.current?.focus();
  }, [resetComplete]);
  const authFragmentError = useSyncExternalStore(
    subscribeToAuthFragment,
    getAuthFragmentError,
    () => null,
  );

  useEffect(() => {
    if (mode !== "sign-in" || !authFragmentError || !window.location.hash)
      return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setFeedback({
        kind: "error",
        title: authFragmentError.toLowerCase().includes("expired")
          ? "Email link expired"
          : "Authentication link issue",
        text: authFragmentError,
      });
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    });
    return () => {
      active = false;
    };
  }, [authFragmentError, mode]);

  const isReset = mode === "reset";
  const confirmationTouched = touchedFields.confirmPassword;

  useEffect(() => {
    if (
      (mode === "sign-up" || isReset) &&
      (confirmationTouched || submitCount > 0)
    ) {
      void trigger("confirmPassword");
    }
  }, [confirmationTouched, isReset, mode, passwordValue, submitCount, trigger]);
  const title =
    mode === "sign-in"
      ? "Sign in to Morrow."
      : mode === "sign-up"
        ? "Create your account"
        : mode === "forgot"
          ? "Forgot your password?"
          : "Choose a new password.";
  async function submit(values: AuthFormValues) {
    setFeedback(null);
    setAccepted(false);
    if (!configured) {
      setFeedback({
        kind: "error",
        text: "Authentication is currently unavailable. Please try again later.",
      });
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({
        kind: "error",
        text: "Authentication is currently unavailable. Please try again later.",
      });
      return;
    }
    setBusy(true);
    try {
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email.trim(),
          password: values.password,
        });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      } else if (mode === "sign-up") {
        if (!callbackUrl)
          throw new Error(
            "The app callback URL is not configured. Set SITE_URL to continue.",
          );
        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password,
          options: { emailRedirectTo: callbackUrl },
        });
        if (error) throw error;
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else {
          setAccepted(true);
          setFeedback({
            kind: "success",
            text: "Check your inbox for a confirmation email. Follow the link to finish creating your account.",
          });
        }
      } else if (mode === "forgot") {
        if (!callbackUrl)
          throw new Error(
            "The app callback URL is not configured. Set SITE_URL to continue.",
          );
        const { error } = await supabase.auth.resetPasswordForEmail(
          values.email.trim(),
          { redirectTo: callbackUrl },
        );
        if (error) throw error;
        setAccepted(true);
        setFeedback({
          kind: "success",
          text: "If an account uses this email, check your inbox for a reset link.",
        });
      } else {
        if (!recoveryAvailable)
          throw new Error(
            "Open a valid password recovery link before choosing a new password.",
          );
        const response = await fetch("/auth/recovery/complete", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ password: values.password, confirmPassword: values.confirmPassword }),
        });
        if (!response.ok) {
          const result = await response.json().catch(() => null) as { code?: string } | null;
          if ((response.status === 401 || response.status === 403) && !result?.code) {
            setFeedback({ kind: "error", text: "We couldn’t authorize this password reset. Request a new reset link and try again." });
            return;
          }
          if (result?.code === "weak_password") {
            setError("password", {
              type: "server",
              message: "This password doesn’t meet the account’s security requirements. Try a different password.",
            }, { shouldFocus: true });
            setFeedback({
              kind: "error",
              text: "The password service rejected this password. Review the field message and try again.",
            });
            return;
          }
          throw { code: result?.code, status: response.status };
        }
        reset({ email: values.email, password: "", confirmPassword: "" });
        setFeedback(null);
        setResetComplete(true);
      }
    } catch (error) {
      const code =
        "code" in Object(error)
          ? String((error as { code?: unknown }).code ?? "")
          : "";
      if (code === "same_password" && mode === "reset") {
        setError("password", { type: "server", message: authErrorMessage(error, "reset") }, { shouldFocus: true });
        return;
      }
      if (code === "weak_password" && mode !== "sign-in") {
        setError("password", {
          type: "server",
          message: "This password doesn’t meet the account’s security requirements. Try a different password.",
        });
        setFeedback({
          kind: "error",
          text: "The password wasn’t accepted. Review the password field and try again.",
        });
        return;
      }
      if (mode === "sign-in" && code === "email_not_confirmed") {
        setAccepted(true);
      }
      setFeedback({ kind: "error", text: authErrorMessage(error, mode) });
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (resendPending.current || busy || isSubmitting) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !callbackUrl) {
      setFeedback({
        kind: "error",
        text: "Confirmation emails are unavailable right now. Please try again later.",
      });
      return;
    }
    resendPending.current = true;
    setResending(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: getValues("email").trim(),
        options: { emailRedirectTo: callbackUrl },
      });
      if (error) throw error;
      setFeedback({ kind: "success", text: "Check your inbox for a confirmation email. Follow the link to finish creating your account." });
    } catch (error) {
      setFeedback({ kind: "error", text: authErrorMessage(error, "resend") });
    } finally {
      resendPending.current = false;
      setResending(false);
    }
  }

  async function continueWithGoogle() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !callbackUrl) {
      setFeedback({
        kind: "error",
        text: "Google sign-in is currently unavailable. Please try again later.",
      });
      return;
    }
    if (googleCapability === false) {
      setFeedback({
        kind: "error",
        text: "Google sign-in is unavailable. Use email and password to continue.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error || !data.url) {
        console.warn("[auth] Google sign-in could not start", {
          code: error?.code ?? "missing_redirect_url",
          status: error?.status ?? null,
        });
        setFeedback({
          kind: "error",
          text: "Morrow could not start Google sign-in. Try again, or use email and password.",
        });
        setBusy(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      console.warn("[auth] Google sign-in request failed before a response");
      setFeedback({
        kind: "error",
        text: "Morrow could not start Google sign-in. Try again, or use email and password.",
      });
      setBusy(false);
    }
  }

  const authMode = mode === "sign-in" || mode === "sign-up";
  const passwordLabel = isReset ? "New password" : "Password";
  const submitLabel =
    mode === "sign-in"
      ? "Sign in"
      : mode === "sign-up"
        ? "Create account"
        : mode === "forgot"
          ? "Send reset link"
          : "Reset password";
  const visibleFeedback =
    feedback ??
    (mode === "sign-in" && authFragmentError
      ? { kind: "error" as const, text: authFragmentError }
      : isReset && !recoveryAvailable
        ? { kind: "error" as const, text: "We couldn’t authorize this password reset. Open your reset link in the browser where you requested it, or request a new link." }
        : null);

  const PageContainer = authMode ? "div" : "main";

  if (isReset && resetComplete) {
    return (
      <main className="min-h-dvh bg-card text-foreground">
        <AuthFormFrame>
          <section className="w-full" aria-labelledby="auth-title">
            <AuthFormHeading title="Password updated" headingRef={completionHeading} />
            <Button onClick={() => { router.push(next); router.refresh(); }} className="min-h-11 w-full font-semibold">
              Continue to Morrow
            </Button>
          </section>
        </AuthFormFrame>
      </main>
    );
  }

  return (
    <PageContainer className={authMode ? "w-full" : "min-h-dvh bg-card text-foreground"}>
      <AuthFormFrame>
        <section
          className="w-full"
          aria-labelledby="auth-title"
        >
          <AuthFormHeading title={title} description={mode === "sign-in" ? "Make room for your next idea." : mode === "sign-up" ? "A little space for your next good idea." : mode === "forgot" ? "Enter your email and we’ll send you a reset link." : "Choose a new password for your account."} />

          {!configured && (
            <p
              className="mb-5 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground"
              role="status"
            >
              Authentication is currently unavailable. Please try again later.
            </p>
          )}
          <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit(submit)}>
            {mode !== "reset" && (
              <Field className="gap-2" data-invalid={fieldErrors.email ? true : undefined}>
                <FieldLabel htmlFor="auth-email">Email</FieldLabel>
                <Input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
                  {...register("email", {
                    required: "Enter your email address.",
                    validate: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || "Enter an email address in the format you@example.com.",
                    onChange: () => {
                      setAccepted(false);
                      setFeedback(null);
                    },
                  })}
                  className="min-h-11"
                />
                {fieldErrors.email && <FieldError id="auth-email-error">{fieldErrors.email.message}</FieldError>}
              </Field>
            )}
            {mode !== "forgot" && (
              <Field className="gap-2" data-invalid={fieldErrors.password ? true : undefined}>
                <FieldLabel htmlFor="auth-password">{passwordLabel}</FieldLabel>
                <span className="relative block">
                  <Input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "sign-in"
                        ? "current-password"
                        : mode === "sign-up"
                          ? "new-password"
                          : "new-password"
                    }
                    required
                    placeholder={mode === "sign-in" ? "Enter your password" : isReset ? "Create a new password" : "Create a password"}
                    aria-invalid={fieldErrors.password ? true : undefined}
                    aria-describedby={
                      [
                        mode === "sign-up" || isReset
                          ? "auth-password-requirements"
                          : null,
                        fieldErrors.password ? "auth-password-error" : null,
                      ]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                    {...register("password", {
                      required: "Enter your password.",
                      ...(mode === "sign-up" || isReset
                        ? { validate: validateNewPassword }
                        : {}),
                    })}
                    className="min-h-11 pr-12"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    className="absolute right-1 top-1/2 size-9 min-h-9 min-w-9 -translate-y-1/2 rounded-md"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                  </Button>
                </span>
                {(mode === "sign-up" || isReset) && (
                  <>
                    <PasswordRequirements
                      id="auth-password-requirements"
                      password={passwordValue}
                    />
                  </>
                )}
                {fieldErrors.password && <FieldError id="auth-password-error">{fieldErrors.password.message}</FieldError>}
              </Field>
            )}
            {mode === "sign-in" && <div className="text-right"><Link className="text-sm text-muted-foreground underline-offset-4 hover:underline" href="/forgot-password">Forgot password?</Link></div>}
            {(mode === "sign-up" || isReset) && (
              <Field className="gap-2" data-invalid={fieldErrors.confirmPassword ? true : undefined}>
                <FieldLabel htmlFor="auth-confirm-password">Confirm {isReset ? "new " : ""}password</FieldLabel>
                <span className="relative block"><Input
                  id="auth-confirm-password"
                  type={showConfirmation ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  aria-invalid={fieldErrors.confirmPassword ? true : undefined}
                  aria-describedby={fieldErrors.confirmPassword ? "auth-confirm-error" : undefined}
                  required
                  {...register("confirmPassword", {
                    required: "Confirm your password.",
                    validate: value => value === getValues("password") || "Passwords do not match.",
                  })}
                  className="min-h-11 pr-12"
                /><Button type="button" variant="ghost" className="absolute right-1 top-1/2 size-9 min-h-9 min-w-9 -translate-y-1/2 rounded-md" onClick={() => setShowConfirmation(value => !value)} aria-label={showConfirmation ? "Hide confirmation password" : "Show confirmation password"}>{showConfirmation ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</Button></span>
                {fieldErrors.confirmPassword && <FieldError id="auth-confirm-error">{fieldErrors.confirmPassword.message}</FieldError>}
              </Field>
            )}
            {visibleFeedback && (
              <Alert
                className="w-full"
                variant="inline"
                tone={visibleFeedback.kind === "error" ? "danger" : "success"}
                title={visibleFeedback.title}
              >
                {visibleFeedback.text}
              </Alert>
            )}
            <Button
              type="submit"
              className="min-h-11 w-full font-semibold"
              disabled={busy || resending || isSubmitting || !configured || (isReset && !recoveryAvailable)}
            >
              {busy
                ? mode === "sign-in"
                  ? "Signing in…"
                  : mode === "sign-up"
                    ? "Creating account…"
                    : mode === "forgot"
                      ? "Sending…"
                      : "Updating…"
                : submitLabel}
            </Button>
            {accepted && (mode === "sign-up" || mode === "sign-in") && (
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 w-full"
                disabled={busy || isSubmitting || resending || !configured}
                aria-busy={resending}
                onClick={resendConfirmation}
              >
                {resending ? "Sending confirmation email…" : "Resend confirmation email"}
              </Button>
            )}
          </form>

          {authMode && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full bg-card font-semibold"
                disabled={busy || !configured || googleCapability === false}
                onClick={continueWithGoogle}
              >
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#4285f4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.9 6-15z"/><path fill="#34a853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9l-6.7-5.1c-1.8 1.2-4.2 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.7v5.3A20 20 0 0 0 24 44z"/><path fill="#fbbc05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.7a20 20 0 0 0 0 17.8z"/><path fill="#ea4335" d="M24 12c3 0 5.7 1 7.8 3l5.9-5.8A19.8 19.8 0 0 0 24 4 20 20 0 0 0 5.7 15.1l6.9 5.3C14.2 15.6 18.7 12 24 12z"/></svg>
                Continue with Google
              </Button>
              {configured && googleCapability === false && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Google sign-in is unavailable. Use email and password to continue.
                </p>
              )}
            </>
          )}

          <nav className="mt-5 text-center text-sm">
            {mode === "sign-in" && (
              <p>New to Morrow?{" "}
                <Link
                  href={`/sign-up?next=${encodeURIComponent(next)}`}
                  className="font-semibold underline-offset-4 hover:underline"
                >
                  Create an account
                </Link>
              </p>
            )}
            {mode === "sign-up" && (
              <p>Already have an account?{" "}<Link
                href={`/sign-in?next=${encodeURIComponent(next)}`}
                className="font-semibold underline-offset-4 hover:underline"
              >
                Sign in
              </Link></p>
            )}
            {mode === "forgot" && (
              <Link
                href={`/sign-in?next=${encodeURIComponent(next)}`}
                className="underline underline-offset-4"
              >
                Back to sign in
              </Link>
            )}
            {isReset && (
              <Link
                href="/forgot-password"
                className="underline underline-offset-4"
              >
                Request a new link
              </Link>
            )}
          </nav>
        </section>
      </AuthFormFrame>
    </PageContainer>
  );
}
