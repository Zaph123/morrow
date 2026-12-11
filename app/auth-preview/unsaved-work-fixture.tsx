"use client";

import { useSearchParams } from "next/navigation";
import { useUnsavedWork } from "@/hooks/use-unsaved-work";

/** Development-only fixture for checking the account sign-out dirty guard. */
export function UnsavedWorkFixture() {
  const params = useSearchParams();
  useUnsavedWork(params.get("unsaved") === "1");
  return null;
}
