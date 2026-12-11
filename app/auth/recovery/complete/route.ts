import { NextRequest, NextResponse } from "next/server"
import { getCanonicalSiteUrl } from "@/lib/supabase/auth-redirects"
import { createSupabaseServerClient } from "@/lib/supabase/server"

const RECOVERY_COOKIE = "morrow-auth-recovery"

function authFailure(error: { code?: string; status?: number }, fallbackStatus = 400) {
  const status = error.status && error.status >= 400 && error.status <= 599
    ? error.status
    : error.status === 0 ? 503 : fallbackStatus
  return NextResponse.json({ ok: false, code: error.code ?? "unknown" }, { status })
}

export async function POST(request: NextRequest) {
  const siteUrl = getCanonicalSiteUrl()
  const origin = request.headers.get("origin")
  if (!siteUrl || origin !== siteUrl.origin) return NextResponse.json({ ok: false }, { status: 403 })
  const recoveryUserId = request.cookies.get(RECOVERY_COOKIE)?.value
  if (!recoveryUserId) return NextResponse.json({ ok: false }, { status: 403 })

  const supabase = await createSupabaseServerClient()
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 })
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) return authFailure(userError, 401)
  if (!user || user.id !== recoveryUserId) return NextResponse.json({ ok: false }, { status: 401 })

  const body = await request.json().catch(() => null) as { password?: unknown; confirmPassword?: unknown } | null
  if (typeof body?.password !== "string" || body.password.length === 0 || body.password !== body.confirmPassword) return NextResponse.json({ ok: false }, { status: 400 })

  const { error } = await supabase.auth.updateUser({ password: body.password })
  if (error) return authFailure(error)
  const response = NextResponse.json({ ok: true })
  response.cookies.set(RECOVERY_COOKIE, "", { httpOnly: true, secure: siteUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 0 })
  return response
}
