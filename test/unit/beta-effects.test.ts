import { rulesFor } from "@we-the-rebel-alliance/plugin-contract/access"
import type { HostPrincipal } from "@we-the-rebel-alliance/plugin-contract/credentials"
import { describe, expect, test } from "vitest"
import { register, type RegisterContext } from "@we-the-rebel-alliance/plugin-contract/register"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { createFakeProvider, TEST_PRINCIPAL, type FakeProvider } from "../support/fake-provider.ts"

const options = { access: "ask-changes", accounts: { work: {}, personal: {} } }

interface ToolLike {
  execute(input: unknown, context: unknown): Promise<{ output: unknown; content: string }>
}

async function registered(provider: FakeProvider, decide: (action: string) => boolean = () => true, initialPrincipal: HostPrincipal | null = TEST_PRINCIPAL) {
  const tools = new Map<string, ToolLike>()
  const requested: { action: string; resources: readonly string[] }[] = []
  let principal = initialPrincipal
  const context = {
    options,
    principal: async () => principal ?? undefined,
    agent: {
      transform: async () => ({ dispose: async () => undefined }),
      list: async () => ({ data: [] }),
      get: async () => ({ data: { permissions: [] } }),
    },
    tool: {
      transform: async (callback: (editor: unknown) => void) => {
        callback({
          namespace: () => undefined,
          add: (tool: ToolLike & { name: string }) => void tools.set(tool.name, tool),
          list: () => [],
          update: () => undefined,
        })
        return { dispose: async () => undefined }
      },
    },
    session: { get: async () => ({ agent: "build", permissions: [] }) },
    permission: {
      assert: async (input: { readonly action: string; readonly resources: readonly string[] }) => {
        requested.push({ action: input.action, resources: input.resources })
        if (!decide(input.action)) throw new Error("the person declined the live change")
      },
      hook: async () => ({ dispose: async () => undefined }),
    },
    rpc: { register: async () => ({ events: { emit: async () => undefined }, dispose: async () => undefined }) },
  } as unknown as RegisterContext
  const table = createHandlers({ manifest, options, provider, hostVersion: "2.6.7", accountProblems: [], now: () => Date.parse("2026-11-20T12:00:00.000Z") })
  const registration = await register(context, manifest, table)
  const call = async (method: string, input: Readonly<Record<string, unknown>>): Promise<unknown> => {
    const tool = tools.get(method)
    if (tool === undefined) throw new Error(`no tool ${method}`)
    const answer = await tool.execute(input, {
      sessionID: "ses_beta",
      agent: "build",
      messageID: "msg_beta",
      id: `call_${method}`,
      signal: new AbortController().signal,
      progress: async () => undefined,
    })
    return answer.output
  }
  return {
    call,
    requested,
    setPrincipal(next: HostPrincipal | null) {
      principal = next
    },
    async dispose() {
      await registration.dispose()
    },
  }
}

async function codeOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (error) {
    const match = /^([A-Z][A-Z0-9_]*):/.exec(error instanceof Error ? error.message : String(error))
    return match?.[1] ?? "NO_CODE"
  }
  throw new Error("expected a refusal")
}

describe("live effect approval, decline, replay and uncertainty", () => {
  test("a preview makes no call or effect; a declined commit makes none and releases the plan; one approval makes one effect; replay adds none", async () => {
    const provider = createFakeProvider()
    let allowCommit = false
    const plugin = await registered(provider, (action) => !action.startsWith("elevenlabs.commit_") || allowCommit)
    try {
      const preview = (await plugin.call("plan_speech_generate", {
        account: "work",
        prompt: "The queue migration is complete.",
        voice_id: "voice_announcer",
        generations_count: 2,
      })) as { output: { estimate?: unknown }; planId: string; cost: string }
      expect(preview.planId).toMatch(/^[A-Za-z0-9_-]+$/)
      expect(preview.output.estimate).toBeUndefined()
      const previewChanges = (preview as { changes?: string[] }).changes?.join(" ") ?? ""
      expect(previewChanges).toContain("does not call the provider's estimate_only path")
      expect(preview.cost).toEqual({
        kind: "unknown",
        unit: "credits",
        note: "Generating 2 takes of speech spends ElevenLabs credits; the USD price is unknown.",
      })
      expect(provider.effects).toEqual([])
      expect(provider.calls).toEqual([])

      // The person declines the commit ask: the handler never runs, no effect is recorded, and the plan stays committable.
      expect(await codeOf(() => plugin.call("commit_speech_generate", { planId: preview.planId }))).toBe("PERMISSION_DENIED")
      expect(provider.effects).toEqual([])
      expect(provider.calls).toEqual([])

      allowCommit = true
      const first = (await plugin.call("commit_speech_generate", { planId: preview.planId })) as { output: { started: number; links: unknown[] } }
      expect(first.output.started).toBe(2)
      expect(first.output.links).toHaveLength(2)
      expect(provider.effects).toEqual([
        { alias: "work", tool: "creative_generate_speech", kind: "paid", input: { prompt: "The queue migration is complete.", model_id: "eleven_v4", generations_count: 2, voice_id: "voice_announcer" } },
      ])
      expect(plugin.requested.some((entry) => entry.action === "elevenlabs.commit_speech_generate" && entry.resources.includes("work:creative_generate_speech"))).toBe(true)

      const replay = (await plugin.call("commit_speech_generate", { planId: preview.planId })) as { output: unknown }
      expect(replay.output).toEqual(first.output)
      expect(provider.effects).toHaveLength(1)
    } finally {
      await plugin.dispose()
    }
  })

  test("a plan is invalidated when its owner identity or sign-in generation changes", async () => {
    const provider = createFakeProvider()
    const plugin = await registered(provider)
    try {
      const firstPreview = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      provider.setOwner("work", { id: "elevenlabs:credential:work-new", label: "Work sign-in (new)", verified: false })
      expect(await codeOf(() => plugin.call("commit_agent_create", { planId: firstPreview.planId }))).toBe("ACCOUNT_MISMATCH")
      expect(provider.effects).toEqual([])

      const secondPreview = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      provider.revoke("work")
      expect(await codeOf(() => plugin.call("commit_agent_create", { planId: secondPreview.planId }))).toBe("ACCOUNT_MISMATCH")
      expect(provider.effects).toEqual([])

      const thirdPreview = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      await plugin.call("commit_agent_create", { planId: thirdPreview.planId })
      expect(provider.effects).toHaveLength(1)
    } finally {
      await plugin.dispose()
    }
  })

  test("commits work on stock OpenCode with no host-asserted grant revision, while host grant assertions stay fail-closed", async () => {
    const provider = createFakeProvider()
    const plugin = await registered(provider, () => true, null)
    try {
      // Stock OpenCode: no host-asserted grant revision at preview or commit, so the account binding decides.
      const stock = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      expect(typeof stock.planId).toBe("string")
      await plugin.call("commit_agent_create", { planId: stock.planId })
      expect(provider.effects).toHaveLength(1)

      // A plan previewed with a host grant refuses a commit without the current grant proof.
      plugin.setPrincipal(TEST_PRINCIPAL)
      const proven = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      plugin.setPrincipal(null)
      expect(await codeOf(() => plugin.call("commit_agent_create", { planId: proven.planId }))).toBe("ACCOUNT_MISMATCH")
      expect(provider.effects).toHaveLength(1)

      // A plan previewed without a grant refuses a commit when the host later asserts one.
      plugin.setPrincipal(null)
      const unproven = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      plugin.setPrincipal(TEST_PRINCIPAL)
      expect(await codeOf(() => plugin.call("commit_agent_create", { planId: unproven.planId }))).toBe("ACCOUNT_MISMATCH")
      expect(provider.effects).toHaveLength(1)

      plugin.setPrincipal(TEST_PRINCIPAL)
      const fresh = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      await plugin.call("commit_agent_create", { planId: fresh.planId })
      expect(provider.effects).toHaveLength(2)
    } finally {
      await plugin.dispose()
    }
  })

  test("refuses a commit whose host-asserted grant id or revision changed since the preview", async () => {
    const provider = createFakeProvider()
    const plugin = await registered(provider)
    try {
      const budget = (await plugin.call("plan_image_generate", { account: "work", prompt: "A diagram." })) as { planId: string }
      plugin.setPrincipal({ actor: { kind: "agent", id: "agt_fixture" }, grants: [{ grantId: "grant_fixture", grantRev: 2 }] })
      expect(await codeOf(() => plugin.call("commit_image_generate", { planId: budget.planId }))).toBe("ACCOUNT_MISMATCH")
      expect(provider.effects).toEqual([])

      const other = (await plugin.call("plan_image_generate", { account: "work", prompt: "A diagram." })) as { planId: string }
      plugin.setPrincipal({ actor: { kind: "agent", id: "agt_fixture" }, grants: [{ grantId: "grant_other", grantRev: 2 }] })
      expect(await codeOf(() => plugin.call("commit_image_generate", { planId: other.planId }))).toBe("ACCOUNT_MISMATCH")
      expect(provider.effects).toEqual([])
    } finally {
      await plugin.dispose()
    }
  })

  test("every own commit and save_media follows allow-by-default with no stale effect: ask", () => {
    const commits = Object.entries(manifest.methods).filter(([method]) => method.startsWith("commit_") || method === "save_media")
    expect(commits.map(([method]) => method).sort()).toEqual([
      "commit_agent_create",
      "commit_agent_test_run",
      "commit_agent_update",
      "commit_batch_call_cancel",
      "commit_image_edit",
      "commit_image_generate",
      "commit_kb_attach",
      "commit_speech_generate",
      "commit_ticket_comment",
      "commit_transcribe",
      "commit_video_generate",
      "commit_voice_design",
      "commit_voice_save",
      "save_media",
    ])
    for (const [method, item] of commits) expect(item.effect, method).toBeUndefined()
    const aliases = ["work", "personal"] as const
    for (const level of ["all", "ask-changes", "read-only"] as const) {
      const rules = rulesFor(manifest, level, aliases)
      for (const [method] of commits) {
        const wanted = level === "all" ? "allow" : level === "ask-changes" ? "ask" : "deny"
        expect(rules.find((rule) => rule.action === `elevenlabs.${method}` && rule.resource === "*")?.effect, `${level}: ${method}`).toBe(wanted)
      }
    }
  })

  test("a lost response preserves an uncertain outcome: one possible effect, no retry, and the spent plan refuses a second commit", async () => {
    const provider = createFakeProvider()
    provider.setUnknownOutcome("work", "creative_generate_speech", "throw")
    const plugin = await registered(provider)
    try {
      const preview = (await plugin.call("plan_speech_generate", { account: "work", prompt: "A line.", voice_id: "voice_announcer" })) as { planId: string }
      expect(await codeOf(() => plugin.call("commit_speech_generate", { planId: preview.planId }))).toBe("UNAVAILABLE")
      expect(provider.effects).toHaveLength(1)
      expect(provider.effects[0]).toMatchObject({ kind: "paid", tool: "creative_generate_speech" })
      expect(await codeOf(() => plugin.call("commit_speech_generate", { planId: preview.planId }))).toBe("PLAN_USED")
      expect(provider.effects).toHaveLength(1)
    } finally {
      await plugin.dispose()
    }
  })

  test("an empty answer to a requested generation is unknown, not a success with zero takes", async () => {
    const provider = createFakeProvider()
    provider.setUnknownOutcome("work", "creative_generate_video", "empty")
    const plugin = await registered(provider)
    try {
      const preview = (await plugin.call("plan_video_generate", { account: "work", prompt: "A pan." })) as { planId: string }
      expect(await codeOf(() => plugin.call("commit_video_generate", { planId: preview.planId }))).toBe("UNAVAILABLE")
      expect(provider.effects).toHaveLength(1)
      expect(await codeOf(() => plugin.call("commit_video_generate", { planId: preview.planId }))).toBe("PLAN_USED")
      expect(provider.effects).toHaveLength(1)
    } finally {
      await plugin.dispose()
    }
  })

  test("a missing account refuses before any effect", async () => {
    const provider = createFakeProvider()
    const plugin = await registered(provider)
    try {
      const inputs: Record<string, Record<string, unknown>> = {
        plan_save_media: { url: "https://elevenlabsusercontent.com/file.mp3" },
        plan_speech_generate: { prompt: "A line.", voice_id: "voice_announcer" },
        plan_image_generate: { prompt: "A diagram." },
        plan_video_generate: { prompt: "A pan." },
        plan_agent_create: { prompt: "Answer questions." },
        plan_ticket_comment: { issue_id: "ticket_1", comment: "A note." },
        plan_kb_attach: { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover" },
        plan_batch_call_cancel: { batch_id: "batch_1" },
        plan_agent_update: { agent_id: "agent_1", name: "Support triage v2" },
        plan_transcribe: { model_id: "scribe_v3" },
        plan_image_edit: { prompt: "Remove the background." },
        plan_voice_design: { voice_description: "A calm narrator.", text: "Hello.", language: "en" },
        plan_voice_save: { generated_voice_id: "voice_generated_1", name: "Narrator", description: "Calm." },
        plan_agent_test_run: { agent_id: "agent_1", test_ids: ["test_1"] },
      }
      for (const [method, input] of Object.entries(inputs)) {
        expect(await codeOf(() => plugin.call(method, input)), method).toBe("ACCOUNT_REQUIRED")
      }
      expect(provider.effects).toEqual([])
      expect(provider.calls).toEqual([])
    } finally {
      await plugin.dispose()
    }
  })
})
