/**
 * Per-call classification for ElevenLabs' spending pass-through tools.
 *
 * The vendor bills workspace credits for these raw tools, but their manifest rows are not declared spend actions
 * (the three generation writes are routed to their typed actions instead). A spending call must never run silently
 * under an allow rule, so each one is classified as forced: the shared MCP guard asks freshly for every call.
 *
 * The list is the same nineteen billing tools the previous release documented: the three action-backed generation
 * writes, the creative tools, the outbound and batch calls, the paid agent generation and test runs, the RAG routes,
 * sandbox execution and brand kit extraction.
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

/** The tool suffix without a configured server prefix, so both guard forms of the name match. */
function bareName(toolName: string): string {
  if (SPENDING_CLASSES[toolName] !== undefined) return toolName
  const marker = toolName.includes("-work_") ? toolName.slice(toolName.lastIndexOf("-work_") + 6) : toolName.startsWith("elevenlabs_") ? toolName.slice("elevenlabs_".length) : toolName
  return marker
}

/** Classify one spending raw tool as forced, so a rule alone never runs a credit-spending call silently. */
export function classifyMcpCall(toolName: string): { readonly class: MethodClass; readonly forced: true } | undefined {
  const cls = SPENDING_CLASSES[toolName] ?? SPENDING_CLASSES[bareName(toolName)]
  return cls === undefined ? undefined : { class: cls, forced: true }
}
