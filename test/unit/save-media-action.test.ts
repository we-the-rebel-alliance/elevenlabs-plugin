import { describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { SAVE_OUTPUT, SAVE_SCHEMA } from "../../src/handlers/save-media.ts"
import { manifest } from "../../src/manifest.ts"
import type { SaveMediaPlan } from "../../src/handlers/plan-save-media.ts"
import { createFakeProvider, fakeCall } from "../support/fake-provider.ts"

const options = { access: "all", accounts: { work: {} } } as const
const handlers = (provider = createFakeProvider()) =>
  createHandlers({ manifest, options, provider, hostVersion: "2.4.1", accountProblems: [], now: () => Date.parse("2026-12-06T12:00:00.000Z") })

describe("the elevenlabs.media.save action", () => {
  test("declares the one own write, its preview and its commit", () => {
    expect(manifest.actions).toHaveLength(1)
    expect(manifest.actions[0]).toMatchObject({
      id: "elevenlabs.media.save",
      effect: "local",
      preview: "plan_save_media",
      commit: "save_media",
      output: SAVE_OUTPUT,
    })
    const actionInput = manifest.actions[0]?.input as { properties: Record<string, unknown>; required: string[] }
    const { account, ...withoutAccount } = actionInput.properties
    expect(account).toMatchObject({ type: "string", title: "Account" })
    expect(withoutAccount).toEqual(SAVE_SCHEMA.properties)
    expect(actionInput.required).toEqual(SAVE_SCHEMA.required)
    expect(manifest.methods["plan_save_media"]).toMatchObject({ class: "read", accounts: "optional", plans: true })
    expect(manifest.methods["save_media"]).toMatchObject({ class: "export", accounts: "none", commits: "plan_save_media" })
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
  })

  test("commits the plan it is given", async () => {
    const provider = createFakeProvider()
    const plan = (await handlers(provider).plan_save_media!.run(
      { url: "https://elevenlabsusercontent.com/generated.mp3", name: "voice" },
      fakeCall("work"),
    )) as { output: SaveMediaPlan }
    const saved = await handlers(provider).save_media!.run({ planId: "plan_test" }, { ...fakeCall("work"), plan })
    expect(saved).toMatchObject({ path: "/tmp/elevenlabs-test/voice", mime: "audio/mpeg" })
  })

  test("refuses a link outside the generated-file hosts and a commit without a plan", async () => {
    const provider = createFakeProvider()
    await expect(
      handlers(provider).plan_save_media!.run({ url: "https://example.com/generated.mp3" }, fakeCall("work")),
    ).rejects.toMatchObject({ code: "INPUT_INVALID" })
    await expect(handlers(provider).save_media!.run({ planId: "plan_test" }, fakeCall("work"))).rejects.toMatchObject({ code: "PLAN_INVALID" })
  })
})
