import { defineConfig } from "@playwright/test"

const app = process.env.MORROW_BROWSER_APP === "1"
const correction = process.env.MORROW_VISUAL_CORRECTION === "1"
const phase3 = process.env.MORROW_PHASE_3 === "1"
const phase4 = process.env.MORROW_PHASE_4 === "1"
const authPhase = process.env.MORROW_AUTH_PHASE === "1"
const authArtifacts = process.env.MORROW_AUTH_ARTIFACT_DIR
  ? `${process.env.MORROW_AUTH_ARTIFACT_DIR}/test-results`
  : "artifacts/auth-review/test-results"
const phase4Artifacts = process.env.MORROW_PHASE4_ARTIFACT_DIR
  ? `${process.env.MORROW_PHASE4_ARTIFACT_DIR}/test-results`
  : "artifacts/phase-4/test-results"
const phase4Results = process.env.MORROW_PHASE4_ARTIFACT_DIR
  ? `${process.env.MORROW_PHASE4_ARTIFACT_DIR}/results.json`
  : "artifacts/phase-4/results.json"

export default defineConfig({
  testDir: "./tests/browser",
  testMatch: authPhase ? ["auth-account.spec.ts", "auth-feedback.spec.ts"] : phase4 ? "phase-4.spec.ts" : phase3 ? "phase-3.spec.ts" : app ? (correction ? "phase-2-correction.spec.ts" : "phase-2.spec.ts") : "preflight.spec.ts",
  globalSetup: app || phase3 || phase4 || authPhase ? "./tests/browser/server-setup.mjs" : undefined,
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  outputDir: authPhase ? authArtifacts : phase4 ? phase4Artifacts : phase3 ? "artifacts/phase-3/test-results" : "artifacts/phase-2/test-results",
  reporter: [["list"], ["json", { outputFile: authPhase && process.env.MORROW_AUTH_ARTIFACT_DIR ? `${process.env.MORROW_AUTH_ARTIFACT_DIR}/results.json` : authPhase ? "artifacts/auth-review/results.json" : phase4 ? phase4Results : phase3 ? "artifacts/phase-3/results.json" : app ? (correction ? "artifacts/phase-2/correction-results.json" : "artifacts/phase-2/app-results.json") : "artifacts/phase-2/preflight-results.json" }]],
  use: {
    channel: "msedge",
    headless: true,
    viewport: { width: 390, height: 844 },
    baseURL: process.env.MORROW_AUTH_BASE_URL ?? "http://127.0.0.1:3117",
    trace: "retain-on-failure",
  },
})
