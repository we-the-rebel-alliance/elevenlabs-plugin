// The lockfile resolves no cross-spawn before 7.1.0, past GHSA-ghv9-86vm-4v8m (command injection on Windows when
// spawning batch files). @opencode/util pins cross-spawn exactly, so package.json's root override is what holds every
// copy at 7.1.2, the newest 7.x; a dependency update alone cannot reach it.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"

const root = fileURLToPath(new URL("../..", import.meta.url))

interface Lockfile {
  readonly packages: Readonly<Record<string, { readonly version?: string }>>
}

const lockfile = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8")) as Lockfile

/** Every copy of a package the lockfile resolves, with the path it is installed at. */
function copies(name: string): { readonly path: string; readonly version: string }[] {
  return Object.entries(lockfile.packages)
    .filter(([path]) => path === `node_modules/${name}` || path.endsWith(`/node_modules/${name}`))
    .map(([path, entry]) => ({ path, version: entry.version ?? "" }))
}

/** Whether a version is below 7.1.0, the first release outside the advisory's range. */
function vulnerable(version: string): boolean {
  const [major = 0, minor = 0] = version.split(".").map(Number)
  return major < 7 || (major === 7 && minor < 1)
}

describe("the lockfile", () => {
  test("resolves cross-spawn 7.1.0 or later, past GHSA-ghv9-86vm-4v8m", () => {
    const found = copies("cross-spawn")
    expect(found.length).toBeGreaterThan(0)
    expect(found.filter(({ version }) => vulnerable(version))).toEqual([])
  })
})
