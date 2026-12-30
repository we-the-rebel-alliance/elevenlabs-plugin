import type { AccountState } from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { Bus } from "@we-the-rebel-alliance/plugin-contract/bus"
import type { HostPrincipal } from "@we-the-rebel-alliance/plugin-contract/credentials"
import type { Owner } from "@we-the-rebel-alliance/plugin-contract/manifest"
import type { MethodCall } from "@we-the-rebel-alliance/plugin-contract/register"
import { ProviderError } from "../../src/errors.ts"
import type { AccountBinding, Provider } from "../../src/provider/elevenlabs.ts"

/** The synthetic host-asserted grant revision an authorised test host supplies on a call. */
export const TEST_PRINCIPAL: HostPrincipal = {
  actor: { kind: "agent", id: "agt_fixture" },
  grants: [{ grantId: "grant_fixture", grantRev: 1 }],
}

/** One conversation as the fake list answers it. */
interface ConversationRow {
  readonly conversation_id: string
  readonly start_time_unix_secs: number
  readonly agent_id: string
  readonly agent_name: string
  readonly status: string
  readonly call_successful: string
  readonly direction: string
}

const ROWS: Readonly<Record<string, readonly ConversationRow[]>> = {
  work: [
    { conversation_id: "conv_work_1", start_time_unix_secs: 1_794_996_900, agent_id: "agent_checkout", agent_name: "Checkout", status: "done", call_successful: "success", direction: "inbound" },
    { conversation_id: "conv_work_2", start_time_unix_secs: 1_795_006_200, agent_id: "agent_checkout", agent_name: "Checkout", status: "failed", call_successful: "failure", direction: "outbound" },
    { conversation_id: "conv_work_3", start_time_unix_secs: 1_795_078_800, agent_id: "agent_support", agent_name: "Support", status: "done", call_successful: "success", direction: "inbound" },
  ],
  personal: [{ conversation_id: "conv_personal_1", start_time_unix_secs: 1_794_940_500, agent_id: "agent_notes", agent_name: "Notes", status: "done", call_successful: "success", direction: "inbound" }],
}

const OWNERS: Readonly<Record<string, Owner>> = {
  work: { id: "elevenlabs:credential:work", label: "Work sign-in", verified: false },
  personal: { id: "elevenlabs:credential:personal", label: "Personal sign-in", verified: false },
}

/** One simulated provider effect, counted independently from the calls that were attempted. */
export interface FakeEffect {
  readonly alias: string
  readonly tool: string
  readonly kind: "paid" | "write" | "save"
  readonly input: Record<string, unknown>
}

/** One generation link the fake provider answers with. */
export interface FakeLink {
  readonly generation_id: string
  readonly kind: string
  readonly download_url: string
}

/** A deterministic two-alias ElevenLabs, with no network and no host. */
export interface FakeProvider extends Provider {
  setState(alias: string, state: AccountState): void
  /** Replace the credential owner for one alias, as a re-sign-in to another subject does. */
  setOwner(alias: string, owner: Owner): void
  /** Replace one alias's conversations, for a test that needs its own page shape. */
  setRows(alias: string, rows: readonly ConversationRow[]): void
  /** Answer a generation's price with a blocking error, as ElevenLabs does for a model it will not run. */
  setBlocking(alias: string, tool: string, reason: string): void
  /** Answer a generation's price with a fractional credits and price, as a real estimate can. */
  setFractional(alias: string, tool: string): void
  /** Refuse a generation's price with an OpenCode `Tool.Error` naming a permission, as the host raises it. */
  setDeclined(alias: string, tool: string, permission: "Permission.DeclinedError" | "Permission.BlockedError" | "Permission.CorrectedError"): void
  /** Make one tool fail, so a test can prove a failed write nudges no consumer. */
  setFailing(alias: string, tool: string, reason: string): void
  /** Simulate a lost response after the effect: `throw` drops the answer, `empty` returns an empty object. */
  setUnknownOutcome(alias: string, tool: string, mode: "throw" | "empty"): void
  /** Answer a requested generation with its flow and sessions, before any finished links exist. */
  setRequestedOnly(alias: string, tool: string): void
  /** Replace the generation links a tool answers with. */
  setLinks(alias: string, tool: string, links: readonly FakeLink[]): void
  readonly calls: { readonly alias: string; readonly tool: string; readonly input: Record<string, unknown> }[]
  readonly effects: FakeEffect[]
}

/** The fake list's page cap: 100 unless a test asks the provider to page smaller. */
interface FakeProviderOptions {
  readonly conversationPageSize?: number | undefined
}

export function createFakeProvider(options: FakeProviderOptions = {}): FakeProvider {
  const states = new Map<string, AccountState>([
    ["work", "ready"],
    ["personal", "ready"],
  ])
  const owners = new Map<string, Owner>(Object.entries(OWNERS))
  const rows = new Map<string, readonly ConversationRow[]>(Object.entries(ROWS))
  const blocking = new Map<string, string>()
  const fractional = new Set<string>()
  const declines = new Map<string, string>()
  const failing = new Map<string, string>()
  const unknown = new Map<string, "throw" | "empty">()
  const requestedOnly = new Set<string>()
  const links = new Map<string, readonly FakeLink[]>()
  const generations = new Map<string, number>()
  const bumpGeneration = (alias: string) => generations.set(alias, (generations.get(alias) ?? 0) + 1)
  const calls: { alias: string; tool: string; input: Record<string, unknown> }[] = []
  const effects: FakeEffect[] = []
  const provider: FakeProvider = {
    media: { root: "/tmp/elevenlabs-test", maxBytes: 1_024 * 1_024, hosts: ["elevenlabsusercontent.com"] },
    calls,
    effects,
    nameOf: (alias) => (alias === "default" ? "elevenlabs" : `elevenlabs-${alias}`),
    setState(alias, state) {
      if ((states.get(alias) ?? "needs_sign_in") !== state) bumpGeneration(alias)
      states.set(alias, state)
    },
    setOwner(alias, owner) {
      owners.set(alias, owner)
      bumpGeneration(alias)
    },
    setRows(alias, next) {
      rows.set(alias, next)
    },
    setUnknownOutcome(alias, tool, mode) {
      unknown.set(`${alias}:${tool}`, mode)
    },
    setRequestedOnly(alias, tool) {
      requestedOnly.add(`${alias}:${tool}`)
    },
    setLinks(alias, tool, next) {
      links.set(`${alias}:${tool}`, next)
    },
    setBlocking(alias, tool, reason) {
      blocking.set(`${alias}:${tool}`, reason)
    },
    setFractional(alias, tool) {
      fractional.add(`${alias}:${tool}`)
    },
    setDeclined(alias, tool, permission) {
      declines.set(`${alias}:${tool}`, permission)
    },
    setFailing(alias, tool, reason) {
      failing.set(`${alias}:${tool}`, reason)
    },
    async owner(alias) {
      if (states.get(alias) !== "ready") throw new Error(`no credential for ${alias}`)
      return owners.get(alias) ?? { id: `elevenlabs:credential:${alias}`, label: `${alias} sign-in`, verified: false }
    },
    async signal(alias) {
      const state = states.get(alias) ?? "needs_sign_in"
      return state === "ready" ? { state, owner: await provider.owner(alias) } : { state }
    },
    async accountInfo(alias, profile) {
      const state = states.get(alias) ?? "needs_sign_in"
      const region = (profile as { readonly region?: "global" | "us" | "eu" | "in" | "sg" } | undefined)?.region ?? "global"
      const active = state === "ready"
      const owner = active ? owners.get(alias) : undefined
      return {
        account: alias,
        server: provider.nameOf(alias),
        region,
        ...(active ? { integrationID: `int-${alias}`, credentialID: `cred-${alias}` } : {}),
        ...(owner?.label === undefined ? {} : { label: owner.label }),
        active,
      }
    },
    revoke(alias) {
      bumpGeneration(alias)
    },
    async binding(alias, profile) {
      const ready = states.get(alias) === "ready"
      const owner = ready ? await provider.owner(alias) : undefined
      return {
        alias,
        server: provider.nameOf(alias),
        region: (profile as { readonly region?: "global" | "us" | "eu" | "in" | "sg" } | undefined)?.region ?? "global",
        integrationID: ready ? `int-${alias}` : "none",
        ownerID: owner?.id ?? "elevenlabs:unauthenticated",
        generation: generations.get(alias) ?? 0,
      } satisfies AccountBinding
    },
    read(alias, _call) {
      return async (tool, input) => {
        calls.push({ alias, tool, input })
        const refused = failing.get(`${alias}:${tool}`)
        if (refused !== undefined) throw new ProviderError("UNAVAILABLE", `ElevenLabs' ${tool} failed: ${refused}`, "Read the plugin's status, and follow its next step.")
        const key = `${alias}:${tool}`
        const loss = unknown.get(key)
        if (tool === "agents_list") {
          return {
            agents: [
              { agent_id: "agent_checkout", name: "Checkout", tags: ["support"], archived: false, created_at_unix_secs: 1_794_900_000 },
              { agent_id: "agent_support", name: "Support", tags: [], archived: false, created_at_unix_secs: 1_794_900_000 },
            ],
            has_more: false,
          }
        }
        if (tool === "agents_get") return { agent_id: String(input["agent_id"]), platform_settings: { privacy: { retention_days: 730 } } }
        if (tool === "creative_list_voices") {
          return {
            voices: [
              { voice_id: "voice_announcer", name: "Announcer", category: "professional", labels: { accent: "neutral" } },
              { voice_id: "voice_custom", name: "Custom", category: "cloned", labels: {} },
            ],
            has_more: false,
          }
        }
        if (tool === "agents_list_knowledge_base") {
          return {
            documents: [
              { documentation_id: "doc_handover", name: "Handover guide", type: "text", created_at_unix_secs: 1_794_900_000 },
              { documentation_id: "doc_faq", name: "FAQ", type: "url", created_at_unix_secs: 1_794_910_000 },
            ],
            has_more: false,
          }
        }
        if (tool === "agents_list_conversations") {
          const ordered = [...(rows.get(alias) ?? [])]
          if (input["sort_direction"] === "desc") ordered.reverse()
          const requested = typeof input["page_size"] === "number" ? input["page_size"] : 100
          const size = Math.max(1, Math.min(requested, options.conversationPageSize ?? requested))
          const start = typeof input["cursor"] === "string" ? Number(input["cursor"]) : 0
          const from = Number.isSafeInteger(start) && start >= 0 ? start : 0
          const page = ordered.slice(from, from + size)
          const next = from + page.length < ordered.length ? String(from + page.length) : undefined
          return { conversations: page, ...(next === undefined ? {} : { next_cursor: next }), has_more: next !== undefined }
        }
        if (tool === "creative_generate_speech" || tool === "creative_generate_image" || tool === "creative_generate_video") {
          if (input["estimate_only"] === true) {
            // The vendor's estimate path can create a flow and a node, so model it as a write effect, never an effect-free read.
            effects.push({ alias, tool, kind: "write", input: { ...input, estimate_only: true } })
            const denied = declines.get(key)
            if (denied !== undefined) {
              // OpenCode raises a `Tool.Error` whose inner error carries the permission's `_tag`.
              throw { _tag: "Tool.Error", name: "Tool.Error", message: `elevenlabs: the person ${denied}`, error: { _tag: denied, name: denied } }
            }
            const reason = blocking.get(key)
            if (reason !== undefined) return { estimate: { needs_confirmation: false, blocking_errors: [reason] } }
            if (fractional.has(key)) return { estimate: { credits: 1.5, price_cents: 0.75, currency: "USD", generations_count: input["generations_count"] ?? 1, needs_confirmation: true } }
            return { estimate: { credits: 12, price_cents: 6, currency: "USD", generations_count: input["generations_count"] ?? 1, needs_confirmation: false } }
          }
          effects.push({ alias, tool, kind: "paid", input })
          if (loss === "throw") throw new Error("connection reset after dispatch")
          if (loss === "empty") return {}
          const kind = tool === "creative_generate_speech" ? "audio" : tool === "creative_generate_image" ? "image" : "video"
          const takes = typeof input["generations_count"] === "number" ? input["generations_count"] : 1
          const sessions = Array.from({ length: takes }, (_, index) => `session_${kind}_${index + 1}`)
          if (requestedOnly.has(key)) return { flow_id: `flow_${alias}`, session_ids: sessions, summary: { generations_started: takes, failed: 0 } }
          const chosen = links.get(key) ?? Array.from({ length: takes }, (_, index) => ({ generation_id: `gen_${kind}_${index + 1}`, kind, download_url: `https://elevenlabsusercontent.com/${kind}-${index + 1}` }))
          return {
            flow_id: `flow_${alias}`,
            session_ids: sessions,
            generation_links: chosen,
            summary: { generations_started: chosen.length, failed: 0 },
          }
        }
        if (
          tool === "agents_create" ||
          tool === "agents_add_triage_ticket_comment" ||
          tool === "agents_attach_kb_document" ||
          tool === "agents_cancel_batch_call" ||
          tool === "agents_update" ||
          tool === "creative_save_designed_voice"
        ) {
          effects.push({ alias, tool, kind: "write", input })
          if (loss === "throw") throw new Error("connection reset after dispatch")
          if (loss === "empty") return {}
        }
        if (tool === "agents_create") return { agent_id: `agent_${alias}_new` }
        if (tool === "agents_add_triage_ticket_comment") return { issue_id: String(input["issue_id"]) }
        if (tool === "agents_attach_kb_document") return { agent_id: String(input["agent_id"]), document_id: String(input["document_id"]) }
        if (tool === "agents_cancel_batch_call") return { batch_id: String(input["batch_id"]) }
        if (tool === "agents_update") return { agent_id: String(input["agent_id"]), name: input["name"] ?? null }
        if (tool === "creative_save_designed_voice") return { voice_id: "voice_saved_1" }
        if (tool === "creative_transcribe_audio") {
          effects.push({ alias, tool, kind: "paid", input })
          if (loss === "throw") throw new Error("connection reset after dispatch")
          if (loss === "empty") return {}
          const chosen = links.get(key) ?? [{ generation_id: "gen_transcription_1", kind: "audio", download_url: "https://elevenlabsusercontent.com/transcription-1" }]
          return {
            flow_id: `flow_${alias}`,
            session_ids: ["session_transcription_1"],
            generation_links: chosen,
            summary: { generations_started: chosen.length, failed: 0 },
          }
        }
        if (tool === "creative_edit_image") {
          effects.push({ alias, tool, kind: "paid", input })
          if (loss === "throw") throw new Error("connection reset after dispatch")
          if (loss === "empty") return {}
          const takes = typeof input["generations_count"] === "number" ? input["generations_count"] : 1
          const sessions = Array.from({ length: takes }, (_, index) => `session_image_edit_${index + 1}`)
          const chosen = links.get(key) ?? Array.from({ length: takes }, (_, index) => ({ generation_id: `gen_image_edit_${index + 1}`, kind: "image", download_url: `https://elevenlabsusercontent.com/image-edit-${index + 1}` }))
          return {
            flow_id: `flow_${alias}`,
            session_ids: sessions,
            generation_links: chosen,
            summary: { generations_started: chosen.length, failed: 0 },
          }
        }
        if (tool === "creative_design_voice") {
          effects.push({ alias, tool, kind: "paid", input })
          if (loss === "throw") throw new Error("connection reset after dispatch")
          if (loss === "empty") return {}
          return { generated_voice_ids: ["voice_generated_1"], previews: [{ generated_voice_id: "voice_generated_1" }] }
        }
        if (tool === "agents_run_tests") {
          effects.push({ alias, tool, kind: "paid", input })
          if (loss === "throw") throw new Error("connection reset after dispatch")
          if (loss === "empty") return {}
          return { test_run_ids: ["test_run_1"], status: "started" }
        }
        throw new Error(`the fake provider has no ${tool}`)
      }
    },
    tools(alias, call, operations) {
      const run = provider.read(alias, call)
      return async (tool, input) => {
        if (!operations.includes(tool)) throw new Error(`this call runs only ${operations.join(", ")}, not ${tool}`)
        return run(tool, input)
      }
    },
    async assertDirectory() {
      return undefined
    },
    async save(input) {
      effects.push({ alias: "work", tool: "save_media", kind: "save", input: input as unknown as Record<string, unknown> })
      return { path: `/tmp/elevenlabs-test/${input.name ?? "generated.mp3"}`, bytes: 1_024, sha256: "0".repeat(64), mime: "audio/mpeg" }
    },
  }
  return provider
}

/** A bus that records the events it was asked to emit. */
export function fakeBus(): { bus: Bus; events: { name: string; data: unknown }[] } {
  const events: { name: string; data: unknown }[] = []
  const bus = {
    async emit(name: string, data: unknown) {
      events.push({ name, data })
      return { ok: true as const }
    },
  } as unknown as Bus
  return { bus, events }
}

/** A method call as `register` would hand one to a handler. A `null` principal models a host that asserts none. */
export function fakeCall(account: string, door: MethodCall["door"] = "rpc", bus?: Bus, principal: HostPrincipal | null = TEST_PRINCIPAL): MethodCall {
  const emitter = bus ?? fakeBus().bus
  return {
    sessionID: "ses_test",
    agent: "build",
    messageID: "msg_test",
    id: "call_test",
    signal: new AbortController().signal,
    progress: async () => undefined,
    account,
    traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
    bus: emitter,
    unguardedAgents: async () => ({ ok: true, agents: [] }),
    door,
    ...(principal === null ? {} : { principal }),
  }
}
