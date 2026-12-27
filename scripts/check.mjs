// The repository check: lint, typecheck, bundle, dist, presentation, unit, host, pack, then the contract check. CI runs this same list in
// one job. `node scripts/check.mjs <stage>` runs one stage, so a failure can be worked on alone.
//
// `bundle` writes `dist/index.js` from the sources, and `dist` then compares it with the commit. They are two stages
// because they answer two questions, and a failure names the one that broke: `bundle` is the build, `dist` is the
// freshness of the committed file. Run `dist` alone it compares the working tree, so a source change with no rebuilt
// and committed bundle fails it. `--dir <path>` reads another checkout, which is how the `dist` stage's own test plants
// a stale bundle.
import { spawnSync } from "node:child_process"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const args = process.argv.slice(2)
const at = args.indexOf("--dir")
const root = at === -1 ? fileURLToPath(new URL("..", import.meta.url)) : resolve(args[at + 1] ?? ".")
const requested = args.find((arg, index) => !arg.startsWith("--") && args[index - 1] !== "--dir")

/** The tools this repository installs; another checkout the `dist` stage reads needs none of them. */
const bin = (name) => join(fileURLToPath(new URL("..", import.meta.url)), "node_modules", ".bin", process.platform === "win32" ? `${name}.cmd` : name)

/** The committed bundle, compared with the one `bundle` just wrote. A stale bundle is a failure, never a quiet rebuild. */
const dist = () => {
  const result = spawnSync("git", ["diff", "--exit-code", "--stat", "--", "dist/"], { cwd: root, stdio: "inherit" })
  if (result.status !== 0) {
    console.error("check: dist: the built dist/index.js differs from the committed one; commit the bundle with the source change")
  }
  return result
}

const STAGES = [
  { name: "lint", command: bin("biome"), args: ["check", "."] },
  { name: "typecheck", command: bin("tsc"), args: ["--noEmit"] },
  { name: "bundle", command: process.execPath, args: ["scripts/build.mjs"] },
  { name: "dist", run: dist },
  { name: "presentation", command: process.execPath, args: ["scripts/check-presentation.mjs"] },
  { name: "unit", command: bin("vitest"), args: ["run", "test/unit"] },
  { name: "host", command: bin("vitest"), args: ["run", "test/host"] },
  { name: "pack", command: bin("vitest"), args: ["run", "test/pack"] },
  { name: "kit", command: process.execPath, args: ["scripts/check-contract.mjs"] },
]

if (requested !== undefined && !STAGES.some((stage) => stage.name === requested)) {
  console.error(`check: unknown stage "${requested}"; use one of ${STAGES.map((stage) => stage.name).join(", ")}`)
  process.exit(2)
}

for (const stage of STAGES) {
  if (requested !== undefined && stage.name !== requested) continue
  console.log(`\ncheck: ${stage.name}`)
  const result = stage.run === undefined ? spawnSync(stage.command, stage.args, { cwd: root, stdio: "inherit" }) : stage.run()
  if (result.error) {
    console.error(`check: ${stage.name} could not run: ${result.error.message}`)
    process.exit(1)
  }
  if (result.status !== 0) {
    console.error(`check: ${stage.name} failed (${result.status})`)
    process.exit(result.status ?? 1)
  }
}
console.log("\ncheck: ok")
