/**
 * `events_list` on the real OpenCode 2.4.1 RPC door.
 *
 * The other host tests reach `events_list` only on refusal paths, which are answered before the page is encoded. This
 * run calls it through `client.rpc.call` and requires a populated page, which is the answer the host validates against
 * the contract's `PAGE_SCHEMA` with its `pattern` keywords. On `plugin-contract` v0.4.0 that validation failed with
 * `rpc.invalid_output`; v0.4.1 attaches the Standard Schema validator to the RPC output schema, so the same page
 * answers.
 *
 * Only the vendor is faked, through a Proxy over the host context: `ctx.mcp` lists one connected server,
 * `ctx.integration.connection.active` names its credential, and `ctx.tool.list` answers the three vendor tools.
 * Everything else is the real host: the plugin's own `setup`, `register`, the RPC door and its output encoding.
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { Plugin } from "@opencode/plugin"
import { OpenCode } from "@opencode/sdk"
import { toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { waitForActivation } from "@we-the-rebel-alliance/plugin-contract/kit"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

const root = fileURLToPath(new URL("../..", import.meta.url))
const SERVER = "elevenlabs-work"
const TWO_HOURS = 2 * 3_600_000
const THREE_HOURS = 3 * 3_600_000

let work = ""
let config = ""

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), "elevenlabs-rpc-"))
  config = join(work, "config")
  mkdirSync(config, { recursive: true })
})

afterAll(() => {
  rmSync(work, { recursive: true, force: true })
})

/** The two conversations the fake `agents_list_conversations` answers, oldest first. */
const conversations = (now: number) => [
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
const vendorProxy = (context: Plugin.Context, now: number): Plugin.Context =>
  new Proxy(context, {
    get(target, property) {
      if (property === "options") return { access: "all", accounts: { work: {} } }
      if (property === "mcp") {
        return new Proxy(target.mcp, {
          get(mcp, field) {
            if (field === "list") {
              return async () => ({
                data: [{ name: SERVER, status: { status: "connected" }, integrationID: "cred-rpc" }],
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
                  id: toolAction(SERVER, "agents_list_conversations"),
                  name: "agents_list_conversations",
                  description: "agents_list_conversations on the fake ElevenLabs server",
                  input: { type: "object", additionalProperties: true },
                  execute: async () => ({ output: { conversations: conversations(now), has_more: false } }),
                },
                {
                  id: toolAction(SERVER, "agents_list"),
                  name: "agents_list",
                  description: "agents_list on the fake ElevenLabs server",
                  input: { type: "object", additionalProperties: true },
                  execute: async () => ({ output: { agents: [{ agent_id: "agent_rpc" }], has_more: false } }),
                },
                {
                  id: toolAction(SERVER, "agents_get"),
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

describe("events_list on the OpenCode 2.4.1 RPC door", () => {
  test("answers a populated page, which the host encodes against the page schema", async () => {
    const loaded = (await import(pathToFileURL(join(root, "dist", "index.js")).href)) as { readonly default: Plugin.Plugin }
    const now = Date.now()
    const plugin: Plugin.Plugin = {
      id: loaded.default.id,
      setup: (context) => loaded.default.setup(vendorProxy(context, now)),
    }
    const client = await OpenCode.create({
      plugins: [plugin],
      app: { version: "2.4.1" },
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
      await client.sessions.prompt({ sessionID: session.id, text: "activate the rpc test", delivery: "queue" }).catch(() => undefined)
      await waitForActivation({
        isActive: async () => {
          const list = (await client.plugin.list({ location })) as {
            readonly data: readonly { readonly id?: string; readonly state: { readonly status: string } }[]
          }
          return list.data.some((entry) => entry.id === "elevenlabs" && entry.state.status === "active")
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
    }
  }, 180_000)
})
