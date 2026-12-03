import { AuthPage } from "@/components/auth/auth-page"
import { authCallbackUrl, safeReturnPath } from "@/lib/supabase/auth-redirects"
import { getSupabasePublicConfig } from "@/lib/supabase/config"
import { getGoogleProviderCapability } from "@/lib/supabase/auth-capabilities"

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const next = safeReturnPath(typeof params.next === "string" ? params.next : null)
  const configured = !!getSupabasePublicConfig()
  const googleCapability = configured ? await getGoogleProviderCapability() : null
  return <AuthPage mode="sign-up" configured={configured} googleCapability={googleCapability} callbackUrl={authCallbackUrl(next, "signup")} next={next} />
}
