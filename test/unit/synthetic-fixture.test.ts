// The programmatic ElevenLabs synthetic fixture: trusted factory identity, every action commit and raw MCP mutation
// with independent result, effect and state checks, exact account/server routing, exact argument validation,
// classification of all 245 raw MCP methods, deterministic generation accounting and agent transitions, dynamic
// host-local account inputs without invented provider effects, and negative controls for wrong answers. The pinned
// v0.8.3 generic worker is not invoked here; real packed-entry callbacks are exercised in the pack suite.
import { appendFileSync, cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { isDeepStrictEqual } from "node:util"
import { describe, expect, test } from "vitest"
import { rulesFor } from "@we-the-rebel-alliance/plugin-contract/access"
import {
  isTrustedSyntheticFixture,
  type SyntheticEffectInput,
  type SyntheticProviderContext,
  type SyntheticProviderFixture,
  type SyntheticProviderFixtureSpec,
  syntheticProviderFixture,
} from "@we-the-rebel-alliance/plugin-contract/conformance"
import { manifest } from "../../src/manifest.ts"
import { classifyMcpCall } from "../../src/mcp-classify.ts"
import { canonicalJson, effectProblems, stateProblems } from "../conformance/fixture-checks.ts"
import {
  createFixture,
  createFixtureState,
  ELEVENLABS_ACTION_INPUTS,
  ELEVENLABS_ACTION_VENDOR_ARGUMENTS,
  ELEVENLABS_CREDITS,
  ELEVENLABS_EXPECTED_EFFECTS,
  ELEVENLABS_EXPECTED_RESPONSES,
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
  elevenlabsSyntheticFixture,
  validateFixtureState,
  type FixtureState,
} from "../conformance/synthetic-fixture.ts"

interface AttemptRecord {
  readonly alias: string
  readonly tool: string
  readonly arguments: unknown
  readonly request: unknown
  readonly contextAccount: string | null | undefined
  ok: boolean
  error?: string | undefined
  effects: number
}

interface AdapterCall {
  readonly result: unknown
  readonly effects: SyntheticEffectInput[]
  readonly state: FixtureState
  readonly attempts: number
  readonly attemptLog: readonly AttemptRecord[]
}

interface FixtureCallbacks {
  readonly fixture: ReturnType<typeof createFixture>
  readonly spec: SyntheticProviderFixtureSpec
  readonly registeredTools: ReadonlySet<string>
  readonly attempts: AttemptRecord[]
  readonly effects: SyntheticEffectInput[]
  readonly mcpCall: NonNullable<NonNullable<SyntheticProviderFixtureSpec["mcp"]>["call"]>
  readonly fetchCall: NonNullable<SyntheticProviderFixtureSpec["fetch"]>
  readonly askCall: NonNullable<SyntheticProviderFixtureSpec["answerAsk"]>
}

function captureCallbacks(): FixtureCallbacks {
  let captured: SyntheticProviderFixtureSpec | undefined
  const fixture = createFixture((spec) => {
    captured = spec
    return syntheticProviderFixture(spec)
  })
  if (captured === undefined) throw new Error("the injected factory was not called")
  const mcp = captured.mcp
  if (mcp === undefined || mcp.call === undefined) throw new Error("the fixture spec registered no MCP callback")
  if (captured.fetch === undefined) throw new Error("the fixture spec registered no fetch callback")
  if (captured.answerAsk === undefined) throw new Error("the fixture spec registered no permission answer callback")
  return {
    fixture,
    spec: captured,
    registeredTools: new Set(mcp.tools.map((tool) => tool.name)),
    attempts: [],
    effects: [],
    mcpCall: mcp.call,
    fetchCall: captured.fetch,
    askCall: captured.answerAsk,
  }
}

const callbacks = captureCallbacks()

async function attemptAdapter(
  tool: string,
  args: unknown,
  options: {
    readonly state?: FixtureState
    readonly account?: "work" | "personal"
    readonly callAccount?: string | null | undefined
    readonly contextAccount?: "work" | "personal" | null | undefined
    readonly server?: string | null | undefined
    readonly extraCallKey?: string
    readonly rawCall?: unknown
  } = {},
): Promise<AdapterCall & { readonly ok: boolean; readonly error?: string }> {
  const state = options.state ?? createFixtureState()
  const account = options.account ?? "work"
  const contextAccount = Object.hasOwn(options, "contextAccount") ? options.contextAccount : account
  const callAccount = Object.hasOwn(options, "callAccount") ? options.callAccount : account
  const server = Object.hasOwn(options, "server") ? options.server : account === "work" ? "elevenlabs-work" : "elevenlabs-personal"
  const startEffects = callbacks.effects.length
  const startAttempts = callbacks.attempts.length
  const call: Record<string, unknown> | unknown = options.rawCall !== undefined
    ? options.rawCall
    : {
        server,
        ...(callAccount === undefined ? {} : { account: callAccount }),
        tool,
        arguments: structuredClone(args),
        ...(options.extraCallKey === undefined ? {} : { [options.extraCallKey]: "sentinel" }),
      }
  const attempt: AttemptRecord = {
    alias: String(callAccount ?? contextAccount ?? ""),
    tool,
    arguments: args,
    request: structuredClone(call),
    contextAccount,
    ok: false,
    effects: 0,
  }
  // Record the complete raw callback request before the callback validates anything.
  callbacks.attempts.push(attempt)
  const context = {
    state: state as unknown as Record<string, unknown>,
    ...(contextAccount === undefined ? {} : { account: contextAccount }),
    credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
    recordEffect(input: SyntheticEffectInput) {
      callbacks.effects.push(input)
      attempt.effects += 1
    },
  } as unknown as SyntheticProviderContext
  const attemptLog = () => callbacks.attempts.slice(startAttempts)
  const effectsNow = () => callbacks.effects.slice(startEffects)
  try {
    const result = await callbacks.mcpCall(call as never, context)
    attempt.ok = true
    return { ok: true, result, effects: effectsNow(), state, attempts: attemptLog().length, attemptLog: attemptLog() }
  } catch (error) {
    attempt.error = error instanceof Error ? error.message : String(error)
    return { ok: false, result: undefined, effects: effectsNow(), state, attempts: attemptLog().length, attemptLog: attemptLog(), error: attempt.error }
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

function readArgumentsFor(tool: string): Record<string, unknown> {
  if (tool === "agents_get") return { agent_id: "agent_1", fields: ["platform_settings.privacy"] }
  return {}
}

function expectedReadAnswer(tool: string, args: Readonly<Record<string, unknown>>, state: FixtureState, alias: "work" | "personal"): unknown {
  const account = state.accounts[alias]
  const resources = account.resources as unknown as Record<string, Record<string, unknown>>
  const copy = <T>(value: T): T => structuredClone(value)
  const list = (kind: string): unknown[] => Object.values(resources[kind] ?? {}).map((entry) => copy(entry))
  const resource = (kind: string, key: string, fallback: string): Record<string, unknown> => {
    const explicit = typeof args[key] === "string" ? args[key] : typeof args["id"] === "string" ? args["id"] : undefined
    const id = explicit ?? fallback
    const found = resources[kind]?.[id] as Record<string, unknown> | undefined
    if (found === undefined) throw new Error(`the expected reader has no ${kind} ${id}`)
    return copy(found)
  }
  if (tool === "agents_list_conversations") {
    const threshold = typeof args["call_start_after_unix"] === "number" ? args["call_start_after_unix"] : Number.NEGATIVE_INFINITY
    const ordered = account.conversations.filter((row) => row.start_time_unix_secs >= threshold)
    if (args["sort_direction"] === "desc") ordered.reverse()
    return { conversations: ordered.map((row) => ({ ...row })), has_more: false }
  }
  if (tool === "agents_list") {
    const agents = Object.values(account.agents).filter((agent) => agent.archived === false)
    return { agents: agents.map((agent) => ({ ...agent, tags: [...agent.tags], documents: [...agent.documents] })), has_more: false }
  }
  if (tool === "agents_get") {
    const agent = account.agents[String(args["agent_id"])]
    if (agent === undefined) throw new Error("the expected reader has no agent")
    return { agent_id: agent.agent_id, name: agent.name, platform_settings: { privacy: { retention_days: 730 } } }
  }
  if (tool === "creative_list_voices") return { voices: account.voices.map((voice) => ({ ...voice, labels: { ...voice.labels } })), has_more: false }
  if (tool === "agents_list_knowledge_base") return { documents: account.documents.map((document) => ({ ...document })), has_more: false }
  const listShapes: Readonly<Record<string, readonly [string, string]>> = {
    agents_list_tests: ["tests", "tests"],
    agents_list_tools: ["tools", "tools"],
    agents_list_branches: ["branches", "branches"],
    agents_list_procedures: ["procedures", "procedures"],
    agents_list_secrets: ["secrets", "secrets"],
    agents_list_mcp_servers: ["mcp_servers", "mcp_servers"],
    agents_list_mcp_server_tools: ["tools", "tools"],
    agents_list_phone_numbers: ["phone_numbers", "phone_numbers"],
    agents_list_pronunciation_dictionaries: ["pronunciation_dictionaries", "pronunciation_dictionaries"],
    agents_list_merge_proposals: ["merge_proposals", "merge_proposals"],
    agents_list_whatsapp_accounts: ["whatsapp_accounts", "whatsapp_accounts"],
    agents_list_deployments: ["deployments", "deployments"],
    agents_list_memories: ["memories", "memories"],
  }
  if (tool in listShapes) {
    const [kind, key] = listShapes[tool]!
    return { [key]: list(kind), has_more: false }
  }
  if (tool === "agents_list_test_runs") return { test_runs: Object.values(account.testRuns).map((entry) => copy(entry)), has_more: false }
  if (tool === "agents_list_triage_tickets") return { triage_tickets: Object.values(account.tickets).map((entry) => copy(entry)), has_more: false }
  if (tool === "agents_list_batch_calls") return { batch_calls: Object.values(account.batches).map((entry) => copy(entry)), has_more: false }
  if (tool.startsWith("agents_list_")) return { items: [], has_more: false, tool, account: alias }
  const getShapes: Readonly<Record<string, readonly [string, string, string]>> = {
    agents_get_test: ["tests", "test_id", "test_1"],
    agents_get_tool: ["tools", "tool_id", "tool_1"],
    agents_get_branch: ["branches", "branch_id", "fixture_branch"],
    agents_get_procedure: ["procedures", "procedure_id", "procedure_1"],
    agents_get_mcp_server: ["mcp_servers", "mcp_server_id", "mcp_server_1"],
    agents_get_phone_number: ["phone_numbers", "phone_number_id", "phone_number_1"],
    agents_get_pronunciation_dictionary: ["pronunciation_dictionaries", "pronunciation_dictionary_id", "dictionary_1"],
    agents_get_merge_proposal: ["merge_proposals", "merge_proposal_id", "merge_1"],
    agents_get_whatsapp_account: ["whatsapp_accounts", "whatsapp_account_id", "whatsapp_1"],
    agents_get_draft: ["drafts", "draft_id", "draft_1"],
    creative_get_brand_kit: ["brand_kits", "brand_kit_id", "brand_kit_1"],
    creative_get_flow: ["flows", "flow_id", "flow_1"],
    creative_get_view_state: ["view_states", "view_state_id", "view_state_1"],
  }
  if (tool in getShapes) {
    const [kind, key, fallback] = getShapes[tool]!
    return resource(kind, key, fallback)
  }
  if (tool === "agents_get_procedure_draft") {
    const procedure = resource("procedures", "procedure_id", "procedure_1")
    return copy(procedure["draft"] ?? null)
  }
  if (tool === "agents_get_batch_call") return copy(account.batches[typeof args["batch_id"] === "string" ? args["batch_id"] : "batch_1"])
  if (tool === "agents_get_kb_document") {
    const id = typeof args["documentation_id"] === "string" ? args["documentation_id"] : typeof args["document_id"] === "string" ? args["document_id"] : typeof args["id"] === "string" ? args["id"] : "doc_handover"
    const document = account.documents.find((entry) => entry.documentation_id === id)
    if (document === undefined) throw new Error("the expected reader has no document")
    const folder = resources["kb_folders"]?.["folder_1"] as { readonly document_ids?: readonly string[] } | undefined
    const folderDocs = folder?.document_ids ?? []
    return { ...copy(document), folder_id: folderDocs.includes(id) ? "folder_1" : null }
  }
  if (tool === "agents_get_triage_ticket") {
    const id = typeof args["issue_id"] === "string" ? args["issue_id"] : typeof args["ticket_id"] === "string" ? args["ticket_id"] : "ticket_1"
    return copy(account.tickets[id])
  }
  if (tool === "agents_get_conversation" || tool === "agents_get_conversation_audio_url" || tool === "agents_get_conversation_summary") {
    const id = typeof args["conversation_id"] === "string" ? args["conversation_id"] : "conv_work_1"
    const conversation = account.conversations.find((row) => row.conversation_id === id)
    if (conversation === undefined) throw new Error("the expected reader has no conversation")
    if (tool === "agents_get_conversation_audio_url") return { conversation_id: id, url: `https://elevenlabsusercontent.com/${id}.mp3` }
    if (tool === "agents_get_conversation_summary") return { conversation_id: id, summary: conversation.agent_name, status: conversation.status }
    return { ...copy(conversation) }
  }
  if (tool === "agents_get_test_run" || tool === "agents_get_test_result" || tool === "agents_get_test_result_summary" || tool === "agents_get_test_run_failures" || tool === "agents_get_test_run_summary") {
    return tool === "agents_get_test_run_failures" ? { run_id: null, failures: [] } : { run_id: null, started: 0, failed: 0, tests: [] }
  }
  if (tool === "agents_get_tool_executions" || tool === "agents_get_tool_dependents") {
    const record = resource("tools", "tool_id", "tool_1")
    return { tool_id: String(record["tool_id"]), executions: [], dependents: [] }
  }
  if (tool === "agents_get_settings") {
    const agent = account.agents[typeof args["agent_id"] === "string" ? args["agent_id"] : "agent_1"]
    if (agent === undefined) throw new Error("the expected reader has no agent settings")
    return { agent_id: agent.agent_id, settings: { language: agent.language ?? "en", voice_id: agent.voice_id ?? "voice_announcer" } }
  }
  if (tool === "agents_get_version") return { version: "fixture" }
  if (tool === "agents_get_alert") return { alert_id: "alert_1", status: "ok", alerts: [] }
  if (tool === "agents_get_merge_conflicts" || tool === "agents_get_rebase_conflicts") return { conflicts: [], merge_proposal_id: String(args["merge_proposal_id"] ?? "merge_1") }
  if (tool === "agents_get_audio" || tool === "agents_get_link") return { link: "https://example.test/fixture" }
  if (tool.startsWith("agents_get_")) return { tool, account: alias, request: copy(args), result: { status: "ok", items: [] } }
  if (tool === "agents_count_conversations") return { count: account.conversations.length, account: alias }
  if (tool === "account_get_usage" || tool === "agents_calculate_llm_usage") {
    const credits = Object.values(account.generations).reduce((sum, generation) => sum + generation.credits, 0)
    return { account: alias, credits_used: credits, generations: Object.keys(account.generations).length }
  }
  if (tool === "agents_query_knowledge_base_rag" || tool === "agents_search_knowledge_base") {
    const documents = account.documents.map((entry) => ({ ...entry }))
    return tool === "agents_query_knowledge_base_rag" ? { answer: documents.map((entry) => entry.name).join(", "), citations: documents.map((entry) => entry.documentation_id) } : { documents, has_more: false }
  }
  if (tool === "agents_search_procedures") return { procedures: list("procedures"), has_more: false }
  if (tool === "agents_search_conversation_messages" || tool === "agents_semantic_search_conversation_messages") return { messages: [], has_more: false, account: alias }
  if (tool === "agents_query_workspace_conversations") return { conversations: account.conversations.map((row) => ({ ...row })), total: account.conversations.length }
  if (tool === "agents_query_analytics") return { rows: [], total: 0, metrics: { conversations: account.conversations.length } }
  if (tool === "agents_read_string_field") {
    const agent = account.agents[typeof args["agent_id"] === "string" ? args["agent_id"] : "agent_1"]
    if (agent === undefined) throw new Error("the expected reader has no string field")
    return { agent_id: agent.agent_id, field: "prompt", value: agent.prompt ?? "" }
  }
  if (tool === "agents_merge_branch_preview" || tool === "agents_rebase_branch_preview") {
    const branchId = typeof args["branch_id"] === "string" ? args["branch_id"] : "fixture_branch"
    if (resources["branches"]?.[branchId] === undefined) throw new Error("the expected reader has no branch")
    return { branch_id: branchId, preview: "clean", conflicts: [] }
  }
  if (tool === "agents_suggest_merge_proposal_reviewers") {
    resource("merge_proposals", "merge_proposal_id", "merge_1")
    return { reviewers: [{ id: "user_1", name: "Fixture reviewer" }] }
  }
  if (tool === "creative_get_flow_node") {
    const flow = resource("flows", "flow_id", "flow_1") as { readonly nodes?: Readonly<Record<string, unknown>> }
    const nodeId = typeof args["node_id"] === "string" ? args["node_id"] : "node_1"
    return { flow_id: typeof args["flow_id"] === "string" ? args["flow_id"] : "flow_1", node: copy(flow.nodes?.[nodeId]) }
  }
  if (tool === "creative_get_flow_node_types") return { node_types: ["fixture_node", "agent", "tool"] }
  if (tool === "creative_get_flow_run_status") return { flow_id: null, status: "completed", generation: null }
  if (tool === "creative_get_generations") return { generations: [] }
  if (tool === "creative_get_available_assets") return { assets: list("assets") }
  if (tool === "creative_get_voice_design_previews") return { previews: [] }
  if (tool === "creative_get_sandbox_run") {
    const sandbox = resource("sandboxes", "sandbox_id", "sandbox_1") as { readonly sandbox_id?: string; readonly runs?: readonly unknown[] }
    const runs = sandbox.runs ?? []
    return { sandbox_id: sandbox.sandbox_id, run: runs.length === 0 ? null : copy(runs[runs.length - 1]) }
  }
  if (tool === "creative_list_brand_kits") return { brand_kits: list("brand_kits"), has_more: false }
  if (tool === "creative_list_flows") return { flows: list("flows"), has_more: false }
  if (tool === "creative_show_flow_results") {
    const flow = resource("flows", "flow_id", "flow_1") as { readonly flow_id?: string; readonly runs?: readonly unknown[] }
    return { flow_id: flow.flow_id, runs: copy(flow.runs ?? []) }
  }
  if (tool === "creative_get_guide") return { guide: "Synthetic ElevenLabs fixture guide." }
  if (tool === "creative_get_model_guide") return { model_id: String(args["model_id"] ?? "gpt-image-2"), guide: "Synthetic model guide." }
  if (tool === "creative_get_model_schema") return { model_id: String(args["model_id"] ?? "gpt-image-2"), schema: { type: "object", properties: {} } }
  throw new Error(`the expected reader has no case for read tool ${tool}`)
}

function wrongValue(value: unknown): unknown {
  if (typeof value === "string") return 42
  if (typeof value === "number") return "wrong-type"
  if (typeof value === "boolean") return "wrong-type"
  if (Array.isArray(value)) return "wrong-type"
  if (typeof value === "object" && value !== null) return "wrong-type"
  return 1
}

function frozenExact(value: unknown, active = new Set<object>()): boolean {
  if (value === null || typeof value !== "object") return ["string", "boolean"].includes(typeof value) || value === null || Number.isFinite(value as number)
  if (!Object.isFrozen(value) || active.has(value)) return false
  const array = Array.isArray(value)
  const keys = Reflect.ownKeys(value)
  if (array ? Object.getPrototypeOf(value) !== Array.prototype || keys.length !== (value as unknown[]).length + 1 : ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false
  active.add(value)
  const ok = keys.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (descriptor === undefined || descriptor.configurable || !("value" in descriptor) || descriptor.writable) return false
    if (array && key === "length") return !descriptor.enumerable
    if (array && (!/^(0|[1-9]\d*)$/.test(String(key)) || Number(key) >= (value as unknown[]).length)) return false
    return typeof key === "string" && descriptor.enumerable && frozenExact(descriptor.value, active)
  })
  active.delete(value)
  return ok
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
    expect(Object.isFrozen(ELEVENLABS_EXPECTED_EFFECTS)).toBe(true)
    expect(Object.isFrozen(ELEVENLABS_EXPECTED_EFFECTS["commit_speech_generate"])).toBe(true)
    expect(Object.isFrozen(ELEVENLABS_EXPECTED_EFFECTS["commit_speech_generate"]?.state)).toBe(true)
    expect(Object.isFrozen(ELEVENLABS_FIXTURE_INPUTS)).toBe(true)
    expect(Object.isFrozen(ELEVENLABS_MCP_TOOLS)).toBe(true)
    expect(() => createFixture((spec) => syntheticProviderFixture({ ...spec, plugin: "other-plugin" }))).toThrow(/built a fixture for other-plugin/)
    expect(() => createFixture((spec) => syntheticProviderFixture({ ...spec, expectedEffects: {} }))).toThrow(/expected effects/)
    expect(() => createFixture((spec) => syntheticProviderFixture({ ...spec, inputs: {} }))).toThrow(/inputs/)
    expect(() => createFixture((spec) => syntheticProviderFixture({ ...spec, state: {} }))).toThrow(/state/)
    expect(() => createFixture((spec) => syntheticProviderFixture({ ...spec, accounts: [] }))).toThrow(/accounts/)
    expect(() =>
      createFixture((spec) => {
        ;(spec as unknown as { expectedEffects: Record<string, unknown> }).expectedEffects = {}
        return syntheticProviderFixture(spec)
      }),
    ).toThrow(/changed or zeroed/)
    expect(() =>
      createFixture((spec) => {
        ;(spec as unknown as { inputs: Record<string, unknown> }).inputs = {}
        return syntheticProviderFixture(spec)
      }),
    ).toThrow(/changed the fixture inputs/)
    expect(() =>
      createFixture((spec) => {
        ;(spec as unknown as { state: Record<string, unknown> }).state = {}
        return syntheticProviderFixture(spec)
      }),
    ).toThrow(/changed the fixture state/)
    expect(Object.isFrozen(injected.expectedEffects)).toBe(true)
    expect(Object.isFrozen(injected.expectedEffects["commit_speech_generate"])).toBe(true)
    expect(Object.isFrozen(injected.expectedEffects["commit_speech_generate"]?.state)).toBe(true)
    expect(JSON.stringify(elevenlabsSyntheticFixture.expectedEffects)).toBe(JSON.stringify(ELEVENLABS_EXPECTED_EFFECTS))

    let getters = 0
    const rejectFactory = (mutate: (value: SyntheticProviderFixture) => unknown, message: RegExp) => {
      expect(() =>
        createFixture((spec) => {
          const value = syntheticProviderFixture(spec)
          const copy = (mutate(value) ?? value) as SyntheticProviderFixture
          return Object.freeze(copy)
        }),
      ).toThrow(message)
    }
    rejectFactory((value) => ({ ...value, uncertain: { method: "unexpected_method" } }), /uncertain|frozen/)
    rejectFactory((value) => {
      const copy = { ...value }
      Object.defineProperty(copy, "uncertain", { value: Object.freeze({ method: "extra" }) })
      return copy
    }, /enumerable|uncertain/)
    rejectFactory((value) => ({ ...value, extra: null }), /unexpected extra/)
    rejectFactory((value) => {
      const copy = { ...value }
      Object.defineProperty(copy, Symbol("extra"), { value: true })
      return copy
    }, /symbol/)
    rejectFactory((value) => ({ ...value, uncertain: undefined }), /JSON value|uncertain/)
    rejectFactory((value) => ({ ...value, state: { ...value.state } }), /must be frozen/)
    rejectFactory((value) => ({ ...value, inputs: Object.freeze({ ...value.inputs, extra: undefined }) }), /must be a JSON value/)
    rejectFactory((value) => {
      const copy = { ...value }
      Object.defineProperty(copy, "plugin", {
        get() {
          getters += 1
          return manifest.plugin.name
        },
        enumerable: true,
      })
      return copy
    }, /data property/)
    expect(getters, "descriptor validation never invokes an accessor").toBe(0)
    rejectFactory((value) => ({ ...value, accounts: null }), /changed the fixture accounts/)
    rejectFactory((value) => ({ ...value, accounts: Object.freeze(Object.assign([...value.accounts], { unexpected: true })) }), /dense array/)
    rejectFactory((value) => ({ ...value, accounts: Object.freeze(Array(value.accounts.length)) }), /dense array/)
    rejectFactory((value) => ({ ...value, options: Object.freeze({ unrelated: true }) }), /changed the fixture options/)
    rejectFactory((value) => ({ ...value, mcpStatus: Object.freeze({ unrelated: true }) }), /changed the fixture mcpStatus/)
    rejectFactory((value) => ({ ...value, kind: "replacement" }), /not a synthetic provider fixture/)

    const freezeDeep = <T>(value: T): T => {
      if (value !== null && typeof value === "object") {
        for (const child of Object.values(value as Record<string, unknown>)) freezeDeep(child)
        Object.freeze(value)
      }
      return value
    }
    const withNewerFields = (spec: SyntheticProviderFixtureSpec) => {
      const base = syntheticProviderFixture(spec)
      const record = spec as unknown as Record<string, unknown>
      return Object.freeze({
        ...base,
        options: freezeDeep(structuredClone(record["options"] ?? {})),
        mcpStatus: freezeDeep(structuredClone(record["mcpStatus"] ?? {})),
      }) as SyntheticProviderFixture
    }
    const newerDefault = createFixture(withNewerFields)
    expect(frozenExact(newerDefault)).toBe(true)
    expect((newerDefault as unknown as Record<string, unknown>)["options"]).toEqual({})
    expect((newerDefault as unknown as Record<string, unknown>)["mcpStatus"]).toEqual({})
    const newerWithControls = createFixture(withNewerFields, {
      options: { mediaRoot: "/tmp/elevenlabs-fixture-newer" },
      mcpStatus: { "elevenlabs-work": { status: "connected" } },
    })
    expect(frozenExact(newerWithControls)).toBe(true)
    expect((newerWithControls as unknown as Record<string, unknown>)["options"]).toEqual({ mediaRoot: "/tmp/elevenlabs-fixture-newer" })
    expect((newerWithControls as unknown as Record<string, unknown>)["mcpStatus"]).toEqual({ "elevenlabs-work": { status: "connected" } })
  })

  test("the factory returns exact frozen descriptors and separate clean and instrumented kits expose the real adapters", async () => {
    const root = mkdtempSync(join(tmpdir(), "elevenlabs-fixture-kits-"))
    try {
      const source = dirname(fileURLToPath(import.meta.resolve("@we-the-rebel-alliance/plugin-contract/conformance")))
      const loadKit = async (name: string, instrument: boolean) => {
        const directory = join(root, name)
        cpSync(source, directory, { recursive: true })
        writeFileSync(join(directory, "package.json"), JSON.stringify({ type: "module" }))
        const chunks = join(directory, "chunks")
        const files = readdirSync(chunks)
          .filter((entry) => entry.endsWith(".js"))
          .map((entry) => join(chunks, entry))
        const entries = files.filter((entry) => readFileSync(entry, "utf8").includes("function serializeSyntheticFixture("))
        expect(entries).toHaveLength(1)
        if (instrument) appendFileSync(entries[0]!, "\nexport { serializeSyntheticFixture as observeRealFixture }\n")
        const mod = (await import(`${pathToFileURL(join(directory, "conformance.js")).href}?kit=${name}`)) as {
          syntheticProviderFixture: typeof syntheticProviderFixture
          isTrustedSyntheticFixture: typeof isTrustedSyntheticFixture
        }
        const observerModule = instrument
          ? ((await import(pathToFileURL(entries[0]!).href)) as {
              observeRealFixture?: (fixture: SyntheticProviderFixture) => {
                readonly serialized: Record<string, unknown>
                readonly adapters: { readonly fetch?: SyntheticProviderFixtureSpec["fetch"]; readonly answerAsk?: SyntheticProviderFixtureSpec["answerAsk"]; readonly mcpCall?: NonNullable<NonNullable<SyntheticProviderFixtureSpec["mcp"]>["call"]> }
              }
            })
          : undefined
        return { mod, observe: observerModule?.observeRealFixture }
      }
      const clean = await loadKit("clean", false)
      const probe = await loadKit("probe", true)
      expect(clean.mod.syntheticProviderFixture).not.toBe(syntheticProviderFixture)
      expect(probe.mod.syntheticProviderFixture).not.toBe(syntheticProviderFixture)
      expect(probe.observe).toBeTypeOf("function")

      const pinned = createFixture()
      expect(isTrustedSyntheticFixture(pinned)).toBe(true)
      expect(frozenExact(pinned)).toBe(true)
      let calls = 0
      let declared: { options: Record<string, unknown>; mcpStatus: Record<string, unknown> } | undefined
      const captured = createFixture(function capture(spec) {
        expect(arguments.length).toBe(1)
        calls += 1
        declared = structuredClone({
          options: (spec as unknown as Record<string, unknown>)["options"] ?? {},
          mcpStatus: (spec as unknown as Record<string, unknown>)["mcpStatus"] ?? {},
        }) as { options: Record<string, unknown>; mcpStatus: Record<string, unknown> }
        return clean.mod.syntheticProviderFixture(spec)
      })
      expect(calls).toBe(1)
      expect(declared).toEqual({ options: {}, mcpStatus: {} })
      expect(clean.mod.isTrustedSyntheticFixture(captured)).toBe(true)
      expect(isTrustedSyntheticFixture(captured)).toBe(false)
      expect(frozenExact(captured)).toBe(true)
      expect(isDeepStrictEqual(captured, pinned)).toBe(true)

      for (const kit of [clean, probe]) {
        const foreign = createFixture(kit.mod.syntheticProviderFixture)
        expect(kit.mod.isTrustedSyntheticFixture(foreign)).toBe(true)
        expect(isTrustedSyntheticFixture(foreign)).toBe(false)
        expect(frozenExact(foreign)).toBe(true)
        expect(isDeepStrictEqual(foreign, pinned)).toBe(true)
      }

      const observedFixture = createFixture(probe.mod.syntheticProviderFixture)
      const observed = probe.observe!(observedFixture)
      expect(observed.serialized["plugin"]).toBe(manifest.plugin.name)
      expect(observed.serialized["mcpTools"]).toEqual(callbacks.spec.mcp?.tools)
      expect(observed.serialized).toMatchObject({ hasFetch: true, hasAnswerAsk: true, hasMcp: true, hasMcpCall: true })
      expect(observed.serialized["accounts"]).toEqual(observedFixture.accounts)
      expect(observed.serialized["state"]).toEqual(observedFixture.state)
      expect(observed.serialized["inputs"]).toEqual(observedFixture.inputs)
      expect(observed.serialized["expectedEffects"]).toEqual(observedFixture.expectedEffects)
      expect(observed.adapters.fetch).toBe(callbacks.fetchCall)
      expect(observed.adapters.answerAsk).toBe(callbacks.askCall)
      expect(observed.adapters.mcpCall).toBe(callbacks.mcpCall)

      // Exercise the actual returned adapters, not only the module exports.
      const state = createFixtureState()
      const observedEffects: SyntheticEffectInput[] = []
      const omcp = observed.adapters.mcpCall
      if (omcp === undefined) throw new Error("the observed fixture has no MCP adapter")
      const observedArgs = ELEVENLABS_RAW_MUTATION_ARGUMENTS["agents_update"]!
      const observedAnswer = await omcp(
        { server: "elevenlabs-work", account: "work", tool: "agents_update", arguments: observedArgs },
        {
          state: state as unknown as Record<string, unknown>,
          account: "work",
          credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
          recordEffect: (effect) => observedEffects.push(effect),
        },
      )
      expect(observedAnswer).toEqual(ELEVENLABS_EXPECTED_RESPONSES["mcp:agents_update"])
      expect(state.accounts.work.agents["agent_1"]).toMatchObject({ name: "Raw triage v3", tags: ["raw"] })
      expect(observedEffects).toEqual([
        { operation: "elevenlabs.agents_update", account: "work", target: "agent_1", detail: { tool: "agents_update", account: "work" } },
      ])
      expect(await observed.adapters.answerAsk?.({ action: "elevenlabs.commit_agent_update", resources: ["*"], probe: "refusal" })).toBe("deny")
      const badFetchState = createFixtureState()
      let refusedFetch = false
      try {
        await observed.adapters.fetch?.(
          { url: "https://synthetic.invalid/unknown_probe", method: "POST", headers: {}, body: "{}", json: {}, account: "work" },
          {
            state: badFetchState as unknown as Record<string, unknown>,
            account: "work",
            credentials: { ...ELEVENLABS_FIXTURE_CREDENTIALS },
            recordEffect: () => undefined,
          },
        )
      } catch {
        refusedFetch = true
      }
      expect(refusedFetch).toBe(true)
      expect(badFetchState).toEqual(createFixtureState())

      // Private substitutions leave the public fixture exact but the combined observation fails.
      const substitutions: Record<string, (spec: SyntheticProviderFixtureSpec) => SyntheticProviderFixtureSpec> = {
        fetch: (spec) => ({ ...spec, fetch: () => ({ status: 200, body: {} }) }),
        answerAsk: (spec) => ({ ...spec, answerAsk: () => "approve" }),
        mcpCall: (spec) => ({ ...spec, mcp: { ...spec.mcp, tools: spec.mcp?.tools ?? [], call: () => null } }),
        tools: (spec) => ({ ...spec, mcp: { ...spec.mcp, tools: [] } }),
      }
      for (const [name, substitute] of Object.entries(substitutions)) {
        let original: { readonly adapters: Record<string, unknown>; readonly serialized: Record<string, unknown> } | undefined
        const substituted = createFixture((spec) => {
          const mcpTools = structuredClone(spec.mcp?.tools ?? [])
          const adapters = { fetch: spec.fetch, answerAsk: spec.answerAsk, mcpCall: spec.mcp?.call }
          const serialized = { mcpTools }
          const built = probe.mod.syntheticProviderFixture(substitute(spec))
          original = { adapters, serialized }
          return built
        })
        expect(isTrustedSyntheticFixture(substituted)).toBe(false)
        const seen = probe.observe!(substituted)
        if (original === undefined) throw new Error("the instrumented factory was not called")
        if (name === "tools") {
          expect(isDeepStrictEqual(seen.serialized["mcpTools"], original.serialized["mcpTools"])).toBe(false)
        } else {
          expect(isDeepStrictEqual(seen.adapters[name as keyof typeof seen.adapters], original.adapters[name])).toBe(false)
        }
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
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
    expect(isTrustedSyntheticFixture(callbacks.fixture)).toBe(true)
    for (const entry of adapterCases) expect(callbacks.registeredTools.has(entry.tool), `${entry.label} is a registered tool callback`).toBe(true)
    const expectedEffectsBefore = JSON.stringify(ELEVENLABS_EXPECTED_EFFECTS)
    const fixtureExpectedBefore = JSON.stringify(callbacks.fixture.expectedEffects)
    const initial = createFixtureState()
    const startedAttempts = callbacks.attempts.length
    for (const entry of adapterCases) {
      const before = structuredClone(initial)
      const call = await callAdapter(entry.tool, entry.args)
      const expected = ELEVENLABS_EXPECTED_EFFECTS[entry.expectedKey]
      expect(effectProblems(call.effects, before, call.state, expected), entry.label).toEqual([])
      expect(call.attempts, entry.label).toBe(1)
      expect(call.attemptLog, entry.label).toHaveLength(1)
      expect(call.attemptLog[0]).toMatchObject({ alias: "work", tool: entry.tool, ok: true, effects: 1 })
      expect(canonicalJson(call.state), `${entry.label} changed no real state`).not.toBe(canonicalJson(before))
      expect(call.effects, entry.label).toHaveLength(1)
      expect(canonicalJson(call.state.accounts.personal), `${entry.label} personal isolation`).toBe(canonicalJson(before.accounts.personal))
      expect(ELEVENLABS_EXPECTED_RESPONSES[entry.expectedKey], `${entry.label} authored response`).toBeDefined()
      expect(canonicalJson(call.result), `${entry.label} exact independent response`).toBe(canonicalJson(ELEVENLABS_EXPECTED_RESPONSES[entry.expectedKey]))
    }
    expect(callbacks.attempts.length - startedAttempts, "one recorded callback attempt per mutation").toBe(adapterCases.length)
    expect(JSON.stringify(ELEVENLABS_EXPECTED_EFFECTS), "the expected effects table is unchanged after calls").toBe(expectedEffectsBefore)
    expect(JSON.stringify(callbacks.fixture.expectedEffects), "the fixture expected effects are unchanged after calls").toBe(fixtureExpectedBefore)
  })

  test("the adapter keeps all reads effect-free and returns two distinguishable conversation pages", async () => {
    const state = createFixtureState()
    const before = structuredClone(state)
    const readAnswers = new Map<string, unknown>()
    for (const tool of ELEVENLABS_MCP_TOOL_NAMES.filter((name) => ELEVENLABS_MCP_CLASSES[name] === "read")) {
      const toolSpec = ELEVENLABS_MCP_TOOLS.find((entry) => entry.name === tool)
      const readArguments = toolSpec?.arguments ?? readArgumentsFor(tool)
      const result = await callAdapter(tool, readArguments, { state })
      readAnswers.set(tool, result.result)
      expect(result.effects, tool).toEqual([])
      expect(result.attempts, tool).toBe(1)
      expect(result.attemptLog, tool).toHaveLength(1)
      expect(result.attemptLog[0]).toMatchObject({ tool, ok: true, effects: 0 })
      expect(canonicalJson(result.state), `${tool} changed state`).toBe(canonicalJson(before))
      expect(result.result, tool).toBeTypeOf("object")
      expect(result.result, tool).not.toBeNull()
      expect(canonicalJson(result.result), `${tool} complete independent read answer`).toBe(canonicalJson(expectedReadAnswer(tool, readArguments, before, "work")))
    }
    expect(readAnswers.get("agents_list_tests")).toEqual({ tests: Object.values(before.accounts.work.resources["tests"] ?? {}), has_more: false })
    expect(readAnswers.get("agents_get_test")).toEqual(before.accounts.work.resources["tests"]?.["test_1"])
    expect(readAnswers.get("agents_list_tools")).toEqual({ tools: Object.values(before.accounts.work.resources["tools"] ?? {}), has_more: false })
    expect(readAnswers.get("agents_get_tool")).toEqual(before.accounts.work.resources["tools"]?.["tool_1"])
    expect(readAnswers.get("creative_get_flow")).toEqual(before.accounts.work.resources["flows"]?.["flow_1"])
    expect(readAnswers.get("creative_get_brand_kit")).toEqual(before.accounts.work.resources["brand_kits"]?.["brand_kit_1"])
    expect(readAnswers.get("agents_get_settings")).toMatchObject({ agent_id: "agent_1", settings: { language: "en" } })
    expect(readAnswers.get("agents_search_knowledge_base")).toMatchObject({ documents: expect.arrayContaining([expect.objectContaining({ documentation_id: "doc_handover" })]), has_more: false })
    expect(readAnswers.get("agents_count_conversations")).toEqual({ count: 3, account: "work" })
    expect(readAnswers.get("creative_get_flow_node")).toMatchObject({ flow_id: "flow_1", node: { node_id: "node_1" } })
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

    for (const [tool, invalidArguments, message] of [
      ["agents_get_test", { test_id: [] }, /test_id must be a non-empty string/],
      ["agents_get_test_run", { limit: null }, /limit must be a positive integer/],
      ["agents_list_conversations", { page_size: null }, /page_size must be an integer/],
      ["agents_list", { archived: "yes" }, /archived must be a boolean/],
      ["agents_get", { agent_id: "agent_1", fields: [] }, /fields must be a non-empty list/],
    ] as const) {
      const invalidState = createFixtureState()
      const snapshot = structuredClone(invalidState)
      const invalidRead = await attemptAdapter(tool, invalidArguments, { state: invalidState })
      expect(invalidRead.ok, `${tool} invalid arguments`).toBe(false)
      expect(invalidRead.error, tool).toMatch(message)
      expect(invalidRead.effects, tool).toEqual([])
      expect(canonicalJson(invalidState), `${tool} invalid read mutated state`).toBe(canonicalJson(snapshot))
    }
  })

  test("rejects unknown extra arguments, wrong aliases, foreign servers, malformed calls and wrong payloads before any effect", async () => {
    for (const entry of adapterCases) {
      const initial = createFixtureState()
      const snapshot = structuredClone(initial)
      const extra = await attemptAdapter(entry.tool, { ...entry.args, __undeclared_argument: "sentinel" }, { state: initial })
      expect(extra.ok, `${entry.label} extra argument`).toBe(false)
      expect(extra.attempts, entry.label).toBe(1)
      expect(extra.attemptLog, entry.label).toHaveLength(1)
      expect(extra.attemptLog[0]).toMatchObject({ tool: entry.tool, ok: false, effects: 0 })
      expect(extra.attemptLog[0]?.error, entry.label).toMatch(/UNAVAILABLE:/)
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
    expect(generic.state.accounts.work.resources["tools"]?.["tool_1"]).toMatchObject({ description: "  Exact raw description  " })
    expect(generic.effects).toEqual([{ operation: "elevenlabs.agents_update_tool", account: "work", target: "tool_1", detail: { tool: "agents_update_tool", account: "work" } }])
  })

  test("validates raw resource targets before mutation, mutates real resources and records ordered attempts including failures", async () => {
    const initial = createFixtureState()
    const startedAt = callbacks.attempts.length
    const missingKitState = createFixtureState()
    const missingKit = await attemptAdapter("creative_delete_brand_kit_item", { brand_kit_id: "brand_kit_1", item_id: "missing_item" }, { state: missingKitState })
    expect(missingKit.ok).toBe(false)
    expect(missingKit.error).toMatch(/has no brand kit item missing_item/)
    expect(missingKit.effects).toEqual([])
    expect(canonicalJson(missingKitState)).toBe(canonicalJson(initial))

    const bulkState = createFixtureState()
    const bulk = await attemptAdapter("agents_bulk_delete_knowledge_base", { document_ids: ["missing_doc"] }, { state: bulkState })
    expect(bulk.ok).toBe(false)
    expect(bulk.error).toMatch(/has no knowledge base document missing_doc/)
    expect(bulk.effects).toEqual([])
    expect(canonicalJson(bulkState)).toBe(canonicalJson(initial))

    const deleteState = createFixtureState()
    const deleted = await callAdapter("agents_delete", { agent_id: "agent_2" }, { state: deleteState })
    expect(deleted.result).toMatchObject({ agent_id: "agent_2", deleted: true })
    expect(deleteState.accounts.work.agents["agent_2"]).toBeUndefined()
    expect(deleted.effects).toEqual([{ operation: "elevenlabs.agents_delete", account: "work", target: "agent_2", detail: { tool: "agents_delete", account: "work" } }])
    const listed = await callAdapter("agents_list", { archived: false }, { state: deleteState })
    expect((listed.result as { agents: { agent_id: string }[] }).agents.map((entry) => entry.agent_id)).toEqual(["agent_1"])
    const afterDelete = structuredClone(deleteState)
    const updateDeleted = await attemptAdapter("agents_update", { agent_id: "agent_2", name: "Should fail", tags: ["x"] }, { state: deleteState })
    expect(updateDeleted.ok).toBe(false)
    expect(updateDeleted.error).toMatch(/agents_update has no agent agent_2/)
    expect(updateDeleted.effects).toEqual([])
    expect(canonicalJson(deleteState)).toBe(canonicalJson(afterDelete))

    const missingDocState = createFixtureState()
    const missingDoc = await attemptAdapter("agents_delete_kb_document", { agent_id: "agent_1", document_id: "missing_doc" }, { state: missingDocState })
    expect(missingDoc.ok).toBe(false)
    expect(missingDoc.error).toMatch(/has no knowledge base document missing_doc/)
    expect(missingDoc.effects).toEqual([])
    expect(canonicalJson(missingDocState)).toBe(canonicalJson(initial))

    const missingDetachState = createFixtureState()
    const missingDetach = await attemptAdapter("agents_detach_test", { agent_id: "agent_1", test_id: "test_2" }, { state: missingDetachState })
    expect(missingDetach.ok).toBe(false)
    expect(missingDetach.error).toMatch(/has no attachment/)
    expect(missingDetach.effects).toEqual([])
    expect(canonicalJson(missingDetachState)).toBe(canonicalJson(initial))

    // Nested argument shapes and target references validate before any mutation.
    const nestedState = createFixtureState()
    const nested = await attemptAdapter("agents_add_pronunciation_dictionary_rules", { pronunciation_dictionary_id: "dictionary_1", rules: [{ word: "fixture" }] }, { state: nestedState })
    expect(nested.ok).toBe(false)
    expect(nested.error).toMatch(/invalid agents_add_pronunciation_dictionary_rules fixture call/)
    expect(nested.effects).toEqual([])
    expect(canonicalJson(nestedState)).toBe(canonicalJson(initial))

    const deploymentState = createFixtureState()
    const missingBranch = await attemptAdapter("agents_create_deployment", { agent_id: "agent_1", branch_id: "missing_branch" }, { state: deploymentState })
    expect(missingBranch.ok).toBe(false)
    expect(missingBranch.error).toMatch(/has no branches missing_branch/)
    expect(missingBranch.effects).toEqual([])
    expect(canonicalJson(deploymentState)).toBe(canonicalJson(initial))

    // Deleting a procedure draft leaves the procedure itself, and KB text stores its text.
    const draftState = createFixtureState()
    const draftDeleted = await callAdapter("agents_delete_procedure_draft", { agent_id: "agent_1", procedure_id: "procedure_1" }, { state: draftState })
    expect(draftDeleted.result).toEqual({ ok: true, procedure_id: "procedure_1", deleted: true })
    expect(draftState.accounts.work.resources["procedures"]?.["procedure_1"]).toEqual({
      procedure_id: "procedure_1",
      agent_id: "agent_1",
      name: "Fixture procedure",
      visibility: "private",
    })
    const draftRead = await attemptAdapter("agents_get_procedure_draft", { procedure_id: "procedure_1" }, { state: draftState })
    expect(draftRead.ok).toBe(false)
    expect(draftRead.error).toMatch(/has no draft/)
    const textState = createFixtureState()
    const textCreated = await callAdapter("agents_create_kb_text", { agent_id: "agent_1", name: "Fixture text", text: "Synthetic knowledge text" }, { state: textState })
    expect(textCreated.result).toEqual({ ok: true, documentation_id: "doc_3", agent_id: "agent_1" })
    expect(textState.accounts.work.documents.find((entry) => entry.documentation_id === "doc_3")).toEqual({
      documentation_id: "doc_3",
      name: "Fixture text",
      type: "text",
      created_at_unix_secs: 1_795_000_000,
      text: "Synthetic knowledge text",
    })

    // Malformed raw calls are recorded complete, in order, before callback validation.
    const malformedState = createFixtureState()
    const nullServer = await attemptAdapter("agents_list", {}, { state: malformedState, server: null, callAccount: "work", contextAccount: "work" })
    expect(nullServer.ok).toBe(false)
    const nullAccount = await attemptAdapter("agents_list", {}, { state: malformedState, server: "elevenlabs-work", callAccount: null, contextAccount: "work" })
    expect(nullAccount.ok).toBe(false)
    const extraCall = await attemptAdapter("agents_list", {}, { state: malformedState, extraCallKey: "__rogue" })
    expect(extraCall.ok).toBe(false)
    const nullBody = await attemptAdapter("agents_add_triage_ticket_comment", { issue_id: "ticket_2", body: null }, { state: malformedState })
    expect(nullBody.ok).toBe(false)
    const validBodyState = createFixtureState()
    const validBody = await callAdapter("agents_add_triage_ticket_comment", { issue_id: "ticket_2", body: { comment: "  Exact body comment  " } }, { state: validBodyState })
    expect(validBody.result).toEqual({ issue_id: "ticket_2", comment: "  Exact body comment  " })
    expect(validBodyState.accounts.work.tickets["ticket_2"]?.comments).toEqual(["  Exact body comment  "])

    const recorded = callbacks.attempts.slice(startedAt)
    expect(recorded.map((entry) => ({ request: entry.request, contextAccount: entry.contextAccount, ok: entry.ok, effects: entry.effects }))).toEqual([
      { request: { server: "elevenlabs-work", account: "work", tool: "creative_delete_brand_kit_item", arguments: { brand_kit_id: "brand_kit_1", item_id: "missing_item" } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_bulk_delete_knowledge_base", arguments: { document_ids: ["missing_doc"] } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_delete", arguments: { agent_id: "agent_2" } }, contextAccount: "work", ok: true, effects: 1 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_list", arguments: { archived: false } }, contextAccount: "work", ok: true, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_update", arguments: { agent_id: "agent_2", name: "Should fail", tags: ["x"] } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_delete_kb_document", arguments: { agent_id: "agent_1", document_id: "missing_doc" } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_detach_test", arguments: { agent_id: "agent_1", test_id: "test_2" } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_add_pronunciation_dictionary_rules", arguments: { pronunciation_dictionary_id: "dictionary_1", rules: [{ word: "fixture" }] } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_create_deployment", arguments: { agent_id: "agent_1", branch_id: "missing_branch" } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_delete_procedure_draft", arguments: { agent_id: "agent_1", procedure_id: "procedure_1" } }, contextAccount: "work", ok: true, effects: 1 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_get_procedure_draft", arguments: { procedure_id: "procedure_1" } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_create_kb_text", arguments: { agent_id: "agent_1", name: "Fixture text", text: "Synthetic knowledge text" } }, contextAccount: "work", ok: true, effects: 1 },
      { request: { server: null, account: "work", tool: "agents_list", arguments: {} }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: null, tool: "agents_list", arguments: {} }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_list", arguments: {}, __rogue: "sentinel" }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_add_triage_ticket_comment", arguments: { issue_id: "ticket_2", body: null } }, contextAccount: "work", ok: false, effects: 0 },
      { request: { server: "elevenlabs-work", account: "work", tool: "agents_add_triage_ticket_comment", arguments: { issue_id: "ticket_2", body: { comment: "  Exact body comment  " } } }, contextAccount: "work", ok: true, effects: 1 },
    ])
    expect(recorded.filter((entry) => !entry.ok).every((entry) => typeof entry.error === "string" && entry.error.startsWith("UNAVAILABLE:"))).toBe(true)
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
    const response = callbacks.fetchCall({ url: ELEVENLABS_SAVE_MEDIA_URL, method: "GET", headers: {}, body: "", json: undefined }, context)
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
        callbacks.fetchCall(
          { url: request.url, method: request.method, headers: {}, body: "", json: undefined },
          { ...context, state: attemptState as unknown as Record<string, unknown>, recordEffect: (effect) => effectsAttempt.push(effect) },
        ),
      ).toThrow(/UNAVAILABLE:/)
      expect(effectsAttempt).toEqual([])
      expect(attemptState).toEqual(createFixtureState())
    }
  })

  test("the answerAsk fixture denies refusals and approves ordinary, approval, repeat and uncertain probes", () => {
    expect(callbacks.askCall({ action: "elevenlabs.commit_agent_update", resources: ["*"], probe: "refusal" })).toBe("deny")
    for (const probe of ["normal", "approval", "repeat", "uncertain"] as const) {
      expect(callbacks.askCall({ action: "elevenlabs.commit_agent_update", resources: ["*"], probe })).toBe("approve")
    }
  })
})
