import {
  accountsOf,
  type AccountProfile,
  type AccountStatus,
  type AccountTelemetryWiring,
  type DynamicAccountsManager,
} from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { Manifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import type { HandlerTable } from "@we-the-rebel-alliance/plugin-contract/register"
import type { Provider } from "../provider/elevenlabs.ts"
import { accountsAddHandler, accountsHandler, accountsRemoveHandler } from "./accounts.ts"
import { actionHandlers } from "./actions.ts"
import { agentsReadHandler, knowledgeReadHandler, voicesReadHandler } from "./catalog.ts"
import type { ProfileOf } from "./binding.ts"
import { eventsListHandler } from "./events-list.ts"
import { planSaveMediaHandler } from "./plan-save-media.ts"
import { probeHandler } from "./probe.ts"
import { saveMediaHandler } from "./save-media.ts"
import { statusHandler } from "./status.ts"

/** What every handler is built with: the installed manifest, the options, the provider and what setup already knows. */
interface HandlerDeps {
  readonly manifest: Manifest
  readonly options: Readonly<Record<string, unknown>>
  readonly provider: Provider
  readonly hostVersion: string
  readonly accountProblems: readonly string[]
  readonly getAccounts?: (() => readonly AccountProfile[]) | undefined
  readonly dynamicAccounts?: Pick<DynamicAccountsManager, "add" | "remove" | "list"> | undefined
  readonly onStatuses?: ((accounts: readonly AccountStatus[]) => void | Promise<void>) | undefined
  /** The account event log: the plugin's own data directory unless a caller names one, as a test does. */
  readonly accountEvents?: AccountTelemetryWiring | undefined
  readonly now?: (() => number) | undefined
}

/** The one handler table the register wires every door from. Pass-through MCP tools have no handler. */
export function createHandlers(deps: HandlerDeps): HandlerTable {
  const accountPlan = accountsOf(deps.manifest, deps.options)
  const profiles = () => (deps.getAccounts !== undefined ? deps.getAccounts() : accountPlan.ok ? accountPlan.value.accounts : [])
  const profileOf: ProfileOf = (alias) => profiles().find((account) => account.alias === alias)?.profile
  return {
    status: statusHandler(
      deps.manifest,
      deps.options,
      deps.provider,
      { hostVersion: deps.hostVersion, accountProblems: deps.accountProblems, getAccounts: deps.getAccounts, onStatuses: deps.onStatuses },
      deps.accountEvents,
    ),
    accounts_list: accountsHandler(deps.manifest, deps.options, deps.provider, deps.getAccounts),
    accounts_add: accountsAddHandler(deps.dynamicAccounts),
    accounts_remove: accountsRemoveHandler(deps.dynamicAccounts),
    probe: probeHandler(deps.provider),
    events_list: eventsListHandler(deps.provider, deps.now ?? Date.now),
    agents_read: agentsReadHandler(deps.provider, deps.now ?? Date.now),
    voices_read: voicesReadHandler(deps.provider, deps.now ?? Date.now),
    knowledge_read: knowledgeReadHandler(deps.provider, deps.now ?? Date.now),
    plan_save_media: planSaveMediaHandler(deps.provider, profileOf),
    save_media: saveMediaHandler(deps.provider, profileOf),
    ...actionHandlers(deps.manifest, deps.provider, profileOf),
  }
}
