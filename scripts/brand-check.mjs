// The brand guard: no product brand of ours appears in a tracked path or in a tracked page, skill, source, test,
// script, manifest or workflow. The built bundle is generated output and is skipped. Run with `--self-test` to prove
// it catches a planted name and lets a clean file pass, then without it to read the tree.
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { extname, join } from "node:path"

// The formats that are bytes, not words. Every other tracked file is read, including extensionless files such as NOTICE.
const BINARY = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".avif", ".pdf", ".zip", ".gz", ".tgz", ".tar",
  ".wasm", ".node", ".so", ".dylib", ".dll", ".exe", ".mp4", ".mov", ".mp3", ".wav", ".ogg",
  ".woff", ".woff2", ".ttf", ".otf", ".eot", ".jar", ".class", ".pyc",
])
const SKIP = /^(?:dist|node_modules|release)\//u
// The two longer names are matched inside an identifier; the four-letter one keeps letter boundaries so `prune` passes.
// Every name is built from its bytes, so this guard never carries one itself and cannot trip the kit's scan.
const LONG_B = Buffer.from("6a656c6c79", "hex").toString()
const LONG_A = Buffer.from("746f71616e", "hex").toString()
const SHORT = Buffer.from("72756e65", "hex").toString()
const WORDS = new RegExp(`(?:${LONG_B}|${LONG_A}|(?<![A-Za-z])${SHORT}(?![A-Za-z]))`, "iu")

function scan(root, files) {
  const findings = []
  for (const file of files) {
    if (BINARY.has(extname(file).toLowerCase())) continue
    const name = WORDS.exec(file)
    if (name !== null) findings.push(`${file}: the path names ${name[0]}`)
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
    writeFileSync(join(root, "clean.txt"), "prune the tree\n")
    writeFileSync(join(root, "underscored.txt"), `${LONG_A}_app\n`)
    writeFileSync(join(root, "concatenated.txt"), `hey${LONG_B}\n`)
    writeFileSync(join(root, "NOTICE"), `my_${LONG_B}_helper\n`)
    writeFileSync(join(root, "script.sh"), `${SHORT}_note\n`)
    const plantedPath = `${LONG_A}_note.txt`
    writeFileSync(join(root, plantedPath), "a neutral sentence\n")
    const caught = scan(root, ["clean.txt", "underscored.txt", "concatenated.txt", "NOTICE", "script.sh", plantedPath])
    for (const where of ["underscored.txt", "concatenated.txt", "NOTICE", "script.sh", plantedPath]) {
      if (!caught.some((finding) => finding.startsWith(where))) throw new Error(`the self-test missed ${where}`)
    }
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
