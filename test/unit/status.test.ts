import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, test } from "vitest"
import { createEventLog } from "@we-the-rebel-alliance/plugin-contract/telemetry"
import type { MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { createFakeProvider, fakeCall, type FakeProvider } from "../support/fake-provider.ts"

const work = mkdtempSync(join(tmpdir(), "elevenlabs-status-"))
afterAll(() => rmSync(work, { recursive: true, force: true }))

const options = { access: "all", accounts: { work: { region: "eu" }, personal: { region: "global" } } }

/** The handlers of one plugin, with their account events in this test's own log. */
function installed(provider: FakeProvider, log: string) {
  const handlers = createHandlers({ manifest, options, provider, hostVersion: "2.4.5", accountProblems: [], accountEvents: { path: log }, now: () => Date.parse("2026-11-20T12:00:00.000Z") })
  const status = handlers.status
  if (status === undefined) throw new Error("the handler table has no status")
  return status
}

/** The account events of one log: each type with the alias it names. */
function accountEvents(log: string): [string, unknown][] {
  return createEventLog({ path: log })
    .read()
    .filter((event) => event.type.startsWith("account."))
    .map((event) => [event.type, event.data.account?.value])
}

/** One status read, as the register hands it to the handler. */
const read = (status: MethodHandler, account: string) => status.run({}, fakeCall(account))

describe("status account telemetry", () => {
  test("a status that changes an account writes its one event", async () => {
    const log = join(work, "changed.jsonl")
    const provider = createFakeProvider()
    const status = installed(provider, log)

    await read(status, "work")
    provider.setState("personal", "needs_sign_in")
    await read(status, "work")

    expect(accountEvents(log)).toEqual([
      ["account.signed_in.v1", "work"],
      ["account.signed_in.v1", "personal"],
      ["account.signed_out.v1", "personal"],
    ])
  })

  test("an unchanged status writes none", async () => {
    const log = join(work, "unchanged.jsonl")
    const status = installed(createFakeProvider(), log)

    await read(status, "work")
    const first = accountEvents(log)
    await read(status, "work")
    await read(status, "personal")

    expect(first).toEqual([
      ["account.signed_in.v1", "work"],
      ["account.signed_in.v1", "personal"],
    ])
    expect(accountEvents(log)).toEqual(first)
  })
})
