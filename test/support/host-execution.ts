import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HostPrincipal } from "@we-the-rebel-alliance/plugin-contract/credentials"
import { createHostExecution, openExecutionJournal, type HostExecutionMeasurement } from "@we-the-rebel-alliance/plugin-contract/execution"
import { createHostRegistration } from "@we-the-rebel-alliance/plugin-contract/register"
import { TEST_PRINCIPAL } from "./fake-provider.ts"

/** A synthetic host execution provider and trusted registrar for the register and act unit tests. */
export function testHost(options: { readonly principal?: () => HostPrincipal | undefined; readonly maxCostUsdMicros?: number } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "elevenlabs-host-test-"))
  const journal = openExecutionJournal({ path: join(dir, "execution.sqlite") })
  const current = options.principal ?? (() => TEST_PRINCIPAL)
  const hostExecution = createHostExecution({
    journal,
    authorize(request) {
      return {
        operationId: `op:test:${request.plugin}:${request.method}:${request.planId ?? request.account}`,
        package: request.package,
        principal: current() ?? TEST_PRINCIPAL,
        credential: `credential:${request.account}`,
        policyVersion: "policy:test:1",
        authority: { grantRev: 1, scope: "test" },
        authorityExpiresAt: 4_102_444_800_000,
        targets: { package: request.package, plugin: request.plugin, account: request.account, resource: request.action ?? request.method },
        maxCostUsdMicros: options.maxCostUsdMicros ?? 100_000_000,
      }
    },
    measure(request): HostExecutionMeasurement {
      return {
        executionId: request.executionId,
        planId: request.planId,
        bindingDigest: request.bindingDigest,
        planDigest: request.planDigest,
        previewDigest: request.previewDigest,
        approvedCostMicros: request.approvedCostMicros,
        maxCostUsdMicros: request.maxCostUsdMicros,
        attempt: request.attempt,
        epoch: request.epoch,
        package: request.package,
        manifest: request.manifest,
        ...(request.action === undefined ? {} : { action: request.action }),
        capability: request.capability,
        consumer: request.consumer,
        account: request.account,
        complete: true,
        calls: [{ id: "call_test_1", complete: true, usage: { usd_micros: 0 } }],
        usage: { usd_micros: 0 },
      }
    },
    measurementAvailable() {
      return true
    },
  })
  const host = createHostRegistration({
    execution: hostExecution,
    authenticateInvocation(request) {
      return { sessionID: request.claimedSessionID, agent: "build", consumer: request.claimedConsumer ?? "consumer:test", messageID: "msg_test_rpc" }
    },
  })
  return {
    register: host.register,
    close() {
      journal.close()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}
