// The dist stage is a freshness check, not a rebuild: the bundle stage writes dist/index.js from the sources, and the dist
// stage fails while the committed file differs from what the build produced. Without it a stale bundle passes the local
// gate and CI is the first to notice. It is proved here against a scratch checkout holding a planted stale bundle, so the
// test never touches this tree's own dist/.
import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, describe, expect, test } from "vitest"

const root = fileURLToPath(new URL("../..", import.meta.url))
const bundle = readFileSync(join(root, "dist", "index.js"), "utf8")

let work = ""

/** A scratch git repository holding one committed `dist/index.js`, then a working copy a build would replace. */
function scratch(committed: string, built: string): string {
  const directory = mkdtempSync(join(tmpdir(), "check-dist-"))
  mkdirSync(join(directory, "dist"))
  writeFileSync(join(directory, "dist", "index.js"), committed)
  execFileSync("git", ["init", "--quiet"], { cwd: directory })
  execFileSync("git", ["config", "user.email", "check@example.com"], { cwd: directory })
  execFileSync("git", ["config", "user.name", "check"], { cwd: directory })
  execFileSync("git", ["add", "."], { cwd: directory })
  execFileSync("git", ["commit", "--quiet", "-m", "the committed bundle"], { cwd: directory })
  writeFileSync(join(directory, "dist", "index.js"), built)
  return directory
}

const dist = (directory: string) => spawnSync(process.execPath, ["scripts/check.mjs", "dist", "--dir", directory], { cwd: root, encoding: "utf8" })

afterAll(() => {
  if (work !== "") rmSync(work, { recursive: true, force: true })
})

describe("the dist stage", () => {
  test("passes the committed bundle, which the sources produce", () => {
    const result = spawnSync(process.execPath, ["scripts/check.mjs", "dist"], { cwd: root, encoding: "utf8" })
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toContain("check: ok")
  })

  test("fails a stale bundle and names the file, instead of quietly rebuilding it", () => {
    work = scratch(bundle, `${bundle}\n// a line the sources did not produce\n`)
    const result = dist(work)
    expect(result.status, result.stdout + result.stderr).toBe(1)
    expect(result.stdout + result.stderr).toContain("dist/index.js")
    expect(result.stdout + result.stderr).toContain("commit the bundle with the source change")
  })
})
