import { Suspense } from "react"

function AuthLoadingFallback() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-6 py-12">
      <p role="status" className="text-sm text-muted-foreground">Loading account form…</p>
    </main>
  )
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<AuthLoadingFallback />}>{children}</Suspense>
}
