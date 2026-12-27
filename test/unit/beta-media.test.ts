import { createServer, type Server } from "node:http"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { saveMedia } from "../../src/provider/media.ts"
import { createProvider } from "../../src/provider/elevenlabs.ts"
import { manifest } from "../../src/manifest.ts"
import { createFakeProvider, fakeCall, type FakeProvider } from "../support/fake-provider.ts"

const root = mkdtempSync(join(tmpdir(), "elevenlabs-beta-media-"))
const options = { access: "all", accounts: { work: {}, personal: {} } }
let server: Server
let origin = ""
let requests = 0

beforeAll(async () => {
  server = createServer((request, response) => {
    requests += 1
    if (request.url === "/generated.mp3") {
      response.writeHead(200, { "content-type": "audio/mpeg", "content-length": "10" })
      response.end(Buffer.from("ID3fixture"))
      return
    }
    if (request.url === "/redirect") {
      response.writeHead(302, { location: "/generated.mp3" })
      response.end()
      return
    }
    if (request.url === "/away") {
      response.writeHead(302, { location: "https://example.com/file.mp3" })
      response.end()
      return
    }
    if (request.url === "/page") {
      response.writeHead(200, { "content-type": "text/html" })
      response.end("<html></html>")
      return
    }
    response.writeHead(404)
    response.end()
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  if (address === null || typeof address === "string") throw new Error("no port")
  origin = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
  rmSync(root, { recursive: true, force: true })
})

/** A fake provider whose save runs the real media policy against the local fake endpoint. */
function mediaProvider(maxBytes = 1024): FakeProvider & { directoryChecks: string[] } {
  const base = createFakeProvider()
  const directoryChecks: string[] = []
  const media = { root, maxBytes, hosts: ["127.0.0.1"] }
  return Object.assign(base, {
    directoryChecks,
    media,
    async assertDirectory(_call: unknown, folder: string) {
      directoryChecks.push(folder)
    },
    async save(input: { readonly url: string; readonly name?: string; readonly overwrite?: boolean }) {
      base.effects.push({ alias: "work", tool: "save_media", kind: "save", input: { ...input } })
      return saveMedia(input, { ...media, ...(input.overwrite === undefined ? {} : { overwrite: input.overwrite }) })
    },
  })
}

function handlers(provider: FakeProvider) {
  return createHandlers({
    manifest,
    options,
    provider,
    hostVersion: "2.6.7",
    accountProblems: [],
    now: () => Date.parse("2026-11-20T12:00:00.000Z"),
  })
}

describe("the synthetic media endpoint and the save action", () => {
  test("preview makes no request or effect, commit fetches one link once and writes the file", async () => {
    requests = 0
    const provider = mediaProvider()
    const table = handlers(provider)
    const plan = (await table.plan_save_media!.run(
      { url: `${origin}/generated.mp3`, name: "voice", account: "work" },
      fakeCall("work"),
    )) as { method: string; output: { root: string; url: string; name: string; overwrite: boolean }; changes: string[] }
    expect(requests).toBe(0)
    expect(provider.effects).toEqual([])
    expect(provider.directoryChecks).toEqual([])
    expect(plan.method).toBe("save_media")
    expect(plan.changes[0]).toContain(join(root, "voice"))

    const saved = (await table.save_media!.run({ planId: "plan_media" }, { ...fakeCall("work"), plan })) as {
      output: { path: string; bytes: number; sha256: string; mime: string }
      trust: string
    }
    expect(requests).toBe(1)
    expect(provider.directoryChecks).toEqual([root])
    expect(provider.effects).toHaveLength(1)
    expect(saved.output).toMatchObject({ path: join(root, "voice.mp3"), bytes: 10, mime: "audio/mpeg" })
    expect(readFileSync(saved.output.path, "utf8")).toBe("ID3fixture")
  })

  test("a safe redirect is followed within the host list, while an away redirect is refused before writing", async () => {
    const provider = mediaProvider()
    const table = handlers(provider)
    const plan = (await table.plan_save_media!.run({ url: `${origin}/redirect`, name: "redirected", account: "work" }, fakeCall("work"))) as { output: { root: string; url: string; name: string; overwrite: boolean } }
    const saved = (await table.save_media!.run({ planId: "plan_media" }, { ...fakeCall("work"), plan })) as { output: { path: string } }
    expect(saved.output.path).toBe(join(root, "redirected.mp3"))
    const awayPlan = (await table.plan_save_media!.run({ url: `${origin}/away`, name: "away", account: "work" }, fakeCall("work"))) as { output: { root: string; url: string; name: string; overwrite: boolean } }
    await expect(table.save_media!.run({ planId: "plan_media" }, { ...fakeCall("work"), plan: awayPlan })).rejects.toMatchObject({ code: "INPUT_INVALID" })
  })

  test("an unsafe link is refused at preview, and a non-media response is refused at commit", async () => {
    const provider = mediaProvider()
    const table = handlers(provider)
    const withCredentials = new URL(`${origin}/generated.mp3`)
    withCredentials.username = "user"
    withCredentials.password = "secret"
    for (const url of ["https://example.com/generated.mp3", "http://127.0.0.1.evil.test/generated.mp3", withCredentials.toString()]) {
      await expect(table.plan_save_media!.run({ url, account: "work" }, fakeCall("work"))).rejects.toMatchObject({ code: "INPUT_INVALID" })
    }
    const pagePlan = (await table.plan_save_media!.run({ url: `${origin}/page`, name: "page", account: "work" }, fakeCall("work"))) as { output: { root: string; url: string; name: string; overwrite: boolean } }
    await expect(table.save_media!.run({ planId: "plan_media" }, { ...fakeCall("work"), plan: pagePlan })).rejects.toMatchObject({ code: "UNAVAILABLE" })
  })

  test("a traversal name stays inside the media folder in the preview", async () => {
    const provider = mediaProvider()
    const table = handlers(provider)
    const plan = (await table.plan_save_media!.run({ url: `${origin}/generated.mp3`, name: "../../escape", account: "work" }, fakeCall("work"))) as { output: { root: string; name: string } }
    expect(plan.output.root).toBe(root)
    expect(plan.output.name).toBe("escape")
  })

  test("the reviewed overwrite flag reaches the real provider and an unreviewed overwrite is refused", async () => {
    const target = join(root, "replaced.mp3")
    writeFileSync(target, "old")
    const provider = createProvider(
      "elevenlabs",
      {
        mcp: { list: async () => ({ data: [] }) },
        integration: { connection: { active: async () => undefined } },
        tool: { list: async () => [] },
        permission: { assert: async () => undefined },
      } as never,
      { root, maxBytes: 1024, hosts: ["127.0.0.1"] },
    )
    const call = { sessionID: "ses_media", agent: "build", messageID: "msg_media", id: "call_media" }
    await expect(provider.save({ url: `${origin}/generated.mp3`, name: "replaced.mp3", overwrite: false }, call)).rejects.toMatchObject({ code: "UNAVAILABLE" })
    expect(readFileSync(target, "utf8")).toBe("old")
    await provider.save({ url: `${origin}/generated.mp3`, name: "replaced.mp3", overwrite: true }, call)
    expect(readFileSync(target, "utf8")).toBe("ID3fixture")
  })

  test("maxMediaBytes is enforced strictly on a save commit", async () => {
    requests = 0
    const provider = mediaProvider(4)
    const table = handlers(provider)
    const plan = (await table.plan_save_media!.run({ url: `${origin}/generated.mp3`, name: "too-big", account: "work" }, fakeCall("work"))) as { output: { root: string; url: string; name: string; overwrite: boolean } }
    await expect(table.save_media!.run({ planId: "plan_media" }, { ...fakeCall("work"), plan })).rejects.toMatchObject({ code: "TOO_LARGE" })
    expect(requests).toBe(1)
    expect(existsSync(join(root, "too-big.mp3"))).toBe(false)
  })

  test("a save plan is invalidated when the alias identity or sign-in generation changes", async () => {
    requests = 0
    const provider = mediaProvider()
    const table = handlers(provider)
    const plan = (await table.plan_save_media!.run({ url: `${origin}/generated.mp3`, name: "bound", account: "work" }, fakeCall("work"))) as Record<string, unknown>
    provider.setOwner("work", { id: "elevenlabs:credential:work-new", label: "Work sign-in (new)", verified: false })
    await expect(table.save_media!.run({ planId: "plan_media" }, { ...fakeCall("work"), plan })).rejects.toMatchObject({ code: "ACCOUNT_MISMATCH" })
    expect(requests).toBe(0)
    expect(provider.effects).toEqual([])

    const next = (await table.plan_save_media!.run({ url: `${origin}/generated.mp3`, name: "bound", account: "work" }, fakeCall("work"))) as Record<string, unknown>
    provider.revoke("work")
    await expect(table.save_media!.run({ planId: "plan_media" }, { ...fakeCall("work"), plan: next })).rejects.toMatchObject({ code: "ACCOUNT_MISMATCH" })
    expect(requests).toBe(0)
  })
})
