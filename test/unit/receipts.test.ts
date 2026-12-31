import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { createServer, type Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, test } from "vitest"
import type { AccountProfile, DynamicAccountsManager } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { register, type RegisterContext } from "@we-the-rebel-alliance/plugin-contract/register"
import { registerFor } from "../../src/accounts.ts"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { saveMedia } from "../../src/provider/media.ts"
import { createFakeProvider, TEST_PRINCIPAL, type FakeProvider } from "../support/fake-provider.ts"

const NOW = Date.parse("2026-11-20T12:00:00.000Z")

/** The valid synthetic input every action is previewed with. */
const ACTION_INPUTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  "elevenlabs.speech-generate": { prompt: "The queue migration is complete.", voice_id: "voice_announcer", generations_count: 2 },
  "elevenlabs.image-generate": { prompt: "A hand-drawn diagram of three queues merging into one.", model_id: "gpt-image-2" },
  "elevenlabs.video-generate": { prompt: "A slow pan across an empty control room at night." },
  "elevenlabs.agent-create": { prompt: "Answer questions about the queue migration.", name: "Migration desk", first_message: "Hello, how can I help with the migration?", language: "en", voice_id: "voice_custom" },
  "elevenlabs.ticket-comment": { issue_id: "ticket_1", comment: "The caller could not hear the agent after the second transfer." },
  "elevenlabs.kb-attach": { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Handover guide" },
  "elevenlabs.batch-call-cancel": { batch_id: "batch_1" },
  "elevenlabs.agent-update": { agent_id: "agent_1", name: "Support triage v2", tags: ["support"] },
  "elevenlabs.transcribe": { model_id: "scribe_v3", flow_id: "flow_work" },
  "elevenlabs.image-edit": { prompt: "Remove the background and warm the product photo.", model_id: "gpt-image-2", generations_count: 2 },
  "elevenlabs.voice-design": { voice_description: "A calm, low narrator voice with a slow pace and a warm tone.", text: "Welcome to Acme support.", language: "en" },
  "elevenlabs.voice-save": { generated_voice_id: "voice_generated_1", name: "Narrator calm", description: "A calm, low narrator voice." },
  "elevenlabs.agent-test-run": { agent_id: "agent_1", test_ids: ["test_1", "test_2"] },
  "elevenlabs.media.save": { url: "https://elevenlabsusercontent.com/generated.mp3", name: "generated" },
}

/** One RPC answer, successful output or the door's failed envelope. */
type RpcAnswer =
  | { readonly ok: true; readonly output: unknown }
  | { readonly ok: false; readonly code: string; readonly message: string; readonly next?: string }

interface RpcPluginOptions {
  readonly journalPath: string
  readonly provider: FakeProvider
  readonly options: Readonly<Record<string, unknown>>
  readonly decide?: (action: string, resources: readonly string[]) => boolean
  readonly getAccounts?: () => readonly AccountProfile[]
  readonly dynamicAccounts?: Pick<DynamicAccountsManager, "add" | "remove" | "list">
  readonly accountEvents?: { readonly path: string }
}

/** Open one plugin instance over a real RPC registration and its durable host journal. */
async function openRpc(options: RpcPluginOptions) {
  const rpcHandlers = new Map<string, (raw: unknown, call: unknown) => Promise<unknown>>()
  const asks: { readonly action: string; readonly resources: readonly string[] }[] = []
  const decide = options.decide ?? (() => true)
  const context = {
    options: options.options,
    principal: TEST_PRINCIPAL,
    agent: {
      transform: async () => ({ dispose: async () => undefined }),
      list: async () => ({ data: [] }),
      get: async () => ({ data: { permissions: [] } }),
    },
    tool: {
      transform: async (callback: (editor: unknown) => void) => {
        callback({ namespace: () => undefined, add: () => undefined, list: () => [], update: () => undefined })
        return { dispose: async () => undefined }
      },
    },
    session: { get: async () => ({ agent: "build", permissions: [] }) },
    permission: {
      assert: async (input: { readonly action: string; readonly resources: readonly string[] }) => {
        asks.push({ action: input.action, resources: input.resources })
        if (!decide(input.action, input.resources)) throw new Error("the person declined the live change")
      },
      hook: async () => ({ dispose: async () => undefined }),
    },
    rpc: {
      register: async (_definition: unknown, handlers: Readonly<Record<string, (raw: unknown, call: unknown) => Promise<unknown>>>) => {
        for (const [name, handler] of Object.entries(handlers)) rpcHandlers.set(name, handler)
        return { events: { emit: async () => undefined }, dispose: async () => undefined }
      },
    },
  } as unknown as RegisterContext
  const table = createHandlers({
    manifest,
    options: options.options,
    provider: options.provider,
    hostVersion: "2.6.7",
    accountProblems: [],
    ...(options.getAccounts === undefined ? {} : { getAccounts: options.getAccounts }),
    ...(options.dynamicAccounts === undefined ? {} : { dynamicAccounts: options.dynamicAccounts }),
    ...(options.accountEvents === undefined ? {} : { accountEvents: options.accountEvents }),
    now: () => NOW,
  })
  const registration = await register(context, manifest, table, {
    execution: { path: options.journalPath },
    ...(options.getAccounts === undefined ? {} : { getAccounts: options.getAccounts }),
  })
  return {
    asks,
    async call(method: string, input: Readonly<Record<string, unknown>>): Promise<RpcAnswer> {
      const handler = rpcHandlers.get(method)
      if (handler === undefined) throw new Error(`no RPC method ${method}`)
      const raw = await handler(
        { sessionID: "ses_receipts", input },
        {
          signal: new AbortController().signal,
          error(type: string, message: string, data: unknown) {
            return { type, message, data }
          },
        },
      )
      const failure = raw as { type?: unknown; message?: unknown; data?: { code?: unknown; next?: unknown } }
      if (failure?.type === "failed") {
        const code = typeof failure.data?.code === "string" ? failure.data.code : "UNKNOWN"
        const next = typeof failure.data?.next === "string" ? failure.data.next : undefined
        return { ok: false, code, message: typeof failure.message === "string" ? failure.message : "", ...(next === undefined ? {} : { next }) }
      }
      return { ok: true, output: raw }
    },
    async close() {
      await registration.dispose()
    },
  }
}

/** A provider with its own synthetic job and agent-operation state, shared across plugin restarts. */
function jobProvider() {
  const provider = createFakeProvider()
  const jobs: { readonly id: string; readonly prompt: string; readonly cost: number }[] = []
  const updates: { readonly agent_id: string; readonly name?: string; readonly tags?: string[] }[] = []
  const agents = new Map<string, { name?: string; tags?: string[] }>()
  let charges = 0
  let nextJob = 0
  const read = provider.read.bind(provider)
  provider.read = (alias, call) => {
    const inner = read(alias, call)
    return async (tool, input) => {
      const result = await inner(tool, input)
      if (tool === "creative_generate_speech") {
        const id = `job_${++nextJob}`
        const cost = 12
        charges += cost
        jobs.push({ id, prompt: String(input["prompt"] ?? ""), cost })
        const takes = typeof input["generations_count"] === "number" ? input["generations_count"] : 1
        const links = Array.from({ length: takes }, (_, index) => ({
          generation_id: `${id}_${index + 1}`,
          kind: "audio",
          download_url: `https://elevenlabsusercontent.com/${id}-${index + 1}.mp3`,
        }))
        return { flow_id: `flow_${id}`, session_ids: [`session_${id}`], generation_links: links, summary: { generations_started: links.length, failed: 0 } }
      }
      if (tool === "agents_update") {
        const agentID = String(input["agent_id"])
        const name = typeof input["name"] === "string" ? input["name"] : undefined
        const tags = Array.isArray(input["tags"]) ? (input["tags"] as string[]) : undefined
        const previous = agents.get(agentID) ?? {}
        agents.set(agentID, { ...previous, ...(name === undefined ? {} : { name }), ...(tags === undefined ? {} : { tags }) })
        updates.push({ agent_id: agentID, ...(name === undefined ? {} : { name }), ...(tags === undefined ? {} : { tags }) })
        return { agent_id: agentID, name: name ?? null }
      }
      return result
    }
  }
  return { provider, jobs, updates, agents, charges: () => charges }
}

/** A fake provider whose save runs the real media policy against one loopback fixture server. */
function mediaProvider(root: string, state: { uncertainNext: boolean }) {
  const provider = createFakeProvider()
  let saves = 0
  let directoryChecks = 0
  const media = { root, maxBytes: 1024, hosts: ["127.0.0.1"] }
  return {
    provider: Object.assign(provider, {
      media,
      async assertDirectory() {
        directoryChecks += 1
      },
      async save(input: { readonly url: string; readonly name?: string; readonly overwrite?: boolean }) {
        saves += 1
        provider.effects.push({ alias: "work", tool: "save_media", kind: "save", input: { ...input } })
        const saved = await saveMedia(input, { ...media, ...(input.overwrite === undefined ? {} : { overwrite: input.overwrite }) })
        if (state.uncertainNext) {
          state.uncertainNext = false
          throw new Error("connection reset after write")
        }
        return saved
      },
    }),
    saves: () => saves,
    directoryChecks: () => directoryChecks,
  }
}

describe("operation receipts through the actual RPC door", () => {
  test("every own action previews and a declined commit makes no provider call, effect or charge; one approval runs once and replay returns the same answer", async () => {
    const dir = mkdtempSync(join(tmpdir(), "elevenlabs-receipts-actions-"))
    try {
      const provider = createFakeProvider()
      let allowCommits = false
      const plugin = await openRpc({
        journalPath: join(dir, "execution.sqlite"),
        provider,
        options: { access: "ask-changes", accounts: { work: { region: "eu" }, personal: { region: "global" } } },
        decide: (action) => !action.startsWith("elevenlabs.commit_") || allowCommits,
      })
      try {
        for (const action of manifest.actions) {
          if (action.id === "elevenlabs.media.save") continue
          const input = ACTION_INPUTS[action.id]
          expect(input, action.id).toBeDefined()
          if (input === undefined) continue
          const callsBefore = provider.calls.length
          const effectsBefore = provider.effects.length

          const preview = await plugin.call(action.preview, { ...input, account: "work" })
          if (!preview.ok) throw new Error(`${action.id} preview failed: ${preview.code}: ${preview.message}`)
          expect(preview.ok, `${action.id} preview`).toBe(true)
          const planId = (preview.output as { planId?: unknown }).planId
          expect(typeof planId, `${action.id} planId`).toBe("string")
          if (typeof planId !== "string") continue
          expect(provider.calls.slice(callsBefore), `${action.id} preview calls`).toEqual([])
          expect(provider.effects.slice(effectsBefore), `${action.id} preview effects`).toEqual([])

          allowCommits = false
          const declined = await plugin.call(action.commit, { planId })
          expect(declined, `${action.id} declined`).toMatchObject({ ok: false, code: "PERMISSION_DENIED" })
          expect(provider.calls.slice(callsBefore), `${action.id} declined calls`).toEqual([])
          expect(provider.effects.slice(effectsBefore), `${action.id} declined effects`).toEqual([])

          allowCommits = true
          const approved = await plugin.call(action.commit, { planId })
          expect(approved.ok, `${action.id} approved`).toBe(true)
          if (!approved.ok) continue
          expect(provider.calls.slice(callsBefore), `${action.id} approved calls`).toHaveLength(1)
          expect(provider.effects.slice(effectsBefore), `${action.id} approved effects`).toHaveLength(1)
          const operation = manifest.methods[action.commit]?.operations?.[0]
          expect(plugin.asks.some((entry) => entry.action === `elevenlabs.${action.commit}` && entry.resources.includes(`work:${operation}`)), `${action.id} ask`).toBe(true)

          const replay = await plugin.call(action.commit, { planId })
          expect(replay, `${action.id} replay`).toEqual(approved)
          expect(provider.calls.slice(callsBefore), `${action.id} replay calls`).toHaveLength(1)
          expect(provider.effects.slice(effectsBefore), `${action.id} replay effects`).toHaveLength(1)
        }
      } finally {
        await plugin.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 180_000)

  test("a lost reply to a media job and an agent update recovers the same operation and one simulated cost after restart; a new planId is a second operation", async () => {
    const dir = mkdtempSync(join(tmpdir(), "elevenlabs-receipts-restart-"))
    const journal = join(dir, "execution.sqlite")
    try {
      const state = jobProvider()
      const options = { access: "ask-changes", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
      const first = await openRpc({ journalPath: journal, provider: state.provider, options })
      let speechPlanId = ""
      let updatePlanId = ""
      let speechOutput: unknown
      let updateOutput: unknown
      try {
        const speechPreview = await first.call("plan_speech_generate", { account: "work", prompt: "The queue migration is complete.", voice_id: "voice_announcer", generations_count: 2 })
        if (!speechPreview.ok) throw new Error(`speech preview failed: ${speechPreview.code}: ${speechPreview.message}`)
        expect(speechPreview.ok).toBe(true)
        if (speechPreview.ok) speechPlanId = String((speechPreview.output as { planId?: unknown }).planId)
        const updatePreview = await first.call("plan_agent_update", { account: "work", agent_id: "agent_1", name: "Support triage v2", tags: ["support"] })
        expect(updatePreview.ok).toBe(true)
        if (updatePreview.ok) updatePlanId = String((updatePreview.output as { planId?: unknown }).planId)
        expect(state.provider.calls).toEqual([])
        expect(state.provider.effects).toEqual([])
        expect(state.jobs).toEqual([])
        expect(state.updates).toEqual([])
        expect(state.charges()).toBe(0)

        // The provider succeeds once; the transport reply is lost after the durable completion.
        const lostSpeech = await first.call("commit_speech_generate", { planId: speechPlanId })
        expect(lostSpeech.ok).toBe(true)
        if (lostSpeech.ok) speechOutput = lostSpeech.output
        const lostUpdate = await first.call("commit_agent_update", { planId: updatePlanId })
        expect(lostUpdate.ok).toBe(true)
        if (lostUpdate.ok) updateOutput = lostUpdate.output
        expect(state.jobs).toHaveLength(1)
        expect(state.charges()).toBe(12)
        expect(state.updates).toHaveLength(1)
        expect(state.agents.get("agent_1")).toMatchObject({ name: "Support triage v2", tags: ["support"] })
        expect(state.provider.effects).toHaveLength(2)
        expect(state.provider.calls).toHaveLength(2)
      } finally {
        await first.close()
      }

      const second = await openRpc({ journalPath: journal, provider: state.provider, options })
      let secondSpeechPlanId = ""
      let secondUpdatePlanId = ""
      try {
        const speechReplay = await second.call("commit_speech_generate", { planId: speechPlanId })
        expect(speechReplay).toEqual({ ok: true, output: speechOutput })
        const updateReplay = await second.call("commit_agent_update", { planId: updatePlanId })
        expect(updateReplay).toEqual({ ok: true, output: updateOutput })
        expect(state.jobs).toHaveLength(1)
        expect(state.charges()).toBe(12)
        expect(state.updates).toHaveLength(1)
        expect(state.provider.effects).toHaveLength(2)
        expect(state.provider.calls).toHaveLength(2)
        expect((speechOutput as { output: { flow: string } }).output.flow).toBe("flow_job_1")

        const secondSpeechPreview = await second.call("plan_speech_generate", { account: "work", prompt: "The queue migration is complete.", voice_id: "voice_announcer", generations_count: 2 })
        expect(secondSpeechPreview.ok).toBe(true)
        if (secondSpeechPreview.ok) secondSpeechPlanId = String((secondSpeechPreview.output as { planId?: unknown }).planId)
        expect(secondSpeechPlanId).not.toBe(speechPlanId)
        const secondSpeech = await second.call("commit_speech_generate", { planId: secondSpeechPlanId })
        expect(secondSpeech.ok).toBe(true)
        if (secondSpeech.ok) expect((secondSpeech.output as { output: { flow: string } }).output.flow).toBe("flow_job_2")
        expect(state.jobs.map((job) => job.id)).toEqual(["job_1", "job_2"])
        expect(state.charges()).toBe(24)
        expect(state.provider.effects).toHaveLength(3)

        const secondUpdatePreview = await second.call("plan_agent_update", { account: "work", agent_id: "agent_1", name: "Support triage v3", tags: ["support", "queue"] })
        expect(secondUpdatePreview.ok).toBe(true)
        if (secondUpdatePreview.ok) secondUpdatePlanId = String((secondUpdatePreview.output as { planId?: unknown }).planId)
        expect(secondUpdatePlanId).not.toBe(updatePlanId)
        const secondUpdate = await second.call("commit_agent_update", { planId: secondUpdatePlanId })
        expect(secondUpdate.ok).toBe(true)
        expect(state.updates).toHaveLength(2)
        expect(state.agents.get("agent_1")).toMatchObject({ name: "Support triage v3", tags: ["support", "queue"] })
        expect(state.provider.effects).toHaveLength(4)

        // The first operation still replays its own result after the intentional second operation ran.
        const firstAgain = await second.call("commit_speech_generate", { planId: speechPlanId })
        expect(firstAgain).toEqual({ ok: true, output: speechOutput })
        expect(state.jobs).toHaveLength(2)
        expect(state.charges()).toBe(24)
      } finally {
        await second.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 180_000)

  test("save_media writes one intended fixture file on approval, keeps an uncertain write visible after restart, and never repeats it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "elevenlabs-receipts-media-"))
    const root = join(dir, "media")
    const requests = { count: 0 }
    const server: Server = createServer((request, response) => {
      requests.count += 1
      if (request.url === "/voice.mp3" || request.url === "/uncertain.mp3") {
        response.writeHead(200, { "content-type": "audio/mpeg", "content-length": "10" })
        response.end(Buffer.from("ID3fixture"))
        return
      }
      response.writeHead(404)
      response.end()
    })
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    const address = server.address()
    if (address === null || typeof address === "string") throw new Error("no port")
    const origin = `http://127.0.0.1:${address.port}`
    const journal = join(dir, "execution.sqlite")
    try {
      const state = { uncertainNext: false }
      const media = mediaProvider(root, state)
      const options = { access: "ask-changes", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
      let allowCommits = false
      const first = await openRpc({
        journalPath: journal,
        provider: media.provider,
        options,
        decide: (action) => !action.startsWith("elevenlabs.save_media") || allowCommits,
      })
      let planId = ""
      let savedOutput: unknown
      let uncertainPlanId = ""
      try {
        const preview = await first.call("plan_save_media", { account: "work", url: `${origin}/voice.mp3`, name: "voice" })
        expect(preview.ok).toBe(true)
        if (preview.ok) planId = String((preview.output as { planId?: unknown }).planId)
        expect(requests.count).toBe(0)
        expect(media.provider.effects).toEqual([])
        expect(media.saves()).toBe(0)
        expect(media.directoryChecks()).toBe(0)
        expect(existsSync(root) ? readdirSync(root) : []).toEqual([])

        allowCommits = false
        const declined = await first.call("save_media", { planId })
        expect(declined).toMatchObject({ ok: false, code: "PERMISSION_DENIED" })
        expect(requests.count).toBe(0)
        expect(media.provider.effects).toEqual([])
        expect(media.saves()).toBe(0)
        expect(media.directoryChecks()).toBe(0)
        expect(existsSync(root) ? readdirSync(root) : []).toEqual([])

        allowCommits = true
        const approved = await first.call("save_media", { planId })
        expect(approved.ok).toBe(true)
        if (approved.ok) savedOutput = approved.output
        expect(requests.count).toBe(1)
        expect(media.saves()).toBe(1)
        expect(media.provider.effects).toHaveLength(1)
        expect(media.directoryChecks()).toBe(1)
        expect(readdirSync(root)).toEqual(["voice.mp3"])
        expect(readFileSync(join(root, "voice.mp3"), "utf8")).toBe("ID3fixture")
        expect((savedOutput as { output: { path: string; bytes: number } }).output).toMatchObject({ path: join(root, "voice.mp3"), bytes: 10 })
      } finally {
        await first.close()
      }

      const second = await openRpc({
        journalPath: journal,
        provider: media.provider,
        options,
        decide: (action) => !action.startsWith("elevenlabs.save_media") || allowCommits,
      })
      try {
        const replay = await second.call("save_media", { planId })
        expect(replay).toEqual({ ok: true, output: savedOutput })
        expect(requests.count).toBe(1)
        expect(media.saves()).toBe(1)
        expect(media.provider.effects).toHaveLength(1)
        expect(media.directoryChecks()).toBe(1)
        expect(readdirSync(root)).toEqual(["voice.mp3"])

        const uncertainPreview = await second.call("plan_save_media", { account: "work", url: `${origin}/uncertain.mp3`, name: "uncertain" })
        expect(uncertainPreview.ok).toBe(true)
        if (uncertainPreview.ok) uncertainPlanId = String((uncertainPreview.output as { planId?: unknown }).planId)
        state.uncertainNext = true
        const uncertain = await second.call("save_media", { planId: uncertainPlanId })
        expect(uncertain).toMatchObject({ ok: false, code: "UNAVAILABLE" })
        if (!uncertain.ok) expect(uncertain.message).toContain("outcome")
        expect(requests.count).toBe(2)
        expect(media.saves()).toBe(2)
        expect(media.provider.effects).toHaveLength(2)
        expect(readdirSync(root).sort()).toEqual(["uncertain.mp3", "voice.mp3"])
        expect(readFileSync(join(root, "uncertain.mp3"), "utf8")).toBe("ID3fixture")
      } finally {
        await second.close()
      }

      const third = await openRpc({
        journalPath: journal,
        provider: media.provider,
        options,
        decide: (action) => !action.startsWith("elevenlabs.save_media") || allowCommits,
      })
      try {
        const uncertainAgain = await third.call("save_media", { planId: uncertainPlanId })
        expect(uncertainAgain).toMatchObject({ ok: false, code: "PLAN_USED" })
        if (!uncertainAgain.ok) expect(uncertainAgain.message).toContain("uncertain")
        expect(requests.count).toBe(2)
        expect(media.saves()).toBe(2)
        expect(media.provider.effects).toHaveLength(2)
        expect(readdirSync(root).sort()).toEqual(["uncertain.mp3", "voice.mp3"])
      } finally {
        await third.close()
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      rmSync(dir, { recursive: true, force: true })
    }
  }, 180_000)

  test("an account added dynamically is removed over RPC only after approval, and events_list cursors continue across restart without crossing aliases", async () => {
    const dir = mkdtempSync(join(tmpdir(), "elevenlabs-receipts-accounts-"))
    const journal = join(dir, "execution.sqlite")
    try {
      const provider = createFakeProvider()
      const rows = (id: string, time: number) => ({
        conversation_id: id,
        start_time_unix_secs: time,
        agent_id: "agent_receipts",
        agent_name: "Receipts",
        status: "done",
        call_successful: "success",
        direction: "inbound",
      })
      provider.setRows("studio", [rows("conv_studio_1", 1_795_000_000), rows("conv_studio_2", 1_795_000_060)])
      const store = new Map<string, unknown>()
      const servers = new Map<string, unknown>()
      const revoked: string[] = []
      const accountsHost = {
        storage: { get: async (key: string) => store.get(key), set: async (key: string, value: unknown) => void store.set(key, value) },
        mcp: {
          transform: async (callback: (editor: unknown) => void) => {
            callback({ set: (name: string, config: unknown) => void servers.set(name, config), remove: (name: string) => void servers.delete(name) })
          },
        },
        integration: { transform: async () => undefined },
      }
      const options = { access: "ask-changes", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
      const openAccounts = () =>
        registerFor(accountsHost as never, manifest, options, {
          onRevoke: (alias) => void revoked.push(alias),
          onStatusChange: () => undefined,
        })
      const firstAccounts = await openAccounts()
      let allowRemove = false
      const first = await openRpc({
        journalPath: journal,
        provider,
        options,
        getAccounts: () => firstAccounts.profiles(),
        dynamicAccounts: firstAccounts,
        decide: (action) => (action === "elevenlabs.accounts_remove" ? allowRemove : true),
      })
      let workCursor = ""
      let workFirstOutput: unknown
      try {
        const added = await first.call("accounts_add", { alias: "studio", profile: { region: "in" }, label: "Studio" })
        expect(added.ok).toBe(true)
        expect(servers.has("elevenlabs-studio")).toBe(true)
        expect(firstAccounts.profiles().map((account) => account.alias)).toEqual(["work", "personal", "studio"])
        provider.setState("studio", "ready")

        const workPage = await first.call("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", limit: 1, account: "work" })
        expect(workPage.ok).toBe(true)
        if (workPage.ok) {
          workFirstOutput = workPage.output
          workCursor = String((workPage.output as { cursor: string }).cursor)
          expect(((workPage.output as { events: { external_id: string }[] }).events).map((event) => event.external_id)).toEqual(["conv_work_1"])
        }
      } finally {
        await first.close()
      }

      const secondAccounts = await openAccounts()
      const second = await openRpc({
        journalPath: journal,
        provider,
        options,
        getAccounts: () => secondAccounts.profiles(),
        dynamicAccounts: secondAccounts,
        decide: (action) => (action === "elevenlabs.accounts_remove" ? allowRemove : true),
      })
      try {
        const resumed = await second.call("events_list", { source: "elevenlabs", cursor: workCursor, limit: 1, account: "work" })
        expect(resumed.ok).toBe(true)
        if (resumed.ok) expect(((resumed.output as { events: { external_id: string }[] }).events).map((event) => event.external_id)).toEqual(["conv_work_2"])
        const workSecondCursor = resumed.ok ? String((resumed.output as { cursor: string }).cursor) : ""

        const personalPage = await second.call("events_list", { source: "elevenlabs", since: "2026-11-17T00:00:00Z", account: "personal" })
        expect(personalPage.ok).toBe(true)
        const personalCursor = personalPage.ok ? String((personalPage.output as { cursor: string }).cursor) : ""
        expect(await second.call("events_list", { source: "elevenlabs", cursor: workCursor, account: "personal" })).toMatchObject({ ok: false, code: "CURSOR_INVALID" })
        expect(await second.call("events_list", { source: "elevenlabs", cursor: personalCursor, account: "work" })).toMatchObject({ ok: false, code: "CURSOR_INVALID" })

        const studioPage = await second.call("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "studio" })
        expect(studioPage.ok).toBe(true)
        const studioCursor = studioPage.ok ? String((studioPage.output as { cursor: string }).cursor) : ""
        expect(await second.call("events_list", { source: "elevenlabs", cursor: studioCursor, account: "work" })).toMatchObject({ ok: false, code: "CURSOR_INVALID" })

        allowRemove = false
        const declined = await second.call("accounts_remove", { alias: "studio" })
        expect(declined).toMatchObject({ ok: false, code: "PERMISSION_DENIED" })
        expect(servers.has("elevenlabs-studio")).toBe(true)
        expect(secondAccounts.profiles().map((account) => account.alias)).toEqual(["work", "personal", "studio"])
        expect(second.asks.some((entry) => entry.action === "elevenlabs.accounts_remove")).toBe(true)
        expect(revoked).toEqual([])

        allowRemove = true
        const removed = await second.call("accounts_remove", { alias: "studio" })
        expect(removed.ok).toBe(true)
        if (removed.ok) expect(removed.output).toMatchObject({ alias: "studio", name: "elevenlabs-studio", removed: true })
        expect(servers.has("elevenlabs-studio")).toBe(false)
        expect(servers.has("elevenlabs-work")).toBe(true)
        expect(servers.has("elevenlabs-personal")).toBe(true)
        expect(secondAccounts.profiles().map((account) => account.alias)).toEqual(["work", "personal"])
        expect(revoked).toEqual(["studio"])

        expect(await second.call("events_list", { source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "studio" })).toMatchObject({ ok: false, code: "ACCOUNT_UNKNOWN" })
        const continued = await second.call("events_list", { source: "elevenlabs", cursor: workSecondCursor, limit: 1, account: "work" })
        expect(continued.ok).toBe(true)
        if (continued.ok) expect(((continued.output as { events: { external_id: string }[] }).events).map((event) => event.external_id)).toEqual(["conv_work_3"])
        expect(workFirstOutput).toBeDefined()
      } finally {
        await second.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 180_000)
})
