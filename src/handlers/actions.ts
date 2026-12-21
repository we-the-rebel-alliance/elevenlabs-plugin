/**
 * The seven writes the plugin owns, each as a planning read and a commit (contract §8).
 *
 * A preview writes nothing and charges nothing. It checks the caller's input, and for the three generations it asks
 * ElevenLabs for a price through the tool's own `estimate_only` path, which starts no generation; when that price is
 * unavailable the plan says so rather than inventing one. It answers the plan the register stores, with the exact work
 * a person confirms.
 *
 * A commit reads the stored plan, checks that it names this action and this account, checks every field again as the
 * plan recorded it, and runs the one live ElevenLabs tool the plan described through the provider.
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

/** The most characters a prompt may take: well under the register's 64 KB plan limit. */
export const PROMPT_LIMIT = 16_000

/** The most characters a triage ticket comment may take, the live tool's own `maxLength`. */
export const COMMENT_LIMIT = 10_000

/** The most characters a first message may take, so a plan stays small. */
export const MESSAGE_LIMIT = 2_000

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

/** One action's preview: the output a person sees, and the sentences that say what it changes and who it reaches. */
interface Preview {
  readonly output: Record<string, unknown>
  readonly changes: readonly string[]
  readonly cost: string
  readonly reaches?: readonly { readonly id: string; readonly label: string }[]
}

/** One action's behaviour, keyed by its declared id. */
interface Behaviour {
  /** The live tools the action may run, and the only operations its plan and commit assert. */
  readonly operations: readonly string[]
  /** Check the plan's input and answer what a person confirms. Throws `INPUT_INVALID` for an input it refuses. */
  preview(input: Readonly<Record<string, unknown>>, account: string, run: Read, call: MethodCall): Promise<Preview>
  /**
   * Re-check the stored plan's output as the plan recorded it, run the one live tool, and answer what it saved. Every
   * field is checked again, so a forged or tampered plan is `PLAN_INVALID` rather than a call the vendor refuses.
   */
  commit(account: string, output: Readonly<Record<string, unknown>>, run: Read, call: MethodCall): Promise<Record<string, unknown>>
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

/** A finite, non-negative number from a vendor answer, or undefined: a price may be fractional. */
const amount = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined)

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
  const trimmed = value.trim()
  if (trimmed.length > limit) refusePlan(`the stored plan's ${key} is ${trimmed.length} characters, over ${limit}`)
  return trimmed
}

/** An optional string from a stored plan's output, or `PLAN_INVALID` when it is present but the wrong shape. */
function plannedOptional(output: Readonly<Record<string, unknown>>, key: string, limit: number): string | undefined {
  const value = output[key]
  if (value === undefined) return undefined
  if (typeof value !== "string" || value.trim() === "") refusePlan(`the stored plan's ${key} is not a non-empty string`)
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

/** The kind a stored generation plan names, which must be the kind its action generates. */
function plannedKind(output: Readonly<Record<string, unknown>>, kind: keyof typeof GENERATE): string {
  const value = output["kind"]
  if (value !== kind) refusePlan(`the stored plan's kind is not ${kind}, which this action generates`)
  return kind
}

/** A whole number of takes from a stored plan's output, within the range this action keeps. */
function plannedTakes(output: Readonly<Record<string, unknown>>, key: string, least: number, most: number): number {
  const value = output[key]
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < least || value > most) {
    refusePlan(`the stored plan's ${key} is not a whole number of takes from ${least} to ${most}`)
  }
  return value
}

/** The price ElevenLabs answered for one generation, as its own `estimate_only` answer carries it. */
interface Estimate {
  readonly credits?: number
  readonly priceCents?: number
  readonly currency?: string
  readonly needsConfirmation: boolean
}

/** A price in one sentence: the credits and the money, as far as ElevenLabs states them. */
function priceOf(estimate: Estimate): string {
  const parts = [
    ...(estimate.credits === undefined ? [] : [`${estimate.credits} credits`]),
    ...(estimate.priceCents === undefined ? [] : [`about ${(estimate.priceCents / 100).toFixed(2)} ${estimate.currency ?? "USD"}`]),
  ]
  return parts.length === 0 ? "a cost ElevenLabs did not state" : parts.join(", ")
}

/** The names OpenCode gives a permission the person declined, blocked or corrected. */
const HOST_DENIALS = ["Permission.DeclinedError", "Permission.BlockedError", "Permission.CorrectedError"] as const

/** Whether a value names one of those permissions, by its `_tag` or its `name`. */
function namesDenial(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false
  const held = value as { readonly _tag?: unknown; readonly name?: unknown }
  return HOST_DENIALS.some((denial) => held._tag === denial || held.name === denial)
}

/**
 * Whether a failure is the person's own answer to a permission ask, rather than a price the vendor could not give.
 * OpenCode raises a `Tool.Error` whose inner `error` carries the permission's `_tag` or `name`, so the wrapper is
 * unwrapped before the name is read.
 */
function declined(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false
  if (namesDenial(error)) return true
  const wrapper = error as { readonly _tag?: unknown; readonly name?: unknown; readonly error?: unknown }
  if (wrapper._tag !== "Tool.Error" && wrapper.name !== "Tool.Error") return false
  return namesDenial(wrapper.error)
}

/**
 * Ask ElevenLabs what one generation costs, with the tool's own `estimate_only` path, which starts no generation and
 * charges nothing. A price that cannot be read is no price: the plan says so instead of guessing. A declined,
 * blocked or corrected permission ask is the person's answer, so it is raised as `PERMISSION_DENIED` rather than
 * swallowed; a cancelled call is raised as it is.
 */
async function estimateOf(run: Read, tool: string, input: Record<string, unknown>, call: MethodCall): Promise<Estimate | undefined> {
  try {
    const data = await run(tool, { ...input, estimate_only: true })
    const estimate = plain(data) && plain(data["estimate"]) ? data["estimate"] : undefined
    if (estimate === undefined) return undefined
    const blocking = Array.isArray(estimate["blocking_errors"]) ? estimate["blocking_errors"].map((entry) => text(entry, 200)).filter((entry): entry is string => entry !== undefined) : []
    // ElevenLabs refuses this run before charging. Say why now, never after a person has confirmed the work.
    if (blocking.length > 0) {
      throw new ProviderError("INPUT_INVALID", `ElevenLabs will not run this generation: ${blocking[0]}`, "Change the prompt or the model, then plan again; the tool's own guide names what the model accepts.")
    }
    const credits = amount(estimate["credits"])
    const priceCents = amount(estimate["price_cents"])
    const currency = text(estimate["currency"], 8)
    return {
      ...(credits === undefined ? {} : { credits }),
      ...(priceCents === undefined ? {} : { priceCents }),
      ...(currency === undefined ? {} : { currency }),
      needsConfirmation: estimate["needs_confirmation"] === true,
    }
  } catch (error) {
    if (call.signal.aborted) throw error
    if (declined(error)) {
      throw new ProviderError("PERMISSION_DENIED", "The person declined the price check, or this run cannot ask", "Do not ask again: nothing was generated or charged. Plan the run again only when the person asks for it.")
    }
    if (error instanceof ProviderError && error.code === "INPUT_INVALID") throw error
    // No price this time: the plan still answers, and says the cost is unpriced rather than inventing a number.
    return undefined
  }
}

/** The one sentence that says what a generation costs, from a price or from the absence of one. */
function costSentence(kind: keyof typeof GENERATE, count: number, estimate: Estimate | undefined): string {
  const work = `${count} ${count === 1 ? "take" : "takes"} of ${kind}`
  if (estimate === undefined) {
    return `Generating ${work} spends ElevenLabs credits, and this preview could not read the price; the tool's estimate_only input prices the same run without charging.`
  }
  return `Generating ${work} spends ElevenLabs credits: ${priceOf(estimate)}${estimate.needsConfirmation ? ", over this plan's own limit, so the person must agree to the cost" : ""}.`
}

/** The sentence a person reads beside the cost: what was priced, and that nothing has run yet. */
function estimateSentence(estimate: Estimate | undefined): string {
  if (estimate === undefined) {
    return "ElevenLabs gave no price for this run, so the cost is whatever its pricing says for the model; nothing has been generated or charged yet."
  }
  return `ElevenLabs prices this run at ${priceOf(estimate)}; nothing has been generated or charged yet.`
}

/** The links a generation answered, each with its id and its signed link, or none. */
function linksOf(data: unknown): { id: string; kind: string; url: string }[] {
  const links = plain(data) && Array.isArray(data["generation_links"]) ? data["generation_links"] : []
  const found: { id: string; kind: string; url: string }[] = []
  for (const entry of links) {
    if (!plain(entry)) continue
    const id = text(entry["generation_id"], 128)
    const url = text(entry["download_url"], LINK_LIMIT)
    const kind = text(entry["kind"], 16)
    if (id === undefined || url === undefined || kind === undefined) continue
    found.push({ id, kind: (FILE_KINDS as readonly string[]).includes(kind) ? kind : "text", url })
    if (found.length >= LINKS_MAX) break
  }
  return found
}

/** How many takes the generation started and how many failed, from its own summary or from the links it answered. */
function countsOf(data: unknown, links: readonly unknown[]): { started: number; failed: number } {
  const summary = plain(data) && plain(data["summary"]) ? data["summary"] : {}
  return { started: whole(summary["generations_started"]) ?? links.length, failed: whole(summary["failed"]) ?? 0 }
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

/** The three generations share one behaviour: a line, a model, a number of takes, and a price. */
function generation(kind: keyof typeof GENERATE): Behaviour {
  const plan = GENERATE[kind]
  const label = kind === "speech" ? "The text to speak" : "The prompt"
  return {
    operations: [plan.tool],
    async preview(input, account, run, call) {
      const voice = kind === "speech" ? token(input, "voice_id") : undefined
      if (kind === "speech" && voice === undefined) refuseInput(["voice_id must name a voice from creative_list_voices"])
      const prompt = required(input, "prompt", label, PROMPT_LIMIT)
      const model = token(input, "model_id") ?? plan.model
      const generations = takes(input, "generations_count", 1, plan.most, plan.fallback)
      const tool: Record<string, unknown> = { prompt, model_id: model, generations_count: generations, ...(voice === undefined ? {} : { voice_id: voice }) }
      const estimate = await estimateOf(run, plan.tool, tool, call)
      const work = `${generations} ${generations === 1 ? "take" : "takes"} of ${kind}`
      return {
        output: {
          kind,
          account,
          prompt,
          model,
          generations,
          ...(voice === undefined ? {} : { voice }),
          ...(estimate === undefined
            ? {}
            : {
                estimate: {
                  ...(estimate.credits === undefined ? {} : { credits: estimate.credits }),
                  ...(estimate.priceCents === undefined ? {} : { price_cents: estimate.priceCents }),
                  needs_confirmation: estimate.needsConfirmation,
                },
              }),
        },
        changes: [change(`Generate ${work} with ${model}${voice === undefined ? "" : ` in the voice ${voice}`}, from: ${prompt}`), change(estimateSentence(estimate))],
        cost: costSentence(kind, generations, estimate),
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
      const data = await run(plan.tool, {
        prompt,
        model_id: model,
        generations_count: generations,
        ...(voice === undefined ? {} : { voice_id: voice }),
      })
      const links = linksOf(data)
      const counts = countsOf(data, links)
      const flow = plain(data) ? text(data["flow_id"], 128) : undefined
      return { account, kind, flow: flow ?? null, session_ids: sessionsOf(data), started: counts.started, failed: counts.failed, links }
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
        // The same trimmed, non-empty, 64-character rule the preview applies to the caller's tags.
        named = []
        for (const entry of labels) {
          if (typeof entry !== "string" || entry.trim() === "") refusePlan("the stored plan has a tag that is not a non-empty string")
          if (entry.trim().length > 64) refusePlan(`the stored plan has a tag of ${entry.trim().length} characters, over 64`)
          named.push(entry.trim())
        }
      }
      const data = await run("agents_create", {
        prompt,
        language,
        ...(name === undefined ? {} : { name }),
        ...(firstMessage === undefined ? {} : { first_message: firstMessage }),
        ...(voice === undefined ? {} : { voice_id: voice }),
        ...(named === undefined ? {} : { tags: named }),
      })
      const agent = plain(data) ? text(data["agent_id"], 128) : undefined
      return { account, agent: agent ?? null, name: name ?? null, language }
    },
  },
  "elevenlabs.ticket-comment": {
    operations: ["agents_add_triage_ticket_comment"],
    async preview(input, account) {
      const issue = required(input, "issue_id", "The triage ticket", 128)
      const comment = required(input, "comment", "The comment", COMMENT_LIMIT)
      return {
        output: { account, issue, comment },
        reaches: [{ id: `elevenlabs:ticket:${issue}`, label: `the triage ticket ${issue} and everyone watching it` }],
        changes: [change(`Append a comment of ${comment.length} characters to the triage ticket ${issue}, as the signed-in workspace.`), change(`The comment reads: ${comment}`)],
        cost: "Commenting is free; ElevenLabs' own rate limits apply.",
      }
    },
    async commit(account, output, run) {
      const issue = plannedString(output, "issue", 128)
      const comment = plannedString(output, "comment", COMMENT_LIMIT)
      await run("agents_add_triage_ticket_comment", { issue_id: issue, body: { comment } })
      return { account, issue, commented: true }
    },
  },
  "elevenlabs.kb-attach": {
    operations: ["agents_attach_kb_document"],
    async preview(input, account) {
      const agent = required(input, "agent_id", "The agent", 128)
      const branch = required(input, "branch_id", "The branch", 128)
      const document = required(input, "document_id", "The knowledge base document", 128)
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
      const agent = plannedString(output, "agent", 128)
      const branch = plannedString(output, "branch", 128)
      const document = plannedString(output, "document", 128)
      const name = plannedOptional(output, "name", 128)
      await run("agents_attach_kb_document", { agent_id: agent, branch_id: branch, document_id: document, ...(name === undefined ? {} : { name }) })
      return { account, agent, branch, document, attached: true }
    },
  },
  "elevenlabs.batch-call-cancel": {
    operations: ["agents_cancel_batch_call"],
    async preview(input, account) {
      const batch = required(input, "batch_id", "The batch call", 128)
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
      const batch = plannedString(output, "batch", 128)
      await run("agents_cancel_batch_call", { batch_id: batch })
      return { account, batch, cancelled: true }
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

/** One action's planning read: it writes nothing, and for a generation it prices the run without starting it. */
function planHandler(action: ActionItem, behaviour: Behaviour, provider: Provider): MethodHandler {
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
    description: `Preview ${action.title ?? action.id}: check the input, and for a generation price the run with ElevenLabs' own estimate, which generates nothing. It answers the planId that ${action.commit} runs, and it writes nothing.`,
    input,
    output: PLAN_OUTPUT,
    async run(input, call) {
      const preview = await behaviour.preview(input, call.account, provider.tools(call.account, call, behaviour.operations), call)
      const answer = {
        method: action.commit,
        output: preview.output,
        changes: [...preview.changes],
        cost: preview.cost,
        ...(preview.reaches === undefined ? {} : { reaches: [...preview.reaches] }),
        trust: TRUST,
      }
      withinBudget(answer)
      return answer
    },
  }
}

/** One action's commit: it re-checks the plan and runs the one live tool the plan described. */
function commitHandler(action: ActionItem, behaviour: Behaviour, provider: Provider): MethodHandler {
  return {
    description: `Commit ${action.title ?? action.id} with the planId ${action.preview} answered. It takes only the planId, runs the one ElevenLabs tool the plan described, and writes nothing else.`,
    input: COMMIT_INPUT,
    output: commitOutput(action.output),
    async run(_input, call) {
      const output = storedPlan(action, call)
      const answer = await behaviour.commit(call.account, output, provider.tools(call.account, call, behaviour.operations), call)
      return { output: answer, trust: TRUST }
    },
  }
}

/** Every declared action's planning read and commit, except `elevenlabs.media.save`, which has its own handlers. */
export function actionHandlers(manifest: Manifest, provider: Provider): HandlerTable {
  const table: Record<string, MethodHandler> = {}
  for (const action of manifest.actions) {
    const behaviour = BEHAVIOURS[action.id]
    if (behaviour === undefined) continue
    table[action.preview] = planHandler(action, behaviour, provider)
    table[action.commit] = commitHandler(action, behaviour, provider)
  }
  return table
}
