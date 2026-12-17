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
  const handlers = createHandlers({ manifest, options, provider, hostVersion: "2.5.1", accountProblems: [], accountEvents: { path: log }, now: () => Date.parse("2026-11-20T12:00:00.000Z") })
  const status = handlers.status
  if (status === undefined) throw new Error("the handler table has no status")
  return status
}

/** The account events of one log: each type with the alias it names. */
function accountEvents(log: string): [string, unknown][] {
  return createEventLog({ path: log })
    .read()
    .filter((event) => event.type.startsWith("account."))
    .map((event) => [event.type, event.data["account"]])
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
      ["account.signed_in@1", "work"],
      ["account.signed_in@1", "personal"],
      ["account.signed_out@1", "personal"],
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
      ["account.signed_in@1", "work"],
      ["account.signed_in@1", "personal"],
    ])
    expect(accountEvents(log)).toEqual(first)
  })

  test("continues the call's trace onto every account event", async () => {
    const log = join(work, "traced.jsonl")
    const status = installed(createFakeProvider(), log)
    const call = fakeCall("work")

    await status.run({}, call)
    const written = createEventLog({ path: log })
      .read()
      .filter((event) => event.type.startsWith("account."))
    expect(written).toHaveLength(2)
    // The W3C traceparent the call carried survives onto the record, so a collector sees one trace, not a new root.
    expect(written.map((event) => event.traceparent)).toEqual([call.traceparent, call.traceparent])
  })

  test("accounts_list returns every configured alias with active state without mutating active credentials", async () => {
    let activateCalls = 0
    const states: Record<string, "connected" | "needs_auth"> = {
      default: "connected",
      work: "connected",
      personal: "needs_auth",
    }
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const { inlineOutputSchema } = await import("@we-the-rebel-alliance/plugin-contract/outputs")
    const { ACCOUNTS_SCHEMA } = await import("../../src/handlers/accounts.ts")
    const host = {
      mcp: {
        list: async () => ({
          data: [
            { name: "elevenlabs", integrationID: "int-default", status: { status: states["default"] } },
            { name: "elevenlabs-work", integrationID: "int-work", status: { status: states["work"] } },
            { name: "elevenlabs-personal", integrationID: "int-personal", status: { status: states["personal"] } },
          ],
        }),
      },
      integration: {
        connection: {
          active: async (integrationID: string) => {
            if (integrationID === "int-default" && states["default"] === "connected") {
              return { type: "credential", id: "cred-default", label: "Default ElevenLabs" }
            }
            if (integrationID === "int-work" && states["work"] === "connected") {
              return { type: "credential", id: "cred-work", label: "Work ElevenLabs" }
            }
            return undefined
          },
        },
      },
      credential: {
        activate: async () => {
          activateCalls += 1
        },
      },
      tool: { list: async () => [] },
      permission: { assert: async () => undefined },
    }
    const multiOptions = { access: "all", accounts: { default: {}, work: { region: "eu" }, personal: { region: "us" } } }
    const realProvider = createProvider("elevenlabs", host as never, { root: "/tmp/el", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    const handlers = createHandlers({ manifest, options: multiOptions, provider: realProvider, hostVersion: "2.5.1", accountProblems: [] })
    const listHandler = handlers.accounts_list
    expect(listHandler).toBeDefined()
    const listed = (await listHandler!.run({}, fakeCall("default"))) as {
      accounts: Array<{ account: string; server: string; region: string; integrationID?: string; credentialID?: string; label?: string; active: boolean }>
      trust: string
    }
    const compiled = inlineOutputSchema(ACCOUNTS_SCHEMA)
    expect(compiled.problem).toBeUndefined()
    expect(compiled.check?.(listed).ok).toBe(true)
    expect(activateCalls).toBe(0)
    expect(listed).toEqual({
      accounts: [
        { account: "default", server: "elevenlabs", region: "global", integrationID: "int-default", credentialID: "cred-default", label: "Default ElevenLabs", active: true },
        { account: "work", server: "elevenlabs-work", region: "eu", integrationID: "int-work", credentialID: "cred-work", label: "Work ElevenLabs", active: true },
        { account: "personal", server: "elevenlabs-personal", region: "us", integrationID: "int-personal", active: false },
      ],
      trust: "untrusted",
    })

    // Revoking work clears only work.
    await expect(realProvider.owner("work")).resolves.toMatchObject({ id: "elevenlabs:credential:cred-work" })
    states["work"] = "needs_auth"
    realProvider.revoke("work")
    const afterRevoke = (await listHandler!.run({}, fakeCall("default"))) as typeof listed
    expect(afterRevoke.accounts[0]?.active).toBe(true)
    expect(afterRevoke.accounts[1]?.active).toBe(false)
    expect(afterRevoke.accounts[1]?.label).toBeUndefined()
    expect(afterRevoke.accounts[2]?.active).toBe(false)
  })
})
