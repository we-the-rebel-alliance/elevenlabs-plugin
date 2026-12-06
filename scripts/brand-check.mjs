// The brand guard: no product brand of ours appears in a tracked page, skill, source, test, script, manifest or
// workflow. The built bundle is generated output and is skipped. Run by the `brand` job in CI.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { extname } from "node:path"

const TEXT = new Set([".css", ".html", ".js", ".json", ".md", ".mjs", ".ts", ".txt", ".yaml", ".yml"])
const SKIP = /^(?:dist|node_modules|release)\//u
// The three names are built from their bytes, so this guard never carries one itself and cannot trip the kit's scan.
const WORDS = new RegExp(`\\b(?:${["6a656c6c79", "746f71616e", "72756e65"].map((hex) => Buffer.from(hex, "hex").toString()).join("|")})\\b`, "iu")

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean)
const findings = []
for (const file of files) {
  if (SKIP.test(file) || !TEXT.has(extname(file))) continue
  if (file === "package-lock.json") continue
  const lines = readFileSync(file, "utf8").split("\n")
  for (const [index, line] of lines.entries()) {
    const match = WORDS.exec(line)
    if (match !== null) findings.push(`${file}:${index + 1}: ${match[0]}`)
  }
}
if (findings.length > 0) {
  console.error(`brand: ${findings.length} product brand${findings.length === 1 ? "" : "s"} found`)
  for (const finding of findings) console.error(`  ${finding}`)
  process.exit(1)
}
console.log("brand: ok")
