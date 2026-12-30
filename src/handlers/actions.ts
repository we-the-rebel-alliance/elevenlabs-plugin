/**
 * The thirteen writes the plugin owns, each as a planning read and a commit (contract §8).
 *
 * A preview writes nothing, calls no provider tool and charges nothing. It checks the caller's input and attaches a
 * private binding of alias, region, active credential identity, local sign-in generation and the host-asserted grant
 * binding; generations are unpriced because the vendor's `estimate_only` path can create a flow and a node. It answers
 * the plan the register stores, with the exact work a person confirms.
 *
 * A commit reads the stored plan, checks that it names this action and this account, checks the stored binding again
 * and refuses a change with `ACCOUNT_MISMATCH`, checks every field again as the plan recorded it, and runs the one live
 * ElevenLabs tool the plan described through the provider under a fresh inner call id. On stock OpenCode, which asserts
 * no grant revision, the account binding alone decides; when a host asserts grants, the stored and current grant lists
 * must match exactly or the commit refuses. Charged generation previews answer the contract's unknown-price cost shape
 * in credits, never a zero-dollar amount, and run under allow-by-default, asking under `ask-changes`.
 *
 * A plan carries a prompt, so its input is bounded well under the register's 64 KB plan limit: every text field
 * refuses a control character, a longer prompt is refused rather than truncated, because a truncated prompt is not the
 * prompt the person confirmed, and the plan's own JSON is measured before the register stores it. Every `changes`
 * sentence is held to the contract's 500-character limit, cut with an ellipsis when a value in it is long.
 */
import type { ActionItem, JsonSchema, Manifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { COMMIT_INPUT, PLAN_OUTPUT, type HandlerTable, type MethodCall, type MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { TRUST } from "@we-the-rebel-alliance/plugin-contract/events"
import { ProviderError } from "../errors.ts"
import type { Provider, Read } from "../provider/elevenlabs.ts"
import { MEDIA_HOSTS } from "../provider/elevenlabs.ts"
import { checkUrl } from "../provider/media.ts"
import { assertPlanBinding, planBinding, type ProfileOf } from "./binding.ts"

/** The most characters a prompt may take: well under the register's 64 KB plan limit. */
export const PROMPT_LIMIT = 16_000

/** The most characters a triage ticket comment may take, the live tool's own `maxLength`. */
export const COMMENT_LIMIT = 10_000

/** The most characters a first message may take, so a plan stays small. */
export const MESSAGE_LIMIT = 2_000

/** The bounds for the voice design and save actions, each well under the register's 64 KB plan limit. */
export const VOICE_DESCRIPTION_LIMIT = 2_000
export const VOICE_TEXT_LIMIT = 4_000
export const LANGUAGE_LIMIT = 32
export const VOICE_SAVE_DESCRIPTION_LIMIT = 1_000

/** The most workspace tests one test run may name. */
export const TESTS_MAX = 20

/** The most characters one `changes` sentence may take, the contract's limit for a preview field. */
export const CHANGE_LIMIT = 500

/** The most characters a signed link in an answer may take. */
export const LINK_LIMIT = 2_048

/** The most links one generation answer carries, the live tools' own take limit. */
export const LINKS_MAX = 8

/** The most sessions one generation answer names, the live tools' own take limit. */
export const SESSIONS_MAX = 8

/** The register's 64 KB plan limit: the preview measures its plan's JSON against the same figure. */
export const PLAN_BUDGET = 65_536

/**
 * Refuse a preview whose plan is over the register's 64 KB limit. The register would refuse it after the handler
 * answered; measuring it here names the input a person can shorten, and keeps the two figures provably the same.
 */
export function withinBudget(answer: unknown): void {
  const bytes = bytesOf(answer)
  if (bytes > PLAN_BUDGET) {
    throw new ProviderError(
      "INPUT_INVALID",
      `this plan is ${bytes} bytes of JSON, over the ${PLAN_BUDGET}-byte limit`,
      "Shorten the prompt or the other text, then plan the change again.",
    )
  }
}

/** The most tags one new agent may carry. */
const TAGS_MAX = 20

/** A bounded token such as a model id, a voice id or a document id: letters, digits, dots, dashes and underscores. */
const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/

/** The three generations, each with the live tool that runs it and the model the vendor makes the default. */
const GENERATE = {
  speech: { tool: "creative_generate_speech", model: "eleven_v4", most: 4, fallback: 2 },
  image: { tool: "creative_generate_image", model: "gpt-image-2.5-sunburst", most: 4, fallback: 1 },
  video: { tool: "creative_generate_video", model: "bytedance-seedance-v2.5", most: 1, fallback: 1 },
} as const

/** The kinds a generated file can be, as the live tool reports each one. */
const FILE_KINDS = ["audio", "image", "video", "text"] as const

/** The contract's unknown-price cost shape for a paid generation, in ElevenLabs credits. */
interface UnknownCreditCost {
  readonly kind: "unknown"
  readonly unit: "credits"
  readonly limit?: number
  readonly estimate?: number
  readonly note?: string
}

/** One action's preview: the output a person sees, and the sentences that say what it changes and who it reaches. */
interface Preview {
  readonly output: Record<string, unknown>
  readonly changes: readonly string[]
  readonly cost: string | UnknownCreditCost
  readonly reaches?: readonly { readonly id: string; readonly label: string }[]
}

/** One action's behaviour, keyed by its declared id. */
interface Behaviour {
  /** The live tools the action may run, and the only operations its plan and commit assert. */
  readonly operations: readonly string[]
  /** Check the plan's input and answer what a person confirms. Throws `INPUT_INVALID` for an input it refuses. */
  preview(input: Readonly<Record<string, unknown>>, account: string): Promise<Preview>
  /**
   * Re-check the stored plan's output as the plan recorded it, run the one live tool, and answer what it saved. Every
   * field is checked again, so a forged or tampered plan is `PLAN_INVALID` rather than a call the vendor refuses.
   */
  commit(account: string, output: Readonly<Record<string, unknown>>, run: Read, call: MethodCall, provider: Provider): Promise<Record<string, unknown>>
}

const plain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** A one-line value from a vendor answer, cut to a limit, or undefined. */
function text(value: unknown, limit = 256): string | undefined {
  if (typeof value !== "string") return undefined
  const clean = value.replace(/\p{Cc}+/gu, " ").replace(/\s+/g, " ").trim()
  return clean === "" ? undefined : clean.slice(0, limit)
}

/** A whole number from a vendor answer, or undefined for anything else. */
const whole = (value: unknown): number | undefined => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined)

/** The bytes of a value's JSON, as the register measures a stored plan. */
const bytesOf = (value: unknown): number => Buffer.byteLength(JSON.stringify(value))

/**
 * Whether a string carries a control character a plan refuses: everything below `0x20` but the tab and the line feed,
 * and DEL. Written as code points, so the check names the range a reader can see.
 */
function hasControl(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0
    if (code === 0x09 || code === 0x0a) continue
    if (code < 0x20 || code === 0x7f) return true
  }
  return false
}

/** Refuse an input in the contract's one form. */
function refuseInput(problems: readonly string[]): never {
  throw new ProviderError("INPUT_INVALID", problems.join("; "), "Pass only the input the method's schema describes.")
}

/** Refuse a stored plan that is not this action's own. */
function refusePlan(what: string): never {
  throw new ProviderError("PLAN_INVALID", what, "Plan the change again, then commit the new planId.")
}

/** A sentence within the contract's 500-character limit, cut at the end with an ellipsis when it is longer. */
export function change(sentence: string): string {
  const oneLine = sentence.replace(/\s+/g, " ").trim()
  return oneLine.length <= CHANGE_LIMIT ? oneLine : `${oneLine.slice(0, CHANGE_LIMIT - 3)}...`
}

/** A non-empty string from the caller's input, trimmed, or `INPUT_INVALID`. */
function required(input: Readonly<Record<string, unknown>>, key: string, label: string, limit: number): string {
  const value = input[key]
  if (typeof value !== "string" || value.trim() === "") refuseInput([`${key} must be a non-empty string`])
  if (hasControl(value)) refuseInput([`${key} carries a control character, which this action does not keep; write it as plain text`])
  const trimmed = value.trim()
  if (trimmed.length > limit) refuseInput([`${label} is ${trimmed.length} characters, and this action keeps ${limit}; shorten it, then plan again`])
  return trimmed
}

/** An optional string from the caller's input, trimmed, or undefined; `INPUT_INVALID` when it is present but wrong. */
function optional(input: Readonly<Record<string, unknown>>, key: string, limit: number): string | undefined {
  const value = input[key]
  if (value === undefined) return undefined
  if (typeof value !== "string" || value.trim() === "") refuseInput([`${key} must be a non-empty string when it is present`])
  if (hasControl(value)) refuseInput([`${key} carries a control character, which this action does not keep; write it as plain text`])
  const trimmed = value.trim()
  if (trimmed.length > limit) refuseInput([`${key} is ${trimmed.length} characters, and this action keeps ${limit}`])
  return trimmed
}

/** An optional bounded token, such as a model id or a voice id, or `INPUT_INVALID`. */
function token(input: Readonly<Record<string, unknown>>, key: string): string | undefined {
  const value = optional(input, key, 128)
  if (value !== undefined && !TOKEN.test(value)) refuseInput([`${key} must be letters, digits, dots, dashes or underscores, starting with a letter or a digit`])
  return value
}

/** A required bounded token, such as an agent, branch, document, ticket or batch id, or `INPUT_INVALID`. */
function requiredToken(input: Readonly<Record<string, unknown>>, key: string, label: string): string {
  const value = required(input, key, label, 128)
  if (!TOKEN.test(value)) refuseInput([`${key} must be letters, digits, dots, dashes or underscores, starting with a letter or a digit`])
  return value
}

/** A whole number of takes between `least` and `most`, or the fallback when it is absent. */
function takes(input: Readonly<Record<string, unknown>>, key: string, least: number, most: number, fallback: number): number {
  const value = input[key]
  if (value === undefined) return fallback
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < least || value > most) {
    refuseInput([`${key} must be a whole number of takes from ${least} to ${most}`])
  }
  return value
}

/** An optional list of short tags, or `INPUT_INVALID`. */
function tags(input: Readonly<Record<string, unknown>>, key: string): string[] | undefined {
  const value = input[key]
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.length === 0 || value.length > TAGS_MAX) refuseInput([`${key} must list 1 to ${TAGS_MAX} tags`])
  return value.map((entry) => {
    if (typeof entry !== "string" || entry.trim() === "") refuseInput([`every ${key} entry must be a non-empty string`])
    const trimmed = entry.trim()
    if (hasControl(trimmed)) refuseInput([`a ${key} entry contains a control character`])
    if (trimmed.length > 64) refuseInput([`a ${key} entry is ${trimmed.length} characters, and this action keeps 64`])
    return trimmed
  })
}

/** A required string from a stored plan's output, or `PLAN_INVALID` when the plan is not this action's own. */
function plannedString(output: Readonly<Record<string, unknown>>, key: string, limit: number): string {
  const value = output[key]
  if (typeof value !== "string" || value.trim() === "") refusePlan(`the stored plan carries no ${key}`)
  if (hasControl(value)) refusePlan(`the stored plan's ${key} carries a control character`)
  const trimmed = value.trim()
  if (trimmed.length > limit) refusePlan(`the stored plan's ${key} is ${trimmed.length} characters, over ${limit}`)
  return trimmed
}

/** An optional string from a stored plan's output, or `PLAN_INVALID` when it is present but the wrong shape. */
function plannedOptional(output: Readonly<Record<string, unknown>>, key: string, limit: number): string | undefined {
  const value = output[key]
  if (value === undefined) return undefined
  if (typeof value !== "string" || value.trim() === "") refusePlan(`the stored plan's ${key} is not a non-empty string`)
  if (hasControl(value)) refusePlan(`the stored plan's ${key} carries a control character`)
  const trimmed = value.trim()
  if (trimmed.length > limit) refusePlan(`the stored plan's ${key} is ${trimmed.length} characters, over ${limit}`)
  return trimmed
}

/** An optional bounded token from a stored plan's output. */
function plannedToken(output: Readonly<Record<string, unknown>>, key: string): string | undefined {
  const value = plannedOptional(output, key, 128)
  if (value !== undefined && !TOKEN.test(value)) refusePlan(`the stored plan's ${key} is not a bounded token`)
  return value
}

/** A required bounded token from a stored plan's output, or `PLAN_INVALID` when the plan carries none. */
function plannedTokenRequired(output: Readonly<Record<string, unknown>>, key: string): string {
  const value = plannedToken(output, key)
  if (value === undefined) refusePlan(`the stored plan carries no ${key}; plan the change again`)
  return value
}

/** The kind a stored generation or spend plan names, which must be the kind its action produces. */
function plannedKind(output: Readonly<Record<string, unknown>>, kind: string): string {
  const value = output["kind"]
  if (value !== kind) refusePlan(`the stored plan's kind is not ${kind}, which this action produces`)
  return kind
}

/** A stored plan's bounded language code, with the same 32-character rule the preview applies. */
function plannedLanguage(output: Readonly<Record<string, unknown>>): string {
  const language = plannedString(output, "language", LANGUAGE_LIMIT)
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(language)) refusePlan("the stored plan's language is not a language code")
  return language
}

/** A stored plan's list of 1 to `most` bounded tokens, each checked exactly as the preview checked it. */
function plannedTokens(output: Readonly<Record<string, unknown>>, key: string, most: number): string[] {
  const value = output[key]
  if (!Array.isArray(value) || value.length === 0 || value.length > most) refusePlan(`the stored plan's ${key} is not a list of 1 to ${most} ids`)
  const found: string[] = []
  const seen = new Set<string>()
  for (const entry of value) {
    if (typeof entry !== "string" || entry.trim() === "") refusePlan(`the stored plan has a ${key} entry that is not a non-empty string`)
    const token = entry.trim()
    if (!TOKEN.test(token)) refusePlan(`the stored plan has a ${key} entry that is not a bounded token`)
    if (seen.has(token)) refusePlan(`the stored plan repeats a ${key} entry`)
    seen.add(token)
    found.push(token)
  }
  return found
}

/** A whole number of takes from a stored plan's output, within the range this action keeps. */
function plannedTakes(output: Readonly<Record<string, unknown>>, key: string, least: number, most: number): number {
  const value = output[key]
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < least || value > most) {
    refusePlan(`the stored plan's ${key} is not a whole number of takes from ${least} to ${most}`)
  }
  return value
}

/** The one sentence that says what a generation costs: credits at an unknown USD price, never zero. */
function costSentence(kind: keyof typeof GENERATE, count: number): string {
  const work = `${count} ${count === 1 ? "take" : "takes"} of ${kind}`
  return `Generating ${work} spends ElevenLabs credits. This preview does not call the provider's estimate_only path, because that path can create a flow and a node; the USD price is unknown and credits are never converted to dollars. The commit runs after confirmation.`
}

/** A signed generated-file link: https on ElevenLabs' generated-file hosts, with no credentials or odd port. */
function signedLink(raw: string): string | undefined {
  try {
    return checkUrl(raw, MEDIA_HOSTS).toString()
  } catch {
    return undefined
  }
}

/** The links a generation answered, each with its id and its safe signed link, or none. */
function linksOf(data: unknown): { id: string; kind: string; url: string }[] {
  const links = plain(data) && Array.isArray(data["generation_links"]) ? data["generation_links"] : []
  const found: { id: string; kind: string; url: string }[] = []
  for (const entry of links) {
    if (!plain(entry)) continue
    const id = text(entry["generation_id"], 128)
    const raw = text(entry["download_url"], LINK_LIMIT)
    const kind = text(entry["kind"], 16)
    if (id === undefined || raw === undefined || kind === undefined) continue
    const url = signedLink(raw)
    if (url === undefined) continue
    found.push({ id, kind: (FILE_KINDS as readonly string[]).includes(kind) ? kind : "text", url })
    if (found.length >= LINKS_MAX) break
  }
  return found
}

/** How many takes the generation started and how many failed, from its own summary or from what it answered. */
function countsOf(data: unknown, links: readonly unknown[], sessions: readonly unknown[]): { started: number; failed: number } {
  const summary = plain(data) && plain(data["summary"]) ? data["summary"] : {}
  const rawLinks = plain(data) && Array.isArray(data["generation_links"]) ? data["generation_links"].length : 0
  const started = whole(summary["generations_started"]) ?? (links.length > 0 ? links.length : rawLinks > 0 ? rawLinks : sessions.length)
  return { started, failed: whole(summary["failed"]) ?? 0 }
}

/** The sessions a generation started, so a caller can poll its flow's run status, or none. */
function sessionsOf(data: unknown): string[] {
  const sessions = plain(data) && Array.isArray(data["session_ids"]) ? data["session_ids"] : []
  const found: string[] = []
  for (const entry of sessions) {
    const id = text(entry, 128)
    if (id === undefined) continue
    found.push(id)
    if (found.length >= SESSIONS_MAX) break
  }
  return found
}

/** A provider error that proves no call was dispatched, which is kept rather than reported as uncertain. */
function definiteRefusal(error: unknown): boolean {
  return error instanceof ProviderError && ["NEEDS_SIGN_IN", "PERMISSION_DENIED", "INPUT_INVALID", "RATE_LIMITED"].includes(error.code)
}

/**
 * Run the one tool a commit names, and preserve an uncertain outcome: a failure after dispatch is not retried and is
 * never reported as no effect. The plan is already consumed by the register, so a second commit answers PLAN_USED.
 */
async function runCommit(run: Read, tool: string, input: Record<string, unknown>, what: string): Promise<unknown> {
  try {
    return await run(tool, input)
  } catch (error) {
    if (definiteRefusal(error)) throw error
    throw new ProviderError("UNAVAILABLE", `ElevenLabs did not confirm ${what}, so its outcome is unknown and it may have taken effect`, "Do not repeat the call. Check the flow and the workspace in ElevenLabs before planning a new run.")
  }
}

/** A spend answer that names none of the fields an acknowledgement carries has an unknown outcome. */
function uncertainGeneration(kind: string): never {
  throw new ProviderError("UNAVAILABLE", `ElevenLabs did not confirm the ${kind} request, so its outcome is unknown and it may have started and spent credits`, "Do not repeat the call. Check the flow and the workspace in ElevenLabs before planning a new run.")
}

/** Whether a generation-like answer confirms that ElevenLabs accepted the request. */
function confirmedSpendData(data: unknown): boolean {
  const summary = plain(data) && plain(data["summary"]) ? data["summary"] : undefined
  return (
    plain(data) &&
    (text(data["flow_id"], 128) !== undefined ||
      (Array.isArray(data["session_ids"]) && data["session_ids"].length > 0) ||
      (Array.isArray(data["generation_links"]) && data["generation_links"].length > 0) ||
      whole(summary?.["generations_started"]) !== undefined ||
      whole(summary?.["failed"]) !== undefined ||
      text(data["test_run_id"], 128) !== undefined ||
      text(data["test_invocation_id"], 128) !== undefined ||
      (Array.isArray(data["test_run_ids"]) && data["test_run_ids"].length > 0) ||
      (Array.isArray(data["test_invocation_ids"]) && data["test_invocation_ids"].length > 0))
  )
}

/** The three generations share one behaviour: a line, a model and a number of takes. */
function generation(kind: keyof typeof GENERATE): Behaviour {
  const plan = GENERATE[kind]
  const label = kind === "speech" ? "The text to speak" : "The prompt"
  return {
    operations: [plan.tool],
    async preview(input, account) {
      const voice = kind === "speech" ? token(input, "voice_id") : undefined
      if (kind === "speech" && voice === undefined) refuseInput(["voice_id must name a voice from creative_list_voices"])
      const prompt = required(input, "prompt", label, PROMPT_LIMIT)
      const model = token(input, "model_id") ?? plan.model
      const generations = takes(input, "generations_count", 1, plan.most, plan.fallback)
      const work = `${generations} ${generations === 1 ? "take" : "takes"} of ${kind}`
      return {
        output: {
          kind,
          account,
          prompt,
          model,
          generations,
          ...(voice === undefined ? {} : { voice }),
        },
        changes: [
          change(`Generate ${work} with ${model}${voice === undefined ? "" : ` in the voice ${voice}`}, from: ${prompt}`),
          change("Nothing has been generated, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
          change(costSentence(kind, generations)),
        ],
        cost: {
          kind: "unknown",
          unit: "credits",
          note: `Generating ${work} spends ElevenLabs credits; the USD price is unknown.`,
        },
      }
    },
    async commit(account, output, run) {
      plannedKind(output, kind)
      const prompt = plannedString(output, "prompt", PROMPT_LIMIT)
      const model = plannedTokenRequired(output, "model")
      const generations = plannedTakes(output, "generations", 1, plan.most)
      // Only a spoken plan carries a voice; an image or a video plan that names one is not this action's own plan.
      const voice = plannedToken(output, "voice")
      if (kind === "speech" && voice === undefined) refusePlan("the stored plan names no voice")
      if (kind !== "speech" && voice !== undefined) refusePlan(`the stored plan names a voice, and a ${kind} plan carries none`)
      const input = {
        prompt,
        model_id: model,
        generations_count: generations,
        ...(voice === undefined ? {} : { voice_id: voice }),
      }
      const data = await runCommit(run, plan.tool, input, `the ${kind} request`)
      const links = linksOf(data)
      const sessions = sessionsOf(data)
      const summary = plain(data) && plain(data["summary"]) ? data["summary"] : undefined
      const flow = plain(data) ? text(data["flow_id"], 128) : undefined
      const confirmed =
        flow !== undefined ||
        sessions.length > 0 ||
        links.length > 0 ||
        (plain(data) && Array.isArray(data["generation_links"]) && data["generation_links"].length > 0) ||
        whole(summary?.["generations_started"]) !== undefined ||
        whole(summary?.["failed"]) !== undefined
      if (!confirmed) uncertainGeneration(kind)
      const counts = countsOf(data, links, sessions)
      return { account, kind, flow: flow ?? null, session_ids: sessions, started: counts.started, failed: counts.failed, links }
    },
  }
}

/** The seven behaviours, keyed by each declared action's id. */
const BEHAVIOURS: Readonly<Record<string, Behaviour>> = {
  "elevenlabs.speech-generate": generation("speech"),
  "elevenlabs.image-generate": generation("image"),
  "elevenlabs.video-generate": generation("video"),
  "elevenlabs.agent-create": {
    operations: ["agents_create"],
    async preview(input, account) {
      const prompt = required(input, "prompt", "The agent's prompt", PROMPT_LIMIT)
      const name = optional(input, "name", 100)
      const firstMessage = optional(input, "first_message", MESSAGE_LIMIT)
      const language = optional(input, "language", 16) ?? "en"
      if (!TOKEN.test(language)) refuseInput(["language must carry no whitespace or control characters"])
      const voice = token(input, "voice_id")
      const labels = tags(input, "tags")
      const described = name === undefined ? "a new agent with no name" : `a new agent named "${name}"`
      return {
        output: {
          account,
          prompt,
          language,
          ...(name === undefined ? {} : { name }),
          ...(firstMessage === undefined ? {} : { first_message: firstMessage }),
          ...(voice === undefined ? {} : { voice }),
          ...(labels === undefined ? {} : { tags: labels }),
        },
        changes: [
          change(`Create ${described}, speaking ${language}${voice === undefined ? " in the workspace default voice" : ` in the voice ${voice}`}, from a prompt of ${prompt.length} characters.`),
          change(firstMessage === undefined ? "The agent waits for the caller to speak first." : `It opens with: ${firstMessage}`),
          change("The agent joins the workspace and can be edited, tested or deleted afterwards."),
        ],
        cost: "Creating an agent is free; talking to it spends credits.",
      }
    },
    async commit(account, output, run) {
      const prompt = plannedString(output, "prompt", PROMPT_LIMIT)
      // A plan's language is never defaulted here: a plan without one is not the preview's answer.
      const language = plannedString(output, "language", 16)
      if (!TOKEN.test(language)) refusePlan("the stored plan's language is not a language code")
      const name = plannedOptional(output, "name", 100)
      const firstMessage = plannedOptional(output, "first_message", MESSAGE_LIMIT)
      const voice = plannedToken(output, "voice")
      const labels = output["tags"]
      let named: string[] | undefined
      if (labels !== undefined) {
        if (!Array.isArray(labels) || labels.length === 0 || labels.length > TAGS_MAX) refusePlan(`the stored plan's tags are not a list of 1 to ${TAGS_MAX} tags`)
        // The same trimmed, non-empty, control-free, 64-character rule the preview applies to the caller's tags.
        named = []
        for (const entry of labels) {
          if (typeof entry !== "string" || entry.trim() === "") refusePlan("the stored plan has a tag that is not a non-empty string")
          if (hasControl(entry)) refusePlan("the stored plan has a tag carrying a control character")
          if (entry.trim().length > 64) refusePlan(`the stored plan has a tag of ${entry.trim().length} characters, over 64`)
          named.push(entry.trim())
        }
      }
      const data = await runCommit(
        run,
        "agents_create",
        {
          prompt,
          language,
          ...(name === undefined ? {} : { name }),
          ...(firstMessage === undefined ? {} : { first_message: firstMessage }),
          ...(voice === undefined ? {} : { voice_id: voice }),
          ...(named === undefined ? {} : { tags: named }),
        },
        "the new agent",
      )
      const agent = plain(data) ? text(data["agent_id"], 128) : undefined
      return { account, agent: agent ?? null, name: name ?? null, language }
    },
  },
  "elevenlabs.ticket-comment": {
    operations: ["agents_add_triage_ticket_comment"],
    async preview(input, account) {
      const issue = requiredToken(input, "issue_id", "The triage ticket")
      const comment = required(input, "comment", "The comment", COMMENT_LIMIT)
      return {
        output: { account, issue, comment },
        reaches: [{ id: `elevenlabs:ticket:${issue}`, label: `the triage ticket ${issue} and everyone watching it` }],
        changes: [change(`Append a comment of ${comment.length} characters to the triage ticket ${issue}, as the signed-in workspace.`), change(`The comment reads: ${comment}`)],
        cost: "Commenting is free; ElevenLabs' own rate limits apply.",
      }
    },
    async commit(account, output, run) {
      const issue = plannedTokenRequired(output, "issue")
      const comment = plannedString(output, "comment", COMMENT_LIMIT)
      await runCommit(run, "agents_add_triage_ticket_comment", { issue_id: issue, body: { comment } }, "the triage ticket comment")
      return { account, issue, commented: true }
    },
  },
  "elevenlabs.kb-attach": {
    operations: ["agents_attach_kb_document"],
    async preview(input, account) {
      const agent = requiredToken(input, "agent_id", "The agent")
      const branch = requiredToken(input, "branch_id", "The branch")
      const document = requiredToken(input, "document_id", "The knowledge base document")
      const name = optional(input, "name", 128)
      return {
        output: { account, agent, branch, document, ...(name === undefined ? {} : { name }) },
        changes: [
          change(`Attach the knowledge base document ${document} to the agent ${agent} on the branch ${branch}${name === undefined ? "" : `, where the agent sees it as "${name}"`}.`),
          change(branch === "main" ? "The branch is main, so the live agent reads the document as soon as the draft is published." : `The change is staged on ${branch}, and reaches live traffic only when that branch is published.`),
        ],
        cost: "Attaching a document is free; indexing may take a minute.",
      }
    },
    async commit(account, output, run) {
      const agent = plannedTokenRequired(output, "agent")
      const branch = plannedTokenRequired(output, "branch")
      const document = plannedTokenRequired(output, "document")
      const name = plannedOptional(output, "name", 128)
      await runCommit(
        run,
        "agents_attach_kb_document",
        { agent_id: agent, branch_id: branch, document_id: document, ...(name === undefined ? {} : { name }) },
        "the knowledge base attachment",
      )
      return { account, agent, branch, document, attached: true }
    },
  },
  "elevenlabs.batch-call-cancel": {
    operations: ["agents_cancel_batch_call"],
    async preview(input, account) {
      const batch = requiredToken(input, "batch_id", "The batch call")
      return {
        output: { account, batch },
        changes: [
          change(`Cancel the batch call ${batch}.`),
          change("Calls in the batch that have not started are not placed, and the calls already made stand."),
        ],
        cost: "Cancelling is free, and it stops the credits the remaining calls would have spent.",
      }
    },
    async commit(account, output, run) {
      const batch = plannedTokenRequired(output, "batch")
      await runCommit(run, "agents_cancel_batch_call", { batch_id: batch }, "the batch call cancellation")
      return { account, batch, cancelled: true }
    },
  },
  "elevenlabs.agent-update": {
    operations: ["agents_update"],
    async preview(input, account) {
      const agent = requiredToken(input, "agent_id", "The agent")
      const branch = token(input, "branch_id")
      const name = optional(input, "name", 100)
      const labels = tags(input, "tags")
      if (name === undefined && labels === undefined) refuseInput(["name or tags must name a field to change"])
      const scope = branch === undefined ? "the live agent" : `the branch ${branch}`
      return {
        output: {
          account,
          agent,
          ...(branch === undefined ? {} : { branch }),
          ...(name === undefined ? {} : { name }),
          ...(labels === undefined ? {} : { tags: labels }),
        },
        changes: [
          change(`Update ${scope} for agent ${agent}.`),
          change(name === undefined ? "The agent's name stays as it is." : `The agent's name becomes "${name}".`),
          change(labels === undefined ? "The agent's tags stay as they are." : `The agent's tags become: ${labels.join(", ")}.`),
          change(branch === undefined ? "The live agent uses the change as soon as the update runs." : "The change is staged on that branch and reaches live traffic only when the branch is published."),
        ],
        cost: "Updating an agent is free; calls and tests still spend credits.",
      }
    },
    async commit(account, output, run) {
      const agent = plannedTokenRequired(output, "agent")
      const branch = plannedToken(output, "branch")
      const name = plannedOptional(output, "name", 100)
      const labels = output["tags"]
      let named: string[] | undefined
      if (labels !== undefined) {
        if (!Array.isArray(labels) || labels.length === 0 || labels.length > TAGS_MAX) refusePlan(`the stored plan's tags are not a list of 1 to ${TAGS_MAX} tags`)
        named = []
        for (const entry of labels) {
          if (typeof entry !== "string" || entry.trim() === "") refusePlan("the stored plan has a tag that is not a non-empty string")
          if (hasControl(entry)) refusePlan("the stored plan has a tag carrying a control character")
          if (entry.trim().length > 64) refusePlan(`the stored plan has a tag of ${entry.trim().length} characters, over 64`)
          named.push(entry.trim())
        }
      }
      if (name === undefined && named === undefined) refusePlan("the stored plan names no name or tag to update")
      await runCommit(
        run,
        "agents_update",
        {
          agent_id: agent,
          ...(branch === undefined ? {} : { branch_id: branch }),
          ...(name === undefined ? {} : { name }),
          ...(named === undefined ? {} : { tags: named }),
        },
        "the agent update",
      )
      return { account, agent, branch: branch ?? null, name: name ?? null, tags: named ?? null, updated: true }
    },
  },
  "elevenlabs.transcribe": {
    operations: ["creative_transcribe_audio"],
    async preview(input, account) {
      const model = token(input, "model_id")
      if (model === undefined) refuseInput(["model_id must name a transcription model"])
      const flow = token(input, "flow_id")
      const viewState = token(input, "view_state_id")
      return {
        output: {
          account,
          kind: "transcription",
          model,
          ...(flow === undefined ? {} : { flow }),
          ...(viewState === undefined ? {} : { view_state: viewState }),
        },
        changes: [
          change(`Transcribe audio with ${model}${flow === undefined ? " on a new Flow" : ` on the Flow ${flow}`}.`),
          change("Nothing has been transcribed, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
          change("Running the transcription spends ElevenLabs credits. The USD price is unknown and credits are never converted to dollars. The commit runs after confirmation."),
        ],
        cost: {
          kind: "unknown",
          unit: "credits",
          note: `Transcribing audio with ${model} spends ElevenLabs credits; the USD price is unknown.`,
        },
      }
    },
    async commit(account, output, run) {
      plannedKind(output, "transcription")
      const model = plannedTokenRequired(output, "model")
      const flow = plannedToken(output, "flow")
      const viewState = plannedToken(output, "view_state")
      const data = await runCommit(
        run,
        "creative_transcribe_audio",
        {
          model_id: model,
          ...(flow === undefined ? {} : { flow_id: flow }),
          ...(viewState === undefined ? {} : { view_state_id: viewState }),
        },
        "the transcription request",
      )
      if (!confirmedSpendData(data)) uncertainGeneration("transcription")
      const links = linksOf(data)
      const sessions = sessionsOf(data)
      const summary = plain(data) && plain(data["summary"]) ? data["summary"] : undefined
      const returnedFlow = plain(data) ? text(data["flow_id"], 128) : undefined
      const counts = countsOf(data, links, sessions)
      const confirmed =
        returnedFlow !== undefined ||
        sessions.length > 0 ||
        links.length > 0 ||
        (plain(data) && Array.isArray(data["generation_links"]) && data["generation_links"].length > 0) ||
        whole(summary?.["generations_started"]) !== undefined ||
        whole(summary?.["failed"]) !== undefined
      if (!confirmed) uncertainGeneration("transcription")
      return { account, kind: "transcription", flow: returnedFlow ?? null, session_ids: sessions, started: counts.started, failed: counts.failed, links }
    },
  },
  "elevenlabs.image-edit": {
    operations: ["creative_edit_image"],
    async preview(input, account) {
      const prompt = required(input, "prompt", "The prompt", PROMPT_LIMIT)
      const model = token(input, "model_id") ?? "gpt-image-2.5-sunburst"
      const generations = takes(input, "generations_count", 1, 4, 1)
      const flow = token(input, "flow_id")
      const work = `${generations} ${generations === 1 ? "take" : "takes"} of image editing`
      return {
        output: {
          account,
          kind: "image-edit",
          prompt,
          model,
          generations,
          ...(flow === undefined ? {} : { flow }),
        },
        changes: [
          change(`Edit an image with ${model} for ${work}${flow === undefined ? "" : ` on the Flow ${flow}`}, from: ${prompt}`),
          change("Nothing has been edited, charged or written yet; this preview does not call ElevenLabs' estimate_only path, which can create a flow and a node; the commit runs the confirmed tool once."),
          change(`Editing the image spends ElevenLabs credits for ${work}. The USD price is unknown and credits are never converted to dollars. The commit runs after confirmation.`),
        ],
        cost: {
          kind: "unknown",
          unit: "credits",
          note: "Editing an image spends ElevenLabs credits; the USD price is unknown.",
        },
      }
    },
    async commit(account, output, run) {
      plannedKind(output, "image-edit")
      const prompt = plannedString(output, "prompt", PROMPT_LIMIT)
      const model = plannedTokenRequired(output, "model")
      const generations = plannedTakes(output, "generations", 1, 4)
      const flow = plannedToken(output, "flow")
      const data = await runCommit(
        run,
        "creative_edit_image",
        {
          prompt,
          model_id: model,
          generations_count: generations,
          ...(flow === undefined ? {} : { flow_id: flow }),
        },
        "the image edit request",
      )
      if (!confirmedSpendData(data)) uncertainGeneration("image edit")
      const links = linksOf(data)
      const sessions = sessionsOf(data)
      const summary = plain(data) && plain(data["summary"]) ? data["summary"] : undefined
      const returnedFlow = plain(data) ? text(data["flow_id"], 128) : undefined
      const counts = countsOf(data, links, sessions)
      const confirmed =
        returnedFlow !== undefined ||
        sessions.length > 0 ||
        links.length > 0 ||
        (plain(data) && Array.isArray(data["generation_links"]) && data["generation_links"].length > 0) ||
        whole(summary?.["generations_started"]) !== undefined ||
        whole(summary?.["failed"]) !== undefined
      if (!confirmed) uncertainGeneration("image edit")
      return { account, kind: "image-edit", flow: returnedFlow ?? null, session_ids: sessions, started: counts.started, failed: counts.failed, links }
    },
  },
  "elevenlabs.voice-design": {
    operations: ["creative_design_voice"],
    async preview(input, account) {
      const voiceDescription = required(input, "voice_description", "The voice description", VOICE_DESCRIPTION_LIMIT)
      const textLine = required(input, "text", "The line to read", VOICE_TEXT_LIMIT)
      const language = required(input, "language", "The language", LANGUAGE_LIMIT)
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(language)) refuseInput(["language must carry no whitespace or control characters"])
      const model = token(input, "model_id")
      return {
        output: {
          account,
          voice_description: voiceDescription,
          text: textLine,
          language,
          ...(model === undefined ? {} : { model }),
        },
        changes: [
          change(`Design a voice from: ${voiceDescription}`),
          change(`Have it read, in ${language}: ${textLine}`),
          change("Nothing has been designed, charged or written yet; this preview calls no provider tool and runs the confirmed tool once after confirmation."),
          change("Designing a voice spends ElevenLabs credits. The USD price is unknown and credits are never converted to dollars."),
        ],
        cost: {
          kind: "unknown",
          unit: "credits",
          note: "Designing a voice spends ElevenLabs credits; the USD price is unknown.",
        },
      }
    },
    async commit(account, output, run) {
      const voiceDescription = plannedString(output, "voice_description", VOICE_DESCRIPTION_LIMIT)
      const textLine = plannedString(output, "text", VOICE_TEXT_LIMIT)
      const language = plannedLanguage(output)
      const model = plannedToken(output, "model")
      const data = await runCommit(
        run,
        "creative_design_voice",
        {
          voice_description: voiceDescription,
          text: textLine,
          language,
          ...(model === undefined ? {} : { model_id: model }),
        },
        "the voice design request",
      )
      if (!plain(data) || Object.keys(data).length === 0) uncertainGeneration("voice design")
      const raw = plain(data) ? data["generated_voice_ids"] : undefined
      const ids: string[] = []
      if (Array.isArray(raw)) {
        for (const entry of raw) {
          const id = text(entry, 128)
          if (id !== undefined) ids.push(id)
          if (ids.length >= 8) break
        }
      }
      const single = plain(data) ? text(data["generated_voice_id"], 128) : undefined
      if (ids.length === 0 && single !== undefined) ids.push(single)
      return { account, voice_description: voiceDescription, language, generated_voice_ids: ids }
    },
  },
  "elevenlabs.voice-save": {
    operations: ["creative_save_designed_voice"],
    async preview(input, account) {
      const generatedVoice = requiredToken(input, "generated_voice_id", "The generated voice")
      const name = required(input, "name", "The name", 100)
      const description = required(input, "description", "The description", VOICE_SAVE_DESCRIPTION_LIMIT)
      return {
        output: { account, generated_voice: generatedVoice, name, description },
        changes: [
          change(`Save the designed voice ${generatedVoice} as "${name}".`),
          change(`Its description reads: ${description}`),
          change("The saved voice joins the workspace and can be used by agents or speech generation."),
        ],
        cost: "Saving a designed voice is free; designing or using voices may spend credits.",
      }
    },
    async commit(account, output, run) {
      const generatedVoice = plannedTokenRequired(output, "generated_voice")
      const name = plannedString(output, "name", 100)
      const description = plannedString(output, "description", VOICE_SAVE_DESCRIPTION_LIMIT)
      const data = await runCommit(
        run,
        "creative_save_designed_voice",
        { generated_voice_id: generatedVoice, name, description },
        "the designed voice save",
      )
      const voice = plain(data) ? (text(data["voice_id"], 128) ?? text(data["generated_voice_id"], 128)) : undefined
      return { account, voice: voice ?? null, name, saved: true }
    },
  },
  "elevenlabs.agent-test-run": {
    operations: ["agents_run_tests"],
    async preview(input, account) {
      const agent = requiredToken(input, "agent_id", "The agent")
      const rawTests = input["test_ids"]
      if (!Array.isArray(rawTests) || rawTests.length === 0 || rawTests.length > TESTS_MAX) refuseInput([`test_ids must list 1 to ${TESTS_MAX} test ids`])
      const tests: string[] = []
      const seen = new Set<string>()
      for (const entry of rawTests) {
        if (typeof entry !== "string" || entry.trim() === "") refuseInput(["every test_ids entry must be a non-empty string"])
        const tokenValue = entry.trim()
        if (!TOKEN.test(tokenValue)) refuseInput(["every test_ids entry must be letters, digits, dots, dashes or underscores, starting with a letter or a digit"])
        if (seen.has(tokenValue)) refuseInput(["test_ids repeats a test id"])
        seen.add(tokenValue)
        tests.push(tokenValue)
      }
      const work = `${tests.length} ${tests.length === 1 ? "test" : "tests"}`
      return {
        output: { account, agent, tests },
        changes: [
          change(`Run ${work} against agent ${agent}: ${tests.join(", ")}.`),
          change("Nothing has run, charged or written yet; this preview calls no provider tool and runs the confirmed tool once after confirmation."),
          change(`Running ${work} spends ElevenLabs credits. The USD price is unknown and credits are never converted to dollars.`),
        ],
        cost: {
          kind: "unknown",
          unit: "credits",
          note: `Running ${work} against agent ${agent} spends ElevenLabs credits; the USD price is unknown.`,
        },
      }
    },
    async commit(account, output, run) {
      const agent = plannedTokenRequired(output, "agent")
      const tests = plannedTokens(output, "tests", TESTS_MAX)
      const data = await runCommit(
        run,
        "agents_run_tests",
        { agent_id: agent, body: { tests: tests.map((test_id) => ({ test_id })) } },
        "the agent test run",
      )
      if (!plain(data) || Object.keys(data).length === 0) uncertainGeneration("test run")
      const rawIds = plain(data)
        ? (Array.isArray(data["test_run_ids"]) ? data["test_run_ids"] : Array.isArray(data["test_invocation_ids"]) ? data["test_invocation_ids"] : Array.isArray(data["run_ids"]) ? data["run_ids"] : [])
        : []
      const runIds: string[] = []
      for (const entry of rawIds) {
        const id = text(entry, 128)
        if (id !== undefined) runIds.push(id)
        if (runIds.length >= 20) break
      }
      const single = plain(data) ? (text(data["test_run_id"], 128) ?? text(data["test_invocation_id"], 128)) : undefined
      if (runIds.length === 0 && single !== undefined) runIds.push(single)
      return { account, agent, tests, ...(runIds.length === 0 ? {} : { run_ids: runIds }), started: true }
    },
  },
}

/** The output schema of one action, wrapped for a commit's answer. */
function commitOutput(output: JsonSchema): JsonSchema {
  return {
    type: "object",
    properties: { output, trust: { type: "string", enum: [TRUST] } },
    required: ["output", "trust"],
    additionalProperties: false,
  } as const satisfies JsonSchema
}

/** The stored plan's output, checked as this action's own and this account's. */
function storedPlan(action: ActionItem, call: MethodCall): Readonly<Record<string, unknown>> {
  const plan = plain(call.plan) ? call.plan : {}
  const output = plain(plan["output"]) ? plan["output"] : {}
  if (plan["method"] !== action.commit || output["account"] !== call.account) {
    throw new ProviderError("PLAN_INVALID", `the stored plan is not the preview ${action.preview} answered for ${call.account}`, "Plan the change again, then commit the new planId.")
  }
  return output
}

/** One action's planning read: it writes nothing and calls no provider tool. */
function planHandler(action: ActionItem, behaviour: Behaviour, provider: Provider, profileOf: ProfileOf): MethodHandler {
  // The action's input names `account` for the caller, and the register adds that selector to the handler's own input,
  // so the handler's schema is the action's input without it.
  const declared = action.input as { readonly properties?: Readonly<Record<string, unknown>>; readonly required?: readonly string[]; readonly [key: string]: unknown }
  const { account: _account, ...properties } = declared.properties ?? {}
  const input = {
    ...declared,
    properties,
    ...(declared.required === undefined ? {} : { required: declared.required.filter((key) => key !== "account") }),
  } as JsonSchema
  return {
    description: `Preview ${action.title ?? action.id}: check the input and show the exact change, cost and limits. It writes nothing, calls no provider tool and charges nothing. It binds the plan to the account and, when the host asserts one, the grant revision, and answers the planId that ${action.commit} runs.`,
    input,
    output: PLAN_OUTPUT,
    async run(input, call) {
      const preview = await behaviour.preview(input, call.account)
      const binding = await planBinding(provider, call.account, profileOf, call.principal)
      const answer = {
        method: action.commit,
        output: preview.output,
        changes: [...preview.changes],
        cost: preview.cost,
        ...(preview.reaches === undefined ? {} : { reaches: [...preview.reaches] }),
        trust: TRUST,
        binding,
      }
      withinBudget(answer)
      return answer
    },
  }
}

/** One action's commit: it re-checks the plan and runs the one live tool the plan described. */
function commitHandler(action: ActionItem, behaviour: Behaviour, provider: Provider, profileOf: ProfileOf): MethodHandler {
  return {
    description: `Commit ${action.title ?? action.id} with the planId ${action.preview} answered. It takes only the planId, checks the account, region, sign-in and any host-asserted grant revision, then runs the one declared ElevenLabs tool once after confirmation.`,
    input: COMMIT_INPUT,
    output: commitOutput(action.output),
    async run(_input, call) {
      const output = storedPlan(action, call)
      await assertPlanBinding(provider, call.account, profileOf, call.plan, call.principal)
      const answer = await behaviour.commit(call.account, output, provider.tools(call.account, call, behaviour.operations), call, provider)
      return { output: answer, trust: TRUST }
    },
  }
}

/** Every declared action's planning read and commit, except `elevenlabs.media.save`, which has its own handlers. */
export function actionHandlers(manifest: Manifest, provider: Provider, profileOf: ProfileOf): HandlerTable {
  const table: Record<string, MethodHandler> = {}
  for (const action of manifest.actions) {
    const behaviour = BEHAVIOURS[action.id]
    if (behaviour === undefined) continue
    table[action.preview] = planHandler(action, behaviour, provider, profileOf)
    table[action.commit] = commitHandler(action, behaviour, provider, profileOf)
  }
  return table
}
