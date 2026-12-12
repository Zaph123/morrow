import { NextRequest, NextResponse } from "next/server"
import { createSupabaseServerClient } from "@/lib/supabase/server"

const EMAIL_UPDATED_COOKIE = "morrow-auth-email-updated"

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ ok: false }, { status: 403 })
  }

  const event = request.cookies.get(EMAIL_UPDATED_COOKIE)?.value
  let requestedEvent: string | undefined
  try {
    const body = await request.json()
    if (body && typeof body.event === "string") requestedEvent = body.event
  } catch {
    // Invalid or empty requests do not consume the one-time completion event.
  }
  if (!event || !requestedEvent) {
    return NextResponse.json({ ok: false }, { status: 404 })
  }

  const supabase = await createSupabaseServerClient()
  if (!supabase) return NextResponse.json({ ok: false }, { status: 503 })

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (
    claimsError ||
    userError ||
    !user ||
    claimsData?.claims?.sub !== user.id ||
    event !== `${user.id}:${requestedEvent}` ||
    user.new_email
  ) {
    return NextResponse.json({ ok: false }, { status: 409 })
  }

  const response = NextResponse.json({ ok: true, userId: user.id, email: user.email })
  response.headers.set("Cache-Control", "no-store")
  response.headers.set("Vary", "Cookie")
  response.cookies.set(EMAIL_UPDATED_COOKIE, "", {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
  return response
}
