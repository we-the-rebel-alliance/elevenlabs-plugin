import type { JsonSchema } from "@we-the-rebel-alliance/plugin-contract/manifest"
import type { MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { join } from "node:path"
import { checkUrl, mediaName } from "../provider/media.ts"
import { expandRoot } from "../provider/media/policy.ts"
import type { Provider } from "../provider/elevenlabs.ts"
import { planBinding, type ProfileOf } from "./binding.ts"
import { SAVE_PLAN_OUTPUT, SAVE_SCHEMA } from "./save-media.ts"

/** What `plan_save_media` answers inside `output`, and what the commit reads from `call.plan`. */
export interface SaveMediaPlan {
  readonly root: string
  readonly url: string
  readonly name: string
  readonly overwrite: boolean
}

const SAVE_PLAN_SCHEMA = {
  type: "object",
  properties: {
    method: { type: "string", enum: ["save_media"] },
    output: SAVE_PLAN_OUTPUT,
    changes: { type: "array", maxItems: 20, items: { type: "string", minLength: 1, maxLength: 500 } },
    trust: { type: "string", enum: ["untrusted"] },
    binding: {
      type: "object",
      properties: {
        alias: { type: "string", minLength: 1 },
        server: { type: "string", minLength: 1 },
        region: { type: "string", minLength: 1 },
        integrationID: { type: "string", minLength: 1 },
        ownerID: { type: "string", minLength: 1 },
        generation: { type: "integer", minimum: 0 },
        grants: {
          type: "array",
          items: {
            type: "object",
            properties: {
              grantId: { type: "string", minLength: 1 },
              grantRev: { type: "integer", minimum: 0 },
            },
            required: ["grantId", "grantRev"],
            additionalProperties: false,
          },
        },
      },
      required: ["alias", "server", "region", "integrationID", "ownerID", "generation", "grants"],
      additionalProperties: false,
    },
  },
  required: ["method", "output", "changes", "trust", "binding"],
  additionalProperties: false,
} as const satisfies JsonSchema

/** `plan_save_media`: the file the save action will write, without fetching or writing anything. */
export function planSaveMediaHandler(provider: Provider, profileOf: ProfileOf): MethodHandler {
  const root = provider.media.root
  return {
    description:
      "Preview the elevenlabs.media.save action: name the signed link a generation returned and optionally the file name and whether to replace an existing file. It writes nothing and fetches nothing; it answers the folder and file name the commit will write. The plan binds to the account and, when the host asserts one, the grant revision.",
    input: SAVE_SCHEMA,
    output: SAVE_PLAN_SCHEMA,
    async run(input, call) {
      const raw = typeof input["url"] === "string" ? input["url"] : ""
      const url = checkUrl(raw, provider.media.hosts)
      const asked = typeof input["name"] === "string" && input["name"].trim() !== "" ? input["name"] : undefined
      const name = mediaName(url, asked)
      const overwrite = input["overwrite"] === true
      const folder = expandRoot(root)
      const binding = await planBinding(provider, call.account, profileOf, call.principal)
      const described = `Write ${join(folder, name)}${overwrite ? ", replacing an existing file" : ""}. The extension follows the file's type.`
      return {
        method: "save_media",
        output: { root: folder, url: url.toString(), name, overwrite },
        changes: [described],
        trust: "untrusted",
        binding,
      }
    },
  }
}
