import type { Plugin } from "@opencode/plugin"
import {
  accountsOf,
  createDynamicAccountsManager,
  oauthClientOptions,
  openCodeOAuthConfig,
  type AccountProfile,
  type AccountState,
  type AccountStorage,
  type AccountsRegistration,
  type DynamicAccountsManager,
} from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { Bus } from "@we-the-rebel-alliance/plugin-contract/bus"
import type { Manifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { ProviderError } from "./errors.ts"
import type { Provider } from "./provider/elevenlabs.ts"
import { serverConfig } from "./provider/elevenlabs.ts"

/** The part of the host context account registration uses: storage, both transforms, and optional reload hooks. */
export interface AccountsHost {
  readonly storage: AccountStorage
  readonly mcp: Pick<Plugin.Context["mcp"], "transform"> & { readonly reload?: (() => Promise<unknown>) | undefined }
  readonly integration: Pick<Plugin.Context["integration"], "transform"> & { readonly reload?: (() => Promise<unknown>) | undefined }
}

/** Account registration handle with Way B dynamic account controls and per-alias revoke cleanup. */
export interface ElevenLabsAccountsRegistration extends AccountsRegistration, DynamicAccountsManager {
  revoke(alias: string): Promise<void>
}

/**
 * Register one vendor MCP server per static and dynamic alias, through the contract's dynamic accounts manager.
 * Validates `options.oauth` strictly (no env vars, no `client_secret`, no fixed callback port) and forwards it alongside
 * ElevenLabs' requested OAuth scopes. Each alias's profile chooses its region, so two aliases may sign in to two
 * different ElevenLabs environments at once.
 */
export async function registerFor(
  host: AccountsHost,
  manifest: Manifest,
  options: Readonly<Record<string, unknown>>,
  hooks: {
    readonly onRevoke?: (alias: string) => void | Promise<void>
    readonly onStatusChange?: () => void | Promise<void>
  } = {},
): Promise<ElevenLabsAccountsRegistration> {
  const oauthChecked = oauthClientOptions(options)
  if (!oauthChecked.ok) {
    throw new ProviderError("OPTIONS_INVALID", oauthChecked.problems.join("; "), "Fix options.oauth in this plugin's options.")
  }
  const oauth = oauthChecked.value === undefined ? {} : openCodeOAuthConfig(oauthChecked.value)

  const manager = createDynamicAccountsManager(host as never, {
    manifest,
    options,
    server: (account) => serverConfig(account.profile, oauth),
  })
  const registration = await manager.sync()

  return {
    ...registration,
    add: async (input) => {
      const result = await manager.add(input)
      if (result.ok) await hooks.onStatusChange?.()
      return result
    },
    remove: async (input) => {
      const result = await manager.remove(input)
      if (result.ok) {
        await hooks.onRevoke?.(result.value.alias)
        await hooks.onStatusChange?.()
      }
      return result
    },
    list: () => manager.list(),
    profiles: (): readonly AccountProfile[] => manager.profiles(),
    sync: () => manager.sync(),
    async revoke(alias: string): Promise<void> {
      const aliases = manager.profiles().map((account) => account.alias)
      if (!aliases.includes(alias)) return
      await hooks.onRevoke?.(alias)
    },
  }
}

/** The events that can change an alias's sign-in state. */
const WATCHED = ["integration.updated", "mcp.status.changed", "credential.updated", "credential.switched"] as const

const RESUBSCRIBE_MS = 5_000
const STARTUP_MS = 1_000

const delay = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve()
    const done = () => {
      clearTimeout(timer)
      signal.removeEventListener("abort", done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener("abort", done, { once: true })
  })

/** The host context the watcher reads: the event stream, and nothing else. */
interface WatchHost {
  readonly event: Pick<Plugin.Context["event"], "subscribe">
}

interface WatchOptions {
  readonly manifest: Manifest
  readonly options: Readonly<Record<string, unknown>>
  readonly provider: Provider
  /** What registering the accounts could not do; a status nudge says `error` when it is not empty. */
  readonly problems: readonly string[]
  readonly bus: Bus
  readonly getAccounts?: (() => readonly AccountProfile[]) | undefined
  readonly onRevoke?: (alias: string) => void | Promise<void>
  readonly onStatusChange?: () => void | Promise<void>
}

/** The watcher's one handle: a manual comparison, and the disposal of its subscription and timer. */
interface AccountWatch {
  /** One comparison now; the first call only seeds it. */
  check(): Promise<void>
  stop(): Promise<void>
}

/**
 * Emit `account` when an alias's sign-in state changes, and `status` when the plugin's overall state does. It is a
 * nudge, never content: a consumer re-reads `status` or `probe`. The first snapshot only seeds the comparison, so a
 * plugin load does not send one event per alias. Credential events are only nudges to re-read the host's current
 * state, never proof of a renewal. A failed subscription never takes the plugin down; it retries.
 */
export function watchAccounts(host: WatchHost, options: WatchOptions): AccountWatch {
  const stopped = new AbortController()
  const previous = new Map<string, { readonly state: AccountState; readonly ownerKey?: string }>()
  let previousOverall: string | undefined
  const aliases = () => {
    if (options.getAccounts !== undefined) return options.getAccounts().map((account) => account.alias)
    const plan = accountsOf(options.manifest, options.options)
    return plan.ok ? plan.value.accounts.map((account) => account.alias) : []
  }
  const overall = (states: readonly AccountState[], problems: number) => (problems > 0 || states.includes("error") ? "error" : states.includes("needs_sign_in") ? "needs_sign_in" : "ready")

  const check = async (): Promise<void> => {
    const list = aliases()
    const active = new Set(list)
    for (const alias of previous.keys()) {
      if (!active.has(alias)) previous.delete(alias)
    }
    if (list.length === 0) {
      await options.onStatusChange?.()
      return
    }
    const current: { alias: string; state: AccountState }[] = []
    let changed = false
    for (const alias of list) {
      const signal = await options.provider.signal(alias).catch(() => ({ state: "error" as const }))
      const owner = signal.state === "ready" && "owner" in signal ? signal.owner : undefined
      const ownerKey = owner === undefined ? undefined : `${owner.id}\u0000${owner.label}`
      current.push({ alias, state: signal.state })
      if (signal.state === "error" && "reason" in signal && signal.reason === "the server is still connecting") continue
      const before = previous.get(alias)
      previous.set(alias, { state: signal.state, ...(ownerKey === undefined ? {} : { ownerKey }) })
      if (before === undefined) continue
      const identityChanged = before.ownerKey !== ownerKey
      if (before.state === signal.state && !identityChanged) continue
      changed = true
      if (before.state === "ready" && (signal.state !== "ready" || identityChanged)) {
        options.provider.revoke(alias)
        await options.onRevoke?.(alias)
      }
      await options.bus.emit("account", { account: alias, state: signal.state }).catch(() => undefined)
    }
    const now = overall(
      current.map((entry) => entry.state),
      options.problems.length,
    )
    if (previousOverall !== undefined && previousOverall !== now) {
      changed = true
      await options.bus.emit("status", { state: now }).catch(() => undefined)
    }
    previousOverall = now
    if (changed) await options.onStatusChange?.()
  }

  // One check at a time; a trigger that arrives meanwhile causes one more check after it.
  let running: Promise<void> | undefined
  let again = false
  const schedule = () => {
    if (running !== undefined) {
      again = true
      return
    }
    running = (async () => {
      do {
        again = false
        if (!stopped.signal.aborted) await check().catch(() => undefined)
      } while (again)
    })().finally(() => {
      running = undefined
    })
  }

  void (async () => {
    while (!stopped.signal.aborted) {
      try {
        const events = host.event.subscribe({ types: [...WATCHED], signal: stopped.signal })
        for await (const event of events) {
          const fired = event as { readonly type: string; readonly data?: { readonly server?: string } }
          if (fired.type === "mcp.status.changed" && fired.data?.server !== undefined) {
            const names = new Set(aliases().map((alias) => options.provider.nameOf(alias)))
            if (!names.has(fired.data.server)) continue
          }
          // Credential events are only nudges to re-read the host's current state; their payload is not proof of a
          // renewal or a rotation. The plan commit checks the authoritative host-asserted grant revision itself.
          schedule()
        }
      } catch {
        // The stream failed; check, then subscribe again.
      }
      if (!stopped.signal.aborted) schedule()
      await delay(RESUBSCRIBE_MS, stopped.signal)
    }
  })()

  const startup = setTimeout(() => schedule(), STARTUP_MS)
  startup.unref?.()

  return {
    check,
    async stop() {
      stopped.abort()
      clearTimeout(startup)
      await running
    },
  }
}
