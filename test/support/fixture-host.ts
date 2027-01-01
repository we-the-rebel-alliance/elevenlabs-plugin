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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { expect } from "vitest"
import { Plugin } from "@opencode/plugin"
import { OpenCode } from "@opencode/sdk"
import { accountName } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { waitForActivation } from "@we-the-rebel-alliance/plugin-contract/kit"
import type { SyntheticEffectInput } from "@we-the-rebel-alliance/plugin-contract/conformance"
import { makeEvent } from "@we-the-rebel-alliance/plugin-contract/events"
import { manifest, PACKAGE } from "../../src/manifest.ts"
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
  type FixtureConversationRow,
  type FixtureState,
} from "../conformance/synthetic-fixture.ts"

export interface FixtureAttempt {
  readonly alias: string
  readonly tool: string
  readonly input: unknown
  readonly request: unknown
  readonly contextAccount: string
  ok: boolean
  error?: string | undefined
  effects: number
}

export interface FixtureFetchRequestRecord {
  readonly account: string | null
  readonly url: string
  readonly method: string
  readonly headers: Readonly<Record<string, string>>
  readonly body: string | undefined
  readonly blocked: boolean
  readonly reason?: string | undefined
}

export interface FixtureBackend {
  readonly state: Record<string, unknown>
  readonly effects: SyntheticEffectInput[]
  readonly attempts: FixtureAttempt[]
  readonly fetchAttempts: string[]
  readonly fetchRequests: { readonly account: string; readonly url: string; readonly method: string; readonly headers: Readonly<Record<string, string>>; readonly body: string | undefined }[]
  readonly fetchAttemptLog: FixtureFetchRequestRecord[]
  readonly unexpectedFetchAttempts: string[]
  failAfterEffect: { readonly alias?: string | undefined; readonly tool: string } | undefined
  downloadOwner: "work" | "personal" | undefined
  storageFile: string | undefined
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
    fetchAttemptLog: [],
    unexpectedFetchAttempts: [],
    failAfterEffect: undefined,
    downloadOwner: undefined,
    storageFile: undefined,
    owners: {
      work: { id: "cred-work", label: "Work sign-in" },
      personal: { id: "cred-personal", label: "Personal sign-in" },
    },
    servers: new Map(),
    storage: new Map(),
  }
}

function readStorage(backend: FixtureBackend, key: string): unknown {
  if (backend.storageFile !== undefined) {
    if (!existsSync(backend.storageFile)) return undefined
    const parsed = JSON.parse(readFileSync(backend.storageFile, "utf8")) as Record<string, unknown>
    return Object.hasOwn(parsed, key) ? parsed[key] : undefined
  }
  return backend.storage.get(key)
}

function writeStorage(backend: FixtureBackend, key: string, value: unknown): void {
  if (backend.storageFile !== undefined) {
    const parsed = existsSync(backend.storageFile) ? (JSON.parse(readFileSync(backend.storageFile, "utf8")) as Record<string, unknown>) : {}
    if (value === undefined) delete parsed[key]
    else parsed[key] = value
    writeFileSync(backend.storageFile, JSON.stringify(parsed))
  }
  if (value === undefined) backend.storage.delete(key)
  else backend.storage.set(key, structuredClone(value))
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
  backend.fetchAttemptLog.splice(0, backend.fetchAttemptLog.length)
  backend.unexpectedFetchAttempts.splice(0, backend.unexpectedFetchAttempts.length)
  backend.failAfterEffect = undefined
  backend.downloadOwner = undefined
  if (options.resetOwners === true) {
    backend.owners.work = { id: "cred-work", label: "Work sign-in" }
    backend.owners.personal = { id: "cred-personal", label: "Personal sign-in" }
  }
  if (options.resetServers === true) backend.servers.clear()
  if (options.clearStorage === true) {
    backend.storage.clear()
    if (backend.storageFile !== undefined && existsSync(backend.storageFile)) rmSync(backend.storageFile, { force: true })
  }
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
        const request = { server, account: alias, tool: toolName, arguments: input }
        const attempt: FixtureAttempt = {
          alias,
          tool: toolName,
          input,
          request: structuredClone(request),
          contextAccount: alias,
          ok: false,
          effects: 0,
        }
        // Record the complete raw boundary request before the fixture adapter validates anything.
        backend.attempts.push(attempt)
        try {
          const answer = await callElevenLabsMcp(
            { server, account: alias, tool: toolName, arguments: input as Record<string, unknown> },
            {
              state: backend.state,
              account: alias,
              credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
              recordEffect: (effect) => {
                backend.effects.push(effect)
                attempt.effects += 1
              },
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
                const held = readStorage(backend, key)
                return held === undefined ? undefined : structuredClone(held)
              },
              set: async (key: string, value: unknown) => {
                writeStorage(backend, key, structuredClone(value))
              },
              delete: async (key: string) => {
                writeStorage(backend, key, undefined)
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

async function withDownloadOwner<T>(backend: FixtureBackend, owner: "work" | "personal", run: () => Promise<T>): Promise<T> {
  const previous = backend.downloadOwner
  backend.downloadOwner = owner
  try {
    return await run()
  } finally {
    backend.downloadOwner = previous
  }
}

/** Install the fixture's fetch interception for the whole proof lifetime, restored on exit. */
function installFixtureFetch(backend: FixtureBackend): () => void {
  const original = globalThis.fetch
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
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
    const body = typeof init?.body === "string" ? init.body : undefined
    const owner = backend.downloadOwner ?? null
    if (url !== ELEVENLABS_SAVE_MEDIA_URL) {
      const reason = `unexpected fixture fetch blocked: ${url}`
      backend.unexpectedFetchAttempts.push(url)
      backend.fetchAttemptLog.push({ account: owner, url, method, headers, body, blocked: true, reason })
      throw new Error(`UNAVAILABLE: ${reason}`)
    }
    if (owner === null) {
      const reason = "fixture fetch attempted without an active profile"
      backend.unexpectedFetchAttempts.push(url)
      backend.fetchAttemptLog.push({ account: null, url, method, headers, body, blocked: true, reason })
      throw new Error(`UNAVAILABLE: ${reason}`)
    }
    backend.fetchAttempts.push(url)
    backend.fetchRequests.push({ account: owner, url, method, headers, body })
    backend.fetchAttemptLog.push({ account: owner, url, method, headers, body, blocked: false })
    const answer = elevenLabsFixtureFetch(
      { url, method, headers, body: body ?? "", json: undefined },
      {
        state: backend.state,
        account: owner,
        credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
        recordEffect: (effect) => backend.effects.push(effect),
      },
    )
    const fault = backend.failAfterEffect
    if (fault !== undefined && (fault.alias === undefined || fault.alias === owner) && fault.tool === "save_media") {
      throw new Error("connection reset after dispatch")
    }
    return new Response(answer.body as string, { status: answer.status ?? 200, headers: answer.headers ?? {} })
  }) as typeof fetch
  return () => {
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

function expectedConversationEvents(alias: "work" | "personal", rows: readonly FixtureConversationRow[]): unknown[] {
  return rows.map((row) => {
    const call = row.direction === "inbound" || row.direction === "outbound" ? `${row.direction} call` : "call"
    const outcome = ({ success: "successful", failure: "unsuccessful", unknown: "outcome unknown" } as Readonly<Record<string, string>>)[row.call_successful] ?? row.call_successful
    const parts = [call, row.status, ...(row.status === "done" && row.call_successful !== "" ? [outcome] : [])]
    return makeEvent({
      source: "elevenlabs",
      account: alias,
      external_id: row.conversation_id,
      kind: "session",
      ids: { conversationId: row.conversation_id, agentId: row.agent_id },
      occurred_at: row.start_time_unix_secs * 1000,
      thread: null,
      actors: [{ role: "agent", id: `elevenlabs:${encodeURIComponent(row.agent_id)}`, name: row.agent_name }],
      title: `${row.agent_name}: ${parts.join(", ")}`,
      text: "",
      url: null,
      labels: [`status:${row.status}`, `outcome:${row.call_successful}`, `direction:${row.direction}`],
    })
  })
}

function expectedEventOwner(alias: "work" | "personal"): { readonly id: string; readonly label: string; readonly verified: boolean } {
  return alias === "work"
    ? { id: "elevenlabs:credential:cred-work", label: "Work sign-in", verified: false }
    : { id: "elevenlabs:credential:cred-personal", label: "Personal sign-in", verified: false }
}

function expectedEventAttempts(alias: "work" | "personal", afterMs: number): unknown[] {
  const server = accountName(manifest.plugin.name, alias)
  const requests: Record<string, unknown>[] = []
  if (Date.now() - afterMs > 86_400_000) {
    for (const archived of [false, true]) {
      requests.push({ server, account: alias, tool: "agents_list", arguments: { page_size: 100, archived } })
    }
    const account = createFixtureState().accounts[alias]
    for (const agent of Object.values(account.agents)) {
      if (agent.archived === false) {
        requests.push({ server, account: alias, tool: "agents_get", arguments: { agent_id: agent.agent_id, fields: ["platform_settings.privacy"] } })
      }
    }
  }
  requests.push({
    server,
    account: alias,
    tool: "agents_list_conversations",
    arguments: {
      page_size: 100,
      sort_direction: "asc",
      summary_mode: "exclude",
      call_start_after_unix: Math.max(0, Math.floor(afterMs / 1000) - 1),
    },
  })
  return requests.map((request) => ({ request, contextAccount: alias, ok: true, effects: 0 }))
}

function attemptKeys(attempts: readonly FixtureAttempt[]): unknown[] {
  return attempts.map((attempt) => ({
    request: attempt.request,
    contextAccount: attempt.contextAccount,
    ok: attempt.ok,
    effects: attempt.effects,
  }))
}

interface FullEventPage {
  readonly source: string
  readonly account: string
  readonly owner: { readonly id: string; readonly label: string; readonly verified: boolean }
  readonly events: readonly unknown[]
  readonly cursor: string
  readonly more: boolean
  readonly trust: string
  readonly plugin: string
  readonly asOf: string
}

function expectFullEventPage(
  page: FullEventPage,
  alias: "work" | "personal",
  rows: readonly FixtureConversationRow[],
  more: boolean,
): void {
  expect(page.source).toBe("elevenlabs")
  expect(page.account).toBe(alias)
  expect(page.owner).toEqual(expectedEventOwner(alias))
  expect(page.events).toEqual(expectedConversationEvents(alias, rows))
  expect(page.trust).toBe("untrusted")
  expect(page.plugin).toBe(PACKAGE)
  expect(Number.isFinite(Date.parse(page.asOf))).toBe(true)
  expect(page.more).toBe(more)
  expect(page.cursor.length).toBeGreaterThan(0)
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
  const restoreFixtureFetch = installFixtureFetch(backend)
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
        expect(backend.fetchAttemptLog, `${action.id} invalid preview fetch log`).toEqual([])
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
        expect(backend.fetchAttemptLog, `${action.id} preview fetch log`).toEqual([])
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
          expect(backend.fetchAttemptLog, `${action.id} pre-reply fetch log`).toEqual([])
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
        expect(backend.fetchAttemptLog, `${action.id} declined fetch log`).toEqual([])
        expect(canonicalJson(backend.state), `${action.id} declined state`).toBe(canonicalJson(before))
        expect(treeOf(mediaRoot), `${action.id} declined media tree`).toEqual([])

        const askedOwner = expectedActionResources[0]!.split(":")[0] as "work" | "personal"
        const approved = await withDownloadOwner(backend, askedOwner, () =>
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
            { account: "work", url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: { accept: "*/*" }, body: undefined },
          ])
          expect(backend.fetchAttemptLog, `${action.id} approved fetch log`).toEqual([
            { account: "work", url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: { accept: "*/*" }, body: undefined, blocked: false },
          ])
          expect(treeOf(mediaRoot), `${action.id} approved media tree`).toEqual([ELEVENLABS_SAVE_MEDIA_NAME])
          const filePath = join(mediaRoot, ELEVENLABS_SAVE_MEDIA_NAME)
          expect(readFileSync(filePath, "utf8"), "save_media wrote the file").toBe(ELEVENLABS_SAVE_MEDIA_CONTENT)
          expect(sha256(readFileSync(filePath)), "save_media wrote the exact bytes").toBe(ELEVENLABS_SAVE_MEDIA_SHA256)
          expect(savedOutputPath(approvedValue.output), "save_media answered the written path").toBe(filePath)
        } else {
          expect(attemptKeys(backend.attempts), `${action.id} complete ordered provider attempts`).toEqual([
            {
              request: {
                server: "elevenlabs-work",
                account: "work",
                tool: expected.operation.slice("elevenlabs.".length),
                arguments: ELEVENLABS_ACTION_VENDOR_ARGUMENTS[action.id],
              },
              contextAccount: "work",
              ok: true,
              effects: 1,
            },
          ])
          expect(backend.fetchAttempts, `${action.id} approved fetch attempts`).toEqual([])
          expect(backend.fetchRequests, `${action.id} approved fetch requests`).toEqual([])
          expect(backend.fetchAttemptLog, `${action.id} approved fetch log`).toEqual([])
          expect(treeOf(mediaRoot), `${action.id} approved media tree`).toEqual([])
        }
        const afterApproved = structuredClone(fixtureState(backend))
        const approvedEffects = backend.effects.length
        const approvedAttempts = backend.attempts.length
        const approvedFetches = backend.fetchAttempts.length
        const approvedRequests = backend.fetchRequests.length
        const approvedFetchLog = backend.fetchAttemptLog.length
        const replay = await withDownloadOwner(backend, "work", () => actionsHost.rpc(action.commit, { planId }, allowed))
        expect(replay.ok, `${action.id} replay`).toBe(true)
        if (replay.ok) expect(replay.output, `${action.id} replay answer`).toEqual(approvedValue.output)
        expect(canonicalJson(fixtureState(backend)), `${action.id} replay state`).toBe(canonicalJson(afterApproved))
        expect(backend.effects, `${action.id} replay effects`).toHaveLength(approvedEffects)
        expect(backend.attempts, `${action.id} replay attempts`).toHaveLength(approvedAttempts)
        expect(backend.fetchAttempts, `${action.id} replay fetch attempts`).toHaveLength(approvedFetches)
        expect(backend.fetchRequests, `${action.id} replay fetch requests`).toHaveLength(approvedRequests)
        expect(backend.fetchAttemptLog, `${action.id} replay fetch log`).toHaveLength(approvedFetchLog)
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
      await expect(fetch("https://unexpected.example.test/never-real", { method: "POST", body: "unexpected body" })).rejects.toThrow(/unexpected fixture fetch blocked/)
      expect(backend.unexpectedFetchAttempts).toEqual(["https://unexpected.example.test/never-real"])
      expect(backend.fetchAttempts).toEqual([])
      expect(backend.fetchRequests).toEqual([])
      expect(backend.fetchAttemptLog).toEqual([
        {
          account: null,
          url: "https://unexpected.example.test/never-real",
          method: "POST",
          headers: {},
          body: "unexpected body",
          blocked: true,
          reason: "unexpected fixture fetch blocked: https://unexpected.example.test/never-real",
        },
      ])
      expect(backend.effects).toEqual([])
      expect(canonicalJson(backend.state), "unexpected fetch state").toBe(canonicalJson(beforeUnexpected))
      expect(treeOf(mediaRoot), "unexpected fetch media tree").toEqual([])

      resetFixtureBackend(backend)
      rmSync(mediaRoot, { recursive: true, force: true })
      const personalAsk = await actionsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.save_media", resource: "*", effect: "ask" },
      ])
      const personalPreview = await actionsHost.rpc("plan_save_media", { account: "personal", ...ELEVENLABS_ACTION_INPUTS["elevenlabs.media.save"] }, personalAsk)
      expect(personalPreview.ok, `personal save preview: ${personalPreview.ok ? "" : personalPreview.message}`).toBe(true)
      expect(backend.fetchAttemptLog, "personal preview made no fetch").toEqual([])
      const personalPlanId = planIdOf(personalPreview)
      const personalResources = expectedAskResources("save_media", "personal")
      const personal = await withDownloadOwner(backend, "personal", () =>
        withReceivePermission(
          actionsHost.client,
          personalAsk,
          "once",
          "elevenlabs.save_media",
          personalResources,
          () => actionsHost.rpc("save_media", { planId: personalPlanId }, personalAsk),
          () => {
            expect(backend.fetchAttemptLog).toEqual([])
            expect(backend.effects).toEqual([])
            expect(backend.attempts).toEqual([])
          },
        ),
      )
      expectSingleAsk(personal, "elevenlabs.save_media", personalResources, "once")
      const personalCommit = personal.value
      expect(personalCommit.ok, `personal save commit: ${personalCommit.ok ? "" : personalCommit.message}`).toBe(true)
      if (!personalCommit.ok) throw new Error("personal save commit failed")
      expect(personalCommit.output).toEqual(expectedCommitEnvelope("elevenlabs.media.save", mediaRoot))
      expect(backend.fetchRequests).toEqual([
        { account: "personal", url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: { accept: "*/*" }, body: undefined },
      ])
      expect(backend.fetchAttemptLog).toEqual([
        { account: "personal", url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: { accept: "*/*" }, body: undefined, blocked: false },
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
        expect(backend.fetchAttemptLog, `${action.id} uncertainty preview fetch log`).toEqual([])
        const planId = planIdOf(preview)
        backend.failAfterEffect = {
          alias: "work",
          tool: action.commit === "save_media" ? "save_media" : expected.operation.slice("elevenlabs.".length),
        }
        const failed = await withDownloadOwner(backend, "work", () => uncertaintyHost.rpc(action.commit, { planId }, allowed))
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
          expect(backend.fetchAttemptLog, `${action.id} uncertain fetch log`).toEqual([
            { account: "work", url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: { accept: "*/*" }, body: undefined, blocked: false },
          ])
          expect(treeOf(mediaRoot), `${action.id} uncertain media tree`).toEqual([])
        } else {
          expect(backend.attempts, `${action.id} uncertain provider attempts`).toHaveLength(1)
          expect(attemptKeys(backend.attempts), `${action.id} uncertain raw attempt`).toEqual([
            {
              request: {
                server: "elevenlabs-work",
                account: "work",
                tool: expected.operation.slice("elevenlabs.".length),
                arguments: ELEVENLABS_ACTION_VENDOR_ARGUMENTS[action.id],
              },
              contextAccount: "work",
              ok: false,
              effects: 1,
            },
          ])
          expect(backend.attempts[0]?.error, `${action.id} uncertain attempt error`).toMatch(/connection reset after dispatch/)
          expect(backend.fetchAttempts, `${action.id} uncertain fetch attempts`).toEqual([])
          expect(backend.fetchAttemptLog, `${action.id} uncertain fetch log`).toEqual([])
        }
        const afterFailed = structuredClone(fixtureState(backend))
        const effectCount = backend.effects.length
        const attemptCount = backend.attempts.length
        const fetchCount = backend.fetchAttempts.length
        const fetchLogCount = backend.fetchAttemptLog.length
        const replay = await withDownloadOwner(backend, "work", () => uncertaintyHost.rpc(action.commit, { planId }, allowed))
        expect(replay, `${action.id} uncertain replay`).toMatchObject({ ok: false, code: "PLAN_USED" })
        expect(canonicalJson(fixtureState(backend)), `${action.id} replay after uncertainty state`).toBe(canonicalJson(afterFailed))
        expect(backend.effects, `${action.id} replay after uncertainty effects`).toHaveLength(effectCount)
        expect(backend.attempts, `${action.id} replay after uncertainty attempts`).toHaveLength(attemptCount)
        expect(backend.fetchAttempts, `${action.id} replay after uncertainty fetches`).toHaveLength(fetchCount)
        expect(backend.fetchAttemptLog, `${action.id} replay after uncertainty fetch log`).toHaveLength(fetchLogCount)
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

    // Dynamic host-local accounts: durable isolated storage, exact registrations and full account listings survive
    // reopen after a declined add, an approved add, a declined remove and an approved remove, with zero provider
    // attempts, effects or fetches and unchanged provider fixture state throughout.
    resetFixtureBackend(backend, { clearStorage: true, resetServers: true, resetOwners: true })
    const accountsBase = join(base, "accounts")
    mkdirSync(accountsBase, { recursive: true })
    const accountsStorageFile = join(accountsBase, "durable-storage.json")
    rmSync(accountsStorageFile, { force: true })
    backend.storageFile = accountsStorageFile
    const openAccountsHost = (label: string) =>
      startFixtureHost(loaded, backend, {
        base: accountsBase,
        database: `fixture-accounts-${label}.db`,
        config: join(accountsBase, "config"),
        work: `work-accounts-${label}`,
        pluginOptions,
      })
    const durableFile = (): Record<string, unknown> | undefined => {
      if (!existsSync(accountsStorageFile)) return undefined
      const parsed = JSON.parse(readFileSync(accountsStorageFile, "utf8")) as unknown
      expect(parsed).toBeTypeOf("object")
      expect(parsed).not.toBeNull()
      return parsed as Record<string, unknown>
    }
    const durableFileText = (): string | undefined => (existsSync(accountsStorageFile) ? readFileSync(accountsStorageFile, "utf8") : undefined)
    const durableRecords = (): readonly Record<string, unknown>[] => {
      const parsed = durableFile()
      expect(parsed, "durable storage file exists").toBeDefined()
      expect(Object.keys(parsed ?? {})).toEqual(["accounts.dynamic.v1"])
      const records = parsed?.["accounts.dynamic.v1"]
      expect(Array.isArray(records), "durable dynamic account records are an array").toBe(true)
      return records as readonly Record<string, unknown>[]
    }
    const expectStoredFixturetemp = (): void => {
      const records = durableRecords()
      expect(records).toHaveLength(1)
      const record = records[0]!
      expect(Object.keys(record).sort()).toEqual(["addedAt", "alias", "label", "profile"])
      expect(record).toMatchObject({ alias: "fixturetemp", profile: { region: "in" }, label: "Fixture Studio" })
      expect(record["addedAt"]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
      expect(Number.isFinite(Date.parse(String(record["addedAt"])))).toBe(true)
    }
    const expectAccountEntries = (answer: RpcAnswer, expected: readonly Record<string, unknown>[], label: string): void => {
      expect(answer.ok, `${label} accounts_list`).toBe(true)
      if (!answer.ok) throw new Error(`${label} accounts_list failed: ${answer.code}: ${answer.message}`)
      expect((answer.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts, `${label} full account entries`).toEqual(expected)
    }
    const expectServers = (expectedKeys: readonly string[], expectedConfigs: ReadonlyMap<string, unknown>, label: string): void => {
      expect([...backend.servers.keys()].sort(), `${label} registration set`).toEqual([...expectedKeys].sort())
      for (const [name, config] of expectedConfigs) expect(backend.servers.get(name), `${label} ${name} config`).toEqual(config)
    }
    const expectNoProviderWork = (label: string): void => {
      expect(backend.effects, `${label} effects`).toEqual([])
      expect(backend.attempts, `${label} attempts`).toEqual([])
      expect(backend.fetchAttempts, `${label} fetch attempts`).toEqual([])
      expect(backend.fetchAttemptLog, `${label} fetch log`).toEqual([])
      expect(backend.unexpectedFetchAttempts, `${label} unexpected fetches`).toEqual([])
    }

    const beforeAccounts: readonly Record<string, unknown>[] = [
      { account: "work", server: "elevenlabs-work", region: "eu", integrationID: "int-work", credentialID: "cred-work", label: "Work sign-in", active: true },
      { account: "personal", server: "elevenlabs-personal", region: "global", integrationID: "int-personal", credentialID: "cred-personal", label: "Personal sign-in", active: true },
    ]
    const tempAccount = { account: "fixturetemp", server: "elevenlabs-fixturetemp", region: "in", active: false }
    const accountsWithTemp = [...beforeAccounts, tempAccount]
    const addInput = ELEVENLABS_FIXTURE_INPUTS["accounts_add"]!
    const removeInput = ELEVENLABS_FIXTURE_INPUTS["accounts_remove"]!
    expect(addInput).toEqual({ alias: "fixturetemp", profile: { region: "in" }, label: "Fixture Studio" })
    expect(removeInput).toEqual({ alias: "fixturetemp" })
    const addResources = expectedAskResources("accounts_add", "default")
    const removeResources = expectedAskResources("accounts_remove", "default")
    const initialState = canonicalJson(fixtureState(backend))

    let beforeServers = new Map<string, unknown>()
    let tempServerConfig: unknown

    // First host: prove initial state, decline an add and reopen.
    let accountsHost = await openAccountsHost("declined-add")
    try {
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), beforeAccounts, "initial")
      beforeServers = new Map(backend.servers)
      expectServers(["elevenlabs-personal", "elevenlabs-work"], beforeServers, "initial")
      expect(durableFile(), "initial durable storage is absent").toBeUndefined()
      const addAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_add", resource: "*", effect: "ask" },
      ])
      const addBefore = durableFileText()
      const declinedAdd = await withReceivePermission(accountsHost.client, addAsk, "reject", "elevenlabs.accounts_add", addResources, () =>
        accountsHost.rpc("accounts_add", addInput, addAsk),
        () => {
          expect(durableFileText()).toBe(addBefore)
          expectServers(["elevenlabs-personal", "elevenlabs-work"], beforeServers, "pre-reply declined add")
          expectNoProviderWork("pre-reply declined add")
        },
      )
      expectSingleAsk(declinedAdd, "elevenlabs.accounts_add", addResources, "reject")
      expect(declinedAdd.value.ok).toBe(false)
      if (!declinedAdd.value.ok) expect(declinedAdd.value.code).toBe("PERMISSION_DENIED")
      expect(durableFile(), "declined add wrote no durable storage").toBeUndefined()
      expectServers(["elevenlabs-personal", "elevenlabs-work"], beforeServers, "declined add")
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), beforeAccounts, "declined add")
      expect(canonicalJson(backend.state)).toBe(initialState)
      expectNoProviderWork("declined add")
    } finally {
      await accountsHost.close()
    }

    // Reopen after declined add, then approve add and reopen after add.
    backend.servers.clear()
    accountsHost = await openAccountsHost("before-add")
    try {
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      expect(durableFile(), "reopen after declined add keeps absent storage").toBeUndefined()
      expectServers(["elevenlabs-personal", "elevenlabs-work"], beforeServers, "reopen after declined add")
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), beforeAccounts, "reopen after declined add")
      expectNoProviderWork("reopen after declined add")

      const addAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_add", resource: "*", effect: "ask" },
      ])
      const added = await withReceivePermission(accountsHost.client, addAsk, "once", "elevenlabs.accounts_add", addResources, () =>
        accountsHost.rpc("accounts_add", addInput, addAsk),
        () => {
          expect(durableFile(), "pre-add storage still absent").toBeUndefined()
          expectServers(["elevenlabs-personal", "elevenlabs-work"], beforeServers, "pre-reply add")
          expectNoProviderWork("pre-reply add")
        },
      )
      expectSingleAsk(added, "elevenlabs.accounts_add", addResources, "once")
      expect(added.value.ok, `accounts_add: ${added.value.ok ? "" : added.value.message}`).toBe(true)
      if (!added.value.ok) throw new Error("accounts_add failed")
      const addedOutput = added.value.output as Record<string, unknown>
      expect(Object.keys(addedOutput).sort()).toEqual(["addedAt", "alias", "label", "name", "problems"])
      expect(addedOutput).toMatchObject({ alias: "fixturetemp", name: "elevenlabs-fixturetemp", label: "Fixture Studio", problems: [] })
      expectStoredFixturetemp()
      const record = durableRecords()[0]!
      expect(addedOutput["addedAt"]).toBe(record["addedAt"])
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
      tempServerConfig = backend.servers.get("elevenlabs-fixturetemp")
      expect(tempServerConfig).toEqual({ ...(beforeServers.get("elevenlabs-work") as Record<string, unknown>), url: REGIONS.in })
      expectServers(["elevenlabs-personal", "elevenlabs-work", "elevenlabs-fixturetemp"], new Map([...beforeServers, ["elevenlabs-fixturetemp", tempServerConfig]]), "approved add")
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), accountsWithTemp, "approved add")
      expect(canonicalJson(backend.state)).toBe(initialState)
      expectNoProviderWork("approved add")
    } finally {
      await accountsHost.close()
    }

    // Reopen after add: durable file, registrations and full listings persist, then decline a remove.
    backend.servers.clear()
    accountsHost = await openAccountsHost("after-add")
    try {
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      expectStoredFixturetemp()
      expectServers(["elevenlabs-personal", "elevenlabs-work", "elevenlabs-fixturetemp"], new Map([...beforeServers, ["elevenlabs-fixturetemp", tempServerConfig]]), "reopen after add")
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), accountsWithTemp, "reopen after add")
      expectNoProviderWork("reopen after add")

      const removeAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_remove", resource: "*", effect: "ask" },
      ])
      const storageBeforeDecline = durableFileText()
      const declinedRemove = await withReceivePermission(accountsHost.client, removeAsk, "reject", "elevenlabs.accounts_remove", removeResources, () =>
        accountsHost.rpc("accounts_remove", removeInput, removeAsk),
        () => {
          expect(durableFileText()).toBe(storageBeforeDecline)
          expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
          expectNoProviderWork("pre-reply declined remove")
        },
      )
      expectSingleAsk(declinedRemove, "elevenlabs.accounts_remove", removeResources, "reject")
      expect(declinedRemove.value.ok).toBe(false)
      if (!declinedRemove.value.ok) expect(declinedRemove.value.code).toBe("PERMISSION_DENIED")
      expectStoredFixturetemp()
      expect(durableFileText()).toBe(storageBeforeDecline)
      expectServers(["elevenlabs-personal", "elevenlabs-work", "elevenlabs-fixturetemp"], new Map([...beforeServers, ["elevenlabs-fixturetemp", tempServerConfig]]), "declined remove")
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), accountsWithTemp, "declined remove")
      expect(canonicalJson(backend.state)).toBe(initialState)
      expectNoProviderWork("declined remove")
    } finally {
      await accountsHost.close()
    }

    // Reopen after declined removal: still stored, registered and listed, then approve remove and reopen.
    backend.servers.clear()
    accountsHost = await openAccountsHost("after-decline")
    try {
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      expectStoredFixturetemp()
      expectServers(["elevenlabs-personal", "elevenlabs-work", "elevenlabs-fixturetemp"], new Map([...beforeServers, ["elevenlabs-fixturetemp", tempServerConfig]]), "reopen after decline")
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), accountsWithTemp, "reopen after decline")
      expectNoProviderWork("reopen after decline")

      const removeAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_remove", resource: "*", effect: "ask" },
      ])
      const storageBeforeRemove = durableFileText()
      const approvedRemove = await withReceivePermission(accountsHost.client, removeAsk, "once", "elevenlabs.accounts_remove", removeResources, () =>
        accountsHost.rpc("accounts_remove", removeInput, removeAsk),
        () => {
          expect(durableFileText()).toBe(storageBeforeRemove)
          expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
          expect(canonicalJson(backend.state)).toBe(initialState)
          expectNoProviderWork("pre-reply remove")
        },
      )
      expectSingleAsk(approvedRemove, "elevenlabs.accounts_remove", removeResources, "once")
      expect(approvedRemove.value.ok, `accounts_remove: ${approvedRemove.value.ok ? "" : approvedRemove.value.message}`).toBe(true)
      if (approvedRemove.value.ok) expect(approvedRemove.value.output).toEqual({ alias: "fixturetemp", name: "elevenlabs-fixturetemp", removed: true, problems: [] })
      expect(durableRecords()).toEqual([])
      expect(durableFileText()).toBe(JSON.stringify({ "accounts.dynamic.v1": [] }))
      expectServers(["elevenlabs-personal", "elevenlabs-work"], beforeServers, "approved remove")
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), beforeAccounts, "approved remove")
      expect(canonicalJson(backend.state)).toBe(initialState)
      expectNoProviderWork("approved remove")
    } finally {
      await accountsHost.close()
    }

    // Reopen after removal: removed durable record stays removed, no registration or alias returns.
    backend.servers.clear()
    accountsHost = await openAccountsHost("after-remove")
    try {
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      expect(durableRecords()).toEqual([])
      expect(durableFileText()).toBe(JSON.stringify({ "accounts.dynamic.v1": [] }))
      expectServers(["elevenlabs-personal", "elevenlabs-work"], beforeServers, "reopen after remove")
      expectAccountEntries(await accountsHost.rpc("accounts_list", {}, allowed), beforeAccounts, "reopen after remove")
      expect(canonicalJson(backend.state)).toBe(initialState)
      expectNoProviderWork("reopen after remove")
    } finally {
      await accountsHost.close()
    }
    backend.storageFile = undefined

    // Conversations cursor: full event envelopes and ordered provider attempts for two nonempty pages, time
    // filtering that excludes earlier events, refusal negatives with unchanged state and no provider attempts,
    // continuation across restarts, a terminal cursor after another restart, and a newly added row after that.
    resetFixtureBackend(backend, { clearStorage: true, resetServers: true, resetOwners: true })
    const cursorBase = join(base, "cursor")
    const cursorOptions = { base: cursorBase, database: "cursor-first.db", config: join(cursorBase, "config"), work: "work-first", pluginOptions }
    const initialRows = structuredClone(fixtureState(backend).accounts)
    const workRows = initialRows.work.conversations
    const personalRows = initialRows.personal.conversations
    const work1 = workRows[0]!
    const work2 = workRows[1]!
    const work3 = workRows[2]!
    const personal1 = personalRows[0]!
    const sinceStart = Date.parse("2026-11-18T00:00:00Z")
    const since1100 = Date.parse("2026-11-18T11:00:00Z")
    const since1300 = Date.parse("2026-11-18T13:00:00Z")
    const since1110 = Date.parse("2026-11-18T11:10:00Z")
    const sinceFuture = Date.parse("2030-01-01T00:00:00Z")
    const pageOf = (answer: RpcAnswer, label: string): FullEventPage => {
      expect(answer.ok, `${label}: ${answer.ok ? "" : answer.message}`).toBe(true)
      if (!answer.ok) throw new Error(`${label} failed: ${answer.code}: ${answer.message}`)
      return answer.output as FullEventPage
    }
    let firstCursor = ""
    let terminalCursor = ""
    let personalCursor = ""
    let secondTerminalCursor = ""
    let cursorHost = await startFixtureHost(loaded, backend, cursorOptions)
    try {
      const allowed = await cursorHost.session([{ action: "*", resource: "*", effect: "allow" }])
      let mark = backend.attempts.length
      const first = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "work" }, allowed), "first work page")
      expectFullEventPage(first, "work", [work1], true)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", sinceStart))
      firstCursor = first.cursor

      mark = backend.attempts.length
      const second = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed), "second work page")
      expectFullEventPage(second, "work", [work2], true)
      expect(second.cursor).not.toBe(firstCursor)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work1.start_time_unix_secs * 1000))

      mark = backend.attempts.length
      const third = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: second.cursor, limit: 1, account: "work" }, allowed), "third work page")
      expectFullEventPage(third, "work", [work3], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work2.start_time_unix_secs * 1000))
      terminalCursor = third.cursor

      mark = backend.attempts.length
      const terminal = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: terminalCursor, limit: 1, account: "work" }, allowed), "terminal cursor page")
      expectFullEventPage(terminal, "work", [], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work3.start_time_unix_secs * 1000))

      mark = backend.attempts.length
      const filtered = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T11:00:00Z", limit: 10, account: "work" }, allowed), "time filtered work events")
      expectFullEventPage(filtered, "work", [work2, work3], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", since1100))

      mark = backend.attempts.length
      const later = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T13:00:00Z", limit: 10, account: "work" }, allowed), "late time filtered work events")
      expectFullEventPage(later, "work", [work3], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", since1300))

      mark = backend.attempts.length
      const empty = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2030-01-01T00:00:00Z", limit: 10, account: "work" }, allowed), "future empty events")
      expectFullEventPage(empty, "work", [], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", sinceFuture))

      mark = backend.attempts.length
      const personal = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "personal" }, allowed), "personal page")
      expectFullEventPage(personal, "personal", [personal1], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("personal", sinceStart))
      personalCursor = personal.cursor

      mark = backend.attempts.length
      const personalFiltered = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T11:10:00Z", limit: 10, account: "personal" }, allowed), "time filtered personal events")
      expectFullEventPage(personalFiltered, "personal", [], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("personal", since1110))

      const expectRefusal = async (label: string, input: Readonly<Record<string, unknown>>, code: string | RegExp): Promise<void> => {
        const beforeState = canonicalJson(backend.state)
        const attemptMark = backend.attempts.length
        const effectMark = backend.effects.length
        const fetchMark = backend.fetchAttemptLog.length
        const answer = await cursorHost.rpc("events_list", input, allowed)
        expect(answer.ok, label).toBe(false)
        if (!answer.ok) {
          if (typeof code === "string") expect(answer.code, label).toBe(code)
          else expect(answer.code, label).toMatch(code)
        }
        expect(canonicalJson(backend.state), `${label} unchanged fixture state`).toBe(beforeState)
        expect(backend.attempts.length, `${label} provider attempts unchanged`).toBe(attemptMark)
        expect(backend.effects.length, `${label} effects unchanged`).toBe(effectMark)
        expect(backend.fetchAttemptLog.length, `${label} fetch log unchanged`).toBe(fetchMark)
      }
      await expectRefusal("cross account cursor", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "personal" }, "CURSOR_INVALID")
      await expectRefusal("cross account personal cursor", { source: "elevenlabs", cursor: personalCursor, limit: 1, account: "work" }, "CURSOR_INVALID")
      await expectRefusal("tampered cursor", { source: "elevenlabs", cursor: `not-a-valid-cursor-${firstCursor}`, limit: 1, account: "work" }, "CURSOR_INVALID")
      await expectRefusal("wrong source", { source: "other", limit: 1, account: "work" }, "SOURCE_UNKNOWN")
      await expectRefusal("invalid limit", { source: "elevenlabs", limit: 0, account: "work" }, /INPUT_INVALID|rpc\.invalid_input/)
      expect(backend.effects).toEqual([])
      expect(backend.fetchAttemptLog).toEqual([])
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
      let mark = backend.attempts.length
      const resumed = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed), "restarted cursor")
      expectFullEventPage(resumed, "work", [work2], true)
      expect(resumed.cursor).not.toBe(firstCursor)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work1.start_time_unix_secs * 1000))

      mark = backend.attempts.length
      const thirdRestart = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: resumed.cursor, limit: 1, account: "work" }, allowed), "third restarted page")
      expectFullEventPage(thirdRestart, "work", [work3], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work2.start_time_unix_secs * 1000))
      secondTerminalCursor = thirdRestart.cursor

      mark = backend.attempts.length
      const terminalAfterRestart = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: terminalCursor, limit: 1, account: "work" }, allowed), "terminal cursor after restart")
      expectFullEventPage(terminalAfterRestart, "work", [], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work3.start_time_unix_secs * 1000))

      mark = backend.attempts.length
      const fresh = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 10, account: "work" }, allowed), "fresh work events after restart")
      expectFullEventPage(fresh, "work", [work1, work2, work3], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", sinceStart))

      mark = backend.attempts.length
      const filteredAfterRestart = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T11:00:00Z", limit: 10, account: "work" }, allowed), "time filtered after restart")
      expectFullEventPage(filteredAfterRestart, "work", [work2, work3], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", since1100))
      expect(backend.effects).toEqual([])
      expect(backend.fetchAttemptLog).toEqual([])
    } finally {
      await cursorHost.close()
    }

    // Another restart resumes the terminal cursor: empty first, then a newly added row after the terminal position,
    // then the new terminal cursor, with every refusal leaving the complete state and attempt trace unchanged.
    backend.servers.clear()
    cursorHost = await startFixtureHost(loaded, backend, {
      base: cursorBase,
      database: "cursor-third.db",
      config: join(cursorBase, "config"),
      work: "work-third",
      pluginOptions,
    })
    try {
      const allowed = await cursorHost.session([{ action: "*", resource: "*", effect: "allow" }])
      let mark = backend.attempts.length
      const terminalResumed = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: secondTerminalCursor, limit: 1, account: "work" }, allowed), "terminal cursor after another restart")
      expectFullEventPage(terminalResumed, "work", [], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work3.start_time_unix_secs * 1000))

      const work4: FixtureConversationRow = {
        conversation_id: "conv_work_4",
        start_time_unix_secs: 1_795_100_000,
        agent_id: "agent_1",
        agent_name: "Fixture Agent One",
        status: "done",
        call_successful: "success",
        direction: "inbound",
      }
      const conversations = (backend.state["accounts"] as { work: { conversations: FixtureConversationRow[] } }).work.conversations
      conversations.push(work4)
      mark = backend.attempts.length
      const addedAfterTerminal = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: secondTerminalCursor, limit: 1, account: "work" }, allowed), "new row after terminal cursor")
      expectFullEventPage(addedAfterTerminal, "work", [work4], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work3.start_time_unix_secs * 1000))

      mark = backend.attempts.length
      const newTerminal = pageOf(await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: addedAfterTerminal.cursor, limit: 1, account: "work" }, allowed), "terminal after new row")
      expectFullEventPage(newTerminal, "work", [], false)
      expect(attemptKeys(backend.attempts.slice(mark))).toEqual(expectedEventAttempts("work", work4.start_time_unix_secs * 1000))

      const beforeSwapState = canonicalJson(backend.state)
      backend.owners.work = { id: "cred-work-swapped", label: "Swapped sign-in" }
      const attemptMark = backend.attempts.length
      const effectMark = backend.effects.length
      const fetchMark = backend.fetchAttemptLog.length
      const ownerSwap = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed)
      expect(ownerSwap).toMatchObject({ ok: false, code: "ACCOUNT_MISMATCH" })
      const terminalOwnerSwap = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: secondTerminalCursor, limit: 1, account: "work" }, allowed)
      expect(terminalOwnerSwap).toMatchObject({ ok: false, code: "ACCOUNT_MISMATCH" })
      const stillCrossed = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "personal" }, allowed)
      expect(stillCrossed).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
      const tamperedAfterRestart = await cursorHost.rpc("events_list", { source: "elevenlabs", cursor: `not-a-valid-cursor-${secondTerminalCursor}`, limit: 1, account: "work" }, allowed)
      expect(tamperedAfterRestart).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
      expect(canonicalJson(backend.state), "refusals leave fixture state unchanged").toBe(beforeSwapState)
      expect(backend.attempts.length, "refusals make no provider attempts").toBe(attemptMark)
      expect(backend.effects.length, "refusals record no effects").toBe(effectMark)
      expect(backend.fetchAttemptLog.length, "refusals make no fetches").toBe(fetchMark)
    } finally {
      await cursorHost.close()
    }
  } finally {
    restoreFixtureFetch()
    if (previousDataHome === undefined) delete process.env["XDG_DATA_HOME"]
    else process.env["XDG_DATA_HOME"] = previousDataHome
  }
  } finally {
    rmSync(packed.stage, { recursive: true, force: true })
    rmSync(proofWork, { recursive: true, force: true })
  }
}
