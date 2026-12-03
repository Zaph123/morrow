import type { Metadata } from "next"
import Link from "next/link"
import { YouAccount } from "@/components/account/you-account"
import { getSupabasePublicConfig } from "@/lib/supabase/config"
import { authCallbackUrl } from "@/lib/supabase/auth-redirects"
import { getGoogleProviderCapability } from "@/lib/supabase/auth-capabilities"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import type { ProviderCapability } from "@/lib/supabase/provider-capabilities"

export const metadata: Metadata = { title: "You" }

type AccountResult =
  | { kind: "signed-out" }
  | { kind: "failure"; message: string }
  | { kind: "authenticated"; user: { id: string; email: string; identities: string[] }; googleCapability: ProviderCapability }

async function loadAccount(): Promise<AccountResult> {
  if (!getSupabasePublicConfig()) return { kind: "signed-out" }
  const supabase = await createSupabaseServerClient()
  if (!supabase) return { kind: "signed-out" }

  try {
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
    if (claimsError?.name === "AuthSessionMissingError") return { kind: "signed-out" }
    if (claimsError) return { kind: "failure", message: "We couldn’t verify this sign-in. Retry while your device-local workspace remains available." }
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error?.name === "AuthSessionMissingError") return { kind: "signed-out" }
    if (error) return { kind: "failure", message: "We couldn’t load account details from Supabase. Retry; your device-local workspace remains available." }
    if (!user || !claimsData?.claims?.sub || claimsData.claims.sub !== user.id) return { kind: "signed-out" }
    return {
      kind: "authenticated",
      user: { id: user.id, email: user.email ?? "Email not available", identities: (user.identities ?? []).map(identity => identity.provider) },
      googleCapability: await getGoogleProviderCapability(),
    }
  } catch {
    return { kind: "failure", message: "Supabase couldn’t verify the current account. Retry later; local ideas and drafts remain available in this browser." }
  }
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const accountNotice = params.account === "google-connected"
    ? "Google identity is now linked to this account."
    : params.account === "email-confirmed"
      ? "Email confirmation was received. Account details below come from the current Supabase session."
      : undefined
  const authProblem = params.auth === "google-unavailable"
    ? "Google linking could not start. Confirm that Google is enabled for this Supabase project. No provider settings were changed."
    : params.auth === "callback-unconfigured"
      ? "Set the server-only SITE_URL to the app’s canonical origin before linking Google."
        : params.auth === "google-cancelled"
          ? "Google linking was cancelled. This account has not changed."
      : undefined

  const account = await loadAccount()
  if (account.kind === "signed-out") return <SignedOut configured={!!getSupabasePublicConfig()} notice={authProblem} />
  if (account.kind === "failure") return <AccountFailure message={account.message} />
  return <YouAccount user={account.user} pageNotice={authProblem ?? accountNotice} emailCallbackUrl={authCallbackUrl("/settings", "email-change")} googleCapability={account.googleCapability} />
}

function SignedOut({ configured, notice }: { configured: boolean; notice?: string }) {
  return <div className="mx-auto w-full max-w-4xl space-y-6">
    <header className="space-y-2"><p className="text-sm text-muted-foreground">You</p><h1 className="font-heading text-2xl font-semibold leading-8">Your account</h1><p className="text-sm leading-6 text-muted-foreground">Sign in to manage your Morrow account. Manual writing works without an account.</p></header>
    <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">Existing ideas and drafts are stored in this browser and remain available when you sign out or switch accounts.</p>
    {!configured && <p role="status" className="rounded-xl border border-border bg-muted px-4 py-3 text-sm leading-6 text-muted-foreground">Supabase authentication is not configured. Your device-local workspace is still available.</p>}
    {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
    {configured && <div className="flex flex-wrap gap-3"><Link href="/sign-in?next=%2Fsettings" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground">Sign in</Link><Link href="/sign-up?next=%2Fsettings" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-secondary px-4 text-sm font-medium text-secondary-foreground">Create account</Link></div>}
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><h2 className="font-medium">Device-local workspace</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Ideas and drafts continue to save on this device. Signing in does not upload, assign or merge existing records. Account-private cloud storage and device-cache isolation are future requirements; Morrow does not claim account-based privacy for this local data.</p></section>
  </div>
}

function AccountFailure({ message }: { message: string }) {
  return <div className="mx-auto w-full max-w-4xl space-y-4"><header className="space-y-2"><p className="text-sm text-muted-foreground">You</p><h1 className="font-heading text-2xl font-semibold leading-8">Your account</h1></header><p className="rounded-xl border border-border bg-card p-4 text-sm leading-6 text-muted-foreground">Existing ideas and drafts are stored in this browser and remain available when you sign out or switch accounts.</p><p role="alert" className="rounded-xl border border-border bg-muted p-4 text-sm text-muted-foreground">{message}</p><Link href="/settings" className="inline-flex min-h-11 items-center rounded-xl bg-secondary px-4 text-sm font-medium">Try again</Link></div>
}
