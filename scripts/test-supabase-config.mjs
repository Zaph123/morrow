import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import ts from "typescript"

function loadTypeScriptModule(relativePath, mocks = {}) {
  const filename = path.resolve(relativePath)
  const source = fs.readFileSync(filename, "utf8")
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: filename,
  }).outputText
  const moduleRecord = { exports: {} }
  const sandbox = { process, URL }
  const wrapper = vm.runInNewContext(`(function(require, module, exports) { ${compiled}\n})`, sandbox, { filename })
  wrapper((specifier) => {
    if (Object.hasOwn(mocks, specifier)) return mocks[specifier]
    throw new Error(`Unexpected dependency in focused test: ${specifier}`)
  }, moduleRecord, moduleRecord.exports)
  return moduleRecord.exports
}

const config = loadTypeScriptModule("lib/supabase/config.ts")

const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const originalKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const assertShape = (actual, expected) => assert.equal(JSON.stringify(actual), JSON.stringify(expected))

try {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  assertShape(config.getSupabaseConfigStatus(), { configured: false, reason: "missing-url" })
  assert.equal(config.getSupabasePublicConfig(), null)

  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://morrow.example.supabase.co"
  assertShape(config.getSupabaseConfigStatus(), { configured: false, reason: "missing-publishable-key" })

  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test-placeholder"
  process.env.NEXT_PUBLIC_SUPABASE_URL = "javascript:alert(1)"
  assertShape(config.getSupabaseConfigStatus(), { configured: false, reason: "invalid-url" })
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://remote.example.supabase.co"
  assertShape(config.getSupabaseConfigStatus(), { configured: false, reason: "invalid-url" })
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321"
  assertShape(config.getSupabaseConfigStatus(), { configured: true })

  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://morrow.example.supabase.co"
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_secret_test-placeholder"
  assertShape(config.getSupabaseConfigStatus(), { configured: false, reason: "invalid-publishable-key" })

  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test-placeholder"
  assertShape(config.getSupabaseConfigStatus(), { configured: true })
  assertShape(config.getSupabasePublicConfig(), {
    url: "https://morrow.example.supabase.co",
    publishableKey: "sb_publishable_test-placeholder",
  })

  let browserClientCalls = 0
  let serverClientCalls = 0
  let cookieStoreCalls = 0
  const supabaseMock = {
    createBrowserClient() { browserClientCalls += 1; return {} },
    createServerClient() { serverClientCalls += 1; return { auth: { async getClaims() { return { data: {} } } } } },
  }
  const clientConfig = loadTypeScriptModule("lib/supabase/config.ts", {})
  const browser = loadTypeScriptModule("lib/supabase/client.ts", {
    "@supabase/ssr": supabaseMock,
    "./config": clientConfig,
  })
  const server = loadTypeScriptModule("lib/supabase/server.ts", {
    "server-only": {},
    "@supabase/ssr": supabaseMock,
    "next/headers": { async cookies() { cookieStoreCalls += 1; return { getAll() { return [] }, set() {} } } },
    "./config": clientConfig,
  })
  const proxyResponse = { request: null }
  const proxy = loadTypeScriptModule("lib/supabase/proxy.ts", {
    "@supabase/ssr": supabaseMock,
    "next/server": { NextResponse: { next(options) { return { ...proxyResponse, request: options.request } } } },
    "./config": clientConfig,
  })

  delete process.env.NEXT_PUBLIC_SUPABASE_URL
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  assert.equal(browser.createSupabaseBrowserClient(), null)
  assert.equal(await server.createSupabaseServerClient(), null)
  const response = await proxy.updateSupabaseSession({ cookies: { getAll() { return [] } } })
  assert.ok(response)
  assert.equal(browserClientCalls, 0)
  assert.equal(serverClientCalls, 0)
  assert.equal(cookieStoreCalls, 0)

  console.log("Supabase config/client guards passed (missing, partial, invalid URL/key; no client, cookie, or session work when unconfigured).")
} finally {
  if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
  else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl
  if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalKey
}
