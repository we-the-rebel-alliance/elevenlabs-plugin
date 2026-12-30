import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { buildFixture } from "../support/fixture.ts"

const root = fileURLToPath(new URL("../..", import.meta.url))

/** Every string in a JSON value, for the data-safety assertion below. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (typeof value !== "object" || value === null) return []
  return Object.values(value).flatMap(strings)
}

/** The recorded fixture, as the test reads it from disk. */
const recorded = () => JSON.parse(readFileSync(join(root, "fixtures", "conformance.json"), "utf8"))

describe("the conformance fixture", () => {
  test("is exactly what the plugin's handlers answer for the two synthetic accounts", async () => {
    expect(await buildFixture()).toEqual(recorded())
  })

  test("holds no original synthetic agent name in any string", () => {
    const all = strings(recorded()).join("\n").toLowerCase()
    for (const name of ["checkout", "support:", "notes:"]) expect(all).not.toContain(name)
  })

  test("records all two declared bus events and the two-account evidence", async () => {
    const fixture = recorded() as {
      events: { emitted: string[]; status: { accounts: { alias: string }[] } }
      accounts: {
        aliases: string[]
        required: { code: string }
        unknown: { code: string }
        cursors: { code: string }[]
        ownerSwap: { method: string; account: string; previousOwner: string; nextOwner: string; code: string }
        isolation: { method: string; first: string; second: string; isolated: boolean }
      }
    }
    // No action applies to a declared source, so the plugin emits only the two sign-in nudges.
    expect(fixture.events.emitted.sort()).toEqual(["account", "status"])
    expect(fixture.events.status.accounts.map((account) => account.alias)).toEqual(["work", "personal"])
    expect(fixture.accounts).toMatchObject({
      aliases: ["work", "personal"],
      required: { code: "ACCOUNT_REQUIRED" },
      unknown: { code: "ACCOUNT_UNKNOWN" },
      ownerSwap: {
        method: "events_list",
        account: "work",
        previousOwner: "elevenlabs:credential:work",
        nextOwner: "elevenlabs:credential:work-swapped",
        code: "ACCOUNT_MISMATCH",
      },
      isolation: {
        method: "events_list",
        first: "work",
        second: "personal",
        isolated: true,
      },
    })
    expect(fixture.accounts.cursors[0]?.code).toBe("CURSOR_INVALID")
  })

  test("records every declared action's preview and commit, with the fields §8 defines", () => {
    const fixture = recorded() as {
      actions: { id: string; preview?: { answer: Record<string, unknown> }; commit?: { answer?: Record<string, unknown> } }[]
    }
    expect(fixture.actions.map((entry) => entry.id)).toEqual([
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
    for (const entry of fixture.actions) {
      const preview = entry.preview?.answer ?? {}
      const commit = entry.commit?.answer ?? {}
      expect(preview["trust"], entry.id).toBe("untrusted")
      expect(commit["trust"], entry.id).toBe("untrusted")
      expect(Object.hasOwn(preview, "output"), entry.id).toBe(true)
      expect(Object.hasOwn(commit, "output"), entry.id).toBe(true)
      for (const key of Object.keys(preview)) expect(["output", "reaches", "changes", "cost", "trust"], `${entry.id}: ${key}`).toContain(key)
      for (const key of Object.keys(commit)) expect(["output", "reaches", "changes", "cost", "trust"], `${entry.id}: ${key}`).toContain(key)
      // Every `changes` sentence is inside the contract's 500-character limit, as a host needs to show it.
      for (const sentence of (preview["changes"] as string[] | undefined) ?? []) expect(sentence.length, entry.id).toBeLessThanOrEqual(500)
    }
  })

  test("records a changed nudge for no action, because none of them applies to a declared source", () => {
    const fixture = recorded() as {
      actions: { id: string; changed?: { event: string; data: { capability: string } }[] }[]
    }
    // A triage comment reaches the ticket's watchers, not a conversation or a conversation list, so it nudges nobody.
    expect(fixture.actions.filter((entry) => (entry.changed ?? []).length > 0)).toEqual([])
    expect(fixture.actions.some((entry) => "changed" in entry)).toBe(false)
  })

  test("records a generation's sessions and links, so an app can poll the flow's run status", () => {
    const fixture = recorded() as {
      actions: { id: string; commit?: { answer?: { output?: Record<string, unknown> } } }[]
    }
    for (const id of ["elevenlabs.speech-generate", "elevenlabs.image-generate", "elevenlabs.video-generate"]) {
      const output = fixture.actions.find((entry) => entry.id === id)?.commit?.answer?.output ?? {}
      expect(Array.isArray(output["session_ids"]), id).toBe(true)
      expect((output["session_ids"] as string[]).length, id).toBeGreaterThan(0)
      expect(typeof output["flow"], id).toBe("string")
    }
  })

  test("records one valid grant and the four refusals #40 names", () => {
    const fixture = recorded() as {
      grants: { publicKey: string; cases: { name: string; expect: { ok: boolean; code?: string } }[] }
    }
    expect(fixture.grants.publicKey).toContain("BEGIN PUBLIC KEY")
    expect(fixture.grants.publicKey).not.toContain("PRIVATE")
    expect(fixture.grants.cases.map((entry) => [entry.name, entry.expect.ok, entry.expect.code ?? null])).toEqual([
      ["valid", true, null],
      ["wrong audience", false, "GRANT_AUDIENCE_MISMATCH"],
      ["replayed", false, "GRANT_REPLAYED"],
      ["expired", false, "GRANT_EXPIRED"],
      ["digest mismatch", false, "GRANT_DIGEST_MISMATCH"],
    ])
  })

  test("names the input each plan is previewed with, so the replay check drives every write", () => {
    const fixture = recorded() as { rpc: { inputs: Record<string, Record<string, unknown>> } }
    expect(Object.keys(fixture.rpc.inputs).sort()).toEqual([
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
    ])
  })
})
