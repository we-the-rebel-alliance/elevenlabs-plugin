/**
 * Routes for ElevenLabs' action-backed pass-through MCP tools.
 *
 * Each raw ElevenLabs tool that backs a declared action is mapped to that action, so the shared MCP guard asks every
 * time on a direct raw call (the action shows more before the person decides). A commit's own fresh inner call is
 * allowed through `McpActionAllowance.dispatch` while the commit is in flight, so the commit asks once in total.
 */
export const MCP_ROUTES: Readonly<Record<string, string>> = {
  creative_generate_speech: "elevenlabs.speech-generate",
  creative_generate_image: "elevenlabs.image-generate",
  creative_generate_video: "elevenlabs.video-generate",
  agents_create: "elevenlabs.agent-create",
  agents_add_triage_ticket_comment: "elevenlabs.ticket-comment",
  agents_attach_kb_document: "elevenlabs.kb-attach",
  agents_cancel_batch_call: "elevenlabs.batch-call-cancel",
  agents_update: "elevenlabs.agent-update",
  creative_transcribe_audio: "elevenlabs.transcribe",
  creative_edit_image: "elevenlabs.image-edit",
  creative_design_voice: "elevenlabs.voice-design",
  creative_save_designed_voice: "elevenlabs.voice-save",
  agents_run_tests: "elevenlabs.agent-test-run",
}
