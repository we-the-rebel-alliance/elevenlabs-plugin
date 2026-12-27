import {
  ACCOUNTS_ADD_SCHEMA,
  ACCOUNTS_REMOVE_SCHEMA,
  accountsOf,
  type AccountProfile,
  type DynamicAccountAddInput,
  type DynamicAccountErrorCode,
  type DynamicAccountRemoveInput,
  type DynamicAccountsManager,
} from "@we-the-rebel-alliance/plugin-contract/accounts"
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

/** Strict answer schema for `accounts_add`. */
export const ACCOUNTS_ADD_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    alias: { type: "string", minLength: 1 },
    name: { type: "string", minLength: 1 },
    addedAt: { type: "string", minLength: 1 },
    label: { type: "string", minLength: 1 },
    ownerId: { type: "string", minLength: 1 },
    problems: { type: "array", items: { type: "string" } },
  },
  required: ["alias", "name", "addedAt", "problems"],
  additionalProperties: false,
}

/** Strict answer schema for `accounts_remove`. */
export const ACCOUNTS_REMOVE_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    alias: { type: "string", minLength: 1 },
    name: { type: "string", minLength: 1 },
    removed: { type: "boolean", const: true },
    problems: { type: "array", items: { type: "string" } },
  },
  required: ["alias", "name", "removed", "problems"],
  additionalProperties: false,
}

function throwDynamicError(error: { readonly code: DynamicAccountErrorCode; readonly what: string; readonly next: string }): never {
  switch (error.code) {
    case "ACCOUNT_UNKNOWN":
      throw new ProviderError("ACCOUNT_UNKNOWN", error.what, error.next)
    case "ACCOUNT_INVALID":
    case "ACCOUNT_DUPLICATE":
      throw new ProviderError("INPUT_INVALID", error.what, error.next)
    case "ACCOUNT_STATIC":
      throw new ProviderError("PERMISSION_DENIED", error.what, error.next)
    case "UNSUPPORTED":
      throw new ProviderError("UNAVAILABLE", error.what, error.next)
  }
}

/** `accounts_list`: list every configured alias with its region, server, non-secret label and active state. */
export function accountsHandler(
  manifest: Manifest,
  options: Readonly<Record<string, unknown>>,
  provider: Provider,
  getAccounts?: () => readonly AccountProfile[],
): MethodHandler {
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
      const profiles = getAccounts !== undefined ? getAccounts() : (() => {
        const plan = accountsOf(manifest, options)
        return plan.ok ? plan.value.accounts : []
      })()
      const accounts = await Promise.all(profiles.map((profile) => provider.accountInfo(profile.alias, profile.profile)))
      return { accounts, trust: TRUST }
    },
  }
}

/** `accounts_add`: persist and register a dynamic ElevenLabs account alias at runtime. */
export function accountsAddHandler(dynamicAccounts?: Pick<DynamicAccountsManager, "add">): MethodHandler {
  return {
    description: "Add a dynamic ElevenLabs account alias at runtime, register its MCP server and reload without restarting the plugin. Optional input: alias, profile, label, ownerId.",
    input: ACCOUNTS_ADD_SCHEMA,
    output: ACCOUNTS_ADD_OUTPUT_SCHEMA,
    async run(input) {
      if (dynamicAccounts === undefined) {
        throw new ProviderError("UNAVAILABLE", "dynamic account management is unavailable in this runtime", "Configure static accounts in options.accounts or restart the plugin host.")
      }
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new ProviderError("INPUT_INVALID", "accounts_add input must be an object", "Pass an object with optional alias, profile, label or ownerId.")
      }
      const result = await dynamicAccounts.add(input as DynamicAccountAddInput)
      if (!result.ok) throwDynamicError(result)
      return result.value
    },
  }
}

/** `accounts_remove`: remove a dynamic ElevenLabs account alias at runtime without disturbing sibling accounts. */
export function accountsRemoveHandler(dynamicAccounts?: Pick<DynamicAccountsManager, "remove">): MethodHandler {
  return {
    description: "Remove a dynamic ElevenLabs account alias at runtime and unregister its MCP server without affecting other accounts. Static options.accounts aliases cannot be removed here. Input: alias.",
    input: ACCOUNTS_REMOVE_SCHEMA,
    output: ACCOUNTS_REMOVE_OUTPUT_SCHEMA,
    async run(input) {
      if (dynamicAccounts === undefined) {
        throw new ProviderError("UNAVAILABLE", "dynamic account management is unavailable in this runtime", "Remove static accounts from options.accounts or restart the plugin host.")
      }
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new ProviderError("INPUT_INVALID", "accounts_remove input must be an object", "Pass an object with the dynamic alias to remove.")
      }
      const result = await dynamicAccounts.remove(input as unknown as DynamicAccountRemoveInput)
      if (!result.ok) throwDynamicError(result)
      return result.value
    },
  }
}
