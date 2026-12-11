import { connection } from "next/server"
import { Suspense } from "react"
import { AuthLoading } from "@/components/auth/auth-loading"
import { AuthPanelLayout } from "@/components/auth/auth-panel-layout"
import { AuthPage } from "@/components/auth/auth-page"
import { authCallbackUrl, safeReturnPath } from "@/lib/supabase/auth-redirects"
import { getSupabasePublicConfig } from "@/lib/supabase/config"
import { getGoogleProviderCapability } from "@/lib/supabase/auth-capabilities"

type SignUpPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default function SignUpPage({ searchParams }: SignUpPageProps) {
  return (
    <AuthPanelLayout mode="sign-up">
      <Suspense fallback={<AuthLoading mode="sign-up" />}>
        <SignUpContent searchParams={searchParams} />
      </Suspense>
    </AuthPanelLayout>
  )
}

async function SignUpContent({ searchParams }: SignUpPageProps) {
  await connection()
  const params = await searchParams
  if (process.env.NODE_ENV !== "production" && params.reviewDelay === "1") {
    await new Promise((resolve) => setTimeout(resolve, 900))
  }
  const next = safeReturnPath(typeof params.next === "string" ? params.next : null)
  const configured = !!getSupabasePublicConfig()
  const googleCapability = configured ? await getGoogleProviderCapability() : null
  return <AuthPage mode="sign-up" configured={configured} googleCapability={googleCapability} callbackUrl={authCallbackUrl(next, "signup")} next={next} />
}
