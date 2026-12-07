"use client"

import { useEffect, useId } from "react"

const activeEditors = new Set<string>()

/** Exposes mounted editors with unsaved work to the sign-out confirmation. */
export function useUnsavedWork(dirty: boolean) {
  const id = useId()
  useEffect(() => {
    if (dirty) activeEditors.add(id)
    else activeEditors.delete(id)
    return () => { activeEditors.delete(id) }
  }, [dirty, id])
}

export function hasUnsavedWork() {
  return activeEditors.size > 0
}
