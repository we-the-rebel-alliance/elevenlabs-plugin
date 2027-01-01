/**
 * Real packed-entry OpenCode 2.6.7 host proof for the programmatic ElevenLabs synthetic fixture.
 *
 * The loaded entry is the installed tarball's `dist/index.js`, byte-checked against the repository's committed bundle.
 * Only the host's vendor-facing reads are replaced with the fixture adapter over the fixture's independent mutable
 * state: tool list, MCP server status, active sign-in and permission/tool plumbing stay the real embedded host. The
 * suite exercises all fourteen action pairs through the actual RPC door with explicit ask rejection, ask approval,
 * exact provider arguments, attempt and effect counts, replay, actual disposable local files, synthetic generation
 * accounting, agent transitions, host-local dynamic accounts, and durable conversation cursors across a restart.
 */
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { expect } from "vitest"
import { Plugin } from "@opencode/plugin"
import { OpenCode } from "@opencode/sdk"
import { accountName } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { waitForActivation } from "@we-the-rebel-alliance/plugin-contract/kit"
import type { SyntheticEffectInput } from "@we-the-rebel-alliance/plugin-contract/conformance"
import { manifest } from "../../src/manifest.ts"
import { REGIONS } from "../../src/provider/elevenlabs.ts"
import { canonicalJson, effectProblems, stateProblems } from "../conformance/fixture-checks.ts"
import {
  callElevenLabsMcp,
  createFixtureState,
  ELEVENLABS_ACTION_INPUTS,
  ELEVENLABS_ACTION_VENDOR_ARGUMENTS,
  ELEVENLABS_EXPECTED_EFFECTS,
  ELEVENLABS_FIXTURE_CREDENTIALS,
  ELEVENLABS_FIXTURE_INPUTS,
  ELEVENLABS_MCP_TOOL_NAMES,
  ELEVENLABS_SAVE_MEDIA_CONTENT,
  ELEVENLABS_SAVE_MEDIA_NAME,
  ELEVENLABS_SAVE_MEDIA_SHA256,
  ELEVENLABS_SAVE_MEDIA_URL,
  elevenLabsFixtureFetch,
  type FixtureState,
} from "../conformance/synthetic-fixture.ts"

export interface FixtureAttempt {
  readonly alias: string
  readonly tool: string
  readonly input: Record<string, unknown>
  ok: boolean
  error?: string | undefined
}

export interface FixtureBackend {
  readonly state: Record<string, unknown>
  readonly effects: SyntheticEffectInput[]
  readonly attempts: FixtureAttempt[]
  readonly fetchAttempts: string[]
  readonly fetchRequests: { readonly account: string; readonly url: string; readonly method: string; readonly headers: Readonly<Record<string, string>> }[]
  readonly unexpectedFetchAttempts: string[]
  failAfterEffect: { readonly alias?: string | undefined; readonly tool: string } | undefined
  readonly owners: {
    work: { id: string; label: string }
    personal: { id: string; label: string }
  }
  readonly servers: Map<string, unknown>
  readonly storage: Map<string, unknown>
}

export function createFixtureBackend(): FixtureBackend {
  return {
    state: createFixtureState() as unknown as Record<string, unknown>,
    effects: [],
    attempts: [],
    fetchAttempts: [],
    fetchRequests: [],
    unexpectedFetchAttempts: [],
    failAfterEffect: undefined,
    owners: {
      work: { id: "cred-work", label: "Work sign-in" },
      personal: { id: "cred-personal", label: "Personal sign-in" },
    },
    servers: new Map(),
    storage: new Map(),
  }
}

export function resetFixtureBackend(
  backend: FixtureBackend,
  options: { readonly clearStorage?: boolean; readonly resetServers?: boolean; readonly resetOwners?: boolean } = {},
): void {
  for (const key of Object.keys(backend.state)) delete backend.state[key]
  Object.assign(backend.state, createFixtureState())
  backend.effects.splice(0, backend.effects.length)
  backend.attempts.splice(0, backend.attempts.length)
  backend.fetchAttempts.splice(0, backend.fetchAttempts.length)
  backend.fetchRequests.splice(0, backend.fetchRequests.length)
  backend.unexpectedFetchAttempts.splice(0, backend.unexpectedFetchAttempts.length)
  backend.failAfterEffect = undefined
  if (options.resetOwners === true) {
    backend.owners.work = { id: "cred-work", label: "Work sign-in" }
    backend.owners.personal = { id: "cred-personal", label: "Personal sign-in" }
  }
  if (options.resetServers === true) backend.servers.clear()
  if (options.clearStorage === true) backend.storage.clear()
}

function fixtureState(backend: FixtureBackend): FixtureState {
  return backend.state as unknown as FixtureState
}

function vendorTools(backend: FixtureBackend) {
  return (["work", "personal"] as const).flatMap((alias) => {
    const server = accountName(manifest.plugin.name, alias)
    return ELEVENLABS_MCP_TOOL_NAMES.map((toolName) => ({
      id: `${server}_${toolName}`,
      name: toolName,
      description: `${toolName} on the fixture stand-in`,
      input: { type: "object", additionalProperties: true },
      execute: async (input: unknown) => {
        const args = structuredClone((input ?? {}) as Record<string, unknown>)
        const attempt: FixtureAttempt = { alias, tool: toolName, input: args, ok: false }
        backend.attempts.push(attempt)
        try {
          const answer = await callElevenLabsMcp(
            { server, account: alias, tool: toolName, arguments: args },
            {
              state: backend.state,
              account: alias,
              credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
              recordEffect: (effect) => backend.effects.push(effect),
            },
          )
          const fault = backend.failAfterEffect
          if (fault !== undefined && (fault.alias === undefined || fault.alias === alias) && fault.tool === toolName) {
            throw new Error("connection reset after dispatch")
          }
          attempt.ok = true
          return { output: answer }
        } catch (error) {
          attempt.error = error instanceof Error ? error.message : String(error)
          throw error
        }
      },
    }))
  })
}

function fixturePlugin(
  loaded: { readonly default: Plugin.Plugin },
  backend: FixtureBackend,
  options: Readonly<Record<string, unknown>>,
): Plugin.Plugin {
  return Plugin.define({
    id: loaded.default.id,
    setup: (context) => {
      const proxied = new Proxy(context, {
        get(target, property) {
          if (property === "options") return options
          if (property === "storage") {
            return {
              get: async (key: string) => {
                const held = backend.storage.get(key)
                return held === undefined ? undefined : structuredClone(held)
              },
              set: async (key: string, value: unknown) => {
                backend.storage.set(key, structuredClone(value))
              },
              delete: async (key: string) => {
                backend.storage.delete(key)
              },
            }
          }
          if (property === "mcp") {
            return new Proxy(target.mcp, {
              get(mcp, field) {
                if (field === "list") {
                  return async () => ({
                    data: [...backend.servers.keys()].map((name) => {
                      const alias = name.startsWith("elevenlabs-") ? name.slice("elevenlabs-".length) : undefined
                      const staticAlias = alias === "work" || alias === "personal" ? alias : undefined
                      return {
                        name,
                        ...(staticAlias === undefined ? {} : { integrationID: `int-${staticAlias}` }),
                        status: { status: "connected" },
                      }
                    }),
                  })
                }
                if (field === "transform") {
                  return async (callback: (editor: unknown) => void | Promise<void>) => {
                    const added = new Set<string>()
                    const editor = {
                      list: () => [...backend.servers.entries()],
                      get: (name: string) => backend.servers.get(name),
                      set: (name: string, config: unknown) => {
                        backend.servers.set(name, config)
                        added.add(name)
                      },
                      update: (name: string, update: (config: unknown) => void) => {
                        const held = backend.servers.get(name)
                        if (held !== undefined) update(held)
                      },
                      remove: (name: string) => {
                        backend.servers.delete(name)
                        added.delete(name)
                      },
                    }
                    await callback(editor)
                    return {
                      dispose: async () => {
                        for (const name of added) backend.servers.delete(name)
                      },
                    }
                  }
                }
                if (field === "reload") return async () => undefined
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
                          const alias = integrationID === "int-work" ? "work" : integrationID === "int-personal" ? "personal" : undefined
                          if (alias === undefined) return undefined
                          const owner = backend.owners[alias]
                          return { type: "credential", id: owner.id, label: owner.label, method: "oauth" }
                        }
                      }
                      const value = Reflect.get(connection, member)
                      return typeof value === "function" ? value.bind(connection) : value
                    },
                  })
                }
                if (field === "transform") return async () => ({ dispose: async () => undefined })
                if (field === "reload") return async () => undefined
                const value = Reflect.get(integration, field)
                return typeof value === "function" ? value.bind(integration) : value
              },
            })
          }
          if (property === "tool") {
            return new Proxy(target.tool, {
              get(tool, field) {
                if (field === "list") return async () => vendorTools(backend)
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
      return loaded.default.setup(proxied as never)
    },
  })
}

type Client = Omit<Awaited<ReturnType<typeof OpenCode.create>>, "plugin" | "session"> & {
  readonly plugin: Awaited<ReturnType<typeof OpenCode.create>>["plugin"]
  readonly session: Awaited<ReturnType<typeof OpenCode.create>>["session"]
}

export interface FixtureHost {
  readonly client: Client
  readonly location: { readonly directory: string }
  rpc(method: string, input: Readonly<Record<string, unknown>>, sessionID: string): Promise<RpcAnswer>
  session(rules: readonly Readonly<Record<string, unknown>>[]): Promise<string>
  close(): Promise<void>
}

export type RpcAnswer =
  | { readonly ok: true; readonly output: unknown }
  | { readonly ok: false; readonly code: string; readonly message: string }

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export interface PermissionAskRecord {
  readonly requestID: string
  readonly action: string
  readonly resources: readonly string[]
  readonly decision: "once" | "reject"
}

function answerPermissions(
  client: Client,
  sessionID: string,
  options: {
    readonly decision: "once" | "reject"
    readonly expectedAction: string
    readonly expectedResources: readonly string[]
    readonly beforeReply?: () => void
  },
): { readonly replied: () => number; readonly asks: () => readonly PermissionAskRecord[]; readonly stop: () => Promise<void> } {
  let replied = 0
  let done = false
  let failure: unknown
  const seen = new Set<string>()
  const asks: PermissionAskRecord[] = []
  const permissions = (
    client as unknown as {
      readonly permission?: {
        list(input: { readonly sessionID: string }): Promise<unknown>
        reply(input: { readonly sessionID: string; readonly requestID: string; readonly decision: string; readonly message?: string }): Promise<unknown>
      }
    }
  ).permission
  if (permissions === undefined) throw new Error("the embedded host exposes no permission API")
  const recordFailure = (error: unknown): void => {
    if (failure === undefined) failure = error
  }
  const reject = async (requestID: string, message: string): Promise<void> => {
    try {
      await permissions.reply({ sessionID, requestID, decision: "reject", message })
    } catch (error) {
      recordFailure(error)
    }
  }
  const loop = (async () => {
    while (!done) {
      let listed: unknown
      try {
        listed = await permissions.list({ sessionID })
      } catch (error) {
        recordFailure(error)
        if (!done) await sleep(5)
        continue
      }
      const rows = (Array.isArray(listed) ? listed : ((listed as { readonly data?: unknown[] } | undefined)?.data ?? [])) as readonly Record<string, unknown>[]
      for (const row of rows) {
        if (done) return
        if (typeof row["id"] !== "string" || row.id === "") {
          recordFailure(new Error(`permission ask row carries no request id: ${JSON.stringify(row)}`))
          return
        }
        if (seen.has(row.id)) continue
        seen.add(row.id)
        const action = typeof row["action"] === "string" ? row["action"] : ""
        const resources = Array.isArray(row["resources"]) ? row["resources"].map((entry) => String(entry)) : []
        if (action !== options.expectedAction) {
          recordFailure(new Error(`permission ask action ${action} is not the fresh ${options.expectedAction}`))
          await reject(row.id, "Synthetic fixture rejected an unexpected permission action.")
          return
        }
        if (resources.join("\u0000") !== options.expectedResources.join("\u0000")) {
          recordFailure(new Error(`permission ask resources ${JSON.stringify(resources)} are not the fresh scoped ${JSON.stringify(options.expectedResources)}`))
          await reject(row.id, "Synthetic fixture rejected unexpected permission resources.")
          return
        }
        const ask: PermissionAskRecord = { requestID: row.id, action, resources, decision: options.decision }
        asks.push(ask)
        try {
          options.beforeReply?.()
        } catch (error) {
          recordFailure(error)
          await reject(row.id, "Synthetic fixture rejected after its pre-dispatch check failed.")
          return
        }
        try {
          await permissions.reply({
            sessionID,
            requestID: row.id,
            decision: options.decision,
            message: options.decision === "reject" ? "Synthetic fixture decline." : "Synthetic fixture approval.",
          })
        } catch (error) {
          recordFailure(new Error(`permission reply failed: ${error instanceof Error ? error.message : String(error)}`))
          return
        }
        replied += 1
      }
      if (!done) await sleep(5)
    }
  })()
  return {
    replied: () => replied,
    asks: () => asks,
    stop: async () => {
      done = true
      let loopError: unknown
      try {
        await loop
      } catch (error) {
        loopError = error
      }
      if (failure !== undefined) throw failure
      if (loopError !== undefined) throw loopError
    },
  }
}

async function rpc(client: Client, location: { readonly directory: string }, sessionID: string, method: string, input: Readonly<Record<string, unknown>>): Promise<RpcAnswer> {
  try {
    const answer = (await client.rpc.call({ rpcID: "elevenlabs", method, input: { sessionID, input }, location })) as {
      readonly output?: unknown
      readonly error?: { readonly code?: unknown; readonly message?: unknown }
    }
    if (answer !== null && typeof answer === "object" && answer.error !== undefined) {
      const error = answer.error
      return { ok: false, code: typeof error.code === "string" ? error.code : "UNKNOWN", message: typeof error.message === "string" ? error.message : "" }
    }
    return { ok: true, output: answer?.output }
  } catch (error) {
    const held = error as { readonly _tag?: unknown; readonly type?: unknown; readonly message?: unknown; readonly data?: { readonly code?: unknown } }
    const code = typeof held?.data?.code === "string" ? held.data.code : /^([A-Z][A-Z0-9_]*):/.exec(typeof held?.message === "string" ? held.message : "")?.[1] ?? String(held?.type ?? held?._tag ?? "UNKNOWN")
    return { ok: false, code, message: typeof held?.message === "string" ? held.message : String(error) }
  }
}

async function startFixtureHost(
  loaded: { readonly default: Plugin.Plugin },
  backend: FixtureBackend,
  options: {
    readonly base: string
    readonly database: string
    readonly config: string
    readonly work: string
    readonly pluginOptions: Readonly<Record<string, unknown>>
  },
): Promise<FixtureHost> {
  const directory = join(options.base, options.work)
  mkdirSync(directory, { recursive: true })
  mkdirSync(options.config, { recursive: true })
  const client = (await OpenCode.create({
    plugins: [fixturePlugin(loaded, backend, options.pluginOptions)],
    app: { version: "2.6.7" },
    config: {
      content: JSON.stringify({
        providers: {
          lmstudio: { settings: { baseURL: "" } },
          ollama: { settings: { baseURL: "" } },
          vllm: { settings: { baseURL: "" } },
        },
      }),
      directory: options.config,
      project: false,
      claude: false,
    },
    database: { path: join(options.base, options.database) },
    models: { fetch: false },
    fs: { filewatcher: false },
    log: { level: "error", emit: () => undefined },
  })) as unknown as Client
  const location = { directory }
  const firstSession = await client.sessions.create({ agent: "build", location, permissions: [{ action: "*", resource: "*", effect: "allow" }] })
  await client.sessions.prompt({ sessionID: firstSession.id, text: "activate the elevenlabs fixture host", delivery: "queue", resume: false })
  try {
    await waitForActivation({
      isActive: async () => {
        const list = (await client.plugin.list({ location })) as {
          readonly data: readonly { readonly id?: string; readonly state?: { readonly status?: string; readonly error?: string } }[]
        }
        const state = list.data.find((entry) => entry.id === "elevenlabs")?.state
        if (state?.status === "failed") throw new Error(state.error ?? "the plugin failed to load")
        return state?.status === "active"
      },
      timeoutMs: 30_000,
    })
  } catch (error) {
    await client.close().catch(() => undefined)
    throw error
  }
  return {
    client,
    location,
    rpc: (method, input, sessionID) => rpc(client, location, sessionID, method, input),
    async session(rules) {
      const session = await client.sessions.create({ agent: "build", location, permissions: rules as never })
      return session.id
    },
    async close() {
      await client.close().catch(() => undefined)
    },
  }
}

async function withReceivePermission<T>(
  client: Client,
  sessionID: string,
  decision: "once" | "reject",
  expectedAction: string,
  expectedResources: readonly string[],
  run: () => Promise<T>,
  beforeReply?: () => void,
): Promise<{ readonly value: T; readonly replied: number; readonly asks: readonly PermissionAskRecord[] }> {
  const answerer = answerPermissions(client, sessionID, { decision, expectedAction, expectedResources, ...(beforeReply === undefined ? {} : { beforeReply }) })
  let value: T
  let runError: unknown
  let stopError: unknown
  try {
    value = await run()
  } catch (error) {
    runError = error
  } finally {
    try {
      await answerer.stop()
    } catch (error) {
      stopError = error
    }
  }
  if (runError !== undefined && stopError !== undefined) {
    throw new AggregateError([runError, stopError], `permission run failed (${runError instanceof Error ? runError.message : String(runError)}); permission handler failed (${stopError instanceof Error ? stopError.message : String(stopError)})`)
  }
  if (runError !== undefined) throw runError
  if (stopError !== undefined) throw stopError
  return { value: value!, replied: answerer.replied(), asks: answerer.asks() }
}

async function withFixtureFetch<T>(backend: FixtureBackend, account: "work" | "personal", run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    if (url !== ELEVENLABS_SAVE_MEDIA_URL) {
      backend.unexpectedFetchAttempts.push(url)
      throw new Error(`UNAVAILABLE: unexpected fixture fetch blocked: ${url}`)
    }
    backend.fetchAttempts.push(url)
    const method = init?.method ?? (input instanceof Request ? input.method : "GET")
    const headers: Record<string, string> = {}
    if (input instanceof Request) {
      input.headers.forEach((value, key) => {
        headers[key] = value
      })
    }
    if (init?.headers !== undefined) {
      new Headers(init.headers).forEach((value, key) => {
        headers[key] = value
      })
    }
    backend.fetchRequests.push({ account, url, method, headers })
    const answer = elevenLabsFixtureFetch(
      { url, method, headers, body: "", json: undefined },
      {
        state: backend.state,
        account,
        credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
        recordEffect: (effect) => backend.effects.push(effect),
      },
    )
    const fault = backend.failAfterEffect
    if (fault !== undefined && (fault.alias === undefined || fault.alias === account) && fault.tool === "save_media") {
      throw new Error("connection reset after dispatch")
    }
    return new Response(answer.body as string, { status: answer.status ?? 200, headers: answer.headers ?? {} })
  }) as typeof fetch
  try {
    return await run()
  } finally {
    globalThis.fetch = original
  }
}

function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex")
}

function savedOutputPath(output: unknown): string | undefined {
  const found = (value: unknown): string | undefined => {
    if (typeof value === "string" && value.endsWith(ELEVENLABS_SAVE_MEDIA_NAME) && value.includes("/")) return value
    if (Array.isArray(value)) {
      for (const item of value) {
        const path = found(item)
        if (path !== undefined) return path
      }
    }
    if (typeof value === "object" && value !== null) {
      for (const item of Object.values(value)) {
        const path = found(item)
        if (path !== undefined) return path
      }
    }
    return undefined
  }
  return found(output)
}

function planIdOf(answer: RpcAnswer): string {
  if (!answer.ok) throw new Error(`expected a planId, got ${answer.code}: ${answer.message}`)
  const value = answer.output as { readonly planId?: unknown }
  if (typeof value.planId !== "string" || value.planId === "") throw new Error(`the plan answered no planId: ${JSON.stringify(answer.output)}`)
  return value.planId
}

function rowsOf(answer: RpcAnswer): readonly Record<string, unknown>[] {
  if (!answer.ok) throw new Error(`readback failed: ${answer.code}: ${answer.message}`)
  return ((answer.output as { readonly data?: { readonly rows?: readonly Record<string, unknown>[] } }).data?.rows ?? [])
}

export interface FixtureProofInputs {
  readonly root: string
}

function packAndExtractEntry(root: string): { readonly entryPath: string; readonly stage: string } {
  const stage = mkdtempSync(join(tmpdir(), "elevenlabs-fixture-pack-"))
  const packed = spawnSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", stage], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, npm_config_update_notifier: "false", npm_config_offline: "true" },
  })
  if (packed.error) throw packed.error
  if (packed.status !== 0) throw new Error(`npm pack failed (${packed.status}):\n${packed.stderr}\n${packed.stdout}`)
  const parsed = JSON.parse(packed.stdout) as readonly { readonly filename?: unknown }[]
  const filename = parsed[0]?.filename
  if (typeof filename !== "string") throw new Error("npm pack answered no tarball")
  const extracted = spawnSync("tar", ["-xzf", join(stage, filename), "-C", stage], { encoding: "utf8" })
  if (extracted.error) throw extracted.error
  if (extracted.status !== 0) throw new Error(`tar failed (${extracted.status}): ${extracted.stderr}`)
  symlinkSync(join(root, "node_modules"), join(stage, "node_modules"), "dir")
  return { entryPath: join(stage, "package", "dist", "index.js"), stage }
}

function treeOf(root: string): string[] {
  if (!existsSync(root)) return []
  const entries: string[] = []
  const walk = (directory: string, prefix: string): void => {
    for (const name of readdirSync(directory).sort()) {
      const path = join(directory, name)
      const relative = prefix === "" ? name : `${prefix}/${name}`
      entries.push(relative)
      if (statSync(path).isDirectory()) walk(path, relative)
    }
  }
  walk(root, "")
  return entries
}

function expectedAskResources(method: string, account = "work"): string[] {
  const operations = manifest.methods[method]?.operations ?? []
  return operations.length === 0 ? [`${account}:*`] : operations.map((operation) => `${account}:${operation}`)
}

function expectedPreviewOutput(actionId: string, mediaRoot: string): Record<string, unknown> {
  const input = ELEVENLABS_ACTION_INPUTS[actionId]!
  const prompt = String(input["prompt"])
  switch (actionId) {
    case "elevenlabs.media.save":
      return { root: mediaRoot, url: ELEVENLABS_SAVE_MEDIA_URL, name: "fixture", overwrite: false }
    case "elevenlabs.speech-generate":
      return { kind: "speech", account: "work", prompt, model: "eleven_v4", generations: 2, voice: "voice_announcer" }
    case "elevenlabs.image-generate":
      return { kind: "image", account: "work", prompt, model: "gpt-image-2", generations: 1 }
    case "elevenlabs.video-generate":
      return { kind: "video", account: "work", prompt, model: "bytedance-seedance-v2.5", generations: 1 }
    case "elevenlabs.agent-create":
      return { account: "work", prompt, language: "en", name: "Migration desk", first_message: "Hello, how can I help with the migration?", voice: "voice_custom", tags: ["migration", "support"] }
    case "elevenlabs.ticket-comment":
      return { account: "work", issue: "ticket_1", comment: String(input["comment"]) }
    case "elevenlabs.kb-attach":
      return { account: "work", agent: "agent_1", branch: "main", document: "doc_handover", name: "Handover guide" }
    case "elevenlabs.batch-call-cancel":
      return { account: "work", batch: "batch_1" }
    case "elevenlabs.agent-update":
      return { account: "work", agent: "agent_1", name: "Support triage v2", tags: ["support"] }
    case "elevenlabs.transcribe":
      return { account: "work", kind: "transcription", model: "scribe_v3" }
    case "elevenlabs.image-edit":
      return { account: "work", kind: "image-edit", prompt, model: "gpt-image-2", generations: 2 }
    case "elevenlabs.voice-design":
      return { account: "work", voice_description: String(input["voice_description"]), text: String(input["text"]), language: "en" }
    case "elevenlabs.voice-save":
      return { account: "work", generated_voice: "voice_generated_1", name: "Narrator calm", description: String(input["description"]) }
    case "elevenlabs.agent-test-run":
      return { account: "work", agent: "agent_1", tests: ["test_1", "test_2"] }
    default:
      throw new Error(`no expected preview output for ${actionId}`)
  }
}

function expectedPreviewCost(actionId: string): unknown {
  switch (actionId) {
    case "elevenlabs.media.save":
      return undefined
    case "elevenlabs.speech-generate":
      return { kind: "unknown", unit: "credits", note: "Generating 2 takes of speech spends ElevenLabs credits; the USD price is unknown." }
    case "elevenlabs.image-generate":
      return { kind: "unknown", unit: "credits", note: "Generating 1 take of image spends ElevenLabs credits; the USD price is unknown." }
    case "elevenlabs.video-generate":
      return { kind: "unknown", unit: "credits", note: "Generating 1 take of video spends ElevenLabs credits; the USD price is unknown." }
    case "elevenlabs.transcribe":
      return { kind: "unknown", unit: "credits", note: "Transcribing audio with scribe_v3 spends ElevenLabs credits; the USD price is unknown." }
    case "elevenlabs.image-edit":
      return { kind: "unknown", unit: "credits", note: "Editing an image spends ElevenLabs credits; the USD price is unknown." }
    case "elevenlabs.voice-design":
      return { kind: "unknown", unit: "credits", note: "Designing a voice spends ElevenLabs credits; the USD price is unknown." }
    case "elevenlabs.agent-test-run":
      return { kind: "unknown", unit: "credits", note: "Running 2 tests against agent agent_1 spends ElevenLabs credits; the USD price is unknown." }
    case "elevenlabs.agent-create":
      return "Creating an agent is free; talking to it spends credits."
    case "elevenlabs.ticket-comment":
      return "Commenting is free; ElevenLabs' own rate limits apply."
    case "elevenlabs.kb-attach":
      return "Attaching a document is free; indexing may take a minute."
    case "elevenlabs.batch-call-cancel":
      return "Cancelling is free, and it stops the credits the remaining calls would have spent."
    case "elevenlabs.agent-update":
      return "Updating an agent is free; calls and tests still spend credits."
    case "elevenlabs.voice-save":
      return "Saving a designed voice is free; designing or using voices may spend credits."
    default:
      throw new Error(`no expected preview cost for ${actionId}`)
  }
}

function expectedPreviewReaches(actionId: string): readonly { readonly id: string; readonly label: string }[] | undefined {
  if (actionId === "elevenlabs.ticket-comment") {
    return [{ id: "elevenlabs:ticket:ticket_1", label: "the triage ticket ticket_1 and everyone watching it" }]
  }
  return undefined
}

function previewChange(sentence: string): string {
  const oneLine = sentence.replace(/\s+/g, " ").trim()
  return oneLine.length <= 500 ? oneLine : `${oneLine.slice(0, 497)}...`
}

function expectedPreviewChanges(actionId: string, mediaRoot: string): readonly string[] {
  const input = ELEVENLABS_ACTION_INPUTS[actionId]!
  const prompt = String(input["prompt"])
  switch (actionId) {
    case "elevenlabs.media.save":
      return [previewChange(`Write ${join(mediaRoot, "fixture")}. The extension follows the file's type.`)]
    case "elevenlabs.speech-generate": {
      const voice = String(input["voice_id"])
      return [
        previewChange(`Generate 2 takes of speech with eleven_v4 in the voice ${voice}, from: ${prompt}`),
        previewChange("Nothing has been generated, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
        previewChange("Generating 2 takes of speech spends ElevenLabs credits. This preview does not call the provider's estimate_only path, because that path can create a flow and a node; the USD price is unknown and credits are never converted to dollars. The commit runs after confirmation."),
      ]
    }
    case "elevenlabs.image-generate":
      return [
        previewChange(`Generate 1 take of image with gpt-image-2, from: ${prompt}`),
        previewChange("Nothing has been generated, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
        previewChange("Generating 1 take of image spends ElevenLabs credits. This preview does not call the provider's estimate_only path, because that path can create a flow and a node; the USD price is unknown and credits are never converted to dollars. The commit runs after confirmation."),
      ]
    case "elevenlabs.video-generate":
      return [
        previewChange(`Generate 1 take of video with bytedance-seedance-v2.5, from: ${prompt}`),
        previewChange("Nothing has been generated, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
        previewChange("Generating 1 take of video spends ElevenLabs credits. This preview does not call the provider's estimate_only path, because that path can create a flow and a node; the USD price is unknown and credits are never converted to dollars. The commit runs after confirmation."),
      ]
    case "elevenlabs.agent-create": {
      const firstMessage = String(input["first_message"])
      const voice = String(input["voice_id"])
      const tags = (input["tags"] as readonly string[]).join(", ")
      return [
        previewChange(`Create a new agent named "Migration desk", speaking en in the voice ${voice}, from a prompt of ${prompt.length} characters.`),
        previewChange(`It opens with: ${firstMessage}`),
        previewChange("The agent joins the workspace and can be edited, tested or deleted afterwards."),
      ].concat(tags === "" ? [] : [])
    }
    case "elevenlabs.ticket-comment": {
      const comment = String(input["comment"])
      return [
        previewChange(`Append a comment of ${comment.length} characters to the triage ticket ticket_1, as the signed-in workspace.`),
        previewChange(`The comment reads: ${comment}`),
      ]
    }
    case "elevenlabs.kb-attach":
      return [
        previewChange('Attach the knowledge base document doc_handover to the agent agent_1 on the branch main, where the agent sees it as "Handover guide".'),
        previewChange("The branch is main, so the live agent reads the document as soon as the draft is published."),
      ]
    case "elevenlabs.batch-call-cancel":
      return [
        previewChange("Cancel the batch call batch_1."),
        previewChange("Calls in the batch that have not started are not placed, and the calls already made stand."),
      ]
    case "elevenlabs.agent-update":
      return [
        previewChange("Update the live agent for agent agent_1."),
        previewChange('The agent\'s name becomes "Support triage v2".'),
        previewChange("The agent's tags become: support."),
        previewChange("The live agent uses the change as soon as the update runs."),
      ]
    case "elevenlabs.transcribe":
      return [
        previewChange("Transcribe audio with scribe_v3 on a new Flow."),
        previewChange("Nothing has been transcribed, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
        previewChange("Running the transcription spends ElevenLabs credits. The USD price is unknown and credits are never converted to dollars. The commit runs after confirmation."),
      ]
    case "elevenlabs.image-edit":
      return [
        previewChange(`Edit an image with gpt-image-2 for 2 takes of image editing, from: ${prompt}`),
        previewChange("Nothing has been edited, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
        previewChange("Editing the image spends ElevenLabs credits for 2 takes of image editing. The USD price is unknown and credits are never converted to dollars. The commit runs after confirmation."),
      ]
    case "elevenlabs.voice-design": {
      const description = String(input["voice_description"])
      const text = String(input["text"])
      const language = String(input["language"])
      return [
        previewChange(`Design a voice from: ${description}`),
        previewChange(`Have it read, in ${language}: ${text}`),
        previewChange("Nothing has been designed, charged or written yet; this preview calls no provider tool and runs the confirmed tool once after confirmation."),
        previewChange("Designing a voice spends ElevenLabs credits. The USD price is unknown and credits are never converted to dollars."),
      ]
    }
    case "elevenlabs.voice-save": {
      const description = String(input["description"])
      return [
        previewChange('Save the designed voice voice_generated_1 as "Narrator calm".'),
        previewChange(`Its description reads: ${description}`),
        previewChange("The saved voice joins the workspace and can be used by agents or speech generation."),
      ]
    }
    case "elevenlabs.agent-test-run":
      return [
        previewChange("Run 2 tests against agent agent_1: test_1, test_2."),
        previewChange("Nothing has run, charged or written yet; this preview calls no provider tool and runs the confirmed tool once after confirmation."),
        previewChange("Running 2 tests spends ElevenLabs credits. The USD price is unknown and credits are never converted to dollars."),
      ]
    default:
      throw new Error(`no expected preview changes for ${actionId}`)
  }
}

function expectedPreviewPlan(actionId: string, mediaRoot: string): Record<string, unknown> {
  const reaches = expectedPreviewReaches(actionId)
  return {
    method: manifest.actions.find((entry) => entry.id === actionId)!.commit,
    output: expectedPreviewOutput(actionId, mediaRoot),
    changes: expectedPreviewChanges(actionId, mediaRoot),
    cost: expectedPreviewCost(actionId),
    ...(reaches === undefined ? {} : { reaches }),
    trust: "untrusted",
  }
}

function expectedCommitAnswer(actionId: string, mediaRoot: string): unknown {
  if (actionId === "elevenlabs.media.save") {
    return {
      path: join(mediaRoot, ELEVENLABS_SAVE_MEDIA_NAME),
      bytes: Buffer.byteLength(ELEVENLABS_SAVE_MEDIA_CONTENT),
      sha256: createHash("sha256").update(ELEVENLABS_SAVE_MEDIA_CONTENT).digest("hex"),
      mime: "audio/mpeg",
    }
  }
  const action = manifest.actions.find((entry) => entry.id === actionId)
  if (action === undefined) throw new Error(`unknown action ${actionId}`)
  const expected = ELEVENLABS_EXPECTED_EFFECTS[action.commit]
  if (expected === undefined) throw new Error(`no expected effect for ${action.id}`)
  const after = expected.state.after as Record<string, unknown> | undefined
  if (after === undefined) throw new Error(`no after state for ${action.id}`)
  switch (actionId) {
    case "elevenlabs.speech-generate":
    case "elevenlabs.image-generate":
    case "elevenlabs.video-generate":
    case "elevenlabs.transcribe":
    case "elevenlabs.image-edit": {
      const links = (after["links"] as readonly { readonly generation_id: string; readonly kind: string; readonly download_url: string }[]).map((link) => ({ id: link.generation_id, kind: link.kind, url: link.download_url }))
      return {
        account: "work",
        kind: after["kind"],
        flow: after["flow_id"],
        session_ids: after["session_ids"],
        started: after["takes"],
        failed: 0,
        links,
      }
    }
    case "elevenlabs.agent-create":
      return { account: "work", agent: after["agent_id"], name: after["name"], language: after["language"] }
    case "elevenlabs.ticket-comment":
      return { account: "work", issue: "ticket_1", commented: true }
    case "elevenlabs.kb-attach":
      return { account: "work", agent: "agent_1", branch: "main", document: "doc_handover", attached: true }
    case "elevenlabs.batch-call-cancel":
      return { account: "work", batch: "batch_1", cancelled: true }
    case "elevenlabs.agent-update":
      return { account: "work", agent: "agent_1", branch: null, name: "Support triage v2", tags: ["support"], updated: true }
    case "elevenlabs.voice-design":
      return { account: "work", voice_description: after["voice_description"], language: after["language"], generated_voice_ids: [after["generated_voice_id"]] }
    case "elevenlabs.voice-save":
      return { account: "work", voice: after["voice_id"], name: after["name"], saved: true }
    case "elevenlabs.agent-test-run":
      return { account: "work", agent: after["agent_id"], tests: after["tests"], run_ids: [after["run_id"]], started: true }
    default:
      throw new Error(`no expected commit answer for ${actionId}`)
  }
}

function expectedCommitEnvelope(actionId: string, mediaRoot: string): { readonly output: unknown; readonly trust: string } {
  return { output: expectedCommitAnswer(actionId, mediaRoot), trust: "untrusted" }
}

function expectSingleAsk(
  result: { readonly replied: number; readonly asks: readonly PermissionAskRecord[] },
  expectedAction: string,
  expectedResources: readonly string[],
  decision: "once" | "reject",
): void {
  expect(result.replied).toBe(1)
  expect(result.asks).toHaveLength(1)
  expect(result.asks[0]).toMatchObject({ action: expectedAction, resources: expectedResources, decision })
}

/** Run the complete packed-entry fixture proof, asserting every requested property. */
export async function runElevenLabsFixturePackedProof(inputs: FixtureProofInputs): Promise<void> {
  const packed = packAndExtractEntry(inputs.root)
  const proofWork = mkdtempSync(join(tmpdir(), "elevenlabs-fixture-proof-"))
  const entryPath = packed.entryPath
  try {
  expect(existsSync(entryPath), "the packed entry exists").toBe(true)
  expect(sha256(readFileSync(entryPath)), "packed entry bytes match the repository bundle").toBe(sha256(readFileSync(join(inputs.root, "dist", "index.js"))))
  const loaded = (await import(pathToFileURL(entryPath).href)) as { readonly default: Plugin.Plugin }
  const backend = createFixtureBackend()
  const base = join(proofWork, "fixture-host")
  mkdirSync(base, { recursive: true })
  const mediaRoot = join(base, "media")
  const config = join(base, "config")
  const previousDataHome = process.env["XDG_DATA_HOME"]
  process.env["XDG_DATA_HOME"] = join(base, "data-home")
  const pluginOptions = {
    access: "all",
    accounts: { work: { region: "eu" }, personal: { region: "global" } },
    mediaRoot,
  }
  const host = async (label: string) =>
    startFixtureHost(loaded, backend, {
      base,
      database: `fixture-${label}.db`,
      config,
      work: `work-${label}`,
      pluginOptions,
    })
  try {
    // Every action pair: undeclared input, effect-free preview with its complete independent output, changes and
    // cost, explicit declined ask with zero pre-dispatch work, approved ask with exact request and outcome, replay
    // with no second attempt, and the full disposable media tree.
    resetFixtureBackend(backend, { clearStorage: true, resetServers: true, resetOwners: true })
    rmSync(mediaRoot, { recursive: true, force: true })
    const actionsHost = await host("actions")
    try {
      const allowed = await actionsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      expect(manifest.actions).toHaveLength(14)
      for (const action of manifest.actions) {
        resetFixtureBackend(backend)
        rmSync(mediaRoot, { recursive: true, force: true })
        const actionInput = ELEVENLABS_ACTION_INPUTS[action.id]
        expect(actionInput, action.id).toBeDefined()
        if (actionInput === undefined) continue
        const expected = ELEVENLABS_EXPECTED_EFFECTS[action.commit]
        expect(expected, action.id).toBeDefined()
        if (expected === undefined) continue
        const before = structuredClone(fixtureState(backend))
        expect(treeOf(mediaRoot), `${action.id} initial media tree`).toEqual([])

        const invalid = await actionsHost.rpc(action.preview, { account: "work", ...actionInput, __undeclared_argument: "sentinel" }, allowed)
        expect(invalid.ok, `${action.id} undeclared preview argument`).toBe(false)
        expect(backend.effects, `${action.id} invalid preview effects`).toEqual([])
        expect(backend.attempts, `${action.id} invalid preview attempts`).toEqual([])
        expect(backend.fetchAttempts, `${action.id} invalid preview fetch attempts`).toEqual([])
        expect(canonicalJson(backend.state), `${action.id} invalid preview state`).toBe(canonicalJson(before))
        expect(treeOf(mediaRoot), `${action.id} invalid preview media tree`).toEqual([])

        const preview = await actionsHost.rpc(action.preview, { account: "work", ...actionInput }, allowed)
        expect(preview.ok, `${action.id} preview: ${preview.ok ? "" : preview.message}`).toBe(true)
        if (!preview.ok) throw new Error(`${action.id} preview failed: ${preview.code}: ${preview.message}`)
        const previewRecord = preview.output
        expect(previewRecord, `${action.id} preview shape`).toBeTypeOf("object")
        expect(previewRecord, `${action.id} preview shape`).not.toBeNull()
        const previewObject = previewRecord as Record<string, unknown>
        expect(typeof previewObject["planId"], `${action.id} preview planId`).toBe("string")
        expect(previewObject["planId"], `${action.id} preview planId`).not.toBe("")
        const { planId: _heldPlanId, ...previewFields } = previewObject
        expect(previewFields, `${action.id} complete preview`).toEqual(expectedPreviewPlan(action.id, mediaRoot))
        expect(backend.effects, `${action.id} preview effects`).toEqual([])
        expect(backend.attempts, `${action.id} preview attempts`).toEqual([])
        expect(backend.fetchAttempts, `${action.id} preview fetch attempts`).toEqual([])
        expect(backend.fetchRequests, `${action.id} preview fetch requests`).toEqual([])
        expect(canonicalJson(backend.state), `${action.id} preview state`).toBe(canonicalJson(before))
        expect(treeOf(mediaRoot), `${action.id} preview media tree`).toEqual([])
        const planId = planIdOf(preview)

        const askRules = [
          { action: "*", resource: "*", effect: "allow" },
          { action: `elevenlabs.${action.commit}`, resource: "*", effect: "ask" },
        ]
        const askSession = await actionsHost.session(askRules)
        const expectedActionAsk = `elevenlabs.${action.commit}`
        const expectedActionResources = expectedAskResources(action.commit)
        const zeroPreDispatch = (): void => {
          expect(backend.effects, `${action.id} pre-reply effects`).toEqual([])
          expect(backend.attempts, `${action.id} pre-reply attempts`).toEqual([])
          expect(backend.fetchAttempts, `${action.id} pre-reply fetch attempts`).toEqual([])
          expect(backend.fetchRequests, `${action.id} pre-reply fetch requests`).toEqual([])
          expect(canonicalJson(backend.state), `${action.id} pre-reply state`).toBe(canonicalJson(before))
          expect(treeOf(mediaRoot), `${action.id} pre-reply media tree`).toEqual([])
        }
        const declined = await withReceivePermission(actionsHost.client, askSession, "reject", expectedActionAsk, expectedActionResources, () =>
          actionsHost.rpc(action.commit, { planId }, askSession),
          zeroPreDispatch,
        )
        expectSingleAsk(declined, expectedActionAsk, expectedActionResources, "reject")
        expect(declined.value.ok, `${action.id} declined commit`).toBe(false)
        if (!declined.value.ok) expect(declined.value.code, `${action.id} declined code`).toBe("PERMISSION_DENIED")
        expect(backend.effects, `${action.id} declined effects`).toEqual([])
        expect(backend.attempts, `${action.id} declined provider attempts`).toEqual([])
        expect(backend.fetchAttempts, `${action.id} declined fetch attempts`).toEqual([])
        expect(canonicalJson(backend.state), `${action.id} declined state`).toBe(canonicalJson(before))
        expect(treeOf(mediaRoot), `${action.id} declined media tree`).toEqual([])

        const approved = await withFixtureFetch(backend, "work", () =>
          withReceivePermission(actionsHost.client, askSession, "once", expectedActionAsk, expectedActionResources, () =>
            actionsHost.rpc(action.commit, { planId }, askSession),
            zeroPreDispatch,
          ),
        )
        expectSingleAsk(approved, expectedActionAsk, expectedActionResources, "once")
        const approvedValue = approved.value
        expect(approvedValue.ok, `${action.id} approved commit: ${approvedValue.ok ? "" : approvedValue.message}`).toBe(true)
        if (!approvedValue.ok) throw new Error(`${action.id} approved commit failed: ${approvedValue.code}: ${approvedValue.message}`)
        expect(approvedValue.output, `${action.id} complete commit outcome`).toEqual(expectedCommitEnvelope(action.id, mediaRoot))
        expect(backend.effects, `${action.id} approved effects`).toHaveLength(1)
        expect(backend.effects[0], `${action.id} approved effect identity`).toMatchObject({
          operation: expected.operation,
          account: "work",
          target: expected.target,
        })
        expect(effectProblems(backend.effects, before, fixtureState(backend), expected), `${action.id} effect proof`).toEqual([])
        expect(stateProblems(before, fixtureState(backend), expected), `${action.id} state proof`).toEqual([])
        expect(canonicalJson(fixtureState(backend).accounts.personal), `${action.id} personal isolation`).toBe(canonicalJson(before.accounts.personal))
        if (action.id === "elevenlabs.media.save") {
          expect(backend.attempts, `${action.id} approved provider attempts`).toEqual([])
          expect(backend.fetchAttempts, `${action.id} approved fetch attempt`).toEqual([ELEVENLABS_SAVE_MEDIA_URL])
          expect(backend.fetchRequests, `${action.id} approved fetch request`).toEqual([
            { account: "work", url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: { accept: "*/*" } },
          ])
          expect(treeOf(mediaRoot), `${action.id} approved media tree`).toEqual([ELEVENLABS_SAVE_MEDIA_NAME])
          const filePath = join(mediaRoot, ELEVENLABS_SAVE_MEDIA_NAME)
          expect(readFileSync(filePath, "utf8"), "save_media wrote the file").toBe(ELEVENLABS_SAVE_MEDIA_CONTENT)
          expect(sha256(readFileSync(filePath)), "save_media wrote the exact bytes").toBe(ELEVENLABS_SAVE_MEDIA_SHA256)
          expect(savedOutputPath(approvedValue.output), "save_media answered the written path").toBe(filePath)
        } else {
          expect(backend.attempts, `${action.id} approved provider attempts`).toHaveLength(1)
          expect(backend.attempts[0]).toMatchObject({
            alias: "work",
            tool: expected.operation.slice("elevenlabs.".length),
            input: ELEVENLABS_ACTION_VENDOR_ARGUMENTS[action.id],
            ok: true,
          })
          expect(backend.fetchAttempts, `${action.id} approved fetch attempts`).toEqual([])
          expect(backend.fetchRequests, `${action.id} approved fetch requests`).toEqual([])
          expect(treeOf(mediaRoot), `${action.id} approved media tree`).toEqual([])
        }
        const afterApproved = structuredClone(fixtureState(backend))
        const approvedEffects = backend.effects.length
        const approvedAttempts = backend.attempts.length
        const approvedFetches = backend.fetchAttempts.length
        const approvedRequests = backend.fetchRequests.length
        const replay = await withFixtureFetch(backend, "work", () => actionsHost.rpc(action.commit, { planId }, allowed))
        expect(replay.ok, `${action.id} replay`).toBe(true)
        if (replay.ok) expect(replay.output, `${action.id} replay answer`).toEqual(approvedValue.output)
        expect(canonicalJson(fixtureState(backend)), `${action.id} replay state`).toBe(canonicalJson(afterApproved))
        expect(backend.effects, `${action.id} replay effects`).toHaveLength(approvedEffects)
        expect(backend.attempts, `${action.id} replay attempts`).toHaveLength(approvedAttempts)
        expect(backend.fetchAttempts, `${action.id} replay fetch attempts`).toHaveLength(approvedFetches)
        expect(backend.fetchRequests, `${action.id} replay fetch requests`).toHaveLength(approvedRequests)
        expect(treeOf(mediaRoot), `${action.id} replay media tree`).toEqual(action.id === "elevenlabs.media.save" ? [ELEVENLABS_SAVE_MEDIA_NAME] : [])
        if (action.id === "elevenlabs.media.save") {
          expect(readFileSync(join(mediaRoot, ELEVENLABS_SAVE_MEDIA_NAME), "utf8")).toBe(ELEVENLABS_SAVE_MEDIA_CONTENT)
        }
        if (action.id === "elevenlabs.agent-create" || action.id === "elevenlabs.agent-update") {
          const readback = await actionsHost.rpc("agents_read", { account: "work", source: "elevenlabs" }, allowed)
          const rows = rowsOf(readback)
          const wantedId = action.id === "elevenlabs.agent-create" ? "agent_3" : "agent_1"
          const wantedName = action.id === "elevenlabs.agent-create" ? "Migration desk" : "Support triage v2"
          expect(rows.some((row) => row["id"] === wantedId && row["name"] === wantedName), `${action.id} agent readback`).toBe(true)
        }
      }

      // The fetch wrapper fails closed on any unexpected URL, never falling back to the real fetch, and attributes a
      // personal save's download to the personal profile rather than the static work profile.
      resetFixtureBackend(backend)
      rmSync(mediaRoot, { recursive: true, force: true })
      const beforeUnexpected = structuredClone(fixtureState(backend))
      await withFixtureFetch(backend, "work", async () => {
        await expect(fetch("https://unexpected.example.test/never-real")).rejects.toThrow(/unexpected fixture fetch blocked/)
      })
      expect(backend.unexpectedFetchAttempts).toEqual(["https://unexpected.example.test/never-real"])
      expect(backend.fetchAttempts).toEqual([])
      expect(backend.fetchRequests).toEqual([])
      expect(backend.effects).toEqual([])
      expect(canonicalJson(backend.state), "unexpected fetch state").toBe(canonicalJson(beforeUnexpected))
      expect(treeOf(mediaRoot), "unexpected fetch media tree").toEqual([])

      resetFixtureBackend(backend)
      rmSync(mediaRoot, { recursive: true, force: true })
      const personalPreview = await actionsHost.rpc("plan_save_media", { account: "personal", ...ELEVENLABS_ACTION_INPUTS["elevenlabs.media.save"] }, allowed)
      expect(personalPreview.ok, `personal save preview: ${personalPreview.ok ? "" : personalPreview.message}`).toBe(true)
      const personalPlanId = planIdOf(personalPreview)
      const personalCommit = await withFixtureFetch(backend, "personal", () => actionsHost.rpc("save_media", { planId: personalPlanId }, allowed))
      expect(personalCommit.ok, `personal save commit: ${personalCommit.ok ? "" : personalCommit.message}`).toBe(true)
      if (!personalCommit.ok) throw new Error("personal save commit failed")
      expect(personalCommit.output).toEqual(expectedCommitEnvelope("elevenlabs.media.save", mediaRoot))
      expect(backend.fetchRequests).toEqual([
        { account: "personal", url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: { accept: "*/*" } },
      ])
      expect(backend.attempts).toEqual([])
      expect(backend.effects).toEqual([
        {
          operation: "elevenlabs.media.save",
          account: "personal",
          target: ELEVENLABS_SAVE_MEDIA_NAME,
          detail: {
            url: ELEVENLABS_SAVE_MEDIA_URL,
            bytes: Buffer.byteLength(ELEVENLABS_SAVE_MEDIA_CONTENT),
            sha256: ELEVENLABS_SAVE_MEDIA_SHA256,
          },
        },
      ])
      expect(fixtureState(backend).accounts.personal.downloads).toMatchObject({
        [ELEVENLABS_SAVE_MEDIA_NAME]: { url: ELEVENLABS_SAVE_MEDIA_URL, name: ELEVENLABS_SAVE_MEDIA_NAME },
      })
      expect(fixtureState(backend).accounts.work.downloads).toEqual({})
      expect(treeOf(mediaRoot)).toEqual([ELEVENLABS_SAVE_MEDIA_NAME])
    } finally {
      await actionsHost.close()
    }

    // Post-dispatch uncertainty: one dispatched effect, one attempt, an UNAVAILABLE answer that does not claim the
    // outcome, the plan spent, a replay refused as PLAN_USED, and no retry or second effect.
    resetFixtureBackend(backend)
    rmSync(mediaRoot, { recursive: true, force: true })
    const uncertaintyHost = await host("uncertainty")
    try {
      const allowed = await uncertaintyHost.session([{ action: "*", resource: "*", effect: "allow" }])
      for (const action of manifest.actions) {
        resetFixtureBackend(backend)
        rmSync(mediaRoot, { recursive: true, force: true })
        const actionInput = ELEVENLABS_ACTION_INPUTS[action.id]!
        const expected = ELEVENLABS_EXPECTED_EFFECTS[action.commit]!
        const before = structuredClone(fixtureState(backend))
        const preview = await uncertaintyHost.rpc(action.preview, { account: "work", ...actionInput }, allowed)
        expect(preview.ok, `${action.id} uncertainty preview`).toBe(true)
        const planId = planIdOf(preview)
        backend.failAfterEffect = {
          alias: "work",
          tool: action.commit === "save_media" ? "save_media" : expected.operation.slice("elevenlabs.".length),
        }
        const failed = await withFixtureFetch(backend, "work", () => uncertaintyHost.rpc(action.commit, { planId }, allowed))
        expect(failed.ok, `${action.id} uncertain commit should fail`).toBe(false)
        if (!failed.ok) {
          expect(failed.code, `${action.id} uncertain code`).toBe("UNAVAILABLE")
          expect(failed.message, `${action.id} uncertain message`).toMatch(/did not confirm|outcome could not be confirmed|outcome is unknown|may have taken effect|may have started|failed after dispatch/i)
        }
        expect(backend.effects, `${action.id} uncertain effects`).toHaveLength(1)
        expect(effectProblems(backend.effects, before, fixtureState(backend), expected), `${action.id} uncertain effect proof`).toEqual([])
        expect(stateProblems(before, fixtureState(backend), expected), `${action.id} uncertain state proof`).toEqual([])
        if (action.id === "elevenlabs.media.save") {
          expect(backend.attempts, `${action.id} uncertain provider attempts`).toEqual([])
          expect(backend.fetchAttempts, `${action.id} uncertain fetch attempts`).toEqual([ELEVENLABS_SAVE_MEDIA_URL])
          expect(treeOf(mediaRoot), `${action.id} uncertain media tree`).toEqual([])
        } else {
          expect(backend.attempts, `${action.id} uncertain provider attempts`).toHaveLength(1)
          expect(backend.attempts[0]).toMatchObject({ alias: "work", ok: false })
          expect(backend.attempts[0]?.error, `${action.id} uncertain attempt error`).toMatch(/connection reset after dispatch/)
          expect(backend.fetchAttempts, `${action.id} uncertain fetch attempts`).toEqual([])
        }
        const afterFailed = structuredClone(fixtureState(backend))
        const effectCount = backend.effects.length
        const attemptCount = backend.attempts.length
        const fetchCount = backend.fetchAttempts.length
        const replay = await withFixtureFetch(backend, "work", () => uncertaintyHost.rpc(action.commit, { planId }, allowed))
        expect(replay, `${action.id} uncertain replay`).toMatchObject({ ok: false, code: "PLAN_USED" })
        expect(canonicalJson(fixtureState(backend)), `${action.id} replay after uncertainty state`).toBe(canonicalJson(afterFailed))
        expect(backend.effects, `${action.id} replay after uncertainty effects`).toHaveLength(effectCount)
        expect(backend.attempts, `${action.id} replay after uncertainty attempts`).toHaveLength(attemptCount)
        expect(backend.fetchAttempts, `${action.id} replay after uncertainty fetches`).toHaveLength(fetchCount)
        expect(treeOf(mediaRoot), `${action.id} replay after uncertainty media tree`).toEqual([])
      }
      expect(backend.state).toBeDefined()
    } finally {
      await uncertaintyHost.close()
    }

    // Sequential generation accounting and agent transitions on one host: replay adds nothing, a new plan is a new
    // operation and a second charge, and an update reads back through the real agents_read method.
    resetFixtureBackend(backend, { resetServers: true, resetOwners: true })
    const sequenceHost = await host("sequence")
    try {
      const allowed = await sequenceHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const speechInput = { ...ELEVENLABS_ACTION_INPUTS["elevenlabs.speech-generate"], account: "work" }
      const firstPlan = planIdOf(await sequenceHost.rpc("plan_speech_generate", speechInput, allowed))
      const firstCommit = await sequenceHost.rpc("commit_speech_generate", { planId: firstPlan }, allowed)
      expect(firstCommit.ok).toBe(true)
      expect(backend.attempts).toHaveLength(1)
      expect(backend.effects).toHaveLength(1)
      expect(fixtureState(backend).accounts.work.generations["flow_1"]).toMatchObject({ takes: 2, credits: 24 })
      expect(fixtureState(backend).accounts.work.generations["flow_1"]?.links).toHaveLength(2)
      expect(backend.effects.at(-1)).toMatchObject({ operation: "elevenlabs.creative_generate_speech", account: "work", target: "flow_1" })
      const replay = await sequenceHost.rpc("commit_speech_generate", { planId: firstPlan }, allowed)
      expect(replay).toEqual(firstCommit)
      expect(backend.attempts).toHaveLength(1)
      expect(backend.effects).toHaveLength(1)
      const secondPlan = planIdOf(await sequenceHost.rpc("plan_speech_generate", speechInput, allowed))
      expect(secondPlan).not.toBe(firstPlan)
      const secondCommit = await sequenceHost.rpc("commit_speech_generate", { planId: secondPlan }, allowed)
      expect(secondCommit.ok).toBe(true)
      expect(backend.attempts).toHaveLength(2)
      expect(backend.effects).toHaveLength(2)
      expect(fixtureState(backend).accounts.work.generations["flow_2"]).toMatchObject({ takes: 2, credits: 24 })
      const totalCredits = Object.values(fixtureState(backend).accounts.work.generations).reduce((sum, generation) => sum + generation.credits, 0)
      expect(totalCredits).toBe(48)
      expect(canonicalJson(fixtureState(backend).accounts.personal)).toBe(canonicalJson(createFixtureState().accounts.personal))

      const createPlan = planIdOf(await sequenceHost.rpc("plan_agent_create", { ...ELEVENLABS_ACTION_INPUTS["elevenlabs.agent-create"], account: "work" }, allowed))
      expect((await sequenceHost.rpc("commit_agent_create", { planId: createPlan }, allowed)).ok).toBe(true)
      const updatePlan = planIdOf(
        await sequenceHost.rpc("plan_agent_update", { account: "work", agent_id: "agent_3", name: "Updated migration desk", tags: ["support"] }, allowed),
      )
      expect((await sequenceHost.rpc("commit_agent_update", { planId: updatePlan }, allowed)).ok).toBe(true)
      expect(fixtureState(backend).accounts.work.agents["agent_3"]).toMatchObject({ name: "Updated migration desk", tags: ["support"] })
      expect(fixtureState(backend).accounts.work.agents["agent_1"]).toMatchObject({ name: "Fixture Agent One" })
      const rows = rowsOf(await sequenceHost.rpc("agents_read", { account: "work", source: "elevenlabs" }, allowed))
      expect(rows.some((row) => row["id"] === "agent_3" && row["name"] === "Updated migration desk" && row["tags"] === "support")).toBe(true)
      expect(rows.some((row) => row["id"] === "agent_1" && row["name"] === "Fixture Agent One")).toBe(true)
    } finally {
      await sequenceHost.close()
    }

    // Dynamic host-local accounts: add one disposable alias, verify durable storage and registrations, reopen after
    // add and after a declined removal, approve removal, reopen again, preserving complete sibling identities and
    // server configs throughout with zero provider attempts or effects.
    resetFixtureBackend(backend, { clearStorage: true, resetServers: true, resetOwners: true })
    const accountsBase = join(base, "accounts")
    const openAccountsHost = (label: string) =>
      startFixtureHost(loaded, backend, {
        base: accountsBase,
        database: `fixture-accounts-${label}.db`,
        config: join(accountsBase, "config"),
        work: `work-accounts-${label}`,
        pluginOptions,
      })
    const storedRecords = (): readonly Record<string, unknown>[] => {
      const raw = backend.storage.get("accounts.dynamic.v1")
      expect(Array.isArray(raw), "durable dynamic account storage is an array").toBe(true)
      return raw as readonly Record<string, unknown>[]
    }
    const expectStoredFixturetemp = (): void => {
      const records = storedRecords()
      expect(records).toHaveLength(1)
      const record = records[0]!
      expect(Object.keys(record).sort()).toEqual(["addedAt", "alias", "label", "profile"])
      expect(record).toMatchObject({ alias: "fixturetemp", profile: { region: "in" }, label: "Fixture Studio" })
      expect(record["addedAt"]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
      expect(Number.isFinite(Date.parse(String(record["addedAt"])))).toBe(true)
    }
    const expectAccountEntries = (answer: RpcAnswer, expected: readonly Record<string, unknown>[]): void => {
      expect(answer.ok, "accounts_list succeeded").toBe(true)
      if (!answer.ok) throw new Error(`accounts_list failed: ${answer.code}: ${answer.message}`)
      expect((answer.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts).toEqual(expected)
    }

    let beforeAccounts: readonly Record<string, unknown>[] = []
    let beforeServers = new Map<string, unknown>()
    let tempServerConfig: unknown
    const addInput = ELEVENLABS_FIXTURE_INPUTS["accounts_add"]!
    const removeInput = ELEVENLABS_FIXTURE_INPUTS["accounts_remove"]!
    expect(addInput).toEqual({ alias: "fixturetemp", profile: { region: "in" }, label: "Fixture Studio" })
    expect(removeInput).toEqual({ alias: "fixturetemp" })

    let accountsHost = await openAccountsHost("add")
    try {
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const before = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(before.ok, `accounts_list: ${before.ok ? "" : before.message}`).toBe(true)
      if (!before.ok) throw new Error("accounts_list failed")
      beforeAccounts = (before.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts
      expect(beforeAccounts.map((entry) => entry["account"])).toEqual(["work", "personal"])
      beforeServers = new Map(backend.servers)
      expect([...beforeServers.keys()].sort()).toEqual(["elevenlabs-personal", "elevenlabs-work"])
      expect(backend.storage.has("accounts.dynamic.v1")).toBe(false)

      const addAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_add", resource: "*", effect: "ask" },
      ])
      const addStoredBefore = canonicalJson([...backend.storage.entries()])
      const added = await withReceivePermission(accountsHost.client, addAsk, "once", "elevenlabs.accounts_add", expectedAskResources("accounts_add", "default"), () =>
        accountsHost.rpc("accounts_add", addInput, addAsk),
        () => {
          expect(backend.effects).toEqual([])
          expect(backend.attempts).toEqual([])
          expect(backend.fetchAttempts).toEqual([])
          expect(canonicalJson([...backend.storage.entries()])).toBe(addStoredBefore)
          expect([...backend.servers.keys()].sort()).toEqual([...beforeServers.keys()].sort())
          for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
        },
      )
      expectSingleAsk(added, "elevenlabs.accounts_add", expectedAskResources("accounts_add", "default"), "once")
      expect(added.value.ok, `accounts_add: ${added.value.ok ? "" : added.value.message}`).toBe(true)
      if (added.value.ok) expect(added.value.output).toMatchObject({ alias: "fixturetemp", name: "elevenlabs-fixturetemp", problems: [] })
      expectStoredFixturetemp()
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
      tempServerConfig = backend.servers.get("elevenlabs-fixturetemp")
      expect(tempServerConfig).toMatchObject({ type: "remote", url: REGIONS.in })
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])
      expect(backend.fetchAttempts).toEqual([])
      expect(backend.unexpectedFetchAttempts).toEqual([])

      const listed = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(listed.ok).toBe(true)
      if (listed.ok) {
        const entries = (listed.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts
        expect(entries.map((entry) => entry["account"])).toEqual(["work", "personal", "fixturetemp"])
        expect(entries.slice(0, 2)).toEqual(beforeAccounts)
        expect(entries[2]).toMatchObject({ account: "fixturetemp", server: "elevenlabs-fixturetemp", region: "in", active: false })
      }
    } finally {
      await accountsHost.close()
    }

    // Reopen after add: durable storage and the effective registration and alias survive a fresh host and empty map.
    backend.servers.clear()
    accountsHost = await openAccountsHost("after-add")
    try {
      expectStoredFixturetemp()
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
      expect(backend.servers.get("elevenlabs-fixturetemp")).toEqual(tempServerConfig)
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const reopenedListed = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(reopenedListed.ok).toBe(true)
      if (reopenedListed.ok) {
        const entries = (reopenedListed.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts
        expect(entries.map((entry) => entry["account"])).toEqual(["work", "personal", "fixturetemp"])
        expect(entries.slice(0, 2)).toEqual(beforeAccounts)
        expect(entries[2]).toMatchObject({ account: "fixturetemp", server: "elevenlabs-fixturetemp", region: "in", active: false })
      }
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])
      expect(backend.fetchAttempts).toEqual([])

      const removeAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_remove", resource: "*", effect: "ask" },
      ])
      const removeResources = expectedAskResources("accounts_remove", "default")
      const storageBeforeDecline = canonicalJson([...backend.storage.entries()])
      const declined = await withReceivePermission(accountsHost.client, removeAsk, "reject", "elevenlabs.accounts_remove", removeResources, () =>
        accountsHost.rpc("accounts_remove", removeInput, removeAsk),
        () => {
          expect(backend.effects).toEqual([])
          expect(backend.attempts).toEqual([])
          expect(backend.fetchAttempts).toEqual([])
          expect(canonicalJson([...backend.storage.entries()])).toBe(storageBeforeDecline)
          expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
          for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
        },
      )
      expectSingleAsk(declined, "elevenlabs.accounts_remove", removeResources, "reject")
      expect(declined.value.ok).toBe(false)
      if (!declined.value.ok) expect(declined.value.code).toBe("PERMISSION_DENIED")
      expectStoredFixturetemp()
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      const stillListed = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(stillListed.ok).toBe(true)
      if (stillListed.ok) expect((stillListed.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts.map((entry) => entry["account"])).toEqual(["work", "personal", "fixturetemp"])
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])
      expect(backend.fetchAttempts).toEqual([])
    } finally {
      await accountsHost.close()
    }

    // Reopen after declined removal: the alias is still stored, registered and listed.
    backend.servers.clear()
    accountsHost = await openAccountsHost("after-decline")
    try {
      expectStoredFixturetemp()
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
      expect(backend.servers.get("elevenlabs-fixturetemp")).toEqual(tempServerConfig)
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const listed = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(listed.ok).toBe(true)
      if (listed.ok) expect((listed.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts.map((entry) => entry["account"])).toEqual(["work", "personal", "fixturetemp"])

      const removeAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_remove", resource: "*", effect: "ask" },
      ])
      const removeResources = expectedAskResources("accounts_remove", "default")
      const storageBeforeRemove = canonicalJson([...backend.storage.entries()])
      const stateBeforeRemove = canonicalJson(backend.state)
      const approved = await withReceivePermission(accountsHost.client, removeAsk, "once", "elevenlabs.accounts_remove", removeResources, () =>
        accountsHost.rpc("accounts_remove", removeInput, removeAsk),
        () => {
          expect(backend.effects).toEqual([])
          expect(backend.attempts).toEqual([])
          expect(backend.fetchAttempts).toEqual([])
          expect(canonicalJson([...backend.storage.entries()])).toBe(storageBeforeRemove)
          expect(canonicalJson(backend.state)).toBe(stateBeforeRemove)
          expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
        },
      )
      expectSingleAsk(approved, "elevenlabs.accounts_remove", removeResources, "once")
      expect(approved.value.ok, `accounts_remove: ${approved.value.ok ? "" : approved.value.message}`).toBe(true)
      if (approved.value.ok) expect(approved.value.output).toMatchObject({ alias: "fixturetemp", name: "elevenlabs-fixturetemp", removed: true, problems: [] })
      expect(storedRecords()).toEqual([])
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(false)
      expect([...backend.servers.keys()].sort()).toEqual([...beforeServers.keys()].sort())
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      const after = await accountsHost.rpc("accounts_list", {}, allowed)
      expectAccountEntries(after, beforeAccounts)
      expect(canonicalJson(backend.state)).toBe(stateBeforeRemove)
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])
      expect(backend.fetchAttempts).toEqual([])
    } finally {
      await accountsHost.close()
    }

    // Reopen after removal: the durable record stays removed, no alias or registration comes back.
    backend.servers.clear()
    accountsHost = await openAccountsHost("after-remove")
    try {
      expect(storedRecords()).toEqual([])
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(false)
      expect([...backend.servers.keys()].sort()).toEqual([...beforeServers.keys()].sort())
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const listed = await accountsHost.rpc("accounts_list", {}, allowed)
      expectAccountEntries(listed, beforeAccounts)
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])
      expect(backend.fetchAttempts).toEqual([])
      expect(backend.unexpectedFetchAttempts).toEqual([])
    } finally {
      await accountsHost.close()
    }

    // Conversations cursor: distinct nonempty pages, time filtering that excludes earlier events, terminal cursor
    // after restart returning an empty page with more false, cross-alias/tampered cursor refusals and owner-swap.
    resetFixtureBackend(backend, { clearStorage: true, resetServers: true, resetOwners: true })
    const cursorBase = join(base, "cursor")
    const cursorOptions = { base: cursorBase, database: "cursor-first.db", config: join(cursorBase, "config"), work: "work-first", pluginOptions }
    type EventPage = {
      readonly events: readonly { readonly external_id: string }[]
      readonly cursor: string
      readonly more: boolean
    }
    const pageOf = (answer: RpcAnswer, label: string): EventPage => {
      expect(answer.ok, `${label}: ${answer.ok ? "" : answer.message}`).toBe(true)
      if (!answer.ok) throw new Error(`${label} failed: ${answer.code}: ${answer.message}`)
      return answer.output as EventPage
    }
    let firstCursor = ""
    let terminalCursor = ""
    let personalCursor = ""
    let cursorHost = await startFixtureHost(loaded, backend, cursorOptions)
    const allWorkIds: string[] = []
    try {
      const allowed = await cursorHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const first = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "work" }, allowed), "first work page")
      expect(first.events.map((event) => event.external_id)).toEqual(["conv_work_1"])
      expect(first.more).toBe(true)
      expect(typeof first.cursor).toBe("string")
      expect(first.cursor.length).toBeGreaterThan(0)
      firstCursor = first.cursor
      allWorkIds.push(...first.events.map((event) => event.external_id))
      const second = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed), "second work page")
      expect(second.events.map((event) => event.external_id)).toEqual(["conv_work_2"])
      expect(second.cursor).not.toBe(firstCursor)
      expect(second.more).toBe(true)
      allWorkIds.push(...second.events.map((event) => event.external_id))
      const third = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: second.cursor, limit: 1, account: "work" }, allowed), "third work page")
      expect(third.events.map((event) => event.external_id)).toEqual(["conv_work_3"])
      expect(third.more).toBe(false)
      expect(typeof third.cursor).toBe("string")
      expect(third.cursor.length).toBeGreaterThan(0)
      allWorkIds.push(...third.events.map((event) => event.external_id))
      terminalCursor = third.cursor
      expect(allWorkIds).toEqual(["conv_work_1", "conv_work_2", "conv_work_3"])
      expect(new Set(allWorkIds).size).toBe(allWorkIds.length)
      const terminal = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: terminalCursor, limit: 1, account: "work" }, allowed), "terminal cursor page")
      expect(terminal.events).toEqual([])
      expect(terminal.more).toBe(false)

      // Time filtering excludes events before `since`, including an empty window in the future.
      const filtered = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T11:00:00Z", limit: 10, account: "work" }, allowed), "time filtered work events")
      expect(filtered.events.map((event) => event.external_id)).toEqual(["conv_work_2", "conv_work_3"])
      expect(filtered.more).toBe(false)
      const later = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T13:00:00Z", limit: 10, account: "work" }, allowed), "late time filtered work events")
      expect(later.events.map((event) => event.external_id)).toEqual(["conv_work_3"])
      const empty = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2030-01-01T00:00:00Z", limit: 10, account: "work" }, allowed), "future empty events")
      expect(empty.events).toEqual([])
      expect(empty.more).toBe(false)

      const personal = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "personal" }, allowed), "personal page")
      expect(personal.events.map((event) => event.external_id)).toEqual(["conv_personal_1"])
      expect(personal.more).toBe(false)
      personalCursor = personal.cursor
      const personalFiltered = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T11:10:00Z", limit: 10, account: "personal" }, allowed), "time filtered personal events")
      expect(personalFiltered.events).toEqual([])
      expect(personalFiltered.more).toBe(false)

      const crossWork = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "personal" }, allowed)
      expect(crossWork).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
      const crossPersonal = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: personalCursor, limit: 1, account: "work" }, allowed)
      expect(crossPersonal).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
      const tampered = `not-a-valid-cursor-${firstCursor}`
      const tamperedPage = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: tampered, limit: 1, account: "work" }, allowed)
      expect(tamperedPage).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
      const wrongSource = await cursorHost.rpc("events_list", { source: "other", limit: 1, account: "work" }, allowed)
      expect(wrongSource).toMatchObject({ ok: false, code: "SOURCE_UNKNOWN" })
      const invalidLimit = await cursorHost.rpc("events_list", { source: "elevenlabs", limit: 0, account: "work" }, allowed)
      expect(invalidLimit.ok).toBe(false)
      if (!invalidLimit.ok) expect(invalidLimit.code).toMatch(/INPUT_INVALID|rpc\.invalid_input/)
    } finally {
      await cursorHost.close()
    }
    backend.servers.clear()
    cursorHost = await startFixtureHost(loaded, backend, {
      base: cursorBase,
      database: "cursor-second.db",
      config: join(cursorBase, "config"),
      work: "work-second",
      pluginOptions,
    })
    try {
      const allowed = await cursorHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const resumed = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed), "restarted cursor")
      expect(resumed.events.map((event) => event.external_id)).toEqual(["conv_work_2"])
      expect(resumed.cursor).not.toBe(firstCursor)
      expect(resumed.more).toBe(true)
      const thirdRestart = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: resumed.cursor, limit: 1, account: "work" }, allowed), "third restarted page")
      expect(thirdRestart.events.map((event) => event.external_id)).toEqual(["conv_work_3"])
      expect(thirdRestart.more).toBe(false)
      expect(thirdRestart.cursor.length).toBeGreaterThan(0)

      // The terminal cursor from before the restart still answers an empty page with more false.
      const terminalAfterRestart = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: terminalCursor, limit: 1, account: "work" }, allowed), "terminal cursor after restart")
      expect(terminalAfterRestart.events).toEqual([])
      expect(terminalAfterRestart.more).toBe(false)
      const fresh = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 10, account: "work" }, allowed), "fresh work events after restart")
      expect(fresh.events.map((event) => event.external_id)).toEqual(["conv_work_1", "conv_work_2", "conv_work_3"])
      expect(new Set(fresh.events.map((event) => event.external_id)).size).toBe(3)
      const filteredAfterRestart = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T11:00:00Z", limit: 10, account: "work" }, allowed), "time filtered after restart")
      expect(filteredAfterRestart.events.map((event) => event.external_id)).toEqual(["conv_work_2", "conv_work_3"])
      expect(filteredAfterRestart.more).toBe(false)

      backend.owners.work = { id: "cred-work-swapped", label: "Swapped sign-in" }
      const ownerSwap = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed)
      expect(ownerSwap).toMatchObject({ ok: false, code: "ACCOUNT_MISMATCH" })
      const terminalOwnerSwap = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: terminalCursor, limit: 1, account: "work" }, allowed)
      expect(terminalOwnerSwap).toMatchObject({ ok: false, code: "ACCOUNT_MISMATCH" })
      const stillCrossed = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "personal" }, allowed)
      expect(stillCrossed).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
      const tamperedAfterRestart = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: `not-a-valid-cursor-${terminalCursor}`, limit: 1, account: "work" }, allowed)
      expect(tamperedAfterRestart).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
    } finally {
      await cursorHost.close()
    }
  } finally {
    if (previousDataHome === undefined) delete process.env["XDG_DATA_HOME"]
    else process.env["XDG_DATA_HOME"] = previousDataHome
  }
  } finally {
    rmSync(packed.stage, { recursive: true, force: true })
    rmSync(proofWork, { recursive: true, force: true })
  }
}
