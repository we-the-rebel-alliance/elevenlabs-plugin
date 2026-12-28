import { createHash, randomUUID } from "node:crypto"
import type { Plugin } from "@opencode/plugin"
import { toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { accountName, redactReason, type AccountProfile, type AccountSignal } from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { Owner } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { ProviderError, reasonOf } from "../errors.ts"
import type { McpActionAllowance } from "@we-the-rebel-alliance/plugin-contract/register"
import { saveMedia, type Saved, type SaveInput } from "./media.ts"

/**
 * ElevenLabs' hosted MCP server, one address per region. `global` is the default; every address is fixed here, so no
 * plugin option can point a server anywhere else. This module is the one place the provider's URLs are named.
 */
export const REGIONS = {
  global: "https://api.elevenlabs.io/v1/mcp",
  us: "https://api.us.elevenlabs.io/v1/mcp",
  eu: "https://api.eu.residency.elevenlabs.io/v1/mcp",
  in: "https://api.in.residency.elevenlabs.io/v1/mcp",
  sg: "https://api.sg.residency.elevenlabs.io/v1/mcp",
} as const

type Region = keyof typeof REGIONS
const REGION_VALUES = Object.keys(REGIONS) as readonly Region[]
const DEFAULT_REGION: Region = "global"

/** The five regions a profile may name, or the default one. */
function regionOf(profile: AccountProfile["profile"]): Region {
  const named = (profile as { readonly region?: unknown } | undefined)?.region
  return typeof named === "string" && (REGION_VALUES as readonly string[]).includes(named) ? (named as Region) : DEFAULT_REGION
}

/** The endpoint one alias's server reads. */
export const endpointFor = (profile: AccountProfile["profile"]): string => REGIONS[regionOf(profile)]

/**
 * The scopes OpenCode asks for. ElevenLabs advertises eight and this plugin has no advertising tool, so the set is the
 * seven ElevenLabs' own MCP client asks for. OpenCode sends `oauth.scope` as written when it is set, and `probe` reports
 * the same seven as the most a credential can hold, so both read this one list.
 */
export const OAUTH_SCOPE_LIST: readonly string[] = [
  "convai_read",
  "convai_write",
  "text_to_speech",
  "speech_history_read",
  "flows",
  "image_video_generation",
  "voice_generation",
]

const OAUTH_SCOPES = OAUTH_SCOPE_LIST.join(" ")

/** The only host a generated file's signed link may point at. */
export const MEDIA_HOSTS: readonly string[] = ["elevenlabsusercontent.com"]

/** Where save_media writes by default, and the largest file it writes. */
export const DEFAULT_MEDIA_ROOT = "~/Downloads/elevenlabs"
export const DEFAULT_MEDIA_BYTES = 200 * 1024 * 1024

/** Hard execution deadline in milliseconds for each vendor MCP tool call. */
const EXECUTION_TIMEOUT_MS = 120_000

/** The MCP server config for one alias's profile, named by the accounts module. */
export function serverConfig(profile: AccountProfile["profile"], oauth: Readonly<Record<string, unknown>> = {}) {
  return {
    type: "remote" as const,
    url: endpointFor(profile),
    oauth: { scope: OAUTH_SCOPES, ...oauth },
    timeout: { execution: EXECUTION_TIMEOUT_MS },
  }
}

/** The contract's owner for a sign-in ElevenLabs itself never names: scheme, the credential's id, `verified: false`. */
export function ownerOf(credential: { readonly id: unknown; readonly label?: unknown }): Owner {
  const id = String(credential.id ?? "").trim()
  const label = typeof credential.label === "string" ? credential.label.replace(/\p{Cc}+/gu, " ").trim() : ""
  return { id: `elevenlabs:credential:${encodeURIComponent(id)}`, label: label || "ElevenLabs sign-in", verified: false }
}

/** What a provider call knows: the session and agent it runs as, and the call's own source for an ask. */
export interface ToolCall {
  readonly sessionID: string
  readonly agent: string
  readonly messageID: string
  readonly id: string
  readonly signal?: AbortSignal
}

/** One ElevenLabs tool, by name, executed as the calling session: its answer's JSON. */
export type Read = (tool: string, input: Record<string, unknown>) => Promise<unknown>

type Tool = Awaited<ReturnType<Plugin.Context["tool"]["list"]>>[number]
type ToolResult = Awaited<ReturnType<Tool["execute"]>>

/** The part of the host context the provider reads. */
interface ProviderHost {
  readonly mcp: Pick<Plugin.Context["mcp"], "list">
  readonly integration: { readonly connection: Pick<Plugin.Context["integration"]["connection"], "active"> }
  readonly tool: Pick<Plugin.Context["tool"], "list">
  readonly permission: Pick<Plugin.Context["permission"], "assert">
}

/** Where a save writes and how much; setup decides both from the options. */
export interface MediaOptions {
  readonly root: string
  readonly maxBytes: number
  readonly hosts: readonly string[]
  readonly fetch?: typeof fetch
}

/** One configured account's non-secret summary for `accounts_list`. */
export interface AccountListEntry {
  readonly account: string
  readonly server: string
  readonly region: Region
  readonly integrationID?: string
  readonly credentialID?: string
  readonly label?: string
  readonly active: boolean
}

/** The alias, region, credential identity and local sign-in generation one account currently has. */
export interface AccountBinding {
  readonly alias: string
  readonly server: string
  readonly region: Region
  readonly integrationID: string
  readonly ownerID: string
  readonly generation: number
}

/** One plugin instance's view of ElevenLabs. */
export interface Provider {
  readonly media: MediaOptions
  nameOf(alias: string): string
  owner(alias: string): Promise<Owner>
  signal(alias: string): Promise<AccountSignal>
  accountInfo(alias: string, profile?: AccountProfile["profile"]): Promise<AccountListEntry>
  /** The current account binding of an alias: active credential identity, configured region and local generation. */
  binding(alias: string, profile?: AccountProfile["profile"]): Promise<AccountBinding>
  revoke(alias: string): void
  read(alias: string, call: ToolCall): Read
  /** The tools one action may run, by name, and no others: a plan and its commit assert only these operations. */
  tools(alias: string, call: ToolCall, operations: readonly string[]): Read
  assertDirectory(call: ToolCall, folder: string): Promise<void>
  save(input: SaveInput, call: ToolCall): Promise<Saved>
}

const plain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** Deterministic JSON with sorted object keys, so key order never changes a fingerprint. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((entry) => canonical(entry)).join(",")}]`
  if (plain(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`
  const scalar = JSON.stringify(value)
  return scalar === undefined ? "null" : scalar
}

/**
 * A change detector for active connection metadata. A changed fingerprint bumps the local generation and refuses old
 * plans; an unchanged fingerprint never proves the credential unchanged across a same-subject OAuth refresh. The
 * authoritative proof, when the host asserts one, is the grant revision checked by the handler binding.
 */
function connectionFingerprint(connection: unknown): string {
  return createHash("sha256").update(canonical(connection)).digest("hex")
}

/** The JSON an MCP result carries: its structured output, or its text parts parsed. */
function resultData(result: ToolResult | unknown): unknown {
  const value = result as { output?: unknown; content?: unknown }
  if (plain(value.output)) return value.output
  const parts =
    typeof value.content === "string"
      ? value.content
      : Array.isArray(value.content)
        ? value.content.flatMap((part) => (plain(part) && part["type"] === "text" && typeof part["text"] === "string" ? [part["text"]] : [])).join("\n")
        : typeof value.output === "string"
          ? value.output
          : ""
  try {
    return JSON.parse(parts) as unknown
  } catch {
    return undefined
  }
}

/** Where a person signs in to one alias's server. */
export const signInNext = (server: string) => `Open /mcps, choose ${server} and sign in, or run: opencode mcp auth ${server}.`
const STATUS_NEXT = "Read the plugin's status, and follow its next step."

/** Whether a provider `Tool.Error` line reports a rejected, missing or expired sign-in, without matching IDs, stack traces or counts. */
const AUTH_ERROR =
  /\b(?:http(?:\/\d(?:\.\d)?)?|status(?:[ _-]?code)?|code)(?:[ \t]*[:=][ \t]*|[ \t]+)401(?![0-9A-Za-z_-]|:\d)|(?:^|[\s([{"'])401(?:[ \t]*:(?!\d)|$|[)\]}"';!?]|[.,](?!\d)|[ \t]+(?:unauthori[sz]ed|unauthenticated|auth|invalid|expired|missing|sign|error|denied))|\bunauthori[sz]ed\b|\bunauthenticated\b|\binvalid_token\b|\bneeds?[ _-]+auth\b|\bneeds?[ _-]+sign[ _-]?in\b|\bsign[ _-]?in[ _-]+required\b/i

/** Whether a provider `Tool.Error` line reports rate limiting, without matching IDs, stack traces or unit counts. */
const RATE_LIMIT_ERROR =
  /\b(?:http(?:\/\d(?:\.\d)?)?|status(?:[ _-]?code)?|code)(?:[ \t]*[:=][ \t]*|[ \t]+)429(?![0-9A-Za-z_-]|:\d)|(?:^|[\s([{"'])429(?:[ \t]*:(?!\d)|$|[)\]}"';!?]|[.,](?!\d)|[ \t]+(?:too[ \t]+many|rate[ _-]?limit|slow[ \t]+down|retry|quota|throttl|error))|\brate[ _-]?limit|\btoo[ \t]+many[ \t]+requests\b/i

/** Parse a non-negative `retryAfterSec` hint from a provider error object or its message line. */
function retryAfterSecOf(error: Record<string, unknown>, rawLine: string): number | undefined {
  const direct = error["retryAfterSec"]
  if (typeof direct === "number" && Number.isFinite(direct) && direct >= 0) return direct
  const match = /\bretry[-_ ]after\s*[:=]\s*(\d+(?:\.\d+)?)\s*(?:s|sec(?:ond)?s?)?\b/i.exec(rawLine)
  if (match === null) return undefined
  const parsed = Number(match[1])
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

/** The tools `events_list` may run, and no others. */
const OPERATIONS: readonly string[] = ["agents_list_conversations", "agents_list", "agents_get"]

/**
 * A structural host permission refusal thrown before a provider tool is dispatched. Only a `Permission.*` error tag on
 * the error or its inner host cause proves the host refused the call itself: a vendor `Tool.Error` whose text says
 * "Permission denied" is a failure after dispatch, never a pre-dispatch host permission.
 */
function permissionRefusalOf(error: unknown): string | undefined {
  if (!plain(error)) return undefined
  const cause = plain(error["error"]) ? error["error"] : undefined
  const tag = typeof cause?.["_tag"] === "string" ? String(cause["_tag"]) : ""
  const ownTag = typeof error["_tag"] === "string" ? String(error["_tag"]) : ""
  const permissionTag = (value: string) => value.startsWith("Permission.") && value !== "Permission.NotFoundError" && value !== "Permission.AlreadyExistsError"
  if (!permissionTag(tag) && !permissionTag(ownTag)) return undefined
  const line = String(error["message"] ?? "").split(/\r?\n/, 1)[0] ?? ""
  return line === "" ? "the host's permission rules refused the call" : line
}

/**
 * One run of an alias's ElevenLabs tools, by name, checked against the operations the caller declared. Every failure
 * keeps the contract's own code: a missing tool, a server that is not connected and a rate limit each name their own
 * next step, so a model knows whether to sign in, wait or read the status.
 */
function toolRunner(plugin: string, host: ProviderHost, mcpAllowance: McpActionAllowance | undefined, serverOf: (alias: string) => Promise<{ readonly status?: { readonly status?: string } } | undefined>, alias: string, call: ToolCall, operations: readonly string[]): Read {
  const server = accountName(plugin, alias)
  let listed: readonly Tool[] | undefined
  return async (name, input) => {
    if (!operations.includes(name)) throw new Error(`this call runs only ${operations.join(", ")}, not ${name}`)
    call.signal?.throwIfAborted()
    listed ??= await host.tool.list()
    const tool = listed.find((entry) => entry.id === `${server}_${name}`)
    if (tool === undefined) {
      const state = (await serverOf(alias))?.status?.status
      if (state === "needs_auth") {
        throw new ProviderError("NEEDS_SIGN_IN", `${server} needs a sign-in`, signInNext(server))
      }
      if (state === "pending") {
        throw new ProviderError("UNAVAILABLE", `ElevenLabs' ${name} is not available: ${server} is still connecting`, "Ask again in a few seconds.")
      }
      throw new ProviderError(
        "UNAVAILABLE",
        `ElevenLabs' ${name} is not available: ${server} ${state === "connected" ? `lists no ${name}` : state === "failed" ? "could not connect" : "is not registered"}`,
        STATUS_NEXT,
      )
    }
    const innerId = `call_${randomUUID()}`
    const release = mcpAllowance?.dispatch(innerId, toolAction(server, name))
    let result: ToolResult
    try {
      result = await tool.execute(input as never, { ...call, id: innerId, progress: async () => undefined } as never)
    } catch (error) {
      if (call.signal?.aborted === true) throw error
      const permission = permissionRefusalOf(error)
      if (permission !== undefined) {
        throw new ProviderError("PERMISSION_DENIED", `ElevenLabs' ${name} was refused by the host's permission rules: ${permission}`, "Tell the person it was not done; do not work around the refusal.")
      }
      if (!plain(error) || error["_tag"] !== "Tool.Error" || error["error"] !== undefined) throw error
      const rawLine = String(error["message"] ?? "").split(/\r?\n/, 1)[0] ?? ""
      if (rawLine.startsWith(`MCP server "${server}" `)) {
        throw new ProviderError("UNAVAILABLE", `${server} is not connected`, STATUS_NEXT)
      }
      const line = redactReason(rawLine)
      if (AUTH_ERROR.test(rawLine)) {
        throw new ProviderError("NEEDS_SIGN_IN", `${server} needs a sign-in: ${line}`, signInNext(server))
      }
      if (RATE_LIMIT_ERROR.test(rawLine)) {
        const retryAfterSec = retryAfterSecOf(error, rawLine)
        throw new ProviderError("RATE_LIMITED", `ElevenLabs' ${name} was rate limited: ${line}`, "Wait a minute, then run the tool again.", retryAfterSec)
      }
      throw new ProviderError("UNAVAILABLE", `ElevenLabs' ${name} failed: ${line}`, STATUS_NEXT)
    } finally {
      release?.()
    }
    return resultData(result)
  }
}

/**
 * One plugin instance's provider. The credentials stay OpenCode's: the provider reads an alias's sign-in through the
 * host's MCP and integration APIs, and runs ElevenLabs' tools through the host's own executors, so each tool's
 * permission applies as well as the plugin's.
 */
export function createProvider(plugin: string, host: ProviderHost, media: MediaOptions, mcpAllowance?: McpActionAllowance): Provider {
  const nameOf = (alias: string) => accountName(plugin, alias)
  const cachedOwners = new Map<string, Owner>()
  const lastConnections = new Map<string, string>()
  const generations = new Map<string, number>()
  const bumpGeneration = (alias: string) => generations.set(alias, (generations.get(alias) ?? 0) + 1)

  const serverOf = async (alias: string) => (await host.mcp.list()).data.find((entry) => entry.name === nameOf(alias))

  const owner = async (alias: string): Promise<Owner> => {
    const server = await serverOf(alias)
    if (server?.integrationID === undefined) {
      throw new ProviderError("NEEDS_SIGN_IN", `${nameOf(alias)} has no sign-in to name`, signInNext(nameOf(alias)))
    }
    const connection = await host.integration.connection.active(server.integrationID).catch(() => undefined)
    const active = connection as unknown as { readonly type?: string; readonly id?: unknown; readonly label?: unknown; readonly account?: unknown } | undefined
    const credentialId = active?.type === "credential" ? active.id : active?.account
    if (String(credentialId ?? "").trim() === "") {
      throw new ProviderError("NEEDS_SIGN_IN", `${nameOf(alias)} has no active credential`, signInNext(nameOf(alias)))
    }
    const resolvedOwner = ownerOf({ id: credentialId, label: active?.type === "credential" ? active.label : undefined })
    const fingerprint = connectionFingerprint(connection)
    const previous = lastConnections.get(alias)
    if (previous !== undefined && previous !== fingerprint) bumpGeneration(alias)
    lastConnections.set(alias, fingerprint)
    cachedOwners.set(alias, resolvedOwner)
    return resolvedOwner
  }

  const signal = async (alias: string): Promise<AccountSignal> => {
    const server = await serverOf(alias)
    if (server === undefined) {
      return { state: "needs_sign_in", reason: `${nameOf(alias)} is not registered; check the plugin's options.` }
    }
    const status = (server as unknown as { readonly status?: { readonly status?: string; readonly error?: string } }).status
    if (status === undefined) {
      try {
        return { state: "ready", owner: await owner(alias) }
      } catch (error) {
        return { state: "needs_sign_in", reason: reasonOf(error) }
      }
    }
    switch (status.status) {
      case "connected":
        try {
          return { state: "ready", owner: await owner(alias) }
        } catch (error) {
          return { state: "needs_sign_in", reason: reasonOf(error) }
        }
      case "needs_auth":
        return { state: "needs_sign_in", reason: `${nameOf(alias)} needs a sign-in.` }
      case "failed":
        return { state: "error", reason: status.error ?? "" }
      case "disabled":
        return { state: "error", reason: `${nameOf(alias)} is disabled.` }
      case "pending":
        return { state: "error", reason: "the server is still connecting" }
      default:
        return { state: "error", reason: `${nameOf(alias)} reported unexpected status ${status.status ?? "unknown"}.` }
    }
  }

  const accountInfo = async (alias: string, profile?: AccountProfile["profile"]): Promise<AccountListEntry> => {
    const region = regionOf(profile)
    const server = await serverOf(alias).catch(() => undefined)
    const integrationID = typeof server?.integrationID === "string" && server.integrationID !== "" ? server.integrationID : undefined
    const connection = integrationID === undefined ? undefined : await host.integration.connection.active(integrationID).catch(() => undefined)
    const credential = connection?.type === "credential" ? connection : undefined
    const credentialID = credential !== undefined && typeof credential.id === "string" && credential.id.trim() !== "" ? credential.id : undefined
    const rawLabel = credentialID !== undefined && typeof credential?.label === "string" ? credential.label.replace(/\p{Cc}+/gu, " ").trim() : ""
    const cached = cachedOwners.get(alias)
    const label = rawLabel !== "" ? rawLabel : cached?.label
    const active = server?.status?.status === "connected" && credentialID !== undefined
    return {
      account: alias,
      server: nameOf(alias),
      region,
      ...(integrationID === undefined ? {} : { integrationID }),
      ...(credentialID === undefined ? {} : { credentialID }),
      ...(label === undefined || label === "" ? {} : { label }),
      active,
    }
  }

  const binding = async (alias: string, profile?: AccountProfile["profile"]): Promise<AccountBinding> => {
    const server = await serverOf(alias).catch(() => undefined)
    const integrationID = typeof server?.integrationID === "string" && server.integrationID !== "" ? server.integrationID : "none"
    let ownerID = "elevenlabs:unauthenticated"
    if (integrationID !== "none") {
      try {
        const resolvedOwner = await owner(alias)
        ownerID = resolvedOwner.id
      } catch (error) {
        if (!(error instanceof ProviderError) || error.code !== "NEEDS_SIGN_IN") throw error
      }
    }
    return {
      alias,
      server: nameOf(alias),
      region: regionOf(profile),
      integrationID,
      ownerID,
      generation: generations.get(alias) ?? 0,
    }
  }

  const revoke = (alias: string): void => {
    cachedOwners.delete(alias)
    lastConnections.delete(alias)
    bumpGeneration(alias)
  }

  const read = (alias: string, call: ToolCall): Read => toolRunner(plugin, host, mcpAllowance, serverOf, alias, call, OPERATIONS)
  const tools = (alias: string, call: ToolCall, operations: readonly string[]): Read => toolRunner(plugin, host, mcpAllowance, serverOf, alias, call, operations)

  const assertDirectory = async (call: ToolCall, folder: string): Promise<void> => {
    try {
      await host.permission.assert({
        sessionID: call.sessionID,
        agent: call.agent,
        action: "external_directory",
        resources: [`${folder}/*`],
        source: { type: "tool", messageID: call.messageID, id: call.id },
      })
    } catch (error) {
      if (error instanceof Error && error.name === "Permission.DeclinedError") throw error
      throw new ProviderError(
        "PERMISSION_DENIED",
        `Writing under ${folder} needs OpenCode's external_directory rule, which this session does not allow`,
        `Allow { "action": "external_directory", "resource": "${folder}/*", "effect": "allow" } in this agent's permissions, then save again.`,
      )
    }
  }

  const save = (input: SaveInput, call: ToolCall): Promise<Saved> =>
    saveMedia(
      { ...input, ...(input.overwrite === undefined ? {} : { overwrite: input.overwrite }) },
      {
        ...media,
        overwrite: input.overwrite === true,
        ...(call.signal === undefined ? {} : { signal: call.signal }),
      },
    )

  return { media, nameOf, owner, signal, accountInfo, binding, revoke, read, tools, assertDirectory, save }
}
