import { describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { createFakeProvider, fakeCall } from "../support/fake-provider.ts"

const NOW = Date.parse("2026-11-20T12:00:00.000Z")
const options = { access: "all", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
const handlers = (provider = createFakeProvider()) =>
  createHandlers({ manifest, options, provider, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })

describe("the workspace catalog snapshots", () => {
  test("agents_read answers a bounded table with names, tags and creation times", async () => {
    const provider = createFakeProvider()
    const answer = (await handlers(provider).agents_read!.run({ source: "elevenlabs", account: "work" }, fakeCall("work"))) as {
      account: string
      data: { columns: { key: string }[]; rows: Record<string, unknown>[]; rowCount: number }
      asOf: string
      trust: string
    }
    expect(answer).toMatchObject({ account: "work", asOf: "2026-11-20T12:00:00.000Z", trust: "untrusted" })
    expect(answer.data.columns.map((column) => column.key)).toEqual(["id", "name", "tags", "archived", "created"])
    expect(answer.data.rows).toEqual([
      { id: "agent_checkout", name: "Checkout", tags: "support", archived: false, created: new Date(1_794_900_000_000).toISOString() },
      { id: "agent_support", name: "Support", tags: null, archived: false, created: new Date(1_794_900_000_000).toISOString() },
    ])
    expect(answer.data.rowCount).toBe(2)
    expect(provider.calls.at(-1)).toMatchObject({ alias: "work", tool: "agents_list", input: { page_size: 50 } })
  })

  test("agents_read passes search and archived filters and refuses malformed input", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    await table.agents_read!.run({ source: "elevenlabs", search: " check ", include_archived: true, limit: 1, account: "work" }, fakeCall("work"))
    expect(provider.calls.at(-1)?.input).toEqual({ page_size: 1, search: "check", archived: true })
    for (const bad of [{ source: "voices" }, { search: "" }, { search: "a".repeat(201) }, { limit: 0 }, { limit: 101 }, { include_archived: "yes" }, { scope: {} }, { extra: true }]) {
      await expect(table.agents_read!.run({ ...bad, account: "work" }, fakeCall("work"))).rejects.toMatchObject({ refusal: { code: expect.stringMatching(/^(INPUT_INVALID|SOURCE_UNKNOWN)$/) } })
    }
  })

  test("voices_read answers a table with labels and passes search", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    const answer = (await table.voices_read!.run({ source: "elevenlabs", search: "ann", limit: 2, account: "work" }, fakeCall("work"))) as {
      data: { rows: Record<string, unknown>[]; rowCount: number }
      trust: string
    }
    expect(answer.data.rows).toEqual([
      { id: "voice_announcer", name: "Announcer", category: "professional", labels: "accent:neutral" },
      { id: "voice_custom", name: "Custom", category: "cloned", labels: null },
    ])
    expect(answer.data.rowCount).toBe(2)
    expect(answer.trust).toBe("untrusted")
    expect(provider.calls.at(-1)).toMatchObject({ tool: "creative_list_voices", input: { page_size: 2, search: "ann" } })
    await expect(table.voices_read!.run({ source: "agents" }, fakeCall("work"))).rejects.toMatchObject({ refusal: { code: "SOURCE_UNKNOWN" } })
  })

  test("knowledge_read answers a list snapshot capped at 50 and strips secrets", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    const answer = (await table.knowledge_read!.run({ source: "elevenlabs", limit: 1, account: "work" }, fakeCall("work"))) as {
      source: string
      account: string
      data: { items: { id: string; text: string }[]; editable: boolean }
      asOf: string
      trust: string
    }
    expect(answer).toMatchObject({ source: "elevenlabs", account: "work", asOf: "2026-11-20T12:00:00.000Z", trust: "untrusted" })
    expect(answer.data).toEqual({ editable: false, items: [{ id: "doc_handover", text: `Handover guide (text) created ${new Date(1_794_900_000_000).toISOString()}` }] })
    expect(provider.calls.at(-1)).toMatchObject({ tool: "agents_list_knowledge_base", input: { page_size: 1 } })
    await expect(table.knowledge_read!.run({ source: "elevenlabs", limit: 51 }, fakeCall("work"))).rejects.toMatchObject({ refusal: { code: "INPUT_INVALID" } })
  })

  test("every catalog snapshot refuses a vendor answer in a shape it does not read", async () => {
    const base = createFakeProvider()
    const broken = Object.assign(Object.create(Object.getPrototypeOf(base)), base, {
      tools(alias: string, call: Parameters<typeof base.tools>[1], operations: readonly string[]) {
        const run = base.read(alias, call)
        return async (tool: string, input: Record<string, unknown>) => {
          if (!operations.includes(tool)) throw new Error("undeclared operation")
          void input
          return { unexpected: true }
        }
      },
    })
    const table = handlers(broken)
    for (const [method, input] of [
      ["agents_read", { source: "elevenlabs" }],
      ["voices_read", { source: "elevenlabs" }],
      ["knowledge_read", { source: "elevenlabs" }],
    ] as const) {
      await expect(table[method]!.run({ ...input, account: "work" }, fakeCall("work")), method).rejects.toMatchObject({ refusal: { code: "UNAVAILABLE" } })
    }
  })
})
