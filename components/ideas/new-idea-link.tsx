"use client"

import { Plus } from "lucide-react"
import { useId } from "react"
import { usePathname } from "next/navigation"

import { useIdeaCapture } from "@/components/ideas/idea-capture-context"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type NewIdeaLinkProps = {
  collapsed?: boolean
  className?: string
}

/** Opens the shared capture controller without changing the current route. */
export function NewIdeaLink({ collapsed = false, className }: NewIdeaLinkProps) {
  const tooltipId = useId()
  const pathname = usePathname()
  const { openCapture } = useIdeaCapture()

  function handleClick() {
    if (pathname === "/") {
      window.dispatchEvent(new Event("morrow:focus-home-capture"))
      return
    }
    openCapture()
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size={collapsed ? "icon" : "lg"}
      className={cn(
        collapsed ? "size-11 shrink-0" : "w-full text-[15px] leading-5",
        collapsed && "sidebar-new-idea relative",
        className,
      )}
      aria-label="New idea"
      aria-describedby={collapsed ? tooltipId : undefined}
      onClick={handleClick}
    >
      <Plus className="size-4.5" aria-hidden />
      {collapsed ? null : <span>New idea</span>}
      {collapsed ? (
        <span id={tooltipId} className="sidebar-tooltip" role="tooltip">
          New idea
        </span>
      ) : null}
    </Button>
  )
}
