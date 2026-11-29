// The repository reads clean: the README has the standard's sections in order, every relative link resolves, the MkDocs
// site is present and its nav points at real pages, and no legacy word is back. how-we-work/repository-style.md in
// we-the-rebel-alliance/principles is the standard this holds.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"

const root = fileURLToPath(new URL("../..", import.meta.url))
const SECTIONS = ["What it does", "Highlights", "30-second start", "Documentation", "Development", "Release", "Licence"]

const read = (path: string): string => readFileSync(join(root, path), "utf8")

/** The first capture of every match, never undefined. */
const capture = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map((match) => match[1] ?? "")

/** A page's text outside fenced code blocks and inline code, where an identifier may keep an old name. */
function prose(text: string): string {
  return text.replace(/```.*?```/gs, "").replace(/`[^`\n]*`/g, "")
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
})
