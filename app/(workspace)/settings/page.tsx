import type { Metadata } from "next";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { Suspense } from "react";
import Link from "next/link";
import { YouAccount } from "@/components/account/you-account";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { authCallbackUrl } from "@/lib/supabase/auth-redirects";
import { getGoogleProviderCapability } from "@/lib/supabase/auth-capabilities";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProviderCapability } from "@/lib/supabase/provider-capabilities";
import { Alert } from "@/components/arc/alert/alert";
import { buttonVariants } from "@/components/ui/button";
import { emailChangeErrorMessage } from "@/lib/auth/email-change-flow";
import SettingsLoading from "./loading";

export const metadata: Metadata = { title: "You" };

type AccountResult =
  | { kind: "signed-out" }
  | { kind: "failure"; message: string }
  | {
      kind: "authenticated";
      user: {
        id: string;
        email: string;
        pendingEmailChange: boolean;
        displayName: string | null;
        identities: string[];
      };
      googleCapability: ProviderCapability;
    };

type AccountNotice = {
  kind: "error" | "success" | "info";
  title: string;
  text: string;
};

async function loadAccount(): Promise<AccountResult> {
  if (!getSupabasePublicConfig()) return { kind: "signed-out" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { kind: "signed-out" };

  try {
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims();
    if (claimsError?.name === "AuthSessionMissingError")
      return { kind: "signed-out" };
    if (claimsError)
      return {
        kind: "failure",
        message:
          "We couldn’t verify this sign-in. Retry while your device-local workspace remains available.",
      };
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error?.name === "AuthSessionMissingError")
      return { kind: "signed-out" };
    if (error)
      return {
        kind: "failure",
        message:
          "We couldn’t load account details from Supabase. Retry; your device-local workspace remains available.",
      };
    if (!user || !claimsData?.claims?.sub || claimsData.claims.sub !== user.id)
      return { kind: "signed-out" };
    return {
      kind: "authenticated",
      user: {
        id: user.id,
        email: user.email ?? "Email not available",
        pendingEmailChange: Boolean(user.new_email),
        displayName:
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name.trim() || null
            : null,
        identities: (user.identities ?? []).map(
          (identity) => identity.provider,
        ),
      },
      googleCapability: (user.identities ?? []).some(
        (identity) => identity.provider === "google",
      )
        ? null
        : await getGoogleProviderCapability(),
    };
  } catch {
    return {
      kind: "failure",
      message:
        "Supabase couldn’t verify the current account. Retry later; local ideas and drafts remain available in this browser.",
    };
  }
}

type SettingsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function SettingsPage({ searchParams }: SettingsPageProps) {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <SettingsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsContent({ searchParams }: SettingsPageProps) {
  await connection();
  const params = await searchParams;
  const emailUpdatedCookie = (await cookies()).get("morrow-auth-email-updated")?.value;
  const notice: AccountNotice | undefined =
    params.account === "google-connected"
      ? {
          kind: "success",
          title: "Google connected",
          text: "Google is now linked to this Morrow account.",
        }
      : params.auth === "email-change-link-invalid"
        ? {
            kind: "error",
            title: "Confirmation link not accepted",
            text: emailChangeErrorMessage("otp_expired"),
          }
        : params.auth === "email-change-failed"
          ? {
              kind: "error",
              title: "Email change not completed",
              text: emailChangeErrorMessage(null),
            }
          : params.auth === "google-origin-mismatch"
          ? {
              kind: "error",
              title: "Google connection did not start",
              text: "Morrow could not match this request with the app’s configured site address. Your account and device-local work are unchanged.",
            }
          : params.auth === "google-provider-disabled"
            ? {
                kind: "error",
                title: "Google status could not be confirmed",
                text: "Morrow received a disabled status for Google, although you confirmed it is enabled in this Supabase project. No account or device-local work changed.",
              }
            : params.auth === "google-link-failed"
              ? {
                  kind: "error",
                  title: "Google connection did not start",
                  text: "Google is enabled, but Morrow could not start linking this account. Your account and device-local work are unchanged. Try again; if it continues, check the sanitized app error code and Supabase Auth logs.",
                }
              : params.auth === "google-unavailable"
                ? {
                    kind: "error",
                    title: "Google connection did not start",
                    text: "Morrow could not start linking this account. Your account and device-local work are unchanged. Try again; if it continues, check the app and Supabase Auth logs.",
                  }
                : params.auth === "callback-unconfigured"
                  ? {
                      kind: "error",
                      title: "Google callback is not configured",
                      text: "Set the server-only SITE_URL to the app’s canonical origin before linking Google. No account or device-local work changed.",
                    }
                  : params.auth === "google-cancelled"
                    ? {
                        kind: "info",
                        title: "Google connection cancelled",
                        text: "Your account and device-local work are unchanged.",
                      }
                    : undefined;

  const account = await loadAccount();
  if (account.kind === "signed-out")
    return (
      <SignedOut notice={notice} />
    );
  if (account.kind === "failure")
    return <AccountFailure message={account.message} />;
  return (
    <YouAccount
      user={account.user}
      pageNotice={notice}
      emailCallbackUrl={authCallbackUrl("/settings", "email-change")}
      googleCapability={account.googleCapability}
      emailChangeStage={
        params.account === "email-confirmation-pending" ? "other-inbox" : null
      }
      emailUpdatedEvent={
        params.account === "email-updated" &&
        typeof params["email-event"] === "string" &&
        /^[0-9a-f-]{36}$/i.test(params["email-event"]) &&
        `${account.user.id}:${params["email-event"]}` === emailUpdatedCookie
          ? params["email-event"]
          : null
      }
    />
  );
}

function SignedOut({
  notice,
}: {
  notice?: AccountNotice;
}) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <header>
        <h1 className="font-heading text-2xl font-semibold leading-8">You</h1>
      </header>
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <div className="max-w-xl space-y-2">
          <h2 className="font-heading text-xl font-semibold leading-7">
            Sign in to your account
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Manage your account and sign-in options.
          </p>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/sign-in?next=%2Fsettings"
            className={buttonVariants({
              variant: "default",
              size: "lg",
              className: "w-full rounded-xl sm:w-auto",
            })}
          >
            Sign in
          </Link>
          <Link
            href="/sign-up?next=%2Fsettings"
            className={buttonVariants({
              variant: "secondary",
              size: "lg",
              className: "w-full rounded-xl sm:w-auto",
            })}
          >
            Create account
          </Link>
        </div>
      </section>
      {notice && (
        <Alert
          variant="inline"
          className="w-full"
          tone={notice.kind === "error" ? "danger" : notice.kind}
          title={notice.title}
        >
          {notice.text}
        </Alert>
      )}
    </div>
  );
}

function AccountFailure({ message }: { message: string }) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">You</p>
        <h1 className="font-heading text-2xl font-semibold leading-8">
          Your account
        </h1>
      </header>
      <p className="rounded-xl border border-border bg-card p-4 text-sm leading-6 text-muted-foreground">
        Existing ideas and drafts are stored in this browser and remain
        available when you sign out or switch accounts.
      </p>
      <Alert
        variant="inline"
        className="w-full"
        tone="danger"
        title="Couldn’t load account"
      >
        {message}
      </Alert>
      <Link
        href="/settings"
        className="inline-flex min-h-11 items-center rounded-xl bg-secondary px-4 text-sm font-medium"
      >
        Try again
      </Link>
    </div>
  );
}
