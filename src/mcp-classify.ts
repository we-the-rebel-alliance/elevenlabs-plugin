/**
 * Per-call classification for ElevenLabs' spending and high-risk pass-through tools.
 *
 * The vendor bills workspace credits for these raw tools, or they run code, connect external servers, store secrets or
 * fetch external URLs. Under `access: "all"` permissions are allow-by-default; `ask-changes` asks before every
 * mutating call and `read-only` denies every mutating call, so the class this classifier returns is what separates a
 * spend or forced write from an ordinary read or write at those levels.
 *
 * The list covers the billing tools and high-risk writes: the action-backed generation, transcription, image-edit,
 * voice-design and test-run tools, the other creative tools, the outbound and batch calls, the paid agent generation
 * and test runs, the RAG routes, sandbox execution and brand kit extraction.
 */
type MethodClass = "read" | "write" | "send" | "share" | "delete" | "admin" | "export"

const SPENDING_CLASSES: Readonly<Record<string, MethodClass>> = {
  creative_generate_speech: "write",
  creative_generate_image: "write",
  creative_generate_video: "write",
  creative_edit_image: "write",
  creative_generate_in_flow: "write",
  creative_run_flow_nodes: "write",
  creative_transcribe_audio: "write",
  creative_design_voice: "write",
  creative_execute_sandbox: "write",
  creative_create_brand_kit_from_website: "write",
  agents_submit_batch_call: "send",
  agents_retry_batch_call: "send",
  agents_outbound_call: "send",
  agents_run_tests: "write",
  agents_run_attached_tests: "write",
  agents_generate: "write",
  agents_generate_test_from_conversation: "write",
  agents_compute_kb_rag_index: "write",
  agents_query_knowledge_base_rag: "read",
  agents_create_deployment: "share",
}

/** Non-billing raw writes that run code, connect external servers, store secrets, or fetch external URLs. */
const FORCED_WRITE_TOOLS: ReadonlySet<string> = new Set([
  "agents_create_code_tool",
  "agents_create_mcp_server",
  "agents_create_secret",
  "agents_create_kb_url",
  "agents_create_kb_crawl",
])

/** Matches `accountName("elevenlabs", alias)_` for `default` (`elevenlabs_`) and any valid alias (`[a-z][a-z0-9]{0,31}`). */
const SERVER_PREFIX = /^elevenlabs(?:-[a-z][a-z0-9]{0,31})?_/

/** The tool suffix without a configured server prefix, so both guard forms of the name match. */
function bareName(toolName: string): string {
  if (SPENDING_CLASSES[toolName] !== undefined || FORCED_WRITE_TOOLS.has(toolName)) return toolName
  return toolName.replace(SERVER_PREFIX, "")
}

/** Classify one spending or high-risk raw tool by its manifest class, or undefined for an ordinary tool. */
export function classifyMcpCall(toolName: string): { readonly class: MethodClass } | undefined {
  const bare = bareName(toolName)
  if (FORCED_WRITE_TOOLS.has(toolName) || FORCED_WRITE_TOOLS.has(bare)) return { class: "write" }
  const cls = SPENDING_CLASSES[toolName] ?? SPENDING_CLASSES[bare]
  return cls === undefined ? undefined : { class: cls }
}
