import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import ts from "typescript"
import { createRequire } from "node:module"
import { createServerClient } from "@supabase/ssr"

const require = createRequire(import.meta.url)
function load(file, mocks) {
  const filename = path.resolve(file)
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const record = { exports: {} }
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { process, URL, URLSearchParams }, { filename })(name => {
    if (Object.hasOwn(mocks, name)) return mocks[name]
    throw new Error(`Unexpected test import: ${name}`)
  }, record, record.exports)
  return record.exports
}

const redirects = load("lib/supabase/auth-redirects.ts", {})
const { NextRequest, NextResponse } = require("next/server")
const originalOrigin = process.env.SITE_URL
const user = { id: "00000000-0000-0000-0000-000000000001", email: "fixture@example.com", app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "2026-01-01T00:00:00Z" }
const jwt = [{ alg: "HS256", typ: "JWT" }, { sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }].map(part => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + ".fixture"
try {
  for (const origin of ["http://localhost:3000", "https://morrow-space.vercel.app"]) {
    process.env.SITE_URL = origin
    for (const credential of ["code", "token-hash", "rejected-code", "expired-code"]) {
      const rejected = credential === "rejected-code" || credential === "expired-code"
      const writes = new Map()
      const values = new Map([["sb-fixture-auth-token-code-verifier", "base64-" + Buffer.from(JSON.stringify("fixture-verifier/PASSWORD_RECOVERY")).toString("base64url")]])
      const calls = []
      // The real SSR client and server cookie adapter run against an isolated fake transport.
      const server = load("lib/supabase/server.ts", {
        "server-only": {},
        "./config": { getSupabasePublicConfig: () => ({ url: "https://fixture.supabase.co", publishableKey: "fixture-key" }) },
        "next/headers": { cookies: async () => ({ getAll: () => [...values].map(([name, value]) => ({ name, value })), set(name, value, options) { values.set(name, value); writes.set(name, { value, options }) } }) },
        "@supabase/ssr": { createServerClient: (url, key, options) => createServerClient(url, key, { ...options, global: { fetch: async (input, init) => {
          const request = new URL(String(input))
          calls.push(request.pathname)
          if (request.pathname.endsWith("/token")) {
            assert.equal(request.searchParams.get("grant_type"), "pkce")
            const body = JSON.parse(init.body)
            assert.equal(body.auth_code, "fixture-code")
            assert.equal(body.code_verifier, "fixture-verifier")
          }
          if (rejected) return new Response(JSON.stringify({ code: credential === "expired-code" ? "otp_expired" : "bad_code_verifier", msg: "fixture rejection" }), { status: 400, headers: { "Content-Type": "application/json" } })
          const body = request.pathname.endsWith("/user") ? user : { access_token: jwt, refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, user }
          return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })
        } } }) },
      })
      const route = load("app/auth/callback/route.ts", {
        "next/server": { NextResponse }, "@/lib/supabase/server": server, "@/lib/supabase/auth-redirects": redirects,
      })
      const url = new URL(redirects.authCallbackUrl("/reset-password", "recovery"))
      if (credential === "token-hash") { url.searchParams.set("token_hash", "fixture-hash"); url.searchParams.set("type", "recovery") }
      else url.searchParams.set("code", "fixture-code")
      const response = await route.GET(new NextRequest(url))
      const target = new URL(response.headers.get("location"))
      assert.equal(target.origin, origin)
      assert.equal(target.pathname, rejected ? "/sign-in" : "/reset-password")
      assert.equal(target.searchParams.has("code"), false)
      if (rejected) {
        assert.equal(response.cookies.get("morrow-auth-recovery"), undefined)
        assert.equal(writes.has("sb-fixture-auth-token"), false)
      } else {
        assert.ok(calls.includes("/auth/v1/user"))
        assert.ok(calls.includes(credential === "code" ? "/auth/v1/token" : "/auth/v1/verify"))
        assert.ok(writes.get("sb-fixture-auth-token")?.value)
        const marker = response.cookies.get("morrow-auth-recovery")
        assert.equal(marker.value, user.id)
        assert.equal(marker.httpOnly, true)
        assert.equal(marker.sameSite, "lax")
        assert.equal(marker.secure, origin.startsWith("https:"))
      }
    }
  }
  process.env.SITE_URL = "http://localhost:3000"
  let updates = 0
  let identity = user
  let identityError = null
  let providerError = null
  const complete = load("app/auth/recovery/complete/route.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/auth-redirects": redirects,
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ auth: {
      getUser: async () => ({ data: { user: identity }, error: identityError }),
      updateUser: async () => { updates++; return { error: providerError } },
    } }) },
  })
  const post = (marker, origin = "http://localhost:3000", body = { password: "abcdef", confirmPassword: "abcdef" }) => complete.POST(new NextRequest("http://localhost:3000/auth/recovery/complete", {
    method: "POST", headers: { origin, "Content-Type": "application/json", ...(marker ? { cookie: `morrow-auth-recovery=${marker}` } : {}) }, body: JSON.stringify(body),
  }))
  assert.equal((await post(null)).status, 403) // Missing or browser-expired marker.
  assert.equal((await post("another-user")).status, 401)
  assert.equal((await post(user.id, "https://untrusted.example")).status, 403)
  identity = null
  assert.equal((await post(user.id)).status, 401)
  identity = user
  for (const failure of [{ code: "bad_jwt", status: 401 }, { code: "unexpected_failure", status: 503 }]) {
    identityError = failure
    const rejected = await post(user.id)
    assert.equal(rejected.status, failure.status)
    assert.deepEqual(await rejected.json(), { ok: false, code: failure.code })
    assert.equal(rejected.cookies.get("morrow-auth-recovery"), undefined)
  }
  identityError = null
  assert.equal((await post(user.id, undefined, { password: "abcdef", confirmPassword: "other" })).status, 400)
  assert.equal(updates, 0)
  for (const failure of [{ code: "weak_password" }, { code: "same_password", status: 422 }, { code: "over_request_rate_limit", status: 429 }]) {
    providerError = failure
    const rejected = await post(user.id)
    assert.equal(rejected.status, failure.status ?? 400)
    assert.deepEqual(await rejected.json(), { ok: false, code: failure.code })
    assert.equal(rejected.cookies.get("morrow-auth-recovery"), undefined)
  }
  providerError = null
  const success = await post(user.id)
  assert.equal(success.status, 200)
  assert.equal(success.cookies.get("morrow-auth-recovery").maxAge, 0)
  assert.equal(updates, 4)
} finally {
  if (originalOrigin === undefined) delete process.env.SITE_URL
  else process.env.SITE_URL = originalOrigin
}
console.log("Recovery checks passed: 8 callback cases plus 11 completion cases; guards, structured identity/update codes/status, retained recovery context on rejection and successful retry. No network or real codes.")
