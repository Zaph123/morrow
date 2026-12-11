import { AuthFormFrame } from "@/components/auth/auth-form-frame";

type AuthLoadingMode = "sign-in" | "sign-up" | "forgot" | "reset";

/** A quiet, page-shaped placeholder for request-time auth work. */
export function AuthLoading({ mode = "sign-in" }: { mode?: AuthLoadingMode }) {
  const hasVisual = mode === "sign-in" || mode === "sign-up";
  const fieldCount = mode === "sign-up" ? 3 : mode === "reset" ? 2 : mode === "forgot" ? 1 : 2;

  return (
    <AuthFormFrame loading>
      <p className={mode === "reset" ? "text-sm text-muted-foreground" : "sr-only"} role="status" aria-live="polite">
        {mode === "reset" ? "Checking your recovery session" : "Loading account form"}
      </p>
      <section className="w-full" aria-hidden="true">
          <header className="mb-6 space-y-2">
            <div className="h-[37.5px] w-3/4 rounded-md bg-muted sm:h-[45px]" />
            <div className="h-6 w-5/6 rounded-md bg-muted/80" />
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
    </AuthFormFrame>
  );
}
