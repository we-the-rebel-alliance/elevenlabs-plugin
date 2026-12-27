import type { AccountProfile } from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { HostPrincipal } from "@we-the-rebel-alliance/plugin-contract/credentials"
import { ProviderError } from "../errors.ts"
import type { AccountBinding, Provider } from "../provider/elevenlabs.ts"

/** The configured profile for an alias, from the options the plugin started with. */
export type ProfileOf = (alias: string) => AccountProfile["profile"] | undefined

/** One host-asserted grant binding: the authoritative id and revision a plan was previewed and committed under. */
export interface GrantBinding {
  readonly grantId: string
  readonly grantRev: number
}

/** The host's grant assertion on one call: absent, a valid binding list, or malformed and refused. */
type GrantAssertion = { readonly kind: "none" } | { readonly kind: "grants"; readonly grants: readonly GrantBinding[] } | { readonly kind: "invalid" }

/** A plan's private binding: the account state plus the host-asserted grant revision proof. */
export interface PlanBinding extends AccountBinding {
  readonly grants: readonly GrantBinding[]
}

const plain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** Sort and deduplicate grant bindings, so host list order never changes a comparison. */
function sortGrants(grants: readonly GrantBinding[]): GrantBinding[] {
  const seen = new Map<string, GrantBinding>()
  for (const grant of grants) seen.set(`${grant.grantId}\u0000${grant.grantRev}`, grant)
  return [...seen.values()].sort((left, right) => (left.grantId < right.grantId ? -1 : left.grantId > right.grantId ? 1 : left.grantRev - right.grantRev))
}

/**
 * Read the host's grant assertion from the host-asserted principal. An absent principal or a principal with no grant
 * fields asserts no grant revision, as on stock OpenCode. A present but malformed or ambiguous assertion is invalid
 * and refused fail-closed rather than being mistaken for an absent one.
 */
function grantAssertionOf(principal: HostPrincipal | undefined): GrantAssertion {
  if (principal === undefined) return { kind: "none" }
  const raw = principal as unknown as Record<string, unknown>
  const hasMany = raw["grants"] !== undefined && raw["grants"] !== null
  const hasOneId = raw["grantId"] !== undefined && raw["grantId"] !== null
  const hasOneRev = raw["grantRev"] !== undefined && raw["grantRev"] !== null
  if (hasMany && (hasOneId || hasOneRev)) return { kind: "invalid" }
  if (hasMany) {
    if (!Array.isArray(raw["grants"]) || raw["grants"].length === 0) return { kind: "invalid" }
    const parsed: GrantBinding[] = []
    for (const entry of raw["grants"]) {
      if (!plain(entry)) return { kind: "invalid" }
      const grantId = typeof entry["grantId"] === "string" ? entry["grantId"].trim() : ""
      const grantRev = entry["grantRev"]
      if (grantId === "" || typeof grantRev !== "number" || !Number.isSafeInteger(grantRev) || grantRev < 0) return { kind: "invalid" }
      parsed.push({ grantId, grantRev })
    }
    return { kind: "grants", grants: sortGrants(parsed) }
  }
  if (!hasOneId && !hasOneRev) return { kind: "none" }
  if (!hasOneId || !hasOneRev) return { kind: "invalid" }
  const grantId = typeof raw["grantId"] === "string" ? raw["grantId"].trim() : ""
  const grantRev = raw["grantRev"]
  if (grantId === "" || typeof grantRev !== "number" || !Number.isSafeInteger(grantRev) || grantRev < 0) return { kind: "invalid" }
  return { kind: "grants", grants: [{ grantId, grantRev }] }
}

/** Extract the authoritative grant binding from the host-asserted principal; malformed assertions are refused. */
export function grantProofOf(principal: HostPrincipal | undefined): GrantBinding[] {
  const assertion = grantAssertionOf(principal)
  if (assertion.kind === "invalid") {
    throw new ProviderError(
      "ACCOUNT_MISMATCH",
      "the host-asserted grant binding is malformed, so the commit cannot prove the grant matches the preview",
      "Preview and commit through a host that asserts a valid grant id and revision, or omit the grant assertion.",
    )
  }
  return assertion.kind === "grants" ? [...assertion.grants] : []
}

/** Whether a stored binding carries the well-formed plan binding shape, including its grant proof list. */
function validBinding(value: unknown): value is PlanBinding {
  if (!plain(value)) return false
  for (const key of ["alias", "server", "region", "integrationID", "ownerID"] as const) {
    const field = value[key]
    if (typeof field !== "string" || field.trim() === "") return false
  }
  const generation = value["generation"]
  if (typeof generation !== "number" || !Number.isSafeInteger(generation) || generation < 0) return false
  const grants = value["grants"]
  if (!Array.isArray(grants)) return false
  for (const entry of grants) {
    if (!plain(entry)) return false
    const grantId = entry["grantId"]
    const grantRev = entry["grantRev"]
    if (typeof grantId !== "string" || grantId.trim() === "" || typeof grantRev !== "number" || !Number.isSafeInteger(grantRev) || grantRev < 0) return false
  }
  return true
}

const sameGrants = (stored: readonly GrantBinding[], current: readonly GrantBinding[]): boolean =>
  stored.length === current.length && stored.every((grant, index) => grant.grantId === current[index]?.grantId && grant.grantRev === current[index]?.grantRev)

/** Bind a new plan to the account state and the host-asserted grant revision, when the host supplies one. */
export async function planBinding(provider: Provider, alias: string, profileOf: ProfileOf, principal?: HostPrincipal): Promise<PlanBinding> {
  const current = await provider.binding(alias, profileOf(alias))
  return { ...current, grants: grantProofOf(principal) }
}

/**
 * Refuse a stored plan whose account state changed, or whose host-asserted grant binding changed since its preview.
 * When neither the preview nor the commit carries a host-asserted grant revision (stock OpenCode), the account
 * binding alone decides. When either side asserts grants, the stored and current grant lists must match exactly and
 * fail closed otherwise. The account state is read from the host and options again; the grant proof comes only from
 * the host-asserted principal on this call, never from the plan or caller input.
 */
export async function assertPlanBinding(
  provider: Provider,
  alias: string,
  profileOf: ProfileOf,
  plan: unknown,
  principal?: HostPrincipal,
): Promise<void> {
  const stored = plain(plan) ? plan["binding"] : undefined
  if (!validBinding(stored)) {
    throw new ProviderError("PLAN_INVALID", "the stored plan carries no account, region, sign-in and grant binding", "Plan the change again, then commit the new planId.")
  }
  const current = await planBinding(provider, alias, profileOf, principal)
  if (
    stored.alias !== alias ||
    stored.alias !== current.alias ||
    stored.server !== current.server ||
    stored.region !== current.region ||
    stored.integrationID !== current.integrationID ||
    stored.ownerID !== current.ownerID ||
    stored.generation !== current.generation
  ) {
    throw new ProviderError(
      "ACCOUNT_MISMATCH",
      "the stored plan was made for another account, region or sign-in and is no longer valid",
      "Plan the change again with the current account, region and sign-in, then commit the new planId.",
    )
  }
  if ((stored.grants.length > 0 || current.grants.length > 0) && !sameGrants(stored.grants, current.grants)) {
    throw new ProviderError(
      "ACCOUNT_MISMATCH",
      "the host-asserted grant id or revision is missing from the plan or changed since the preview, so the stored plan is no longer valid",
      "Plan the change again with the current account and grant revision, then commit the new planId.",
    )
  }
}
