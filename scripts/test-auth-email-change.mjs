import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import ts from "typescript"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
function load(file, mocks, context = {}) {
  const filename = path.resolve(file)
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const record = { exports: {} }
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { process, URL, URLSearchParams, ...context }, { filename })(name => {
    if (Object.hasOwn(mocks, name)) return mocks[name]
    throw new Error(`Unexpected test import: ${name}`)
  }, record, record.exports)
  return record.exports
}

const redirects = load("lib/supabase/auth-redirects.ts", {})
const emailChange = load("lib/auth/email-change-flow.ts", {})
const { NextRequest, NextResponse } = require("next/server")
const originalOrigin = process.env.SITE_URL
const oldUser = { id: "fixture-user", email: "old@example.test", new_email: "new@example.test" }
const newUser = { id: "fixture-user", email: "new@example.test", new_email: null }

async function run({ url, users = [], exchangeError = null, verifyError = null, cookie }) {
  const diagnostics = []
  let userCall = 0
  let exchanges = 0
  let verifications = 0
  const supabase = { auth: {
    getUser: async () => ({ data: { user: users[userCall++] ?? null }, error: null }),
    exchangeCodeForSession: async () => { exchanges++; return { error: exchangeError } },
    verifyOtp: async () => { verifications++; return { error: verifyError } },
  } }
  const server = { createSupabaseServerClient: async () => supabase }
  const route = load("app/auth/callback/route.ts", {
    "next/server": { NextRequest, NextResponse },
    "node:crypto": { randomUUID: () => "00000000-0000-4000-8000-000000000001" },
    "@/lib/supabase/server": server,
    "@/lib/supabase/auth-redirects": redirects,
    "@/lib/auth/email-change-flow": emailChange,
  }, { console: { info: (...parts) => diagnostics.push(parts.join(" ")) } })
  const response = await route.GET(new NextRequest(url, {
    headers: cookie ? { cookie } : undefined,
  }))
  return {
    location: new URL(response.headers.get("location")),
    exchanges,
    verifications,
    emailUpdatedCookie: response.cookies.get("morrow-auth-email-updated"),
    pendingEmailChangeCookie: response.cookies.get("morrow-auth-email-change-pending"),
    diagnostics,
  }
}

try {
  for (const origin of ["http://localhost:3000", "https://morrow-space.vercel.app"]) {
    process.env.SITE_URL = origin
    // The two inboxes are symmetric: whichever valid confirmation arrives first
    // gets the provider's intermediate response and retains the verified account.
    for (const firstInbox of ["current", "new"]) {
      const intermediate = await run({
        url: `${origin}/auth/callback?flow=email-change&next=%2Fsettings&message=${encodeURIComponent(emailChange.EMAIL_CHANGE_INTERMEDIATE_MESSAGE)}`,
        users: [oldUser],
      })
      assert.equal(intermediate.location.origin, origin, `${firstInbox} inbox origin`)
      assert.equal(intermediate.location.pathname, "/settings")
      assert.equal(intermediate.location.searchParams.get("account"), "email-confirmation-pending")
      assert.equal(intermediate.exchanges, 0)
      assert.equal(intermediate.pendingEmailChangeCookie?.httpOnly, true)

      const completedBeforeCallback = await run({
        url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
        users: [newUser, newUser],
        cookie: `morrow-auth-email-change-pending=${intermediate.pendingEmailChangeCookie.value}`,
      })
      assert.equal(completedBeforeCallback.location.searchParams.get("account"), "email-updated")
      assert.equal(completedBeforeCallback.emailUpdatedCookie?.httpOnly, true)
      assert.equal(completedBeforeCallback.pendingEmailChangeCookie?.maxAge, 0)
      assert(completedBeforeCallback.diagnostics.some((line) => line.includes('"stage":"completion-verified-from-pending-transition"')))

      const mismatchedPendingTransition = await run({
        url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
        users: [newUser, { ...newUser, id: "another-fixture-user" }],
        cookie: `morrow-auth-email-change-pending=${intermediate.pendingEmailChangeCookie.value}`,
      })
      assert.equal(mismatchedPendingTransition.location.searchParams.get("auth"), "email-change-failed")
      assert.equal(mismatchedPendingTransition.emailUpdatedCookie, undefined)

      const completeFromCode = await run({
        url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
        users: [oldUser, newUser],
      })
      assert.equal(completeFromCode.location.origin, origin)
      assert.equal(completeFromCode.location.searchParams.get("account"), "email-updated")
      assert.match(completeFromCode.location.searchParams.get("email-event"), /^[0-9a-f-]{36}$/i)
      assert.equal(completeFromCode.exchanges, 1)
      assert.equal(completeFromCode.emailUpdatedCookie.value, `${newUser.id}:${completeFromCode.location.searchParams.get("email-event")}`)
      assert.equal(completeFromCode.emailUpdatedCookie.httpOnly, true)
    }

    const completeFromTokenHash = await run({
      url: `${origin}/auth/callback?flow=email-change&type=email_change&token_hash=fixture-hash`,
      users: [oldUser, newUser],
    })
    assert.equal(completeFromTokenHash.location.searchParams.get("account"), "email-updated")
    assert.equal(completeFromTokenHash.verifications, 1)

    const stillPendingAfterCredential = await run({
      url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
      users: [oldUser, oldUser],
    })
    assert.equal(stillPendingAfterCredential.location.searchParams.get("account"), "email-confirmation-pending")

    const unchangedAfterCredential = await run({
      url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
      users: [{ id: oldUser.id, email: oldUser.email, new_email: null }, { id: oldUser.id, email: oldUser.email, new_email: null }],
    })
    assert.equal(unchangedAfterCredential.location.searchParams.get("auth"), "email-change-failed")

    const identityMismatch = await run({
      url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
      users: [{ ...oldUser, id: "different-user" }, newUser],
    })
    assert.equal(identityMismatch.location.searchParams.get("auth"), "email-change-failed")
    assert(identityMismatch.diagnostics.some((line) => line.includes('"stage":"identity-mismatch"')))
    assert(identityMismatch.diagnostics.every((line) => !line.includes("fixture-code") && !line.includes("old@example.test") && !line.includes("new@example.test")))

    const expired = await run({
      url: `${origin}/auth/callback?flow=email-change&error=access_denied&error_code=otp_expired`,
    })
    assert.equal(expired.location.searchParams.get("auth"), "email-change-link-invalid")
    const missingCallbackData = await run({
      url: `${origin}/auth/callback?flow=email-change&next=%2Fsettings`,
    })
    assert.equal(missingCallbackData.location.searchParams.get("auth"), "email-change-failed")
    const reused = await run({
      url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
      exchangeError: { code: "otp_expired", status: 400 },
    })
    assert.equal(reused.location.searchParams.get("auth"), "email-change-link-invalid")
    assert(reused.diagnostics.some((line) => line.includes('"stage":"code-exchange-failed"') && line.includes('"code":"otp_expired"')))
    const unknown = await run({
      url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
      exchangeError: { code: "flow_state_not_found", status: 400 },
      users: [oldUser, newUser],
    })
    assert.equal(unknown.location.searchParams.get("account"), "email-updated")
    assert(unknown.emailUpdatedCookie)
    assert(unknown.diagnostics.some((line) => line.includes('"stage":"code-exchange-failed"') && line.includes('"code":"flow_state_not_found"')))
    assert(unknown.diagnostics.some((line) => line.includes('"stage":"exchange-failed-but-change-verified"')))

    const failedAndUnchanged = await run({
      url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
      exchangeError: { code: "provider_specific_safe_code", status: 400 },
      users: [oldUser, oldUser],
    })
    assert.equal(failedAndUnchanged.location.searchParams.get("auth"), "email-change-failed")
    assert.equal(failedAndUnchanged.emailUpdatedCookie, undefined)
    assert(failedAndUnchanged.diagnostics.some((line) => line.includes('"code":"provider_specific_safe_code"')))

    const failedAndDifferentIdentity = await run({
      url: `${origin}/auth/callback?flow=email-change&code=fixture-code`,
      exchangeError: { code: "flow_state_not_found", status: 400 },
      users: [oldUser, { ...newUser, id: "another-fixture-user" }],
    })
    assert.equal(failedAndDifferentIdentity.location.searchParams.get("auth"), "email-change-failed")
  }

  let currentUser = newUser
  const consume = load("app/auth/email-change/consume/route.ts", {
    "next/server": { NextRequest, NextResponse },
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ auth: {
      getClaims: async () => ({ data: { claims: { sub: currentUser.id } }, error: null }),
      getUser: async () => ({ data: { user: currentUser }, error: null }),
    } }) },
  })
  const event = "00000000-0000-4000-8000-000000000001"
  const consumeRequest = (origin, cookieEvent, bodyEvent) => new NextRequest("http://localhost:3000/auth/email-change/consume", {
    method: "POST",
    headers: { origin, cookie: `morrow-auth-email-updated=${newUser.id}:${cookieEvent}`, "Content-Type": "application/json" },
    body: JSON.stringify({ event: bodyEvent }),
  })
  const consumed = await consume.POST(consumeRequest("http://localhost:3000", event, event))
  assert.equal(consumed.status, 200)
  const consumedBody = await consumed.json()
  assert.equal(consumedBody.ok, true)
  assert.equal(consumedBody.userId, newUser.id)
  assert.equal(consumedBody.email, newUser.email)
  assert.equal(consumed.cookies.get("morrow-auth-email-updated").maxAge, 0)
  assert.equal((await consume.POST(consumeRequest("http://localhost:3000", event, "different-event"))).status, 409)
  assert.equal((await consume.POST(consumeRequest("https://untrusted.example", event, event))).status, 403)
  currentUser = { ...newUser, id: "other-fixture-user" }
  const switchedUser = await consume.POST(consumeRequest("http://localhost:3000", event, event))
  assert.equal(switchedUser.status, 409)
  assert.equal(switchedUser.cookies.has("morrow-auth-email-updated"), false)
  currentUser = { ...newUser, new_email: "pending@example.test" }
  const stillPending = await consume.POST(consumeRequest("http://localhost:3000", event, event))
  assert.equal(stillPending.status, 409)
  assert.equal(stillPending.cookies.has("morrow-auth-email-updated"), false)
} finally {
  if (originalOrigin === undefined) delete process.env.SITE_URL
  else process.env.SITE_URL = originalOrigin
}

console.log('[auth-callback] {"flow":"email-change","stage":"completion-verified-from-pending-transition","sameUser":true,"pendingNewEmail":false}')
console.log("Email-change callback fixtures passed for local/production origins, either intermediate inbox order, PKCE/token-hash completion, same-session verified transition, pending/unchanged/mismatched-user failures, expired/reused links and sanitized diagnostics. No network or real confirmation links used.")
