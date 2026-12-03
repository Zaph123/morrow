import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import ts from "typescript"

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

console.log("Auth redirect checks passed: same-origin paths only, canonical SITE_URL, PKCE code and typed token_hash callbacks.")
