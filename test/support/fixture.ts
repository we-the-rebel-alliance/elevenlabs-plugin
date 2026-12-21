import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createHash, createPrivateKey, createPublicKey } from "node:crypto"
import { eventHash, type SourceEvent } from "@we-the-rebel-alliance/plugin-contract/events"
import { signGrant } from "@we-the-rebel-alliance/plugin-contract/grant"
import type { ActionItem } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { watchAccounts } from "../../src/accounts.ts"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest, PACKAGE } from "../../src/manifest.ts"
import { createFakeProvider, fakeBus, fakeCall, type FakeProvider } from "./fake-provider.ts"

/** The clock every recorded answer was made at. */
const NOW = Date.parse("2026-11-20T12:00:00.000Z")

/** The two synthetic aliases and their regions. */
const OPTIONS = { access: "all", accounts: { work: { region: "eu" }, personal: { region: "global" } } } as const

const iAm = (account: string) => fakeCall(account)

/** The synthetic agent names and ids are redacted before the fixture is written, so no agent name reaches a title or id. */
const REDACTIONS = [
  ["the work account since the 18th", "<redacted:personal>"],
  ["the same cursor again", "<redacted:personal>"],
  ["the personal account since the 17th", "<redacted:personal>"],
  ["Checkout", "<redacted:personal>"],
  ["Support", "<redacted:personal>"],
  ["Notes", "<redacted:personal>"],
  ["agent_checkout", "agent_1"],
  ["agent_support", "agent_2"],
  ["agent_notes", "agent_3"],
  ["generated.mp3", "<redacted:personal>"],
] as const

/** Replace the synthetic names in every string, then repair the hash of every event whose content changed. */
function redactSynthetic(value: unknown): unknown {
  if (typeof value === "string") return REDACTIONS.reduce((text, [from, to]) => text.split(from).join(to), value)
  if (Array.isArray(value)) return value.map(redactSynthetic)
  if (typeof value !== "object" || value === null) return value
  const result = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redactSynthetic(item)])) as Record<string, unknown>
  if (typeof result["external_id"] === "string" && typeof result["hash"] === "string" && Array.isArray(result["actors"])) {
    const event = { ...result }
    delete event["hash"]
    result["hash"] = eventHash(event as Omit<SourceEvent, "hash">)
  }
  return result
}

/** The invented input each of the seven own writes is previewed with, as a person would enter it. */
const ACTION_INPUTS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  "elevenlabs.speech-generate": { prompt: "The queue migration is complete.", voice_id: "voice_announcer", generations_count: 2 },
  "elevenlabs.image-generate": { prompt: "A hand-drawn diagram of three queues merging into one.", model_id: "gpt-image-2" },
  "elevenlabs.video-generate": { prompt: "A slow pan across an empty control room at night." },
  "elevenlabs.agent-create": { prompt: "Answer questions about the queue migration and hand off anything else.", name: "Migration desk", first_message: "Hello, how can I help with the migration?", language: "en" },
  "elevenlabs.ticket-comment": { issue_id: "ticket_1", comment: "The caller could not hear the agent after the second transfer." },
  "elevenlabs.kb-attach": { agent_id: "agent_1", branch_id: "main", document_id: "doc_handover", name: "Handover guide" },
  "elevenlabs.batch-call-cancel": { batch_id: "batch_1" },
}

/** A host whose event stream never yields until it is stopped; `watchAccounts.check()` drives the recording. */
function quietHost() {
  return {
    event: {
      subscribe: (options: { readonly signal?: AbortSignal }) => {
        const signal = options.signal
        return (async function* () {
          if (signal === undefined) return
          await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }))
        })()
      },
    },
  }
}

/**
 * The action whose commit a person confirms. `elevenlabs.ticket-comment` is one of the two that reaches people, so it
 * is the action the grant cases bind; its commit also emits `changed`, which is the nudge the fixture records.
 */
const RECORDED_ACTION = "elevenlabs.ticket-comment"

/** An Ed25519 key pair derived from a fixed phrase, so every build of the fixture signs the same bytes. */
function fixtureKey(): { privatePem: string; publicPem: string } {
  const der = Buffer.concat([
    Buffer.from("302e020100300506032b657004220420", "hex"),
    createHash("sha256").update("elevenlabs conformance fixture key").digest(),
  ])
  const key = createPrivateKey({ key: der, format: "der", type: "pkcs8" })
  return {
    privatePem: key.export({ type: "pkcs8", format: "pem" }).toString(),
    publicPem: createPublicKey(key).export({ type: "spki", format: "pem" }).toString(),
  }
}

/**
 * One action's recorded preview and commit, with the `changed` nudge its commit emits, and the grant cases #40 asks a
 * plugin with a non-local action to record: one valid grant and the four refusals it names.
 */
async function recordedAction(handlers: ReturnType<typeof createHandlers>, action: ActionItem, provider: FakeProvider) {
  const input = ACTION_INPUTS[action.id] ?? {}
  const preview = (await handlers[action.preview]!.run({ ...input, account: "work" }, iAm("work"))) as Record<string, unknown>
  const { bus, events } = fakeBus()
  const commit = (await handlers[action.commit]!.run({ planId: `recorded-plan-${action.commit}` }, { ...iAm("work"), bus, plan: preview })) as Record<string, unknown>
  const nudges = events.map((event) => ({ event: event.name, data: event.data }))
  if (action.effect === "local" && nudges.length > 0) {
    throw new Error(`${action.id} is local and its commit nudged ${nudges.map((nudge) => nudge.event).join(", ")}`)
  }
  if (action.appliesTo !== undefined) {
    const named = (action.appliesTo.sources ?? []).slice().sort()
    const emitted = nudges.filter((nudge) => nudge.event === "changed").map((nudge) => (nudge.data as { capability: string }).capability).sort()
    if (named.join(",") !== emitted.join(",")) {
      throw new Error(`${action.id} applies to ${named.join(", ")} and its commit nudged ${emitted.join(", ")}`)
    }
  }
  // A preview and a commit both answer `trust`, and the fixture keeps only the fields §8 defines.
  const kept = (answer: Record<string, unknown>) =>
    Object.fromEntries(["output", "reaches", "changes", "cost", "trust"].filter((key) => Object.hasOwn(answer, key)).map((key) => [key, answer[key]]))
  return {
    id: action.id,
    preview: { answer: kept(preview) },
    commit: { answer: kept(commit) },
    ...(nudges.length === 0 ? {} : { changed: nudges }),
    ...(action.id === RECORDED_ACTION ? { input } : {}),
  }
}

/** The grant cases: a valid grant, then the four refusals #40 names, each signed for the same invented input. */
function grantCases() {
  const action = manifest.actions.find((entry) => entry.id === RECORDED_ACTION)
  if (action === undefined) throw new Error(`the manifest does not declare ${RECORDED_ACTION}`)
  const input = ACTION_INPUTS[action.id] ?? {}
  const { privatePem, publicPem } = fixtureKey()
  const audience = PACKAGE
  const consumer = "consumer:fixture"
  const manifestHash = `sha256:${"a".repeat(64)}`
  const now = 1_800_000_000
  const base = { key: privatePem, kid: "host_2026_12", audience, consumer, capability: action.commit, account: "work", act: action.id, manifest: manifestHash, cfm: true as const }
  const request = { act: action.id, actions: { [action.id]: "required" as const }, audience, consumer, capability: action.commit, account: "work", scope: {}, manifest: manifestHash, now }
  const token = signGrant({ ...base, input, iat: now - 5, exp: now + 55, jti: "elevenlabs_valid_1" })
  return {
    publicKey: publicPem,
    cases: [
      { name: "valid", token, input, request, store: { used: [] }, expect: { ok: true } },
      {
        name: "wrong audience",
        token: signGrant({ ...base, audience: "@we-the-rebel-alliance/other-plugin", input, iat: now - 5, exp: now + 55, jti: "elevenlabs_wrong_audience_1" }),
        input,
        request,
        store: { used: [] },
        expect: { ok: false, code: "GRANT_AUDIENCE_MISMATCH" },
      },
      { name: "replayed", token, input, request, store: { used: ["elevenlabs_valid_1"] }, expect: { ok: false, code: "GRANT_REPLAYED" } },
      {
        name: "expired",
        token: signGrant({ ...base, input, iat: 1_799_999_000, exp: 1_799_999_060, jti: "elevenlabs_expired_1" }),
        input,
        request,
        store: { used: [] },
        expect: { ok: false, code: "GRANT_EXPIRED" },
      },
      {
        name: "digest mismatch",
        token: signGrant({ ...base, input: { issue_id: "ticket_2", comment: "A different comment." }, iat: now - 5, exp: now + 55, jti: "elevenlabs_digest_1" }),
        input,
        request,
        store: { used: [] },
        expect: { ok: false, code: "GRANT_DIGEST_MISMATCH" },
      },
    ],
  }
}

/**
 * The conformance fixture's evidence, built by running the plugin's own handlers against a deterministic two-alias
 * provider. `test/unit/fixture.test.ts` builds it again and compares, so the committed file cannot drift from the
 * answers the code gives. The account events go to a temporary log, never a person's own.
 */
export async function buildFixture() {
  const work = mkdtempSync(join(tmpdir(), "elevenlabs-fixture-"))
  try {
    return await recordFixture(join(work, "events.jsonl"))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

async function recordFixture(accountEvents: string) {
  const provider = createFakeProvider()
  const handlers = createHandlers({ manifest, options: OPTIONS, provider, hostVersion: "2.6.4", accountProblems: [], accountEvents: { path: accountEvents }, now: () => NOW })

  const page = await handlers.events_list!.run({ source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, iAm("work"))
  const empty = await handlers.events_list!.run({ source: "elevenlabs", cursor: (page as { cursor: string }).cursor, account: "work" }, iAm("work"))
  const personal = await handlers.events_list!.run({ source: "elevenlabs", since: "2026-11-17T00:00:00Z", account: "personal" }, iAm("personal"))
  const snapshot = await handlers.events_list!.run({ source: "elevenlabs", list: "conversations", account: "work" }, iAm("work"))
  const probe = await handlers.probe!.run({}, iAm("work"))
  const status = await handlers.status!.run({}, iAm("work"))
  const savePlan = (await handlers.plan_save_media!.run(
    { url: "https://elevenlabsusercontent.com/generated.mp3", name: "generated.mp3" },
    iAm("work"),
  )) as { output: unknown; changes: string[]; trust: "untrusted" }
  const saved = await handlers.save_media!.run({ planId: "recorded-plan" }, { ...iAm("work"), plan: savePlan })

  const actions = []
  for (const action of manifest.actions) {
    if (action.id === "elevenlabs.media.save") {
      actions.push({
        id: action.id,
        preview: { answer: { output: savePlan.output, changes: savePlan.changes, trust: savePlan.trust } },
        commit: { answer: saved },
      })
      continue
    }
    actions.push(await recordedAction(handlers, action, provider))
  }

  // The watcher's two nudges: seed both aliases ready, then make one need a sign-in. The recording proves each
  // declared event is one the plugin actually emits.
  const { bus, events } = fakeBus()
  const changing = createFakeProvider()
  const watcher = watchAccounts(quietHost() as never, { manifest, options: OPTIONS, provider: changing, problems: [], bus })
  await watcher.check()
  changing.setState("personal", "needs_sign_in")
  await watcher.check()
  await watcher.stop()
  const written = actions.flatMap((entry) => ("changed" in entry ? (entry.changed as { event: string }[]) : []))
  const emitted = [...new Set([...events.map((event) => event.name), ...written.map((nudge) => nudge.event)])]

  const fixture = {
    $comment:
      "Recorded from the plugin's own handlers against a deterministic two-account provider: two MCP aliases, the conversations events source and its list snapshot, probe, status, the eight actions and their grant cases. No real person, call or credential appears.",
    plugin: PACKAGE,
    namespace: manifest.plugin.summary,
    accounts: {
      real: false,
      aliases: ["work", "personal"],
      required: { method: "events_list", code: "ACCOUNT_REQUIRED" },
      unknown: { method: "events_list", account: "nobodyhere", code: "ACCOUNT_UNKNOWN" },
      cursors: [{ method: "events_list", account: "work", other: "personal", code: "CURSOR_INVALID" }],
    },
    sources: {
      "elevenlabs.conversations": {
        cases: [
          { name: "the work account since the 18th", input: { source: "elevenlabs", since: "2026-11-18T00:00:00Z", account: "work" }, expect: "page", answer: page },
          { name: "the same cursor again", input: { source: "elevenlabs", cursor: (page as { cursor: string }).cursor, account: "work" }, expect: "empty", answer: empty },
          { name: "the personal account since the 17th", input: { source: "elevenlabs", since: "2026-11-17T00:00:00Z", account: "personal" }, expect: "page", answer: personal },
        ],
        probe: { answer: probe },
      },
      "elevenlabs.conversations.list": {
        snapshot: { answer: snapshot },
        probe: { answer: probe },
      },
    },
    events: { emitted, status },
    actions,
    grants: grantCases(),
    rpc: {
      inputs: {
        plan_save_media: { url: "https://elevenlabsusercontent.com/generated.mp3" },
        ...Object.fromEntries(
          manifest.actions
            .filter((action) => action.preview !== "plan_save_media")
            .map((action) => [action.preview, ACTION_INPUTS[action.id] ?? {}]),
        ),
      },
    },
  }
  return redactSynthetic(fixture) as typeof fixture
}
