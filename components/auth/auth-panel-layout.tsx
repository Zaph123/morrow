import { AuthVisual } from "@/components/auth/auth-visual";

export function AuthPanelLayout({
  mode,
  children,
}: {
  mode: "sign-in" | "sign-up";
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-dvh bg-card text-foreground lg:grid lg:grid-cols-[46fr_54fr] lg:gap-5 lg:p-5">
      {children}
      <AuthVisual mode={mode} />
    </main>
  );
}
