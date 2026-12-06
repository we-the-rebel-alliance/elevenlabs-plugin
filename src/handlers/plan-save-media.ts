import type { JsonSchema } from "@we-the-rebel-alliance/plugin-contract/manifest"
import type { MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { join } from "node:path"
import { checkUrl, mediaName } from "../provider/media.ts"
import { expandRoot } from "../provider/media/policy.ts"
import type { Provider } from "../provider/elevenlabs.ts"
import { SAVE_SCHEMA } from "./save-media.ts"

/** What `plan_save_media` answers inside `output`, and what the commit reads from `call.plan`. */
export interface SaveMediaPlan {
  readonly root: string
  readonly url: string
  readonly name: string
  readonly overwrite: boolean
}

export const SAVE_PLAN_SCHEMA = {
  type: "object",
  properties: {
    method: { type: "string", enum: ["save_media"] },
    output: {
      type: "object",
      properties: {
        root: { type: "string", minLength: 1, title: "Media folder" },
        url: { type: "string", minLength: 1, title: "Signed link" },
        name: { type: "string", minLength: 1, title: "File name" },
        overwrite: { type: "boolean", title: "Replace an existing file" },
      },
      required: ["root", "url", "name", "overwrite"],
      additionalProperties: false,
    },
    changes: { type: "array", maxItems: 20, items: { type: "string", minLength: 1, maxLength: 500 } },
    trust: { type: "string", enum: ["untrusted"] },
  },
  required: ["method", "output", "changes", "trust"],
  additionalProperties: false,
} as const satisfies JsonSchema

/** `plan_save_media`: the file the save action will write, without fetching or writing anything. */
export function planSaveMediaHandler(provider: Provider): MethodHandler {
  const root = provider.media.root
  return {
    description:
      "Preview the elevenlabs.media.save action: name the signed link a generation returned and optionally the file name and whether to replace an existing file. It writes nothing and fetches nothing; it answers the folder and file name the commit will write.",
    input: SAVE_SCHEMA,
    output: SAVE_PLAN_SCHEMA,
    async run(input) {
      const raw = typeof input["url"] === "string" ? input["url"] : ""
      const url = checkUrl(raw, provider.media.hosts)
      const asked = typeof input["name"] === "string" && input["name"].trim() !== "" ? input["name"] : undefined
      const name = mediaName(url, asked)
      const overwrite = input["overwrite"] === true
      const folder = expandRoot(root)
      const described = `Write ${join(folder, name)}${overwrite ? ", replacing an existing file" : ""}. The extension follows the file's type.`
      return {
        method: "save_media",
        output: { root: folder, url: url.toString(), name, overwrite },
        changes: [described],
        trust: "untrusted",
      }
    },
  }
}
