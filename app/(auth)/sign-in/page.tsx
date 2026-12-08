import { connection } from "next/server";
import { Suspense } from "react";
import { AuthLoading } from "@/components/auth/auth-loading";
import { AuthPanelLayout } from "@/components/auth/auth-panel-layout";
import { AuthPage } from "@/components/auth/auth-page";
import { authCallbackUrl, safeReturnPath } from "@/lib/supabase/auth-redirects";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { getGoogleProviderCapability } from "@/lib/supabase/auth-capabilities";

type SignInPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function SignInPage({ searchParams }: SignInPageProps) {
  return (
    <AuthPanelLayout mode="sign-in">
      <Suspense fallback={<AuthLoading mode="sign-in" />}>
        <SignInContent searchParams={searchParams} />
      </Suspense>
    </AuthPanelLayout>
  );
}

async function SignInContent({ searchParams }: SignInPageProps) {
  await connection();
  const params = await searchParams;
  const next = safeReturnPath(
    typeof params.next === "string" ? params.next : null,
  );
  const notice =
    params.message === "confirmed"
      ? "Your email was confirmed. Sign in to continue."
      : params.message === "auth-error"
        ? "The sign-in link could not be completed. Request a fresh link or sign in with email and password."
        : undefined;
  const configured = !!getSupabasePublicConfig();
  const googleCapability = configured
    ? await getGoogleProviderCapability()
    : null;
  return (
    <AuthPage
      mode="sign-in"
      configured={configured}
      googleCapability={googleCapability}
      callbackUrl={authCallbackUrl(next)}
      next={next}
      notice={notice}
      noticeKind={params.message === "confirmed" ? "success" : "error"}
    />
  );
}
