import type { ReactNode, Ref } from "react";
import Link from "next/link";
import { MorrowLogo } from "@/components/brand/morrow-logo";

/** Shared by streamed placeholders and resolved forms. */
export function AuthFormFrame({ children, loading = false }: { children: ReactNode; loading?: boolean }) {
  return (
    <div aria-busy={loading || undefined} className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-6 py-8 text-foreground sm:px-10 lg:min-h-[calc(100dvh-40px)] lg:px-0">
      <Link href="/" className="w-fit" aria-label="Morrow home"><MorrowLogo /></Link>
      {children}
    </div>
  );
}

export function AuthFormHeading({ title, description, headingRef }: { title: ReactNode; description?: ReactNode; headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <header className="mb-6 space-y-2">
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} id="auth-title" className="font-heading text-3xl font-semibold leading-tight sm:text-4xl">{title}</h1>
      {description && <p className="text-sm leading-6 text-foreground/80">{description}</p>}
    </header>
  );
}
