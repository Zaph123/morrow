export default function SettingsLoading() {
  return <div className="mx-auto w-full max-w-4xl space-y-6" aria-busy="true" aria-label="Loading account">
    <div className="space-y-3"><div className="h-4 w-14 animate-pulse rounded bg-muted motion-reduce:animate-none" /><div className="h-8 w-56 animate-pulse rounded bg-muted motion-reduce:animate-none" /><div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted motion-reduce:animate-none" /></div>
    <div className="h-16 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
    <div className="h-64 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
    <span className="sr-only" role="status">Loading account</span>
  </div>
}
