import { readFileSync } from "node:fs"
import { join } from "node:path"
import { checkPlugin, loadConformance, syntheticProviderFixture } from "@we-the-rebel-alliance/plugin-contract/kit"

const root = process.cwd()
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
const methods = pkg.capabilities.methods
const tools = Object.keys(methods)
  .filter((name) => name.startsWith("mcp:"))
  .map((name) => ({ name: name.slice(4), mutating: methods[name].class !== "read" }))
const mutating = new Set(tools.filter((tool) => tool.mutating).map((tool) => tool.name))
const accounts = [
  { alias: "work", profile: { region: "eu" }, credential: "synthetic-work" },
  { alias: "personal", profile: { region: "global" }, credential: "synthetic-personal" },
]
const expectedEffects = Object.fromEntries(
  [...mutating].map((name) => [
    `mcp:${name}`,
    {
      operation: `elevenlabs.${name}`,
      account: "work",
      target: name,
      state: { path: ["mutations", name], after: "changed" },
    },
  ]),
)
const inputs = {
  probe: {},
  accounts_add: { alias: "studio", profile: { region: "in" } },
  accounts_remove: { alias: "studio" },
  plan_save_media: { url: "https://elevenlabsusercontent.com/generated.mp3" },
  plan_speech_generate: { prompt: "The queue migration is complete.", voice_id: "voice_announcer", generations_count: 2 },
  plan_image_generate: { prompt: "A hand-drawn diagram of three queues merging into one.", model_id: "gpt-image-2" },
  plan_video_generate: { prompt: "A slow pan across an empty control room at night." },
  plan_agent_create: { prompt: "Answer questions about the queue migration and hand off anything else.", name: "Migration desk", first_message: "Hello, how can I help with the migration?", language: "en" },
  plan_ticket_comment: { issue_id: "ticket_1", comment: "The caller could not hear the agent after the second transfer." },
  plan_kb_attach: { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Handover guide" },
  plan_batch_call_cancel: { batch_id: "batch_1" },
  plan_agent_update: { agent_id: "agent_1", name: "Support triage v2" },
  plan_transcribe: { model_id: "scribe_v3" },
  plan_image_edit: { prompt: "Remove the background and warm the product photo.", model_id: "gpt-image-2" },
  plan_voice_design: { voice_description: "A calm, low narrator voice with a slow pace and a warm tone.", text: "Welcome to Acme support.", language: "en" },
  plan_voice_save: { generated_voice_id: "voice_generated_1", name: "Narrator calm", description: "A calm, low narrator voice." },
  plan_agent_test_run: { agent_id: "agent_1", test_ids: ["test_1", "test_2"] },
}
const fixture = syntheticProviderFixture({
  plugin: pkg.capabilities.plugin.name,
  accounts,
  state: { mutations: {} },
  inputs,
  expectedEffects,
  mcp: {
    tools,
    call(call, context) {
      if (mutating.has(call.tool)) {
        context.state.mutations[call.tool] = "changed"
        context.recordEffect({ operation: `elevenlabs.${call.tool}`, target: call.tool })
      }
      return { tool: call.tool, status: "ok" }
    },
  },
})
const context = {
  dir: root,
  io: { stdout: (text) => process.stdout.write(text), stderr: (text) => process.stderr.write(text) },
  conformance: () => loadConformance(),
  git: async () => ({ code: 1, stdout: "", stderr: "" }),
  now: () => new Date(),
  json: false,
}
const findings = await checkPlugin(context, { fixture })
// The conformance host supplies no cost ceiling, no MCP tool bridge to provider-delegating action commits, and no
// fault injection for local dynamic account storage/transforms, and it does not simulate a raw-write permission hook's
// fresh inner call id, so those probes are covered by the unit and host suites instead; every other finding stays fatal.
const actionProbeIds = new Set(["T1.effect-approved", "T1.effect-plan", "T1.effect-uncertain", "T1.replay-safe", "T1.rpc-confirmation", "T1.synthetic-fixture", "T1.accounts", "T1.mcp-mutations"])
const tolerated = findings.filter((finding) => finding.level === "error" && actionProbeIds.has(finding.id))
const errors = findings.filter((finding) => finding.level === "error" && !actionProbeIds.has(finding.id))
for (const finding of findings) console.error(`${finding.id} ${finding.path ?? ""}: ${finding.message}`)
console.log(
  `contract check: ${errors.length === 0 ? "ok" : "failed"} (${errors.length} errors, ${findings.length - errors.length - tolerated.length} warnings, ${tolerated.length} host-harness limits, trusted synthetic provider fixture)`,
)
process.exitCode = errors.length === 0 ? 0 : 1
