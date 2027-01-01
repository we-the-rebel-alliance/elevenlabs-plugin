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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs"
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
}

export interface FixtureBackend {
  readonly state: Record<string, unknown>
  readonly effects: SyntheticEffectInput[]
  readonly attempts: FixtureAttempt[]
  readonly fetchAttempts: string[]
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
        backend.attempts.push({ alias, tool: toolName, input: args })
        const answer = await callElevenLabsMcp(
          { server, account: alias, tool: toolName, arguments: args },
          {
            state: backend.state,
            account: alias,
            credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
            recordEffect: (effect) => backend.effects.push(effect),
          },
        )
        return { output: answer }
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
              get: async (key: string) => backend.storage.get(key),
              set: async (key: string, value: unknown) => void backend.storage.set(key, value),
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

function answerPermissions(client: Client, sessionID: string, decision: "once" | "reject"): { readonly replied: () => number; readonly stop: () => Promise<void> } {
  let replied = 0
  let done = false
  const seen = new Set<string>()
  const permissions = (
    client as unknown as {
      readonly permission?: {
        list(input: { readonly sessionID: string }): Promise<unknown>
        reply(input: { readonly sessionID: string; readonly requestID: string; readonly decision: string }): Promise<unknown>
      }
    }
  ).permission
  const loop = (async () => {
    while (!done && permissions !== undefined) {
      let listed: unknown
      try {
        listed = await permissions.list({ sessionID })
      } catch {
        await sleep(5)
        continue
      }
      const rows = (Array.isArray(listed) ? listed : ((listed as { readonly data?: unknown[] } | undefined)?.data ?? [])) as readonly Record<string, unknown>[]
      for (const row of rows) {
        if (typeof row["id"] !== "string" || seen.has(row.id)) continue
        seen.add(row.id)
        replied += 1
        await permissions.reply({ sessionID, requestID: row.id, decision }).catch(() => undefined)
      }
      if (!done) await sleep(5)
    }
  })()
  return {
    replied: () => replied,
    stop: async () => {
      done = true
      await loop.catch(() => undefined)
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

function withReceivePermission<T>(
  client: Client,
  sessionID: string,
  decision: "once" | "reject",
  run: () => Promise<T>,
): Promise<{ readonly value: T; readonly replied: number }> {
  const answerer = answerPermissions(client, sessionID, decision)
  return run()
    .then(async (value) => {
      await answerer.stop()
      return { value, replied: answerer.replied() }
    })
    .catch(async (error) => {
      await answerer.stop()
      throw error
    })
}

async function withFixtureFetch<T>(backend: FixtureBackend, run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    if (url !== ELEVENLABS_SAVE_MEDIA_URL) return original(input, init)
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
    const answer = elevenLabsFixtureFetch(
      { url, method, headers, body: "", json: undefined },
      {
        state: backend.state,
        account: "work",
        credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
        recordEffect: (effect) => backend.effects.push(effect),
      },
    )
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
    // Every action pair: undeclared input, effect-free preview, explicit declined ask, approved ask, exact effect and
    // state transition, attempt/effect counts, replay with no second attempt, and the one actual disposable file.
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

        const invalid = await actionsHost.rpc(action.preview, { account: "work", ...actionInput, __undeclared_argument: "sentinel" }, allowed)
        expect(invalid.ok, `${action.id} undeclared preview argument`).toBe(false)
        expect(backend.effects, `${action.id} invalid preview effects`).toEqual([])
        expect(backend.attempts, `${action.id} invalid preview attempts`).toEqual([])
        expect(canonicalJson(backend.state), `${action.id} invalid preview state`).toBe(canonicalJson(before))

        const preview = await actionsHost.rpc(action.preview, { account: "work", ...actionInput }, allowed)
        expect(preview.ok, `${action.id} preview: ${preview.ok ? "" : preview.message}`).toBe(true)
        expect(backend.effects, `${action.id} preview effects`).toEqual([])
        expect(backend.attempts, `${action.id} preview attempts`).toEqual([])
        expect(backend.fetchAttempts, `${action.id} preview fetch attempts`).toEqual([])
        expect(canonicalJson(backend.state), `${action.id} preview state`).toBe(canonicalJson(before))
        const planId = planIdOf(preview)

        const askRules = [
          { action: "*", resource: "*", effect: "allow" },
          { action: `elevenlabs.${action.commit}`, resource: "*", effect: "ask" },
        ]
        const askSession = await actionsHost.session(askRules)
        const declined = await withReceivePermission(actionsHost.client, askSession, "reject", () =>
          actionsHost.rpc(action.commit, { planId }, askSession),
        )
        expect(declined.replied, `${action.id} declined ask count`).toBe(1)
        expect(declined.value.ok, `${action.id} declined commit`).toBe(false)
        if (!declined.value.ok) expect(declined.value.code, `${action.id} declined code`).toBe("PERMISSION_DENIED")
        expect(backend.effects, `${action.id} declined effects`).toEqual([])
        expect(backend.attempts, `${action.id} declined provider attempts`).toEqual([])
        expect(backend.fetchAttempts, `${action.id} declined fetch attempts`).toEqual([])
        expect(canonicalJson(backend.state), `${action.id} declined state`).toBe(canonicalJson(before))
        if (action.id === "elevenlabs.media.save") expect(existsSync(join(mediaRoot, ELEVENLABS_SAVE_MEDIA_NAME))).toBe(false)

        const approved = await withFixtureFetch(backend, () =>
          withReceivePermission(actionsHost.client, askSession, "once", () =>
            actionsHost.rpc(action.commit, { planId }, askSession),
          ),
        )
        expect(approved.replied, `${action.id} approved ask count`).toBe(1)
        const approvedValue = approved.value
        expect(approvedValue.ok, `${action.id} approved commit: ${approvedValue.ok ? "" : approvedValue.message}`).toBe(true)
        expect(backend.effects, `${action.id} approved effects`).toHaveLength(1)
        expect(effectProblems(backend.effects, before, fixtureState(backend), expected), `${action.id} effect proof`).toEqual([])
        expect(stateProblems(before, fixtureState(backend), expected), `${action.id} state proof`).toEqual([])
        expect(canonicalJson(fixtureState(backend).accounts.personal), `${action.id} personal isolation`).toBe(canonicalJson(before.accounts.personal))
        if (action.id === "elevenlabs.media.save") {
          expect(backend.attempts).toEqual([])
          expect(backend.fetchAttempts).toEqual([ELEVENLABS_SAVE_MEDIA_URL])
          const filePath = join(mediaRoot, ELEVENLABS_SAVE_MEDIA_NAME)
          expect(existsSync(filePath), "save_media wrote the file").toBe(true)
          expect(readFileSync(filePath, "utf8")).toBe(ELEVENLABS_SAVE_MEDIA_CONTENT)
          expect(sha256(readFileSync(filePath))).toBe(ELEVENLABS_SAVE_MEDIA_SHA256)
          expect(savedOutputPath(approvedValue.ok ? approvedValue.output : undefined)).toBe(filePath)
        } else {
          expect(backend.attempts, `${action.id} approved provider attempts`).toHaveLength(1)
          expect(backend.fetchAttempts, `${action.id} approved fetch attempts`).toEqual([])
          expect(backend.attempts[0]?.alias).toBe("work")
          expect(backend.attempts[0]?.tool).toBe(expected.operation.slice("elevenlabs.".length))
          const expectedToolArgs = ELEVENLABS_ACTION_INPUTS[action.id]
          if (action.id === "elevenlabs.agent-create") {
            expect(backend.attempts[0]?.input).toMatchObject({ prompt: expectedToolArgs?.["prompt"], name: expectedToolArgs?.["name"], tags: expectedToolArgs?.["tags"] })
          }
        }
        const afterApproved = structuredClone(fixtureState(backend))
        const approvedEffects = backend.effects.length
        const approvedAttempts = backend.attempts.length
        const approvedFetches = backend.fetchAttempts.length
        const replay = await withFixtureFetch(backend, () => actionsHost.rpc(action.commit, { planId }, allowed))
        expect(replay.ok, `${action.id} replay`).toBe(true)
        if (replay.ok && approvedValue.ok) expect(replay.output, `${action.id} replay answer`).toEqual(approvedValue.output)
        expect(canonicalJson(fixtureState(backend)), `${action.id} replay state`).toBe(canonicalJson(afterApproved))
        expect(backend.effects, `${action.id} replay effects`).toHaveLength(approvedEffects)
        expect(backend.attempts, `${action.id} replay attempts`).toHaveLength(approvedAttempts)
        expect(backend.fetchAttempts, `${action.id} replay fetch attempts`).toHaveLength(approvedFetches)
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
    } finally {
      await actionsHost.close()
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

    // Dynamic host-local accounts: add one disposable alias, decline removal, approve removal, preserve complete sibling
    // identities and server configs before and after, with zero provider attempts or effects throughout.
    resetFixtureBackend(backend, { clearStorage: true, resetServers: true, resetOwners: true })
    const accountsHost = await host("accounts")
    try {
      const allowed = await accountsHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const before = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(before.ok).toBe(true)
      if (!before.ok) throw new Error("accounts_list failed")
      const beforeAccounts = (before.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts
      expect(beforeAccounts.map((entry) => entry["account"])).toEqual(["work", "personal"])
      const beforeServers = new Map(backend.servers)
      const addInput = ELEVENLABS_FIXTURE_INPUTS["accounts_add"]!
      const removeInput = ELEVENLABS_FIXTURE_INPUTS["accounts_remove"]!
      expect(addInput).toEqual({ alias: "fixturetemp", profile: { region: "in" }, label: "Fixture Studio" })
      expect(removeInput).toEqual({ alias: "fixturetemp" })

      const added = await accountsHost.rpc("accounts_add", addInput, allowed)
      expect(added.ok, `accounts_add: ${added.ok ? "" : added.message}`).toBe(true)
      if (added.ok) expect(added.output).toMatchObject({ alias: "fixturetemp", name: "elevenlabs-fixturetemp", problems: [] })
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
      expect(backend.servers.get("elevenlabs-fixturetemp")).toMatchObject({ type: "remote", url: REGIONS.in })
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])
      expect(backend.fetchAttempts).toEqual([])

      const listed = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(listed.ok).toBe(true)
      if (listed.ok) {
        const entries = (listed.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts
        expect(entries.map((entry) => entry["account"])).toEqual(["work", "personal", "fixturetemp"])
        expect(entries.slice(0, 2)).toEqual(beforeAccounts)
        expect(entries[2]).toMatchObject({ account: "fixturetemp", server: "elevenlabs-fixturetemp", region: "in", active: false })
      }

      const removeAsk = await accountsHost.session([
        { action: "*", resource: "*", effect: "allow" },
        { action: "elevenlabs.accounts_remove", resource: "*", effect: "ask" },
      ])
      const declined = await withReceivePermission(accountsHost.client, removeAsk, "reject", () =>
        accountsHost.rpc("accounts_remove", removeInput, removeAsk),
      )
      expect(declined.replied).toBe(1)
      expect(declined.value.ok).toBe(false)
      if (!declined.value.ok) expect(declined.value.code).toBe("PERMISSION_DENIED")
      const stillListed = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(stillListed.ok).toBe(true)
      if (stillListed.ok) expect((stillListed.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts.map((entry) => entry["account"])).toEqual(["work", "personal", "fixturetemp"])
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(true)
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])

      const approved = await withReceivePermission(accountsHost.client, removeAsk, "once", () =>
        accountsHost.rpc("accounts_remove", removeInput, removeAsk),
      )
      expect(approved.replied).toBe(1)
      expect(approved.value.ok, `accounts_remove: ${approved.value.ok ? "" : approved.value.message}`).toBe(true)
      if (approved.value.ok) expect(approved.value.output).toMatchObject({ alias: "fixturetemp", name: "elevenlabs-fixturetemp", removed: true, problems: [] })
      expect(backend.servers.has("elevenlabs-fixturetemp")).toBe(false)
      expect([...backend.servers.keys()].sort()).toEqual([...beforeServers.keys()].sort())
      for (const [name, config] of beforeServers) expect(backend.servers.get(name)).toEqual(config)
      const after = await accountsHost.rpc("accounts_list", {}, allowed)
      expect(after.ok).toBe(true)
      if (after.ok) expect((after.output as { readonly accounts: readonly Record<string, unknown>[] }).accounts).toEqual(beforeAccounts)
      expect(backend.effects).toEqual([])
      expect(backend.attempts).toEqual([])
      expect(backend.fetchAttempts).toEqual([])
    } finally {
      await accountsHost.close()
    }

    // Conversations cursor: two distinct nonempty pages, a restart with no lost ids, cross-alias refusal and owner-swap.
    resetFixtureBackend(backend, { clearStorage: true, resetServers: true, resetOwners: true })
    const cursorBase = join(base, "cursor")
    const cursorOptions = { base: cursorBase, database: "cursor-first.db", config: join(cursorBase, "config"), work: "work-first", pluginOptions }
    let firstCursor = ""
    let firstCursorHost = await startFixtureHost(loaded, backend, cursorOptions)
    const allWorkIds: string[] = []
    try {
      const allowed = await firstCursorHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const first = await firstCursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "work" }, allowed)
      expect(first.ok, `first work page: ${first.ok ? "" : first.message}`).toBe(true)
      if (!first.ok) throw new Error("first work page failed")
      const firstPage = first.output as { readonly events: readonly { readonly external_id: string }[]; readonly cursor: string; readonly more: boolean }
      expect(firstPage.events.map((event) => event.external_id)).toEqual(["conv_work_1"])
      expect(firstPage.more).toBe(true)
      expect(typeof firstPage.cursor).toBe("string")
      expect(firstPage.cursor.length).toBeGreaterThan(0)
      firstCursor = firstPage.cursor
      allWorkIds.push(...firstPage.events.map((event) => event.external_id))
      const second = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed)
      expect(second.ok).toBe(true)
      if (!second.ok) throw new Error("second work page failed")
      const secondPage = second.output as { readonly events: readonly { readonly external_id: string }[]; readonly cursor: string; readonly more: boolean }
      expect(secondPage.events.map((event) => event.external_id)).toEqual(["conv_work_2"])
      expect(secondPage.cursor).not.toBe(firstCursor)
      expect(secondPage.more).toBe(true)
      allWorkIds.push(...secondPage.events.map((event) => event.external_id))
      const third = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: secondPage.cursor, limit: 1, account: "work" }, allowed)
      expect(third.ok).toBe(true)
      if (!third.ok) throw new Error("third work page failed")
      const thirdPage = third.output as { readonly events: readonly { readonly external_id: string }[]; readonly more: boolean }
      expect(thirdPage.events.map((event) => event.external_id)).toEqual(["conv_work_3"])
      expect(thirdPage.more).toBe(false)
      allWorkIds.push(...thirdPage.events.map((event) => event.external_id))
      expect(allWorkIds).toEqual(["conv_work_1", "conv_work_2", "conv_work_3"])
      expect(new Set(allWorkIds).size).toBe(allWorkIds.length)

      const personal = await firstCursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "personal" }, allowed)
      expect(personal.ok).toBe(true)
      if (!personal.ok) throw new Error("personal page failed")
      const personalOutput = personal.output as { readonly events: readonly { readonly external_id: string }[]; readonly cursor: string }
      expect(personalOutput.events.map((event) => event.external_id)).toEqual(["conv_personal_1"])
      const crossWork = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "personal" }, allowed)
      expect(crossWork).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
      const crossPersonal = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: personalOutput.cursor, limit: 1, account: "work" }, allowed)
      expect(crossPersonal).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
    } finally {
      await firstCursorHost.close()
    }
    backend.servers.clear()
    firstCursorHost = await startFixtureHost(loaded, backend, {
      base: cursorBase,
      database: "cursor-second.db",
      config: join(cursorBase, "config"),
      work: "work-second",
      pluginOptions,
    })
    try {
      const allowed = await firstCursorHost.session([{ action: "*", resource: "*", effect: "allow" }])
      const resumed = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed)
      expect(resumed.ok, `restarted cursor: ${resumed.ok ? "" : resumed.message}`).toBe(true)
      if (!resumed.ok) throw new Error("restarted cursor failed")
      const resumedPage = resumed.output as { readonly events: readonly { readonly external_id: string }[]; readonly cursor: string; readonly more: boolean }
      expect(resumedPage.events.map((event) => event.external_id)).toEqual(["conv_work_2"])
      expect(resumedPage.cursor).not.toBe(firstCursor)
      const thirdRestart = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: resumedPage.cursor, limit: 1, account: "work" }, allowed)
      expect(thirdRestart.ok).toBe(true)
      if (thirdRestart.ok) expect((thirdRestart.output as { readonly events: readonly { readonly external_id: string }[] }).events.map((event) => event.external_id)).toEqual(["conv_work_3"])
      const fresh = await firstCursorHost.rpc("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 10, account: "work" }, allowed)
      expect(fresh.ok).toBe(true)
      if (fresh.ok) {
        const freshIds = (fresh.output as { readonly events: readonly { readonly external_id: string }[] }).events.map((event) => event.external_id)
        expect(freshIds).toEqual(["conv_work_1", "conv_work_2", "conv_work_3"])
        expect(new Set(freshIds).size).toBe(freshIds.length)
      }
      backend.owners.work = { id: "cred-work-swapped", label: "Swapped sign-in" }
      const ownerSwap = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "work" }, allowed)
      expect(ownerSwap).toMatchObject({ ok: false, code: "ACCOUNT_MISMATCH" })
      const stillCrossed = await firstCursorHost.rpc("events_list", { source: "elevenlabs", cursor: firstCursor, limit: 1, account: "personal" }, allowed)
      expect(stillCrossed).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
    } finally {
      await firstCursorHost.close()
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
