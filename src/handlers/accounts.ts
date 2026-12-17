import { accountsOf } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { TRUST } from "@we-the-rebel-alliance/plugin-contract/events"
import type { JsonSchema, Manifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import type { MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { ProviderError } from "../errors.ts"
import type { Provider } from "../provider/elevenlabs.ts"
import { EMPTY_INPUT } from "./schemas.ts"

/** Strict answer schema for `accounts_list`. */
export const ACCOUNTS_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    accounts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          account: { type: "string", minLength: 1 },
          server: { type: "string", minLength: 1 },
          region: { type: "string", enum: ["global", "us", "eu", "in", "sg"] },
          integrationID: { type: "string", minLength: 1 },
          credentialID: { type: "string", minLength: 1 },
          label: { type: "string", minLength: 1 },
          active: { type: "boolean" },
        },
        required: ["account", "server", "region", "active"],
        additionalProperties: false,
      },
    },
    trust: { type: "string", enum: ["untrusted"] },
  },
  required: ["accounts", "trust"],
  additionalProperties: false,
}

/** `accounts_list`: list every configured alias with its region, server, non-secret label and active state. */
export function accountsHandler(manifest: Manifest, options: Readonly<Record<string, unknown>>, provider: Provider): MethodHandler {
  return {
    description: "List every configured ElevenLabs account alias with its server, region, non-secret sign-in label and whether its sign-in is active.",
    input: EMPTY_INPUT,
    output: ACCOUNTS_SCHEMA,
    async run(input) {
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new ProviderError("INPUT_INVALID", "accounts_list input must be an object", "Pass an empty object {}.")
      }
      const extra = Object.keys(input)
      if (extra.length > 0) {
        throw new ProviderError("INPUT_INVALID", `accounts_list takes no input fields; remove ${extra.join(", ")}`, "Pass an empty object {}.")
      }
      const plan = accountsOf(manifest, options)
      const profiles = plan.ok ? plan.value.accounts : []
      const accounts = await Promise.all(profiles.map((profile) => provider.accountInfo(profile.alias, profile.profile)))
      return { accounts, trust: TRUST }
    },
  }
}
