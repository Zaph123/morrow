import { Suspense } from "react"
import { cookies } from "next/headers"
import { AuthPage } from "@/components/auth/auth-page"
import { getSupabasePublicConfig } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

function ResetPasswordFallback() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-6 py-12">
      <p role="status" className="text-sm text-muted-foreground">Checking your password reset link…</p>
    </main>
  )
}

async function ResetPasswordContent() {
  const cookieStore = await cookies()
  const recoveryUserId = cookieStore.get("morrow-auth-recovery")?.value
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error } = supabase ? await supabase.auth.getUser() : { data: { user: null }, error: null }
  const recoveryAvailable = !!getSupabasePublicConfig() && !!user && !error && recoveryUserId === user.id
  return <AuthPage mode="reset" configured={!!getSupabasePublicConfig()} callbackUrl={null} recoveryAvailable={recoveryAvailable} />
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordContent />
    </Suspense>
  )
}
