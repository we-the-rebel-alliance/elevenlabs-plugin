import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"

const root = fileURLToPath(new URL("../..", import.meta.url))

const run = (args: string[]) =>
  spawnSync(process.execPath, ["scripts/brand-check.mjs", ...args], { cwd: root, encoding: "utf8" })

describe("the brand guard", () => {
  test("catches a planted name and path, and passes a clean file", () => {
    const result = run(["--self-test"])
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toContain("brand: self-test: ok")
    expect(result.stdout).toContain("brand: ok")
  })

  test("passes this tree", () => {
    const result = run([])
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toContain("brand: ok")
  })
})
