import {
  accountStatuses,
  accountsOf,
  createAccountTelemetry,
  statusAnswer,
  STATUS_SCHEMA,
  type AccountProfile,
  type AccountStatus,
  type AccountTelemetryWiring,
} from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { Manifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import type { MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { version } from "../manifest.ts"
import { signInNext, type Provider } from "../provider/elevenlabs.ts"
import { EMPTY_INPUT } from "./schemas.ts"

/** What setup knows before the handler table exists: the host release, and what registering the accounts could not do. */
interface StatusInput {
  readonly hostVersion: string
  readonly accountProblems: readonly string[]
  readonly getAccounts?: (() => readonly AccountProfile[]) | undefined
  readonly onStatuses?: ((accounts: readonly AccountStatus[]) => void | Promise<void>) | undefined
}

/**
 * `status`: the contract's whole answer from `statusAnswer`. The handler keeps no state between `register` and the
 * call: the generated rules and the agents they miss come from `call.unguardedAgents()`. The one state it holds is the
 * account recorder, built once for the handler's life, so an alias whose sign-in state has not changed writes no
 * second event.
 */
export function statusHandler(manifest: Manifest, options: Readonly<Record<string, unknown>>, provider: Provider, input: StatusInput, wiring: AccountTelemetryWiring = { version }): MethodHandler {
  const events = createAccountTelemetry(manifest, wiring)
  return {
    description: "Read the plugin's state: the host release, every account alias with its sign-in state and owner, and the agents that lack the plugin's access rules.",
    input: EMPTY_INPUT,
    output: STATUS_SCHEMA,
    async run(_input, call) {
      const plan = accountsOf(manifest, options)
      const profiles = input.getAccounts !== undefined ? input.getAccounts() : plan.ok ? plan.value.accounts : []
      const signals = Object.fromEntries(
        await Promise.all(profiles.map(async (account) => [account.alias, await provider.signal(account.alias)] as const)),
      )
      const accounts = accountStatuses(profiles, signals)
      await input.onStatuses?.(accounts)
      events.record(
        accounts.filter((account) => account.reason !== "the server is still connecting"),
        {
          traceparent: call.traceparent,
          ...(call.tracestate === undefined ? {} : { tracestate: call.tracestate }),
        },
      )
      const problems = [...input.accountProblems, ...(plan.ok ? [] : plan.problems)]
      // `statusAnswer` says error only for a problem: an account the host reports as failed or connecting is one.
      for (const account of accounts) {
        if (account.state === "error") {
          problems.push(
            account.reason === "the server is still connecting"
              ? `${account.alias}: the server is still connecting. Ask again in a few seconds.`
              : `${account.alias}: ${account.reason ?? "the server failed"}`,
          )
        }
      }
      const answer = statusAnswer({
        manifest,
        version,
        hostVersion: input.hostVersion,
        accounts,
        problems,
        unguardedAgents: await call.unguardedAgents(),
      })
      const waiting = profiles.find(({ alias }) => signals[alias]?.reason === `${provider.nameOf(alias)} needs a sign-in.`)
      return answer.state === "needs_sign_in" && waiting !== undefined ? { ...answer, nextStep: signInNext(provider.nameOf(waiting.alias)) } : answer
    },
  }
}
