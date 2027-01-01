// The programmatic ElevenLabs synthetic fixture: trusted factory identity, every action commit and raw MCP mutation
// with independent result, effect and state checks, exact account/server routing, exact argument validation,
// classification of all 245 raw MCP methods, deterministic generation accounting and agent transitions, dynamic
// host-local account inputs without invented provider effects, and negative controls for wrong answers. The pinned
// v0.8.3 generic worker is not invoked here; real packed-entry callbacks are exercised in the pack suite.
import { describe, expect, test } from "vitest"
import { rulesFor } from "@we-the-rebel-alliance/plugin-contract/access"
import {
  isTrustedSyntheticFixture,
  type SyntheticEffectInput,
  type SyntheticProviderContext,
  type SyntheticProviderFixtureSpec,
  syntheticProviderFixture,
} from "@we-the-rebel-alliance/plugin-contract/conformance"
import { manifest } from "../../src/manifest.ts"
import { classifyMcpCall } from "../../src/mcp-classify.ts"
import { canonicalJson, effectProblems, stateProblems } from "../conformance/fixture-checks.ts"
import {
  callElevenLabsMcp,
  createFixture,
  createFixtureState,
  ELEVENLABS_ACTION_INPUTS,
  ELEVENLABS_ACTION_VENDOR_ARGUMENTS,
  ELEVENLABS_CREDITS,
  ELEVENLABS_EXPECTED_EFFECTS,
  ELEVENLABS_FIXTURE_ALIASES,
  ELEVENLABS_FIXTURE_CREDENTIALS,
  ELEVENLABS_FIXTURE_INPUTS,
  ELEVENLABS_FIXTURE_NOW,
  ELEVENLABS_MCP_CLASSES,
  ELEVENLABS_MCP_TOOL_NAMES,
  ELEVENLABS_MCP_TOOLS,
  ELEVENLABS_MUTATING_MCP_TOOLS,
  ELEVENLABS_RAW_MUTATION_ARGUMENTS,
  ELEVENLABS_SAVE_MEDIA_BYTES,
  ELEVENLABS_SAVE_MEDIA_CONTENT,
  ELEVENLABS_SAVE_MEDIA_NAME,
  ELEVENLABS_SAVE_MEDIA_SHA256,
  ELEVENLABS_SAVE_MEDIA_URL,
  elevenlabsAnswerAsk,
  elevenLabsFixtureFetch,
  elevenlabsSyntheticFixture,
  validateFixtureState,
  type FixtureState,
} from "../conformance/synthetic-fixture.ts"

interface AdapterCall {
  readonly result: unknown
  readonly effects: SyntheticEffectInput[]
  readonly state: FixtureState
  readonly attempts: number
}

async function attemptAdapter(
  tool: string,
  args: Readonly<Record<string, unknown>>,
  options: {
    readonly state?: FixtureState
    readonly account?: "work" | "personal"
    readonly callAccount?: string | undefined
    readonly contextAccount?: "work" | "personal" | undefined
    readonly server?: string
    readonly extraCallKey?: string
  } = {},
): Promise<AdapterCall & { readonly ok: boolean; readonly error?: string }> {
  const state = options.state ?? createFixtureState()
  const account = options.account ?? "work"
  const effects: SyntheticEffectInput[] = []
  const contextAccount = Object.hasOwn(options, "contextAccount") ? options.contextAccount : account
  const callAccount = Object.hasOwn(options, "callAccount") ? options.callAccount : account
  const server = Object.hasOwn(options, "server") ? (options.server as string) : account === "work" ? "elevenlabs-work" : "elevenlabs-personal"
  const context: SyntheticProviderContext = {
    state: state as unknown as Record<string, unknown>,
    ...(contextAccount === undefined ? {} : { account: contextAccount }),
    credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
    recordEffect(input) {
      effects.push(input)
    },
  }
  const attempts = 1
  const call: Record<string, unknown> = {
    server,
    ...(callAccount === undefined ? {} : { account: callAccount }),
    tool,
    arguments: structuredClone(args),
  }
  if (options.extraCallKey !== undefined) call[options.extraCallKey] = "sentinel"
  try {
    const result = await callElevenLabsMcp(call as never, context)
    return { ok: true, result, effects, state, attempts }
  } catch (error) {
    return { ok: false, result: undefined, effects, state, attempts, error: error instanceof Error ? error.message : String(error) }
  }
}

async function callAdapter(tool: string, args: Readonly<Record<string, unknown>>, options: Parameters<typeof attemptAdapter>[2] = {}): Promise<AdapterCall> {
  const result = await attemptAdapter(tool, args, options)
  if (!result.ok) throw new Error(result.error)
  return result
}

const mutatingActionTools = manifest.actions.filter((action) => action.id !== "elevenlabs.media.save")

const adapterCases = [
  ...mutatingActionTools.map((action) => {
    const expected = ELEVENLABS_EXPECTED_EFFECTS[action.commit]
    if (expected === undefined) throw new Error(`no expected effect for ${action.id}`)
    return {
      label: action.id,
      expectedKey: action.commit,
      tool: expected.operation.slice("elevenlabs.".length),
      args: ELEVENLABS_ACTION_VENDOR_ARGUMENTS[action.id]!,
    }
  }),
  ...ELEVENLABS_MUTATING_MCP_TOOLS.map((tool) => ({
    label: `mcp:${tool}`,
    expectedKey: `mcp:${tool}`,
    tool,
    args: ELEVENLABS_RAW_MUTATION_ARGUMENTS[tool]!,
  })),
]

function resultProblems(tool: string, args: Readonly<Record<string, unknown>>, result: unknown, expectedTarget: string): string[] {
  if (typeof result !== "object" || result === null || Array.isArray(result)) return ["result is not an object"]
  const answer = result as Record<string, unknown>
  const problems: string[] = []
  const expect = (condition: boolean, message: string) => {
    if (!condition) problems.push(message)
  }
  if (["creative_generate_speech", "creative_generate_image", "creative_generate_video", "creative_edit_image", "creative_transcribe_audio"].includes(tool)) {
    const takes = tool === "creative_transcribe_audio" ? 1 : Number(args["generations_count"])
    expect(answer["flow_id"] === expectedTarget, `${tool} answer flow_id differs from the target`)
    expect(Array.isArray(answer["session_ids"]) && (answer["session_ids"] as unknown[]).length === takes, `${tool} answer session count differs`)
    expect(Array.isArray(answer["generation_links"]) && (answer["generation_links"] as unknown[]).length === takes, `${tool} answer link count differs`)
    const summary = answer["summary"] as Record<string, unknown> | undefined
    expect(summary?.["generations_started"] === takes && summary?.["failed"] === 0, `${tool} answer summary differs`)
  } else if (tool === "creative_design_voice") {
    expect(answer["generated_voice_id"] === expectedTarget, "voice design answer id differs")
    expect(Array.isArray(answer["generated_voice_ids"]) && (answer["generated_voice_ids"] as string[])[0] === expectedTarget, "voice design id list differs")
  } else if (tool === "creative_save_designed_voice") {
    expect(answer["voice_id"] === expectedTarget, "voice save answer id differs")
  } else if (tool === "agents_create") {
    expect(answer["agent_id"] === expectedTarget, "agent create answer id differs")
  } else if (tool === "agents_update") {
    expect(answer["agent_id"] === expectedTarget, "agent update answer id differs")
    expect(answer["name"] === (args["name"] ?? null), "agent update answer name differs from the call")
  } else if (tool === "agents_add_triage_ticket_comment") {
    expect(answer["issue_id"] === expectedTarget, "ticket comment answer ticket differs")
  } else if (tool === "agents_attach_kb_document") {
    expect(answer["agent_id"] === args["agent_id"] && answer["document_id"] === args["document_id"], "kb attach answer differs from the call")
  } else if (tool === "agents_cancel_batch_call") {
    expect(answer["batch_id"] === expectedTarget && answer["status"] === "cancelled", "batch cancel answer differs")
  } else if (tool === "agents_run_tests" || tool === "agents_run_attached_tests") {
    if (tool === "agents_run_tests") {
      expect(answer["status"] === "started", "test run answer did not start")
      expect(Array.isArray(answer["test_run_ids"]) && (answer["test_run_ids"] as string[])[0] === expectedTarget, "test run answer id differs")
    }
  } else {
    expect(answer["tool"] === tool, `${tool} answer names another tool`)
    expect(answer["target"] === expectedTarget, `${tool} answer names another target`)
    expect(ELEVENLABS_MCP_CLASSES[tool] === "delete" ? answer["deleted"] === true : answer["ok"] === true, `${tool} answer shape differs`)
  }
  return problems
}

function readArgumentsFor(tool: string): Record<string, unknown> {
  if (tool === "agents_get") return { agent_id: "agent_1", fields: ["platform_settings.privacy"] }
  return {}
}

function wrongValue(value: unknown): unknown {
  if (typeof value === "string") return 42
  if (typeof value === "number") return "wrong-type"
  if (typeof value === "boolean") return "wrong-type"
  if (Array.isArray(value)) return "wrong-type"
  if (typeof value === "object" && value !== null) return "wrong-type"
  return 1
}

describe("the programmatic ElevenLabs syntheticProviderFixture", () => {
  test("is trusted, complete for all fourteen action commits and 142 raw MCP mutations, and has opt-in newer controls", () => {
    expect(isTrustedSyntheticFixture(elevenlabsSyntheticFixture)).toBe(true)
    expect(isTrustedSyntheticFixture({ ...elevenlabsSyntheticFixture })).toBe(false)
    expect(elevenlabsSyntheticFixture.plugin).toBe(manifest.plugin.name)
    expect(elevenlabsSyntheticFixture.accounts.map((account) => account.alias)).toEqual([...ELEVENLABS_FIXTURE_ALIASES])
    for (const account of elevenlabsSyntheticFixture.accounts) expect(account.credential).toMatch(/^synthetic-/)
    expect(elevenlabsSyntheticFixture.state).toEqual(createFixtureState())
    expect(ELEVENLABS_FIXTURE_NOW).toBe(Date.parse("2026-11-20T12:00:00.000Z"))

    const commitMethods = manifest.actions.map((action) => action.commit).sort()
    expect(commitMethods).toHaveLength(14)
    expect(ELEVENLABS_MUTATING_MCP_TOOLS).toHaveLength(142)
    const effectKeys = Object.keys(ELEVENLABS_EXPECTED_EFFECTS).sort()
    expect(effectKeys).toEqual([...commitMethods, ...ELEVENLABS_MUTATING_MCP_TOOLS.map((tool) => `mcp:${tool}`)].sort())
    expect(effectKeys).toHaveLength(156)
    expect(Object.hasOwn(ELEVENLABS_EXPECTED_EFFECTS, "accounts_add")).toBe(false)
    expect(Object.hasOwn(ELEVENLABS_EXPECTED_EFFECTS, "accounts_remove")).toBe(false)
    for (const action of manifest.actions) {
      expect(ELEVENLABS_ACTION_INPUTS[action.id], action.id).toBeDefined()
      expect(ELEVENLABS_FIXTURE_INPUTS[action.preview], action.id).toBeDefined()
      const effect = ELEVENLABS_EXPECTED_EFFECTS[action.commit]
      expect(effect, action.id).toBeDefined()
      expect(effect?.account).toBe("work")
      expect(effect?.operation).toMatch(/^elevenlabs\./)
      expect(effect?.target).not.toBe("")
    }
    for (const [key, effect] of Object.entries(ELEVENLABS_EXPECTED_EFFECTS)) {
      expect(effect.account, key).toBe("work")
      expect(effect.operation, key).toMatch(/^elevenlabs\./)
      expect(effect.target.length, key).toBeGreaterThan(0)
      const hasBefore = Object.hasOwn(effect.state, "before")
      const hasAfter = Object.hasOwn(effect.state, "after")
      expect(hasBefore !== hasAfter || canonicalJson(effect.state["before"]) !== canonicalJson(effect.state["after"]), key).toBe(true)
    }
    expect(ELEVENLABS_EXPECTED_EFFECTS["commit_speech_generate"]).toMatchObject({
      operation: "elevenlabs.creative_generate_speech",
      target: "flow_1",
      state: { path: ["accounts", "work", "generations", "flow_1"], after: { takes: 2, credits: 24 } },
    })
    expect(ELEVENLABS_EXPECTED_EFFECTS["commit_agent_create"]).toMatchObject({
      operation: "elevenlabs.agents_create",
      target: "agent_3",
      state: { path: ["accounts", "work", "agents", "agent_3"] },
    })
    expect(ELEVENLABS_EXPECTED_EFFECTS["commit_agent_update"]).toMatchObject({
      operation: "elevenlabs.agents_update",
      target: "agent_1",
      state: { path: ["accounts", "work", "agents", "agent_1"] },
    })
    expect(ELEVENLABS_EXPECTED_EFFECTS["save_media"]).toMatchObject({
      operation: "elevenlabs.media.save",
      target: ELEVENLABS_SAVE_MEDIA_NAME,
      state: {
        path: ["accounts", "work", "downloads", ELEVENLABS_SAVE_MEDIA_NAME],
        after: { url: ELEVENLABS_SAVE_MEDIA_URL, name: ELEVENLABS_SAVE_MEDIA_NAME, bytes: ELEVENLABS_SAVE_MEDIA_BYTES, sha256: ELEVENLABS_SAVE_MEDIA_SHA256, mime: "audio/mpeg" },
      },
    })
    expect(ELEVENLABS_SAVE_MEDIA_CONTENT).toBe("ID3fixture")
    expect(Buffer.byteLength(ELEVENLABS_SAVE_MEDIA_CONTENT)).toBe(ELEVENLABS_SAVE_MEDIA_BYTES)

    expect(ELEVENLABS_FIXTURE_INPUTS["accounts_add"]).toEqual({ alias: "fixturetemp", profile: { region: "in" }, label: "Fixture Studio" })
    expect(ELEVENLABS_FIXTURE_INPUTS["accounts_remove"]).toEqual({ alias: "fixturetemp" })
    for (const method of ["status", "accounts_list", "probe", "events_list", "agents_read", "voices_read", "knowledge_read"]) {
      expect(ELEVENLABS_FIXTURE_INPUTS[method], method).toBeDefined()
    }

    const seen: SyntheticProviderFixtureSpec[] = []
    const factory = (spec: SyntheticProviderFixtureSpec) => {
      seen.push({ ...spec })
      return syntheticProviderFixture(spec)
    }
    const injected = createFixture(factory, {
      options: { oauth: { redirectUri: "https://fixture.example.test/connected" }, mediaRoot: "/tmp/elevenlabs-fixture" },
      mcpStatus: { "elevenlabs-work": { status: "needs_auth", error: "Synthetic sign-in required" } },
    })
    expect(isTrustedSyntheticFixture(injected)).toBe(true)
    expect(seen).toHaveLength(1)
    expect((seen[0] as unknown as Record<string, unknown>)["options"]).toEqual({ oauth: { redirectUri: "https://fixture.example.test/connected" }, mediaRoot: "/tmp/elevenlabs-fixture" })
    expect((seen[0] as unknown as Record<string, unknown>)["mcpStatus"]).toEqual({ "elevenlabs-work": { status: "needs_auth", error: "Synthetic sign-in required" } })
    expect(isTrustedSyntheticFixture(createFixture())).toBe(true)
    expect(seen.length, "calling with the default factory does not reach the recording factory").toBe(1)
  })

  test("newer-kit controls stay opt-in, reject authority fields and validate controlled MCP status", () => {
    const specs: SyntheticProviderFixtureSpec[] = []
    const fixture = createFixture((spec) => {
      specs.push({ ...spec })
      return syntheticProviderFixture(spec)
    })
    expect(isTrustedSyntheticFixture(fixture)).toBe(true)
    const baseline = specs[0] as unknown as Record<string, unknown>
    expect(Object.hasOwn(baseline, "options")).toBe(false)
    expect(Object.hasOwn(baseline, "mcpStatus")).toBe(false)
    for (const reserved of ["access", "accounts", "allowUntestedHost", "execution"]) {
      expect(() => createFixture({ options: { [reserved]: "x" } })).toThrow(/reserved/)
    }
    expect(() => createFixture({ mcpStatus: { "elevenlabs-work": { status: "failed" } as never } })).toThrow(/error is required/)
    expect(() => createFixture({ mcpStatus: { "elevenlabs-work": { status: "connected", error: "x" } as never } })).toThrow(/only status/)
    expect(() => createFixture({ mcpStatus: { "elevenlabs-work": { status: "unknown" as never } } })).toThrow(/status is invalid/)
    expect(isTrustedSyntheticFixture(createFixture(syntheticProviderFixture, { mcpStatus: { "elevenlabs-work": { status: "connected" } } }))).toBe(true)
  })

  test("classifies all 245 raw MCP methods independently and generates the access matrix from that classification", () => {
    const declared = Object.keys(manifest.methods)
      .filter((method) => method.startsWith("mcp:"))
      .map((method) => method.slice("mcp:".length))
      .sort()
    expect(declared).toHaveLength(245)
    expect(ELEVENLABS_MCP_TOOL_NAMES).toEqual(declared)
    const counts: Record<string, number> = {}
    for (const tool of ELEVENLABS_MCP_TOOL_NAMES) counts[ELEVENLABS_MCP_CLASSES[tool]!] = (counts[ELEVENLABS_MCP_CLASSES[tool]!] ?? 0) + 1
    expect(counts).toEqual({ read: 103, write: 74, send: 51, delete: 16, export: 1 })
    for (const tool of declared) {
      const method = manifest.methods[`mcp:${tool}`]
      expect(method?.class, tool).toBe(ELEVENLABS_MCP_CLASSES[tool])
      expect(method?.operations, tool).toEqual([tool])
      expect(method?.effect, tool).toBeUndefined()
      const classified = classifyMcpCall(tool)
      if (classified !== undefined) {
        const expected = tool === "agents_create_deployment" ? "share" : ELEVENLABS_MCP_CLASSES[tool]
        expect(classified.class, tool).toBe(expected)
      }
    }
    expect(ELEVENLABS_MCP_TOOLS).toHaveLength(245)
    expect(ELEVENLABS_MCP_TOOLS.map((tool) => tool.name).sort()).toEqual(declared)
    expect(ELEVENLABS_MCP_TOOLS.filter((tool) => tool.mutating === true).map((tool) => tool.name).sort()).toEqual(ELEVENLABS_MUTATING_MCP_TOOLS)
    for (const tool of ELEVENLABS_MCP_TOOLS) {
      expect(tool.mutating, tool.name).toBe(ELEVENLABS_MCP_CLASSES[tool.name] !== "read")
      expect(tool.arguments, tool.name).toBeDefined()
      if (tool.mutating === true) expect(ELEVENLABS_RAW_MUTATION_ARGUMENTS[tool.name], tool.name).toBeDefined()
    }
    for (const level of ["all", "ask-changes", "read-only"] as const) {
      const rules = rulesFor(manifest, level, ["work", "personal"])
      for (const tool of declared) {
        const mutating = ELEVENLABS_MCP_CLASSES[tool] !== "read"
        const wanted = level === "all" ? "allow" : level === "ask-changes" ? (mutating ? "ask" : "allow") : mutating ? "deny" : "allow"
        for (const alias of ["work", "personal"]) {
          const action = alias === "work" ? `elevenlabs-work_${tool}` : `elevenlabs-personal_${tool}`
          const rule = rules.findLast((entry) => entry.action === action && entry.resource === "*")
          expect(rule?.effect, `${level}: ${action}`).toBe(wanted)
        }
      }
    }
  })

  test("the adapter applies every action and raw MCP mutation with independent result, effect, state and isolation checks", async () => {
    expect(adapterCases).toHaveLength(155)
    const initial = createFixtureState()
    for (const entry of adapterCases) {
      const before = structuredClone(initial)
      const call = await callAdapter(entry.tool, entry.args)
      const expected = ELEVENLABS_EXPECTED_EFFECTS[entry.expectedKey]
      expect(effectProblems(call.effects, before, call.state, expected), entry.label).toEqual([])
      expect(call.attempts, entry.label).toBe(1)
      expect(call.effects, entry.label).toHaveLength(1)
      expect(canonicalJson(call.state.accounts.personal), `${entry.label} personal isolation`).toBe(canonicalJson(before.accounts.personal))
      expect(resultProblems(entry.tool, entry.args, call.result, expected!.target), entry.label).toEqual([])
    }
  })

  test("the adapter keeps all reads effect-free and returns two distinguishable conversation pages", async () => {
    const state = createFixtureState()
    const before = structuredClone(state)
    for (const tool of ELEVENLABS_MCP_TOOL_NAMES.filter((name) => ELEVENLABS_MCP_CLASSES[name] === "read")) {
      const toolSpec = ELEVENLABS_MCP_TOOLS.find((entry) => entry.name === tool)
      const result = await callAdapter(tool, toolSpec?.arguments ?? readArgumentsFor(tool), { state })
      expect(result.effects, tool).toEqual([])
      expect(result.attempts, tool).toBe(1)
      expect(canonicalJson(result.state), `${tool} changed state`).toBe(canonicalJson(before))
    }
    const first = (await callAdapter("agents_list_conversations", { page_size: 1, sort_direction: "asc", summary_mode: "exclude" })).result as { conversations: { conversation_id: string }[]; next_cursor?: string; has_more: boolean }
    expect(first.conversations.map((row) => row.conversation_id)).toEqual(["conv_work_1"])
    expect(first.has_more).toBe(true)
    expect(typeof first.next_cursor).toBe("string")
    const second = (await callAdapter("agents_list_conversations", { page_size: 1, sort_direction: "asc", cursor: first.next_cursor })).result as { conversations: { conversation_id: string }[]; next_cursor?: string; has_more: boolean }
    expect(second.conversations.map((row) => row.conversation_id)).toEqual(["conv_work_2"])
    expect(second.next_cursor).not.toBe(first.next_cursor)
    const personal = (await callAdapter("agents_list_conversations", {}, { account: "personal" })).result as { conversations: { conversation_id: string }[] }
    expect(personal.conversations.map((row) => row.conversation_id)).toEqual(["conv_personal_1"])
    expect((await callAdapter("creative_list_voices", { search: "Fixture" })).result).toMatchObject({ voices: [expect.objectContaining({ voice_id: "voice_announcer" }), expect.objectContaining({ voice_id: "voice_custom" })], has_more: false })
    expect((await callAdapter("agents_list_knowledge_base", { search: "FAQ" })).result).toMatchObject({ documents: [expect.objectContaining({ documentation_id: "doc_faq" })], has_more: false })
    expect((await callAdapter("agents_get", { agent_id: "agent_1", fields: ["platform_settings.privacy"] })).result).toMatchObject({ agent_id: "agent_1", platform_settings: { privacy: { retention_days: 730 } } })
  })

  test("rejects unknown extra arguments, wrong aliases, foreign servers, malformed calls and wrong payloads before any effect", async () => {
    for (const entry of adapterCases) {
      const initial = createFixtureState()
      const snapshot = structuredClone(initial)
      const extra = await attemptAdapter(entry.tool, { ...entry.args, __undeclared_argument: "sentinel" }, { state: initial })
      expect(extra.ok, `${entry.label} extra argument`).toBe(false)
      expect(extra.attempts, entry.label).toBe(1)
      expect(extra.effects, entry.label).toEqual([])
      expect(canonicalJson(initial), `${entry.label} extra argument mutated state`).toBe(canonicalJson(snapshot))

      const missing = await attemptAdapter(entry.tool, Object.fromEntries(Object.entries(entry.args).slice(1)), { state: createFixtureState() })
      expect(missing.ok, `${entry.label} missing required argument`).toBe(false)
      expect(missing.effects, entry.label).toEqual([])

      const firstKey = Object.keys(entry.args)[0]!
      const wrongPayload = await attemptAdapter(entry.tool, { ...entry.args, [firstKey]: wrongValue(entry.args[firstKey]) }, { state: createFixtureState() })
      expect(wrongPayload.ok, `${entry.label} wrong payload type`).toBe(false)
      expect(wrongPayload.effects, entry.label).toEqual([])

      const serverState = createFixtureState()
      const serverSnapshot = structuredClone(serverState)
      const wrongServer = await attemptAdapter(entry.tool, entry.args, { state: serverState, server: "foreign-work" })
      expect(wrongServer.ok, `${entry.label} foreign server`).toBe(false)
      expect(wrongServer.effects, entry.label).toEqual([])
      expect(canonicalJson(serverState), `${entry.label} wrong server mutated state`).toBe(canonicalJson(serverSnapshot))

      const wrongAccount = await attemptAdapter(entry.tool, entry.args, { state: createFixtureState(), account: "personal", callAccount: "personal", contextAccount: "work", server: "elevenlabs-personal" })
      expect(wrongAccount.ok, `${entry.label} account mismatch`).toBe(false)
      expect(wrongAccount.effects, entry.label).toEqual([])

      const contextState = createFixtureState()
      const wrongContext = await attemptAdapter(entry.tool, entry.args, { state: contextState, account: "work", callAccount: "work", contextAccount: "personal", server: "elevenlabs-work" })
      expect(wrongContext.ok, `${entry.label} context mismatch`).toBe(false)
      expect(wrongContext.effects, entry.label).toEqual([])
    }
    const state = createFixtureState()
    const snapshot = structuredClone(state)
    const unknownTool = await attemptAdapter("unknown_fixture_tool", {}, { state })
    expect(unknownTool.ok).toBe(false)
    expect(unknownTool.attempts).toBe(1)
    expect(unknownTool.effects).toEqual([])
    const unknownCallKey = await attemptAdapter("agents_list", {}, { state, extraCallKey: "__rogue" })
    expect(unknownCallKey.ok).toBe(false)
    expect(unknownCallKey.effects).toEqual([])
    const invalidState = createFixtureState() as unknown as Record<string, unknown>
    ;(invalidState["accounts"] as Record<string, unknown>)["extra"] = {}
    expect(() => validateFixtureState(invalidState)).toThrow(/ELEVENLABS_FIXTURE_STATE_INVALID/)
    expect(canonicalJson(state)).toBe(canonicalJson(snapshot))
  })

  test("preserves caller values, accounts synthetic generation credits, and applies agent transitions", async () => {
    const exactPrompt = "  Exact caller prompt\nwith spacing  "
    const preserved = await callAdapter("creative_generate_speech", { prompt: exactPrompt, model_id: "eleven_v4", generations_count: 2, voice_id: "voice_announcer" })
    expect(preserved.state.accounts.work.generations["flow_1"]).toMatchObject({ prompt: exactPrompt, takes: 2, credits: 2 * ELEVENLABS_CREDITS.speech })
    expect(preserved.state.accounts.work.generations["flow_1"]?.links).toHaveLength(2)
    expect(preserved.state.accounts.work.generations["flow_1"]?.session_ids).toHaveLength(2)
    const second = await callAdapter("creative_generate_speech", { prompt: "Second line.", model_id: "eleven_v4", generations_count: 3, voice_id: "voice_custom" }, { state: preserved.state })
    expect(second.state.accounts.work.generations["flow_2"]).toMatchObject({ prompt: "Second line.", takes: 3, credits: 3 * ELEVENLABS_CREDITS.speech })
    const totalCredits = Object.values(second.state.accounts.work.generations).reduce((sum, generation) => sum + generation.credits, 0)
    expect(totalCredits).toBe(5 * ELEVENLABS_CREDITS.speech)
    expect(canonicalJson(second.state.accounts.personal)).toBe(canonicalJson(createFixtureState().accounts.personal))

    const personal = await callAdapter("creative_generate_speech", { prompt: "Personal line.", model_id: "eleven_v4", generations_count: 1, voice_id: "voice_personal" }, { account: "personal" })
    expect(personal.state.accounts.personal.generations["flow_1"]).toMatchObject({ prompt: "Personal line.", credits: ELEVENLABS_CREDITS.speech })
    expect(canonicalJson(personal.state.accounts.work)).toBe(canonicalJson(createFixtureState().accounts.work))

    const exactName = "  Exact agent name  "
    const created = await callAdapter("agents_create", { prompt: "Agent prompt.", language: "en", name: exactName, first_message: "Greeting.", voice_id: "voice_custom", tags: ["one", "two"] })
    expect(created.state.accounts.work.agents["agent_3"]).toMatchObject({ name: exactName, language: "en", prompt: "Agent prompt.", first_message: "Greeting.", voice_id: "voice_custom", tags: ["one", "two"] })
    const updated = await callAdapter("agents_update", { agent_id: "agent_1", name: "Exact updated name", tags: ["support"] }, { state: created.state })
    expect(updated.state.accounts.work.agents["agent_1"]).toMatchObject({ name: "Exact updated name", tags: ["support"] })
    const attached = await callAdapter("agents_attach_kb_document", { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Exact attachment" }, { state: updated.state })
    expect(attached.state.accounts.work.attachments["agent_1:main:doc_handover"]).toMatchObject({ agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Exact attachment" })
    const comment = "  Exact ticket comment  "
    const commented = await callAdapter("agents_add_triage_ticket_comment", { issue_id: "ticket_2", body: { comment } }, { state: attached.state })
    expect(commented.state.accounts.work.tickets["ticket_2"]?.comments).toEqual([comment])
    const genericExact = { agent_id: "agent_1", tool_id: "tool_1", description: "  Exact raw description  " }
    const generic = await callAdapter("agents_update_tool", genericExact, { state: commented.state })
    expect(generic.state.accounts.work.mutations["agents_update_tool"]?.arguments).toEqual(genericExact)
    expect(generic.effects).toEqual([{ operation: "elevenlabs.agents_update_tool", account: "work", target: "tool_1", detail: { tool: "agents_update_tool", account: "work" } }])
  })

  test("effect and state checks catch missing, double, wrong-account, wrong-target, stale and outside-path claims", async () => {
    const initial = createFixtureState()
    const call = await callAdapter("agents_update", ELEVENLABS_RAW_MUTATION_ARGUMENTS["agents_update"] ?? {})
    const expected = ELEVENLABS_EXPECTED_EFFECTS["mcp:agents_update"]
    expect(effectProblems(call.effects, initial, call.state, expected)).toEqual([])
    const effect = call.effects[0]!
    expect(effectProblems([], initial, call.state, expected).join(" ")).toContain("not exactly one")
    expect(effectProblems([effect, effect], initial, call.state, expected).join(" ")).toContain("not exactly one")
    expect(effectProblems([{ ...effect, operation: "elevenlabs.wrong" }], initial, call.state, expected).join(" ")).toContain("operation")
    expect(effectProblems([{ ...effect, account: "personal" }], initial, call.state, expected).join(" ")).toContain("account")
    expect(effectProblems([{ ...effect, target: "another-agent" }], initial, call.state, expected).join(" ")).toContain("target")
    expect(effectProblems(call.effects, initial, initial, expected).join(" ")).toContain("unchanged")
    const tampered = structuredClone(call.state) as unknown as { accounts: { work: { agents: Record<string, { name: string }> } } }
    tampered.accounts.work.agents["agent_1"]!.name = "Tampered"
    expect(effectProblems(call.effects, initial, tampered, expected).join(" ")).toContain("after state")
    const outside = structuredClone(call.state) as unknown as { accounts: { work: { voices: unknown[] } } }
    outside.accounts.work.voices.push({ voice_id: "injected", name: "Injected", category: "x", labels: {} })
    expect(effectProblems(call.effects, initial, outside, expected).join(" ")).toContain("outside")
    expect(stateProblems(initial, initial, expected).join(" ")).toContain("unchanged")
    expect(stateProblems(initial, call.state, undefined).join(" ")).toContain("no expected effect")
    expect(stateProblems(initial, call.state, expected)).toEqual([])
  })

  test("the fixture fetch adapter serves only the signed media link, records its exact effect and rejects wrong requests", async () => {
    const state = createFixtureState()
    const before = structuredClone(state)
    const effects: SyntheticEffectInput[] = []
    const context: SyntheticProviderContext = {
      state: state as unknown as Record<string, unknown>,
      account: "work",
      credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
      recordEffect: (effect) => effects.push(effect),
    }
    const response = elevenLabsFixtureFetch({ url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: {}, body: "", json: undefined }, context)
    expect(response).toMatchObject({ status: 200, headers: { "content-type": "audio/mpeg", "content-length": String(ELEVENLABS_SAVE_MEDIA_BYTES) }, body: ELEVENLABS_SAVE_MEDIA_CONTENT })
    expect(effectProblems(effects, before, state, ELEVENLABS_EXPECTED_EFFECTS["save_media"])).toEqual([])
    expect(state.accounts.personal).toEqual(before.accounts.personal)
    expect(effects).toEqual([
      {
        operation: "elevenlabs.media.save",
        account: "work",
        target: ELEVENLABS_SAVE_MEDIA_NAME,
        detail: { url: ELEVENLABS_SAVE_MEDIA_URL, bytes: ELEVENLABS_SAVE_MEDIA_BYTES, sha256: ELEVENLABS_SAVE_MEDIA_SHA256 },
      },
    ])
    for (const request of [
      { url: "https://elevenlabsusercontent.com/other.mp3", method: "GET" },
      { url: ELEVENLABS_SAVE_MEDIA_URL, method: "POST" },
    ]) {
      const attemptState = createFixtureState()
      const effectsAttempt: SyntheticEffectInput[] = []
      expect(() =>
        elevenLabsFixtureFetch(
          { url: request.url, method: request.method, headers: {}, body: "", json: undefined },
          { ...context, state: attemptState as unknown as Record<string, unknown>, recordEffect: (effect) => effectsAttempt.push(effect) },
        ),
      ).toThrow(/UNAVAILABLE:/)
      expect(effectsAttempt).toEqual([])
      expect(attemptState).toEqual(createFixtureState())
    }
  })

  test("the answerAsk fixture denies refusals and approves ordinary, approval, repeat and uncertain probes", () => {
    expect(elevenlabsAnswerAsk({ action: "elevenlabs.commit_agent_update", resources: ["*"], probe: "refusal" })).toBe("deny")
    for (const probe of ["normal", "approval", "repeat", "uncertain"] as const) {
      expect(elevenlabsAnswerAsk({ action: "elevenlabs.commit_agent_update", resources: ["*"], probe })).toBe("approve")
    }
  })
})
