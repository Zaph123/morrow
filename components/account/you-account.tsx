"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ResponsiveDialogDrawer } from "@/components/ui/responsive-dialog-drawer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createSupabaseBrowserClient } from "@/lib/supabase/client"
import type { ProviderCapability } from "@/lib/supabase/provider-capabilities"

const DEVICE_NOTICE = "Existing ideas and drafts are stored in this browser and remain available when you sign out or switch accounts."

type UserView = { id: string; email: string; identities: string[] }
type Feedback = { kind: "error" | "success"; text: string } | null
type DialogKind = "email" | "password" | null

export function YouAccount({ user, pageNotice, emailCallbackUrl, googleCapability }: { user: UserView; pageNotice?: string; emailCallbackUrl: string | null; googleCapability: ProviderCapability }) {
  const router = useRouter()
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [newEmail, setNewEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(pageNotice ? { kind: "success", text: pageNotice } : null)
  const connected = user.identities.includes("google")
  const hasEmailIdentity = user.identities.includes("email")
  const accountMark = user.email.trim().charAt(0).toLocaleUpperCase() || "?"

  async function updateAccount(kind: "email" | "password") {
    const client = createSupabaseBrowserClient()
    if (!client) {
      setFeedback({ kind: "error", text: "Supabase is not configured. Your device-local workspace is unchanged." })
      return
    }
    if (kind === "password" && password !== confirmPassword) {
      setFeedback({ kind: "error", text: "Those passwords do not match." })
      return
    }
    setBusy(true)
    setFeedback(null)
    const result = kind === "email"
      ? await client.auth.updateUser({ email: newEmail.trim() }, { emailRedirectTo: emailCallbackUrl ?? undefined })
      : await client.auth.updateUser({ password })
    setBusy(false)
    if (result.error) {
      setFeedback({ kind: "error", text: /reauth|nonce/i.test(result.error.message)
        ? "Supabase requires a recent sign-in before this change. Sign in again and retry."
        : "Supabase could not update this account. Your current account details remain in place." })
      return
    }
    if (kind === "email") {
      setFeedback({ kind: "success", text: "Supabase accepted an email-change request. Follow its confirmation instructions; the current email stays shown until Auth confirms the change." })
      setNewEmail("")
    } else {
      setFeedback({ kind: "success", text: "Your password was updated." })
      setPassword("")
      setConfirmPassword("")
    }
    setDialog(null)
    router.refresh()
  }

  async function signOut() {
    const client = createSupabaseBrowserClient()
    if (!client) return setFeedback({ kind: "error", text: "Supabase is unavailable. You remain signed in; local ideas and drafts were not changed." })
    setBusy(true)
    setFeedback(null)
    const { error } = await client.auth.signOut({ scope: "local" })
    setBusy(false)
    if (error) {
      setFeedback({ kind: "error", text: "Sign out did not complete. You remain signed in; local ideas and drafts were not changed." })
      return
    }
    await fetch("/auth/recovery/clear", { method: "POST" }).catch(() => undefined)
    // Sign-out clears the Supabase auth session only. All Morrow browser storage is intentionally preserved.
    router.replace("/sign-in")
    router.refresh()
  }

  const closeDialog = () => {
    setDialog(null)
    return true
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <header>
        <h1 className="mb-6 font-heading text-2xl font-semibold leading-8">You</h1>
        <div className="relative mb-8 w-full">
          <div aria-hidden="true" className="h-32 overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-r from-[#DDF4E2] via-[#EDF4D7] to-[#F7DDBF] sm:h-40" />
          <div aria-hidden="true" className="absolute left-4 top-32 flex size-24 -translate-y-1/2 items-center justify-center rounded-full border-4 border-card bg-muted text-2xl font-semibold text-foreground shadow-sm sm:left-6 sm:top-40 sm:size-32">{accountMark}</div>
          <div className="relative h-24 pt-3 sm:h-16">
            <div className="ml-32 flex flex-col sm:ml-44">
              <h2 className="font-heading text-xl font-semibold leading-7">Your account</h2>
              <p className="mt-1 text-[13px] leading-5 text-muted-foreground">Your profile and account settings.</p>
            </div>
          </div>
        </div>
        <nav className="flex items-center gap-8 border-b border-border" aria-label="You sections">
          <button type="button" disabled aria-disabled="true" title="Profile setup is outside this authentication phase" className="min-h-11 cursor-not-allowed border-b-2 border-transparent pb-3 text-sm font-medium text-muted-foreground">Profile</button>
          <span aria-current="page" className="min-h-11 border-b-2 border-foreground pb-3 text-sm font-semibold text-foreground">Account</span>
        </nav>
      </header>

      <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">{DEVICE_NOTICE}</p>

      <section className="divide-y divide-border rounded-2xl border border-border bg-card px-5 sm:px-7" aria-label="Account settings">
        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0"><h2 className="font-medium">Email address</h2><p className="mt-1 text-sm text-muted-foreground">The email you use to sign in.</p><p className="mt-3 break-all text-sm">{user.email}</p></div>
          <Button variant="secondary" className="min-h-11 shrink-0" disabled={!emailCallbackUrl} onClick={() => setDialog("email")}>Change email</Button>
        </div>
        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-medium">Password</h2><p className="mt-1 text-sm text-muted-foreground">Manage your sign-in password.</p><p className="mt-3 text-sm text-muted-foreground">{hasEmailIdentity ? "Email sign-in available" : "No email/password sign-in is linked"}</p></div>
          <Button variant="secondary" className="min-h-11 shrink-0" onClick={() => setDialog("password")}>{hasEmailIdentity ? "Change password" : "Set password"}</Button>
        </div>
        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-medium">Google</h2><p className="mt-1 text-sm text-muted-foreground">Another way to sign in to this account.</p><p className="mt-3 text-sm text-muted-foreground">{connected ? "Connected to this account" : "Not connected"}</p></div>
          {!connected && googleCapability !== false && <form action="/auth/link-google?next=%2Fsettings" method="post"><Button type="submit" variant="secondary" className="min-h-11 shrink-0">Connect Google</Button></form>}
          {!connected && googleCapability === false && <p className="text-sm text-muted-foreground">Google is not enabled for this Supabase project.</p>}
        </div>
      </section>

      {feedback && <p role={feedback.kind === "error" ? "alert" : "status"} className={feedback.kind === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{feedback.text}</p>}
      {!emailCallbackUrl && <p role="status" className="text-sm text-muted-foreground">Email changes need the server-side SITE_URL callback to be configured.</p>}
      {googleCapability === null && <p role="status" className="text-sm text-muted-foreground">Google provider availability could not be checked. Morrow has not changed project settings.</p>}
      <div className="border-t border-border pt-5 md:hidden">
        <Button variant="ghost" className="min-h-11 text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={busy} onClick={signOut}>{busy ? "Signing out…" : "Sign out"}</Button>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">Signing out ends this Morrow sign-in session. It does not secure, hide or remove ideas and drafts stored in this browser.</p>
      </div>

      <ResponsiveDialogDrawer
        open={dialog !== null}
        onRequestClose={closeDialog}
        title={dialog === "email" ? "Change email" : hasEmailIdentity ? "Change password" : "Set password"}
        description={dialog === "email" ? "Confirm your new email through the message Supabase sends." : "Use this password when signing in with your email."}
      >
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (dialog) void updateAccount(dialog) }}>
          {dialog === "email" ? <label className="block space-y-2 text-sm font-medium">Current email<Input value={user.email} readOnly className="min-h-11" /></label> : null}
          {dialog === "email" ? <label className="block space-y-2 text-sm font-medium">New email<Input type="email" autoComplete="email" required value={newEmail} onChange={event => setNewEmail(event.target.value)} className="min-h-11" /></label> : null}
          {dialog === "password" ? <>
            <label className="block space-y-2 text-sm font-medium">New password<span className="flex gap-2"><Input type={showPassword ? "text" : "password"} autoComplete="new-password" required value={password} onChange={event => setPassword(event.target.value)} className="min-h-11" /><Button type="button" variant="secondary" className="min-h-11" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</Button></span></label>
            <label className="block space-y-2 text-sm font-medium">Confirm new password<Input type={showPassword ? "text" : "password"} autoComplete="new-password" required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className="min-h-11" /></label>
          </> : null}
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" className="min-h-11" onClick={closeDialog}>Cancel</Button><Button type="submit" className="min-h-11" disabled={busy || (dialog === "password" && password !== confirmPassword)}>{busy ? "Saving…" : dialog === "email" ? "Request email change" : "Save password"}</Button></div>
        </form>
      </ResponsiveDialogDrawer>
    </div>
  )
}
