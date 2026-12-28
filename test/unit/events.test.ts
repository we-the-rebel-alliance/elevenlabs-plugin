import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest, version } from "../../src/manifest.ts"
import { createFakeProvider, fakeCall } from "../support/fake-provider.ts"

const NOW = Date.parse("2026-11-20T12:00:00.000Z")
/** A synthetic secret shape, built at runtime so no tracked file holds a literal credential shape. */
const SYNTHETIC_SECRET = ["AKIA", "Z7Q2W9K4M8P3R6TV"].join("")
const options = { access: "all", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
const provider = createFakeProvider()
/** The account events of the status calls below go to a temporary log, never a person's own. */
const work = mkdtempSync(join(tmpdir(), "elevenlabs-events-"))
afterAll(() => rmSync(work, { recursive: true, force: true }))
const accountEvents = { path: join(work, "events.jsonl") }
const handlers = createHandlers({ manifest, options, provider, hostVersion: "2.6.7", accountProblems: [], accountEvents, now: () => NOW })

const events = handlers.events_list!

describe("events_list", () => {
  test("lists the account's calls as metadata-only session events, oldest first", async () => {
    const page = (await events.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, fakeCall("work"))) as unknown as { events: unknown[]; owner: unknown; source: string; account: string; trust: string; more: boolean; plugin: string }
    expect(page).toMatchObject({ source: "elevenlabs", account: "work", trust: "untrusted", more: false, plugin: "@we-the-rebel-alliance/elevenlabs-plugin" })
    const list = page.events as unknown as { external_id: string; kind: string; title: string; text: string; url: null; ids: Record<string, string>; actors: { role: string; id: string }[] }[]
    expect(list.map((event) => event.external_id)).toEqual(["conv_work_1", "conv_work_2", "conv_work_3"])
    for (const event of list) {
      expect(event.kind).toBe("session")
      expect(event.ids).toEqual({ conversationId: event.external_id, agentId: event.ids["agentId"] })
      expect(event.ids["agentId"]).toMatch(/^agent_/)
      expect(event.text).toBe("")
      expect(event.url).toBeNull()
      expect(event.actors.map((actor) => actor.role)).toEqual(["agent"])
      expect(event.title).toContain("call")
    }
    expect(list[0]!.title).toBe("Checkout: inbound call, done, successful")
    expect(list[1]!.title).toBe("Checkout: outbound call, failed")
    expect(page.owner).toEqual({ id: "elevenlabs:credential:work", label: "Work sign-in", verified: false })
  })

  test("a cursor from another account is CURSOR_INVALID", async () => {
    const page = (await events.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, fakeCall("work"))) as { cursor: string }
    await expect(events.run({ source: "elevenlabs", cursor: page.cursor, account: "personal" }, fakeCall("personal"))).rejects.toMatchObject({ refusal: { code: "CURSOR_INVALID" } })
  })

  test("two conversations at the same timestamp across a provider page boundary are each delivered exactly once", async () => {
    const paged = createFakeProvider({ conversationPageSize: 1 })
    const same = 1_794_996_900
    paged.setRows("work", [
      { conversation_id: "conv_same_2", start_time_unix_secs: same, agent_id: "agent_checkout", agent_name: "Checkout", status: "done", call_successful: "success", direction: "inbound" },
      { conversation_id: "conv_same_1", start_time_unix_secs: same, agent_id: "agent_checkout", agent_name: "Checkout", status: "done", call_successful: "success", direction: "inbound" },
    ])
    const local = createHandlers({ manifest, options, provider: paged, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })
    const method = local.events_list!
    const first = (await method.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "work" }, fakeCall("work"))) as { events: { external_id: string }[]; cursor: string; more: boolean }
    const second = (await method.run({ source: "elevenlabs", cursor: first.cursor, limit: 1, account: "work" }, fakeCall("work"))) as { events: { external_id: string }[]; cursor: string; more: boolean }
    const third = (await method.run({ source: "elevenlabs", cursor: second.cursor, limit: 1, account: "work" }, fakeCall("work"))) as { events: unknown[] }
    expect(first.events.map((event) => event.external_id)).toEqual(["conv_same_1"])
    expect(first.more).toBe(true)
    expect(second.events.map((event) => event.external_id)).toEqual(["conv_same_2"])
    expect(second.more).toBe(false)
    expect(third.events).toEqual([])
  })

  test("an empty second page keeps the position", async () => {
    const first = (await events.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, fakeCall("work"))) as { cursor: string }
    const second = (await events.run({ source: "elevenlabs", cursor: first.cursor, account: "work" }, fakeCall("work"))) as { events: unknown[]; more: boolean }
    expect(second.events).toEqual([])
    expect(second.more).toBe(false)
  })

  test("the list snapshot is metadata only and capped at 50", async () => {
    const answer = (await events.run({ source: "elevenlabs", list: "conversations", account: "work" }, fakeCall("work"))) as {
      data: { items: { id: string; text: string; done?: boolean }[]; editable: boolean }
      asOf: string
    }
    expect(answer).toMatchObject({ source: "elevenlabs", account: "work", trust: "untrusted" })
    expect(answer.data.editable).toBe(false)
    expect(answer.data.items[0]).toEqual({ id: "conv_work_3", text: "Support: inbound call, done, successful", done: true })
    expect(answer.data.items).toHaveLength(3)
    expect(answer.asOf).toBe("2026-11-20T12:00:00.000Z")
  })

  test("the list form is refused on the tool and Code Mode doors", async () => {
    await expect(events.run({ list: "conversations" }, fakeCall("work", "tool"))).rejects.toMatchObject({ refusal: { code: "INPUT_INVALID" } })
    await expect(events.run({ list: "conversations" }, fakeCall("work", "codemode"))).rejects.toMatchObject({ refusal: { code: "INPUT_INVALID" } })
  })

  test("a retention horizon answers one gap", async () => {
    const page = (await events.run({ source: "elevenlabs", since: "2020-01-01T00:00:00Z", account: "work" }, fakeCall("work"))) as { gap?: { reason: string; since: string } }
    expect(page.gap).toEqual({ reason: "expired", since: "2020-01-01T00:00:00.000Z" })
  })

  test("retentionHorizon reads agents_get with bounded concurrency and keeps the shortest retention", async () => {
    const ids = Array.from({ length: 20 }, (_, i) => `agent_${i + 1}`)
    let inFlight = 0
    let maxInFlight = 0
    const retentionById = new Map(ids.map((id, i) => [id, i === 14 ? 30 : 365]))
    const pending: (() => void)[] = []
    const concurrentProvider = {
      media: { root: "/tmp/unused", maxBytes: 1024, hosts: [] },
      owner: async () => ({ id: "elevenlabs:credential:work", label: "Work", verified: false }),
      read: () => async (tool: string, input: Record<string, unknown>) => {
        if (tool === "agents_list") {
          return { agents: input["archived"] === true ? [] : ids.map((agent_id) => ({ agent_id })), has_more: false }
        }
        if (tool === "agents_get") {
          inFlight += 1
          maxInFlight = Math.max(maxInFlight, inFlight)
          await new Promise<void>((resolve) => {
            pending.push(resolve)
            if (pending.length >= 8) while (pending.length > 0) pending.shift()!()
            else queueMicrotask(() => {
              while (pending.length > 0) pending.shift()!()
            })
          })
          inFlight -= 1
          return { agent_id: input["agent_id"], platform_settings: { privacy: { retention_days: retentionById.get(String(input["agent_id"])) ?? 730 } } }
        }
        if (tool === "agents_list_conversations") {
          return { conversations: [], has_more: false }
        }
        throw new Error(`unexpected tool ${tool}`)
      },
    }
    const local = createHandlers({ manifest, options, provider: concurrentProvider as never, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })
    const since = new Date(NOW - 60 * 86_400_000).toISOString()
    const page = (await local.events_list!.run({ source: "elevenlabs", since, account: "work" }, fakeCall("work"))) as { gap?: { reason: string; since: string } }
    expect(page.gap).toEqual({ reason: "expired", since })
    expect(maxInFlight).toBe(8)
  })

  test("the snapshot refuses feed-only parameters and an unknown source", async () => {
    for (const extra of ["cursor", "since", "limit", "thumbnails"]) {
      const input = { source: "elevenlabs", list: "conversations", [extra]: extra === "limit" ? 10 : extra === "thumbnails" ? true : "2026-11-18T00:00:00Z", account: "work" }
      await expect(events.run(input, fakeCall("work"))).rejects.toMatchObject({ refusal: { code: "INPUT_INVALID" } })
    }
    await expect(events.run({ source: "other", list: "conversations", account: "work" }, fakeCall("work"))).rejects.toMatchObject({ refusal: { code: "SOURCE_UNKNOWN" } })
  })

  test("the snapshot caps at 50 newest items, truncates text and drops a secret title", async () => {
    const rows = Array.from({ length: 60 }, (_, index) => ({
      conversation_id: `conv_cap_${index + 1}`,
      start_time_unix_secs: 1_794_996_900 + index * 60,
      agent_id: "agent_cap",
      agent_name: index === 59 ? SYNTHETIC_SECRET : `Agent ${index + 1}`,
      status: "done",
      call_successful: "success",
      direction: "inbound",
    }))
    const capped = createFakeProvider()
    capped.setRows("work", rows)
    const local = createHandlers({ manifest, options, provider: capped, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })
    const answer = (await local.events_list!.run({ source: "elevenlabs", list: "conversations", account: "work" }, fakeCall("work"))) as {
      data: { items: { id: string; text: string }[]; editable: boolean }
    }
    expect(answer.data.items).toHaveLength(50)
    expect(answer.data.items[0]?.id).toBe("conv_cap_59")
    expect(answer.data.items.every((item) => item.text.length <= 200 && item.text !== "")).toBe(true)
    expect(JSON.stringify(answer)).not.toContain(SYNTHETIC_SECRET)
  })

  test("mixed-content provider rows are reduced to metadata only on the feed and snapshot", async () => {
    const mixed = createFakeProvider()
    const row = {
      conversation_id: "conv_mixed_1",
      start_time_unix_secs: 1_795_006_200,
      agent_id: "agent_checkout",
      agent_name: "Checkout",
      status: "done",
      call_successful: "success",
      direction: "inbound",
      caller_number: "+15550100",
      transcript: "a private caller sentence",
      summary: "a private summary",
      extracted: { email: "caller@example.test" },
    }
    mixed.setRows("work", [row])
    const local = createHandlers({ manifest, options, provider: mixed, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })
    const page = (await local.events_list!.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, fakeCall("work"))) as { events: Record<string, unknown>[] }
    const snapshot = (await local.events_list!.run({ source: "elevenlabs", list: "conversations", account: "work" }, fakeCall("work"))) as unknown
    const serialised = JSON.stringify({ page, snapshot })
    for (const privateText of ["+15550100", "private caller sentence", "private summary", "caller@example.test"]) {
      expect(serialised).not.toContain(privateText)
    }
    expect(page.events[0]?.text).toBe("")
    expect(page.events[0]?.url).toBeNull()
  })

  test("a cursor cannot be reused after the alias signs in to another credential", async () => {
    const ownerChanged = createFakeProvider()
    const local = createHandlers({ manifest, options, provider: ownerChanged, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })
    const first = (await local.events_list!.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, fakeCall("work"))) as { cursor: string }
    ownerChanged.setOwner("work", { id: "elevenlabs:credential:work-new", label: "Work sign-in (new)", verified: false })
    await expect(local.events_list!.run({ source: "elevenlabs", cursor: first.cursor, account: "work" }, fakeCall("work"))).rejects.toMatchObject({ refusal: { code: "ACCOUNT_MISMATCH" } })
  })

  test("a title holding a secret is refused on the feed and left out of the snapshot", async () => {
    const secret = createFakeProvider()
    secret.setRows("work", [
      { conversation_id: "conv_secret", start_time_unix_secs: 1_795_006_200, agent_id: "agent_secret", agent_name: SYNTHETIC_SECRET, status: "done", call_successful: "success", direction: "inbound" },
      { conversation_id: "conv_clean", start_time_unix_secs: 1_795_006_260, agent_id: "agent_clean", agent_name: "Checkout", status: "done", call_successful: "success", direction: "inbound" },
    ])
    const local = createHandlers({ manifest, options, provider: secret, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })
    const page = (await local.events_list!.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, fakeCall("work"))) as {
      events: { external_id: string }[]
      refused?: { external_id: string; reason: string }[]
    }
    expect(page.events.map((event) => event.external_id)).toEqual(["conv_clean"])
    expect(page.refused).toEqual([expect.objectContaining({ external_id: "conv_secret", reason: "secret" })])
    const snapshot = (await local.events_list!.run({ source: "elevenlabs", list: "conversations", account: "work" }, fakeCall("work"))) as {
      data: { items: { id: string }[] }
    }
    expect(snapshot.data.items.map((item) => item.id)).toEqual(["conv_clean"])
  })

  test("the feed reads only its three declared free operations and never summaries", async () => {
    const readOnly = createFakeProvider()
    const local = createHandlers({ manifest, options, provider: readOnly, hostVersion: "2.6.7", accountProblems: [], now: () => NOW })
    await local.events_list!.run({ source: "elevenlabs", since: "2020-01-01T00:00:00Z", account: "work" }, fakeCall("work"))
    const tools = new Set(readOnly.calls.map((call) => call.tool))
    expect(tools).toEqual(new Set(["agents_list_conversations", "agents_list", "agents_get"]))
    const query = readOnly.calls.find((call) => call.tool === "agents_list_conversations")
    expect(query?.input["summary_mode"]).toBe("exclude")
    expect(query?.input["sort_direction"]).toBe("asc")
  })
})

test("the declared source and event mapping keep only specific kinds and identifiers", () => {
  expect(manifest.sources.find((source) => source.id === "elevenlabs.conversations")?.reads).toBe("session")
  for (const action of manifest.actions) {
    for (const binding of action.appliesTo?.events ?? []) {
      const kind = (binding as unknown as { readonly kind?: unknown }).kind
      expect(kind).not.toBe("event")
    }
  }
})

describe("probe", () => {
  test("reports the alias's owner only, reads no content and claims no requested or granted scopes", async () => {
    const answer = await handlers.probe!.run({}, fakeCall("personal"))
    expect(answer).toMatchObject({ source: "elevenlabs", account: "personal", trust: "untrusted" })
    expect((answer as { owner: unknown }).owner).toEqual({ id: "elevenlabs:credential:personal", label: "Personal sign-in", verified: false })
    expect(answer).not.toHaveProperty("scopes")
    expect(Object.keys(answer as object).sort()).toEqual(["account", "owner", "source", "trust"])
  })
})

describe("status", () => {
  test("is the contract's status answer, one entry per alias", async () => {
    const answer = (await handlers.status!.run({}, fakeCall("work"))) as Record<string, unknown> & { accounts: { alias: string; state: string }[] }
    expect(answer).toMatchObject({
      name: "elevenlabs",
      version,
      host: { version: "2.6.7", range: "2.6.7", tested: [] },
      state: "ready",
      unguardedAgents: [],
      nextStep: null,
    })
    expect(answer.accounts.map((account) => [account.alias, account.state])).toEqual([
      ["work", "ready"],
      ["personal", "ready"],
    ])
  })

  test("an account that needs a sign-in makes the state needs_sign_in", async () => {
    const offline = createFakeProvider()
    offline.setState("personal", "needs_sign_in")
    const local = createHandlers({ manifest, options, provider: offline, hostVersion: "2.6.7", accountProblems: [], accountEvents, now: () => NOW })
    const answer = (await local.status!.run({}, fakeCall("work"))) as { state: string; nextStep: string }
    expect(answer.state).toBe("needs_sign_in")
    expect(answer.nextStep).toBe("Open /mcps, choose elevenlabs-personal and sign in, or run: opencode mcp auth elevenlabs-personal")
  })

  test("an account the host reports as failed makes the state error", async () => {
    const failed = createFakeProvider()
    failed.setState("work", "error")
    const local = createHandlers({ manifest, options, provider: failed, hostVersion: "2.6.7", accountProblems: [], accountEvents, now: () => NOW })
    const answer = (await local.status!.run({}, fakeCall("work"))) as { state: string; nextStep: string }
    expect(answer.state).toBe("error")
    expect(answer.nextStep).toContain("work")
  })

  test("an unreadable agent list is a problem, never zero agents", async () => {
    const call = fakeCall("work")
    const broken = { ...call, unguardedAgents: async () => ({ ok: false as const, error: "UNAVAILABLE: the agents could not be read. Next step: check the agent configuration." }) }
    const answer = (await handlers.status!.run({}, broken)) as { state: string; unguardedAgents: string[]; nextStep: string }
    expect(answer.state).toBe("error")
    expect(answer.unguardedAgents).toEqual([])
    expect(answer.nextStep).toContain("agents could not be read")
  })
})
