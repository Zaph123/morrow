"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ProviderCapability } from "@/lib/supabase/provider-capabilities";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DEVICE_NOTICE =
  "Existing ideas and drafts are stored in this browser and remain available when you sign out or switch accounts.";

type Mode = "sign-in" | "sign-up" | "forgot" | "reset";
type Feedback = { kind: "error" | "success"; title?: string; text: string } | null;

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(
    notice
      ? {
          kind: noticeKind,
          title: noticeKind === "success" ? "Email confirmed" : "Sign-in link issue",
          text: notice,
        }
      : null,
  );
  const [accepted, setAccepted] = useState(false);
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
  const title =
    mode === "sign-in"
      ? "Sign in to Morrow."
      : mode === "sign-up"
        ? "Create your Morrow account."
        : mode === "forgot"
          ? "Reset your password."
          : "Choose a new password.";
  const localNotice = (
    <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm leading-6 text-muted-foreground">
      {DEVICE_NOTICE}
    </p>
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setAccepted(false);
    if (!configured) {
      setFeedback({
        kind: "error",
        text: "Authentication is unavailable until Supabase is configured. Your device-local workspace remains available.",
      });
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({
        kind: "error",
        text: "Authentication is not configured for this build. Your device-local workspace remains available.",
      });
      return;
    }
    if ((mode === "sign-up" || isReset) && password !== confirmPassword) {
      setFeedback({ kind: "error", text: "Those passwords do not match." });
      return;
    }
    setBusy(true);
    try {
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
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
          email: email.trim(),
          password,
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
            text: `Supabase accepted a confirmation request for ${email.trim()}. Check your email to continue; delivery has not been verified here.`,
          });
        }
      } else if (mode === "forgot") {
        if (!callbackUrl)
          throw new Error(
            "The app callback URL is not configured. Set SITE_URL to continue.",
          );
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: callbackUrl },
        );
        if (error) throw error;
        setAccepted(true);
        setFeedback({
          kind: "success",
          text: "If an account uses this email, Supabase accepted a password reset request. Check your email; delivery has not been verified here.",
        });
      } else {
        if (!recoveryAvailable)
          throw new Error(
            "Open a valid password recovery link before choosing a new password.",
          );
        const response = await fetch("/auth/recovery/complete", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ password, confirmPassword }),
        });
        if (!response.ok)
          throw new Error(
            "Supabase could not update this password. Your recovery link may have expired; request a fresh one and retry.",
          );
        setPassword("");
        setConfirmPassword("");
        setFeedback({ kind: "success", text: "Your password was updated." });
        router.refresh();
      }
    } catch (error) {
      const code =
        "code" in Object(error)
          ? String((error as { code?: unknown }).code ?? "")
          : "";
      const message =
        mode === "sign-in" &&
        ["invalid_credentials", "user_not_found"].includes(code)
          ? "Email or password is incorrect. Check your details and try again."
          : error instanceof Error &&
              /password/i.test(error.message) &&
              mode !== "sign-in"
            ? error.message
            : error instanceof Error &&
                /SITE_URL|recovery link/i.test(error.message)
              ? error.message
              : "We couldn’t complete that request. Check your connection and try again.";
      setFeedback({ kind: "error", text: message });
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !callbackUrl) return;
    setBusy(true);
    setFeedback(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: callbackUrl },
    });
    setFeedback(
      error
        ? {
            kind: "error",
            text: "We couldn’t request another confirmation email. Try again shortly.",
          }
        : {
            kind: "success",
            text: "Supabase accepted another confirmation request. Check your email; delivery has not been verified here.",
          },
    );
    setBusy(false);
  }

  async function continueWithGoogle() {
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !callbackUrl) {
      setFeedback({
        kind: "error",
        text: "Google sign-in is unavailable until Supabase and the app callback URL are configured.",
      });
      return;
    }
    if (googleCapability === false) {
      setFeedback({
        kind: "error",
        text: "Google sign-in is not enabled in this Supabase project. Use email and password, or ask the project administrator to configure it.",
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
          title: "Google sign-in could not start",
          text: "Morrow could not start Google sign-in. Your account and device-local work are unchanged. Try again, or use email and password.",
        });
        setBusy(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      console.warn("[auth] Google sign-in request failed before a response");
      setFeedback({
        kind: "error",
        title: "Google sign-in could not start",
        text: "Morrow could not start Google sign-in. Your account and device-local work are unchanged. Try again, or use email and password.",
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
      : null);

  return (
    <main className="min-h-dvh bg-background px-5 py-10 text-foreground sm:px-8 sm:py-16">
      <div className="mx-auto flex min-h-[calc(100dvh-5rem)] w-full max-w-md flex-col justify-center gap-6 sm:min-h-[calc(100dvh-8rem)]">
        <Link href="/" className="w-fit text-sm font-semibold text-foreground">
          Morrow
        </Link>
        <section
          className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8"
          aria-labelledby="auth-title"
        >
          <header className="mb-6 space-y-2">
            <h1
              id="auth-title"
              className="font-heading text-2xl font-semibold leading-8"
            >
              {title}
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              Your workspace stays available on this device, whether or not you
              sign in.
            </p>
          </header>

          <div className="mb-5">{localNotice}</div>
          {!configured && (
            <p
              className="mb-5 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground"
              role="status"
            >
              Supabase authentication is not configured. You can keep using
              Morrow’s manual, device-local workspace.
            </p>
          )}
          {isReset && !recoveryAvailable && (
            <p
              className="mb-5 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground"
              role="status"
            >
              This page only accepts a valid recovery link. Request a new link
              if yours expired.
            </p>
          )}

          <form className="space-y-4" onSubmit={submit}>
            {mode !== "reset" && (
              <label className="block space-y-2 text-sm font-medium">
                Email
                <Input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="min-h-11"
                />
              </label>
            )}
            {mode !== "forgot" && (
              <label className="block space-y-2 text-sm font-medium">
                {passwordLabel}
                <span className="flex gap-2">
                  <Input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={
                      mode === "sign-in"
                        ? "current-password"
                        : mode === "sign-up"
                          ? "new-password"
                          : "new-password"
                    }
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="min-h-11"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? "Hide" : "Show"}
                  </Button>
                </span>
              </label>
            )}
            {(mode === "sign-up" || isReset) && (
              <label className="block space-y-2 text-sm font-medium">
                Confirm {isReset ? "new " : ""}password
                <Input
                  type={showPassword ? "text" : "password"}
                  name="confirm-password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="min-h-11"
                />
              </label>
            )}
            {visibleFeedback && (
              <Alert
                className="w-full"
                tone={visibleFeedback.kind === "error" ? "danger" : "success"}
                title={visibleFeedback.title ?? (
                  visibleFeedback.kind === "error"
                    ? "We couldn’t complete that request"
                    : "Request received"
                )}
              >
                {visibleFeedback.text}
              </Alert>
            )}
            {isReset && feedback?.kind === "success" && (
              <Link
                href={next}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-secondary px-4 text-sm font-medium"
              >
                Continue to Morrow
              </Link>
            )}
            <Button
              type="submit"
              className="min-h-11 w-full"
              disabled={busy || !configured || (isReset && !recoveryAvailable)}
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
            {accepted && mode === "sign-up" && (
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 w-full"
                disabled={busy || !configured}
                onClick={resendConfirmation}
              >
                Resend confirmation email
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
                variant="secondary"
                className="min-h-11 w-full"
                disabled={busy || !configured || googleCapability === false}
                onClick={continueWithGoogle}
              >
                Continue with Google
              </Button>
              {configured && googleCapability === false && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Google is disabled for this Supabase project. Email and
                  password sign-in remain available.
                </p>
              )}
              {configured && googleCapability === null && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Google availability could not be checked. Continuing will not
                  change project settings.
                </p>
              )}
            </>
          )}

          <nav className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            {mode === "sign-in" && (
              <>
                <Link
                  className="text-muted-foreground underline-offset-4 hover:underline"
                  href="/forgot-password"
                >
                  Forgot password?
                </Link>
                <Link
                  href={`/sign-up?next=${encodeURIComponent(next)}`}
                  className="underline underline-offset-4"
                >
                  Create account
                </Link>
              </>
            )}
            {mode === "sign-up" && (
              <Link
                href={`/sign-in?next=${encodeURIComponent(next)}`}
                className="underline underline-offset-4"
              >
                Already have an account? Sign in
              </Link>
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
      </div>
    </main>
  );
}
