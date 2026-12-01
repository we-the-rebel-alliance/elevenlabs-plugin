// The repository reads clean: the README has the standard's sections in order, every relative link resolves, the MkDocs
// site is present and its nav points at real pages, and the required CI check fails closed. how-we-work/repository-style.md
// in we-the-rebel-alliance/principles is the standard this holds.
import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { parse } from "yaml"

const root = fileURLToPath(new URL("../..", import.meta.url))
const SECTIONS = ["What it does", "Contract", "Highlights", "30-second start", "Documentation", "Development", "Release", "Licence"]
const CONTRACT = ["For", "Not for", "Publishes", "Consumes", "Run by"]

const read = (path: string): string => readFileSync(join(root, path), "utf8")

/** One workflow job, as the fields these tests hold are read from it. */
interface Job {
  readonly needs?: string | readonly string[]
  readonly if?: string
  readonly "runs-on"?: string
  readonly steps?: readonly { readonly run?: string; readonly uses?: string }[]
}

/** A workflow file, from `yaml`, so a guard is read at the job's level and never a step's. */
const workflow = (path: string): { readonly jobs: Readonly<Record<string, Job>> } => parse(read(path)) as { readonly jobs: Readonly<Record<string, Job>> }

/** The first capture of every match, never undefined. */
const capture = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map((match) => match[1] ?? "")

/** The `run` scripts of a workflow's steps, in order across its jobs. */
function stepScripts(path: string): string[] {
  return Object.values(workflow(path).jobs).flatMap((job) => (job.steps ?? []).map((step) => step.run ?? ""))
}

/** The first step script and trimmed line that match the pattern, with the script's place in the workflow. */
function findLine(path: string, pattern: RegExp): { readonly at: number; readonly line: string } | undefined {
  for (const [at, script] of stepScripts(path).entries()) {
    for (const raw of script.split("\n")) {
      const line = raw.trim()
      if (pattern.test(line)) return { at, line }
    }
  }
  return undefined
}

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
  const files = ["README.md", "AGENTS.md", "CONTRIBUTING.md", "SECURITY.md"]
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

  /** Every way a page names this repository's release: the install pin, the tarball and the command that cuts it. */
  const INSTALL = /github:we-the-rebel-alliance\/elevenlabs-plugin#v(\d+\.\d+\.\d+)/g
  const REFERENCES = [INSTALL, /elevenlabs-plugin-(\d+\.\d+\.\d+)\.tgz/g, /plugin-kit release (\d+\.\d+\.\d+)/g]

  test("package.json, package-lock.json and the CHANGELOG name one version, which is the CHANGELOG's newest", () => {
    const lock = JSON.parse(read("package-lock.json")) as { version: string; packages: Record<string, { version?: string }> }
    expect(lock.version).toBe(version)
    expect(lock.packages[""]?.version).toBe(version)
    const changelog = read("CHANGELOG.md")
    expect(capture(changelog, /^## (\d+\.\d+\.\d+) /gm)[0]).toBe(version)
  })

  test("every page installs and names the version package.json carries, and at least one page installs it", () => {
    const named = pages().flatMap((page) => REFERENCES.flatMap((pattern) => capture(read(page), pattern).map((found) => `${page}: ${found}`)))
    expect(named.filter((found) => !found.endsWith(` ${version}`))).toEqual([])
    expect(pages().flatMap((page) => capture(read(page), INSTALL))).toContain(version)
  })

  test("the bundle and the fixture, generated from the version, carry it too", () => {
    expect(read("dist/index.js").split("\n").slice(0, 4).join("\n")).toContain(`// @we-the-rebel-alliance/elevenlabs-plugin ${version}.`)
    const fixture = JSON.parse(read("fixtures/conformance.json")) as { events: { status: { version?: string } } }
    expect(fixture.events.status.version).toBe(version)
  })
})

describe("the CI workflows", () => {
  test("the required ci check runs always and fails unless check and docs succeeded", () => {
    const { jobs } = workflow(".github/workflows/ci.yml")
    const ci = jobs.ci
    expect(ci?.if).toBe("always()")
    expect(ci?.needs).toEqual(["check", "docs"])
    const script = (ci?.steps ?? []).map((step) => step.run ?? "").join("\n")
    expect(script).toMatch(/test "\$\{\{ needs\.check\.result \}\}" = "success"/)
    expect(script).toMatch(/test "\$\{\{ needs\.docs\.result \}\}" = "success"/)
  })

  test("the gate and the site build are their own jobs", () => {
    const { jobs } = workflow(".github/workflows/ci.yml")
    expect(jobs.check?.steps?.some((step) => step.run === "npm run check")).toBe(true)
    expect(jobs.docs?.["runs-on"]).toBe("boxd-public")
    expect(jobs.docs?.steps?.some((step) => step.run?.includes("mkdocs build --strict"))).toBe(true)
  })

  test("the Pages deploy is held to a push to master on the deploy job itself", () => {
    const { jobs } = workflow(".github/workflows/docs.yml")
    const deploy = jobs.deploy
    expect(deploy?.if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/master'")
    expect(deploy?.steps?.some((step) => step.uses?.startsWith("actions/deploy-pages@"))).toBe(true)
  })

  test("the Release's SHA256SUMS names bare files, so sha256sum -c passes on a download", () => {
    const write = findLine(".github/workflows/release.yml", /sha256sum\b.*> .*SHA256SUMS\)?$/)
    if (write === undefined) throw new Error("release.yml writes no SHA256SUMS")
    expect(write.line, "release.yml writes SHA256SUMS with a folder in each name").toBe(
      "(cd release && sha256sum ./*.tgz ./conformance.json > SHA256SUMS)",
    )
    const check = findLine(".github/workflows/release.yml", /sha256sum -c SHA256SUMS\)?$/)
    if (check === undefined) throw new Error("release.yml does not check SHA256SUMS")
    expect(check.line, "release.yml checks SHA256SUMS somewhere else").toBe("(cd release && sha256sum -c SHA256SUMS)")
    expect(check.at, "release.yml checks SHA256SUMS before it writes them").toBeGreaterThan(write.at)

    // A download folder holds the files and the sums side by side, with no `release/` above them.
    const work = mkdtempSync(join(tmpdir(), "release-sums-"))
    const download = mkdtempSync(join(tmpdir(), "release-download-"))
    try {
      mkdirSync(join(work, "release"))
      writeFileSync(join(work, "release", "elevenlabs-plugin-0.0.0.tgz"), "the tarball")
      writeFileSync(join(work, "release", "conformance.json"), "{}\n")
      execFileSync("bash", ["-c", `set -euo pipefail\n${write.line}\n${check.line}`], { cwd: work, stdio: "pipe" })
      const sums = readFileSync(join(work, "release", "SHA256SUMS"), "utf8").trim().split("\n")
      expect(sums.length, "SHA256SUMS does not name both release files").toBe(2)
      for (const line of sums) {
        const name = line.split(/\s+/).slice(1).join(" ")
        expect(name, `SHA256SUMS names ${name}, not a file beside it`).toMatch(/^\.\/[^/]+$/)
      }
      for (const file of ["elevenlabs-plugin-0.0.0.tgz", "conformance.json", "SHA256SUMS"]) {
        copyFileSync(join(work, "release", file), join(download, file))
      }
      execFileSync("sha256sum", ["-c", "SHA256SUMS"], { cwd: download, stdio: "pipe" })
    } finally {
      rmSync(work, { recursive: true, force: true })
      rmSync(download, { recursive: true, force: true })
    }
  })
})

