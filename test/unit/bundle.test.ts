// The bundle and dist stages are a pair, and each proves its own thing: `bundle` writes dist/index.js from the sources,
// and `dist` fails while the working tree's bundle differs from the commit. The gate therefore catches a stale bundle
// the way CI does (`npm run bundle && git diff --exit-code dist/`), and the test runs the pair together rather than
// pretending `dist` alone rebuilds.
//
// Both cases read a scratch checkout through `--dir`, so the test proves the stage against a bundle it controls and
// never depends on this tree's own commit: the passing case commits exactly what `bundle` just produced, and the failing
// case commits a bundle with one line added, then checks the stage reports it and leaves it alone.
import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

const root = fileURLToPath(new URL("../..", import.meta.url))
const bundle = join(root, "dist", "index.js")

let built = ""
let work = ""

/** A scratch git repository whose committed `dist/index.js` is `committed`, then a working copy a build would replace. */
function scratch(committedBundle: string, workingBundle: string): string {
  const directory = mkdtempSync(join(tmpdir(), "check-dist-"))
  mkdirSync(join(directory, "dist"))
  writeFileSync(join(directory, "dist", "index.js"), committedBundle)
  execFileSync("git", ["init", "--quiet"], { cwd: directory })
  execFileSync("git", ["config", "user.email", "check@example.com"], { cwd: directory })
  execFileSync("git", ["config", "user.name", "check"], { cwd: directory })
  execFileSync("git", ["add", "."], { cwd: directory })
  execFileSync("git", ["commit", "--quiet", "-m", "the committed bundle"], { cwd: directory })
  writeFileSync(join(directory, "dist", "index.js"), workingBundle)
  return directory
}

const stage = (name: string, extra: string[] = []) =>
  spawnSync(process.execPath, ["scripts/check.mjs", name, ...extra], { cwd: root, encoding: "utf8" })

beforeAll(() => {
  // `bundle` writes this tree's dist/index.js from its sources; that output is what a correct commit must carry.
  const result = stage("bundle")
  if (result.status !== 0) throw new Error(`bundle failed: ${result.stdout}${result.stderr}`)
  built = readFileSync(bundle, "utf8")
})

afterAll(() => {
  if (work !== "") rmSync(work, { recursive: true, force: true })
})

describe("the bundle and dist stages", () => {
  test("bundle writes a self-contained bundle from the sources", () => {
    expect(built).toContain("// @we-the-rebel-alliance/elevenlabs-plugin")
    expect(built).toContain("YAMLParseError")
  })

  test("dist passes the bundle that bundle just produced, once it is the committed one", () => {
    work = scratch(built, built)
    const fresh = stage("dist", ["--dir", work])
    expect(fresh.status, fresh.stdout + fresh.stderr).toBe(0)
    expect(fresh.stdout).toContain("check: ok")
  })

  test("dist fails a stale bundle and names the file, instead of quietly rebuilding it", () => {
    if (work !== "") rmSync(work, { recursive: true, force: true })
    work = scratch(built, `${built}\n// a line the sources did not produce\n`)
    const stale = stage("dist", ["--dir", work])
    expect(stale.status, stale.stdout + stale.stderr).toBe(1)
    expect(stale.stdout + stale.stderr).toContain("dist/index.js")
    expect(stale.stdout + stale.stderr).toContain("commit the bundle with the source change")
    // A stale bundle is reported, never repaired: the planted file is still there.
    expect(readFileSync(join(work, "dist", "index.js"), "utf8")).toContain("a line the sources did not produce")
  })
})
