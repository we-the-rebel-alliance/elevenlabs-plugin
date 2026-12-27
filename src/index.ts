import { Plugin } from "@opencode/plugin"
import {
  accountsOf,
  accountStatuses,
  createQuietSurface,
  hasConnectedAccount,
  type AccountSignal,
  type QuietSurface,
} from "@we-the-rebel-alliance/plugin-contract/accounts"
import { assertHost, createMcpActionAllowance, register, type HostRegistration, type McpActionAllowance } from "@we-the-rebel-alliance/plugin-contract/register"
import { registerFor, watchAccounts } from "./accounts.ts"
import { ProviderError } from "./errors.ts"
import { createHandlers } from "./handlers/index.ts"
import { manifest, version } from "./manifest.ts"
import { classifyMcpCall } from "./mcp-classify.ts"
import { MCP_ROUTES } from "./mcp-routes.ts"
import { createProvider, DEFAULT_MEDIA_BYTES, DEFAULT_MEDIA_ROOT, MEDIA_HOSTS, type MediaOptions } from "./provider/elevenlabs.ts"
import { readSkills, registerSkills } from "./skills.ts"

/** The media options, checked; a bad value is the contract's `OPTIONS_INVALID`, never a quiet fallback. */
function mediaOptions(options: Readonly<Record<string, unknown>>): MediaOptions {
  const root = options["mediaRoot"] ?? DEFAULT_MEDIA_ROOT
  if (typeof root !== "string" || root.trim() === "" || root.includes("\0")) {
    throw new ProviderError("OPTIONS_INVALID", `The option "mediaRoot" must be a non-empty path`, `Set "mediaRoot" to a folder, such as "${DEFAULT_MEDIA_ROOT}".`)
  }
  const maxBytes = options["maxMediaBytes"] ?? DEFAULT_MEDIA_BYTES
  if (typeof maxBytes !== "number" || !Number.isSafeInteger(maxBytes) || maxBytes < 1024) {
    throw new ProviderError("OPTIONS_INVALID", `The option "maxMediaBytes" must be a whole number of at least 1024`, `Set "maxMediaBytes" to the largest file save_media may write, in bytes.`)
  }
  return { root, maxBytes, hosts: MEDIA_HOSTS }
}

/** Wrap `createMcpActionAllowance` so dynamically added or removed aliases update action allowance immediately. */
function dynamicMcpAllowance(getAliases: () => readonly string[]): McpActionAllowance {
  let cachedKey = ""
  let cached: McpActionAllowance | undefined
  const current = (): McpActionAllowance => {
    const aliases = getAliases()
    const key = JSON.stringify([...aliases].sort())
    if (cached === undefined || key !== cachedKey) {
      cachedKey = key
      cached = createMcpActionAllowance({
        plugin: manifest.plugin.name,
        aliases,
        manifest,
        routes: MCP_ROUTES,
      })
    }
    return cached
  }
  return {
    dispatch: (callId, action) => current().dispatch(callId, action),
    allows: (callId, action) => current().allows(callId, action),
    routeFor: (actionOrTool) => current().routeFor(actionOrTool),
    get actions() {
      return current().actions
    },
  }
}

/**
 * ElevenLabs for OpenCode. One `register` call wires every own method through the tools, Code Mode and RPC, and builds
 * the bus for the events the manifest declares. The accounts module registers one vendor MCP server per static and
 * dynamic alias; skills stay unregistered until an account is connected; the sign-in watcher emits the two nudges.
 */
export default Plugin.define({
  id: manifest.plugin.name,
  async setup(ctx, hostRegister?: HostRegistration["register"]) {
    assertHost(ctx, manifest)
    const options = (ctx.options ?? {}) as Readonly<Record<string, unknown>>
    const accountPlan = accountsOf(manifest, options)
    let getAliases = () => (accountPlan.ok ? accountPlan.value.accounts.map((account) => account.alias) : [])
    const mcpAllowance = dynamicMcpAllowance(() => getAliases())
    const provider = createProvider(manifest.plugin.name, ctx, mediaOptions(options), mcpAllowance)
    const skills = readSkills()

    let skillSurface: QuietSurface | undefined
    let syncSkills: (() => Promise<void>) | undefined

    const accounts = await registerFor(ctx, manifest, options, {
      onRevoke: (alias) => provider.revoke(alias),
      onStatusChange: async () => {
        await syncSkills?.()
      },
    })
    getAliases = () => accounts.profiles().map((account) => account.alias)

    const currentStatuses = async () => {
      const profiles = accounts.profiles()
      const signals: Record<string, AccountSignal> = {}
      const entries = await Promise.all(profiles.map(async (account) => [account.alias, await provider.signal(account.alias).catch(() => ({ state: "error" as const }))] as const))
      for (const [alias, signal] of entries) signals[alias] = signal
      return accountStatuses(profiles, signals)
    }

    const handlers = createHandlers({
      manifest,
      options,
      provider,
      hostVersion: ctx.app.version,
      accountProblems: accounts.problems,
      getAccounts: () => accounts.profiles(),
      dynamicAccounts: accounts,
      onStatuses: async (statuses) => {
        await skillSurface?.setConnected(hasConnectedAccount(statuses))
      },
    })
    let registration: Awaited<ReturnType<typeof register>> | undefined
    try {
      registration = await (hostRegister ?? register)(ctx, manifest, handlers, {
        telemetry: { version },
        mcpGuard: { actions: mcpAllowance, classifyMcpCall },
        getAccounts: () => accounts.profiles(),
      })
      skillSurface = await createQuietSurface({
        connected: hasConnectedAccount(await currentStatuses()),
        register: async () => {
          const reg = await registerSkills(ctx, skills)
          return () => reg.dispose()
        },
      })
      syncSkills = async () => {
        if (skillSurface === undefined) return
        await skillSurface.setConnected(hasConnectedAccount(await currentStatuses()))
      }
      const watcher = watchAccounts(ctx, {
        manifest,
        options,
        provider,
        problems: accounts.problems,
        bus: registration.bus,
        getAccounts: () => accounts.profiles(),
        onStatusChange: async () => {
          await syncSkills?.()
        },
      })
      return async () => {
        syncSkills = undefined
        await watcher.stop()
        await skillSurface?.dispose().catch(() => undefined)
        await registration?.dispose()
      }
    } catch (error) {
      syncSkills = undefined
      await skillSurface?.dispose().catch(() => undefined)
      await registration?.dispose().catch(() => undefined)
      throw error
    }
  },
})
