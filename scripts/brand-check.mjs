// The brand guard: no product brand of ours appears in a tracked path or in a tracked page, skill, source, test,
// script, manifest or workflow. The built bundle is generated output and is skipped. Run with `--self-test` to prove
// it catches a planted name and lets a clean file pass, then without it to read the tree.
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { extname, join } from "node:path"

const TEXT = new Set([".css", ".html", ".js", ".json", ".md", ".mjs", ".ts", ".txt", ".yaml", ".yml"])
const SKIP = /^(?:dist|node_modules|release)\//u
// The three names are built from their bytes, so this guard never carries one itself and cannot trip the kit's scan.
const WORDS = new RegExp(`\\b(?:${["6a656c6c79", "746f71616e", "72756e65"].map((hex) => Buffer.from(hex, "hex").toString()).join("|")})\\b`, "iu")

function scan(root, files) {
  const findings = []
  for (const file of files) {
    const name = WORDS.exec(file)
    if (name !== null) findings.push(`${file}: the path names ${name[0]}`)
    if (!TEXT.has(extname(file))) continue
    const lines = readFileSync(join(root, file), "utf8").split("\n")
    for (const [index, line] of lines.entries()) {
      const match = WORDS.exec(line)
      if (match !== null) findings.push(`${file}:${index + 1}: ${match[0]}`)
    }
  }
  return findings
}

function selfTest() {
  const root = mkdtempSync(join(tmpdir(), "brand-check-"))
  try {
    writeFileSync(join(root, "clean.txt"), "a neutral sentence\n")
    writeFileSync(join(root, "planted.txt"), `a ${Buffer.from("6a656c6c79", "hex").toString()} name\n`)
    const plantedPath = `${Buffer.from("746f71616e", "hex").toString()}-note.txt`
    writeFileSync(join(root, plantedPath), "a neutral sentence\n")
    const caught = scan(root, ["clean.txt", "planted.txt", plantedPath])
    if (caught.length < 2) throw new Error(`the self-test caught ${caught.length} planted findings, not both`)
    const clean = scan(root, ["clean.txt"])
    if (clean.length !== 0) throw new Error(`the self-test failed a clean file: ${clean.join("; ")}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  console.log("brand: self-test: ok")
}

if (process.argv.includes("--self-test")) selfTest()

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean).filter((file) => !SKIP.test(file))
const findings = scan(process.cwd(), files)
if (findings.length > 0) {
  console.error(`brand: ${findings.length} product brand${findings.length === 1 ? "" : "s"} found`)
  for (const finding of findings) console.error(`  ${finding}`)
  process.exit(1)
}
console.log("brand: ok")
