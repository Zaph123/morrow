import { Suspense } from "react"
import { cookies } from "next/headers"
import { connection } from "next/server"
import { AuthLoading } from "@/components/auth/auth-loading"
import { AuthPage } from "@/components/auth/auth-page"
import { getSupabasePublicConfig } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

async function ResetPasswordContent() {
  // Supabase checks token timestamps. Keep that work after a request-time
  // boundary, inside this route's existing Suspense boundary.
  await connection()
  const cookieStore = await cookies()
  const recoveryUserId = cookieStore.get("morrow-auth-recovery")?.value
  const supabase = await createSupabaseServerClient()
  let user = null
  let verificationFailed = false
  if (supabase && recoveryUserId) {
    try {
      const result = await supabase.auth.getUser()
      user = result.data.user
      verificationFailed = !!result.error
    } catch {
      verificationFailed = true
    }
  }
  const recoveryAvailable = !!getSupabasePublicConfig() && !!user && !verificationFailed && recoveryUserId === user.id
  const notice = recoveryAvailable ? undefined : verificationFailed
    ? "We couldn’t verify this recovery session. Reload to try again, or request a new reset link."
    : "We couldn’t authorize this password reset. Open your reset link in the browser where you requested it, or request a new link."
  return <AuthPage mode="reset" configured={!!getSupabasePublicConfig()} callbackUrl={null} recoveryAvailable={recoveryAvailable} notice={notice} />
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthLoading mode="reset" />}>
      <ResetPasswordContent />
    </Suspense>
  )
}
