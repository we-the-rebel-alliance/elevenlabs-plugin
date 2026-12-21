// The lockfile resolves no cross-spawn before 7.1.0, past GHSA-ghv9-86vm-4v8m (command injection on Windows when
// spawning batch files). @opencode/util pins cross-spawn exactly, so package.json's root override is what holds every
// copy at 7.1.2, the newest 7.x; a dependency update alone cannot reach it.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"

const root = fileURLToPath(new URL("../..", import.meta.url))

interface Lockfile {
  readonly packages: Readonly<Record<string, { readonly version?: string; readonly resolved?: string }>>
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

/** The contract's entry in the lockfile: its resolved source and version. */
const contract = lockfile.packages["node_modules/@we-the-rebel-alliance/plugin-contract"] ?? {}

/** Whether a source is the contract's repository over `git+https://`, at one 40-hex commit. */
const overHttps = (resolved: string | undefined): boolean =>
  /^git\+https:\/\/github\.com\/we-the-rebel-alliance\/plugin-contract\.git#[0-9a-f]{40}$/.test(resolved ?? "")

describe("the lockfile", () => {
  test("resolves cross-spawn 7.1.0 or later, past GHSA-ghv9-86vm-4v8m", () => {
    const found = copies("cross-spawn")
    expect(found.length).toBeGreaterThan(0)
    expect(found.filter(({ version }) => vulnerable(version))).toEqual([])
  })

  test("resolves the contract over git+https, at the tag package.json names", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      readonly devDependencies: Readonly<Record<string, string>>
    }
    const spec = pkg.devDependencies["@we-the-rebel-alliance/plugin-contract"] ?? ""
    const tag = /#(v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(spec)?.[1]
    expect(tag).toMatch(/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)
    expect(spec).toBe(`git+https://github.com/we-the-rebel-alliance/plugin-contract.git#${tag}`)
    expect(overHttps(contract.resolved)).toBe(true)
    expect(contract.version).toBe(tag!.slice(1))
  })

  test("an ssh resolution or a source outside one commit is reported", () => {
    expect(overHttps("git+ssh://git@github.com/we-the-rebel-alliance/plugin-contract.git#2b82d278d07186852382fba26b51f974f3529466")).toBe(false)
    expect(overHttps("git+https://github.com/we-the-rebel-alliance/plugin-contract.git#v0.10.0")).toBe(false)
    expect(overHttps("git+https://github.com/we-the-rebel-alliance/plugin-contract.git#2b82d278d07186852382fba26b51f974f3529466")).toBe(true)
  })
})
