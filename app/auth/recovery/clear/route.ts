import { NextRequest, NextResponse } from "next/server"
import { getCanonicalSiteUrl } from "@/lib/supabase/auth-redirects"

export async function POST(request: NextRequest) {
  const siteUrl = getCanonicalSiteUrl()
  if (!siteUrl || request.headers.get("origin") !== siteUrl.origin) return NextResponse.json({ ok: false }, { status: 403 })
  const response = NextResponse.json({ ok: true })
  response.cookies.set("morrow-auth-recovery", "", {
    httpOnly: true,
    secure: siteUrl.protocol === "https:",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  })
  return response
}
