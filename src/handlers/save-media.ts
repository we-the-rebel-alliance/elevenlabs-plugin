import type { JsonSchema } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { COMMIT_INPUT, type MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { expandRoot } from "../provider/media/policy.ts"
import { checkUrl, mediaName } from "../provider/media.ts"
import { ProviderError } from "../errors.ts"
import type { Provider } from "../provider/elevenlabs.ts"
import { assertPlanBinding, type ProfileOf } from "./binding.ts"
import type { SaveMediaPlan } from "./plan-save-media.ts"

export const SAVE_SCHEMA = {
  type: "object",
  properties: {
    url: {
      type: "string",
      minLength: 1,
      title: "Signed link",
      description: "The signed link a generation returned, on elevenlabsusercontent.com. It expires about two hours after the generation.",
    },
    name: {
      type: "string",
      title: "File name",
      description: "The file name to write. The extension is taken from the file's type when the name has none.",
    },
    overwrite: {
      type: "boolean",
      title: "Replace an existing file",
      description: "Replace a file of that name that is already there. Off by default.",
    },
  },
  required: ["url"],
  additionalProperties: false,
} as const satisfies JsonSchema

/** What the preview answers: the folder, link and name the commit will write, without fetching anything. */
export const SAVE_PLAN_OUTPUT = {
  type: "object",
  properties: {
    root: { type: "string", minLength: 1, title: "Media folder" },
    url: { type: "string", minLength: 1, title: "Signed link" },
    name: { type: "string", minLength: 1, title: "File name" },
    overwrite: { type: "boolean", title: "Replace an existing file" },
  },
  required: ["root", "url", "name", "overwrite"],
  additionalProperties: false,
} as const satisfies JsonSchema

/** What the commit answers: the file it wrote. */
const SAVE_OUTPUT = {
  type: "object",
  required: ["path", "bytes", "sha256", "mime"],
  properties: {
    path: { type: "string", title: "Path", description: "The absolute path the file was written to." },
    bytes: { type: "integer", minimum: 0, title: "Bytes written", description: "The file's size in bytes." },
    sha256: { type: "string", title: "SHA-256", description: "The SHA-256 of the bytes written." },
    mime: { type: "string", title: "Media type", description: "The file's media type, as ElevenLabs declared it." },
    durationSeconds: { type: "number", title: "Duration in seconds", description: "The duration, when the file states one." },
  },
  additionalProperties: false,
} as const satisfies JsonSchema

/** The action's one output shape: the preview's plan or the commit's file, as `act` validates both. */
export const SAVE_ACTION_OUTPUT = {
  anyOf: [SAVE_PLAN_OUTPUT, SAVE_OUTPUT],
} as const satisfies JsonSchema

/** The commit's answer: the file, marked untrusted, as `act` reads it. */
export const SAVE_ANSWER = {
  type: "object",
  properties: {
    output: SAVE_OUTPUT,
    trust: { type: "string", enum: ["untrusted"] },
  },
  required: ["output", "trust"],
  additionalProperties: false,
} as const satisfies JsonSchema

/** The plan a commit runs with, checked: the register stores what `plan_save_media` answered. */
function planOf(value: unknown): SaveMediaPlan {
  const plan = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined
  if (plan?.["method"] !== "save_media") {
    throw new ProviderError("PLAN_INVALID", "the stored plan is not a save_media plan", "Preview the save again, then commit the planId it answers.")
  }
  const answer = plan["output"]
  const record = typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>) : undefined
  const root = record?.["root"]
  const url = record?.["url"]
  const name = record?.["name"]
  const overwrite = record?.["overwrite"]
  if (typeof root !== "string" || root === "" || typeof url !== "string" || url === "" || typeof name !== "string" || name === "" || typeof overwrite !== "boolean") {
    throw new ProviderError("PLAN_INVALID", "the save plan does not carry the file this commit writes", "Preview the save again, then commit the planId it answers.")
  }
  return { root, url, name, overwrite }
}

/** The model-facing description: what the tool does, where files go, and that no bytes enter the conversation. */
function saveDescription(root: string): string {
  return `Commit a plan_save_media plan: save a generated ElevenLabs file to disk from the signed link a generation returned, and report its path, size, sha256 and, when the file states one, its duration. It takes only the planId, re-checks the account, sign-in and any host-asserted grant revision, and writes under ${root}. The link expires in about two hours. The file never enters the conversation: no bytes are returned, only the path. A save also needs OpenCode's external_directory rule for the folder.`
}

/** `save_media`: the commit of the `elevenlabs.media.save` action; no bytes pass through the model. */
export function saveMediaHandler(provider: Provider, profileOf: ProfileOf): MethodHandler {
  const root = provider.media.root
  return {
    description: saveDescription(root),
    input: COMMIT_INPUT,
    output: SAVE_ANSWER,
    async run(_input, call) {
      const plan = planOf(call.plan)
      await assertPlanBinding(provider, call.account, profileOf, call.plan, call.principal)
      const folder = expandRoot(root)
      if (plan.root !== folder) {
        throw new ProviderError("PLAN_INVALID", "the save plan names a different media folder", "Preview the save again, then commit the planId it answers.")
      }
      const url = checkUrl(plan.url, provider.media.hosts)
      if (plan.name !== mediaName(url, plan.name)) {
        throw new ProviderError("PLAN_INVALID", "the save plan names a file the preview did not name", "Preview the save again, then commit the planId it answers.")
      }
      await provider.assertDirectory(call, folder)
      const saved = await provider.save({ url: url.toString(), name: plan.name, overwrite: plan.overwrite }, call)
      return { output: saved, trust: "untrusted" }
    },
  }
}
