import { MorrowMark } from "@/components/brand/morrow-mark"
import { cn } from "@/lib/utils"

export function MorrowLogo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-[0.3em] whitespace-nowrap font-sans text-2xl leading-tight font-semibold tracking-tight",
        className,
      )}
    >
      {/* Visible artwork spans 48.75/64 units; its bottom inset is 8/64. */}
      <MorrowMark className="h-[max(24px,1.706667cap)] w-[max(24px,1.706667cap)] shrink-0 translate-y-[12.5%]" />
      <span>morrow</span>
    </span>
  )
}
