import { rulesFor } from "@we-the-rebel-alliance/plugin-contract/access"
import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"

const entries = Object.entries(manifest.methods)

describe("the capabilities manifest", () => {
  test("declares the inventory's 282 rows: 245 pass-through tools and thirty-seven own methods", () => {
    expect(entries).toHaveLength(282)
    expect(entries.filter(([method]) => method.startsWith("mcp:"))).toHaveLength(245)
    expect(entries.filter(([method]) => !method.startsWith("mcp:")).map(([method]) => method).sort()).toEqual([
      "accounts_add",
      "accounts_list",
      "accounts_remove",
      "agents_read",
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
      "events_list",
      "knowledge_read",
      "plan_agent_create",
      "plan_agent_test_run",
      "plan_agent_update",
      "plan_batch_call_cancel",
      "plan_image_edit",
      "plan_image_generate",
      "plan_kb_attach",
      "plan_save_media",
      "plan_speech_generate",
      "plan_ticket_comment",
      "plan_transcribe",
      "plan_video_generate",
      "plan_voice_design",
      "plan_voice_save",
      "probe",
      "save_media",
      "status",
      "voices_read",
    ])
  })

  test("classifies every pass-through tool from the inventory, with the vendor tool as its operation", () => {
    const counts: Record<string, number> = {}
    for (const [method, item] of entries) {
      if (!method.startsWith("mcp:")) continue
      expect(item.operations).toEqual([method.slice("mcp:".length)])
      counts[item.class] = (counts[item.class] ?? 0) + 1
    }
    expect(counts).toEqual({ read: 103, write: 74, send: 51, delete: 16, export: 1 })
    expect(manifest.methods["mcp:agents_delete"]?.class).toBe("delete")
    // Allow-by-default under access all: no stale effect: ask remains in the manifest.
    expect(entries.filter(([, item]) => item.effect !== undefined).map(([method]) => method)).toEqual([])
    // Pass-through tools work by class: none carries a hard deny, and the charged routes keep their classes.
    for (const [method, item] of [
      ["mcp:agents_outbound_call", { class: "send" }],
      ["mcp:agents_submit_batch_call", { class: "send" }],
      ["mcp:agents_retry_batch_call", { class: "send" }],
      ["mcp:agents_query_knowledge_base_rag", { class: "read" }],
    ] as const) {
      expect(manifest.methods[method], method).toMatchObject(item)
    }
    expect(manifest.methods["mcp:agents_get_signed_url"]).toMatchObject({ class: "export" })
    expect(manifest.methods["mcp:creative_transcribe_audio"]).toMatchObject({ class: "write" })
    expect(manifest.methods["mcp:creative_transcribe_audio"]?.effect).toBeUndefined()
    expect(manifest.methods["mcp:agents_get_conversation"]).toMatchObject({ class: "read" })
    expect(manifest.methods["mcp:agents_list"]?.effect).toBeUndefined()
    expect(manifest.methods["mcp:agents_resolve_conversation"]).toMatchObject({ class: "write" })
    expect(manifest.methods["mcp:agents_resolve_conversation"]?.effect).toBeUndefined()
    // Raw duplicates of protected actions keep their class and ask at ask-changes or deny at read-only, while a
    // commit's own fresh inner call id runs through the nested executor without a second question.
    for (const tool of ["agents_create", "agents_add_triage_ticket_comment", "agents_attach_kb_document", "agents_cancel_batch_call", "creative_generate_speech", "creative_generate_image", "creative_generate_video", "agents_update", "creative_transcribe_audio", "creative_edit_image", "creative_design_voice", "creative_save_designed_voice", "agents_run_tests"]) {
      expect(manifest.methods[`mcp:${tool}`]?.class, tool).not.toBe("read")
      expect(manifest.methods[`mcp:${tool}`]?.effect, tool).toBeUndefined()
    }
    // Spending raw tools keep their class and rely on the per-call classifier, not a manifest deny.
    for (const tool of ["agents_generate", "agents_run_tests", "agents_create_secret", "creative_edit_image", "creative_execute_sandbox", "creative_generate_in_flow", "creative_run_flow_nodes"]) {
      expect(manifest.methods[`mcp:${tool}`]).toMatchObject({ class: "write" })
      expect(manifest.methods[`mcp:${tool}`]?.effect, tool).toBeUndefined()
    }
    for (const [method, item] of entries) {
      if (!method.startsWith("mcp:")) continue
      expect(item.effect, method).toBeUndefined()
    }
  })

  test("applies allow-by-default rules at all, asks mutating methods at ask-changes and denies them at read-only", () => {
    const rawWrites = entries.filter(([method, item]) => method.startsWith("mcp:") && item.class === "write")
    expect(rawWrites.length).toBe(74)
    const aliases = ["default", "work", "personal"] as const
    for (const level of ["all", "ask-changes", "read-only"] as const) {
      const rules = rulesFor(manifest, level, aliases)
      for (const [method, item] of entries) {
        if (!method.startsWith("mcp:")) continue
        const tool = method.slice("mcp:".length)
        const mutating = item.class !== "read"
        const wanted = level === "all" ? "allow" : level === "ask-changes" ? (mutating ? "ask" : "allow") : mutating ? "deny" : "allow"
        for (const alias of aliases) {
          const action = alias === "default" ? `elevenlabs_${tool}` : `elevenlabs-${alias}_${tool}`
          const matches = rules.filter((rule) => rule.action === action && rule.resource === "*")
          expect(matches.at(-1)?.effect, `${level}: ${action}`).toBe(wanted)
        }
      }
      for (const method of ["elevenlabs.commit_agent_create", "elevenlabs.commit_ticket_comment", "elevenlabs.save_media", "elevenlabs.commit_agent_update"]) {
        const rule = rules.find((entry) => entry.action === method && entry.resource === "*")
        expect(rule?.effect, `${level}: ${method}`).toBe(level === "all" ? "allow" : level === "ask-changes" ? "ask" : "deny")
      }
      for (const method of ["elevenlabs.plan_agent_create", "elevenlabs.plan_agent_update", "elevenlabs.agents_read", "elevenlabs.events_list"]) {
        const rule = rules.find((entry) => entry.action === method && entry.resource === "*")
        expect(rule?.effect, `${level}: ${method}`).toBe("allow")
      }
    }
  })

  test("declares tools that change live callers or write to colleagues as send", () => {
    const liveAndColleague = [
      // Live branch configuration
      "agents_update",
      "agents_update_agent_behavior",
      "agents_update_analysis",
      "agents_update_branch",
      "agents_update_client_overrides",
      "agents_update_conversation",
      "agents_update_end_call_tool",
      "agents_update_guardrails",
      "agents_update_keypad_tone_tool",
      "agents_update_language_detection_tool",
      "agents_update_language_presets",
      "agents_update_operations",
      "agents_update_prompt_settings",
      "agents_update_skip_turn_tool",
      "agents_update_speech_recognition",
      "agents_update_subagents",
      "agents_update_transfer_to_agent_tool",
      "agents_update_transfer_to_number_tool",
      "agents_update_turn_taking",
      "agents_update_voice",
      "agents_update_voicemail_detection_tool",
      "agents_update_widget",
      "agents_update_workflow",
      "agents_disable_built_in_tool",
      "agents_merge_branch",
      "agents_merge_merge_proposal",
      "agents_rebase_branch",
      "agents_create_deployment",
      // Shared by live agents
      "agents_update_tool",
      "agents_update_code_tool",
      "agents_update_mcp_server",
      "agents_update_kb_document",
      "agents_update_secret",
      "agents_update_settings",
      "agents_create_phone_number",
      "agents_update_phone_number",
      "agents_append_to_string_field",
      "agents_edit_string_field",
      // Writes to colleagues
      "agents_add_triage_ticket_comment",
      "agents_add_triage_ticket_turn_comment",
      "agents_update_triage_ticket",
      "agents_comment_on_merge_proposal",
      "agents_review_merge_proposal",
      "agents_create_merge_proposal",
      "agents_update_merge_proposal",
    ] as const
    for (const tool of liveAndColleague) {
      expect(manifest.methods[`mcp:${tool}`], tool).toMatchObject({ class: "send" })
    }
    const rulesAll = rulesFor(manifest, "all", ["work"])
    const rulesAsk = rulesFor(manifest, "ask-changes", ["work"])
    for (const tool of liveAndColleague) {
      const rule = rulesAll.findLast((item) => item.action === `elevenlabs-work_${tool}` && item.resource === "*")
      expect(rule?.effect, `all: ${tool}`).toBe("allow")
      const ask = rulesAsk.findLast((item) => item.action === `elevenlabs-work_${tool}` && item.resource === "*")
      expect(ask?.effect, `ask-changes: ${tool}`).toBe("ask")
    }
    const draftOnly = [
      "agents_update_draft",
      "agents_update_workflow_node",
      "agents_update_workflow_edge",
      "agents_update_procedure_draft",
      "agents_update_procedure_visibility",
      "agents_update_test",
    ] as const
    for (const tool of draftOnly) {
      expect(manifest.methods[`mcp:${tool}`], tool).toMatchObject({ class: "write" })
      expect(manifest.methods[`mcp:${tool}`]?.effect, tool).toBeUndefined()
    }
  })

  test("declares the own methods with their accounts", () => {
    expect(manifest.methods["events_list"]).toMatchObject({ class: "read", accounts: "optional" })
    expect(manifest.methods["plan_save_media"]).toMatchObject({ class: "read", accounts: "optional", plans: true })
    expect(manifest.methods["probe"]).toMatchObject({ class: "read", accounts: "optional" })
    expect(manifest.methods["status"]).toMatchObject({ class: "read", accounts: "none" })
    expect(manifest.methods["accounts_list"]).toMatchObject({ class: "read", accounts: "none" })
    expect(manifest.methods["accounts_add"]).toMatchObject({ class: "admin", accounts: "none" })
    expect(manifest.methods["accounts_remove"]).toMatchObject({ class: "admin", accounts: "none" })
    expect(manifest.methods["save_media"]).toMatchObject({ class: "export", accounts: "none", commits: "plan_save_media" })
    for (const [method, operations] of [
      ["agents_read", ["agents_list"]],
      ["voices_read", ["creative_list_voices"]],
      ["knowledge_read", ["agents_list_knowledge_base"]],
    ] as const) {
      expect(manifest.methods[method], method).toMatchObject({ class: "read", accounts: "optional", operations: [...operations] })
    }
  })

  test("declares each of the thirteen own writes as a planning read and a commit that takes only the planId", () => {
    const commits: Record<string, { class: string; commits: string; operations: string[] }> = {
      commit_speech_generate: { class: "write", commits: "plan_speech_generate", operations: ["creative_generate_speech"] },
      commit_image_generate: { class: "write", commits: "plan_image_generate", operations: ["creative_generate_image"] },
      commit_video_generate: { class: "write", commits: "plan_video_generate", operations: ["creative_generate_video"] },
      commit_agent_create: { class: "write", commits: "plan_agent_create", operations: ["agents_create"] },
      commit_ticket_comment: { class: "send", commits: "plan_ticket_comment", operations: ["agents_add_triage_ticket_comment"] },
      commit_kb_attach: { class: "write", commits: "plan_kb_attach", operations: ["agents_attach_kb_document"] },
      commit_batch_call_cancel: { class: "write", commits: "plan_batch_call_cancel", operations: ["agents_cancel_batch_call"] },
      commit_agent_update: { class: "send", commits: "plan_agent_update", operations: ["agents_update"] },
      commit_transcribe: { class: "write", commits: "plan_transcribe", operations: ["creative_transcribe_audio"] },
      commit_image_edit: { class: "write", commits: "plan_image_edit", operations: ["creative_edit_image"] },
      commit_voice_design: { class: "write", commits: "plan_voice_design", operations: ["creative_design_voice"] },
      commit_voice_save: { class: "write", commits: "plan_voice_save", operations: ["creative_save_designed_voice"] },
      commit_agent_test_run: { class: "write", commits: "plan_agent_test_run", operations: ["agents_run_tests"] },
    }
    for (const [commit, wanted] of Object.entries(commits)) {
      // A commit takes only the planId, follows allow-by-default permissions, and names the account.
      expect(manifest.methods[commit], commit).toMatchObject({ accounts: "none", ...wanted })
      expect(manifest.methods[commit]?.effect, commit).toBeUndefined()
      const plan = manifest.methods[wanted.commits]
      expect(plan, wanted.commits).toMatchObject({ class: "read", accounts: "optional", plans: true })
      expect(plan?.operations, wanted.commits).toBeUndefined()
    }
  })

  test("declares the five sources, the fourteen complete actions and the two bus events it emits", () => {
    expect(manifest.version).toBe(2)
    expect(manifest.sources.map((source) => [source.id, source.kind, source.category, source.private])).toEqual([
      ["elevenlabs.conversations", "events", "meeting", true],
      ["elevenlabs.conversations.list", "snapshot", "meeting", true],
      ["elevenlabs.agents", "snapshot", "work", true],
      ["elevenlabs.voices", "snapshot", "work", true],
      ["elevenlabs.knowledge-base", "snapshot", "document", true],
    ])
    for (const source of manifest.sources) {
      expect(source.operations.length).toBeGreaterThan(0)
      expect(source.cost).toEqual({ class: "free" })
      expect(source.maxBytes).toBe(65536)
      expect(source.signals).toBeUndefined()
      expect(source.scope).toBeUndefined()
    }
    // No action applies to a declared source, so the plugin emits only the two sign-in nudges.
    expect(manifest.events).toEqual({ status: {}, account: {} })
    expect(manifest.actions.map((action) => action.id)).toEqual([
      "elevenlabs.media.save",
      "elevenlabs.speech-generate",
      "elevenlabs.image-generate",
      "elevenlabs.video-generate",
      "elevenlabs.agent-create",
      "elevenlabs.ticket-comment",
      "elevenlabs.kb-attach",
      "elevenlabs.batch-call-cancel",
      "elevenlabs.agent-update",
      "elevenlabs.transcribe",
      "elevenlabs.image-edit",
      "elevenlabs.voice-design",
      "elevenlabs.voice-save",
      "elevenlabs.agent-test-run",
    ])
    expect(manifest.actions[0]).toMatchObject({
      id: "elevenlabs.media.save",
      title: "Save generated media",
      reversible: false,
      effects: ["local"],
      preview: "plan_save_media",
      commit: "save_media",
    })
    expect(typeof manifest.actions[0]?.description).toBe("string")
    expect(manifest.actions[0]?.description.length).toBeGreaterThan(0)
    for (const action of manifest.actions) {
      expect(typeof action.title, action.id).toBe("string")
      expect(action.title.trim().length, action.id).toBeGreaterThan(0)
      expect(typeof action.description, action.id).toBe("string")
      expect(action.description.trim().length, action.id).toBeGreaterThan(0)
      expect(action.reversible, action.id).toBe(false)
      expect(action.undo, action.id).toBeUndefined()
      expect(action.effects.length, action.id).toBeGreaterThan(0)
      expect(new Set(action.effects).size, action.id).toBe(action.effects.length)
      expect("effect" in action, action.id).toBe(false)
      const input = action.input as { properties?: Record<string, { title?: unknown }> }
      expect(typeof input.properties?.["account"]?.title, action.id).toBe("string")
      for (const [name, property] of Object.entries(input.properties ?? {})) {
        expect(typeof property.title, `${action.id}: ${name}`).toBe("string")
        expect(property.title, `${action.id}: ${name}`).not.toBe("")
      }
    }
    const media = manifest.actions[0]?.input as { properties?: Record<string, unknown> }
    expect(Object.keys(media.properties ?? {}).sort()).toEqual(["account", "name", "overwrite", "url"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.speech-generate")?.effects).toEqual(["spend"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.agent-create")?.effects).toEqual(["local"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.ticket-comment")?.effects).toEqual(["notify"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.agent-update")?.effects).toEqual(["local"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.transcribe")?.effects).toEqual(["spend"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.image-edit")?.effects).toEqual(["spend"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.voice-design")?.effects).toEqual(["spend"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.voice-save")?.effects).toEqual(["local"])
    expect(manifest.actions.find((action) => action.id === "elevenlabs.agent-test-run")?.effects).toEqual(["spend"])
    expect(manifest.sources.find((source) => source.id === "elevenlabs.agents")?.output).toBe("table")
    expect(manifest.sources.find((source) => source.id === "elevenlabs.voices")?.output).toBe("table")
    expect(manifest.sources.find((source) => source.id === "elevenlabs.knowledge-base")?.output).toBe("list")
  })

  test("pins the beta host, version and the fixed-context line", () => {
    expect(manifest.plugin.name).toBe("elevenlabs")
    expect(manifest.plugin.host).toEqual({ opencode: "2.6.7", tested: [] })
    expect(manifest.plugin.summary.length).toBeLessThanOrEqual(300)
    expect(manifest.plugin.summary).toContain("npx setup unless asked")
    const options = manifest.options as { properties?: Record<string, { description?: string }> }
    expect(options.properties?.["allowUntestedHost"]?.description).toContain("has no effect")
  })

  test("declares no pinned method and no app-specific key", () => {
    expect(entries.some(([, item]) => item.pinned === true)).toBe(false)
    expect(Object.keys(manifest).filter((key) => key.startsWith("x-"))).toEqual([])
  })
})
