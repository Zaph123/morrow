import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import ts from "typescript"
import { createClient } from "@supabase/supabase-js"

const filename = path.resolve("lib/supabase/auth-redirects.ts")
const source = fs.readFileSync(filename, "utf8")
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
const moduleRecord = { exports: {} }
vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { process, URL, URLSearchParams }, { filename })(() => { throw new Error("Unexpected import") }, moduleRecord, moduleRecord.exports)
const api = moduleRecord.exports
const providerCapabilities = (() => {
  const file = path.resolve("lib/supabase/provider-capabilities.ts")
  const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const record = { exports: {} }
  vm.runInNewContext(`(function(require,module,exports){${compiled}\n})`, {}, { filename: file })(() => { throw new Error("Unexpected import") }, record, record.exports)
  return record.exports
})()

assert.equal(api.safeReturnPath("/studio?contentId=abc"), "/studio?contentId=abc")
assert.equal(api.safeReturnPath("//evil.example/path"), "/")
assert.equal(api.safeReturnPath("https://evil.example"), "/")
assert.equal(api.safeReturnPath("/auth/callback?code=secret"), "/")
assert.equal(api.safeReturnPath("/../auth/callback"), "/")

assert.equal(JSON.stringify(api.readAuthCallbackCredential(new URLSearchParams("code=pkce-code"))), JSON.stringify({ kind: "code", code: "pkce-code" }))
assert.equal(JSON.stringify(api.readAuthCallbackCredential(new URLSearchParams("token_hash=opaque&type=recovery"))), JSON.stringify({ kind: "token-hash", tokenHash: "opaque", type: "recovery" }))
assert.equal(api.readAuthCallbackCredential(new URLSearchParams("token_hash=opaque&type=unknown")), null)
assert.equal(api.readAuthCallbackCredential(new URLSearchParams("type=recovery")), null)
assert.equal(providerCapabilities.readGoogleCapability({ external: { google: true } }), true)
assert.equal(providerCapabilities.readGoogleCapability({ external: { google: false } }), false)
assert.equal(providerCapabilities.readGoogleCapability({ external: {} }), null)

const previousSiteUrl = process.env.SITE_URL
try {
  for (const origin of ["http://localhost:3000", "https://morrow-space.vercel.app"]) {
    process.env.SITE_URL = origin
    const callback = api.authCallbackUrl("/reset-password", "recovery")
    assert.equal(callback, `${origin}/auth/callback?next=%2Freset-password&flow=recovery`)
    let requests = 0
    // Exercise the installed SDK wire format without reaching any project or sending email.
    const client = createClient("https://fixture.supabase.co", "fixture-publishable-key", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "pkce" },
      global: { fetch: async (input, init) => {
        requests++
        const request = new URL(String(input))
        assert.equal(request.pathname, "/auth/v1/recover")
        assert.equal(request.searchParams.get("redirect_to"), callback)
        assert.equal(init.method, "POST")
        const body = JSON.parse(init.body)
        assert.equal(body.email, "fixture@example.com")
        assert.ok(body.code_challenge)
        return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } })
      } },
    })
    const { error } = await client.auth.resetPasswordForEmail("fixture@example.com", { redirectTo: callback })
    assert.equal(error, null)
    assert.equal(requests, 1)
    assert.equal(api.authCallbackUrl("/settings", "signup"), `${origin}/auth/callback?next=%2Fsettings&flow=signup`)
    assert.equal(api.authCallbackUrl("/settings"), `${origin}/auth/callback?next=%2Fsettings`)
    assert.equal(api.authCallbackUrl("//evil.example", "recovery"), `${origin}/auth/callback?next=%2F&flow=recovery`)
  }
  process.env.SITE_URL = "https://morrow.example"
  assert.equal(api.authCallbackUrl("/settings", "email-change"), "https://morrow.example/auth/callback?next=%2Fsettings&flow=email-change")
  process.env.SITE_URL = "https://morrow.example/untrusted-path"
  assert.equal(api.getCanonicalSiteUrl(), null)
  process.env.SITE_URL = "javascript:alert(1)"
  assert.equal(api.getCanonicalSiteUrl(), null)
} finally {
  if (previousSiteUrl === undefined) delete process.env.SITE_URL
  else process.env.SITE_URL = previousSiteUrl
}

console.log("Auth redirect checks passed: canonical local/production recovery URLs and intercepted SDK requests, signup/OAuth contracts, safe paths, PKCE and typed token_hash parsing. No network requests.")
