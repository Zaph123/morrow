import { AuthPage } from "@/components/auth/auth-page"
import { authCallbackUrl } from "@/lib/supabase/auth-redirects"
import { getSupabasePublicConfig } from "@/lib/supabase/config"

export default function ForgotPasswordPage() {
  const configured = !!getSupabasePublicConfig()
  return <AuthPage mode="forgot" configured={configured} callbackUrl={authCallbackUrl("/reset-password", "recovery")} />
}
