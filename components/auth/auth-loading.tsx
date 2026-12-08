import { MorrowLogo } from "@/components/brand/morrow-logo";
import Link from "next/link";

type AuthLoadingMode = "sign-in" | "sign-up" | "forgot" | "reset";

/** A quiet, page-shaped placeholder for request-time auth work. */
export function AuthLoading({ mode = "sign-in" }: { mode?: AuthLoadingMode }) {
  const hasVisual = mode === "sign-in" || mode === "sign-up";
  const fieldCount = mode === "sign-up" ? 3 : mode === "reset" ? 2 : mode === "forgot" ? 1 : 2;

  return (
    <div
      aria-busy="true"
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-6 py-8 text-foreground sm:px-10 lg:min-h-[calc(100dvh-40px)] lg:px-0"
    >
      <p className="sr-only" role="status" aria-live="polite">
        Loading account form
      </p>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-6 py-8 sm:px-10 lg:min-h-[calc(100dvh-40px)] lg:px-0">
        <Link href="/" className="w-fit" aria-label="Morrow home">
          <MorrowLogo />
        </Link>
        <section className="w-full" aria-hidden="true">
          <header className="mb-6 space-y-3">
            <div className="h-9 w-3/4 rounded-md bg-muted" />
            <div className="h-5 w-5/6 rounded-md bg-muted/80" />
          </header>

          <div className="flex flex-col gap-4">
            {Array.from({ length: fieldCount }, (_, index) => (
              <div key={index} className="space-y-2">
                <div className="h-4 w-20 rounded bg-muted/80" />
                <div className="h-11 w-full rounded-xl border border-border bg-card" />
              </div>
            ))}
            {mode === "sign-in" && <div className="h-4 w-28 self-end rounded bg-muted/70" />}
            <div className="h-11 w-full rounded-xl bg-muted" />
          </div>

          {hasVisual && (
            <>
              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="h-3 w-6 rounded bg-muted/70" />
                <span className="h-px flex-1 bg-border" />
              </div>
              <div className="h-11 w-full rounded-xl border border-border bg-card" />
              <div className="mt-5 flex justify-center">
                <div className="h-4 w-48 rounded bg-muted/70" />
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
