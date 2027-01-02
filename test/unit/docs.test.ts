// The repository reads clean: the README has the standard's sections in order, every relative link resolves, the MkDocs
// site is present and its nav points at real pages, and the required CI check fails closed. how-we-work/repository-style.md
// in we-the-rebel-alliance/principles is the standard this holds.
import { createHash } from "node:crypto"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { parse } from "yaml"

const root = fileURLToPath(new URL("../..", import.meta.url))
const SECTIONS = ["What it does", "Contract", "Highlights", "30-second start", "Documentation", "Capabilities", "Errors", "Development", "Release", "Licence"]
const CONTRACT = ["For", "Not for", "Publishes", "Consumes", "Run by"]

const read = (path: string): string => readFileSync(join(root, path), "utf8")

/**
 * The committed bundle, read when another suite is not rebuilding it. `bundle.test.ts` deletes `dist/` for the moment
 * its own build takes, so this test waits for the file rather than racing it: the two suites run side by side.
 */
function readBundle(): string {
  for (let attempt = 0; ; attempt++) {
    try {
      return read("dist/index.js")
    } catch (error) {
      if (attempt >= 200) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25)
    }
  }
}

/** One workflow job, as the fields these tests hold are read from it. */
interface Job {
  readonly needs?: string | readonly string[]
  readonly if?: string
  readonly "runs-on"?: string
  readonly uses?: string
  readonly with?: Readonly<Record<string, unknown>>
  readonly permissions?: Readonly<Record<string, string>>
  readonly steps?: readonly { readonly run?: string; readonly uses?: string }[]
}

/** A workflow file, from `yaml`, so a guard is read at the job's level and never a step's. */
const workflow = (path: string): { readonly jobs: Readonly<Record<string, Job>> } => parse(read(path)) as { readonly jobs: Readonly<Record<string, Job>> }

/** The first capture of every match, never undefined. */
const capture = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map((match) => match[1] ?? "")

/** A page's text outside fenced code blocks and inline code, where an identifier may keep an old name. */
function prose(text: string): string {
  return text.replace(/```.*?```/gs, "").replace(/`[^`\n]*`/g, "")
}

/** The five `**Label:**` lines of a `## Contract` section, by label; an absent line reads as empty. */
function contractLines(text: string): Map<string, string> {
  const section = text.split(/^## /m).find((part) => /^Contract[ \t]*\r?\n/.test(part)) ?? ""
  const body = section.slice(section.indexOf("\n") + 1)
  return new Map(
    CONTRACT.map((label) => {
      const line = new RegExp(`^\\s*[-*]\\s+\\*\\*${label}:\\*\\*(.*)$`, "m").exec(body)
      return [label, line?.[1]?.trim() ?? ""]
    }),
  )
}

/** Every page the standard reads for its words and its links. */
function pages(): string[] {
  const files = ["README.md", "AGENTS.md", "CONTRIBUTING.md"]
  const walk = (directory: string): void => {
    for (const entry of readdirSync(join(root, directory)).sort()) {
      const path = `${directory}/${entry}`
      if (statSync(join(root, path)).isDirectory()) walk(path)
      else if (path.endsWith(".md")) files.push(path)
    }
  }
  walk("docs")
  return files
}

describe("the README's sections", () => {
  test("the standard's sections are present, in the standard's order", () => {
    const heads = capture(prose(read("README.md")), /^## (.+)$/gm).map((head) => head.trim().toLowerCase())
    const at = SECTIONS.map((section) => heads.findIndex((head) => head.startsWith(section.toLowerCase())))
    expect(at, `README.md sections: ${heads.join(", ")}`).not.toContain(-1)
    expect(at).toEqual([...at].sort((a, b) => a - b))
  })

  test("the contract holds its five lines, each with text", () => {
    const lines = contractLines(read("README.md"))
    for (const label of CONTRACT) expect(lines.get(label), `**${label}:**`).not.toBe("")
  })

  test("the licence heading is spelled the British way", () => {
    expect(prose(read("README.md"))).not.toMatch(/^## License$/m)
  })

  test("no doc or skill makes a stale unconditional-ask claim", () => {
    const skills = ["elevenlabs", "elevenlabs-calls", "elevenlabs-creative"].map((name) => `skills/${name}/SKILL.md`)
    for (const page of [...pages(), ...skills]) {
      const text = read(page)
      expect(text, page).not.toContain("asks as always")
      expect(text, page).not.toContain("shows more before the person decides")
      expect(text, page).not.toMatch(/ask(s|ing)? every time/i)
    }
  })
})

describe("the links", () => {
  test("every relative link in the README and the docs resolves", () => {
    const broken: string[] = []
    for (const page of pages()) {
      for (const target of capture(prose(read(page)), /\]\(([^)\s]+)\)/g)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) continue
        const path = (target.split("#")[0] ?? "").split("?")[0] ?? ""
        if (path !== "" && !existsSync(resolve(root, dirname(page), path))) broken.push(`${page}: ${target}`)
      }
    }
    expect(broken).toEqual([])
  })
})

describe("the docs site", () => {
  test("mkdocs.yml uses the Material theme, and every page its nav names exists", () => {
    const site = read("mkdocs.yml")
    expect(site).toContain("name: material")
    const nav = site.slice(site.indexOf("\nnav:\n"))
    const named = capture(nav, /:\s*([\w./-]+\.md)\s*$/gm)
    expect(named.length).toBeGreaterThan(0)
    expect(named.filter((path) => !existsSync(join(root, "docs", path)))).toEqual([])
  })

  test("docs/index.md and a fully pinned docs/requirements.txt are present", () => {
    expect(read("docs/index.md").startsWith("# ")).toBe(true)
    const requirements = read("docs/requirements.txt")
      .split("\n")
      .filter((line) => line.trim() !== "" && !line.startsWith("#"))
    expect(requirements.length).toBeGreaterThan(0)
    expect(requirements.filter((line) => !line.includes("=="))).toEqual([])
  })

  test("the site sets code in self-hosted OpenMono and text in Inter, with every face pinned", () => {
    const site = parse(read("mkdocs.yml")) as { theme?: { font?: unknown } }
    expect(site.theme?.font).toBe(false)
    const css = read("docs/stylesheets/extra.css")
    expect(css).toContain('--md-code-font: "OpenMono"')
    expect(css).toContain('--md-text-font: "Inter"')
    for (const directory of ["openmono", "inter"]) {
      const page = read(`docs/fonts/${directory}/ATTRIBUTION.md`)
      const pins = [...page.matchAll(/^\|\s*`([^`]+\.woff2)`\s*\|[^|]+\|[^|]+\|\s*`([0-9a-f]{64})`\s*\|$/gm)]
      expect(pins.length, `${directory} pins`).toBeGreaterThan(0)
      for (const match of pins) {
        const face = match[1]!
        const pin = match[2]!
        expect(css, `${face} in extra.css`).toContain(`url("../fonts/${directory}/${face}")`)
        expect(createHash("sha256").update(readFileSync(join(root, "docs", "fonts", directory, face))).digest("hex"), face).toBe(pin)
      }
      expect(existsSync(join(root, "docs", "fonts", directory, "OFL.txt"))).toBe(true)
    }
  })

  test("every page that names the contract pin names the tag and commit it is installed at", () => {
    const pkg = JSON.parse(read("package.json")) as { devDependencies: Record<string, string> }
    const spec = pkg.devDependencies["@we-the-rebel-alliance/plugin-contract"] ?? ""
    const pin = /#(v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(spec)?.[1]
    const lock = JSON.parse(read("package-lock.json")) as {
      packages: Record<string, { version?: string; resolved?: string }>
    }
    const entry = lock.packages["node_modules/@we-the-rebel-alliance/plugin-contract"] ?? {}
    const commit = /#([0-9a-f]{40})$/.exec(entry.resolved ?? "")?.[1]
    expect(spec).toBe(`git+https://github.com/we-the-rebel-alliance/plugin-contract.git#${pin}`)
    expect(pin).toMatch(/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)
    expect(commit).toMatch(/^[0-9a-f]{40}$/)
    expect(entry.version).toBe(pin!.slice(1))
    for (const file of ["README.md", "docs/reference/contract.md", "CONTRIBUTING.md", "docs/development/testing.md"]) {
      expect({ file, tag: read(file).includes(pin!) }).toEqual({ file, tag: true })
    }
    for (const file of ["docs/reference/contract.md", "CONTRIBUTING.md", "docs/development/testing.md"]) {
      expect({ file, commit: read(file).includes(commit!) }).toEqual({ file, commit: true })
    }
    expect(read("CHANGELOG.md")).toContain(pin!)
    expect(read("CHANGELOG.md")).toContain(commit!)
    expect(read("NOTICE")).toContain(`## @we-the-rebel-alliance/plugin-contract ${pin!.slice(1)} (MIT)`)
  })

  test("the user docs state stock OpenCode commits, forced confirmation and host grant verification truthfully", () => {
    for (const page of ["docs/guides/security.md", "docs/getting-started/quickstart.md", "docs/guides/spending.md", "docs/guides/media.md", "docs/accounts.md", "docs/capabilities.md"]) {
      const text = read(page).replace(/\s+/g, " ")
      expect(text, page).toContain("host-asserted grant revision")
      expect(text, page).toMatch(/stock OpenCode/i)
      expect(text, page).not.toContain("every own commit is refused")
      expect(text, page).not.toContain("A credential renewal or re-sign bumps the sign-in generation")
    }
    for (const page of ["docs/guides/security.md", "docs/getting-started/quickstart.md", "docs/guides/spending.md", "docs/capabilities.md"]) {
      const text = read(page).replace(/\s+/g, " ")
      expect(text, page).toContain("raw-write")
      expect(text, page).toContain("metadata: { required: true, input }")
      expect(text, page).toContain("unknown-price")
    }
  })

  test("the contract page states the five lines under Reference", () => {
    const page = read("docs/reference/contract.md")
    const sections = page.split(/^## /m).slice(1)
    const labels = sections.map((section) => section.split("\n", 1)[0]?.trim() ?? "")
    expect(labels).toEqual(CONTRACT)
    for (const section of sections) expect(section.split("\n").slice(1).join("\n").trim()).not.toBe("")

    const site = read("mkdocs.yml")
    const nav = site.slice(site.indexOf("\nnav:\n"))
    const reference = nav.slice(nav.indexOf("  - Reference:"), nav.indexOf("  - Development:"))
    expect(reference).toContain("Contract: reference/contract.md")
  })
})

describe("the release version", () => {
  const { version } = JSON.parse(read("package.json")) as { version: string }
  const tag = `v${version}`

  /** Every way a page names this repository's release: the install pin and the tarball. */
  const INSTALL = /github:we-the-rebel-alliance\/elevenlabs-plugin#((?:beta-)?v\d+\.\d+\.\d+(?:-beta(?:\.\d+)?)?)/g
  const REFERENCES = [/elevenlabs-plugin-(\d+\.\d+\.\d+(?:-beta(?:\.\d+)?)?)\.tgz/g]

  test("package.json, package-lock.json and the CHANGELOG name one version, which is the CHANGELOG's newest", () => {
    const lock = JSON.parse(read("package-lock.json")) as { version: string; packages: Record<string, { version?: string }> }
    expect(version).toBe("0.0.16")
    expect(tag).toBe("v0.0.16")
    expect(lock.version).toBe(version)
    expect(lock.packages[""]?.version).toBe(version)
    const changelog = read("CHANGELOG.md")
    expect(capture(changelog, /^## \[?(\d+\.\d+\.\d+(?:-beta(?:\.\d+)?)?)\]? /gm)[0]).toBe(version)
  })

  test("every page installs and names the release tag and version, and at least one page installs it", () => {
    const installed = pages().flatMap((page) => capture(read(page), INSTALL).map((found) => `${page}: ${found}`))
    expect(installed.filter((found) => !found.endsWith(` ${tag}`))).toEqual([])
    expect(installed.length).toBeGreaterThan(0)
    const named = pages().flatMap((page) => REFERENCES.flatMap((pattern) => capture(read(page), pattern).map((found) => `${page}: ${found}`)))
    expect(named.filter((found) => !found.endsWith(` ${version}`))).toEqual([])
  })

  test("the bundle and the fixture, generated from the version, carry it too", () => {
    expect(readBundle().split("\n").slice(0, 4).join("\n")).toContain(`// @we-the-rebel-alliance/elevenlabs-plugin ${version}.`)
    const fixture = JSON.parse(read("fixtures/conformance.json")) as { events: { status: { version?: string } } }
    expect(fixture.events.status.version).toBe(version)
  })
})

describe("the CI workflows", () => {
  // The plugin CI runs from master, so a reviewed fix reaches every caller. The repository check v2 and the release
  // workflow pin one reviewed commit, and the repository check enables the shared site asset and llms checks.
  const reusable = (name: string): string =>
    `we-the-rebel-alliance/.github/.github/workflows/${name}@master`
  const REPOSITORY_PIN = "1d5cdcc4ce63e6419b3a53ed2f0ce13aa1f173d1"
  const RELEASE = "676c58ee37ae4d3661ffca68150f37bfe84adabc"

  test("the required ci check runs always and fails unless every job succeeded", () => {
    const { jobs } = workflow(".github/workflows/ci.yml")
    const ci = jobs.ci
    expect(ci?.if).toBe("always()")
    expect(ci?.needs).toEqual(["plugin", "host", "pack", "docs", "brand", "repo-check"])
    const script = (ci?.steps ?? []).map((step) => step.run ?? "").join("\n")
    expect(script).toContain("for result in $RESULTS")
    expect(script).toContain('if [ "$result" != "success" ]')
  })

  test("the plugin job calls the reusable plugin CI on OpenCode 2.6.7, and the host and pack suites are their own jobs", () => {
    const { jobs } = workflow(".github/workflows/ci.yml")
    expect(jobs.plugin?.uses).toBe(reusable("reusable-plugin-ci.yml"))
    expect(jobs.plugin?.with).toEqual({ runner: "boxd-public", install: true, "opencode-version": "2.6.7" })
    expect(jobs.host?.["runs-on"]).toBe("boxd-public")
    expect(jobs.host?.steps?.some((step) => step.run === "npm run test:host")).toBe(true)
    expect(jobs.pack?.["runs-on"]).toBe("boxd-public")
    expect(jobs.pack?.steps?.some((step) => step.run === "npm run test:pack")).toBe(true)
    expect(jobs.docs?.["runs-on"]).toBe("boxd-public")
    expect(jobs.docs?.steps?.some((step) => step.run?.includes("mkdocs build --strict"))).toBe(true)
    expect(jobs.docs?.steps?.some((step) => step.run?.includes('--md-code-font: "OpenMono"'))).toBe(true)
    expect(jobs.docs?.steps?.some((step) => step.run?.includes("fonts\\.googleapis\\.com"))).toBe(true)
    expect(jobs.brand?.["runs-on"]).toBe("boxd-public")
    expect(jobs.brand?.steps?.some((step) => step.run === "node scripts/brand-check.mjs")).toBe(true)
  })

  test("the repo-check job calls the reusable repository check as a plugin", () => {
    const { jobs } = workflow(".github/workflows/ci.yml")
    expect(jobs["repo-check"]?.uses).toBe(
      `we-the-rebel-alliance/.github/.github/workflows/reusable-repository-check-v2.yml@${REPOSITORY_PIN}`,
    )
    expect(jobs["repo-check"]?.with).toEqual({
      runner: "boxd-public",
      kind: "plugin",
      scripts_ref: REPOSITORY_PIN,
      check_site_assets: true,
      check_llms: true,
    })
    expect(jobs["repo-check"]?.["runs-on"]).toBeUndefined()
  })

  test("CI runs on every pull request, on master and in the merge queue, and cancels only a branch", () => {
    const text = read(".github/workflows/ci.yml")
    expect(text).toMatch(/^  merge_group:$/m)
    expect(text).toContain("group: ci-${{ github.workflow }}-${{ github.ref }}")
    expect(text).toContain("cancel-in-progress: ${{ github.ref != 'refs/heads/master' }}")
  })

  test("the docs workflow builds strictly and deploys to Pages only from master", () => {
    const { jobs } = workflow(".github/workflows/docs.yml")
    expect(jobs.build?.["runs-on"]).toBe("boxd-public")
    expect(jobs.build?.permissions).toEqual({ contents: "read", pages: "write" })
    expect(jobs.build?.steps?.some((step) => step.run === "mkdocs build --strict")).toBe(true)
    expect(jobs.deploy?.if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/master'")
    expect(jobs.deploy?.needs).toBe("build")
    expect(jobs.deploy?.permissions).toEqual({ pages: "write", "id-token": "write" })
    expect(jobs.deploy?.steps?.some((step) => step.uses?.startsWith("actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346"))).toBe(true)
  })

  test("the release workflow calls the pinned reusable plugin release with contents: write", () => {
    const { jobs } = workflow(".github/workflows/release.yml")
    expect(jobs.release?.uses).toBe(`we-the-rebel-alliance/.github/.github/workflows/reusable-plugin-release.yml@${RELEASE}`)
    expect(jobs.release?.permissions).toEqual({ contents: "write" })
    expect(jobs.release?.with).toEqual({ runner: "boxd-public" })
  })
})

