import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"

const entries = Object.entries(manifest.methods)

describe("the capabilities manifest", () => {
  test("declares the inventory's 265 rows: 245 pass-through tools and twenty own methods", () => {
    expect(entries).toHaveLength(265)
    expect(entries.filter(([method]) => method.startsWith("mcp:"))).toHaveLength(245)
    expect(entries.filter(([method]) => !method.startsWith("mcp:")).map(([method]) => method).sort()).toEqual([
      "accounts_list",
      "commit_agent_create",
      "commit_batch_call_cancel",
      "commit_image_generate",
      "commit_kb_attach",
      "commit_speech_generate",
      "commit_ticket_comment",
      "commit_video_generate",
      "events_list",
      "plan_agent_create",
      "plan_batch_call_cancel",
      "plan_image_generate",
      "plan_kb_attach",
      "plan_save_media",
      "plan_speech_generate",
      "plan_ticket_comment",
      "plan_video_generate",
      "probe",
      "save_media",
      "status",
    ])
  })

  test("classifies every pass-through tool from the inventory, with the vendor tool as its operation", () => {
    const counts: Record<string, number> = {}
    for (const [method, item] of entries) {
      if (!method.startsWith("mcp:")) continue
      expect(item.operations).toEqual([method.slice("mcp:".length)])
      counts[item.class] = (counts[item.class] ?? 0) + 1
    }
    expect(counts).toEqual({ read: 104, write: 118, send: 6, delete: 16, export: 1 })
    expect(manifest.methods["mcp:agents_delete"]?.class).toBe("delete")
    expect(manifest.methods["mcp:agents_outbound_call"]?.class).toBe("send")
    expect(manifest.methods["mcp:agents_get_signed_url"]?.class).toBe("export")
    expect(manifest.methods["mcp:agents_query_knowledge_base_rag"]).toMatchObject({ class: "read", effect: "ask" })
    expect(manifest.methods["mcp:creative_transcribe_audio"]).toMatchObject({ class: "write", effect: "ask" })
  })

  test("declares the own methods with their accounts", () => {
    expect(manifest.methods["events_list"]).toMatchObject({ class: "read", accounts: "optional" })
    expect(manifest.methods["plan_save_media"]).toMatchObject({ class: "read", accounts: "optional", plans: true })
    expect(manifest.methods["probe"]).toMatchObject({ class: "read", accounts: "optional" })
    expect(manifest.methods["status"]).toMatchObject({ class: "read", accounts: "none" })
    expect(manifest.methods["accounts_list"]).toMatchObject({ class: "read", accounts: "none" })
    expect(manifest.methods["save_media"]).toMatchObject({ class: "export", accounts: "none", commits: "plan_save_media" })
  })

  test("declares each of the seven own writes as a planning read and a commit that takes only the planId", () => {
    const commits: Record<string, { class: string; commits: string; operations: string[] }> = {
      commit_speech_generate: { class: "write", commits: "plan_speech_generate", operations: ["creative_generate_speech"] },
      commit_image_generate: { class: "write", commits: "plan_image_generate", operations: ["creative_generate_image"] },
      commit_video_generate: { class: "write", commits: "plan_video_generate", operations: ["creative_generate_video"] },
      commit_agent_create: { class: "write", commits: "plan_agent_create", operations: ["agents_create"] },
      commit_ticket_comment: { class: "send", commits: "plan_ticket_comment", operations: ["agents_add_triage_ticket_comment"] },
      commit_kb_attach: { class: "write", commits: "plan_kb_attach", operations: ["agents_attach_kb_document"] },
      commit_batch_call_cancel: { class: "write", commits: "plan_batch_call_cancel", operations: ["agents_cancel_batch_call"] },
    }
    for (const [commit, wanted] of Object.entries(commits)) {
      // A commit takes only the planId, and the grant names the account, so it is declared `accounts: none`.
      expect(manifest.methods[commit], commit).toMatchObject({ accounts: "none", ...wanted })
      const plan = manifest.methods[wanted.commits]
      expect(plan, wanted.commits).toMatchObject({ class: "read", accounts: "optional", plans: true })
      // A generation's plan runs the tool's own `estimate_only` path, so it asserts that one operation too; a plan that
      // runs no vendor tool asserts none. `actSessionRules` reads a phase's method's operations, so a plan without them
      // is denied its own priced preview.
      const priced = ["creative_generate_speech", "creative_generate_image", "creative_generate_video"].includes(wanted.operations[0]!)
      expect(plan?.operations, wanted.commits).toEqual(priced ? wanted.operations : undefined)
    }
  })

  test("declares the two conversations sources, the eight actions and the two bus events it emits", () => {
    expect(manifest.sources.map((source) => [source.id, source.kind])).toEqual([
      ["elevenlabs.conversations", "events"],
      ["elevenlabs.conversations.list", "snapshot"],
    ])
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
    ])
    expect(manifest.actions[0]).toMatchObject({ id: "elevenlabs.media.save", effect: "local", preview: "plan_save_media", commit: "save_media" })
    for (const action of manifest.actions) {
      const input = action.input as { properties?: Record<string, { title?: unknown }> }
      expect(typeof input.properties?.["account"]?.title, action.id).toBe("string")
      for (const [name, property] of Object.entries(input.properties ?? {})) {
        expect(typeof property.title, `${action.id}: ${name}`).toBe("string")
        expect(property.title, `${action.id}: ${name}`).not.toBe("")
      }
    }
    const media = manifest.actions[0]?.input as { properties?: Record<string, unknown> }
    expect(Object.keys(media.properties ?? {}).sort()).toEqual(["account", "name", "overwrite", "url"])
  })

  test("pins the host range and the fixed-context line", () => {
    expect(manifest.plugin.name).toBe("elevenlabs")
    expect(manifest.plugin.host).toEqual({ opencode: ">=2.5.1 <2.7.0", tested: ["2.6.4", "2.5.1"] })
    expect(manifest.plugin.summary.length).toBeLessThanOrEqual(300)
    expect(manifest.plugin.summary).toContain("npx setup unless asked")
  })

  test("declares no pinned method and no app-specific key", () => {
    expect(entries.some(([, item]) => item.pinned === true)).toBe(false)
    expect(Object.keys(manifest).filter((key) => key.startsWith("x-"))).toEqual([])
  })
})
