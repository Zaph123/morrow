import { YouAccount } from "@/components/account/you-account"
import { notFound } from "next/navigation"

export default function AuthReviewAccountPreview() {
  if (process.env.NODE_ENV === "production") notFound()

  return (
    <YouAccount
      user={{ id: "review-fixture", email: "review@example.com", displayName: "Review account", identities: [] }}
      emailCallbackUrl="http://localhost:3000/auth/callback?flow=email-change"
      googleCapability={null}
    />
  )
}
