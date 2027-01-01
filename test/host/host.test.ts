import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { Plugin } from "@opencode/plugin"
import { OpenCode } from "@opencode/sdk"
import { beforeAll, describe, expect, test } from "vitest"
import { evaluate, toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { createHost, waitForActivation } from "@we-the-rebel-alliance/plugin-contract/kit"
import { createHostRegistration } from "@we-the-rebel-alliance/plugin-contract/register"
import { parse as parseYaml } from "yaml"
import { manifest } from "../../src/manifest.ts"
import { runElevenLabsFixturePackedProof } from "../support/fixture-host.ts"

const root = fileURLToPath(new URL("../..", import.meta.url))
const options = { access: "all", accounts: { work: {}, personal: {} } } as const

/** Every method the plugin's own handlers serve, sorted. */
const OWN = Object.keys(manifest.methods)
  .filter((method) => !method.startsWith("mcp:"))
  .sort()

/** Every `skills/<id>/SKILL.md` in this repository, as the package ships it. */
const skillIds = () =>
  readdirSync(join(root, "skills"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, "skills", entry.name, "SKILL.md")))
    .map((entry) => entry.name)
    .sort()

/** A skill's frontmatter and body, parsed as YAML; the host must register this exact text. */
function expectedSkill(id: string) {
  const path = join(root, "skills", id, "SKILL.md")
  const text = readFileSync(path, "utf8")
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text)
  if (match === null) throw new Error(`${path} has no frontmatter`)
  const parsed = parseYaml(match[1]!) as { name?: unknown; description?: unknown } | null
  if (typeof parsed?.name !== "string" || parsed.name !== id) throw new Error(`${path} names "${String(parsed?.name)}", not "${id}"`)
  if (typeof parsed.description !== "string" || parsed.description.trim() === "") throw new Error(`${path} has no description the YAML parser reads`)
  for (const marker of [">", "|", ">-", "|-", ">+", "|+"]) {
    if (parsed.description.trim() === marker) throw new Error(`${path} has only the block marker ${marker}`)
  }
  return { id, name: parsed.name, path, description: parsed.description, content: match[2]!.trim() }
}

beforeAll(() => {
  const built = spawnSync(process.execPath, ["scripts/build.mjs"], { cwd: root, stdio: "inherit" })
  if (built.status !== 0) throw new Error(`the bundle failed (${built.status})`)
})

const RPC_SERVER = "elevenlabs-work"
const TWO_HOURS = 2 * 3_600_000
const THREE_HOURS = 3 * 3_600_000

/** The two conversations the fake `agents_list_conversations` answers, oldest first. */
const rpcConversations = (now: number) => [
  {
    conversation_id: "conv_rpc_2",
    start_time_unix_secs: Math.floor((now - THREE_HOURS) / 1000),
    agent_id: "agent_rpc",
    agent_name: "Support",
    status: "failed",
    call_successful: "failure",
    direction: "outbound",
  },
  {
    conversation_id: "conv_rpc_1",
    start_time_unix_secs: Math.floor((now - TWO_HOURS) / 1000),
    agent_id: "agent_rpc",
    agent_name: "Support",
    status: "done",
    call_successful: "success",
    direction: "inbound",
  },
]

/** The vendor is a fake: one connected server, its credential and the three tools `events_list` reads. */
function rpcVendorProxy(context: Plugin.Context, now: number): Plugin.Context {
  return new Proxy(context, {
    get(target, property) {
      if (property === "options") return { access: "all", accounts: { work: {} } }
      if (property === "mcp") {
        return new Proxy(target.mcp, {
          get(mcp, field) {
            if (field === "list") {
              return async () => ({
                data: [{ name: RPC_SERVER, status: { status: "connected" }, integrationID: "cred-rpc" }],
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
                    return async () => ({ type: "credential", id: "cred-rpc", label: "ElevenLabs (work)", method: "oauth" })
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
            if (field === "list") {
              return async () => [
                {
                  id: toolAction(RPC_SERVER, "agents_list_conversations"),
                  name: "agents_list_conversations",
                  description: "agents_list_conversations on the fake ElevenLabs server",
                  input: { type: "object", additionalProperties: true },
                  execute: async () => ({ output: { conversations: rpcConversations(now), has_more: false } }),
                },
                {
                  id: toolAction(RPC_SERVER, "agents_list"),
                  name: "agents_list",
                  description: "agents_list on the fake ElevenLabs server",
                  input: { type: "object", additionalProperties: true },
                  execute: async () => ({ output: { agents: [{ agent_id: "agent_rpc" }], has_more: false } }),
                },
                {
                  id: toolAction(RPC_SERVER, "agents_get"),
                  name: "agents_get",
                  description: "agents_get on the fake ElevenLabs server",
                  input: { type: "object", additionalProperties: true },
                  execute: async () => ({ output: { agent_id: "agent_rpc", platform_settings: { privacy: { retention_days: 730 } } } }),
                },
              ]
            }
            const value = Reflect.get(tool, field)
            return typeof value === "function" ? value.bind(tool) : value
          },
        })
      }
      // `ctx.rpc` is itself a callable that carries `register`; binding it would drop that property, so it passes as is.
      if (property === "rpc") return Reflect.get(target, property)
      const value = Reflect.get(target, property)
      return typeof value === "function" ? value.bind(target) : value
    },
  })
}

describe("the built bundle on OpenCode 2.6.7", () => {
  test("registers every own method on every door, in the plugin's namespace, with the declared bus events", async () => {
    const run = await createHost({ directory: root, version: "2.6.7", pluginId: "elevenlabs", options })
    try {
      expect(run.failure).toBeUndefined()
      expect(run.refusal).toBeUndefined()
      expect(run.definition?.id).toBe("elevenlabs")
      expect(run.namespace).toEqual({ name: "elevenlabs", description: manifest.plugin.summary })
      expect(run.tools.map((tool) => tool.permission).sort()).toEqual(OWN.map((method) => `elevenlabs.${method}`))
      for (const tool of run.tools) {
        expect(tool.namespace).toBe("elevenlabs")
        expect(tool.codemode).toBe(true)
      }
      // No action applies to a declared source, so the plugin registers only the two sign-in nudges.
      expect(run.rpc).toMatchObject({ id: "elevenlabs", events: expect.arrayContaining(["account", "status"]) })
      expect(run.rpc?.events ?? []).not.toContain("changed")
      expect([...(run.rpc?.methods ?? [])].sort()).toEqual(OWN)
    } finally {
      await run.close()
    }
  }, 180_000)

  test("the access rules hold at the actual default and every level, for own methods and per-alias pass-through tools", async () => {
    for (const level of ["all", "ask-changes", "read-only"] as const) {
      // The all case boots without an access option, exercising the real default.
      const bootOptions = level === "all" ? { accounts: { work: {}, personal: {} } } : { ...options, access: level }
      const run = await createHost({ directory: root, version: "2.6.7", pluginId: "elevenlabs", options: bootOptions })
      try {
        const build = run.agents.find((agent) => agent.id === "build")
        expect(build).toBeDefined()
        const rules = build!.permissions
        const mutation = level === "all" ? "allow" : level === "ask-changes" ? "ask" : "deny"
        const want = {
          "elevenlabs.events_list": "allow",
          "elevenlabs.agents_read": "allow",
          "elevenlabs.plan_speech_generate": "allow",
          "elevenlabs.plan_agent_update": "allow",
          "elevenlabs.commit_speech_generate": mutation,
          "elevenlabs.commit_ticket_comment": mutation,
          "elevenlabs.commit_agent_update": mutation,
          "elevenlabs.save_media": mutation,
          "elevenlabs-work_agents_update": mutation,
          "elevenlabs-work_agents_resolve_conversation": mutation,
          "elevenlabs-work_agents_query_knowledge_base_rag": "allow",
          "elevenlabs-work_creative_transcribe_audio": mutation,
          "elevenlabs-work_creative_generate_speech": mutation,
          "elevenlabs-work_agents_delete": mutation,
        }
        const got = Object.fromEntries(Object.keys(want).map((action) => [action, evaluate(rules, action, "*")]))
        expect(got).toEqual(want)
      } finally {
        await run.close()
      }
    }
  }, 300_000)

  test("status, probe and events_list answer over RPC; a non-read without a grant is refused", async () => {
    const run = await createHost({ directory: root, version: "2.6.7", pluginId: "elevenlabs", options })
    try {
      const status = await run.call("status", {})
      expect(status.ok).toBe(true)
      if (status.ok) {
        expect(status.output).toMatchObject({ name: "elevenlabs", host: { version: "2.6.7", range: "2.6.7", tested: [] } })
        expect((status.output as { accounts: { alias: string }[] }).accounts.map((account) => account.alias)).toEqual(["work", "personal"])
      }
      expect(await run.call("events_list", {})).toMatchObject({ ok: false, code: "ACCOUNT_REQUIRED" })
      expect(await run.call("events_list", { account: "nobodyhere" })).toMatchObject({ ok: false, code: "ACCOUNT_UNKNOWN" })
      expect(await run.call("probe", { account: "work" })).toMatchObject({ ok: false, code: "NEEDS_SIGN_IN" })
      const planned = await run.call(
        "plan_save_media",
        { url: "https://elevenlabsusercontent.com/generated.mp3", account: "work" },
        { rules: [{ action: "*", resource: "*", effect: "allow" }] },
      )
      expect(planned.ok).toBe(true)
      if (planned.ok) {
        expect(planned.output).toMatchObject({ method: "save_media", trust: "untrusted" })
        expect((planned.output as { planId?: unknown }).planId).toMatch(/^[A-Za-z0-9_-]+$/)
      }
      const refused = await run.call("save_media", { planId: "not-a-plan" }, { rules: [{ action: "*", resource: "*", effect: "allow" }] })
      expect(refused).toMatchObject({ ok: false, code: "PLAN_INVALID" })
    } finally {
      await run.close()
    }
  }, 180_000)

  test("registers every skills/*/SKILL.md with its YAML description when connected, and stays quiet while disconnected", async () => {
    const built = (await import(pathToFileURL(join(root, "dist", "index.js")).href)) as { default: Plugin.Plugin }
    const ids = skillIds()
    expect(ids).toEqual(["elevenlabs", "elevenlabs-calls", "elevenlabs-creative"])
    const work = mkdtempSync(join(tmpdir(), "elevenlabs-skills-"))
    const config = join(work, "config")
    mkdirSync(config, { recursive: true })
    const quietClient = await OpenCode.create({
      plugins: [built.default],
      app: { version: "2.6.7" },
      config: { content: JSON.stringify({ providers: { lmstudio: { settings: { baseURL: "" } }, ollama: { settings: { baseURL: "" } }, vllm: { settings: { baseURL: "" } } } }), directory: config, project: false, claude: false },
      database: { path: join(work, "opencode-quiet.db") },
      models: { fetch: false },
      fs: { filewatcher: false },
      log: { level: "error" },
    })
    try {
      const location = { directory: work }
      const session = await quietClient.sessions.create({ agent: "build", location })
      await quietClient.sessions.prompt({ sessionID: session.id, text: "activate the quiet skills test", delivery: "queue", resume: false })
      await waitForActivation({
        isActive: async () => {
          const { data } = (await quietClient.plugin.list({ location })) as { data: { id?: string; state?: { status: string; error?: string } }[] }
          const state = data.find((plugin) => plugin.id === "elevenlabs")?.state
          if (state?.status === "failed") throw new Error(state.error ?? "the plugin failed to load")
          return state?.status === "active"
        },
        timeoutMs: 30_000,
      })
      const quietSkills = (await quietClient.skill.list({ location })) as { data: { id: string }[] }
      expect(quietSkills.data.filter((skill) => ids.includes(skill.id))).toEqual([])
    } finally {
      await quietClient.close().catch(() => undefined)
    }

    const connectedPlugin = Plugin.define({
      id: built.default.id,
      setup: (context) => built.default.setup(rpcVendorProxy(context, Date.now())),
    })
    const client = await OpenCode.create({
      plugins: [connectedPlugin],
      app: { version: "2.6.7" },
      config: { content: JSON.stringify({ providers: { lmstudio: { settings: { baseURL: "" } }, ollama: { settings: { baseURL: "" } }, vllm: { settings: { baseURL: "" } } } }), directory: config, project: false, claude: false },
      database: { path: join(work, "opencode.db") },
      models: { fetch: false },
      fs: { filewatcher: false },
      log: { level: "error" },
    })
    try {
      const location = { directory: work }
      const session = await client.sessions.create({ agent: "build", location })
      await client.sessions.prompt({ sessionID: session.id, text: "activate the skills test", delivery: "queue", resume: false })
      let state: { status: string; error?: string } | undefined
      for (const deadline = Date.now() + 30_000; Date.now() < deadline; ) {
        const { data } = (await client.plugin.list({ location })) as { data: { id?: string; state?: { status: string; error?: string } }[] }
        state = data.find((plugin) => plugin.id === "elevenlabs")?.state
        if (state?.status === "active") break
        if (state?.status === "failed") throw new Error(state.error ?? "the plugin failed to load")
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      expect(state?.status).toBe("active")
      const { data } = (await client.skill.list({ location })) as { data: { id: string; name: string; path: string; description?: string; content?: string }[] }
      const found = data
        .filter((skill) => ids.includes(skill.id))
        .map((skill) => ({ id: skill.id, name: skill.name, path: skill.path, description: skill.description, content: skill.content }))
        .sort((left, right) => left.id.localeCompare(right.id))
      expect(found).toEqual(ids.map(expectedSkill).sort((left, right) => left.id.localeCompare(right.id)))
    } finally {
      await client.close().catch(() => undefined)
      rmSync(work, { recursive: true, force: true })
    }
  }, 180_000)

  test("registers every account's MCP server on the real 2.6.7 host", async () => {
    const built = (await import(pathToFileURL(join(root, "dist", "index.js")).href)) as { default: Plugin.Plugin }
    const plugin = Plugin.define({
      id: built.default.id,
      setup: (ctx) => built.default.setup({ ...ctx, options: { access: "all", accounts: { default: {}, work: {}, personal: {} } } }),
    })
    const work = mkdtempSync(join(tmpdir(), "elevenlabs-mcp-"))
    const config = join(work, "config")
    mkdirSync(config, { recursive: true })
    const client = await OpenCode.create({
      plugins: [plugin],
      app: { version: "2.6.7" },
      config: { content: JSON.stringify({ providers: { lmstudio: { settings: { baseURL: "" } }, ollama: { settings: { baseURL: "" } }, vllm: { settings: { baseURL: "" } } } }), directory: config, project: false, claude: false },
      database: { path: join(work, "opencode.db") },
      models: { fetch: false },
      fs: { filewatcher: false },
      log: { level: "error" },
    })
    try {
      const location = { directory: work }
      const session = await client.sessions.create({ agent: "build", location })
      await client.sessions.prompt({ sessionID: session.id, text: "activate the MCP test", delivery: "queue", resume: false })
      let state: { status: string; error?: string } | undefined
      for (const deadline = Date.now() + 30_000; Date.now() < deadline; ) {
        const { data } = (await client.plugin.list({ location })) as { data: { id?: string; state?: { status: string; error?: string } }[] }
        state = data.find((entry) => entry.id === "elevenlabs")?.state
        if (state?.status === "active") break
        if (state?.status === "failed") throw new Error(state.error ?? "the plugin failed to load")
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      expect(state?.status).toBe("active")
      const { data } = (await client.mcp.list({ location })) as { data: { name: string }[] }
      const names = data
        .map((server) => server.name)
        .filter((name) => name === "elevenlabs" || name.startsWith("elevenlabs-"))
        .sort()
      expect(names).toEqual(["elevenlabs", "elevenlabs-personal", "elevenlabs-work"])
    } finally {
      await client.close().catch(() => undefined)
      rmSync(work, { recursive: true, force: true })
    }
  }, 180_000)

  test("events_list answers a populated page over the 2.6.7 RPC door", async () => {
    const work = mkdtempSync(join(tmpdir(), "elevenlabs-rpc-"))
    const config = join(work, "config")
    mkdirSync(config, { recursive: true })
    const loaded = (await import(pathToFileURL(join(root, "dist", "index.js")).href)) as { readonly default: Plugin.Plugin }
    const now = Date.now()
    const hostRegistration = createHostRegistration({
      authenticateInvocation: (request) => ({ sessionID: request.claimedSessionID, agent: "build", consumer: "build", messageID: "msg_host_test_rpc" }),
    })
    const plugin: Plugin.Plugin = {
      id: loaded.default.id,
      setup: (context) =>
        (loaded.default.setup as (context: Plugin.Context, hostRegister?: typeof hostRegistration.register) => ReturnType<typeof loaded.default.setup>)(
          rpcVendorProxy(context, now),
          hostRegistration.register,
        ),
    }
    const client = await OpenCode.create({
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
      database: { path: join(work, "opencode.db") },
      models: { fetch: false },
      fs: { filewatcher: false },
      log: { level: "error" },
    })
    try {
      const location = { directory: work }
      const session = await client.sessions.create({
        agent: "build",
        location,
        permissions: [{ action: "*", resource: "*", effect: "allow" }],
      })
      await client.sessions.prompt({ sessionID: session.id, text: "activate the rpc test", delivery: "queue", resume: false })
      await waitForActivation({
        isActive: async () => {
          const list = (await client.plugin.list({ location })) as {
            readonly data: readonly { readonly id?: string; readonly state: { readonly status: string; readonly error?: string } }[]
          }
          const state = list.data.find((entry) => entry.id === "elevenlabs")?.state
          if (state?.status === "failed") throw new Error(state.error ?? "the plugin failed to load")
          return state?.status === "active"
        },
        timeoutMs: 30_000,
      })
      const answer = (await client.rpc.call({
        rpcID: "elevenlabs",
        method: "events_list",
        input: { sessionID: session.id, input: { source: "elevenlabs", account: "work" } },
        location,
      })) as { readonly output?: unknown }
      const page = answer.output as Record<string, unknown>
      expect(Array.isArray(page["events"])).toBe(true)
      expect((page["events"] as { external_id: string }[]).map((event) => event.external_id)).toEqual(["conv_rpc_2", "conv_rpc_1"])
      expect(page["source"]).toBe("elevenlabs")
      expect(page["account"]).toBe("work")
      expect(typeof page["cursor"]).toBe("string")
      expect(page["trust"]).toBe("untrusted")
    } finally {
      await client.close().catch(() => undefined)
      rmSync(work, { recursive: true, force: true })
    }
  }, 180_000)

  test("an untested release starts and reports untested status, whatever allowUntestedHost says", async () => {
    for (const requested of [false, true]) {
      const run = await createHost({ directory: root, version: "2.7.0", pluginId: "elevenlabs", options: { ...options, allowUntestedHost: requested } })
      try {
        expect(run.failure).toBeUndefined()
        expect(run.refusal).toBeUndefined()
        expect(run.definition?.id).toBe("elevenlabs")
        const answer = await run.call("status", {})
        expect(answer.ok).toBe(true)
        if (answer.ok) {
          expect((answer.output as { host?: unknown }).host).toEqual({
            version: "2.7.0",
            range: "2.6.7",
            tested: [],
            note: "OpenCode 2.7.0 is untested with elevenlabs; supported target 2.6.7, tested releases: none.",
          })
        }
      } finally {
        await run.close()
      }
    }
  }, 180_000)

  test("the byte-checked packed entry over the programmatic fixture proves all action pairs, files, accounting, accounts and cursors", async () => {
    await runElevenLabsFixturePackedProof({ root })
  }, 600_000)
})
