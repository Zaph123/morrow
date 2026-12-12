"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";
import { ResponsiveDialogDrawer } from "@/components/ui/responsive-dialog-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Eye, EyeOff } from "lucide-react";
import { Alert } from "@/components/arc/alert/alert";
import { useToastStack } from "@/components/arc/toast-stack/toast-stack";
import { authErrorMessage } from "@/lib/auth/feedback";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { validateNewPassword } from "@/lib/auth/password-policy";
import { BrandShader } from "@/components/auth/auth-visual";
import { hasUnsavedWork } from "@/hooks/use-unsaved-work";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ProviderCapability } from "@/lib/supabase/provider-capabilities";

const DEVICE_NOTICE =
  "Existing ideas and drafts are stored in this browser and remain available when you sign out or switch accounts.";
const EMAIL_STAGE_EVENT = "morrow-email-change-stage";

function readEmailChangeStage(key: string) {
  try {
    const value = window.sessionStorage.getItem(key);
    return value === "other-inbox" || value === "both-inboxes" ? value : null;
  } catch {
    return null;
  }
}

function writeEmailChangeStage(key: string, value: "both-inboxes" | "other-inbox" | null) {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
    window.dispatchEvent(new Event(EMAIL_STAGE_EVENT));
  } catch {
    // Browser storage may be unavailable; the verified server state remains authoritative.
  }
}

type UserView = {
  id: string;
  email: string;
  pendingEmailChange: boolean;
  displayName?: string | null;
  identities: string[];
};
type FeedbackMessage = {
  kind: "error" | "success" | "info";
  title?: string;
  text: string;
};
type AccountNotice = FeedbackMessage & { title: string };
type Feedback = FeedbackMessage | null;
type DialogKind = "email" | "password" | "sign-out" | null;
type AccountFormValues = {
  email: string;
  password: string;
  confirmPassword: string;
};

export function YouAccount({
  user,
  pageNotice,
  emailCallbackUrl,
  googleCapability,
  emailChangeStage,
  emailUpdatedEvent,
  emailChangeCleanUrl,
}: {
  user: UserView;
  pageNotice?: AccountNotice;
  emailCallbackUrl: string | null;
  googleCapability: ProviderCapability;
  emailChangeStage?: "other-inbox" | null;
  emailUpdatedEvent?: string | null;
  emailChangeCleanUrl?: string;
}) {
  const router = useRouter();
  const { toast } = useToastStack();
  const handledEmailUpdated = useRef(false);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    getValues,
    reset,
    setError,
    trigger,
    formState: { errors: fieldErrors, isSubmitting, touchedFields, submitCount },
  } = useForm<AccountFormValues>({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    shouldUseNativeValidation: false,
    shouldUnregister: true,
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });
  const passwordValue = useWatch({ control, name: "password", defaultValue: "" });
  const confirmationTouched = touchedFields.confirmPassword;
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(pageNotice ?? null);
  const [localPendingRequest, setLocalPendingRequest] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<{ id: string; email: string } | null>(null);
  const accountEmail = verifiedEmail?.id === user.id ? verifiedEmail.email : user.email;
  const connected = user.identities.includes("google");
  const displayName = user.displayName?.trim() || user.email;
  const accountMark = displayName.charAt(0).toLocaleUpperCase() || "?";
  const pendingStageKey = `morrow:auth:email-change:${user.id}`;
  const subscribeEmailStage = useCallback((listener: () => void) => {
    window.addEventListener("storage", listener);
    window.addEventListener(EMAIL_STAGE_EVENT, listener);
    return () => {
      window.removeEventListener("storage", listener);
      window.removeEventListener(EMAIL_STAGE_EVENT, listener);
    };
  }, []);
  const storedEmailStage = useSyncExternalStore(
    subscribeEmailStage,
    () => readEmailChangeStage(pendingStageKey),
    () => null,
  );
  const pendingEmailChange = user.pendingEmailChange || localPendingRequest;
  const pendingEmailStage = emailChangeStage === "other-inbox"
    ? "other-inbox"
    : storedEmailStage ?? "both-inboxes";

  useEffect(() => {
    if (!user.pendingEmailChange) {
      writeEmailChangeStage(pendingStageKey, null);
      return;
    }

    if (emailChangeStage === "other-inbox") writeEmailChangeStage(pendingStageKey, "other-inbox");

    if (emailChangeStage) router.replace(emailChangeCleanUrl ?? window.location.pathname, { scroll: false });
  }, [emailChangeCleanUrl, emailChangeStage, pendingStageKey, router, storedEmailStage, user.pendingEmailChange]);

  useEffect(() => {
    if (!emailUpdatedEvent || handledEmailUpdated.current) return;
    handledEmailUpdated.current = true;
    void (async () => {
      try {
        const response = await fetch("/auth/email-change/consume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: emailUpdatedEvent }),
          cache: "no-store",
        });
        const result = await response.json() as { ok?: boolean; userId?: string; email?: string };
        if (!response.ok || !result.ok || result.userId !== user.id || !result.email) {
          throw new Error("Could not verify the updated account email");
        }

        // The endpoint returns this only after checking the cookie-backed user
        // with Supabase. Keep it visible while the refreshed Server Component
        // tree catches up; this is verified state, not an optimistic form value.
        setVerifiedEmail({ id: result.userId, email: result.email });
        const cleanUrl = emailChangeCleanUrl ?? window.location.pathname;
        window.history.replaceState(window.history.state, "", cleanUrl);
        router.refresh();

        const key = `morrow:auth:email-updated:${user.id}:${emailUpdatedEvent}`;
        let alreadyShown = false;
        try {
          alreadyShown = window.localStorage.getItem(key) === "shown";
          if (!alreadyShown) window.localStorage.setItem(key, "shown");
        } catch {
          // The ref prevents duplicate effects if browser storage is unavailable.
        }
        if (!alreadyShown) toast({ type: "success", title: "Email updated" });
      } catch {
        handledEmailUpdated.current = false;
        setFeedback({
          kind: "error",
          text: "We couldn’t verify the updated email yet. Try again to refresh your account details.",
        });
      }
    })();
  }, [emailChangeCleanUrl, emailUpdatedEvent, router, toast, user.id]);

  useEffect(() => {
    if (
      dialog === "password" &&
      (confirmationTouched || submitCount > 0)
    ) {
      void trigger("confirmPassword");
    }
  }, [confirmationTouched, dialog, passwordValue, submitCount, trigger]);

  function openDialog(kind: Exclude<DialogKind, null>) {
    reset({ email: "", password: "", confirmPassword: "" });
    setFeedback(null);
    setConfirmDiscard(false);
    setDialog(kind);
  }

  async function updateAccount(
    kind: "email" | "password",
    values: AccountFormValues,
  ) {
    const client = createSupabaseBrowserClient();
    if (!client) {
      setFeedback({
        kind: "error",
        text: "Account services are currently unavailable. Please try again later.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    let result;
    try {
      result =
        kind === "email"
          ? await client.auth.updateUser(
              { email: values.email.trim() },
              { emailRedirectTo: emailCallbackUrl ?? undefined },
            )
          : await client.auth.updateUser({ password: values.password });
    } catch (error) {
      setBusy(false);
      if (kind === "password" && (error as { code?: string } | null)?.code === "same_password") {
        setError("password", { type: "server", message: authErrorMessage(error, "account") }, { shouldFocus: true });
        return;
      }
      setFeedback({
        kind: "error",
        text: authErrorMessage(error, "account"),
      });
      return;
    }
    setBusy(false);
    if (result.error) {
      const errorCode = result.error.code;
      if (kind === "password" && errorCode === "same_password") {
        setError("password", { type: "server", message: authErrorMessage(result.error, "account") }, { shouldFocus: true });
        return;
      }
      const requiresRecentSignIn =
        errorCode === "reauthentication_needed" ||
        /reauth|nonce/i.test(result.error.message);
      const weakPassword = errorCode === "weak_password";
      if (kind === "password" && weakPassword) {
        setError(
          "password",
          {
            type: "server",
            message:
              "This password doesn’t meet the account’s security requirements. Try a different password.",
          },
          { shouldFocus: true },
        );
      }
      console.warn("[account] Supabase account update was rejected", {
        operation: kind,
        code: errorCode ?? "unknown",
        status: result.error.status ?? null,
      });
      setFeedback({
        kind: "error",
        title: requiresRecentSignIn ? "Sign in again" : undefined,
        text: requiresRecentSignIn
          ? "For security, sign in again before changing your password, then retry."
          : weakPassword
            ? "The password wasn’t accepted. Review the password field and try again."
            : authErrorMessage(result.error, "account"),
      });
      return;
    }
    if (kind === "email") {
      setFeedback(null);
      setLocalPendingRequest(true);
      writeEmailChangeStage(pendingStageKey, "both-inboxes");
      reset({ email: "", password: "", confirmPassword: "" });
    } else {
      reset({ email: "", password: "", confirmPassword: "" });
    }
    setDialog(null);
    toast({
      type: "success",
      title: kind === "email" ? "Email change requested" : "Password updated",
    });
    router.refresh();
  }

  async function signOut() {
    const client = createSupabaseBrowserClient();
    if (!client)
      return setFeedback({
        kind: "error",
        text: "Account services are unavailable. You remain signed in; local ideas and drafts were not changed.",
      });
    setBusy(true);
    setFeedback(null);
    let error: { message: string } | null = null;
    try {
      ({ error } = await client.auth.signOut({ scope: "local" }));
    } catch {
      setBusy(false);
      setFeedback({
        kind: "error",
        title: "Sign out did not complete",
        text: "Morrow could not reach the account service. You remain signed in; local ideas and drafts were not changed.",
      });
      return;
    }
    setBusy(false);
    if (error) {
      setFeedback({
        kind: "error",
        text: "Sign out did not complete. You remain signed in; local ideas and drafts were not changed.",
      });
      return;
    }
    await fetch("/auth/recovery/clear", { method: "POST" }).catch(
      () => undefined,
    );
    // Sign-out clears the Supabase auth session only. All Morrow browser storage is intentionally preserved.
    router.replace("/sign-in");
    router.refresh();
  }

  const closeDialog = () => {
    setDialog(null);
    setFeedback(null);
    setConfirmDiscard(false);
    reset({ email: "", password: "", confirmPassword: "" });
    return true;
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-semibold leading-8">You</h1>
        <p className="mb-6 mt-1 text-sm text-muted-foreground">
          Profile and account settings.
        </p>
        <div className="relative mb-8 w-full">
          <div
            aria-hidden="true"
            className="relative h-32 overflow-hidden rounded-2xl border border-border/60 sm:h-40"
          >
            <BrandShader />
          </div>
          <div
            aria-hidden="true"
            className="absolute left-4 top-32 flex size-24 -translate-y-1/2 items-center justify-center rounded-full border-4 border-card bg-muted text-2xl font-semibold text-foreground shadow-sm sm:left-6 sm:top-40 sm:size-32"
          >
            {accountMark}
          </div>
          <div className="relative h-24 pt-3 sm:h-16">
            <div className="ml-32 flex flex-col sm:ml-44">
              <h2 className="break-all font-heading text-xl font-semibold leading-7">
                {displayName}
              </h2>
            </div>
          </div>
        </div>
        <nav
          className="flex items-center gap-8 border-b border-border"
          aria-label="You sections"
        >
          <button
            type="button"
            disabled
            aria-disabled="true"
            title="Profile setup is outside this authentication phase"
            className="min-h-11 cursor-not-allowed border-b-2 border-transparent pb-3 text-sm font-medium text-muted-foreground"
          >
            Profile
          </button>
          <span
            aria-current="page"
            className="min-h-11 border-b-2 border-foreground pb-3 text-sm font-semibold text-foreground"
          >
            Account
          </span>
        </nav>
      </header>

      <p className="text-sm leading-6 text-muted-foreground">{DEVICE_NOTICE}</p>

      {feedback && !dialog && (
        <Alert
          variant="inline"
          className="w-full"
          tone={
            feedback.kind === "error"
              ? "danger"
              : feedback.kind === "info"
                ? "info"
                : "success"
          }
          title={feedback.title}
        >
          {feedback.text}
        </Alert>
      )}

      <section
        className="divide-y divide-border rounded-2xl border border-border bg-card px-5 sm:px-7"
        aria-label="Account settings"
      >
        <div className="py-5">
          <h2 className="font-medium">Sign-in methods</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use any connected method to sign in to this account.
          </p>
        </div>
        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="font-medium">Email address</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The email you use to sign in.
            </p>
            <p className="mt-3 break-all text-sm">{accountEmail}</p>
            {pendingEmailChange && (
              <p role="status" className="mt-2 text-sm leading-6 text-muted-foreground">
                {pendingEmailStage === "other-inbox"
                  ? "Confirm the link in your other inbox to finish."
                  : "Check both inboxes to confirm your new email."}
              </p>
            )}
          </div>
          <Button
            variant="secondary"
            className="min-h-11 shrink-0"
            disabled={!emailCallbackUrl}
            onClick={() => openDialog("email")}
          >
            Change email
          </Button>
        </div>
        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-medium">Password</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Set or change the password used with your email address.
            </p>
          </div>
          <Button
            variant="secondary"
            className="min-h-11 shrink-0"
            onClick={() => openDialog("password")}
          >
            Set or change password
          </Button>
        </div>
        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-medium">Google</h2>
              <span
                className={
                  connected
                    ? "inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--feedback-success)_10%,var(--card))] px-2.5 py-1 text-xs font-medium text-foreground"
                    : "inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground"
                }
              >
                {connected && (
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-(--feedback-success)"
                  />
                )}
                {connected ? "Connected" : "Not connected"}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {connected
                ? "Use Google to sign in to this account."
                : "Another way to sign in to this account."}
            </p>
          </div>
          {!connected && googleCapability !== false && (
            <form action="/auth/link-google?next=%2Fsettings" method="post">
              <Button
                type="submit"
                variant="secondary"
                className="min-h-11 shrink-0"
              >
                Connect Google
              </Button>
            </form>
          )}
          {!connected && googleCapability === false && (
            <p className="text-sm text-muted-foreground">
              Google connection is currently unavailable.
            </p>
          )}
        </div>
      </section>

      {!emailCallbackUrl && (
        <p role="status" className="text-sm text-muted-foreground">
          Email changes need the server-side SITE_URL callback to be configured.
        </p>
      )}
      <div className="border-t border-border pt-5 md:hidden">
        <Button
          variant="ghost"
          className="min-h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={busy}
          onClick={() => openDialog("sign-out")}
        >
          Sign out
        </Button>
      </div>

      <ResponsiveDialogDrawer
        open={dialog !== null}
        onRequestClose={closeDialog}
        title={
          dialog === "email"
            ? "Change email"
            : dialog === "sign-out"
              ? confirmDiscard
                ? "Unsaved changes"
                : "Sign out of Morrow?"
              : "Update password"
        }
        description={
          dialog === "email"
            ? "Follow the confirmation instructions sent by email. Your current email stays active until the change is confirmed."
            : dialog === "sign-out"
              ? confirmDiscard
                ? "Your unsaved changes will be lost if you sign out. Save or copy them first, or choose to sign out anyway."
                : "Your saved ideas and drafts will remain in this browser."
              : undefined
        }
      >
        <form
          noValidate
          className="flex flex-col gap-4 px-1 py-1"
          onSubmit={handleSubmit(async (values) => {
            if (dialog === "sign-out") {
              if (!confirmDiscard && hasUnsavedWork()) setConfirmDiscard(true);
              else await signOut();
            } else if (dialog) await updateAccount(dialog, values);
          })}
        >
          {dialog === "email" ? (
            <div className="space-y-2 text-sm">
              <p className="font-medium">Current email</p>
              <p className="break-all text-muted-foreground">{accountEmail}</p>
            </div>
          ) : null}
          {dialog === "email" ? (
            <Field
              className="gap-2"
              data-invalid={fieldErrors.email ? true : undefined}
            >
              <FieldLabel htmlFor="account-new-email">New email</FieldLabel>
              <Input
                id="account-new-email"
                type="email"
                autoComplete="email"
                placeholder="Enter your new email address"
                required
                aria-invalid={fieldErrors.email ? true : undefined}
                aria-describedby={
                  fieldErrors.email ? "account-email-error" : undefined
                }
                {...register("email", {
                  required: "Enter your new email address.",
                  validate: (value) =>
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ||
                    "Enter an email address in the format you@example.com.",
                })}
                className="min-h-11"
              />
              {fieldErrors.email && (
                <FieldError id="account-email-error">
                  {fieldErrors.email.message}
                </FieldError>
              )}
            </Field>
          ) : null}
          {dialog === "password" ? (
            <>
              <Field
                className="gap-2"
                data-invalid={fieldErrors.password ? true : undefined}
              >
                <FieldLabel htmlFor="account-new-password">
                  New password
                </FieldLabel>
                <span className="relative block">
                  <Input
                    id="account-new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Create a new password"
                    required
                    aria-invalid={fieldErrors.password ? true : undefined}
                    aria-describedby={
                      [
                        "account-password-requirements",
                        fieldErrors.password ? "account-password-error" : null,
                      ]
                        .filter(Boolean)
                        .join(" ")
                    }
                    {...register("password", {
                      required: "Enter a new password.",
                      validate: validateNewPassword,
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
                    {showPassword ? (
                      <EyeOff size={19} aria-hidden="true" />
                    ) : (
                      <Eye size={19} aria-hidden="true" />
                    )}
                  </Button>
                </span>
                <PasswordRequirements
                  id="account-password-requirements"
                  password={passwordValue}
                />
                {fieldErrors.password && (
                  <FieldError id="account-password-error">
                    {fieldErrors.password.message}
                  </FieldError>
                )}
              </Field>
              <Field
                className="gap-2"
                data-invalid={fieldErrors.confirmPassword ? true : undefined}
              >
                <FieldLabel htmlFor="account-confirm-password">
                  Confirm password
                </FieldLabel>
                <span className="relative block">
                  <Input
                    id="account-confirm-password"
                    type={showConfirmation ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    aria-invalid={
                      fieldErrors.confirmPassword ? true : undefined
                    }
                    aria-describedby={
                      fieldErrors.confirmPassword
                        ? "account-confirm-error"
                        : undefined
                    }
                    required
                    {...register("confirmPassword", {
                      required: "Confirm your password.",
                      validate: (value) =>
                        value === getValues("password") ||
                        "Passwords do not match.",
                    })}
                    className="min-h-11 pr-12"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    className="absolute right-1 top-1/2 size-9 min-h-9 min-w-9 -translate-y-1/2 rounded-md"
                    onClick={() => setShowConfirmation((value) => !value)}
                    aria-label={
                      showConfirmation
                        ? "Hide confirmation password"
                        : "Show confirmation password"
                    }
                  >
                    {showConfirmation ? (
                      <EyeOff size={19} aria-hidden="true" />
                    ) : (
                      <Eye size={19} aria-hidden="true" />
                    )}
                  </Button>
                </span>
                {fieldErrors.confirmPassword && (
                  <FieldError id="account-confirm-error">
                    {fieldErrors.confirmPassword.message}
                  </FieldError>
                )}
              </Field>
            </>
          ) : null}
          {feedback && dialog && (
            <Alert
              variant="inline"
              className="w-full"
              tone={
                feedback.kind === "error"
                  ? "danger"
                  : feedback.kind === "info"
                    ? "info"
                    : "success"
              }
              title={feedback.title}
            >
              {feedback.text}
            </Alert>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              disabled={busy || isSubmitting}
              onClick={closeDialog}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={dialog === "sign-out" ? "destructive" : "default"}
              className="min-h-11"
              disabled={busy || isSubmitting}
            >
              {busy || isSubmitting
                ? "Working…"
                : dialog === "email"
                  ? "Update email"
                  : dialog === "sign-out"
                    ? confirmDiscard
                      ? "Sign out anyway"
                      : "Sign out"
                    : "Save password"}
            </Button>
          </div>
        </form>
      </ResponsiveDialogDrawer>
    </div>
  );
}
