import { Suspense } from "react"
import { cookies } from "next/headers"
import { AuthLoading } from "@/components/auth/auth-loading"
import { AuthPage } from "@/components/auth/auth-page"
import { getSupabasePublicConfig } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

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
    <Suspense fallback={<AuthLoading mode="reset" />}>
      <ResetPasswordContent />
    </Suspense>
  )
}
