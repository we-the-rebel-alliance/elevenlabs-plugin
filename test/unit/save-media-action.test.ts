import { fileURLToPath } from "node:url"
import { act, type ActHost } from "@we-the-rebel-alliance/plugin-contract/act"
import { readInstalledManifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { SAVE_ACTION_OUTPUT, SAVE_ANSWER, SAVE_SCHEMA } from "../../src/handlers/save-media.ts"
import type { SaveMediaPlan } from "../../src/handlers/plan-save-media.ts"
import { manifest } from "../../src/manifest.ts"
import { createFakeProvider, fakeCall, TEST_PRINCIPAL } from "../support/fake-provider.ts"

const root = fileURLToPath(new URL("../..", import.meta.url))
const options = { access: "all", accounts: { work: {} } } as const
const handlers = (provider = createFakeProvider()) =>
  createHandlers({ manifest, options, provider, hostVersion: "2.6.7", accountProblems: [], now: () => Date.parse("2026-12-06T12:00:00.000Z") })

describe("the elevenlabs.media.save action", () => {
  test("declares the media save as one of the eight actions, with complete metadata and its own preview and commit", () => {
    expect(manifest.actions).toHaveLength(8)
    expect(manifest.actions[0]).toMatchObject({
      id: "elevenlabs.media.save",
      title: "Save generated media",
      reversible: false,
      effects: ["local"],
      preview: "plan_save_media",
      commit: "save_media",
      output: SAVE_ACTION_OUTPUT,
    })
    expect(manifest.actions[0]?.description).toContain("signed link")
    expect("effect" in (manifest.actions[0] ?? {})).toBe(false)
    const actionInput = manifest.actions[0]?.input as { properties: Record<string, unknown>; required: string[] }
    const { account, ...withoutAccount } = actionInput.properties
    expect(account).toMatchObject({ type: "string", title: "Account" })
    expect(withoutAccount).toEqual(SAVE_SCHEMA.properties)
    expect(actionInput.required).toEqual(SAVE_SCHEMA.required)
    expect(manifest.methods["plan_save_media"]).toMatchObject({ class: "read", accounts: "optional", plans: true })
    expect(manifest.methods["save_media"]).toMatchObject({ class: "export", accounts: "none", commits: "plan_save_media" })
    const table = handlers()
    expect(table.plan_save_media!.description).toContain("when the host asserts one, the grant revision")
    expect(table.save_media!.description).toContain("any host-asserted grant revision")
  })

  test("previews the exact folder and file name without fetching or writing", async () => {
    const provider = createFakeProvider()
    const answer = (await handlers(provider).plan_save_media!.run(
      { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice" },
      fakeCall("work"),
    )) as { method: string; output: SaveMediaPlan; changes: string[]; trust: string }
    expect(answer).toMatchObject({
      method: "save_media",
      output: { root: "/tmp/elevenlabs-test", url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice", overwrite: false },
      trust: "untrusted",
    })
    expect(answer.changes).toEqual(["Write /tmp/elevenlabs-test/voice. The extension follows the file's type."])
    expect(provider.calls).toEqual([])
    expect(provider.effects).toEqual([])
  })

  test("commits the plan it is given and wraps the file as trust: untrusted", async () => {
    const provider = createFakeProvider()
    const plan = (await handlers(provider).plan_save_media!.run(
      { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice" },
      fakeCall("work"),
    )) as { output: SaveMediaPlan }
    expect(provider.effects).toEqual([])
    const answer = await handlers(provider).save_media!.run({ planId: "plan_test" }, { ...fakeCall("work"), plan })
    expect(answer).toEqual({
      output: { path: "/tmp/elevenlabs-test/voice", bytes: 1024, sha256: "0".repeat(64), mime: "audio/mpeg" },
      trust: "untrusted",
    })
    expect(provider.effects).toEqual([{ alias: "work", tool: "save_media", kind: "save", input: { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice", overwrite: false } }])
    expect(SAVE_ANSWER.properties.output).toBe(SAVE_ACTION_OUTPUT.anyOf[1])
  })

  test("commits on stock OpenCode with no host grant revision, and verifies host grant assertions fail-closed", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    const unproven = await table.plan_save_media!.run(
      { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice" },
      fakeCall("work", "rpc", undefined, null),
    )
    expect((unproven as { binding?: { grants?: unknown[] } }).binding?.grants).toEqual([])
    await table.save_media!.run({ planId: "plan_test" }, { ...fakeCall("work", "rpc", undefined, null), plan: unproven })
    expect(provider.effects).toHaveLength(1)

    const preview = await table.plan_save_media!.run(
      { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice" },
      fakeCall("work"),
    )
    await expect(table.save_media!.run({ planId: "plan_test" }, { ...fakeCall("work", "rpc", undefined, null), plan: preview })).rejects.toMatchObject({
      code: "ACCOUNT_MISMATCH",
    })
    const changed = fakeCall("work", "rpc", undefined, { ...TEST_PRINCIPAL, grants: [{ grantId: "grant_fixture", grantRev: 2 }] })
    await expect(table.save_media!.run({ planId: "plan_test" }, { ...changed, plan: preview })).rejects.toMatchObject({ code: "ACCOUNT_MISMATCH" })
    expect(provider.effects).toHaveLength(1)

    const accepted = await table.plan_save_media!.run(
      { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice" },
      fakeCall("work"),
    )
    await table.save_media!.run({ planId: "plan_test" }, { ...fakeCall("work"), plan: accepted })
    expect(provider.effects).toHaveLength(2)
  })

  test("passes act on both the preview and the commit", async () => {
    const provider = createFakeProvider()
    const table = handlers(provider)
    let plan: unknown
    const host: ActHost = {
      async openSession() {
        return { sessionID: "ses_act", close: async () => undefined }
      },
      async status() {
        return { accounts: [{ alias: "work", state: "ready" }] }
      },
      async call({ method, input }) {
        if (method === "plan_save_media") {
          plan = await table.plan_save_media!.run(input, fakeCall("work"))
          return { ...(plan as Record<string, unknown>), planId: "plan_act" }
        }
        if (method === "save_media") return table.save_media!.run(input, { ...fakeCall("work"), plan })
        throw new Error(`unexpected method ${method}`)
      },
    }
    const installed = readInstalledManifest(root, { version: "0.0.0-beta.1" })
    expect(installed.ok).toBe(true)
    if (!installed.ok) return
    const grant = { consumer: "consumer:test", action: "elevenlabs.media.save", account: "work", manifestHash: installed.value.hash }
    const confirmation = ["host", "signed"].join("-")
    const preview = await act(host, {
      installed: installed.value,
      action: "elevenlabs.media.save",
      grant,
      consumer: "consumer:test",
      phase: "preview",
      input: { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice" },
    })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    expect(preview.preview.output).toMatchObject({ root: "/tmp/elevenlabs-test", name: "voice", overwrite: false })
    const commit = await act(host, {
      installed: installed.value,
      action: "elevenlabs.media.save",
      grant,
      consumer: "consumer:test",
      phase: "commit",
      planId: preview.preview.planId,
      grantToken: confirmation,
    })
    expect(commit.ok).toBe(true)
    if (!commit.ok || commit.phase !== "commit") return
    expect(commit.result.output).toMatchObject({ path: "/tmp/elevenlabs-test/voice", mime: "audio/mpeg" })
  })

  test("refuses a link outside the generated-file hosts and a commit without a plan", async () => {
    const provider = createFakeProvider()
    await expect(
      handlers(provider).plan_save_media!.run({ url: "https://example.com/generated.mp3" }, fakeCall("work")),
    ).rejects.toMatchObject({ code: "INPUT_INVALID" })
    await expect(handlers(provider).save_media!.run({ planId: "plan_test" }, fakeCall("work"))).rejects.toMatchObject({ code: "PLAN_INVALID" })
  })
})
