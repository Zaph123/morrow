import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import ts from "typescript"
import { createRequire } from "node:module"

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

const { NextRequest, NextResponse } = require("next/server")
const redirects = load("lib/supabase/auth-redirects.ts", {})
const account = { id: "fixture-account", email: "owner@example.test", identities: [{ provider: "email" }] }
const originalSiteUrl = process.env.SITE_URL

async function startLink(origin, currentUser) {
  let linkCalls = 0
  const supabase = { auth: {
    getUser: async () => ({ data: { user: currentUser }, error: currentUser ? null : { code: "no_session" } }),
    linkIdentity: async ({ provider, options }) => {
      linkCalls++
      assert.equal(provider, "google")
      assert.equal(options.redirectTo, `${origin}/auth/callback?next=%2Fsettings&flow=link-google`)
      return { data: { url: "https://accounts.google.test/authorize" }, error: null }
    },
  } }
  const route = load("app/auth/link-google/route.ts", {
    "next/server": { NextRequest, NextResponse },
    "@/lib/supabase/server": { createSupabaseServerClient: async () => supabase },
    "@/lib/supabase/auth-redirects": redirects,
    "@/lib/supabase/auth-capabilities": { getGoogleProviderCapability: async () => true },
  })
  const response = await route.POST(new NextRequest(`${origin}/auth/link-google?next=%2Fsettings`, {
    method: "POST",
    headers: { origin },
  }))
  return { response, linkCalls }
}

async function callback(origin, { users = [account, account], cookie = "fixture-account", providerError = "", exchangeError = null } = {}) {
  let userCall = 0
  const supabase = { auth: {
    getUser: async () => ({ data: { user: users[userCall++] ?? null }, error: null }),
    exchangeCodeForSession: async () => ({ error: exchangeError }),
  } }
  const route = load("app/auth/callback/route.ts", {
    "next/server": { NextRequest, NextResponse },
    "node:crypto": { randomUUID: () => "00000000-0000-4000-8000-000000000001" },
    "@/lib/supabase/server": { createSupabaseServerClient: async () => supabase },
    "@/lib/supabase/auth-redirects": redirects,
    "@/lib/auth/email-change-flow": load("lib/auth/email-change-flow.ts", {}),
  })
  const query = providerError
    ? `error=${encodeURIComponent(providerError)}&flow=link-google&next=%2Fsettings`
    : "flow=link-google&code=fixture-code&next=%2Fsettings"
  const response = await route.GET(new NextRequest(`${origin}/auth/callback?${query}`, {
    headers: cookie === null ? undefined : { cookie: `morrow-google-link-user=${cookie}` },
  }))
  return { response, location: new URL(response.headers.get("location")) }
}

try {
  for (const origin of ["http://localhost:3000", "https://morrow-space.vercel.app"]) {
    process.env.SITE_URL = origin
    const started = await startLink(origin, account)
    assert.equal(started.response.status, 307)
    assert.equal(new URL(started.response.headers.get("location")).host, "accounts.google.test")
    assert.equal(started.linkCalls, 1)
    const identityCookie = started.response.cookies.get("morrow-google-link-user")
    assert.equal(identityCookie?.value, account.id)
    assert.equal(identityCookie?.httpOnly, true)
    assert.equal(identityCookie?.path, "/auth/callback")
    assert.equal(identityCookie?.sameSite, "lax")
    assert.equal(identityCookie?.secure, origin.startsWith("https:"))

    const signedOut = await startLink(origin, null)
    assert.equal(new URL(signedOut.response.headers.get("location")).pathname, "/sign-in")
    assert.equal(signedOut.linkCalls, 0)

    const completed = await callback(origin)
    assert.equal(completed.location.origin, origin)
    assert.equal(completed.location.pathname, "/settings")
    assert.equal(completed.location.searchParams.get("account"), "google-connected")
    assert.equal(completed.response.cookies.get("morrow-google-link-user")?.maxAge, 0)

    const mismatch = await callback(origin, { users: [account, { ...account, id: "other-account" }] })
    assert.equal(mismatch.location.origin, origin)
    assert.equal(mismatch.location.pathname, "/settings")
    assert.equal(mismatch.location.searchParams.get("auth"), "google-link-failed")
    assert.equal(mismatch.response.cookies.get("morrow-google-link-user")?.maxAge, 0)

    const missingBinding = await callback(origin, { cookie: null })
    assert.equal(missingBinding.location.pathname, "/settings")
    assert.equal(missingBinding.location.searchParams.get("auth"), "google-link-failed")
    assert.equal(missingBinding.response.cookies.get("morrow-google-link-user")?.maxAge, 0)

    const providerFailure = await callback(origin, { providerError: "server_error" })
    assert.equal(providerFailure.location.pathname, "/settings")
    assert.equal(providerFailure.location.searchParams.get("auth"), "google-link-failed")
    assert.equal(providerFailure.response.cookies.get("morrow-google-link-user")?.maxAge, 0)

    const cancelled = await callback(origin, { providerError: "access_denied" })
    assert.equal(cancelled.location.pathname, "/settings")
    assert.equal(cancelled.location.searchParams.get("auth"), "google-cancelled")
    assert.equal(cancelled.response.cookies.get("morrow-google-link-user")?.maxAge, 0)

    const exchangeFailure = await callback(origin, { exchangeError: { code: "flow_state_not_found", status: 400 } })
    assert.equal(exchangeFailure.location.pathname, "/settings")
    assert.equal(exchangeFailure.location.searchParams.get("auth"), "google-link-failed")
    assert.equal(exchangeFailure.response.cookies.get("morrow-google-link-user")?.maxAge, 0)
  }
} finally {
  if (originalSiteUrl === undefined) delete process.env.SITE_URL
  else process.env.SITE_URL = originalSiteUrl
}

console.log("Google identity-link route fixtures passed for local and production origins: signed-in initiation, signed-out denial, same-identity completion, missing/mismatched binding, provider/cancellation/exchange outcomes and cookie cleanup. No network requests.")
