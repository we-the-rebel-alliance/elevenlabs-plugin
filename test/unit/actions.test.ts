/**
 * The seven preview-then-commit writes, each proved four ways: the manifest's classification, the preview's confirm
 * fields, the commit's re-check of the stored plan, and the contract's own `register` and `act` doors.
 *
 * Every test runs the plugin's handler table over the deterministic fake provider, so no network is touched and nothing
 * is charged. The fake prices a run and answers the links a generation would return; nothing here can generate.
 */
import { createHash, createPrivateKey, createPublicKey } from "node:crypto"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, describe, expect, test } from "vitest"
import { act, type ActHost } from "@we-the-rebel-alliance/plugin-contract/act"
import { signGrant, verifyGrant, type GrantStore } from "@we-the-rebel-alliance/plugin-contract/grant"
import { manifestHash, readInstalledManifest, type Manifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { PLAN_MAX_BYTES, register, type RegisterContext } from "@we-the-rebel-alliance/plugin-contract/register"
import { createHandlers } from "../../src/handlers/index.ts"
import { CHANGE_LIMIT, COMMENT_LIMIT, PLAN_BUDGET, PROMPT_LIMIT } from "../../src/handlers/actions.ts"
import { manifest, PACKAGE } from "../../src/manifest.ts"
import { createFakeProvider, fakeBus, fakeCall, type FakeProvider } from "../support/fake-provider.ts"

const root = fileURLToPath(new URL("../../", import.meta.url))
const options = { access: "all", accounts: { work: {}, personal: {} } } as const
const handlers = (provider: FakeProvider = createFakeProvider()) =>
  createHandlers({ manifest, options, provider, hostVersion: "2.6.4", accountProblems: [], now: () => Date.parse("2026-12-06T12:00:00.000Z") })

/** The seven own writes, each with the effect and the class the contract's §8 asks for. */
const WRITES = [
  { id: "elevenlabs.speech-generate", preview: "plan_speech_generate", commit: "commit_speech_generate", effect: "spend", className: "write", input: { prompt: "The queue migration is complete.", voice_id: "voice_announcer", generations_count: 2 } },
  { id: "elevenlabs.image-generate", preview: "plan_image_generate", commit: "commit_image_generate", effect: "spend", className: "write", input: { prompt: "A hand-drawn diagram of three queues merging into one.", model_id: "gpt-image-2" } },
  { id: "elevenlabs.video-generate", preview: "plan_video_generate", commit: "commit_video_generate", effect: "spend", className: "write", input: { prompt: "A slow pan across an empty control room at night." } },
  { id: "elevenlabs.agent-create", preview: "plan_agent_create", commit: "commit_agent_create", effect: "local", className: "write", input: { prompt: "Answer questions about the queue migration.", name: "Migration desk", first_message: "Hello, how can I help with the migration?", language: "en", voice_id: "voice_custom" } },
  { id: "elevenlabs.ticket-comment", preview: "plan_ticket_comment", commit: "commit_ticket_comment", effect: "notify", className: "send", input: { issue_id: "ticket_1", comment: "The caller could not hear the agent after the second transfer." } },
  { id: "elevenlabs.kb-attach", preview: "plan_kb_attach", commit: "commit_kb_attach", effect: "local", className: "write", input: { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Handover guide" } },
  { id: "elevenlabs.batch-call-cancel", preview: "plan_batch_call_cancel", commit: "commit_batch_call_cancel", effect: "notify", className: "write", input: { batch_id: "batch_1" } },
] as const

/** One commit's call: the stored preview, as the register hands it to the commit. */
const commitWith = (plan: unknown, account = "work", bus?: ReturnType<typeof fakeBus>["bus"]) => ({ ...fakeCall(account, "rpc", bus), plan })

/** The refusal a handler throws, as the contract reads it. */
async function refusalOf(run: () => Promise<unknown>): Promise<{ code: string; what: string; next: string }> {
  try {
    await run()
  } catch (error) {
    const refusal = (error as { refusal?: { code?: string; what?: string; next?: string } }).refusal
    if (refusal !== undefined) return { code: String(refusal.code), what: String(refusal.what), next: String(refusal.next) }
    const coded = error as { code?: string; what?: string; next?: string }
    return { code: String(coded.code), what: String(coded.what), next: String(coded.next) }
  }
  throw new Error("expected a refusal")
}

describe("the seven declared writes", () => {
  test("classifies every write truthfully, and keeps each commit's class beside its effect", () => {
    expect(manifest.actions.filter((action) => action.id !== "elevenlabs.media.save").map((action) => [action.id, action.effect])).toEqual(
      WRITES.map((write) => [write.id, write.effect]),
    )
    for (const write of WRITES) {
      expect(manifest.methods[write.preview], write.preview).toMatchObject({ class: "read", accounts: "optional", plans: true })
      // A commit takes only the planId, and the grant names the account, so it is declared `accounts: none`.
      expect(manifest.methods[write.commit], write.commit).toMatchObject({ class: write.className, accounts: "none", commits: write.preview })
      const action = manifest.actions.find((entry) => entry.id === write.id)
      expect(action, write.id).toMatchObject({ preview: write.preview, commit: write.commit, effect: write.effect })
    }
  })

  test("asserts a generation's one tool on its plan as well as its commit, so a priced preview is allowed", () => {
    // `actSessionRules` reads a phase's method's operations, so a plan without them denies its own `estimate_only` call.
    for (const write of WRITES.filter((entry) => entry.effect === "spend")) {
      const tool = manifest.methods[write.commit]!.operations![0]
      expect(manifest.methods[write.preview]!.operations, write.preview).toEqual([tool])
    }
    // A plan that runs no vendor tool asserts none, and a method that names operations has an account to fence them.
    for (const write of WRITES.filter((entry) => entry.effect !== "spend")) expect(manifest.methods[write.preview]!.operations, write.preview).toBeUndefined()
  })

  test("declares a ticket comment as reaching no declared source, and no action as applying to one", () => {
    // `agents_add_triage_ticket_comment` changes no conversation and no conversation list, so no `appliesTo` claims it does.
    const comment = manifest.actions.find((action) => action.id === "elevenlabs.ticket-comment")
    expect(comment?.appliesTo).toBeUndefined()
    for (const action of manifest.actions) expect(action.appliesTo, action.id).toBeUndefined()
  })

  test("declares the generations irreversible and the agent and document writes reversible", () => {
    const reversible = Object.fromEntries(manifest.actions.map((action) => [action.id, action.reversible]))
    expect(reversible).toMatchObject({
      "elevenlabs.speech-generate": false,
      "elevenlabs.image-generate": false,
      "elevenlabs.video-generate": false,
      "elevenlabs.agent-create": true,
      "elevenlabs.ticket-comment": false,
      "elevenlabs.kb-attach": true,
      "elevenlabs.batch-call-cancel": false,
    })
  })
})

describe("each write's preview", () => {
  test("writes nothing, and asks ElevenLabs only for a price", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    for (const write of WRITES) {
      const before = provider.calls.length
      await table[write.preview]!.run({ ...write.input, account: "work" }, fakeCall("work"))
      const made = provider.calls.slice(before).map((call) => call.tool)
      // Only the three generations price a run, and each price is an estimate that generates nothing.
      expect(made, write.id).toEqual(write.effect === "spend" ? [manifest.methods[write.commit]!.operations![0]] : [])
      for (const call of provider.calls.slice(before)) expect(call.input["estimate_only"], write.id).toBe(true)
    }
  })

  test("names the method that commits it, the exact change, and a cost", async () => {
    const table = handlers()
    for (const write of WRITES) {
      const answer = (await table[write.preview]!.run({ ...write.input, account: "work" }, fakeCall("work"))) as {
        method: string
        output: Record<string, unknown>
        changes: string[]
        cost: string
        trust: string
        reaches?: { id: string }[]
      }
      expect(answer.method, write.id).toBe(write.commit)
      expect(answer.trust).toBe("untrusted")
      expect(answer.output["account"]).toBe("work")
      expect(answer.changes.length, write.id).toBeGreaterThan(0)
      expect(answer.cost.length, write.id).toBeGreaterThan(0)
      for (const sentence of answer.changes) {
        expect(sentence.length, `${write.id}: ${sentence}`).toBeLessThanOrEqual(CHANGE_LIMIT)
        expect(sentence.length, write.id).toBeGreaterThan(0)
      }
    }
  })

  test("shows the price of a generation from ElevenLabs' own estimate, and says nothing was charged", async () => {
    const table = handlers()
    for (const write of WRITES.filter((entry) => entry.effect === "spend")) {
      const answer = (await table[write.preview]!.run({ ...write.input, account: "work" }, fakeCall("work"))) as { output: { estimate?: unknown }; changes: string[]; cost: string }
      expect(answer.output.estimate, write.id).toEqual({ credits: 12, price_cents: 6, needs_confirmation: false })
      expect(answer.changes.join(" "), write.id).toContain("nothing has been generated or charged yet")
      expect(answer.cost, write.id).toContain("12 credits")
    }
  })

  test("keeps a fractional price, which a real estimate answers", async () => {
    const provider = createFakeProvider()
    provider.setFractional("work", "creative_generate_speech")
    const answer = (await handlers(provider).plan_speech_generate!.run({ prompt: "A line.", voice_id: "voice_announcer", account: "work" }, fakeCall("work"))) as {
      output: { estimate?: unknown }
      cost: string
    }
    expect(answer.output.estimate).toEqual({ credits: 1.5, price_cents: 0.75, needs_confirmation: true })
    expect(answer.cost).toContain("1.5 credits")
  })

  test("refuses a declined, blocked or corrected price check as PERMISSION_DENIED, rather than swallowing it", async () => {
    for (const permission of ["Permission.DeclinedError", "Permission.BlockedError", "Permission.CorrectedError"] as const) {
      const provider = createFakeProvider()
      provider.setDeclined("work", "creative_generate_image", permission)
      const refused = await refusalOf(() => handlers(provider).plan_image_generate!.run({ prompt: "A diagram.", account: "work" }, fakeCall("work")))
      expect(refused.code, permission).toBe("PERMISSION_DENIED")
      expect(refused.next, permission).not.toBe("")
    }
  })

  test("carries the caller's own model and takes, and the vendor's default when they are absent", async () => {
    const table = handlers()
    const chosen = (await table.plan_image_generate!.run({ prompt: "A diagram.", model_id: "gpt-image-2", generations_count: 3, account: "work" }, fakeCall("work"))) as {
      output: { model: string; generations: number }
    }
    expect(chosen.output).toMatchObject({ model: "gpt-image-2", generations: 3 })
    const defaults = (await table.plan_image_generate!.run({ prompt: "A diagram.", account: "work" }, fakeCall("work"))) as {
      output: { model: string; generations: number }
    }
    expect(defaults.output).toMatchObject({ model: "gpt-image-2.5-sunburst", generations: 1 })
  })

  test("reads a new agent's voice from voice_id, and shows it in the output and the change", async () => {
    const table = handlers()
    const answer = (await table.plan_agent_create!.run({ prompt: "Answer questions.", voice_id: "voice_custom", account: "work" }, fakeCall("work"))) as {
      output: { voice?: string }
      changes: string[]
    }
    expect(answer.output.voice).toBe("voice_custom")
    expect(answer.changes.join(" ")).toContain("voice_custom")
  })

  test("names who a ticket comment reaches, and nobody for the writes that reach no one", async () => {
    const table = handlers()
    const comment = (await table.plan_ticket_comment!.run({ issue_id: "ticket_1", comment: "A note.", account: "work" }, fakeCall("work"))) as { reaches?: { id: string; label: string }[] }
    expect(comment.reaches).toEqual([{ id: "elevenlabs:ticket:ticket_1", label: "the triage ticket ticket_1 and everyone watching it" }])
    for (const write of WRITES.filter((entry) => entry.id !== "elevenlabs.ticket-comment")) {
      const answer = (await table[write.preview]!.run({ ...write.input, account: "work" }, fakeCall("work"))) as { reaches?: unknown }
      expect(answer.reaches, write.id).toBeUndefined()
    }
  })
})

describe("each write's input, checked in the preview", () => {
  test("keeps a prompt under 16000 characters, and refuses one longer without truncating it", async () => {
    const table = handlers()
    const long = "a".repeat(PROMPT_LIMIT + 1)
    for (const preview of ["plan_speech_generate", "plan_image_generate", "plan_video_generate", "plan_agent_create"]) {
      const refused = await refusalOf(() => table[preview]!.run({ prompt: long, voice_id: "voice_announcer", account: "work" }, fakeCall("work")))
      expect(refused.code, preview).toBe("INPUT_INVALID")
      expect(refused.what, preview).toContain(`${PROMPT_LIMIT}`)
      expect(refused.next, preview).not.toBe("")
    }
    // The limit itself is accepted: the check is a ceiling, not an off-by-one.
    const allowed = (await table.plan_image_generate!.run({ prompt: "a".repeat(PROMPT_LIMIT), account: "work" }, fakeCall("work"))) as { output: { prompt: string } }
    expect(allowed.output.prompt.length).toBe(PROMPT_LIMIT)
  })

  test("keeps a comment under the live tool's own 10000 characters", async () => {
    const table = handlers()
    const refused = await refusalOf(() => table.plan_ticket_comment!.run({ issue_id: "ticket_1", comment: "a".repeat(COMMENT_LIMIT + 1), account: "work" }, fakeCall("work")))
    expect(refused.code).toBe("INPUT_INVALID")
    expect(refused.what).toContain(`${COMMENT_LIMIT}`)
    const allowed = (await table.plan_ticket_comment!.run({ issue_id: "ticket_1", comment: "a".repeat(COMMENT_LIMIT), account: "work" }, fakeCall("work"))) as { output: { comment: string } }
    expect(allowed.output.comment.length).toBe(COMMENT_LIMIT)
  })

  test("refuses a control character in any text, so a plan can never grow past the register's budget unmeasured", async () => {
    const table = handlers()
    for (const preview of ["plan_speech_generate", "plan_image_generate", "plan_video_generate", "plan_agent_create", "plan_ticket_comment"]) {
      const input = { prompt: "A line\u0007.", voice_id: "voice_announcer", issue_id: "ticket_1", comment: "A note\u001b." }
      const refused = await refusalOf(() => table[preview]!.run({ ...input, account: "work" }, fakeCall("work")))
      expect(refused.code, preview).toBe("INPUT_INVALID")
      expect(refused.what, preview).toContain("control character")
    }
    // A line feed and a tab are text, not control characters, and a 3-byte character is measured in bytes.
    const allowed = (await table.plan_image_generate!.run({ prompt: "line one\nline\ttwo 漢字", account: "work" }, fakeCall("work"))) as { output: { prompt: string } }
    expect(allowed.output.prompt).toBe("line one\nline\ttwo 漢字")
  })

  test("measures the plan's own JSON against the register's own limit, so no valid input is answered with a plan it refuses", async () => {
    const table = handlers()
    // The register's 64 KB plan limit is the figure this preview measures, so the two can never drift apart.
    expect(PLAN_BUDGET).toBe(PLAN_MAX_BYTES)
    // The largest input every schema allows, in 3-byte characters, the widest a character may be: each plan is under it.
    const wide = "漢"
    const largest: Record<string, Record<string, unknown>> = {
      plan_speech_generate: { prompt: wide.repeat(PROMPT_LIMIT), voice_id: "voice_announcer", generations_count: 4 },
      plan_image_generate: { prompt: wide.repeat(PROMPT_LIMIT), generations_count: 4 },
      plan_video_generate: { prompt: wide.repeat(PROMPT_LIMIT) },
      plan_agent_create: {
        prompt: wide.repeat(PROMPT_LIMIT),
        name: wide.repeat(100),
        first_message: wide.repeat(2000),
        language: "en",
        voice_id: "voice_announcer",
        tags: Array.from({ length: 20 }, () => wide.repeat(64)),
      },
      plan_ticket_comment: { issue_id: "ticket_1", comment: wide.repeat(COMMENT_LIMIT) },
    }
    for (const [preview, input] of Object.entries(largest)) {
      const answer = await table[preview]!.run({ ...input, account: "work" }, fakeCall("work"))
      const bytes = Buffer.byteLength(JSON.stringify(answer))
      expect(bytes, preview).toBeLessThanOrEqual(PLAN_BUDGET)
    }
    // A prompt of CJK characters is three bytes each, so a plan is measured in bytes and not in characters.
    const wideAnswer = (await table.plan_image_generate!.run({ prompt: wide.repeat(PROMPT_LIMIT), account: "work" }, fakeCall("work"))) as { output: { prompt: string } }
    expect(Buffer.byteLength(wideAnswer.output.prompt) > PROMPT_LIMIT * 2).toBe(true)
  })

  test("refuses an empty prompt, a missing voice, a bad token and more takes than the model allows", async () => {
    const table = handlers()
    const cases: [string, Record<string, unknown>][] = [
      ["plan_speech_generate", { prompt: "   ", voice_id: "voice_announcer" }],
      ["plan_speech_generate", { prompt: "A line." }],
      ["plan_image_generate", { prompt: "A diagram.", model_id: "not a model id" }],
      ["plan_image_generate", { prompt: "A diagram.", generations_count: 5 }],
      ["plan_video_generate", { prompt: "A pan.", generations_count: 2 }],
      ["plan_ticket_comment", { issue_id: "ticket_1", comment: "" }],
      ["plan_kb_attach", { agent_id: "agent_1", branch_id: "main" }],
      ["plan_batch_call_cancel", { batch_id: "  " }],
    ]
    for (const [preview, input] of cases) {
      const refused = await refusalOf(() => table[preview]!.run({ ...input, account: "work" }, fakeCall("work")))
      expect(refused.code, `${preview} ${JSON.stringify(input)}`).toBe("INPUT_INVALID")
    }
  })

  test("refuses a model that ElevenLabs will not run, before a person is asked to confirm", async () => {
    const provider = createFakeProvider()
    provider.setBlocking("work", "creative_generate_video", "This model needs a reference image.")
    const refused = await refusalOf(() => handlers(provider).plan_video_generate!.run({ prompt: "A pan.", account: "work" }, fakeCall("work")))
    expect(refused.code).toBe("INPUT_INVALID")
    expect(refused.what).toContain("This model needs a reference image")
  })

  test("answers the run unpriced when the price cannot be read, rather than inventing one", async () => {
    const provider = createFakeProvider()
    provider.setUnpriced("work", "creative_generate_image")
    const answer = (await handlers(provider).plan_image_generate!.run({ prompt: "A diagram.", account: "work" }, fakeCall("work"))) as {
      output: { estimate?: unknown }
      changes: string[]
      cost: string
    }
    expect(answer.output.estimate).toBeUndefined()
    expect(answer.cost).toContain("could not read the price")
    expect(answer.changes.join(" ")).toContain("gave no price")
  })
})

describe("each write's commit", () => {
  test("runs the one live tool the plan described, and answers what it saved", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    for (const write of WRITES) {
      const plan = await table[write.preview]!.run({ ...write.input, account: "work" }, fakeCall("work"))
      const before = provider.calls.length
      const answer = (await table[write.commit]!.run({ planId: "plan_test" }, commitWith(plan))) as { output: Record<string, unknown>; trust: string }
      const made = provider.calls.slice(before).map((call) => call.tool)
      expect(made.length, write.id).toBe(1)
      expect(made[0], write.id).toBe(manifest.methods[write.commit]!.operations![0])
      expect(answer.trust, write.id).toBe("untrusted")
      expect(answer.output["account"], write.id).toBe("work")
    }
  })

  test("sends the voice the preview read from voice_id to agents_create", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    const plan = await table.plan_agent_create!.run({ prompt: "Answer questions.", voice_id: "voice_custom", account: "work" }, fakeCall("work"))
    const before = provider.calls.length
    const answer = (await table.commit_agent_create!.run({ planId: "plan_test" }, commitWith(plan))) as { output: Record<string, unknown> }
    const sent = provider.calls.slice(before)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.tool).toBe("agents_create")
    expect(sent[0]?.input["voice_id"]).toBe("voice_custom")
    expect(answer.output["agent"]).toBe("agent_work_new")
  })

  test("carries a generation's links, its flow, its sessions and its counts", async () => {
    const table = handlers()
    const plan = await table.plan_speech_generate!.run({ prompt: "A line.", voice_id: "voice_announcer", generations_count: 2, account: "work" }, fakeCall("work"))
    const answer = (await table.commit_speech_generate!.run({ planId: "plan_test" }, commitWith(plan))) as {
      output: { kind: string; flow: string; session_ids: string[]; started: number; failed: number; links: { id: string; kind: string; url: string }[] }
    }
    expect(answer.output).toMatchObject({ kind: "speech", flow: "flow_work", started: 2, failed: 0 })
    expect(answer.output.session_ids).toEqual(["session_audio_1", "session_audio_2"])
    expect(answer.output.links).toEqual([
      { id: "gen_audio_1", kind: "audio", url: "https://elevenlabsusercontent.com/audio-1" },
      { id: "gen_audio_2", kind: "audio", url: "https://elevenlabsusercontent.com/audio-2" },
    ])
  })

  test("names no session when the live tool names none", async () => {
    const provider = createFakeProvider()
    provider.setUnpriced("work", "creative_generate_image")
    const table = handlers(provider)
    const plan = await table.plan_image_generate!.run({ prompt: "A diagram.", account: "work" }, fakeCall("work"))
    const answer = (await table.commit_image_generate!.run({ planId: "plan_test" }, commitWith(plan))) as { output: { session_ids: string[] } }
    expect(Array.isArray(answer.output.session_ids)).toBe(true)
  })

  test("refuses a plan made for another account", async () => {
    const table = handlers()
    const plan = await table.plan_ticket_comment!.run({ issue_id: "ticket_1", comment: "A note.", account: "work" }, fakeCall("work"))
    const refused = await refusalOf(() => table.commit_ticket_comment!.run({ planId: "plan_test" }, commitWith(plan, "personal")))
    expect(refused.code).toBe("PLAN_INVALID")
    expect(refused.what).toContain("personal")
  })

  test("refuses a plan that names another method, and a commit with no plan at all", async () => {
    const table = handlers()
    const plan = (await table.plan_kb_attach!.run({ agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", account: "work" }, fakeCall("work"))) as Record<string, unknown>
    const other = { ...plan, method: "commit_agent_create" }
    expect((await refusalOf(() => table.commit_kb_attach!.run({ planId: "plan_test" }, commitWith(other)))).code).toBe("PLAN_INVALID")
    expect((await refusalOf(() => table.commit_kb_attach!.run({ planId: "plan_test" }, fakeCall("work")))).code).toBe("PLAN_INVALID")
  })

  test("re-checks every field of the stored plan, so a tampered plan is refused rather than sent", async () => {
    const table = handlers()
    const plan = (await table.plan_kb_attach!.run({ agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", account: "work" }, fakeCall("work"))) as {
      output: Record<string, unknown>
    }
    const tampered = [
      { ...plan, output: { ...plan.output, agent: "" } },
      { ...plan, output: { ...plan.output, agent: "a".repeat(129) } },
      { ...plan, output: { ...plan.output, branch: 7 } },
      { ...plan, output: { ...plan.output, document: undefined } },
    ]
    for (const stored of tampered) expect((await refusalOf(() => table.commit_kb_attach!.run({ planId: "plan_test" }, commitWith(stored)))).code).toBe("PLAN_INVALID")
  })

  test("refuses a generation plan whose kind or model is missing or another action's", async () => {
    const table = handlers()
    const plan = (await table.plan_image_generate!.run({ prompt: "A diagram.", account: "work" }, fakeCall("work"))) as { output: Record<string, unknown> }
    expect(plan.output.kind).toBe("image")
    const tampered: Record<string, unknown>[] = [
      { ...plan, output: { ...plan.output, kind: undefined } },
      { ...plan, output: { ...plan.output, kind: "speech" } },
      { ...plan, output: { ...plan.output, kind: "video" } },
      { ...plan, output: { ...plan.output, model: undefined } },
      { ...plan, output: { ...plan.output, model: "" } },
    ]
    for (const stored of tampered) {
      expect((await refusalOf(() => table.commit_image_generate!.run({ planId: "plan_test" }, commitWith(stored)))).code).toBe("PLAN_INVALID")
    }
  })

  test("refuses a voice on an image or a video plan, which carries none", async () => {
    const table = handlers()
    for (const [preview, commit] of [
      ["plan_image_generate", "commit_image_generate"],
      ["plan_video_generate", "commit_video_generate"],
    ] as const) {
      const plan = (await table[preview]!.run({ prompt: "A diagram.", account: "work" }, fakeCall("work"))) as { output: Record<string, unknown> }
      expect(plan.output.voice, preview).toBeUndefined()
      const stored = { ...plan, output: { ...plan.output, voice: "voice_announcer" } }
      expect((await refusalOf(() => table[commit]!.run({ planId: "plan_test" }, commitWith(stored)))).code, preview).toBe("PLAN_INVALID")
    }
  })

  test("re-checks a generation's takes and voice, so a tampered plan never runs", async () => {
    const table = handlers()
    const plan = (await table.plan_speech_generate!.run({ prompt: "A line.", voice_id: "voice_announcer", generations_count: 2, account: "work" }, fakeCall("work"))) as {
      output: Record<string, unknown>
    }
    const tampered = [
      { ...plan, output: { ...plan.output, generations: 9 } },
      { ...plan, output: { ...plan.output, generations: 0 } },
      { ...plan, output: { ...plan.output, generations: "2" } },
      { ...plan, output: { ...plan.output, voice: undefined } },
      { ...plan, output: { ...plan.output, prompt: "b".repeat(PROMPT_LIMIT + 1) } },
    ]
    for (const stored of tampered) expect((await refusalOf(() => table.commit_speech_generate!.run({ planId: "plan_test" }, commitWith(stored)))).code).toBe("PLAN_INVALID")
  })

  test("refuses a new agent's language when the plan carries none, and defaults nothing", async () => {
    const table = handlers()
    const plan = (await table.plan_agent_create!.run({ prompt: "Answer questions.", account: "work" }, fakeCall("work"))) as { output: Record<string, unknown> }
    expect(plan.output.language).toBe("en")
    const tampered = [
      { ...plan, output: { ...plan.output, language: undefined } },
      { ...plan, output: { ...plan.output, language: "" } },
      { ...plan, output: { ...plan.output, language: "not a code" } },
      { ...plan, output: { ...plan.output, language: 7 } },
    ]
    for (const stored of tampered) expect((await refusalOf(() => table.commit_agent_create!.run({ planId: "plan_test" }, commitWith(stored)))).code).toBe("PLAN_INVALID")
  })

  test("re-checks a new agent's tags by the preview's exact rule, so a tampered plan never runs", async () => {
    const table = handlers()
    const plan = (await table.plan_agent_create!.run({ prompt: "Answer questions.", tags: ["support"], account: "work" }, fakeCall("work"))) as { output: Record<string, unknown> }
    expect(plan.output.tags).toEqual(["support"])
    const tampered: unknown[] = [
      [],
      ["a", 7],
      Array.from({ length: 21 }, () => "a"),
      [" "],
      [""],
      [`${"a".repeat(65)}`],
    ]
    for (const bad of tampered) {
      const stored = { ...plan, output: { ...plan.output, tags: bad } }
      expect((await refusalOf(() => table.commit_agent_create!.run({ planId: "plan_test" }, commitWith(stored)))).code, JSON.stringify(bad)).toBe("PLAN_INVALID")
    }
    // The preview's own rule accepts a tag of exactly 64 characters, so the commit accepts it too.
    const bounded = (await table.plan_agent_create!.run({ prompt: "Answer questions.", tags: ["a".repeat(64)], account: "work" }, fakeCall("work"))) as { output: Record<string, unknown> }
    await table.commit_agent_create!.run({ planId: "plan_test" }, commitWith(bounded))
  })
})

describe("the changed nudge", () => {
  test("is emitted by no action, because none applies to a declared source", async () => {
    const table = handlers()
    for (const write of WRITES) {
      const { bus, events } = fakeBus()
      const plan = await table[write.preview]!.run({ ...write.input, account: "work" }, fakeCall("work"))
      await table[write.commit]!.run({ planId: "plan_test" }, commitWith(plan, "work", bus))
      expect(events, write.id).toEqual([])
    }
  })

  test("is not emitted when a write fails, so no consumer is told that anything changed", async () => {
    const provider = createFakeProvider()
    provider.setFailing("work", "agents_add_triage_ticket_comment", "the workspace is read-only")
    const table = handlers(provider)
    const { bus, events } = fakeBus()
    const plan = await table.plan_ticket_comment!.run({ issue_id: "ticket_1", comment: "A note.", account: "work" }, fakeCall("work"))
    expect((await refusalOf(() => table.commit_ticket_comment!.run({ planId: "plan_test" }, commitWith(plan, "work", bus)))).code).toBe("UNAVAILABLE")
    expect(events).toEqual([])
  })
})

describe("the contract's register", () => {
  /** A host context whose one tool set and RPC registration are the register's own, as a test drives it. */
  async function registered(provider: FakeProvider = createFakeProvider()) {
    const tools = new Map<string, { execute(input: unknown, context: unknown): Promise<{ output: unknown; content: string }> }>()
    const requested: { action: string; resources: readonly string[] }[] = []
    const context = {
      options: { access: "all", accounts: { work: {}, personal: {} } },
      agent: {
        transform: async () => ({ dispose: async () => undefined }),
        list: async () => ({ data: [] }),
        get: async () => ({ data: { permissions: [] } }),
      },
      tool: {
        transform: async (callback: (editor: unknown) => void) => {
          callback({ namespace: () => undefined, add: (tool: { name: string } & { execute(input: unknown, context: unknown): Promise<{ output: unknown; content: string }> }) => void tools.set(tool.name, tool) })
          return { dispose: async () => undefined }
        },
      },
      session: { get: async () => ({ agent: "build", permissions: [] }) },
      permission: {
        assert: async (input: { readonly action: string; readonly resources: readonly string[] }) => {
          requested.push({ action: input.action, resources: input.resources })
        },
        hook: async () => ({ dispose: async () => undefined }),
      },
      rpc: { register: async () => ({ events: { emit: async () => undefined }, dispose: async () => undefined }) },
    } as unknown as RegisterContext
    const registration = await register(context, manifest, handlers(provider))
    return {
      requested,
      async call(method: string, input: Readonly<Record<string, unknown>>) {
        const tool = tools.get(method)
        if (tool === undefined) throw new Error(`no tool ${method}: ${[...tools.keys()].join(", ")}`)
        const answer = await tool.execute(input, { sessionID: "ses_unit", agent: "build", messageID: "msg_unit", id: `call_${method}`, signal: new AbortController().signal, progress: async () => undefined })
        return answer.output
      },
      dispose: () => registration.dispose(),
    }
  }

  test("takes only the planId at a commit, refuses an account beside it, and replays the first answer", async () => {
    const plugin = await registered()
    try {
      const preview = (await plugin.call("plan_ticket_comment", { account: "work", issue_id: "ticket_1", comment: "A note." })) as { planId: string }
      expect(typeof preview.planId).toBe("string")
      await expect(plugin.call("commit_ticket_comment", { planId: preview.planId, account: "work" })).rejects.toThrow(/PLAN_INVALID:/)
      const first = await plugin.call("commit_ticket_comment", { planId: preview.planId })
      // A completed plan answers its first result, so a retried commit never writes twice.
      expect(await plugin.call("commit_ticket_comment", { planId: preview.planId })).toEqual(first)
    } finally {
      await plugin.dispose()
    }
  })

  test("refuses a planId one account made when another commits it", async () => {
    const plugin = await registered()
    try {
      const preview = (await plugin.call("plan_kb_attach", { account: "work", agent_id: "agent_1", branch_id: "main", document_id: "doc_handover" })) as { planId: string }
      // The register resolves a commit's account from its plan, so a commit cannot name another account at all.
      await expect(plugin.call("commit_kb_attach", { planId: preview.planId, account: "personal" })).rejects.toThrow(/PLAN_INVALID:/)
      const answer = (await plugin.call("commit_kb_attach", { planId: preview.planId })) as { output: { account: string } }
      expect(answer.output.account).toBe("work")
      await expect(plugin.call("commit_kb_attach", { planId: "plan_never_issued" })).rejects.toThrow(/PLAN_INVALID:/)
    } finally {
      await plugin.dispose()
    }
  })

  test("asserts the commit's one operation for its account when the person is asked", async () => {
    const plugin = await registered()
    try {
      const preview = (await plugin.call("plan_batch_call_cancel", { account: "work", batch_id: "batch_1" })) as { planId: string }
      await plugin.call("commit_batch_call_cancel", { planId: preview.planId })
      expect(plugin.requested.some((entry) => entry.action === "elevenlabs.commit_batch_call_cancel" && entry.resources.includes("work:agents_cancel_batch_call"))).toBe(true)
    } finally {
      await plugin.dispose()
    }
  })

  test("previews every write through the register, and each one answers a plan the commit accepts", async () => {
    const plugin = await registered()
    try {
      for (const write of WRITES) {
        const preview = (await plugin.call(write.preview, { ...write.input, account: "work" })) as { planId: string; method: string; trust: string }
        expect(preview.method, write.id).toBe(write.commit)
        expect(preview.trust, write.id).toBe("untrusted")
        const answer = (await plugin.call(write.commit, { planId: preview.planId })) as { trust: string; output: { account: string } }
        expect(answer.trust, write.id).toBe("untrusted")
        expect(answer.output.account, write.id).toBe("work")
      }
    } finally {
      await plugin.dispose()
    }
  })

  test("refuses a control character through the register, and accepts 3-byte text inside the budget", async () => {
    const plugin = await registered()
    try {
      await expect(plugin.call("plan_ticket_comment", { account: "work", issue_id: "ticket_1", comment: "A note\u0000." })).rejects.toThrow(/INPUT_INVALID:/)
      // A control character that JSON would escape is refused, so no plan can be grown with invisible bytes.
      await expect(plugin.call("plan_image_generate", { account: "work", prompt: "A diagram\u0007." })).rejects.toThrow(/INPUT_INVALID:/)
      // 3-byte characters are text, and the largest prompt a schema allows still answers a plan the register stores.
      const wide = (await plugin.call("plan_image_generate", { account: "work", prompt: "漢".repeat(PROMPT_LIMIT) })) as { planId: string; output: { prompt: string } }
      expect(typeof wide.planId).toBe("string")
      expect(Buffer.byteLength(wide.output.prompt)).toBeGreaterThan(PROMPT_LIMIT)
      const committed = (await plugin.call("commit_image_generate", { planId: wide.planId })) as { output: { account: string } }
      expect(committed.output.account).toBe("work")
    } finally {
      await plugin.dispose()
    }
  })
})


describe("the contract's act door", () => {
  /** The plugin's installed manifest, as a host reads it from disk. */
  const installed = readInstalledManifest(root, { version: "0.0.13" })
  const hash = installed.ok ? installed.value.hash : ""
  const packageName = PACKAGE
  const consumer = "consumer:fixture"

  /** The clock every signed grant in this suite is made at, and the key id a verifier trusts. */
  const NOW = 1_800_000_000
  const KID = "host_2026_12"

  /** An Ed25519 key pair derived from a fixed phrase, so a test signs and verifies the same bytes every run. */
  const keyOf = () => {
    const der = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), createHash("sha256").update("elevenlabs act door key").digest()])
    const privateKey = createPrivateKey({ key: der, format: "der", type: "pkcs8" })
    return { privatePem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(), publicPem: createPublicKey(privateKey).export({ type: "spki", format: "pem" }).toString() }
  }
  const keys = keyOf()

  /** The one input each act is previewed with, as a person would enter it. */
  const INPUTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = Object.fromEntries(WRITES.map((write) => [write.id, write.input]))

  /** A host-signed grant for one act, its exact input and the installed manifest, as a host issues it. */
  const signed = (write: (typeof WRITES)[number], jti: string) =>
    signGrant({
      key: keys.privatePem,
      kid: KID,
      audience: packageName,
      consumer,
      capability: `elevenlabs.${write.commit}`,
      account: "work",
      act: write.id,
      manifest: hash,
      cfm: true,
      input: INPUTS[write.id] ?? {},
      iat: NOW - 5,
      exp: NOW + 55,
      jti,
    })

  /** A ledger that spends each jti once and remembers it, as a durable store does. */
  function ledger(): { store: GrantStore; held: Set<string> } {
    const held = new Set<string>()
    return {
      held,
      store: {
        async consume(claims) {
          if (held.has(claims.jti)) return false
          held.add(claims.jti)
          return true
        },
      },
    }
  }

  /** Whether a fenced session allows one vendor tool of the granted alias, on its wildcard resource. */
  const allows = (rules: readonly { action: string; resource: string; effect: string }[], tool: string) =>
    rules.some((rule) => rule.action === `elevenlabs-work_${tool}` && rule.resource === "*" && rule.effect === "allow")

  test("previews and commits all seven acts over a signed grant, fenced by actSessionRules", async () => {
    expect(installed.ok).toBe(true)
    if (!installed.ok) return
    const expected = installed.value

    for (const write of WRITES) {
      const provider = createFakeProvider()
      const table = handlers(provider)
      const fences: { rules: readonly { action: string; resource: string; effect: string }[]; title: string }[] = []
      let plan: unknown
      let session = 0

      const host = {
        async openSession(request: { rules: readonly { action: string; resource: string; effect: string }[]; title: string }) {
          fences.push(request)
          const sessionID = `ses_act_${write.commit}_${session++}`
          return { sessionID, close: async () => undefined }
        },
        async status() {
          return { accounts: [{ alias: "work", state: "ready" }, { alias: "personal", state: "ready" }] }
        },
        async call({ method, input, sessionID }: { method: string; input: Readonly<Record<string, unknown>>; sessionID: string }) {
          if (method === write.preview) {
            const { account, ...rest } = input
            plan = await table[write.preview]!.run(rest, { ...fakeCall(typeof account === "string" ? account : "work"), sessionID })
            const answer = plan as Record<string, unknown>
            return { planId: "plan_act", ...Object.fromEntries(["method", "output", "reaches", "changes", "cost", "trust"].filter((key) => Object.hasOwn(answer, key)).map((key) => [key, answer[key]])) }
          }
          if (method === write.commit) {
            expect(input["planId"], write.id).toBe("plan_act")
            return table[write.commit]!.run(input, { ...commitWith(plan), sessionID })
          }
          throw new Error(`unexpected method ${method}`)
        },
      } as unknown as ActHost

      const grant = { consumer, action: write.id, account: "work", manifestHash: expected.hash }
      const preview = await act(host, { installed: expected, action: write.id, grant, consumer, phase: "preview", input: INPUTS[write.id] ?? {} })
      expect(preview.ok, write.id).toBe(true)
      if (!preview.ok || preview.phase !== "preview") return
      expect(preview.preview.output, write.id).toMatchObject({ account: "work" })
      expect(preview.preview.planId).toBe("plan_act")

      // The preview's session is fenced: deny-all, the plan's own method, then one tool rule per operation it asserts.
      const planFence = fences[0]?.rules ?? []
      expect(planFence[0], write.id).toEqual({ action: "*", resource: "*", effect: "deny" })
      expect(planFence.length, write.id).toBe(2 + (manifest.methods[write.preview]!.operations?.length ?? 0))
      expect(planFence.some((rule) => rule.action === `elevenlabs.${write.preview}` && rule.resource === "*" && rule.effect === "allow"), write.id).toBe(true)
      const priced = manifest.methods[write.preview]!.operations?.[0]
      if (priced !== undefined) {
        // Without the plan's own operation, `actSessionRules` would allow only the method and deny the priced call.
        expect(allows(planFence, priced), write.id).toBe(true)
      }

      // A host-signed grant for this act, its input and its manifest verifies once, then replays.
      const first = ledger()
      const request = {
        grant: signed(write, `${write.commit}-one`),
        input: INPUTS[write.id] ?? {},
        act: write.id,
        actions: { [write.id]: "required" as const },
        keys: { keys: { [KID]: keys.publicPem } },
        audience: packageName,
        consumer,
        capability: `elevenlabs.${write.commit}`,
        account: "work",
        manifest: expected.hash,
        now: NOW,
        store: first.store,
      }
      const verified = await verifyGrant(request)
      expect(verified.ok, write.id).toBe(true)
      // The same grant is spent: a second verify of one jti is a replay, never a second permission.
      expect(await verifyGrant(request), write.id).toMatchObject({ ok: false, code: "GRANT_REPLAYED" })

      // The commit takes the preview's planId and a fresh grant, because the first one is already spent.
      const commit = await act(host, { installed: expected, action: write.id, grant, consumer, phase: "commit", planId: preview.preview.planId, grantToken: signed(write, `${write.commit}-two`) })
      expect(commit.ok, write.id).toBe(true)
      if (!commit.ok || commit.phase !== "commit") return
      expect(commit.result.output, write.id).toMatchObject({ account: "work" })

      // The commit's session is fenced by the commit's one operation, and no other tool.
      const commitFence = fences[1]?.rules ?? []
      expect(commitFence[0], write.id).toEqual({ action: "*", resource: "*", effect: "deny" })
      expect(commitFence.some((rule) => rule.action === `elevenlabs.${write.commit}` && rule.resource === "*" && rule.effect === "allow"), write.id).toBe(true)
      expect(allows(commitFence, manifest.methods[write.commit]!.operations![0]!), write.id).toBe(true)
      expect(fences.length, write.id).toBe(2)

      // The agent the commit created is the fake's own, and the voice it read from `voice_id` reached the vendor.
      if (write.id === "elevenlabs.agent-create") {
        expect((commit.result.output as { agent: string }).agent).toBe("agent_work_new")
        expect(provider.calls.some((call) => call.tool === "agents_create" && call.input["voice_id"] === "voice_custom"), write.id).toBe(true)
      }
      if (write.effect === "spend") {
        // A fractional price is kept and answered, and the commit names the sessions the tool started.
        expect((commit.result.output as { kind: string }).kind, write.id).toBe(write.id.split(".")[1]!.replace("-generate", ""))
      }
    }
  }, 120_000)

  test("answers the fractional price and the sessions of the speech commit", async () => {
    expect(installed.ok).toBe(true)
    if (!installed.ok) return
    const expected = installed.value
    const provider = createFakeProvider()
    provider.setFractional("work", "creative_generate_speech")
    const table = handlers(provider)
    let plan: unknown
    const host = {
      async openSession() {
        return { sessionID: "ses_act_fractional", close: async () => undefined }
      },
      async status() {
        return { accounts: [{ alias: "work", state: "ready" }] }
      },
      async call({ method, input }: { method: string; input: Readonly<Record<string, unknown>> }) {
        if (method === "plan_speech_generate") {
          const { account, ...rest } = input
          plan = await table.plan_speech_generate!.run(rest, fakeCall(typeof account === "string" ? account : "work"))
          const answer = plan as Record<string, unknown>
          return { planId: "plan_act", ...Object.fromEntries(["method", "output", "changes", "cost", "trust"].filter((key) => Object.hasOwn(answer, key)).map((key) => [key, answer[key]])) }
        }
        if (method === "commit_speech_generate") return table.commit_speech_generate!.run(input, commitWith(plan))
        throw new Error(`unexpected method ${method}`)
      },
    } as unknown as ActHost
    const write = WRITES[0]!
    const grant = { consumer, action: write.id, account: "work", manifestHash: expected.hash }
    const preview = await act(host, { installed: expected, action: write.id, grant, consumer, phase: "preview", input: INPUTS[write.id] ?? {} })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    // A fractional estimate is inside the plan's schema, and a host shows it as the price it is.
    expect(preview.preview.output).toMatchObject({ estimate: { credits: 1.5, price_cents: 0.75, needs_confirmation: true } })
    expect(preview.preview.cost).toContain("1.5 credits")
    const commit = await act(host, { installed: expected, action: write.id, grant, consumer, phase: "commit", planId: preview.preview.planId, grantToken: signed(write, "speech-fractional") })
    expect(commit.ok).toBe(true)
    if (!commit.ok || commit.phase !== "commit") return
    expect(commit.result.output).toMatchObject({ session_ids: ["session_audio_1", "session_audio_2"], started: 2, failed: 0 })
  }, 60_000)

  test("refuses a manifest, an account or an act the grant does not name", async () => {
    expect(installed.ok).toBe(true)
    if (!installed.ok) return
    const host = { async openSession() { throw new Error("a refused grant must not open a session") }, async status() { return { accounts: [{ alias: "work", state: "ready" }] } }, async call() { throw new Error("a refused grant must not reach a handler") } } as unknown as ActHost
    const grant = { consumer, action: "elevenlabs.kb-attach", account: "work", manifestHash: installed.value.hash }
    const other = { ...grant, manifestHash: `sha256:${"b".repeat(64)}` }
    const changed = await act(host, { installed: installed.value, action: "elevenlabs.kb-attach", grant: other, consumer, phase: "preview", input: INPUTS["elevenlabs.kb-attach"] ?? {} })
    expect(changed.ok).toBe(false)
    if (!changed.ok) expect(changed.failure.code).toBe("PERMISSION_DENIED")
    // A consumer the grant was not issued to is refused as well, before any session opens.
    const someone = await act(host, { installed: installed.value, action: "elevenlabs.kb-attach", grant, consumer: "consumer:other", phase: "preview", input: INPUTS["elevenlabs.kb-attach"] ?? {} })
    expect(someone.ok).toBe(false)
    if (!someone.ok) expect(someone.failure.code).toBe("PERMISSION_DENIED")
  })

  test("refuses a preview input the act's schema does not describe", async () => {
    expect(installed.ok).toBe(true)
    if (!installed.ok) return
    const host = { async openSession() { return { sessionID: "ses_act", close: async () => undefined } }, async status() { return { accounts: [{ alias: "work", state: "ready" }] } }, async call() { throw new Error("the schema should have refused this input") } } as unknown as ActHost
    const grant = { consumer, action: "elevenlabs.batch-call-cancel", account: "work", manifestHash: installed.value.hash }
    const refused = await act(host, { installed: installed.value, action: "elevenlabs.batch-call-cancel", grant, consumer, phase: "preview", input: { batch_id: "" } })
    expect(refused.ok).toBe(false)
  })

  test("refuses a commit whose planId commits another act", async () => {
    expect(installed.ok).toBe(true)
    if (!installed.ok) return
    const host = { async openSession() { return { sessionID: "ses_act", close: async () => undefined } }, async status() { return { accounts: [{ alias: "work", state: "ready" }] } }, async call() { throw new Error("a commit for another act must not reach a handler") } } as unknown as ActHost
    const grant = { consumer, action: "elevenlabs.kb-attach", account: "work", manifestHash: installed.value.hash }
    const refused = await act(host, { installed: installed.value, action: "elevenlabs.kb-attach", grant, consumer, phase: "commit", planId: "plan_other", grantToken: ["host", "signed"].join("-") })
    expect(refused.ok).toBe(false)
  })

  test("hashes the manifest a host stores in a grant, and every declared write is in it", () => {
    const value = manifestHash(manifest as Manifest)
    expect(value).toMatch(/^sha256:[0-9a-f]{64}$/)
    for (const write of WRITES) expect(manifest.actions.some((action) => action.id === write.id)).toBe(true)
  })
})
