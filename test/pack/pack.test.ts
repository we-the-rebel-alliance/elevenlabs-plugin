import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { Plugin } from "@opencode/plugin"
import { OpenCode } from "@opencode/sdk"
import { createHost, waitForActivation } from "@we-the-rebel-alliance/plugin-contract/kit"

const root = fileURLToPath(new URL("../..", import.meta.url))
const work = mkdtempSync(join(tmpdir(), "elevenlabs-pack-"))
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { name: string; version: string }

function run(command: string, args: string[], cwd: string): string {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", env: { ...process.env, npm_config_update_notifier: "false" } })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed (${result.status}):\n${result.stderr}\n${result.stdout}`)
  return result.stdout
}

let tarball = ""
let installed = ""

/** One synthetic conversation row the packed host's local stand-in answers. */
interface StandInRow {
  readonly conversation_id: string
  readonly start_time_unix_secs: number
  readonly agent_id: string
  readonly agent_name: string
  readonly status: string
  readonly call_successful: string
  readonly direction: string
}

/** The local stand-in provider state shared by both packed host lifetimes. */
interface PackedStandIn {
  readonly rows: Readonly<Record<string, readonly StandInRow[]>>
  readonly jobs: { readonly id: string; readonly prompt: string }[]
  charges: number
  readonly updates: { readonly agent_id: string; readonly name?: string; readonly tags?: string[] }[]
  readonly calls: string[]
}

function createPackedStandIn(): PackedStandIn {
  return {
    rows: {
      work: [
        { conversation_id: "conv_packed_1", start_time_unix_secs: 1_794_996_900, agent_id: "agent_packed", agent_name: "Packed stand-in", status: "done", call_successful: "success", direction: "inbound" },
        { conversation_id: "conv_packed_2", start_time_unix_secs: 1_795_006_200, agent_id: "agent_packed", agent_name: "Packed stand-in", status: "done", call_successful: "success", direction: "inbound" },
      ],
      personal: [
        { conversation_id: "conv_packed_personal_1", start_time_unix_secs: 1_794_940_500, agent_id: "agent_personal", agent_name: "Personal stand-in", status: "done", call_successful: "success", direction: "inbound" },
      ],
    },
    jobs: [],
    charges: 0,
    updates: [],
    calls: [],
  }
}

/** Deterministic local answers for the packed plugin's vendor tools, with no network or real provider. */
function standInAnswer(state: PackedStandIn, alias: string, tool: string, input: Record<string, unknown>): unknown {
  state.calls.push(`${alias}:${tool}`)
  if (tool === "agents_list_conversations") {
    const ordered = [...(state.rows[alias] ?? [])]
    if (input["sort_direction"] === "desc") ordered.reverse()
    const requested = typeof input["page_size"] === "number" ? input["page_size"] : 100
    const size = Math.max(1, Math.min(requested, 100))
    const start = typeof input["cursor"] === "string" ? Number(input["cursor"]) : 0
    const from = Number.isSafeInteger(start) && start >= 0 ? start : 0
    const page = ordered.slice(from, from + size)
    const next = from + page.length < ordered.length ? String(from + page.length) : undefined
    return { conversations: page, ...(next === undefined ? {} : { next_cursor: next }), has_more: next !== undefined }
  }
  if (tool === "agents_list") {
    return {
      agents: [{ agent_id: "agent_packed", name: "Packed stand-in", tags: [], archived: false, created_at_unix_secs: 1_794_900_000 }],
      has_more: false,
    }
  }
  if (tool === "agents_get") {
    return { agent_id: String(input["agent_id"] ?? "agent_packed"), platform_settings: { privacy: { retention_days: 730 } } }
  }
  if (tool === "creative_generate_speech") {
    if (input["estimate_only"] === true) {
      return { estimate: { credits: 12, price_cents: 6, currency: "USD", generations_count: input["generations_count"] ?? 1, needs_confirmation: false } }
    }
    const id = `job_${state.jobs.length + 1}`
    state.jobs.push({ id, prompt: String(input["prompt"] ?? "") })
    state.charges += 12
    const takes = typeof input["generations_count"] === "number" ? input["generations_count"] : 1
    const links = Array.from({ length: takes }, (_, index) => ({
      generation_id: `${id}_${index + 1}`,
      kind: "audio",
      download_url: `https://elevenlabsusercontent.com/${id}-${index + 1}.mp3`,
    }))
    return { flow_id: `flow_${id}`, session_ids: [`session_${id}`], generation_links: links, summary: { generations_started: links.length, failed: 0 } }
  }
  if (tool === "agents_update") {
    const agentID = String(input["agent_id"])
    const name = typeof input["name"] === "string" ? input["name"] : undefined
    const tags = Array.isArray(input["tags"]) ? (input["tags"] as string[]) : undefined
    state.updates.push({ agent_id: agentID, ...(name === undefined ? {} : { name }), ...(tags === undefined ? {} : { tags }) })
    return { agent_id: agentID, name: name ?? null }
  }
  throw new Error(`the packed host stand-in has no ${tool}`)
}

/** A real OpenCode host context whose vendor MCP tools, connection and status are local stand-ins. */
function packedVendorProxy(context: Plugin.Context, state: PackedStandIn): Plugin.Context {
  const vendors = [
    { name: "elevenlabs-work", alias: "work", integrationID: "int-work" },
    { name: "elevenlabs-personal", alias: "personal", integrationID: "int-personal" },
  ]
  const tools = () =>
    vendors.flatMap((vendor) =>
      ["agents_list_conversations", "agents_list", "agents_get", "creative_generate_speech", "agents_update"].map((tool) => ({
        id: `${vendor.name}_${tool}`,
        name: tool,
        description: `${tool} on the packed local stand-in`,
        input: { type: "object", additionalProperties: true },
        execute: async (input: Record<string, unknown>) => ({ output: standInAnswer(state, vendor.alias, tool, input) }),
      })),
    )
  return new Proxy(context, {
    get(target, property) {
      if (property === "options") return { access: "all", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
      if (property === "mcp") {
        return new Proxy(target.mcp, {
          get(mcp, field) {
            if (field === "list") {
              return async () => ({
                data: vendors.map((vendor) => ({ name: vendor.name, integrationID: vendor.integrationID, status: { status: "connected" } })),
              })
            }
            const value = Reflect.get(mcp, field)
            return typeof value === "function" ? value.bind(mcp) : value
          },
        })
      }
      if (property === "integration") {
        return new Proxy(target.integration, {
          get(integration, field) {
            if (field === "connection") {
              return new Proxy(integration.connection, {
                get(connection, member) {
                  if (member === "active") {
                    return async (integrationID: string) => {
                      const vendor = vendors.find((entry) => entry.integrationID === integrationID)
                      return vendor === undefined ? undefined : { type: "credential", id: `cred-${vendor.alias}`, label: `ElevenLabs ${vendor.alias}`, method: "oauth" }
                    }
                  }
                  const value = Reflect.get(connection, member)
                  return typeof value === "function" ? value.bind(connection) : value
                },
              })
            }
            const value = Reflect.get(integration, field)
            return typeof value === "function" ? value.bind(integration) : value
          },
        })
      }
      if (property === "tool") {
        return new Proxy(target.tool, {
          get(tool, field) {
            if (field === "list") return async () => tools()
            const value = Reflect.get(tool, field)
            return typeof value === "function" ? value.bind(tool) : value
          },
        })
      }
      if (property === "rpc") return Reflect.get(target, property)
      const value = Reflect.get(target, property)
      return typeof value === "function" ? value.bind(target) : value
    },
  })
}

/** One packed host plugin definition over the installed tarball, using only local stand-ins. */
function packedPlugin(loaded: { readonly default: Plugin.Plugin }, state: PackedStandIn): Plugin.Plugin {
  return Plugin.define({
    id: loaded.default.id,
    setup: (context) => loaded.default.setup(packedVendorProxy(context, state)),
  })
}

/** A packed OpenCode 2.6.7 client with its own database and a shared temporary data home. */
async function packedClient(plugin: Plugin.Plugin, database: string, config: string) {
  return await OpenCode.create({
    plugins: [plugin],
    app: { version: "2.6.7" },
    config: {
      content: JSON.stringify({
        providers: {
          lmstudio: { settings: { baseURL: "" } },
          ollama: { settings: { baseURL: "" } },
          vllm: { settings: { baseURL: "" } },
        },
      }),
      directory: config,
      project: false,
      claude: false,
    },
    database: { path: join(work, database) },
    models: { fetch: false },
    fs: { filewatcher: false },
    log: { level: "error" },
  })
}

/** Wait for the packed plugin to activate at one location. */
async function packedLocation(client: Awaited<ReturnType<typeof OpenCode.create>>, directory: string) {
  const location = { directory }
  const session = await client.sessions.create({ agent: "build", location, permissions: [{ action: "*", resource: "*", effect: "allow" }] })
  await client.sessions.prompt({ sessionID: session.id, text: "activate the packed receipts test", delivery: "queue" }).catch(() => undefined)
  await waitForActivation({
    isActive: async () => {
      const list = (await client.plugin.list({ location })) as { readonly data: readonly { readonly id?: string; readonly state: { readonly status: string; readonly error?: string } }[] }
      const state = list.data.find((entry) => entry.id === "elevenlabs")?.state
      if (state?.status === "failed") throw new Error(state.error ?? "the plugin failed to load")
      return state?.status === "active"
    },
    timeoutMs: 30_000,
  })
  return location
}

/** Create one session at the location with the given permission rules. */
async function packedSession(client: Awaited<ReturnType<typeof OpenCode.create>>, location: { readonly directory: string }, permissions: readonly { readonly action: string; readonly resource: string; readonly effect: "allow" | "deny" }[]) {
  const session = await client.sessions.create({ agent: "build", location, permissions })
  return session.id
}

interface PackedRpcResult {
  readonly ok: boolean
  readonly output?: unknown
  readonly code?: string
  readonly message?: string
}

/** Call the packed plugin's RPC door, reading either a successful output or the host's failed envelope. */
async function packedRpc(
  client: Awaited<ReturnType<typeof OpenCode.create>>,
  location: { readonly directory: string },
  sessionID: string,
  method: string,
  input: Readonly<Record<string, unknown>>,
): Promise<PackedRpcResult> {
  try {
    const answer = (await client.rpc.call({ rpcID: "elevenlabs", method, input: { sessionID, input }, location })) as { readonly output?: unknown; readonly error?: { readonly code?: unknown; readonly message?: unknown } }
    if (answer !== null && typeof answer === "object" && answer.error !== undefined) {
      const error = answer.error
      return { ok: false, code: typeof error.code === "string" ? error.code : "UNKNOWN", message: typeof error.message === "string" ? error.message : "" }
    }
    return { ok: true, output: answer?.output }
  } catch (error) {
    const held = error as { readonly _tag?: unknown; readonly type?: unknown; readonly message?: unknown; readonly data?: { readonly code?: unknown; readonly next?: unknown } }
    const code = typeof held?.data?.code === "string" ? held.data.code : /^([A-Z][A-Z0-9_]*):/.exec(typeof held?.message === "string" ? held.message : "")?.[1] ?? String(held?.type ?? held?._tag ?? "UNKNOWN")
    return { ok: false, code, message: typeof held?.message === "string" ? held.message : String(error) }
  }
}

beforeAll(() => {
  run(process.execPath, ["scripts/build.mjs"], root)
  const packed = JSON.parse(run("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", work], root)) as { filename: string; files: { path: string }[] }[]
  const first = packed[0]
  if (first === undefined) throw new Error("npm pack wrote no tarball")
  tarball = join(work, first.filename)
  const project = join(work, "consumer")
  mkdirSync(project, { recursive: true })
  writeFileSync(join(project, "package.json"), JSON.stringify({ name: "elevenlabs-pack-consumer", private: true, type: "module" }))
  run("npm", ["install", tarball, "@opencode/plugin@2.6.7", "@opencode/sdk@2.6.7", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline"], project)
  installed = join(project, "node_modules", ...pkg.name.split("/"))
}, 600_000)

afterAll(() => rmSync(work, { recursive: true, force: true }), 120_000)

describe("the packed release", () => {
  test("holds the whitelist and the built server entry, and no source or test file", () => {
    const listed = run("tar", ["-tzf", tarball], work)
      .trim()
      .split("\n")
      .filter((path) => path !== "" && !path.endsWith("/"))
      .map((path) => path.replace(/^package\//, ""))
      .sort()
    const expected = [
      "package.json",
      "presentation.v1.json",
      "dist/index.js",
      "README.md",
      "LICENSE",
      "NOTICE",
      "assets/icon.svg",
      "assets/icon-128.png",
      "assets/icon-256.png",
      "skills/elevenlabs/SKILL.md",
      "skills/elevenlabs-calls/SKILL.md",
      "skills/elevenlabs-creative/SKILL.md",
    ].sort()
    expect(listed).toEqual(expected)
    expect(listed.filter((path) => path.startsWith("test/") || path.startsWith("src/") || path.startsWith("scripts/"))).toEqual([])
    const notice = run("tar", ["-xOzf", tarball, "package/NOTICE"], work)
    expect(notice).toContain("yaml 2.9.1 (ISC)")
    expect(notice).toContain("Copyright Eemeli Aro")
    expect(notice).toContain("Copyright (c) 2026 we-the-rebel-alliance")
  })

  test("installs with scripts disabled and starts in the real host", async () => {
    const found = JSON.parse(readFileSync(join(installed, "package.json"), "utf8")) as { version: string; capabilities: { version: number; plugin: { name: string; host: unknown }; methods: Record<string, unknown> } }
    expect(found.version).toBe(pkg.version)
    expect(found.version).toBe("0.0.16")
    expect(found.capabilities.version).toBe(2)
    expect(found.capabilities.plugin.name).toBe("elevenlabs")
    expect(found.capabilities.plugin.host).toEqual({ opencode: "2.6.7", tested: [] })
    const runHost = await createHost({ directory: installed, version: "2.6.7", pluginId: "elevenlabs", options: { access: "all", accounts: { work: {}, personal: {} } } })
    try {
      expect(runHost.failure).toBeUndefined()
      expect(runHost.refusal).toBeUndefined()
      expect(runHost.definition?.id).toBe("elevenlabs")
      expect(runHost.tools.map((tool) => tool.permission).sort()).toEqual(
        Object.keys(found.capabilities.methods ?? {})
          .filter((method) => !method.startsWith("mcp:"))
          .map((method) => `elevenlabs.${method}`)
          .sort(),
      )
      const status = await runHost.call("status", {})
      expect(status.ok).toBe(true)
    } finally {
      await runHost.close()
    }
  }, 300_000)

  test("runs RPC refusal, approval, replay on restart, one job and charge, and cursor continuation on the packed OpenCode 2.6.7 host with local stand-ins", async () => {
    const previousDataHome = process.env["XDG_DATA_HOME"]
    process.env["XDG_DATA_HOME"] = join(work, "packed-data-home")
    const project = join(work, "packed-project")
    const config = join(work, "packed-config")
    mkdirSync(project, { recursive: true })
    mkdirSync(config, { recursive: true })
    const state = createPackedStandIn()
    const loaded = (await import(pathToFileURL(join(installed, "dist", "index.js")).href)) as { readonly default: Plugin.Plugin }
    let first: Awaited<ReturnType<typeof OpenCode.create>> | undefined
    let second: Awaited<ReturnType<typeof OpenCode.create>> | undefined
    try {
      first = await packedClient(packedPlugin(loaded, state), "packed-first.db", config)
      const location = await packedLocation(first, project)
      const allowedSession = await packedSession(first, location, [{ action: "*", resource: "*", effect: "allow" }])
      const refusedSession = await packedSession(first, location, [
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.commit_speech_generate", resource: "*", effect: "deny" },
      ])

      const preview = await packedRpc(first, location, allowedSession, "plan_speech_generate", {
        account: "work",
        prompt: "The packed queue migration is complete.",
        voice_id: "voice_standin",
        generations_count: 1,
      })
      expect(preview.ok).toBe(true)
      const planId = preview.ok ? String((preview.output as { planId?: unknown }).planId) : ""
      expect(planId).not.toBe("")
      expect(state.calls).toEqual([])
      expect(state.jobs).toEqual([])
      expect(state.charges).toBe(0)

      const refused = await packedRpc(first, location, refusedSession, "commit_speech_generate", { planId })
      expect(refused).toMatchObject({ ok: false, code: "PERMISSION_DENIED" })
      expect(state.calls).toEqual([])
      expect(state.jobs).toEqual([])
      expect(state.charges).toBe(0)

      const approved = await packedRpc(first, location, allowedSession, "commit_speech_generate", { planId })
      expect(approved.ok).toBe(true)
      if (approved.ok) expect((approved.output as { output: { flow: string } }).output.flow).toBe("flow_job_1")
      expect(state.jobs).toHaveLength(1)
      expect(state.charges).toBe(12)

      const updatePreview = await packedRpc(first, location, allowedSession, "plan_agent_update", {
        account: "work",
        agent_id: "agent_packed",
        name: "Packed triage v2",
        tags: ["support"],
      })
      expect(updatePreview.ok).toBe(true)
      const updatePlanId = updatePreview.ok ? String((updatePreview.output as { planId?: unknown }).planId) : ""
      const updated = await packedRpc(first, location, allowedSession, "commit_agent_update", { planId: updatePlanId })
      expect(updated.ok).toBe(true)
      expect(state.updates).toEqual([{ agent_id: "agent_packed", name: "Packed triage v2", tags: ["support"] }])

      const firstPage = await packedRpc(first, location, allowedSession, "events_list", {
        source: "elevenlabs",
        since: "2026-11-18T00:00:00Z",
        limit: 1,
        account: "work",
      })
      expect(firstPage.ok).toBe(true)
      const workCursor = firstPage.ok ? String((firstPage.output as { cursor: string }).cursor) : ""
      if (firstPage.ok) expect((firstPage.output as { events: { external_id: string }[] }).events.map((event) => event.external_id)).toEqual(["conv_packed_1"])

      await first.close()
      first = undefined

      second = await packedClient(packedPlugin(loaded, state), "packed-second.db", config)
      const secondLocation = await packedLocation(second, project)
      const secondSessionID = await packedSession(second, secondLocation, [{ action: "*", resource: "*", effect: "allow" }])

      const speechReplay = await packedRpc(second, secondLocation, secondSessionID, "commit_speech_generate", { planId })
      expect(speechReplay).toEqual(approved)
      expect(state.jobs).toHaveLength(1)
      expect(state.charges).toBe(12)
      const updateReplay = await packedRpc(second, secondLocation, secondSessionID, "commit_agent_update", { planId: updatePlanId })
      expect(updateReplay).toEqual(updated)
      expect(state.updates).toHaveLength(1)

      const secondPreview = await packedRpc(second, secondLocation, secondSessionID, "plan_speech_generate", {
        account: "work",
        prompt: "The packed queue migration is complete.",
        voice_id: "voice_standin",
        generations_count: 1,
      })
      expect(secondPreview.ok).toBe(true)
      const secondPlanId = secondPreview.ok ? String((secondPreview.output as { planId?: unknown }).planId) : ""
      expect(secondPlanId).not.toBe(planId)
      const secondJob = await packedRpc(second, secondLocation, secondSessionID, "commit_speech_generate", { planId: secondPlanId })
      expect(secondJob.ok).toBe(true)
      if (secondJob.ok) expect((secondJob.output as { output: { flow: string } }).output.flow).toBe("flow_job_2")
      expect(state.jobs.map((job) => job.id)).toEqual(["job_1", "job_2"])
      expect(state.charges).toBe(24)

      const continued = await packedRpc(second, secondLocation, secondSessionID, "events_list", {
        source: "elevenlabs",
        cursor: workCursor,
        limit: 1,
        account: "work",
      })
      expect(continued.ok).toBe(true)
      if (continued.ok) expect((continued.output as { events: { external_id: string }[] }).events.map((event) => event.external_id)).toEqual(["conv_packed_2"])
      const crossed = await packedRpc(second, secondLocation, secondSessionID, "events_list", {
        source: "elevenlabs",
        cursor: workCursor,
        limit: 1,
        account: "personal",
      })
      expect(crossed).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
    } finally {
      await first?.close().catch(() => undefined)
      await second?.close().catch(() => undefined)
      if (previousDataHome === undefined) delete process.env["XDG_DATA_HOME"]
      else process.env["XDG_DATA_HOME"] = previousDataHome
    }
  }, 300_000)
})
