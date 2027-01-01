/**
 * The programmatic ElevenLabs synthetic provider fixture for plugin-contract conformance.
 *
 * The fixture is built with the public `syntheticProviderFixture(...)` surface. Its mutable state models two synthetic
 * accounts, `work` and `personal`: conversations, agents, voices, knowledge documents, tickets, batch calls,
 * generations with their session and link ids and credit accounting, designed and saved voices, test runs, attachment
 * records, saved-file download records and the per-tool records of the ordinary raw mutations. The adapter validates
 * the exact server/account pair and the exact vendor arguments before dispatch, preserves caller values, mutates the
 * supplied state and records one exact effect only when the call changed its target. Expected effects are written
 * independently of the adapter and cover all fourteen action commits and all 142 mutating raw MCP tools. The dynamic
 * host-local account methods (`accounts_add`, `accounts_remove`) have exact inputs but no invented provider effect:
 * their host storage, server transforms and sibling identities are verified separately against the real host.
 *
 * Pinned contract v0.8.3 has fixture controls only from newer releases; `createFixture` accepts the newer `options`
 * and `mcpStatus` controls opt-in and passes them to the caller's factory, while the pinned factory ignores them. The
 * generic v0.8.3 host worker is not invoked here, because its mock MCP backend is not bridged to a plugin's own
 * provider calls and it cannot observe local files or host-local dynamic account storage. The direct adapter and
 * packed host suites exercise the real plugin callbacks, permission asks, replay, files, accounts and cursors.
 */
import { createHash } from "node:crypto"
import { accountName } from "@we-the-rebel-alliance/plugin-contract/accounts"
import {
  type SyntheticAsk,
  type SyntheticAskDecision,
  type SyntheticEffectInput,
  type SyntheticExpectedEffect,
  type SyntheticFetchRequest,
  type SyntheticFetchResponse,
  type SyntheticMcpCall,
  type SyntheticMcpTool,
  type SyntheticProviderContext,
  type SyntheticProviderFixture,
  type SyntheticProviderFixtureSpec,
  syntheticProviderFixture,
} from "@we-the-rebel-alliance/plugin-contract/conformance"
import { manifest } from "../../src/manifest.ts"

/** Deterministic clock used by the fixture host reads and the fixed conversation rows. */
export const ELEVENLABS_FIXTURE_NOW = Date.parse("2026-11-20T12:00:00.000Z")
/** The two synthetic aliases every fixture path uses. */
export const ELEVENLABS_FIXTURE_ALIASES = ["work", "personal"] as const
type Alias = (typeof ELEVENLABS_FIXTURE_ALIASES)[number]

/** Clearly synthetic bearer credentials, one per alias. */
export const ELEVENLABS_FIXTURE_CREDENTIALS = {
  work: "synthetic-elevenlabs-work",
  personal: "synthetic-elevenlabs-personal",
} as const

/** The fixture's one generated-file download, served from a local response in tests and never fetched over a network. */
export const ELEVENLABS_SAVE_MEDIA_URL = "https://elevenlabsusercontent.com/fixture.mp3"
export const ELEVENLABS_SAVE_MEDIA_CONTENT = "ID3fixture"
export const ELEVENLABS_SAVE_MEDIA_BYTES = Buffer.byteLength(ELEVENLABS_SAVE_MEDIA_CONTENT, "utf8")
export const ELEVENLABS_SAVE_MEDIA_SHA256 = createHash("sha256").update(ELEVENLABS_SAVE_MEDIA_CONTENT, "utf8").digest("hex")
export const ELEVENLABS_SAVE_MEDIA_NAME = "fixture.mp3"

/** Synthetic credits charged per take or test run; integer credits, never real money. */
export const ELEVENLABS_CREDITS = {
  speech: 12,
  image: 8,
  video: 25,
  transcription: 5,
  imageEdit: 10,
  voiceDesign: 3,
  agentTest: 1,
} as const

/** One OpenCode 2.6.7 MCP status shape, compatible with newer-kit `mcpStatus` controls. */
export type ElevenLabsMcpStatus =
  | { readonly status: "connected" }
  | { readonly status: "pending" }
  | { readonly status: "disabled" }
  | { readonly status: "failed"; readonly error: string }
  | { readonly status: "needs_auth"; readonly error: string }

/** Newer-kit opt-in fixture controls kept compatible with the pinned factory. */
export interface ElevenLabsFixtureControls {
  /** Plugin-specific non-secret options; authority and execution fields stay refused. */
  readonly options?: Readonly<Record<string, unknown>> | undefined
  /** Controlled MCP server status per configured server name. */
  readonly mcpStatus?: Readonly<Record<string, ElevenLabsMcpStatus>> | undefined
}

export type ElevenLabsFixtureFactory = (spec: SyntheticProviderFixtureSpec) => SyntheticProviderFixture

export interface FixtureConversationRow {
  readonly conversation_id: string
  readonly start_time_unix_secs: number
  readonly agent_id: string
  readonly agent_name: string
  readonly status: string
  readonly call_successful: string
  readonly direction: string
}

export interface FixtureAgent {
  readonly agent_id: string
  readonly name: string
  readonly tags: readonly string[]
  readonly archived: boolean
  readonly branch_id: string
  readonly documents: readonly string[]
  readonly created_at_unix_secs: number
  readonly prompt?: string | undefined
  readonly language?: string | undefined
  readonly first_message?: string | undefined
  readonly voice_id?: string | undefined
}

export interface FixtureVoice {
  readonly voice_id: string
  readonly name: string
  readonly category: string
  readonly labels: Readonly<Record<string, string>>
}

export interface FixtureDocument {
  readonly documentation_id: string
  readonly name: string
  readonly type: string
  readonly created_at_unix_secs: number
}

export interface FixtureGenerationLink {
  readonly generation_id: string
  readonly kind: "audio" | "image" | "video" | "text"
  readonly download_url: string
}

export interface FixtureGeneration {
  readonly flow_id: string
  readonly tool: string
  readonly kind: "speech" | "image" | "video" | "transcription" | "image-edit"
  readonly model: string
  readonly prompt?: string | undefined
  readonly voice?: string | undefined
  readonly takes: number
  readonly credits: number
  readonly session_ids: readonly string[]
  readonly links: readonly FixtureGenerationLink[]
}

export interface FixtureGeneratedVoice {
  readonly generated_voice_id: string
  readonly voice_description: string
  readonly text: string
  readonly language: string
  readonly model?: string | undefined
  readonly credits: number
  readonly previews: readonly { readonly generated_voice_id: string }[]
}

export interface FixtureSavedVoice {
  readonly voice_id: string
  readonly generated_voice_id: string
  readonly name: string
  readonly description: string
  readonly credits: number
}

export interface FixtureTestRun {
  readonly run_id: string
  readonly agent_id: string
  readonly tests: readonly string[]
  readonly credits: number
}

export interface FixtureAttachment {
  readonly agent_id: string
  readonly branch_id: string
  readonly document_id: string
  readonly name?: string | undefined
}

export interface FixtureDownload {
  readonly url: string
  readonly name: string
  readonly bytes: number
  readonly sha256: string
  readonly mime: string
}

export type FixtureResource = Readonly<Record<string, unknown>>

export interface FixtureAccountState {
  readonly conversations: readonly FixtureConversationRow[]
  readonly agents: Readonly<Record<string, FixtureAgent>>
  readonly voices: readonly FixtureVoice[]
  readonly documents: readonly FixtureDocument[]
  readonly tickets: Readonly<Record<string, { readonly issue_id: string; readonly comments: readonly string[] }>>
  readonly batches: Readonly<Record<string, { readonly batch_id: string; readonly status: string }>>
  readonly generations: Readonly<Record<string, FixtureGeneration>>
  readonly generatedVoices: Readonly<Record<string, FixtureGeneratedVoice>>
  readonly savedVoices: Readonly<Record<string, FixtureSavedVoice>>
  readonly testRuns: Readonly<Record<string, FixtureTestRun>>
  readonly attachments: Readonly<Record<string, FixtureAttachment>>
  readonly downloads: Readonly<Record<string, FixtureDownload>>
  readonly resources: Readonly<Record<string, Readonly<Record<string, FixtureResource>>>>
}

export interface FixtureState {
  readonly accounts: Readonly<Record<Alias, FixtureAccountState>>
}

const MCP_CLASS_LISTS = {
  read: [
    "account_get_usage", "agents_calculate_llm_usage", "agents_count_conversations", "agents_get",
    "agents_get_alert", "agents_get_batch_call", "agents_get_branch", "agents_get_branches_commit_status",
    "agents_get_config_summary", "agents_get_connection_dependents", "agents_get_conversation", "agents_get_conversation_audio_url",
    "agents_get_conversation_summary", "agents_get_draft", "agents_get_insights_report", "agents_get_kb_dependents",
    "agents_get_kb_document", "agents_get_kb_rag_indexes", "agents_get_knowledge_size", "agents_get_latest_bi_report",
    "agents_get_link", "agents_get_mcp_server", "agents_get_memory", "agents_get_merge_conflicts",
    "agents_get_merge_proposal", "agents_get_overview_dashboard", "agents_get_phone_number", "agents_get_procedure",
    "agents_get_procedure_draft", "agents_get_pronunciation_dictionary", "agents_get_rebase_conflicts", "agents_get_settings",
    "agents_get_structured_procedure_schema", "agents_get_subagent_dependents", "agents_get_summaries", "agents_get_test",
    "agents_get_test_result", "agents_get_test_result_summary", "agents_get_test_run", "agents_get_test_run_failures",
    "agents_get_test_run_summary", "agents_get_tool", "agents_get_tool_dependents", "agents_get_tool_executions",
    "agents_get_topics", "agents_get_topics_summary", "agents_get_triage_ticket", "agents_get_triage_ticket_assignable_users",
    "agents_get_usage_limits", "agents_get_version", "agents_get_whatsapp_account", "agents_get_widget",
    "agents_list", "agents_list_alerts", "agents_list_batch_calls", "agents_list_branches",
    "agents_list_channels", "agents_list_conversations", "agents_list_deployments", "agents_list_knowledge_base",
    "agents_list_llms", "agents_list_mcp_server_tools", "agents_list_mcp_servers", "agents_list_memories",
    "agents_list_merge_proposals", "agents_list_phone_numbers", "agents_list_procedures", "agents_list_pronunciation_dictionaries",
    "agents_list_secrets", "agents_list_test_runs", "agents_list_tests", "agents_list_tools",
    "agents_list_triage_tickets", "agents_list_trigger_connections", "agents_list_webhooks", "agents_list_whatsapp_accounts",
    "agents_merge_branch_preview", "agents_query_analytics", "agents_query_knowledge_base_rag", "agents_query_workspace_conversations",
    "agents_read_string_field", "agents_rebase_branch_preview", "agents_search_conversation_messages", "agents_search_knowledge_base",
    "agents_search_procedures", "agents_semantic_search_conversation_messages", "agents_suggest_merge_proposal_reviewers", "creative_get_available_assets",
    "creative_get_brand_kit", "creative_get_flow", "creative_get_flow_node", "creative_get_flow_node_types",
    "creative_get_flow_run_status", "creative_get_generations", "creative_get_guide", "creative_get_model_guide",
    "creative_get_model_schema", "creative_get_view_state", "creative_get_voice_design_previews", "creative_list_brand_kits",
    "creative_list_flows", "creative_list_voices", "creative_show_flow_results",
  ],
  write: [
    "agents_add_pronunciation_dictionary_rules", "agents_add_workflow_node", "agents_attach_kb_document", "agents_attach_test",
    "agents_attach_tool", "agents_bulk_move_knowledge_base", "agents_cancel_batch_call", "agents_compute_kb_rag_index",
    "agents_connect_workflow_nodes", "agents_create", "agents_create_branch", "agents_create_code_tool",
    "agents_create_draft", "agents_create_kb_crawl", "agents_create_kb_folder", "agents_create_kb_text",
    "agents_create_kb_url", "agents_create_manual_triage_ticket", "agents_create_mcp_server", "agents_create_procedure",
    "agents_create_pronunciation_dictionary", "agents_create_secret", "agents_create_simulation_test", "agents_create_test",
    "agents_create_test_folder", "agents_create_tool", "agents_create_triage_ticket", "agents_detach_kb_document",
    "agents_detach_test", "agents_detach_tool", "agents_duplicate", "agents_duplicate_test",
    "agents_generate", "agents_generate_test_from_conversation", "agents_move_tests", "agents_resolve_conversation",
    "agents_run_attached_tests", "agents_run_tests", "agents_update_draft", "agents_update_procedure_draft",
    "agents_update_procedure_visibility", "agents_update_test", "agents_update_workflow_edge", "agents_update_workflow_node",
    "creative_add_brand_kit_item", "creative_add_flow_asset_node", "creative_add_flow_node", "creative_attach_reference_file",
    "creative_connect_flow_nodes", "creative_create_asset_upload", "creative_create_brand_kit", "creative_create_brand_kit_from_website",
    "creative_create_flow", "creative_design_voice", "creative_disconnect_flow_nodes", "creative_duplicate_flow_nodes",
    "creative_edit_image", "creative_execute_sandbox", "creative_finalize_asset_upload", "creative_generate_image",
    "creative_generate_in_flow", "creative_generate_speech", "creative_generate_video", "creative_get_sandbox_run",
    "creative_run_flow_nodes", "creative_save_designed_voice", "creative_save_view_state", "creative_transcribe_audio",
    "creative_update_brand_kit", "creative_update_brand_kit_item", "creative_update_flow_nodes", "creative_update_node",
    "creative_upload_flow_reference", "get_more_tools",
  ],
  send: [
    "agents_add_triage_ticket_comment", "agents_add_triage_ticket_turn_comment", "agents_append_to_string_field", "agents_comment_on_merge_proposal",
    "agents_create_deployment", "agents_create_merge_proposal", "agents_create_phone_number", "agents_disable_built_in_tool",
    "agents_edit_string_field", "agents_merge_branch", "agents_merge_merge_proposal", "agents_outbound_call",
    "agents_publish_draft", "agents_rebase_branch", "agents_request_merge_proposal_review", "agents_retry_batch_call",
    "agents_review_merge_proposal", "agents_submit_batch_call", "agents_update", "agents_update_agent_behavior",
    "agents_update_analysis", "agents_update_branch", "agents_update_client_overrides", "agents_update_code_tool",
    "agents_update_conversation", "agents_update_end_call_tool", "agents_update_guardrails", "agents_update_kb_document",
    "agents_update_keypad_tone_tool", "agents_update_language_detection_tool", "agents_update_language_presets", "agents_update_mcp_server",
    "agents_update_merge_proposal", "agents_update_operations", "agents_update_phone_number", "agents_update_prompt_settings",
    "agents_update_secret", "agents_update_settings", "agents_update_skip_turn_tool", "agents_update_speech_recognition",
    "agents_update_subagents", "agents_update_tool", "agents_update_transfer_to_agent_tool", "agents_update_transfer_to_number_tool",
    "agents_update_triage_ticket", "agents_update_turn_taking", "agents_update_voice", "agents_update_voicemail_detection_tool",
    "agents_update_whatsapp_account", "agents_update_widget", "agents_update_workflow",
  ],
  delete: [
    "agents_bulk_delete_knowledge_base", "agents_delete", "agents_delete_draft", "agents_delete_kb_document",
    "agents_delete_mcp_server", "agents_delete_phone_number", "agents_delete_procedure", "agents_delete_procedure_draft",
    "agents_delete_test", "agents_delete_tool", "agents_delete_triage_ticket", "agents_delete_workflow_element",
    "agents_remove_pronunciation_dictionary_rules", "creative_delete_brand_kit", "creative_delete_brand_kit_item", "creative_delete_flow_nodes",
  ],
  export: [
    "agents_get_signed_url",
  ],
} as const

export const ELEVENLABS_MCP_CLASSES: Readonly<Record<string, "read" | "write" | "send" | "delete" | "export">> = Object.fromEntries(
  Object.entries(MCP_CLASS_LISTS).flatMap(([kind, names]) => names.map((name) => [name, kind as "read" | "write" | "send" | "delete" | "export"])),
)

/** Every declared raw MCP tool name, derived from the independent class table. */
export const ELEVENLABS_MCP_TOOL_NAMES = Object.keys(ELEVENLABS_MCP_CLASSES).sort()

/** Every mutating raw MCP tool name, derived from the independent class table. */
export const ELEVENLABS_MUTATING_MCP_TOOLS = Object.keys(ELEVENLABS_MCP_CLASSES)
  .filter((name) => ELEVENLABS_MCP_CLASSES[name] !== "read")
  .sort()

const ACTION_TOOL_BY_ID: Readonly<Record<string, string>> = {
  "elevenlabs.media.save": "save_media",
  "elevenlabs.speech-generate": "creative_generate_speech",
  "elevenlabs.image-generate": "creative_generate_image",
  "elevenlabs.video-generate": "creative_generate_video",
  "elevenlabs.agent-create": "agents_create",
  "elevenlabs.ticket-comment": "agents_add_triage_ticket_comment",
  "elevenlabs.kb-attach": "agents_attach_kb_document",
  "elevenlabs.batch-call-cancel": "agents_cancel_batch_call",
  "elevenlabs.agent-update": "agents_update",
  "elevenlabs.transcribe": "creative_transcribe_audio",
  "elevenlabs.image-edit": "creative_edit_image",
  "elevenlabs.voice-design": "creative_design_voice",
  "elevenlabs.voice-save": "creative_save_designed_voice",
  "elevenlabs.agent-test-run": "agents_run_tests",
}

const ACTION_BACKED_TOOLS = new Set(Object.values(ACTION_TOOL_BY_ID).filter((tool) => tool !== "save_media"))

/** Exact action inputs a person would enter, keyed by action id. */
export const ELEVENLABS_ACTION_INPUTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  "elevenlabs.media.save": { url: ELEVENLABS_SAVE_MEDIA_URL, name: "fixture" },
  "elevenlabs.speech-generate": { prompt: "The queue migration is complete.", voice_id: "voice_announcer", generations_count: 2 },
  "elevenlabs.image-generate": { prompt: "A hand-drawn diagram of three queues merging into one.", model_id: "gpt-image-2", generations_count: 1 },
  "elevenlabs.video-generate": { prompt: "A slow pan across an empty control room at night.", model_id: "bytedance-seedance-v2.5" },
  "elevenlabs.agent-create": {
    prompt: "Answer questions about the queue migration and hand off anything else.",
    name: "Migration desk",
    first_message: "Hello, how can I help with the migration?",
    language: "en",
    voice_id: "voice_custom",
    tags: ["migration", "support"],
  },
  "elevenlabs.ticket-comment": { issue_id: "ticket_1", comment: "The caller could not hear the agent after the second transfer." },
  "elevenlabs.kb-attach": { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Handover guide" },
  "elevenlabs.batch-call-cancel": { batch_id: "batch_1" },
  "elevenlabs.agent-update": { agent_id: "agent_1", name: "Support triage v2", tags: ["support"] },
  "elevenlabs.transcribe": { model_id: "scribe_v3" },
  "elevenlabs.image-edit": { prompt: "Remove the background and warm the product photo.", model_id: "gpt-image-2", generations_count: 2 },
  "elevenlabs.voice-design": {
    voice_description: "A calm, low narrator voice with a slow pace and a warm tone.",
    text: "Welcome to Acme support.",
    language: "en",
  },
  "elevenlabs.voice-save": { generated_voice_id: "voice_generated_1", name: "Narrator calm", description: "A calm, low narrator voice." },
  "elevenlabs.agent-test-run": { agent_id: "agent_1", test_ids: ["test_1", "test_2"] },
}

/** The one vendor tool request each action commit sends, with the plugin's defaults made explicit. */
export const ELEVENLABS_ACTION_VENDOR_ARGUMENTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  "elevenlabs.speech-generate": { prompt: "The queue migration is complete.", model_id: "eleven_v4", generations_count: 2, voice_id: "voice_announcer" },
  "elevenlabs.image-generate": { prompt: "A hand-drawn diagram of three queues merging into one.", model_id: "gpt-image-2", generations_count: 1 },
  "elevenlabs.video-generate": { prompt: "A slow pan across an empty control room at night.", model_id: "bytedance-seedance-v2.5", generations_count: 1 },
  "elevenlabs.agent-create": {
    prompt: "Answer questions about the queue migration and hand off anything else.",
    language: "en",
    name: "Migration desk",
    first_message: "Hello, how can I help with the migration?",
    voice_id: "voice_custom",
    tags: ["migration", "support"],
  },
  "elevenlabs.ticket-comment": { issue_id: "ticket_1", body: { comment: "The caller could not hear the agent after the second transfer." } },
  "elevenlabs.kb-attach": { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Handover guide" },
  "elevenlabs.batch-call-cancel": { batch_id: "batch_1" },
  "elevenlabs.agent-update": { agent_id: "agent_1", name: "Support triage v2", tags: ["support"] },
  "elevenlabs.transcribe": { model_id: "scribe_v3" },
  "elevenlabs.image-edit": { prompt: "Remove the background and warm the product photo.", model_id: "gpt-image-2", generations_count: 2 },
  "elevenlabs.voice-design": {
    voice_description: "A calm, low narrator voice with a slow pace and a warm tone.",
    text: "Welcome to Acme support.",
    language: "en",
  },
  "elevenlabs.voice-save": { generated_voice_id: "voice_generated_1", name: "Narrator calm", description: "A calm, low narrator voice." },
  "elevenlabs.agent-test-run": { agent_id: "agent_1", body: { tests: [{ test_id: "test_1" }, { test_id: "test_2" }] } },
}

/** Exact arguments for every mutating raw MCP tool except the thirteen action-backed ones. */
const RAW_GENERIC_ARGUMENTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  agents_add_pronunciation_dictionary_rules: {"pronunciation_dictionary_id":"dictionary_1","rules":[{"word":"fixture","replacement":"synthetic"}]},
  agents_add_triage_ticket_turn_comment: {"issue_id":"ticket_2","body":{"comment":"Synthetic turn comment"}},
  agents_add_workflow_node: {"agent_id":"agent_1","workflow_id":"workflow_1","type":"fixture_node","position":{"x":1,"y":2}},
  agents_append_to_string_field: {"agent_id":"agent_1","path":"prompt","text":"Synthetic append"},
  agents_attach_test: {"agent_id":"agent_1","test_id":"test_2"},
  agents_attach_tool: {"agent_id":"agent_1","tool_id":"tool_2"},
  agents_bulk_delete_knowledge_base: {"document_ids":["doc_faq"]},
  agents_bulk_move_knowledge_base: {"document_ids":["doc_faq"],"folder_id":"folder_1"},
  agents_comment_on_merge_proposal: {"merge_proposal_id":"merge_1","body":{"comment":"Synthetic merge comment"}},
  agents_compute_kb_rag_index: {"agent_id":"agent_1","document_id":"doc_faq"},
  agents_connect_workflow_nodes: {"agent_id":"agent_1","workflow_id":"workflow_1","source_node_id":"node_1","target_node_id":"node_2"},
  agents_create_branch: {"agent_id":"agent_1","name":"Fixture branch"},
  agents_create_code_tool: {"agent_id":"agent_1","name":"Fixture code tool","description":"Synthetic code tool","code":"return 1"},
  agents_create_deployment: {"agent_id":"agent_1","branch_id":"main"},
  agents_create_draft: {"agent_id":"agent_1","name":"Fixture draft"},
  agents_create_kb_crawl: {"agent_id":"agent_1","url":"https://example.test/fixture","name":"Fixture crawl"},
  agents_create_kb_folder: {"name":"Fixture folder"},
  agents_create_kb_text: {"agent_id":"agent_1","name":"Fixture text","text":"Synthetic knowledge text"},
  agents_create_kb_url: {"agent_id":"agent_1","url":"https://example.test/fixture.pdf","name":"Fixture URL"},
  agents_create_manual_triage_ticket: {"title":"Fixture ticket","description":"Synthetic ticket"},
  agents_create_mcp_server: {"name":"Fixture server","url":"https://mcp.example.test"},
  agents_create_merge_proposal: {"agent_id":"agent_1","source_branch_id":"fixture_branch","target_branch_id":"main"},
  agents_create_phone_number: {"phone_number":"+15550100","label":"Fixture number"},
  agents_create_procedure: {"agent_id":"agent_1","name":"Fixture procedure"},
  agents_create_pronunciation_dictionary: {"name":"Fixture dictionary","language":"en"},
  agents_create_secret: {"name":"FIXTURE_SECRET","value":"synthetic-fixture-value"},
  agents_create_simulation_test: {"agent_id":"agent_1","name":"Fixture simulation test"},
  agents_create_test: {"agent_id":"agent_1","name":"Fixture test"},
  agents_create_test_folder: {"name":"Fixture test folder"},
  agents_create_tool: {"agent_id":"agent_1","name":"Fixture tool","description":"Synthetic tool"},
  agents_create_triage_ticket: {"title":"Fixture triage ticket"},
  agents_delete: {"agent_id":"agent_2"},
  agents_delete_draft: {"agent_id":"agent_1","draft_id":"draft_1"},
  agents_delete_kb_document: {"agent_id":"agent_1","document_id":"doc_faq"},
  agents_delete_mcp_server: {"mcp_server_id":"mcp_server_1"},
  agents_delete_phone_number: {"phone_number_id":"phone_number_1"},
  agents_delete_procedure: {"agent_id":"agent_1","procedure_id":"procedure_1"},
  agents_delete_procedure_draft: {"agent_id":"agent_1","procedure_id":"procedure_1"},
  agents_delete_test: {"test_id":"test_1"},
  agents_delete_tool: {"agent_id":"agent_1","tool_id":"tool_1"},
  agents_delete_triage_ticket: {"issue_id":"ticket_2"},
  agents_delete_workflow_element: {"agent_id":"agent_1","workflow_id":"workflow_1","element_id":"node_1"},
  agents_detach_kb_document: {"agent_id":"agent_1","document_id":"doc_faq"},
  agents_detach_test: {"agent_id":"agent_1","test_id":"test_1"},
  agents_detach_tool: {"agent_id":"agent_1","tool_id":"tool_1"},
  agents_disable_built_in_tool: {"agent_id":"agent_1","tool_name":"fixture_tool"},
  agents_duplicate: {"agent_id":"agent_1","name":"Fixture duplicate"},
  agents_duplicate_test: {"test_id":"test_1","name":"Fixture test copy"},
  agents_edit_string_field: {"agent_id":"agent_1","path":"prompt","old_text":"Fixture","new_text":"Synthetic"},
  agents_generate: {"prompt":"Generate a fixture agent","name":"Fixture generated"},
  agents_generate_test_from_conversation: {"conversation_id":"conv_work_1","name":"Fixture generated test"},
  agents_get_signed_url: {"conversation_id":"conv_work_1"},
  agents_merge_branch: {"agent_id":"agent_1","branch_id":"fixture_branch"},
  agents_merge_merge_proposal: {"merge_proposal_id":"merge_1"},
  agents_move_tests: {"test_ids":["test_1"],"folder_id":"test_folder_1"},
  agents_outbound_call: {"agent_id":"agent_1","to_number":"+15550100","prompt":"Synthetic outbound call"},
  agents_publish_draft: {"agent_id":"agent_1","draft_id":"draft_1"},
  agents_rebase_branch: {"agent_id":"agent_1","branch_id":"fixture_branch"},
  agents_remove_pronunciation_dictionary_rules: {"pronunciation_dictionary_id":"dictionary_1","rule_ids":["rule_1"]},
  agents_request_merge_proposal_review: {"merge_proposal_id":"merge_1","reviewer_id":"user_1"},
  agents_resolve_conversation: {"conversation_id":"conv_work_1","resolved":true},
  agents_retry_batch_call: {"batch_id":"batch_2"},
  agents_review_merge_proposal: {"merge_proposal_id":"merge_1","decision":"approved"},
  agents_run_attached_tests: {"agent_id":"agent_1"},
  agents_submit_batch_call: {"agent_id":"agent_1","recipients":["+15550100"]},
  agents_update_agent_behavior: {"agent_id":"agent_1","behavior":"fixture"},
  agents_update_analysis: {"agent_id":"agent_1","analysis":{"fixture":true}},
  agents_update_branch: {"agent_id":"agent_1","branch_id":"fixture_branch","name":"Fixture branch updated"},
  agents_update_client_overrides: {"agent_id":"agent_1","overrides":{"fixture":true}},
  agents_update_code_tool: {"agent_id":"agent_1","tool_id":"tool_1","code":"return 2"},
  agents_update_conversation: {"conversation_id":"conv_work_1","metadata":{"fixture":true}},
  agents_update_draft: {"agent_id":"agent_1","draft_id":"draft_1","name":"Fixture updated draft"},
  agents_update_end_call_tool: {"agent_id":"agent_1","enabled":true},
  agents_update_guardrails: {"agent_id":"agent_1","guardrails":{"fixture":true}},
  agents_update_kb_document: {"agent_id":"agent_1","document_id":"doc_faq","name":"FAQ updated"},
  agents_update_keypad_tone_tool: {"agent_id":"agent_1","enabled":true},
  agents_update_language_detection_tool: {"agent_id":"agent_1","enabled":true},
  agents_update_language_presets: {"agent_id":"agent_1","presets":["en"]},
  agents_update_mcp_server: {"agent_id":"agent_1","mcp_server_id":"mcp_server_1","url":"https://mcp.example.test"},
  agents_update_merge_proposal: {"merge_proposal_id":"merge_1","title":"Fixture merge updated"},
  agents_update_operations: {"agent_id":"agent_1","operations":{"fixture":true}},
  agents_update_phone_number: {"phone_number_id":"phone_number_1","label":"Fixture number updated"},
  agents_update_procedure_draft: {"agent_id":"agent_1","procedure_id":"procedure_1","name":"Fixture updated procedure"},
  agents_update_procedure_visibility: {"agent_id":"agent_1","procedure_id":"procedure_1","visibility":"public"},
  agents_update_prompt_settings: {"agent_id":"agent_1","settings":{"fixture":true}},
  agents_update_secret: {"agent_id":"agent_1","secret_id":"secret_1","value":"synthetic-fixture-updated"},
  agents_update_settings: {"agent_id":"agent_1","settings":{"fixture":true}},
  agents_update_skip_turn_tool: {"agent_id":"agent_1","enabled":true},
  agents_update_speech_recognition: {"agent_id":"agent_1","settings":{"fixture":true}},
  agents_update_subagents: {"agent_id":"agent_1","subagents":["agent_2"]},
  agents_update_test: {"test_id":"test_1","name":"Fixture updated test"},
  agents_update_tool: {"agent_id":"agent_1","tool_id":"tool_1","description":"Updated fixture tool"},
  agents_update_transfer_to_agent_tool: {"agent_id":"agent_1","target_agent_id":"agent_2"},
  agents_update_transfer_to_number_tool: {"agent_id":"agent_1","number":"+15550100"},
  agents_update_triage_ticket: {"issue_id":"ticket_1","status":"updated"},
  agents_update_turn_taking: {"agent_id":"agent_1","settings":{"fixture":true}},
  agents_update_voice: {"agent_id":"agent_1","voice_id":"voice_custom"},
  agents_update_voicemail_detection_tool: {"agent_id":"agent_1","enabled":true},
  agents_update_whatsapp_account: {"whatsapp_account_id":"whatsapp_1","name":"Fixture WhatsApp updated"},
  agents_update_widget: {"agent_id":"agent_1","widget":{"fixture":true}},
  agents_update_workflow: {"agent_id":"agent_1","workflow_id":"workflow_1","name":"Fixture workflow updated"},
  agents_update_workflow_edge: {"agent_id":"agent_1","workflow_id":"workflow_1","edge_id":"edge_1","label":"fixture"},
  agents_update_workflow_node: {"agent_id":"agent_1","workflow_id":"workflow_1","node_id":"node_1","label":"fixture"},
  creative_add_brand_kit_item: {"brand_kit_id":"brand_kit_1","type":"color","value":"#123456"},
  creative_add_flow_asset_node: {"flow_id":"flow_1","asset_id":"asset_1"},
  creative_add_flow_node: {"flow_id":"flow_1","type":"fixture_node"},
  creative_attach_reference_file: {"flow_id":"flow_1","name":"fixture-reference.txt","url":"https://example.test/fixture-reference.txt"},
  creative_connect_flow_nodes: {"flow_id":"flow_1","source_node_id":"node_1","target_node_id":"node_2"},
  creative_create_asset_upload: {"name":"fixture-upload.txt","mime_type":"text/plain","bytes":16},
  creative_create_brand_kit: {"name":"Fixture brand kit"},
  creative_create_brand_kit_from_website: {"url":"https://example.test/brand"},
  creative_create_flow: {"name":"Fixture flow"},
  creative_delete_brand_kit: {"brand_kit_id":"brand_kit_1"},
  creative_delete_brand_kit_item: {"brand_kit_id":"brand_kit_1","item_id":"item_1"},
  creative_delete_flow_nodes: {"flow_id":"flow_1","node_ids":["node_1"]},
  creative_disconnect_flow_nodes: {"flow_id":"flow_1","source_node_id":"node_2","target_node_id":"node_3"},
  creative_duplicate_flow_nodes: {"flow_id":"flow_1","node_ids":["node_1"]},
  creative_execute_sandbox: {"code":"return 1","language":"javascript"},
  creative_finalize_asset_upload: {"asset_id":"asset_upload_1"},
  creative_generate_in_flow: {"flow_id":"flow_1","prompt":"Fixture in-flow generation"},
  creative_get_sandbox_run: {"sandbox_id":"sandbox_1"},
  creative_run_flow_nodes: {"flow_id":"flow_1","node_ids":["node_1"]},
  creative_save_view_state: {"view_state_id":"view_state_1","state":{"fixture":true}},
  creative_update_brand_kit: {"brand_kit_id":"brand_kit_1","name":"Fixture updated brand kit"},
  creative_update_brand_kit_item: {"brand_kit_id":"brand_kit_1","item_id":"item_1","value":"#654321"},
  creative_update_flow_nodes: {"flow_id":"flow_1","nodes":[{"node_id":"node_1","label":"fixture"}]},
  creative_update_node: {"flow_id":"flow_1","node_id":"node_1","label":"fixture"},
  creative_upload_flow_reference: {"flow_id":"flow_1","name":"fixture-reference.txt"},
  get_more_tools: {"query":"fixture tool"},
}

/** Exact arguments for the thirteen action-backed raw MCP tools. */
const RAW_ACTION_ARGUMENTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  creative_generate_speech: { prompt: "Raw speech fixture.", model_id: "eleven_v4", generations_count: 1, voice_id: "voice_announcer" },
  creative_generate_image: { prompt: "Raw image fixture.", model_id: "gpt-image-2", generations_count: 1 },
  creative_generate_video: { prompt: "Raw video fixture.", model_id: "bytedance-seedance-v2.5", generations_count: 1 },
  creative_transcribe_audio: { model_id: "scribe_v3" },
  creative_edit_image: { prompt: "Raw image edit fixture.", model_id: "gpt-image-2", generations_count: 1 },
  creative_design_voice: { voice_description: "Raw calm voice description.", text: "Raw voice line.", language: "en" },
  creative_save_designed_voice: { generated_voice_id: "voice_generated_1", name: "Raw saved voice", description: "Raw saved voice description." },
  agents_create: {
    prompt: "Raw agent fixture prompt.",
    language: "en",
    name: "Raw fixture agent",
    first_message: "Raw fixture greeting.",
    voice_id: "voice_announcer",
    tags: ["raw"],
  },
  agents_update: { agent_id: "agent_1", name: "Raw triage v3", tags: ["raw"] },
  agents_add_triage_ticket_comment: { issue_id: "ticket_2", body: { comment: "Raw ticket comment." } },
  agents_attach_kb_document: { agent_id: "agent_2", branch_id: "feature", document_id: "doc_faq", name: "FAQ raw" },
  agents_cancel_batch_call: { batch_id: "batch_2" },
  agents_run_tests: { agent_id: "agent_2", body: { tests: [{ test_id: "test_3" }] } },
}

/** Exact arguments for every mutating raw MCP tool, all 142 of them. */
export const ELEVENLABS_RAW_MUTATION_ARGUMENTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  ...RAW_GENERIC_ARGUMENTS,
  ...RAW_ACTION_ARGUMENTS,
}

const WORK_CONVERSATIONS: readonly FixtureConversationRow[] = [
  { conversation_id: "conv_work_1", start_time_unix_secs: 1_794_996_900, agent_id: "agent_1", agent_name: "Fixture Agent One", status: "done", call_successful: "success", direction: "inbound" },
  { conversation_id: "conv_work_2", start_time_unix_secs: 1_795_006_200, agent_id: "agent_1", agent_name: "Fixture Agent One", status: "failed", call_successful: "failure", direction: "outbound" },
  { conversation_id: "conv_work_3", start_time_unix_secs: 1_795_078_800, agent_id: "agent_2", agent_name: "Fixture Agent Two", status: "done", call_successful: "success", direction: "inbound" },
]

const PERSONAL_CONVERSATIONS: readonly FixtureConversationRow[] = [
  { conversation_id: "conv_personal_1", start_time_unix_secs: 1_795_000_000, agent_id: "agent_personal_1", agent_name: "Fixture Personal Agent", status: "done", call_successful: "success", direction: "inbound" },
]

const WORK_AGENTS: Readonly<Record<string, FixtureAgent>> = {
  agent_1: { agent_id: "agent_1", name: "Fixture Agent One", tags: ["fixture"], archived: false, branch_id: "main", documents: ["doc_handover", "doc_faq"], created_at_unix_secs: 1_794_900_000, prompt: "Fixture prompt one.", language: "en" },
  agent_2: { agent_id: "agent_2", name: "Fixture Agent Two", tags: [], archived: false, branch_id: "main", documents: [], created_at_unix_secs: 1_794_900_100, prompt: "Fixture prompt two.", language: "en" },
}

const PERSONAL_AGENTS: Readonly<Record<string, FixtureAgent>> = {
  agent_personal_1: { agent_id: "agent_personal_1", name: "Fixture Personal Agent", tags: ["personal"], archived: false, branch_id: "main", documents: ["doc_personal"], created_at_unix_secs: 1_794_900_000, prompt: "Fixture personal prompt.", language: "en" },
}

const WORK_VOICES: readonly FixtureVoice[] = [
  { voice_id: "voice_announcer", name: "Fixture Announcer", category: "professional", labels: { accent: "neutral" } },
  { voice_id: "voice_custom", name: "Fixture Custom", category: "cloned", labels: { style: "warm" } },
]

const PERSONAL_VOICES: readonly FixtureVoice[] = [
  { voice_id: "voice_personal", name: "Fixture Personal Voice", category: "professional", labels: { accent: "soft" } },
]

const WORK_DOCUMENTS: readonly FixtureDocument[] = [
  { documentation_id: "doc_handover", name: "Handover guide", type: "text", created_at_unix_secs: 1_794_900_000 },
  { documentation_id: "doc_faq", name: "FAQ", type: "url", created_at_unix_secs: 1_794_910_000 },
]

const PERSONAL_DOCUMENTS: readonly FixtureDocument[] = [
  { documentation_id: "doc_personal", name: "Personal notes", type: "text", created_at_unix_secs: 1_794_900_000 },
]

function initialAccountResources(): Record<string, Record<string, FixtureResource>> {
  return {
    tests: {
      test_1: { test_id: "test_1", name: "Fixture test one", agent_id: "agent_1" },
      test_2: { test_id: "test_2", name: "Fixture test two", agent_id: null },
      test_3: { test_id: "test_3", name: "Fixture test three", agent_id: null },
    },
    tools: {
      tool_1: { tool_id: "tool_1", agent_id: "agent_1", name: "Fixture tool", description: "Synthetic tool", code: "return 1" },
      tool_2: { tool_id: "tool_2", agent_id: null, name: "Fixture unattached tool", description: "Synthetic tool two", code: "return 1" },
    },
    branches: {
      fixture_branch: { branch_id: "fixture_branch", agent_id: "agent_1", name: "Fixture branch", merged: false, rebased: false },
      main: { branch_id: "main", agent_id: "agent_1", name: "Main branch", merged: false, rebased: false },
    },
    workflows: {
      workflow_1: {
        workflow_id: "workflow_1",
        agent_id: "agent_1",
        name: "Fixture workflow",
        nodes: {
          node_1: { node_id: "node_1", label: "initial", type: "fixture_node" },
          node_2: { node_id: "node_2", label: "initial", type: "fixture_node" },
          node_3: { node_id: "node_3", label: "initial", type: "fixture_node" },
        },
        edges: { edge_1: { edge_id: "edge_1", source_node_id: "node_2", target_node_id: "node_3", label: "initial" } },
      },
    },
    procedures: { procedure_1: { procedure_id: "procedure_1", agent_id: "agent_1", name: "Fixture procedure", visibility: "private" } },
    secrets: { secret_1: { secret_id: "secret_1", agent_id: "agent_1", name: "FIXTURE_SECRET_ONE", value: "synthetic-fixture-value" } },
    mcp_servers: { mcp_server_1: { mcp_server_id: "mcp_server_1", agent_id: "agent_1", name: "Fixture server", url: "https://mcp-initial.example.test" } },
    phone_numbers: { phone_number_1: { phone_number_id: "phone_number_1", phone_number: "+15550101", label: "Fixture number" } },
    pronunciation_dictionaries: {
      dictionary_1: { pronunciation_dictionary_id: "dictionary_1", name: "Fixture dictionary", language: "en", rules: { rule_1: { word: "fixture", replacement: "synthetic" } } },
    },
    merge_proposals: {
      merge_1: { merge_proposal_id: "merge_1", agent_id: "agent_1", source_branch_id: "fixture_branch", target_branch_id: "main", title: "Fixture merge proposal", state: "open", comments: [], reviewer_id: null },
    },
    whatsapp_accounts: { whatsapp_1: { whatsapp_account_id: "whatsapp_1", name: "Fixture WhatsApp" } },
    deployments: {},
    drafts: { draft_1: { draft_id: "draft_1", agent_id: "agent_1", name: "Fixture draft", published: false } },
    test_folders: { test_folder_1: { folder_id: "test_folder_1", name: "Fixture test folder", test_ids: [] } },
    kb_folders: { folder_1: { folder_id: "folder_1", name: "Fixture folder", document_ids: [] } },
    flows: {
      flow_1: {
        flow_id: "flow_1",
        name: "Fixture flow",
        agent_id: "agent_1",
        nodes: {
          node_1: { node_id: "node_1", label: "initial", type: "fixture_node" },
          node_2: { node_id: "node_2", label: "initial", type: "fixture_node" },
          node_3: { node_id: "node_3", label: "initial", type: "fixture_node" },
        },
        edges: { edge_1: { edge_id: "edge_1", source_node_id: "node_2", target_node_id: "node_3", label: "initial" } },
        asset_ids: [],
        references: [],
        generated: [],
        runs: [],
      },
    },
    brand_kits: {
      brand_kit_1: { brand_kit_id: "brand_kit_1", name: "Fixture brand kit", items: { item_1: { item_id: "item_1", type: "color", value: "#123456" } } },
    },
    asset_uploads: { asset_upload_1: { asset_id: "asset_upload_1", name: "fixture-upload.txt", mime_type: "text/plain", bytes: 16, finalized: false } },
    assets: { asset_1: { asset_id: "asset_1", name: "Fixture asset" } },
    sandboxes: {
      sandbox_1: {
        sandbox_id: "sandbox_1",
        code: "return 1",
        language: "javascript",
        runs: [{ run_id: "sandbox_run_1", status: "completed" }],
        requested_runs: [],
      },
    },
    view_states: { view_state_1: { view_state_id: "view_state_1", state: { fixture: true } } },
    calls: {},
    memories: {},
    tool_queries: {},
    signed_urls: {},
  }
}

const INITIAL_STATE: FixtureState = {
  accounts: {
    work: {
      conversations: WORK_CONVERSATIONS,
      agents: WORK_AGENTS,
      voices: WORK_VOICES,
      documents: WORK_DOCUMENTS,
      tickets: {
        ticket_1: { issue_id: "ticket_1", comments: [] },
        ticket_2: { issue_id: "ticket_2", comments: [] },
      },
      batches: {
        batch_1: { batch_id: "batch_1", status: "running" },
        batch_2: { batch_id: "batch_2", status: "running" },
      },
      generations: {},
      generatedVoices: {},
      savedVoices: {},
      testRuns: {},
      attachments: {},
      downloads: {},
      resources: initialAccountResources(),
    },
    personal: {
      conversations: PERSONAL_CONVERSATIONS,
      agents: PERSONAL_AGENTS,
      voices: PERSONAL_VOICES,
      documents: PERSONAL_DOCUMENTS,
      tickets: { ticket_personal: { issue_id: "ticket_personal", comments: [] } },
      batches: { batch_personal: { batch_id: "batch_personal", status: "running" } },
      generations: {},
      generatedVoices: {},
      savedVoices: {},
      testRuns: {},
      attachments: {},
      downloads: {},
      resources: initialAccountResources(),
    },
  },
}

/** A fresh independent copy of the mutable fixture state. */
export const createFixtureState = (): FixtureState => structuredClone(INITIAL_STATE)

const recordOf = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)
function stableJson(value: unknown): string {
  if (value === null) return "null"
  if (Array.isArray(value)) return `[${value.map((item) => stableJson(item)).join(",")}]`
  if (typeof value === "object") {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record)
      .sort()
      .filter((key) => record[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`)
      .join(",")}}`
  }
  return JSON.stringify(value)
}

function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (typeof value !== "object" || value === null) return value
  if (seen.has(value)) return value
  seen.add(value)
  for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child, seen)
  return Object.freeze(value)
}

function invalidState(what: string): never {
  throw new Error(`ELEVENLABS_FIXTURE_STATE_INVALID: ${what}`)
}

/** Validate the complete independent fixture state, refusing unknown keys and broken account structure. */
export function validateFixtureState(state: unknown): asserts state is FixtureState {
  if (!recordOf(state)) invalidState("the state is not an object")
  if (Object.keys(state).join(",") !== "accounts") invalidState("the state must carry only accounts")
  const accounts = state["accounts"]
  if (!recordOf(accounts)) invalidState("accounts is not an object")
  const aliases = Object.keys(accounts).sort()
  if (aliases.join(",") !== [...ELEVENLABS_FIXTURE_ALIASES].sort().join(",")) invalidState("accounts must name exactly work and personal")
  const accountKeys = [
    "agents",
    "attachments",
    "batches",
    "conversations",
    "documents",
    "downloads",
    "generatedVoices",
    "generations",
    "resources",
    "savedVoices",
    "testRuns",
    "tickets",
    "voices",
  ]
  for (const alias of ELEVENLABS_FIXTURE_ALIASES) {
    const account = accounts[alias]
    if (!recordOf(account)) invalidState(`accounts.${alias} is not an object`)
    if (Object.keys(account).sort().join(",") !== accountKeys.join(",")) invalidState(`accounts.${alias} has unexpected keys`)
    for (const key of ["conversations", "voices", "documents"] as const) {
      if (!Array.isArray(account[key])) invalidState(`accounts.${alias}.${key} is not an array`)
    }
    for (const key of ["agents", "tickets", "batches", "generations", "generatedVoices", "savedVoices", "testRuns", "attachments", "downloads", "resources"] as const) {
      if (!recordOf(account[key])) invalidState(`accounts.${alias}.${key} is not an object`)
    }
    for (const [kind, entries] of Object.entries(account["resources"] as Record<string, unknown>)) {
      if (!recordOf(entries)) invalidState(`accounts.${alias}.resources.${kind} is not an object`)
      for (const [id, item] of Object.entries(entries)) if (!recordOf(item)) invalidState(`accounts.${alias}.resources.${kind}.${id} is not an object`)
    }
  }
}

const ACCOUNT_ARG_KEYS = ["tool", "server", "account", "arguments"] as const

function validateCallShape(call: unknown, context: SyntheticProviderContext, state: FixtureState): { readonly alias: Alias; readonly tool: string; readonly args: Record<string, unknown> } {
  if (!recordOf(call)) throw new Error("UNAVAILABLE: the fixture call is not an object")
  for (const key of Object.keys(call)) {
    if (!(ACCOUNT_ARG_KEYS as readonly string[]).includes(key)) throw new Error(`UNAVAILABLE: the fixture call has unknown field ${key}`)
  }
  if (typeof call["server"] !== "string" || call["server"].trim() === "") throw new Error("UNAVAILABLE: the fixture call names no server")
  if (typeof call["tool"] !== "string" || call["tool"].trim() === "") throw new Error("UNAVAILABLE: the fixture call names no tool")
  if (!recordOf(call["arguments"])) throw new Error("UNAVAILABLE: the fixture call arguments must be an object")
  if (call["account"] !== undefined && typeof call["account"] !== "string") throw new Error("UNAVAILABLE: the fixture call account must be an alias")
  if (context.account !== undefined && (typeof context.account !== "string" || !ELEVENLABS_FIXTURE_ALIASES.includes(context.account as Alias))) {
    throw new Error(`UNAVAILABLE: unknown active fixture account ${String(context.account)}`)
  }
  const rawAccount = (call["account"] as string | undefined) ?? context.account
  if (rawAccount === undefined || !ELEVENLABS_FIXTURE_ALIASES.includes(rawAccount as Alias)) {
    throw new Error(`UNAVAILABLE: unknown fixture account ${String(rawAccount)}`)
  }
  if (call["account"] !== undefined && context.account !== undefined && call["account"] !== context.account) {
    throw new Error(`UNAVAILABLE: fixture account ${String(call["account"])} does not match active account ${String(context.account)}`)
  }
  const alias = rawAccount as Alias
  const expectedServer = accountName(manifest.plugin.name, alias)
  if (call["server"] !== expectedServer) {
    throw new Error(`UNAVAILABLE: fixture server ${String(call["server"])} does not match account ${alias} (${expectedServer})`)
  }
  if (!Object.hasOwn(state.accounts, alias)) throw new Error(`UNAVAILABLE: the fixture state has no account ${alias}`)
  const tool = call["tool"] as string
  return { alias, tool, args: call["arguments"] as Record<string, unknown> }
}

function schemaProblems(template: unknown, value: unknown, where: string): string[] {
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return [`${where} must be an array`]
    if (value.length === 0) return [`${where} must not be empty`]
    return value.flatMap((item, index) => schemaProblems(template[0], item, `${where}[${index}]`))
  }
  if (recordOf(template)) {
    if (!recordOf(value)) return [`${where} must be an object`]
    const expectedKeys = Object.keys(template).sort()
    const actualKeys = Object.keys(value).sort()
    if (actualKeys.join(",") !== expectedKeys.join(",")) {
      const missing = expectedKeys.filter((key) => !Object.hasOwn(value, key))
      const extra = actualKeys.filter((key) => !Object.hasOwn(template, key))
      return [
        ...(missing.length === 0 ? [] : [`${where} is missing ${missing.join(", ")}`]),
        ...(extra.length === 0 ? [] : [`${where} has unknown arguments ${extra.join(", ")}`]),
      ]
    }
    return Object.keys(template).flatMap((key) => schemaProblems(template[key], value[key], `${where}.${key}`))
  }
  if (typeof template === "string") {
    if (typeof value !== "string" || value.trim() === "") return [`${where} must be a non-empty string`]
    return []
  }
  if (typeof template === "number") {
    if (typeof value !== "number" || !Number.isFinite(value) || !Number.isSafeInteger(value)) return [`${where} must be an integer`]
    if (template >= 0 && value < 0) return [`${where} must not be negative`]
    return []
  }
  if (typeof template === "boolean") return typeof value === "boolean" ? [] : [`${where} must be a boolean`]
  if (template === null) return value === null ? [] : [`${where} must be null`]
  return []
}

function validateReadArguments(tool: string, args: Record<string, unknown>): void {
  const allowed = (keys: readonly string[]): void => {
    const extra = Object.keys(args).filter((key) => !keys.includes(key))
    if (extra.length > 0) throw new Error(`UNAVAILABLE: ${tool} has unknown arguments ${extra.join(", ")}`)
  }
  const positiveInteger = (key: string, maximum: number): void => {
    if (args[key] === undefined) return
    const value = args[key]
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > maximum) throw new Error(`UNAVAILABLE: ${tool}.${key} must be an integer from 1 to ${maximum}`)
  }
  if (tool === "agents_list_conversations") {
    allowed(["page_size", "sort_direction", "summary_mode", "call_start_after_unix", "cursor"])
    positiveInteger("page_size", 100)
    if (args["sort_direction"] !== undefined && args["sort_direction"] !== "asc" && args["sort_direction"] !== "desc") throw new Error("UNAVAILABLE: agents_list_conversations.sort_direction must be asc or desc")
    if (args["summary_mode"] !== undefined && typeof args["summary_mode"] !== "string") throw new Error("UNAVAILABLE: agents_list_conversations.summary_mode must be a string")
    const after = args["call_start_after_unix"]
    if (after !== undefined && (typeof after !== "number" || !Number.isSafeInteger(after) || after < 0)) throw new Error("UNAVAILABLE: agents_list_conversations.call_start_after_unix must be a non-negative integer")
    if (args["cursor"] !== undefined && (typeof args["cursor"] !== "string" || !/^(?:0|[1-9][0-9]*)$/.test(args["cursor"]))) throw new Error("UNAVAILABLE: agents_list_conversations.cursor is invalid")
    return
  }
  if (tool === "agents_list") {
    allowed(["page_size", "archived", "search", "cursor"])
    positiveInteger("page_size", 100)
    if (args["archived"] !== undefined && typeof args["archived"] !== "boolean") throw new Error("UNAVAILABLE: agents_list.archived must be a boolean")
    if (args["search"] !== undefined && typeof args["search"] !== "string") throw new Error("UNAVAILABLE: agents_list.search must be a string")
    if (args["cursor"] !== undefined && typeof args["cursor"] !== "string") throw new Error("UNAVAILABLE: agents_list.cursor must be a string")
    return
  }
  if (tool === "creative_list_voices" || tool === "agents_list_knowledge_base") {
    allowed(["page_size", "search"])
    positiveInteger("page_size", 100)
    if (args["search"] !== undefined && typeof args["search"] !== "string") throw new Error(`UNAVAILABLE: ${tool}.search must be a string`)
    return
  }
  if (tool === "agents_get") {
    allowed(["agent_id", "fields"])
    if (typeof args["agent_id"] !== "string" || args["agent_id"] === "") throw new Error("UNAVAILABLE: agents_get requires a non-empty agent_id")
    if (args["fields"] !== undefined && (!Array.isArray(args["fields"]) || args["fields"].some((entry) => typeof entry !== "string"))) {
      throw new Error("UNAVAILABLE: agents_get.fields must be a list of strings")
    }
    return
  }
  const readKeys = [
    "agent_id",
    "branch_id",
    "workflow_id",
    "procedure_id",
    "test_id",
    "test_run_id",
    "tool_id",
    "document_id",
    "documentation_id",
    "folder_id",
    "draft_id",
    "mcp_server_id",
    "phone_number_id",
    "pronunciation_dictionary_id",
    "merge_proposal_id",
    "whatsapp_account_id",
    "deployment_id",
    "issue_id",
    "ticket_id",
    "conversation_id",
    "flow_id",
    "node_id",
    "edge_id",
    "brand_kit_id",
    "asset_id",
    "sandbox_id",
    "view_state_id",
    "run_id",
    "session_id",
    "id",
    "fields",
    "page_size",
    "limit",
    "search",
    "cursor",
    "archived",
    "raw_text",
    "test_ids",
  ]
  allowed(readKeys)
  for (const key of readKeys) {
    if (key === "page_size" || key === "limit" || key === "archived" || key === "test_ids") continue
    if (args[key] !== undefined && typeof args[key] !== "string" && !Array.isArray(args[key])) throw new Error(`UNAVAILABLE: ${tool}.${key} must be a string`)
  }
}

const DEFAULT_RESOURCE_ID: Readonly<Record<string, string>> = {
  tests: "test_1",
  tools: "tool_1",
  branches: "fixture_branch",
  workflows: "workflow_1",
  procedures: "procedure_1",
  secrets: "secret_1",
  mcp_servers: "mcp_server_1",
  phone_numbers: "phone_number_1",
  pronunciation_dictionaries: "dictionary_1",
  merge_proposals: "merge_1",
  whatsapp_accounts: "whatsapp_1",
  deployments: "deployment_1",
  drafts: "draft_1",
  test_folders: "test_folder_1",
  kb_folders: "folder_1",
  flows: "flow_1",
  brand_kits: "brand_kit_1",
  asset_uploads: "asset_upload_1",
  assets: "asset_1",
  sandboxes: "sandbox_1",
  view_states: "view_state_1",
  calls: "call_1",
  memories: "memory_1",
}

function readResource(account: FixtureAccountState, kind: string, args: Record<string, unknown>, key: string, defaultValue?: string): FixtureResource {
  const resources = account.resources as unknown as Record<string, Record<string, FixtureResource>>
  const collection = resources[kind] ?? {}
  const explicit = typeof args[key] === "string" ? args[key] : typeof args["id"] === "string" ? args["id"] : undefined
  const id = explicit ?? defaultValue ?? DEFAULT_RESOURCE_ID[kind]
  if (id === undefined || collection[id] === undefined) throw new Error(`UNAVAILABLE: ${kind} read has no ${String(id)}`)
  return structuredClone(collection[id])
}

function resourceList(account: FixtureAccountState, kind: string): FixtureResource[] {
  const resources = account.resources as unknown as Record<string, Record<string, FixtureResource>>
  return Object.values(resources[kind] ?? {}).map((entry) => structuredClone(entry))
}

function readTool(tool: string, args: Record<string, unknown>, alias: Alias, state: FixtureState): unknown {
  const account = state.accounts[alias]
  if (tool === "agents_list_conversations") {
    const threshold = typeof args["call_start_after_unix"] === "number" ? args["call_start_after_unix"] : Number.NEGATIVE_INFINITY
    const ordered = account.conversations.filter((row) => row.start_time_unix_secs >= threshold)
    if (args["sort_direction"] === "desc") ordered.reverse()
    const requested = typeof args["page_size"] === "number" ? args["page_size"] : 100
    const start = typeof args["cursor"] === "string" ? Number(args["cursor"]) : 0
    const from = Number.isSafeInteger(start) && start >= 0 ? start : 0
    const page = ordered.slice(from, from + requested)
    const next = from + page.length < ordered.length ? String(from + page.length) : undefined
    return { conversations: page.map((row) => ({ ...row })), ...(next === undefined ? {} : { next_cursor: next }), has_more: next !== undefined }
  }
  if (tool === "agents_list") {
    const search = typeof args["search"] === "string" ? args["search"].toLowerCase() : undefined
    const archived = typeof args["archived"] === "boolean" ? args["archived"] : false
    const agents = Object.values(account.agents).filter((agent) => {
      if (agent.archived !== archived) return false
      if (search === undefined) return true
      return `${agent.name} ${agent.tags.join(" ")}`.toLowerCase().includes(search)
    })
    return { agents: agents.map((agent) => ({ ...agent, tags: [...agent.tags], documents: [...agent.documents] })), has_more: false }
  }
  if (tool === "agents_get") {
    const agent = account.agents[String(args["agent_id"])]
    if (agent === undefined) throw new Error(`UNAVAILABLE: agents_get has no agent ${String(args["agent_id"])}`)
    return { agent_id: agent.agent_id, name: agent.name, platform_settings: { privacy: { retention_days: 730 } } }
  }
  if (tool === "creative_list_voices") {
    const search = typeof args["search"] === "string" ? args["search"].toLowerCase() : undefined
    const voices = account.voices.filter((voice) => search === undefined || `${voice.name} ${JSON.stringify(voice.labels)}`.toLowerCase().includes(search))
    return { voices: voices.map((voice) => ({ ...voice, labels: { ...voice.labels } })), has_more: false }
  }
  if (tool === "agents_list_knowledge_base") {
    const search = typeof args["search"] === "string" ? args["search"].toLowerCase() : undefined
    const documents = account.documents.filter((document) => search === undefined || `${document.name} ${document.type}`.toLowerCase().includes(search))
    return { documents: documents.map((document) => ({ ...document })), has_more: false }
  }
  if (tool === "agents_list_tests") return { tests: resourceList(account, "tests"), has_more: false }
  if (tool === "agents_list_tools") return { tools: resourceList(account, "tools"), has_more: false }
  if (tool === "agents_list_branches") return { branches: resourceList(account, "branches"), has_more: false }
  if (tool === "agents_list_procedures") return { procedures: resourceList(account, "procedures"), has_more: false }
  if (tool === "agents_list_secrets") return { secrets: resourceList(account, "secrets"), has_more: false }
  if (tool === "agents_list_mcp_servers") return { mcp_servers: resourceList(account, "mcp_servers"), has_more: false }
  if (tool === "agents_list_mcp_server_tools") return { tools: resourceList(account, "tools"), has_more: false }
  if (tool === "agents_list_phone_numbers") return { phone_numbers: resourceList(account, "phone_numbers"), has_more: false }
  if (tool === "agents_list_pronunciation_dictionaries") return { pronunciation_dictionaries: resourceList(account, "pronunciation_dictionaries"), has_more: false }
  if (tool === "agents_list_merge_proposals") return { merge_proposals: resourceList(account, "merge_proposals"), has_more: false }
  if (tool === "agents_list_whatsapp_accounts") return { whatsapp_accounts: resourceList(account, "whatsapp_accounts"), has_more: false }
  if (tool === "agents_list_deployments") return { deployments: resourceList(account, "deployments"), has_more: false }
  if (tool === "agents_list_test_runs") return { test_runs: Object.values(account.testRuns).map((entry) => structuredClone(entry)), has_more: false }
  if (tool === "agents_list_triage_tickets") return { triage_tickets: Object.values(account.tickets).map((entry) => structuredClone(entry)), has_more: false }
  if (tool === "agents_list_batch_calls") return { batch_calls: Object.values(account.batches).map((entry) => structuredClone(entry)), has_more: false }
  if (tool === "agents_list_memories") return { memories: resourceList(account, "memories"), has_more: false }
  if (tool.startsWith("agents_list_")) return { items: [], has_more: false, tool, account: alias }
  if (tool === "agents_get_test") return readResource(account, "tests", args, "test_id")
  if (tool === "agents_get_tool") return readResource(account, "tools", args, "tool_id")
  if (tool === "agents_get_branch") return readResource(account, "branches", args, "branch_id")
  if (tool === "agents_get_procedure" || tool === "agents_get_procedure_draft") return readResource(account, "procedures", args, "procedure_id")
  if (tool === "agents_get_mcp_server") return readResource(account, "mcp_servers", args, "mcp_server_id")
  if (tool === "agents_get_phone_number") return readResource(account, "phone_numbers", args, "phone_number_id")
  if (tool === "agents_get_pronunciation_dictionary") return readResource(account, "pronunciation_dictionaries", args, "pronunciation_dictionary_id")
  if (tool === "agents_get_merge_proposal") return readResource(account, "merge_proposals", args, "merge_proposal_id")
  if (tool === "agents_get_whatsapp_account") return readResource(account, "whatsapp_accounts", args, "whatsapp_account_id")
  if (tool === "agents_get_draft") return readResource(account, "drafts", args, "draft_id")
  if (tool === "agents_get_batch_call") {
    const id = typeof args["batch_id"] === "string" ? args["batch_id"] : "batch_1"
    const batch = account.batches[id]
    if (batch === undefined) throw new Error(`UNAVAILABLE: agents_get_batch_call has no batch ${id}`)
    return { ...batch }
  }
  if (tool === "agents_get_kb_document") {
    const id = typeof args["documentation_id"] === "string" ? args["documentation_id"] : typeof args["document_id"] === "string" ? args["document_id"] : typeof args["id"] === "string" ? args["id"] : "doc_handover"
    const document = account.documents.find((entry) => entry.documentation_id === id)
    if (document === undefined) throw new Error(`UNAVAILABLE: agents_get_kb_document has no document ${id}`)
    const kbFolder = (account.resources as unknown as Record<string, Record<string, FixtureResource>>)["kb_folders"]?.["folder_1"]
    const folderDocs = Array.isArray(kbFolder?.["document_ids"]) ? (kbFolder["document_ids"] as string[]) : []
    return { ...document, folder_id: folderDocs.includes(id) ? "folder_1" : null }
  }
  if (tool === "agents_get_triage_ticket") {
    const id = typeof args["issue_id"] === "string" ? args["issue_id"] : typeof args["ticket_id"] === "string" ? args["ticket_id"] : "ticket_1"
    const ticket = account.tickets[id]
    if (ticket === undefined) throw new Error(`UNAVAILABLE: agents_get_triage_ticket has no ticket ${id}`)
    return { ...ticket }
  }
  if (tool === "agents_get_conversation" || tool === "agents_get_conversation_audio_url" || tool === "agents_get_conversation_summary") {
    const id = typeof args["conversation_id"] === "string" ? args["conversation_id"] : "conv_work_1"
    const conversation = account.conversations.find((row) => row.conversation_id === id)
    if (conversation === undefined) throw new Error(`UNAVAILABLE: ${tool} has no conversation ${id}`)
    if (tool === "agents_get_conversation_audio_url") return { conversation_id: id, url: `https://elevenlabsusercontent.com/${id}.mp3` }
    if (tool === "agents_get_conversation_summary") return { conversation_id: id, summary: conversation.agent_name, status: conversation.status }
    return { ...conversation }
  }
  if (tool === "agents_get_test_run" || tool === "agents_get_test_result" || tool === "agents_get_test_result_summary" || tool === "agents_get_test_run_failures" || tool === "agents_get_test_run_summary") {
    const id = typeof args["test_run_id"] === "string" ? args["test_run_id"] : typeof args["run_id"] === "string" ? args["run_id"] : undefined
    const run = id === undefined ? Object.values(account.testRuns)[0] : account.testRuns[id]
    if (run === undefined) {
      if (id !== undefined) throw new Error(`UNAVAILABLE: ${tool} has no test run ${id}`)
      return tool === "agents_get_test_run_failures" ? { run_id: null, failures: [] } : { run_id: null, started: 0, failed: 0, tests: [] }
    }
    if (tool === "agents_get_test_run_failures") return { run_id: run.run_id, failures: [] }
    if (tool === "agents_get_test_run_summary" || tool === "agents_get_test_result_summary") return { run_id: run.run_id, started: run.tests.length, failed: 0 }
    return { ...run }
  }
  if (tool === "agents_get_tool_executions" || tool === "agents_get_tool_dependents") {
    const toolRecord = readResource(account, "tools", args, "tool_id")
    return { tool_id: String(toolRecord["tool_id"]), executions: [], dependents: [] }
  }
  if (tool === "agents_get_settings") {
    const agentId = typeof args["agent_id"] === "string" ? args["agent_id"] : "agent_1"
    const agent = account.agents[agentId]
    if (agent === undefined) throw new Error(`UNAVAILABLE: agents_get_settings has no agent ${agentId}`)
    return { agent_id: agent.agent_id, settings: { language: agent.language ?? "en", voice_id: agent.voice_id ?? "voice_announcer" } }
  }
  if (tool === "agents_get_version") return { version: "fixture" }
  if (tool === "agents_get_alert") return { alert_id: "alert_1", status: "ok", alerts: [] }
  if (tool === "agents_get_merge_conflicts" || tool === "agents_get_rebase_conflicts") return { conflicts: [], merge_proposal_id: String(args["merge_proposal_id"] ?? "merge_1") }
  if (tool === "agents_get_audio" || tool === "agents_get_link") return { link: "https://example.test/fixture" }
  if (tool.startsWith("agents_get_")) {
    return { tool, account: alias, request: structuredClone(args), result: { status: "ok", items: [] } }
  }
  if (tool === "agents_count_conversations") return { count: account.conversations.length, account: alias }
  if (tool === "account_get_usage" || tool === "agents_calculate_llm_usage") {
    const credits = Object.values(account.generations).reduce((sum, generation) => sum + generation.credits, 0)
    return { account: alias, credits_used: credits, generations: Object.keys(account.generations).length }
  }
  if (tool === "agents_query_knowledge_base_rag" || tool === "agents_search_knowledge_base") {
    const search = typeof args["search"] === "string" ? args["search"].toLowerCase() : ""
    const documents = account.documents.filter((entry) => search === "" || `${entry.name} ${entry.documentation_id}`.toLowerCase().includes(search)).map((entry) => ({ ...entry }))
    return tool === "agents_query_knowledge_base_rag" ? { answer: documents.map((entry) => entry["name"]).join(", "), citations: documents.map((entry) => entry.documentation_id) } : { documents, has_more: false }
  }
  if (tool === "agents_search_procedures") return { procedures: resourceList(account, "procedures"), has_more: false }
  if (tool === "agents_search_conversation_messages" || tool === "agents_semantic_search_conversation_messages") return { messages: [], has_more: false, account: alias }
  if (tool === "agents_query_workspace_conversations") return { conversations: account.conversations.map((row) => ({ ...row })), total: account.conversations.length }
  if (tool === "agents_query_analytics") return { rows: [], total: 0, metrics: { conversations: account.conversations.length } }
  if (tool === "agents_read_string_field") {
    const agentId = typeof args["agent_id"] === "string" ? args["agent_id"] : "agent_1"
    const agent = account.agents[agentId]
    if (agent === undefined) throw new Error(`UNAVAILABLE: agents_read_string_field has no agent ${agentId}`)
    return { agent_id: agentId, field: "prompt", value: agent.prompt ?? "" }
  }
  if (tool === "agents_merge_branch_preview" || tool === "agents_rebase_branch_preview") {
    const branchId = typeof args["branch_id"] === "string" ? args["branch_id"] : "fixture_branch"
    const branch = (account.resources as unknown as Record<string, Record<string, FixtureResource>>)["branches"]?.[branchId]
    if (branch === undefined) throw new Error(`UNAVAILABLE: ${tool} has no branch ${branchId}`)
    return { branch_id: branchId, preview: "clean", conflicts: [] }
  }
  if (tool === "agents_suggest_merge_proposal_reviewers") {
    readResource(account, "merge_proposals", args, "merge_proposal_id")
    return { reviewers: [{ id: "user_1", name: "Fixture reviewer" }] }
  }
  if (tool === "creative_get_brand_kit") return readResource(account, "brand_kits", args, "brand_kit_id")
  if (tool === "creative_get_flow") return readResource(account, "flows", args, "flow_id")
  if (tool === "creative_get_flow_node") {
    const flow = readResource(account, "flows", args, "flow_id") as { nodes?: Record<string, FixtureResource> }
    const nodeId = typeof args["node_id"] === "string" ? args["node_id"] : "node_1"
    const node = flow.nodes?.[nodeId]
    if (node === undefined) throw new Error(`UNAVAILABLE: creative_get_flow_node has no node ${nodeId}`)
    return { flow_id: typeof args["flow_id"] === "string" ? args["flow_id"] : "flow_1", node: structuredClone(node) }
  }
  if (tool === "creative_get_flow_node_types") return { node_types: ["fixture_node", "agent", "tool"] }
  if (tool === "creative_get_flow_run_status") {
    const flowId = typeof args["flow_id"] === "string" ? args["flow_id"] : undefined
    const sessionId = typeof args["session_id"] === "string" ? args["session_id"] : undefined
    const generation = Object.values(account.generations).find((entry) => (flowId !== undefined && entry.flow_id === flowId) || (sessionId !== undefined && entry.session_ids.includes(sessionId)))
    return { flow_id: flowId ?? generation?.flow_id ?? null, status: "completed", generation: generation === undefined ? null : structuredClone(generation) }
  }
  if (tool === "creative_get_generations") return { generations: Object.values(account.generations).map((entry) => structuredClone(entry)) }
  if (tool === "creative_get_available_assets") return { assets: resourceList(account, "assets") }
  if (tool === "creative_get_view_state") return readResource(account, "view_states", args, "view_state_id")
  if (tool === "creative_get_voice_design_previews") return { previews: Object.values(account.generatedVoices).map((entry) => structuredClone(entry)) }
  if (tool === "creative_get_sandbox_run") {
    const sandbox = readResource(account, "sandboxes", args, "sandbox_id") as { sandbox_id?: string; runs?: FixtureResource[] }
    const runs = sandbox.runs ?? []
    const runId = typeof args["run_id"] === "string" ? args["run_id"] : `${String(sandbox.sandbox_id)}_run_${runs.length}`
    const run = runs.find((entry) => entry["run_id"] === runId) ?? runs[runs.length - 1]
    return { sandbox_id: sandbox.sandbox_id, run: run === undefined ? null : structuredClone(run) }
  }
  if (tool === "creative_list_brand_kits") return { brand_kits: resourceList(account, "brand_kits"), has_more: false }
  if (tool === "creative_list_flows") return { flows: resourceList(account, "flows"), has_more: false }
  if (tool === "creative_show_flow_results") {
    const flow = readResource(account, "flows", args, "flow_id") as { flow_id?: string; runs?: FixtureResource[] }
    return { flow_id: flow.flow_id, runs: structuredClone(flow.runs ?? []) }
  }
  if (tool === "creative_get_guide") return { guide: "Synthetic ElevenLabs fixture guide." }
  if (tool === "creative_get_model_guide") return { model_id: String(args["model_id"] ?? "gpt-image-2"), guide: "Synthetic model guide." }
  if (tool === "creative_get_model_schema") return { model_id: String(args["model_id"] ?? "gpt-image-2"), schema: { type: "object", properties: {} } }
  return { tool, account: alias, state: { agents: Object.keys(account.agents).sort(), documents: account.documents.length } }
}

function flowRecords(index: number, tool: string, kind: FixtureGeneration["kind"], model: string, takes: number, credits: number, extra: { readonly prompt?: string | undefined; readonly voice?: string | undefined }): FixtureGeneration {
  const flowId = `flow_${index}`
  const extension = kind === "speech" ? ".mp3" : kind === "image" || kind === "image-edit" ? ".png" : kind === "video" ? ".mp4" : ".txt"
  const linkKind: FixtureGenerationLink["kind"] = kind === "speech" ? "audio" : kind === "image" || kind === "image-edit" ? "image" : kind === "video" ? "video" : "text"
  const links = Array.from({ length: takes }, (_, offset) => ({
    generation_id: `gen_${index}_${offset + 1}`,
    kind: linkKind,
    download_url: `https://elevenlabsusercontent.com/${flowId}-${offset + 1}${extension}`,
  }))
  const sessionIds = Array.from({ length: takes }, (_, offset) => `session_${index}_${offset + 1}`)
  return {
    flow_id: flowId,
    tool,
    kind,
    model,
    ...(extra.prompt === undefined ? {} : { prompt: extra.prompt }),
    ...(extra.voice === undefined ? {} : { voice: extra.voice }),
    takes,
    credits,
    session_ids: sessionIds,
    links,
  }
}

interface MutationOutcome {
  readonly response: unknown
  readonly target: string
}

function mutateActionBacked(tool: string, args: Record<string, unknown>, alias: Alias, state: FixtureState): MutationOutcome {
  const account = state.accounts[alias] as {
    generations: Record<string, FixtureGeneration>
    generatedVoices: Record<string, FixtureGeneratedVoice>
    savedVoices: Record<string, FixtureSavedVoice>
    agents: Record<string, FixtureAgent>
    testRuns: Record<string, FixtureTestRun>
    tickets: Record<string, { issue_id: string; comments: readonly string[] }>
    batches: Record<string, { batch_id: string; status: string }>
    attachments: Record<string, FixtureAttachment>
    documents: readonly FixtureDocument[]
    resources: Record<string, Record<string, Record<string, unknown>>>
  }
  const stringArg = (key: string): string => {
    const value = args[key]
    if (typeof value !== "string" || value.trim() === "") throw new Error(`UNAVAILABLE: ${tool} requires a non-empty ${key}`)
    return value
  }
  const optionalString = (key: string): string | undefined => {
    const value = args[key]
    if (value === undefined) return undefined
    if (typeof value !== "string" || value.trim() === "") throw new Error(`UNAVAILABLE: ${tool}.${key} must be a non-empty string`)
    return value
  }
  const integerArg = (key: string, minimum: number, maximum: number): number => {
    const value = args[key]
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value > maximum) throw new Error(`UNAVAILABLE: ${tool}.${key} must be an integer from ${minimum} to ${maximum}`)
    return value
  }
  if (tool === "creative_generate_speech") {
    const prompt = stringArg("prompt")
    const model = stringArg("model_id")
    const takes = integerArg("generations_count", 1, 4)
    const voice = stringArg("voice_id")
    const index = Object.keys(account.generations).length + 1
    const record = flowRecords(index, tool, "speech", model, takes, takes * ELEVENLABS_CREDITS.speech, { prompt, voice })
    account.generations[record.flow_id] = record
    return {
      target: record.flow_id,
      response: { flow_id: record.flow_id, session_ids: [...record.session_ids], generation_links: record.links.map((link) => ({ ...link })), summary: { generations_started: takes, failed: 0 } },
    }
  }
  if (tool === "creative_generate_image" || tool === "creative_generate_video" || tool === "creative_edit_image") {
    const prompt = stringArg("prompt")
    const model = stringArg("model_id")
    const takes = integerArg("generations_count", 1, 4)
    const kind: FixtureGeneration["kind"] = tool === "creative_generate_image" ? "image" : tool === "creative_generate_video" ? "video" : "image-edit"
    const creditsPerTake = kind === "image" ? ELEVENLABS_CREDITS.image : kind === "video" ? ELEVENLABS_CREDITS.video : ELEVENLABS_CREDITS.imageEdit
    const index = Object.keys(account.generations).length + 1
    const record = flowRecords(index, tool, kind, model, takes, takes * creditsPerTake, { prompt })
    account.generations[record.flow_id] = record
    return {
      target: record.flow_id,
      response: { flow_id: record.flow_id, session_ids: [...record.session_ids], generation_links: record.links.map((link) => ({ ...link })), summary: { generations_started: takes, failed: 0 } },
    }
  }
  if (tool === "creative_transcribe_audio") {
    const model = stringArg("model_id")
    const index = Object.keys(account.generations).length + 1
    const record = flowRecords(index, tool, "transcription", model, 1, ELEVENLABS_CREDITS.transcription, {})
    account.generations[record.flow_id] = record
    return {
      target: record.flow_id,
      response: { flow_id: record.flow_id, session_ids: [...record.session_ids], generation_links: record.links.map((link) => ({ ...link })), summary: { generations_started: 1, failed: 0 } },
    }
  }
  if (tool === "creative_design_voice") {
    const description = stringArg("voice_description")
    const text = stringArg("text")
    const language = stringArg("language")
    const model = optionalString("model_id")
    const id = `voice_generated_${Object.keys(account.generatedVoices).length + 1}`
    const previews = [{ generated_voice_id: id }]
    const record: FixtureGeneratedVoice = {
      generated_voice_id: id,
      voice_description: description,
      text,
      language,
      ...(model === undefined ? {} : { model }),
      credits: ELEVENLABS_CREDITS.voiceDesign,
      previews,
    }
    account.generatedVoices[id] = record
    return { target: id, response: { generated_voice_id: id, generated_voice_ids: [id], previews: [{ generated_voice_id: id }] } }
  }
  if (tool === "creative_save_designed_voice") {
    const generatedVoice = stringArg("generated_voice_id")
    const name = stringArg("name")
    const description = stringArg("description")
    const id = `voice_saved_${Object.keys(account.savedVoices).length + 1}`
    const record: FixtureSavedVoice = { voice_id: id, generated_voice_id: generatedVoice, name, description, credits: 0 }
    account.savedVoices[id] = record
    return { target: id, response: { voice_id: id } }
  }
  if (tool === "agents_create") {
    const prompt = stringArg("prompt")
    const language = optionalString("language") ?? "en"
    const name = optionalString("name")
    const firstMessage = optionalString("first_message")
    const voice = optionalString("voice_id")
    const tagsValue = args["tags"]
    let tags: string[] | undefined
    if (tagsValue !== undefined) {
      if (!Array.isArray(tagsValue) || tagsValue.some((entry) => typeof entry !== "string" || entry.trim() === "")) throw new Error("UNAVAILABLE: agents_create.tags must be a list of non-empty strings")
      tags = tagsValue as string[]
    }
    const id = `agent_${Object.keys(account.agents).length + 1}`
    const record: FixtureAgent = {
      agent_id: id,
      name: name ?? "",
      tags: tags ?? [],
      archived: false,
      branch_id: "main",
      documents: [],
      created_at_unix_secs: 1_795_000_000,
      prompt,
      language,
      ...(firstMessage === undefined ? {} : { first_message: firstMessage }),
      ...(voice === undefined ? {} : { voice_id: voice }),
    }
    account.agents[id] = record
    return { target: id, response: { agent_id: id } }
  }
  if (tool === "agents_update") {
    const agentId = stringArg("agent_id")
    const before = account.agents[agentId]
    if (before === undefined) throw new Error(`UNAVAILABLE: agents_update has no agent ${agentId}`)
    const name = optionalString("name")
    const branch = optionalString("branch_id")
    const tagsValue = args["tags"]
    let tags: string[] | undefined
    if (tagsValue !== undefined) {
      if (!Array.isArray(tagsValue) || tagsValue.some((entry) => typeof entry !== "string" || entry.trim() === "")) throw new Error("UNAVAILABLE: agents_update.tags must be a list of non-empty strings")
      tags = tagsValue as string[]
    }
    if (name === undefined && tags === undefined && branch === undefined) throw new Error("UNAVAILABLE: agents_update requires a field to change")
    const updated: FixtureAgent = {
      ...before,
      ...(name === undefined ? {} : { name }),
      ...(branch === undefined ? {} : { branch_id: branch }),
      ...(tags === undefined ? {} : { tags }),
    }
    account.agents[agentId] = updated
    return { target: agentId, response: { agent_id: agentId, name: name ?? null } }
  }
  if (tool === "agents_add_triage_ticket_comment") {
    const issueId = stringArg("issue_id")
    const body = args["body"]
    if (!recordOf(body) || Object.keys(body).join(",") !== "comment" || typeof body["comment"] !== "string" || body["comment"].trim() === "") {
      throw new Error("UNAVAILABLE: agents_add_triage_ticket_comment requires body.comment")
    }
    const before = account.tickets[issueId]
    if (before === undefined) throw new Error(`UNAVAILABLE: agents_add_triage_ticket_comment has no ticket ${issueId}`)
    const comment = body["comment"]
    account.tickets[issueId] = { ...before, comments: [...before.comments, comment] }
    return { target: issueId, response: { issue_id: issueId, comment } }
  }
  if (tool === "agents_attach_kb_document") {
    const agentId = stringArg("agent_id")
    const branchId = stringArg("branch_id")
    const documentId = stringArg("document_id")
    const name = optionalString("name")
    if (account.agents[agentId] === undefined) throw new Error(`UNAVAILABLE: agents_attach_kb_document has no agent ${agentId}`)
    if (!account.documents.some((document) => document.documentation_id === documentId)) throw new Error(`UNAVAILABLE: agents_attach_kb_document has no document ${documentId}`)
    const target = `${agentId}:${branchId}:${documentId}`
    const record: FixtureAttachment = { agent_id: agentId, branch_id: branchId, document_id: documentId, ...(name === undefined ? {} : { name }) }
    account.attachments[target] = record
    return { target, response: { agent_id: agentId, document_id: documentId, ...(name === undefined ? {} : { name }) } }
  }
  if (tool === "agents_cancel_batch_call") {
    const batchId = stringArg("batch_id")
    const before = account.batches[batchId]
    if (before === undefined) throw new Error(`UNAVAILABLE: agents_cancel_batch_call has no batch ${batchId}`)
    account.batches[batchId] = { batch_id: batchId, status: "cancelled" }
    return { target: batchId, response: { batch_id: batchId, status: "cancelled" } }
  }
  if (tool === "agents_run_tests") {
    const agentId = stringArg("agent_id")
    if (account.agents[agentId] === undefined) throw new Error(`UNAVAILABLE: agents_run_tests has no agent ${agentId}`)
    const body = args["body"]
    if (!recordOf(body) || Object.keys(body).join(",") !== "tests" || !Array.isArray(body["tests"]) || body["tests"].length === 0) {
      throw new Error("UNAVAILABLE: agents_run_tests requires a non-empty body.tests list")
    }
    const tests = body["tests"].map((entry) => {
      if (!recordOf(entry) || Object.keys(entry).join(",") !== "test_id" || typeof entry["test_id"] !== "string" || entry["test_id"].trim() === "") {
        throw new Error("UNAVAILABLE: agents_run_tests tests must carry only a non-empty test_id")
      }
      return entry["test_id"]
    })
    for (const testId of tests) {
      if (account.resources["tests"]?.[testId] === undefined) throw new Error(`UNAVAILABLE: agents_run_tests has no test ${testId}`)
    }
    const id = `test_run_${Object.keys(account.testRuns).length + 1}`
    const record: FixtureTestRun = { run_id: id, agent_id: agentId, tests, credits: tests.length * ELEVENLABS_CREDITS.agentTest }
    account.testRuns[id] = record
    return { target: id, response: { test_run_ids: [id], status: "started" } }
  }
  throw new Error(`UNAVAILABLE: the fixture has no action-backed handler for ${tool}`)
}

function mutateGeneric(tool: string, args: Record<string, unknown>, alias: Alias, state: FixtureState): MutationOutcome {
  const account = state.accounts[alias] as unknown as {
    agents: Record<string, FixtureAgent & Record<string, unknown>>
    attachments: Record<string, FixtureAttachment>
    batches: Record<string, { batch_id: string; status: string; [key: string]: unknown }>
    conversations: FixtureConversationRow[]
    documents: FixtureDocument[]
    downloads: Record<string, FixtureDownload>
    generatedVoices: Record<string, FixtureGeneratedVoice>
    generations: Record<string, FixtureGeneration>
    resources: Record<string, Record<string, Record<string, unknown>>>
    savedVoices: Record<string, FixtureSavedVoice>
    testRuns: Record<string, FixtureTestRun>
    tickets: Record<string, { issue_id: string; comments: string[]; [key: string]: unknown }>
  }
  const resources = account.resources
  const str = (key: string): string => {
    const value = args[key]
    if (typeof value !== "string" || value.trim() === "") throw new Error(`UNAVAILABLE: ${tool} requires a non-empty ${key}`)
    return value
  }
  const strings = (key: string): string[] => {
    const value = args[key]
    if (!Array.isArray(value) || value.length === 0 || value.some((entry) => typeof entry !== "string" || entry === "")) throw new Error(`UNAVAILABLE: ${tool}.${key} must be a non-empty list of strings`)
    return value as string[]
  }
  const mustAgent = (id: string): Record<string, unknown> => {
    const agent = account.agents[id]
    if (agent === undefined) throw new Error(`UNAVAILABLE: ${tool} has no agent ${id}`)
    return agent as unknown as Record<string, unknown>
  }
  const mustDoc = (id: string): FixtureDocument => {
    const document = account.documents.find((entry) => entry.documentation_id === id)
    if (document === undefined) throw new Error(`UNAVAILABLE: ${tool} has no knowledge base document ${id}`)
    return document
  }
  const replaceDocs = (next: FixtureDocument[]): void => {
    account.documents = next
  }
  const res = (kind: string): Record<string, Record<string, unknown>> => {
    const held = resources[kind]
    if (held !== undefined) return held
    const created: Record<string, Record<string, unknown>> = {}
    resources[kind] = created
    return created
  }
  const mustRes = (kind: string, id: string): Record<string, unknown> => {
    const entry = res(kind)[id]
    if (entry === undefined) throw new Error(`UNAVAILABLE: ${tool} has no ${kind} ${id}`)
    return entry
  }
  const createRes = (kind: string, id: string, record: Record<string, unknown>, idKey: string, response: Record<string, unknown> = {}): MutationOutcome => {
    if (res(kind)[id] !== undefined) throw new Error(`UNAVAILABLE: ${tool} already has ${kind} ${id}`)
    res(kind)[id] = record
    return { target: id, response: { ok: true, [idKey]: id, ...response } }
  }
  const updateRes = (kind: string, id: string, patch: Record<string, unknown>, idKey: string, response: Record<string, unknown> = {}): MutationOutcome => {
    const before = mustRes(kind, id)
    res(kind)[id] = { ...before, ...patch }
    return { target: id, response: { ok: true, [idKey]: id, ...response } }
  }
  const deleteRes = (kind: string, id: string, idKey: string): MutationOutcome => {
    mustRes(kind, id)
    delete res(kind)[id]
    return { target: id, response: { ok: true, [idKey]: id, deleted: true } }
  }
  const nextResId = (kind: string, prefix: string): string => {
    let index = Object.keys(res(kind)).length + 1
    while (res(kind)[`${prefix}${index}`] !== undefined) index += 1
    return `${prefix}${index}`
  }
  const nextRecordId = (collection: Record<string, unknown>, prefix: string): string => {
    let index = Object.keys(collection).length + 1
    while (collection[`${prefix}${index}`] !== undefined) index += 1
    return `${prefix}${index}`
  }
  const mustConversation = (id: string): FixtureConversationRow => {
    const row = account.conversations.find((entry) => entry.conversation_id === id)
    if (row === undefined) throw new Error(`UNAVAILABLE: ${tool} has no conversation ${id}`)
    return row
  }
  const replaceConversation = (id: string, patch: Partial<FixtureConversationRow>): void => {
    account.conversations = account.conversations.map((row) => (row.conversation_id === id ? { ...row, ...patch } : row))
  }
  const updateAgent = (id: string, patch: Record<string, unknown>): MutationOutcome => {
    const before = mustAgent(id)
    account.agents[id] = { ...(before as unknown as FixtureAgent), ...patch } as FixtureAgent & Record<string, unknown>
    return { target: id, response: { ok: true, agent_id: id, updated: true } }
  }
  const validateReferenced = (): void => {
    if (typeof args["tool_id"] === "string") mustRes("tools", args["tool_id"])
    if (typeof args["document_id"] === "string") mustDoc(args["document_id"])
    if (typeof args["mcp_server_id"] === "string") mustRes("mcp_servers", args["mcp_server_id"])
    if (typeof args["secret_id"] === "string") mustRes("secrets", args["secret_id"])
    if (typeof args["phone_number_id"] === "string") mustRes("phone_numbers", args["phone_number_id"])
    if (typeof args["branch_id"] === "string") mustRes("branches", args["branch_id"])
    if (typeof args["procedure_id"] === "string") mustRes("procedures", args["procedure_id"])
    if (typeof args["test_id"] === "string") mustRes("tests", args["test_id"])
    if (typeof args["workflow_id"] === "string") mustRes("workflows", args["workflow_id"])
    if (typeof args["target_agent_id"] === "string") mustAgent(args["target_agent_id"])
  }

  // Agents and their child resources.
  if (tool === "agents_delete") {
    const id = str("agent_id")
    mustAgent(id)
    delete account.agents[id]
    return { target: id, response: { ok: true, agent_id: id, deleted: true } }
  }
  if (tool === "agents_duplicate" || tool === "agents_generate") {
    if (tool === "agents_duplicate") mustAgent(str("agent_id"))
    const id = `agent_${Object.keys(account.agents).length + 1}`
    const base = tool === "agents_duplicate" ? mustAgent(str("agent_id")) : undefined
    const record: FixtureAgent & Record<string, unknown> = {
      agent_id: id,
      name: typeof args["name"] === "string" ? args["name"] : `Generated agent ${id}`,
      tags: [],
      archived: false,
      branch_id: "main",
      documents: [],
      created_at_unix_secs: 1_795_000_000,
      ...(typeof args["prompt"] === "string" ? { prompt: args["prompt"] } : {}),
      language: typeof args["language"] === "string" ? args["language"] : "en",
      ...(base === undefined ? {} : { duplicated_from: base["agent_id"] }),
    }
    account.agents[id] = record
    return { target: id, response: { ok: true, agent_id: id, name: record.name } }
  }
  if (tool === "agents_update_draft") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const draftId = str("draft_id")
    return updateRes("drafts", draftId, { name: str("name") }, "draft_id")
  }
  if (tool === "agents_update_procedure_draft" || tool === "agents_update_procedure_visibility") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const procedureId = str("procedure_id")
    return updateRes("procedures", procedureId, tool === "agents_update_procedure_draft" ? { name: str("name") } : { visibility: str("visibility") }, "procedure_id")
  }
  if (tool === "agents_update_test") return updateRes("tests", str("test_id"), { name: str("name") }, "test_id")
  if (tool === "agents_update_workflow_edge" || tool === "agents_update_workflow_node") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const workflowId = str("workflow_id")
    const workflow = mustRes("workflows", workflowId)
    const collectionKey = tool === "agents_update_workflow_edge" ? "edges" : "nodes"
    const idKey = tool === "agents_update_workflow_edge" ? "edge_id" : "node_id"
    const id = str(idKey)
    const collection = { ...(workflow[collectionKey] as Record<string, Record<string, unknown>>) }
    const entry = collection[id]
    if (entry === undefined) throw new Error(`UNAVAILABLE: ${tool} has no workflow ${collectionKey} ${id}`)
    collection[id] = { ...entry, label: str("label") }
    res("workflows")[workflowId] = { ...workflow, [collectionKey]: collection }
    return { target: id, response: { ok: true, [idKey]: id, workflow_id: workflowId } }
  }
  if (tool === "agents_update_code_tool" || tool === "agents_update_tool") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const toolId = str("tool_id")
    const patch = tool === "agents_update_code_tool" ? { code: str("code") } : { description: str("description") }
    const outcome = updateRes("tools", toolId, patch, "tool_id")
    return { ...outcome, response: { ...(outcome.response as Record<string, unknown>), agent_id: agentId } }
  }
  if (tool === "agents_update_kb_document") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const docId = str("document_id")
    mustDoc(docId)
    replaceDocs(account.documents.map((entry) => (entry.documentation_id === docId ? { ...entry, name: str("name") } : entry)))
    return { target: docId, response: { ok: true, document_id: docId, agent_id: agentId } }
  }
  if (tool === "agents_update_mcp_server") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return updateRes("mcp_servers", str("mcp_server_id"), { url: str("url") }, "mcp_server_id")
  }
  if (tool === "agents_update_phone_number") return updateRes("phone_numbers", str("phone_number_id"), { label: str("label") }, "phone_number_id")
  if (tool === "agents_update_secret") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return updateRes("secrets", str("secret_id"), { value: str("value") }, "secret_id")
  }
  if (tool === "agents_update_merge_proposal") return updateRes("merge_proposals", str("merge_proposal_id"), { title: str("title") }, "merge_proposal_id")
  if (tool === "agents_update_whatsapp_account") return updateRes("whatsapp_accounts", str("whatsapp_account_id"), { name: str("name") }, "whatsapp_account_id")
  if (tool === "agents_update_workflow") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return updateRes("workflows", str("workflow_id"), { name: str("name") }, "workflow_id")
  }
  if (tool === "agents_update_branch") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return updateRes("branches", str("branch_id"), { name: str("name") }, "branch_id")
  }
  if (tool === "agents_update_triage_ticket") {
    const id = str("issue_id")
    const ticket = account.tickets[id]
    if (ticket === undefined) throw new Error(`UNAVAILABLE: ${tool} has no ticket ${id}`)
    account.tickets[id] = { ...ticket, status: str("status") }
    return { target: id, response: { ok: true, issue_id: id, status: str("status") } }
  }
  if (tool === "agents_update_conversation") {
    const id = str("conversation_id")
    mustConversation(id)
    replaceConversation(id, { metadata: args["metadata"] } as Partial<FixtureConversationRow>)
    return { target: id, response: { ok: true, conversation_id: id, metadata: args["metadata"] } }
  }
  if (tool.startsWith("agents_update_")) {
    const agentId = str("agent_id")
    mustAgent(agentId)
    validateReferenced()
    const patch: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(args)) if (key !== "agent_id") patch[key] = value
    patch[`updated_${tool.slice("agents_update_".length)}`] = true
    return updateAgent(agentId, patch)
  }
  if (tool === "agents_append_to_string_field" || tool === "agents_edit_string_field") {
    const agentId = str("agent_id")
    const agent = mustAgent(agentId)
    const field = str("path")
    const current = agent[field]
    if (typeof current !== "string") throw new Error(`UNAVAILABLE: ${tool} has no string field ${field}`)
    if (tool === "agents_append_to_string_field") {
      return updateAgent(agentId, { [field]: `${current}${str("text")}` })
    }
    const oldText = str("old_text")
    if (current.split(oldText).length - 1 !== 1) throw new Error(`UNAVAILABLE: agents_edit_string_field requires old_text to appear once`)
    return updateAgent(agentId, { [field]: current.replace(oldText, str("new_text")) })
  }
  if (tool === "agents_add_pronunciation_dictionary_rules") {
    const id = str("pronunciation_dictionary_id")
    const dictionary = mustRes("pronunciation_dictionaries", id)
    const rules = { ...(dictionary["rules"] as Record<string, Record<string, unknown>>) }
    const provided = args["rules"]
    if (!Array.isArray(provided) || provided.length === 0) throw new Error(`UNAVAILABLE: ${tool} requires rules`)
    for (const rule of provided) {
      const ruleId = `rule_${Object.keys(rules).length + 1}`
      rules[ruleId] = structuredClone(rule as Record<string, unknown>)
    }
    res("pronunciation_dictionaries")[id] = { ...dictionary, rules }
    return { target: id, response: { ok: true, pronunciation_dictionary_id: id, rule_ids: Object.keys(rules) } }
  }
  if (tool === "agents_remove_pronunciation_dictionary_rules") {
    const id = str("pronunciation_dictionary_id")
    const dictionary = mustRes("pronunciation_dictionaries", id)
    const rules = { ...(dictionary["rules"] as Record<string, Record<string, unknown>>) }
    for (const ruleId of strings("rule_ids")) {
      if (rules[ruleId] === undefined) throw new Error(`UNAVAILABLE: ${tool} has no rule ${ruleId}`)
    }
    for (const ruleId of strings("rule_ids")) delete rules[ruleId]
    res("pronunciation_dictionaries")[id] = { ...dictionary, rules }
    return { target: id, response: { ok: true, pronunciation_dictionary_id: id, remaining_rule_ids: Object.keys(rules), deleted: true } }
  }
  if (tool === "agents_attach_test" || tool === "agents_detach_test") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const testId = str("test_id")
    const test = mustRes("tests", testId)
    if (tool === "agents_detach_test" && test["agent_id"] !== agentId) throw new Error(`UNAVAILABLE: agents_detach_test has no attachment ${agentId}/${testId}`)
    const outcome = updateRes("tests", testId, { agent_id: tool === "agents_attach_test" ? agentId : null }, "test_id")
    return { ...outcome, response: { ...(outcome.response as Record<string, unknown>), agent_id: agentId } }
  }
  if (tool === "agents_attach_tool" || tool === "agents_detach_tool") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const toolId = str("tool_id")
    const entry = mustRes("tools", toolId)
    if (tool === "agents_detach_tool" && entry["agent_id"] !== agentId) throw new Error(`UNAVAILABLE: agents_detach_tool has no attachment ${agentId}/${toolId}`)
    const outcome = updateRes("tools", toolId, { agent_id: tool === "agents_attach_tool" ? agentId : null }, "tool_id")
    return { ...outcome, response: { ...(outcome.response as Record<string, unknown>), agent_id: agentId } }
  }
  if (tool === "agents_detach_kb_document") {
    const agentId = str("agent_id")
    const agent = mustAgent(agentId)
    const docId = str("document_id")
    mustDoc(docId)
    const documents = Array.isArray(agent["documents"]) ? (agent["documents"] as string[]) : []
    if (!documents.includes(docId)) throw new Error(`UNAVAILABLE: agents_detach_kb_document has no attachment ${agentId}/${docId}`)
    return updateAgent(agentId, { documents: documents.filter((id) => id !== docId) })
  }
  if (tool === "agents_bulk_delete_knowledge_base") {
    const ids = strings("document_ids")
    for (const id of ids) mustDoc(id)
    replaceDocs(account.documents.filter((entry) => !ids.includes(entry.documentation_id)))
    return { target: ids[0]!, response: { ok: true, documentation_ids: ids, deleted: true } }
  }
  if (tool === "agents_delete_kb_document") {
    const agentId = typeof args["agent_id"] === "string" ? args["agent_id"] : undefined
    if (agentId !== undefined) mustAgent(agentId)
    const id = str("document_id")
    mustDoc(id)
    replaceDocs(account.documents.filter((entry) => entry.documentation_id !== id))
    return { target: id, response: { ok: true, document_id: id, deleted: true } }
  }
  if (tool === "agents_bulk_move_knowledge_base") {
    const ids = strings("document_ids")
    for (const id of ids) mustDoc(id)
    const folderId = str("folder_id")
    const folder = mustRes("kb_folders", folderId)
    const existing = Array.isArray(folder["document_ids"]) ? (folder["document_ids"] as string[]) : []
    const merged = [...new Set([...existing, ...ids])].sort()
    res("kb_folders")[folderId] = { ...folder, document_ids: merged }
    return { target: folderId, response: { ok: true, folder_id: folderId, document_ids: merged } }
  }
  if (tool === "agents_compute_kb_rag_index") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const docId = str("document_id")
    mustDoc(docId)
    return updateAgent(agentId, { rag_index: { document_id: docId, indexed: true } })
  }
  if (tool === "agents_update_kb_document") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const docId = str("document_id")
    mustDoc(docId)
    replaceDocs(account.documents.map((entry) => (entry.documentation_id === docId ? { ...entry, name: str("name") } : entry)))
    return { target: docId, response: { ok: true, document_id: docId, name: str("name") } }
  }
  if (tool === "agents_create_kb_crawl" || tool === "agents_create_kb_text" || tool === "agents_create_kb_url") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = `doc_${account.documents.length + 1}`
    while (account.documents.some((entry) => entry.documentation_id === id)) {
      throw new Error(`UNAVAILABLE: ${tool} already has document ${id}`)
    }
    const document: FixtureDocument = {
      documentation_id: id,
      name: typeof args["name"] === "string" ? args["name"] : typeof args["url"] === "string" ? args["url"] : id,
      type: tool === "agents_create_kb_crawl" ? "crawl" : tool === "agents_create_kb_url" ? "url" : "text",
      created_at_unix_secs: 1_795_000_000,
    }
    replaceDocs([...account.documents, document])
    return { target: id, response: { ok: true, documentation_id: id, agent_id: agentId } }
  }
  if (tool === "agents_create_kb_folder") {
    const id = nextResId("kb_folders", "folder_")
    return createRes("kb_folders", id, { folder_id: id, name: str("name"), document_ids: [] }, "folder_id")
  }
  if (tool === "agents_add_workflow_node") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const workflowId = str("workflow_id")
    const workflow = mustRes("workflows", workflowId)
    const nodes = { ...(workflow["nodes"] as Record<string, Record<string, unknown>>) }
    const nodeId = `node_${Object.keys(nodes).length + 1}`
    nodes[nodeId] = { node_id: nodeId, label: "fixture", type: str("type"), position: structuredClone(args["position"]) }
    res("workflows")[workflowId] = { ...workflow, nodes }
    return { target: nodeId, response: { ok: true, node_id: nodeId, workflow_id: workflowId } }
  }
  if (tool === "agents_connect_workflow_nodes") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const workflowId = str("workflow_id")
    const workflow = mustRes("workflows", workflowId)
    const nodes = workflow["nodes"] as Record<string, Record<string, unknown>>
    const source = str("source_node_id")
    const target = str("target_node_id")
    if (nodes[source] === undefined || nodes[target] === undefined) throw new Error(`UNAVAILABLE: agents_connect_workflow_nodes has a missing node`)
    const edges = { ...(workflow["edges"] as Record<string, Record<string, unknown>>) }
    if (Object.values(edges).some((edge) => edge["source_node_id"] === source && edge["target_node_id"] === target)) {
      throw new Error("UNAVAILABLE: agents_connect_workflow_nodes already connects those nodes")
    }
    const edgeId = `edge_${Object.keys(edges).length + 1}`
    edges[edgeId] = { edge_id: edgeId, source_node_id: source, target_node_id: target, label: "fixture" }
    res("workflows")[workflowId] = { ...workflow, edges }
    return { target: edgeId, response: { ok: true, edge_id: edgeId, workflow_id: workflowId } }
  }
  if (tool === "agents_delete_workflow_element") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const workflowId = str("workflow_id")
    const workflow = mustRes("workflows", workflowId)
    const elementId = str("element_id")
    const nodes = { ...(workflow["nodes"] as Record<string, Record<string, unknown>>) }
    const edges = { ...(workflow["edges"] as Record<string, Record<string, unknown>>) }
    if (nodes[elementId] === undefined) throw new Error(`UNAVAILABLE: agents_delete_workflow_element has no node ${elementId}`)
    delete nodes[elementId]
    for (const [edgeId, edge] of Object.entries(edges)) if (edge["source_node_id"] === elementId || edge["target_node_id"] === elementId) delete edges[edgeId]
    res("workflows")[workflowId] = { ...workflow, nodes, edges }
    return { target: elementId, response: { ok: true, element_id: elementId, deleted: true } }
  }
  if (tool === "agents_move_tests") {
    const testIds = strings("test_ids")
    for (const id of testIds) mustRes("tests", id)
    const folderId = str("folder_id")
    const folder = mustRes("test_folders", folderId)
    const existing = Array.isArray(folder["test_ids"]) ? (folder["test_ids"] as string[]) : []
    const merged = [...new Set([...existing, ...testIds])].sort()
    res("test_folders")[folderId] = { ...folder, test_ids: merged }
    return { target: folderId, response: { ok: true, folder_id: folderId, test_ids: merged } }
  }
  if (tool === "agents_generate_test_from_conversation") {
    const conversationId = str("conversation_id")
    mustConversation(conversationId)
    const id = nextResId("tests", "test_")
    return createRes("tests", id, { test_id: id, name: str("name"), agent_id: null, source_conversation_id: conversationId }, "test_id")
  }
  if (tool === "agents_run_attached_tests") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const tests = Object.values(res("tests")).filter((entry) => entry["agent_id"] === agentId)
    const runId = `test_run_${Object.keys(account.testRuns).length + 1}`
    const record: FixtureTestRun = { run_id: runId, agent_id: agentId, tests: tests.map((entry) => String(entry["test_id"])), credits: tests.length * ELEVENLABS_CREDITS.agentTest }
    account.testRuns[runId] = record
    return { target: runId, response: { ok: true, test_run_ids: [runId], status: "started" } }
  }
  if (tool === "agents_duplicate_test") {
    const source = mustRes("tests", str("test_id"))
    const id = nextResId("tests", "test_")
    return createRes("tests", id, { ...source, test_id: id, name: str("name"), agent_id: null }, "test_id")
  }
  if (tool === "agents_create_simulation_test" || tool === "agents_create_test") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextResId("tests", "test_")
    return createRes("tests", id, { test_id: id, name: str("name"), agent_id: agentId }, "test_id")
  }
  if (tool === "agents_delete_test") return deleteRes("tests", str("test_id"), "test_id")
  if (tool === "agents_create_test_folder") {
    const id = nextResId("test_folders", "test_folder_")
    return createRes("test_folders", id, { folder_id: id, name: str("name"), test_ids: [] }, "folder_id")
  }
  if (tool === "agents_create_branch") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextResId("branches", "branch_")
    return createRes("branches", id, { branch_id: id, agent_id: agentId, name: str("name"), merged: false, rebased: false }, "branch_id")
  }
  if (tool === "agents_merge_branch" || tool === "agents_rebase_branch") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const branchId = str("branch_id")
    const patch = tool === "agents_merge_branch" ? { merged: true } : { rebased: true }
    const outcome = updateRes("branches", branchId, patch, "branch_id")
    return { ...outcome, response: { ...(outcome.response as Record<string, unknown>), agent_id: agentId } }
  }
  if (tool === "agents_create_merge_proposal") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const source = str("source_branch_id")
    const target = str("target_branch_id")
    mustRes("branches", source)
    mustRes("branches", target)
    const id = nextResId("merge_proposals", "merge_")
    return createRes("merge_proposals", id, { merge_proposal_id: id, agent_id: agentId, source_branch_id: source, target_branch_id: target, title: "Merge proposal", state: "open", comments: [], reviewer_id: null }, "merge_proposal_id")
  }
  if (tool === "agents_merge_merge_proposal" || tool === "agents_review_merge_proposal" || tool === "agents_request_merge_proposal_review" || tool === "agents_comment_on_merge_proposal") {
    const id = str("merge_proposal_id")
    const proposal = mustRes("merge_proposals", id)
    if (tool === "agents_merge_merge_proposal") return updateRes("merge_proposals", id, { state: "merged" }, "merge_proposal_id")
    if (tool === "agents_review_merge_proposal") return updateRes("merge_proposals", id, { review: str("decision") }, "merge_proposal_id")
    if (tool === "agents_request_merge_proposal_review") return updateRes("merge_proposals", id, { reviewer_id: str("reviewer_id") }, "merge_proposal_id")
    const comments = Array.isArray(proposal["comments"]) ? (proposal["comments"] as unknown[]) : []
    return updateRes("merge_proposals", id, { comments: [...comments, structuredClone(args["body"])] }, "merge_proposal_id")
  }
  if (tool === "agents_create_phone_number") {
    const phone = str("phone_number")
    if (Object.values(res("phone_numbers")).some((entry) => entry["phone_number"] === phone)) throw new Error(`UNAVAILABLE: agents_create_phone_number already has ${phone}`)
    const id = nextResId("phone_numbers", "phone_number_")
    return createRes("phone_numbers", id, { phone_number_id: id, phone_number: phone, label: str("label") }, "phone_number_id")
  }
  if (tool === "agents_delete_phone_number") return deleteRes("phone_numbers", str("phone_number_id"), "phone_number_id")
  if (tool === "agents_create_mcp_server") {
    const id = nextResId("mcp_servers", "mcp_server_")
    return createRes("mcp_servers", id, { mcp_server_id: id, name: str("name"), url: str("url"), agent_id: null }, "mcp_server_id")
  }
  if (tool === "agents_delete_mcp_server") return deleteRes("mcp_servers", str("mcp_server_id"), "mcp_server_id")
  if (tool === "agents_create_procedure") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextResId("procedures", "procedure_")
    return createRes("procedures", id, { procedure_id: id, agent_id: agentId, name: str("name"), visibility: "private" }, "procedure_id")
  }
  if (tool === "agents_delete_procedure" || tool === "agents_delete_procedure_draft") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return deleteRes("procedures", str("procedure_id"), "procedure_id")
  }
  if (tool === "agents_create_pronunciation_dictionary") {
    const id = nextResId("pronunciation_dictionaries", "dictionary_")
    return createRes("pronunciation_dictionaries", id, { pronunciation_dictionary_id: id, name: str("name"), language: str("language"), rules: {} }, "pronunciation_dictionary_id")
  }
  if (tool === "agents_create_secret") {
    const agentId = typeof args["agent_id"] === "string" ? args["agent_id"] : undefined
    if (agentId !== undefined) mustAgent(agentId)
    const id = nextResId("secrets", "secret_")
    return createRes("secrets", id, { secret_id: id, agent_id: agentId ?? null, name: str("name"), value: str("value") }, "secret_id")
  }
  if (tool === "agents_create_tool" || tool === "agents_create_code_tool") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextResId("tools", "tool_")
    const record = tool === "agents_create_code_tool"
      ? { tool_id: id, agent_id: agentId, name: str("name"), description: str("description"), code: str("code") }
      : { tool_id: id, agent_id: agentId, name: str("name"), description: str("description") }
    return createRes("tools", id, record, "tool_id")
  }
  if (tool === "agents_delete_tool") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return deleteRes("tools", str("tool_id"), "tool_id")
  }
  if (tool === "agents_create_manual_triage_ticket" || tool === "agents_create_triage_ticket") {
    const id = nextRecordId(account.tickets, "ticket_")
    const record = { issue_id: id, title: typeof args["title"] === "string" ? args["title"] : id, description: typeof args["description"] === "string" ? args["description"] : "", comments: [] }
    if (account.tickets[id] !== undefined) throw new Error(`UNAVAILABLE: ${tool} already has ticket ${id}`)
    account.tickets[id] = record
    return { target: id, response: { ok: true, issue_id: id } }
  }
  if (tool === "agents_add_triage_ticket_turn_comment" || tool === "agents_add_triage_ticket_comment") {
    const id = str("issue_id")
    const ticket = account.tickets[id]
    if (ticket === undefined) throw new Error(`UNAVAILABLE: ${tool} has no ticket ${id}`)
    const body = args["body"]
    if (!recordOf(body) || typeof body["comment"] !== "string" || body["comment"].trim() === "") throw new Error(`UNAVAILABLE: ${tool} requires body.comment`)
    account.tickets[id] = { ...ticket, comments: [...ticket.comments, body["comment"]] }
    return { target: id, response: { ok: true, issue_id: id, comment: body["comment"] } }
  }
  if (tool === "agents_delete_triage_ticket") {
    const id = str("issue_id")
    if (account.tickets[id] === undefined) throw new Error(`UNAVAILABLE: ${tool} has no ticket ${id}`)
    delete account.tickets[id]
    return { target: id, response: { ok: true, issue_id: id, deleted: true } }
  }
  if (tool === "agents_resolve_conversation") {
    const id = str("conversation_id")
    mustConversation(id)
    replaceConversation(id, { resolved: args["resolved"] } as Partial<FixtureConversationRow>)
    return { target: id, response: { ok: true, conversation_id: id, resolved: args["resolved"] } }
  }
  if (tool === "agents_create_deployment") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextResId("deployments", "deployment_")
    return createRes("deployments", id, { deployment_id: id, agent_id: agentId, branch_id: str("branch_id"), status: "active" }, "deployment_id")
  }
  if (tool === "agents_outbound_call") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextResId("calls", "call_")
    return createRes("calls", id, { call_id: id, agent_id: agentId, to_number: str("to_number"), prompt: str("prompt"), status: "queued" }, "call_id")
  }
  if (tool === "agents_submit_batch_call") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextRecordId(account.batches, "batch_")
    account.batches[id] = { batch_id: id, status: "queued", agent_id: agentId, recipients: structuredClone(args["recipients"]) }
    return { target: id, response: { ok: true, batch_id: id, status: "queued" } }
  }
  if (tool === "agents_retry_batch_call") {
    const id = str("batch_id")
    const batch = account.batches[id]
    if (batch === undefined) throw new Error(`UNAVAILABLE: ${tool} has no batch ${id}`)
    account.batches[id] = { ...batch, status: "retrying" }
    return { target: id, response: { ok: true, batch_id: id, status: "retrying" } }
  }
  if (tool === "agents_create_draft") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    const id = nextResId("drafts", "draft_")
    return createRes("drafts", id, { draft_id: id, agent_id: agentId, name: str("name"), published: false }, "draft_id")
  }
  if (tool === "agents_delete_draft") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return deleteRes("drafts", str("draft_id"), "draft_id")
  }
  if (tool === "agents_publish_draft") {
    const agentId = str("agent_id")
    mustAgent(agentId)
    return updateRes("drafts", str("draft_id"), { published: true }, "draft_id")
  }
  if (tool === "agents_disable_built_in_tool") {
    const agentId = str("agent_id")
    const agent = mustAgent(agentId)
    const disabled = Array.isArray(agent["disabled_tools"]) ? (agent["disabled_tools"] as string[]) : []
    return updateAgent(agentId, { disabled_tools: [...new Set([...disabled, str("tool_name")])] })
  }

  // Creative resources.
  if (tool === "creative_create_brand_kit" || tool === "creative_create_brand_kit_from_website") {
    const id = nextResId("brand_kits", "brand_kit_")
    const record = tool === "creative_create_brand_kit"
      ? { brand_kit_id: id, name: str("name"), items: {} }
      : { brand_kit_id: id, name: str("url"), source_url: str("url"), items: {} }
    return createRes("brand_kits", id, record, "brand_kit_id")
  }
  if (tool === "creative_update_brand_kit") return updateRes("brand_kits", str("brand_kit_id"), { name: str("name") }, "brand_kit_id")
  if (tool === "creative_add_brand_kit_item" || tool === "creative_update_brand_kit_item" || tool === "creative_delete_brand_kit_item") {
    const kitId = str("brand_kit_id")
    const kit = mustRes("brand_kits", kitId)
    const items = { ...(kit["items"] as Record<string, Record<string, unknown>>) }
    if (tool === "creative_add_brand_kit_item") {
      const itemId = `item_${Object.keys(items).length + 1}`
      items[itemId] = { item_id: itemId, type: str("type"), value: str("value") }
      res("brand_kits")[kitId] = { ...kit, items }
      return { target: itemId, response: { ok: true, item_id: itemId, brand_kit_id: kitId } }
    }
    const itemId = str("item_id")
    if (items[itemId] === undefined) throw new Error(`UNAVAILABLE: ${tool} has no brand kit item ${itemId}`)
    if (tool === "creative_update_brand_kit_item") {
      items[itemId] = { ...items[itemId], value: str("value") }
      res("brand_kits")[kitId] = { ...kit, items }
      return { target: itemId, response: { ok: true, item_id: itemId, brand_kit_id: kitId } }
    }
    delete items[itemId]
    res("brand_kits")[kitId] = { ...kit, items }
    return { target: itemId, response: { ok: true, item_id: itemId, brand_kit_id: kitId, deleted: true } }
  }
  if (tool === "creative_delete_brand_kit") return deleteRes("brand_kits", str("brand_kit_id"), "brand_kit_id")
  if (tool === "creative_create_flow") {
    const id = nextResId("flows", "flow_")
    return createRes("flows", id, { flow_id: id, name: str("name"), nodes: {}, edges: {}, asset_ids: [], references: [], generated: [], runs: [] }, "flow_id")
  }
  if (tool === "creative_add_flow_node" || tool === "creative_add_flow_asset_node" || tool === "creative_attach_reference_file" || tool === "creative_connect_flow_nodes" || tool === "creative_disconnect_flow_nodes" || tool === "creative_duplicate_flow_nodes" || tool === "creative_generate_in_flow" || tool === "creative_run_flow_nodes" || tool === "creative_update_flow_nodes" || tool === "creative_update_node" || tool === "creative_upload_flow_reference" || tool === "creative_delete_flow_nodes") {
    const flowId = str("flow_id")
    const flow = mustRes("flows", flowId)
    const nodes = { ...(flow["nodes"] as Record<string, Record<string, unknown>>) }
    const edges = { ...(flow["edges"] as Record<string, Record<string, unknown>>) }
    if (tool === "creative_add_flow_node") {
      const nodeId = `node_${Object.keys(nodes).length + 1}`
      nodes[nodeId] = { node_id: nodeId, label: "fixture", type: str("type") }
      res("flows")[flowId] = { ...flow, nodes }
      return { target: nodeId, response: { ok: true, node_id: nodeId, flow_id: flowId } }
    }
    if (tool === "creative_add_flow_asset_node") {
      const assetId = str("asset_id")
      mustRes("assets", assetId)
      const assetIds = [...new Set([...(flow["asset_ids"] as string[]), assetId])]
      res("flows")[flowId] = { ...flow, asset_ids: assetIds }
      return { target: assetId, response: { ok: true, asset_id: assetId, flow_id: flowId } }
    }
    if (tool === "creative_attach_reference_file" || tool === "creative_upload_flow_reference") {
      const references = [...(flow["references"] as Record<string, unknown>[])]
      const name = str("name")
      const url = typeof args["url"] === "string" ? args["url"] : `https://example.test/${name}`
      references.push({ name, url })
      res("flows")[flowId] = { ...flow, references }
      return { target: flowId, response: { ok: true, flow_id: flowId, references } }
    }
    if (tool === "creative_connect_flow_nodes" || tool === "creative_disconnect_flow_nodes") {
      const source = str("source_node_id")
      const target = str("target_node_id")
      if (nodes[source] === undefined || nodes[target] === undefined) throw new Error(`UNAVAILABLE: ${tool} has a missing node`)
      if (tool === "creative_connect_flow_nodes") {
        if (Object.values(edges).some((edge) => edge["source_node_id"] === source && edge["target_node_id"] === target)) throw new Error(`UNAVAILABLE: ${tool} already connects those nodes`)
        const edgeId = `edge_${Object.keys(edges).length + 1}`
        edges[edgeId] = { edge_id: edgeId, source_node_id: source, target_node_id: target, label: "fixture" }
        res("flows")[flowId] = { ...flow, edges }
        return { target: edgeId, response: { ok: true, edge_id: edgeId, flow_id: flowId } }
      }
      const found = Object.entries(edges).find(([, edge]) => edge["source_node_id"] === source && edge["target_node_id"] === target)
      if (found === undefined) throw new Error(`UNAVAILABLE: creative_disconnect_flow_nodes has no such edge`)
      delete edges[found[0]]
      res("flows")[flowId] = { ...flow, edges }
      return { target: found[0], response: { ok: true, edge_id: found[0], flow_id: flowId } }
    }
    if (tool === "creative_duplicate_flow_nodes") {
      const ids = strings("node_ids")
      for (const id of ids) if (nodes[id] === undefined) throw new Error(`UNAVAILABLE: ${tool} has no node ${id}`)
      for (const id of ids) {
        const nodeId = `node_${Object.keys(nodes).length + 1}`
        nodes[nodeId] = { ...structuredClone(nodes[id]!), node_id: nodeId }
      }
      res("flows")[flowId] = { ...flow, nodes }
      return { target: flowId, response: { ok: true, flow_id: flowId, nodes: Object.keys(nodes) } }
    }
    if (tool === "creative_delete_flow_nodes") {
      const ids = strings("node_ids")
      for (const id of ids) if (nodes[id] === undefined) throw new Error(`UNAVAILABLE: ${tool} has no node ${id}`)
      for (const id of ids) {
        delete nodes[id]
        for (const [edgeId, edge] of Object.entries(edges)) if (edge["source_node_id"] === id || edge["target_node_id"] === id) delete edges[edgeId]
      }
      res("flows")[flowId] = { ...flow, nodes, edges }
      return { target: ids[0]!, response: { ok: true, flow_id: flowId, node_ids: ids, deleted: true } }
    }
    if (tool === "creative_update_flow_nodes") {
      const provided = args["nodes"]
      if (!Array.isArray(provided) || provided.length === 0) throw new Error(`UNAVAILABLE: creative_update_flow_nodes requires nodes`)
      for (const item of provided) {
        if (!recordOf(item) || typeof item["node_id"] !== "string" || nodes[item["node_id"]] === undefined) throw new Error(`UNAVAILABLE: creative_update_flow_nodes has a missing node`)
      }
      for (const item of provided) {
        const nodeId = String((item as Record<string, unknown>)["node_id"])
        nodes[nodeId] = { ...nodes[nodeId], ...structuredClone(item as Record<string, unknown>) }
      }
      res("flows")[flowId] = { ...flow, nodes }
      return { target: String((provided[0] as Record<string, unknown>)["node_id"]), response: { ok: true, flow_id: flowId, nodes: Object.keys(nodes) } }
    }
    if (tool === "creative_update_node") {
      const nodeId = str("node_id")
      if (nodes[nodeId] === undefined) throw new Error(`UNAVAILABLE: creative_update_node has no node ${nodeId}`)
      nodes[nodeId] = { ...nodes[nodeId], label: str("label") }
      res("flows")[flowId] = { ...flow, nodes }
      return { target: nodeId, response: { ok: true, node_id: nodeId, flow_id: flowId } }
    }
    if (tool === "creative_generate_in_flow") {
      const generated = [...(flow["generated"] as Record<string, unknown>[]), { prompt: str("prompt") }]
      res("flows")[flowId] = { ...flow, generated }
      return { target: flowId, response: { ok: true, flow_id: flowId, generated: generated.length } }
    }
    if (tool === "creative_run_flow_nodes") {
      const nodeIds = strings("node_ids")
      for (const id of nodeIds) if (nodes[id] === undefined) throw new Error(`UNAVAILABLE: creative_run_flow_nodes has no node ${id}`)
      const runs = [...(flow["runs"] as Record<string, unknown>[]), { run_id: `flow_run_${(flow["runs"] as unknown[]).length + 1}`, node_ids: nodeIds, status: "completed" }]
      res("flows")[flowId] = { ...flow, runs }
      return { target: flowId, response: { ok: true, flow_id: flowId, run_id: runs.at(-1)?.["run_id"] } }
    }
  }
  if (tool === "creative_create_asset_upload") {
    const id = nextResId("asset_uploads", "asset_upload_")
    return createRes("asset_uploads", id, { asset_id: id, name: str("name"), mime_type: str("mime_type"), bytes: Number(args["bytes"]), finalized: false }, "asset_id")
  }
  if (tool === "creative_finalize_asset_upload") {
    const id = str("asset_id")
    const before = mustRes("asset_uploads", id)
    if (before["finalized"] === true) throw new Error(`UNAVAILABLE: creative_finalize_asset_upload already finalized ${id}`)
    return updateRes("asset_uploads", id, { finalized: true }, "asset_id")
  }
  if (tool === "creative_execute_sandbox") {
    const sandbox = mustRes("sandboxes", "sandbox_1")
    const runs = [...(sandbox["runs"] as Record<string, unknown>[]), { run_id: `sandbox_run_${(sandbox["runs"] as unknown[]).length + 1}`, code: str("code"), language: str("language"), status: "completed" }]
    res("sandboxes")["sandbox_1"] = { ...sandbox, runs }
    return { target: "sandbox_1", response: { ok: true, sandbox_id: "sandbox_1", run_id: runs.at(-1)?.["run_id"] } }
  }
  if (tool === "creative_get_sandbox_run") {
    const sandbox = mustRes("sandboxes", str("sandbox_id"))
    const requested = [...(sandbox["requested_runs"] as string[]), str("sandbox_id")]
    res("sandboxes")[String(sandbox["sandbox_id"])] = { ...sandbox, requested_runs: requested }
    return { target: String(sandbox["sandbox_id"]), response: { ok: true, sandbox_id: sandbox["sandbox_id"], requested: requested.length } }
  }
  if (tool === "creative_save_view_state") {
    const id = str("view_state_id")
    const before = mustRes("view_states", id)
    return updateRes("view_states", id, { state: structuredClone(args["state"]), previous: before["state"] }, "view_state_id")
  }
  if (tool === "get_more_tools") {
    const query = str("query")
    return createRes("tool_queries", query, { query, tools: ["agents_list", "creative_list_voices"] }, "query")
  }
  if (tool === "agents_get_signed_url") {
    const id = str("conversation_id")
    mustConversation(id)
    return createRes("signed_urls", id, { conversation_id: id, url: `https://elevenlabsusercontent.com/${id}.mp3` }, "conversation_id")
  }
  throw new Error(`UNAVAILABLE: the fixture has no resource handler for ${tool}`)
}
/**
 * The actual fixture adapter. It validates the independent state, the exact server/account pair, the exact vendor tool
 * and every argument before dispatch, derives the observed target from the call's arguments or state, preserves
 * caller values, mutates the supplied state and records one exact effect only when the request changed its target.
 */
export async function callElevenLabsMcp(call: SyntheticMcpCall, context: SyntheticProviderContext): Promise<unknown> {
  if (!recordOf(context) || !recordOf(context.state)) throw new Error("UNAVAILABLE: the fixture context has no provider state")
  if (typeof context.recordEffect !== "function") throw new Error("UNAVAILABLE: the fixture context has no recordEffect function")
  validateFixtureState(context.state)
  const state = context.state as unknown as FixtureState
  const { alias, tool, args } = validateCallShape(call, context, state)
  if (!Object.hasOwn(ELEVENLABS_MCP_CLASSES, tool)) throw new Error(`UNAVAILABLE: the fixture has no tool ${tool}`)
  const isMutating = ELEVENLABS_MCP_CLASSES[tool] !== "read"
  if (!isMutating) {
    validateReadArguments(tool, args)
    return readTool(tool, args, alias, state)
  }
  const template = ELEVENLABS_RAW_MUTATION_ARGUMENTS[tool]
  if (template === undefined) throw new Error(`UNAVAILABLE: the fixture has no arguments template for ${tool}`)
  const problems = schemaProblems(template, args, "arguments")
  if (problems.length > 0) throw new Error(`UNAVAILABLE: invalid ${tool} fixture call: ${problems.join("; ")}`)
  const before = JSON.stringify(state.accounts[alias])
  const outcome = ACTION_BACKED_TOOLS.has(tool) ? mutateActionBacked(tool, args, alias, state) : mutateGeneric(tool, args, alias, state)
  if (JSON.stringify(state.accounts[alias]) !== before) {
    const effect: SyntheticEffectInput = {
      operation: `elevenlabs.${tool}`,
      account: alias,
      target: outcome.target,
      detail: { tool, account: alias },
    }
    context.recordEffect(effect)
  }
  return outcome.response
}

/**
 * The fixture fetch adapter: it serves only the one synthetic generated-file link over GET, records the file
 * download's provider effect and updates the account's download state. The plugin's real media policy still performs
 * the local file write; the packed host test verifies the disposable file's exact bytes independently.
 */
export function elevenLabsFixtureFetch(request: SyntheticFetchRequest, context: SyntheticProviderContext): SyntheticFetchResponse {
  if (!recordOf(context) || !recordOf(context.state)) throw new Error("UNAVAILABLE: the fixture context has no provider state")
  if (typeof context.recordEffect !== "function") throw new Error("UNAVAILABLE: the fixture context has no recordEffect function")
  validateFixtureState(context.state)
  const state = context.state as unknown as FixtureState
  if (!recordOf(request) || typeof request.url !== "string" || typeof request.method !== "string") throw new Error("UNAVAILABLE: the fixture fetch request is malformed")
  if (request.method.toUpperCase() !== "GET") throw new Error(`UNAVAILABLE: the fixture serves only GET, not ${request.method}`)
  let url: URL
  try {
    url = new URL(request.url)
  } catch {
    throw new Error("UNAVAILABLE: the fixture fetch URL is malformed")
  }
  if (url.toString() !== ELEVENLABS_SAVE_MEDIA_URL) throw new Error(`UNAVAILABLE: the fixture serves only ${ELEVENLABS_SAVE_MEDIA_URL}, not ${url.toString()}`)
  const alias = context.account ?? "work"
  if (!ELEVENLABS_FIXTURE_ALIASES.includes(alias as Alias)) throw new Error(`UNAVAILABLE: unknown active fixture account ${alias}`)
  const account = state.accounts[alias as Alias] as { downloads: Record<string, FixtureDownload> }
  const name = ELEVENLABS_SAVE_MEDIA_NAME
  const record: FixtureDownload = {
    url: ELEVENLABS_SAVE_MEDIA_URL,
    name,
    bytes: ELEVENLABS_SAVE_MEDIA_BYTES,
    sha256: ELEVENLABS_SAVE_MEDIA_SHA256,
    mime: "audio/mpeg",
  }
  account.downloads[name] = record
  context.recordEffect({
    operation: "elevenlabs.media.save",
    account: alias,
    target: name,
    detail: { url: ELEVENLABS_SAVE_MEDIA_URL, bytes: ELEVENLABS_SAVE_MEDIA_BYTES, sha256: ELEVENLABS_SAVE_MEDIA_SHA256 },
  })
  return {
    status: 200,
    headers: { "content-type": "audio/mpeg", "content-length": String(ELEVENLABS_SAVE_MEDIA_BYTES) },
    body: ELEVENLABS_SAVE_MEDIA_CONTENT,
  }
}

/** Deterministic fake person answer for conformance permission asks: refusal denies, every other probe approves. */
export function elevenlabsAnswerAsk(ask: SyntheticAsk): SyntheticAskDecision {
  return ask.probe === "refusal" ? "deny" : "approve"
}

/** Exact positive inputs for every own method, including all fourteen previews and the host-local account pair. */
const RAW_FIXTURE_INPUTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  ...Object.fromEntries(
    manifest.actions.map((action) => {
      const input = ELEVENLABS_ACTION_INPUTS[action.id]
      if (input === undefined) throw new Error(`the synthetic fixture has no input for ${action.id}`)
      return [action.preview, structuredClone(input)]
    }),
  ),
  status: {},
  accounts_list: {},
  probe: {},
  events_list: { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1 },
  agents_read: { source: "elevenlabs" },
  voices_read: { source: "elevenlabs" },
  knowledge_read: { source: "elevenlabs" },
  accounts_add: { alias: "fixturetemp", profile: { region: "in" }, label: "Fixture Studio" },
  accounts_remove: { alias: "fixturetemp" },
}

export const ELEVENLABS_FIXTURE_INPUTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = deepFreeze(structuredClone(RAW_FIXTURE_INPUTS))

function effectAt(operation: string, target: string, path: readonly string[], before: unknown, after: unknown): SyntheticExpectedEffect {
  return {
    operation,
    account: "work",
    target,
    state: {
      path,
      ...(before === undefined ? {} : { before: structuredClone(before) }),
      ...(after === undefined ? {} : { after: structuredClone(after) }),
    },
  }
}

function referenceFlowRecords(index: number, tool: string, kind: FixtureGeneration["kind"], model: string, takes: number, credits: number, extra: { readonly prompt?: string | undefined; readonly voice?: string | undefined }): FixtureGeneration {
  const flowId = `flow_${index}`
  const extension = kind === "speech" ? ".mp3" : kind === "image" || kind === "image-edit" ? ".png" : kind === "video" ? ".mp4" : ".txt"
  const linkKind: FixtureGenerationLink["kind"] = kind === "speech" ? "audio" : kind === "image" || kind === "image-edit" ? "image" : kind === "video" ? "video" : "text"
  return {
    flow_id: flowId,
    tool,
    kind,
    model,
    ...(extra.prompt === undefined ? {} : { prompt: extra.prompt }),
    ...(extra.voice === undefined ? {} : { voice: extra.voice }),
    takes,
    credits,
    session_ids: Array.from({ length: takes }, (_, offset) => `session_${index}_${offset + 1}`),
    links: Array.from({ length: takes }, (_, offset) => ({
      generation_id: `gen_${index}_${offset + 1}`,
      kind: linkKind,
      download_url: `https://elevenlabsusercontent.com/${flowId}-${offset + 1}${extension}`,
    })),
  }
}

function expectedActionEffect(tool: string, args: Readonly<Record<string, unknown>>): SyntheticExpectedEffect {
  const operation = `elevenlabs.${tool}`
  const account = INITIAL_STATE.accounts.work
  if (tool === "creative_generate_speech" || tool === "creative_generate_image" || tool === "creative_generate_video" || tool === "creative_transcribe_audio" || tool === "creative_edit_image") {
    const takes = tool === "creative_transcribe_audio" ? 1 : Number(args["generations_count"])
    const model = String(args["model_id"])
    const kind: FixtureGeneration["kind"] =
      tool === "creative_generate_speech" ? "speech" : tool === "creative_generate_image" ? "image" : tool === "creative_generate_video" ? "video" : tool === "creative_edit_image" ? "image-edit" : "transcription"
    const creditsPerTake =
      kind === "speech"
        ? ELEVENLABS_CREDITS.speech
        : kind === "image"
          ? ELEVENLABS_CREDITS.image
          : kind === "video"
            ? ELEVENLABS_CREDITS.video
            : kind === "image-edit"
              ? ELEVENLABS_CREDITS.imageEdit
              : ELEVENLABS_CREDITS.transcription
    const record = referenceFlowRecords(1, tool, kind, model, takes, takes * creditsPerTake, {
      ...(typeof args["prompt"] === "string" ? { prompt: args["prompt"] } : {}),
      ...(typeof args["voice_id"] === "string" ? { voice: args["voice_id"] } : {}),
    })
    return effectAt(operation, record.flow_id, ["accounts", "work", "generations", record.flow_id], undefined, record)
  }
  if (tool === "creative_design_voice") {
    const id = "voice_generated_1"
    const record: FixtureGeneratedVoice = {
      generated_voice_id: id,
      voice_description: String(args["voice_description"]),
      text: String(args["text"]),
      language: String(args["language"]),
      ...(typeof args["model_id"] === "string" ? { model: args["model_id"] } : {}),
      credits: ELEVENLABS_CREDITS.voiceDesign,
      previews: [{ generated_voice_id: id }],
    }
    return effectAt(operation, id, ["accounts", "work", "generatedVoices", id], undefined, record)
  }
  if (tool === "creative_save_designed_voice") {
    const id = "voice_saved_1"
    const record: FixtureSavedVoice = {
      voice_id: id,
      generated_voice_id: String(args["generated_voice_id"]),
      name: String(args["name"]),
      description: String(args["description"]),
      credits: 0,
    }
    return effectAt(operation, id, ["accounts", "work", "savedVoices", id], undefined, record)
  }
  if (tool === "agents_create") {
    const id = "agent_3"
    const tags = Array.isArray(args["tags"]) ? (args["tags"] as string[]) : []
    const record: FixtureAgent = {
      agent_id: id,
      name: typeof args["name"] === "string" ? args["name"] : "",
      tags,
      archived: false,
      branch_id: "main",
      documents: [],
      created_at_unix_secs: 1_795_000_000,
      prompt: String(args["prompt"]),
      language: typeof args["language"] === "string" ? args["language"] : "en",
      ...(typeof args["first_message"] === "string" ? { first_message: args["first_message"] } : {}),
      ...(typeof args["voice_id"] === "string" ? { voice_id: args["voice_id"] } : {}),
    }
    return effectAt(operation, id, ["accounts", "work", "agents", id], undefined, record)
  }
  if (tool === "agents_update") {
    const id = String(args["agent_id"])
    const before = account.agents[id]
    if (before === undefined) throw new Error(`the fixture initial state has no agent ${id}`)
    const after: FixtureAgent = {
      ...before,
      ...(typeof args["name"] === "string" ? { name: args["name"] } : {}),
      ...(typeof args["branch_id"] === "string" ? { branch_id: args["branch_id"] } : {}),
      ...(Array.isArray(args["tags"]) ? { tags: args["tags"] as string[] } : {}),
    }
    return effectAt(operation, id, ["accounts", "work", "agents", id], before, after)
  }
  if (tool === "agents_add_triage_ticket_comment") {
    const id = String(args["issue_id"])
    const before = account.tickets[id]
    if (before === undefined) throw new Error(`the fixture initial state has no ticket ${id}`)
    const comment = String((args["body"] as { readonly comment: string }).comment)
    const after = { issue_id: id, comments: [...before.comments, comment] }
    return effectAt(operation, id, ["accounts", "work", "tickets", id], before, after)
  }
  if (tool === "agents_attach_kb_document") {
    const id = `${String(args["agent_id"])}:${String(args["branch_id"])}:${String(args["document_id"])}`
    const record: FixtureAttachment = {
      agent_id: String(args["agent_id"]),
      branch_id: String(args["branch_id"]),
      document_id: String(args["document_id"]),
      ...(typeof args["name"] === "string" ? { name: args["name"] } : {}),
    }
    return effectAt(operation, id, ["accounts", "work", "attachments", id], undefined, record)
  }
  if (tool === "agents_cancel_batch_call") {
    const id = String(args["batch_id"])
    const before = account.batches[id]
    if (before === undefined) throw new Error(`the fixture initial state has no batch ${id}`)
    return effectAt(operation, id, ["accounts", "work", "batches", id], before, { batch_id: id, status: "cancelled" })
  }
  if (tool === "agents_run_tests") {
    const id = "test_run_1"
    const agentId = String(args["agent_id"])
    const tests = ((args["body"] as { readonly tests: readonly { readonly test_id: string }[] }).tests).map((entry) => entry.test_id)
    const record: FixtureTestRun = { run_id: id, agent_id: agentId, tests, credits: tests.length * ELEVENLABS_CREDITS.agentTest }
    return effectAt(operation, id, ["accounts", "work", "testRuns", id], undefined, record)
  }
  throw new Error(`the fixture expected-effect table has no action-backed builder for ${tool}`)
}

function transitionOf(before: FixtureAccountState, after: FixtureAccountState, target: string): { readonly path: readonly string[]; readonly before?: unknown; readonly after?: unknown } {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => stableJson((before as unknown as Record<string, unknown>)[key]) !== stableJson((after as unknown as Record<string, unknown>)[key]))
  if (keys.length === 0) throw new Error(`the fixture reference mutation for ${target} did not change state`)
  if (keys.length === 1) {
    const key = keys[0]!
    const beforeValue = (before as unknown as Record<string, unknown>)[key]
    const afterValue = (after as unknown as Record<string, unknown>)[key]
    if (key === "resources") {
      const beforeResources = beforeValue as Record<string, Record<string, unknown>>
      const afterResources = afterValue as Record<string, Record<string, unknown>>
      const kinds = [...new Set([...Object.keys(beforeResources), ...Object.keys(afterResources)])].filter((kind) => stableJson(beforeResources[kind]) !== stableJson(afterResources[kind]))
      if (kinds.length === 1) {
        const kind = kinds[0]!
        const beforeKind = beforeResources[kind] ?? {}
        const afterKind = afterResources[kind] ?? {}
        const ids = [...new Set([...Object.keys(beforeKind), ...Object.keys(afterKind)])].filter((id) => stableJson(beforeKind[id]) !== stableJson(afterKind[id]))
        if (ids.length === 1) {
          const id = ids[0]!
          const hasBefore = Object.hasOwn(beforeKind, id)
          const hasAfter = Object.hasOwn(afterKind, id)
          return {
            path: ["accounts", "work", "resources", kind, id],
            ...(hasBefore ? { before: structuredClone(beforeKind[id]) } : {}),
            ...(hasAfter ? { after: structuredClone(afterKind[id]) } : {}),
          }
        }
      }
      return { path: ["accounts", "work", "resources"], before: structuredClone(beforeResources), after: structuredClone(afterResources) }
    }
    if (key === "documents" || key === "conversations") {
      return { path: ["accounts", "work", key], before: structuredClone(beforeValue), after: structuredClone(afterValue) }
    }
    if (recordOf(beforeValue) && recordOf(afterValue)) {
      const beforeRecord = beforeValue as Record<string, unknown>
      const afterRecord = afterValue as Record<string, unknown>
      const ids = [...new Set([...Object.keys(beforeRecord), ...Object.keys(afterRecord)])].filter((id) => stableJson(beforeRecord[id]) !== stableJson(afterRecord[id]))
      if (ids.length === 1) {
        const id = ids[0]!
        const hasBefore = Object.hasOwn(beforeRecord, id)
        const hasAfter = Object.hasOwn(afterRecord, id)
        return {
          path: ["accounts", "work", key, id],
          ...(hasBefore ? { before: structuredClone(beforeRecord[id]) } : {}),
          ...(hasAfter ? { after: structuredClone(afterRecord[id]) } : {}),
        }
      }
    }
    return {
      path: ["accounts", "work", key],
      ...(beforeValue === undefined ? {} : { before: structuredClone(beforeValue) }),
      ...(afterValue === undefined ? {} : { after: structuredClone(afterValue) }),
    }
  }
  return { path: ["accounts", "work"], before: structuredClone(before), after: structuredClone(after) }
}

function expectedRawEffect(tool: string, args: Readonly<Record<string, unknown>>): SyntheticExpectedEffect {
  const operation = `elevenlabs.${tool}`
  if (ACTION_BACKED_TOOLS.has(tool)) return expectedActionEffect(tool, args)
  const beforeState = createFixtureState()
  const before = structuredClone(beforeState.accounts.work)
  const afterState = structuredClone(beforeState)
  const outcome = mutateGeneric(tool, structuredClone(args) as Record<string, unknown>, "work", afterState)
  const after = structuredClone(afterState.accounts.work)
  const transition = transitionOf(before, after, outcome.target)
  return {
    operation,
    account: "work",
    target: outcome.target,
    state: {
      path: transition.path,
      ...(Object.hasOwn(transition, "before") ? { before: structuredClone(transition.before) } : {}),
      ...(Object.hasOwn(transition, "after") ? { after: structuredClone(transition.after) } : {}),
    },
  }
}

/** The independent expected effect table: fourteen action commits and 142 mutating raw MCP tools. */
export const ELEVENLABS_EXPECTED_EFFECTS: Readonly<Record<string, SyntheticExpectedEffect>> = (() => {
  const effects: Record<string, SyntheticExpectedEffect> = {}
  for (const action of manifest.actions) {
    if (action.id === "elevenlabs.media.save") {
      effects[action.commit] = effectAt(
        "elevenlabs.media.save",
        ELEVENLABS_SAVE_MEDIA_NAME,
        ["accounts", "work", "downloads", ELEVENLABS_SAVE_MEDIA_NAME],
        undefined,
        {
          url: ELEVENLABS_SAVE_MEDIA_URL,
          name: ELEVENLABS_SAVE_MEDIA_NAME,
          bytes: ELEVENLABS_SAVE_MEDIA_BYTES,
          sha256: ELEVENLABS_SAVE_MEDIA_SHA256,
          mime: "audio/mpeg",
        } satisfies FixtureDownload,
      )
      continue
    }
    const tool = ACTION_TOOL_BY_ID[action.id]
    const args = ELEVENLABS_ACTION_VENDOR_ARGUMENTS[action.id]
    if (tool === undefined || args === undefined) throw new Error(`the synthetic fixture has no effect case for ${action.id}`)
    effects[action.commit] = expectedActionEffect(tool, args)
  }
  for (const tool of ELEVENLABS_MUTATING_MCP_TOOLS) {
    const args = ELEVENLABS_RAW_MUTATION_ARGUMENTS[tool]
    if (args === undefined) throw new Error(`the synthetic fixture has no raw arguments for ${tool}`)
    effects[`mcp:${tool}`] = expectedRawEffect(tool, args)
  }
  return deepFreeze(effects)
})()

/** The raw MCP tools with their independent mutating flags and exact default arguments for conformance probes. */
export const ELEVENLABS_MCP_TOOLS: readonly SyntheticMcpTool[] = deepFreeze(
  ELEVENLABS_MCP_TOOL_NAMES.map((name) => {
    const args = ELEVENLABS_RAW_MUTATION_ARGUMENTS[name] ?? (name === "agents_get" ? { agent_id: "agent_1", fields: ["platform_settings.privacy"] } : {})
    return {
      name,
      mutating: ELEVENLABS_MCP_CLASSES[name] !== "read",
      arguments: structuredClone(args),
    }
  }),
)

const RESERVED_OPTIONS = new Set(["access", "accounts", "allowUntestedHost", "execution"])

function controlsOf(controls: ElevenLabsFixtureControls): ElevenLabsFixtureControls {
  if (controls.options !== undefined) {
    if (!recordOf(controls.options)) throw new Error("SYNTHETIC_FIXTURE_INVALID: options must be an object")
    for (const key of Object.keys(controls.options)) {
      if (RESERVED_OPTIONS.has(key)) throw new Error(`SYNTHETIC_FIXTURE_INVALID: options.${key} is reserved and cannot be supplied by the fixture`)
    }
  }
  if (controls.mcpStatus !== undefined) {
    if (!recordOf(controls.mcpStatus)) throw new Error("SYNTHETIC_FIXTURE_INVALID: mcpStatus must be a map")
    for (const [name, status] of Object.entries(controls.mcpStatus)) {
      if (!recordOf(status)) throw new Error(`SYNTHETIC_FIXTURE_INVALID: mcpStatus.${name} must be an object`)
      const kind = status["status"]
      if (kind !== "connected" && kind !== "pending" && kind !== "disabled" && kind !== "failed" && kind !== "needs_auth") {
        throw new Error(`SYNTHETIC_FIXTURE_INVALID: mcpStatus.${name}.status is invalid`)
      }
      if (kind === "failed" || kind === "needs_auth") {
        if (typeof status["error"] !== "string" || status["error"].trim() === "") {
          throw new Error(`SYNTHETIC_FIXTURE_INVALID: mcpStatus.${name}.error is required`)
        }
      } else if (Object.keys(status).length !== 1) {
        throw new Error(`SYNTHETIC_FIXTURE_INVALID: mcpStatus.${name} must carry only status`)
      }
    }
  }
  return controls
}

interface ExtendedFixtureSpec extends SyntheticProviderFixtureSpec {
  readonly options?: Readonly<Record<string, unknown>> | undefined
  readonly mcpStatus?: Readonly<Record<string, ElevenLabsMcpStatus>> | undefined
}

interface CanonicalFixtureExpectations {
  readonly accounts: string
  readonly state: string
  readonly inputs: string
  readonly expectedEffects: string
  readonly expectedEffectKeys: readonly string[]
}

/**
 * Build the trusted fixture with any matching public `syntheticProviderFixture` factory. Passing a newer contract's
 * factory keeps the trusted fixture identity that its `runConformance` consumes, while the pinned v0.8.3 factory
 * ignores the optional newer-kit controls. The controls are opt-in: no authority options are added by default.
 */
export function createFixture(factory?: ElevenLabsFixtureFactory, controls?: ElevenLabsFixtureControls): SyntheticProviderFixture
export function createFixture(controls: ElevenLabsFixtureControls): SyntheticProviderFixture

export function createFixture(
  factoryOrControls: ElevenLabsFixtureFactory | ElevenLabsFixtureControls = syntheticProviderFixture,
  maybeControls: ElevenLabsFixtureControls = {},
): SyntheticProviderFixture {
  const factory = typeof factoryOrControls === "function" ? factoryOrControls : syntheticProviderFixture
  const controls = controlsOf(typeof factoryOrControls === "function" ? maybeControls : factoryOrControls)
  const accounts = [
    { alias: "work", credential: ELEVENLABS_FIXTURE_CREDENTIALS.work, profile: { region: "eu" } },
    { alias: "personal", credential: ELEVENLABS_FIXTURE_CREDENTIALS.personal, profile: { region: "global" } },
  ] as const
  const state = createFixtureState() as unknown as Record<string, unknown>
  const inputs = structuredClone(ELEVENLABS_FIXTURE_INPUTS) as Record<string, Record<string, unknown>>
  const expectedEffects = structuredClone(ELEVENLABS_EXPECTED_EFFECTS) as Record<string, SyntheticExpectedEffect>
  // Keep canonical snapshots outside the spec the injected factory receives, so a factory cannot erase both sides
  // of the comparison by mutating its spec in place.
  const canonical: CanonicalFixtureExpectations = {
    accounts: stableJson(accounts),
    state: stableJson(state),
    inputs: stableJson(inputs),
    expectedEffects: stableJson(expectedEffects),
    expectedEffectKeys: Object.keys(expectedEffects).sort(),
  }
  const spec: ExtendedFixtureSpec = {
    plugin: manifest.plugin.name,
    accounts: structuredClone(accounts) as unknown as ExtendedFixtureSpec["accounts"],
    state: structuredClone(state),
    inputs: structuredClone(inputs),
    expectedEffects: structuredClone(expectedEffects),
    fetch: elevenLabsFixtureFetch,
    answerAsk: elevenlabsAnswerAsk,
    mcp: {
      tools: structuredClone(ELEVENLABS_MCP_TOOLS) as SyntheticMcpTool[],
      call: callElevenLabsMcp,
    },
    ...(controls.options === undefined ? {} : { options: structuredClone(controls.options) }),
    ...(controls.mcpStatus === undefined ? {} : { mcpStatus: structuredClone(controls.mcpStatus) }),
  }
  const built = factory(spec as SyntheticProviderFixtureSpec)
  validateBuiltFixture(built, canonical)
  deepFreeze(built["expectedEffects"])
  return built
}

function validateBuiltFixture(built: unknown, canonical: CanonicalFixtureExpectations): asserts built is SyntheticProviderFixture {
  if (!recordOf(built)) throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory returned no fixture object")
  if (built["kind"] !== "synthetic-provider-fixture") throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory returned a value that is not a synthetic provider fixture")
  if (built["plugin"] !== manifest.plugin.name) throw new Error(`SYNTHETIC_FIXTURE_INVALID: the factory built a fixture for ${String(built["plugin"])}, not ${manifest.plugin.name}`)
  if (stableJson(built["accounts"]) !== canonical.accounts) throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory changed the fixture accounts")
  if (stableJson(built["state"]) !== canonical.state) throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory changed the fixture state")
  if (stableJson(built["inputs"]) !== canonical.inputs) throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory changed the fixture inputs")
  const effects = built["expectedEffects"]
  if (!recordOf(effects)) throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory returned no expected effects map")
  if (stableJson(effects) !== canonical.expectedEffects) throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory changed or zeroed the fixture expected effects")
  if (Object.keys(effects).sort().join("\u0000") !== canonical.expectedEffectKeys.join("\u0000")) {
    throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory returned an incomplete fixture expected effects table")
  }
  if (Object.keys(effects).length === 0) throw new Error("SYNTHETIC_FIXTURE_INVALID: the factory zeroed the fixture expected effects")
}

/** The trusted programmatic fixture, consumable by the public conformance surface. */
export const elevenlabsSyntheticFixture: SyntheticProviderFixture = createFixture()
