import { connection } from "next/server"
import { Suspense } from "react"
import { AuthPage } from "@/components/auth/auth-page"
import { authCallbackUrl, safeReturnPath } from "@/lib/supabase/auth-redirects"
import { getSupabasePublicConfig } from "@/lib/supabase/config"
import { getGoogleProviderCapability } from "@/lib/supabase/auth-capabilities"

type SignUpPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default function SignUpPage({ searchParams }: SignUpPageProps) {
  return (
    <Suspense fallback={<p role="status" className="mx-auto w-full max-w-md px-6 py-12 text-sm text-muted-foreground">Loading account form…</p>}>
      <SignUpContent searchParams={searchParams} />
    </Suspense>
  )
}

async function SignUpContent({ searchParams }: SignUpPageProps) {
  await connection()
  const params = await searchParams
  const next = safeReturnPath(typeof params.next === "string" ? params.next : null)
  const configured = !!getSupabasePublicConfig()
  const googleCapability = configured ? await getGoogleProviderCapability() : null
  return <AuthPage mode="sign-up" configured={configured} googleCapability={googleCapability} callbackUrl={authCallbackUrl(next, "signup")} next={next} />
}
