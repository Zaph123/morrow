import { YouAccount } from "@/components/account/you-account"
import { AuthPage } from "@/components/auth/auth-page"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { UnsavedWorkFixture } from "./unsaved-work-fixture"
import { ToastStack, ToastStackProvider } from "@/components/arc/toast-stack/toast-stack"

async function AuthReviewAccountPreviewContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  if (params.form === "reset-password") {
    return (
      <AuthPage
        mode="reset"
        configured
        callbackUrl={null}
        recoveryAvailable
      />
    )
  }

  return (
    <ToastStackProvider>
      <YouAccount
        user={{ id: "review-fixture", email: typeof params.email === "string" ? params.email : "review@example.com", pendingEmailChange: params.pending === "1", displayName: "Review account", identities: [] }}
        emailChangeStage={params.emailStage === "other" ? "other-inbox" : null}
        emailUpdatedEvent={typeof params.emailUpdatedEvent === "string" ? params.emailUpdatedEvent : null}
        emailChangeCleanUrl={params.pending === "1" ? "/auth-preview?pending=1" : "/auth-preview"}
        emailCallbackUrl="http://localhost:3000/auth/callback?flow=email-change"
        googleCapability={null}
      />
      <Suspense fallback={null}>
        <UnsavedWorkFixture />
      </Suspense>
      <ToastStack position="bottom-right" className="morrow-toast-viewport" />
    </ToastStackProvider>
  )
}

export default function AuthReviewAccountPreview({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  if (process.env.NODE_ENV === "production") notFound()

  return (
    <Suspense fallback={null}>
      <AuthReviewAccountPreviewContent searchParams={searchParams} />
    </Suspense>
  )
}
