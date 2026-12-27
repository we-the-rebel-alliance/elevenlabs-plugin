import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest, PACKAGE } from "../../src/manifest.ts"
import { createFakeProvider, fakeCall, TEST_PRINCIPAL, type FakeLink, type FakeProvider } from "../support/fake-provider.ts"

const root = fileURLToPath(new URL("../..", import.meta.url))
const options = { access: "all", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
const scratch = mkdtempSync(join(tmpdir(), "elevenlabs-beta-routes-"))
const accountEvents = { path: join(scratch, "events.jsonl") }
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

interface Step {
  readonly call: string
  readonly input?: Readonly<Record<string, unknown>>
  readonly commit?: boolean
  readonly tamper?: { readonly path: readonly string[]; readonly value: unknown }
  readonly expect: Readonly<Record<string, unknown>>
}

interface RouteCase {
  readonly caseId: string
  readonly route: string
  readonly account: string
  readonly setup?: Readonly<Record<string, unknown>>
  readonly steps: readonly Step[]
  readonly finalEffects: readonly { readonly kind: string; readonly tool: string }[]
}

interface RouteFixture {
  readonly version: number
  readonly plugin: string
  readonly now: string
  readonly cases: readonly RouteCase[]
}

const fixture = JSON.parse(readFileSync(join(root, "fixtures", "beta", "routes.json"), "utf8")) as RouteFixture

/** Whether every field in expected is present in actual with the same value; arrays compare in full. */
function subset(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length && expected.every((entry, index) => subset(actual[index], entry))
  }
  if (typeof expected === "object" && expected !== null) {
    if (typeof actual !== "object" || actual === null || Array.isArray(actual)) return false
    return Object.entries(expected).every(([key, value]) => subset((actual as Record<string, unknown>)[key], value))
  }
  return actual === expected
}

/** Apply one path change to a cloned stored plan, as a tampering test does. */
function tamper(plan: unknown, change: { readonly path: readonly string[]; readonly value: unknown }): unknown {
  const copy = structuredClone(plan) as Record<string, unknown>
  let target = copy
  for (const key of change.path.slice(0, -1)) target = target[key] as Record<string, unknown>
  target[change.path.at(-1)!] = change.value
  return copy
}

function errorOf(error: unknown): { code: string; message: string } {
  const held = error as { refusal?: { code?: unknown; message?: unknown }; code?: unknown; message?: unknown }
  return {
    code: String(held.refusal?.code ?? held.code ?? "NO_CODE"),
    message: String(held.refusal?.message ?? held.message ?? error),
  }
}

function setupProvider(provider: FakeProvider, setup: Readonly<Record<string, unknown>> | undefined): void {
  if (setup === undefined) return
  const state = setup["state"]
  if (typeof state === "object" && state !== null) {
    for (const [alias, value] of Object.entries(state as Record<string, "ready" | "needs_sign_in" | "error">)) provider.setState(alias, value)
  }
  const unknown = setup["unknownOutcome"]
  if (typeof unknown === "object" && unknown !== null) {
    const entry = unknown as { alias: string; tool: string; mode: "throw" | "empty" }
    provider.setUnknownOutcome(entry.alias, entry.tool, entry.mode)
  }
  const requested = setup["requestedOnly"]
  if (typeof requested === "object" && requested !== null) {
    const entry = requested as { alias: string; tool: string }
    provider.setRequestedOnly(entry.alias, entry.tool)
  }
  const links = setup["links"]
  if (typeof links === "object" && links !== null) {
    const entry = links as { alias: string; tool: string; links: readonly FakeLink[] }
    provider.setLinks(entry.alias, entry.tool, entry.links)
  }
}

describe("the deterministic beta route fixtures", () => {
  test("are closed, versioned and identify this plugin", () => {
    expect(fixture.version).toBe(1)
    expect(fixture.plugin).toBe(PACKAGE)
    expect(fixture.cases.length).toBeGreaterThan(20)
    expect(new Set(fixture.cases.map((entry) => entry.caseId)).size).toBe(fixture.cases.length)
    for (const entry of fixture.cases) {
      expect(["method", "action"], entry.caseId).toContain(entry.route)
      expect(entry.steps.length, entry.caseId).toBeGreaterThan(0)
    }
  })

  for (const entry of fixture.cases) {
    test(entry.caseId, async () => {
      const provider = createFakeProvider()
      setupProvider(provider, entry.setup)
      const table = createHandlers({
        manifest,
        options,
        provider,
        hostVersion: "2.6.7",
        accountProblems: [],
        accountEvents,
        now: () => Date.parse(fixture.now),
      })
      let plan: unknown
      // The synthetic route table runs as a host that asserts a grant revision unless a case models one that does not.
      const principal = entry.setup?.["noPrincipal"] === true ? null : TEST_PRINCIPAL
      for (const step of entry.steps) {
        const handler = table[step.call]
        expect(handler, `${entry.caseId}: ${step.call}`).toBeDefined()
        if (handler === undefined) return
        let outcome: { ok: true; value: unknown } | { ok: false; code: string; message: string }
        if (step.commit === true) {
          const stored = step.tamper === undefined ? structuredClone(plan) : tamper(plan, step.tamper)
          outcome = await handler
            .run({ planId: "fixture-plan" }, { ...fakeCall(entry.account, "rpc", undefined, principal), plan: stored })
            .then((value) => ({ ok: true as const, value }))
            .catch((error: unknown) => ({ ok: false as const, ...errorOf(error) }))
        } else {
          const input = { ...(step.input ?? {}) }
          outcome = await handler
            .run(input, fakeCall(entry.account, "rpc", undefined, principal))
            .then((value) => ({ ok: true as const, value }))
            .catch((error: unknown) => ({ ok: false as const, ...errorOf(error) }))
          if (outcome.ok && step.call.startsWith("plan_")) plan = outcome.value
        }
        const expected = step.expect
        expect(outcome.ok, `${entry.caseId}: ${step.call}`).toBe(expected["ok"])
        expect(provider.effects.length, `${entry.caseId}: effects after ${step.call}`).toBe(expected["effects"])
        if (!outcome.ok) {
          expect(outcome.code, `${entry.caseId}: ${step.call}`).toBe(expected["code"])
          if (typeof expected["errorContains"] === "string") expect(outcome.message).toContain(expected["errorContains"])
          continue
        }
        const value = outcome.value as Record<string, unknown>
        if (expected["output"] !== undefined) {
          expect(subset(value, expected["output"]), `${entry.caseId}: output`).toBe(true)
        }
        if (Array.isArray(expected["eventIds"])) {
          expect((value["events"] as { external_id: string }[]).map((event) => event.external_id)).toEqual(expected["eventIds"])
        }
        if (expected["eventsMetadataOnly"] === true) {
          for (const event of value["events"] as { text: string; url: unknown; actors: { role: string }[]; labels: string[] }[]) {
            expect(event.text).toBe("")
            expect(event.url).toBeNull()
            expect(event.actors.map((actor) => actor.role)).toEqual(["agent"])
            expect(event.labels.every((label) => /^(?:status|outcome|direction):/.test(label))).toBe(true)
          }
        }
        if (expected["snapshotEditable"] !== undefined) {
          expect((value["data"] as { editable: unknown }).editable).toBe(expected["snapshotEditable"])
        }
        if (Array.isArray(expected["snapshotItemIds"])) {
          expect((value["data"] as { items: { id: string }[] }).items.map((item) => item.id)).toEqual(expected["snapshotItemIds"])
        }
        if (Array.isArray(expected["accountAliases"])) {
          expect((value["accounts"] as { alias: string }[]).map((account) => account.alias)).toEqual(expected["accountAliases"])
        }
        if (typeof expected["accountCount"] === "number") {
          expect((value["accounts"] as unknown[]).length).toBe(expected["accountCount"])
        }
        if (Array.isArray(expected["accountServers"])) {
          expect((value["accounts"] as { server: string }[]).map((account) => account.server)).toEqual(expected["accountServers"])
        }
        if (typeof expected["scopesContain"] === "string") {
          expect(value["scopes"] as string[]).toContain(expected["scopesContain"])
        }
        if (Array.isArray(expected["absentFields"])) {
          for (const field of expected["absentFields"]) expect(Object.hasOwn(value, String(field)), `${entry.caseId}: ${String(field)}`).toBe(false)
        }
        if (Array.isArray(expected["absentOutputFields"])) {
          const nested = (value["output"] as { output?: Record<string, unknown> } | undefined)?.output ?? {}
          for (const field of expected["absentOutputFields"]) expect(Object.hasOwn(nested, String(field)), `${entry.caseId}: ${String(field)}`).toBe(false)
        }
        if (typeof expected["nextStepContains"] === "string") {
          expect(String(value["nextStep"] ?? "")).toContain(expected["nextStepContains"])
        }
        if (typeof expected["changesContain"] === "string") {
          expect((value["changes"] as string[]).join(" ")).toContain(expected["changesContain"])
        }
        if (typeof expected["reachesId"] === "string") {
          expect((value["reaches"] as { id: string }[] | undefined)?.[0]?.id).toBe(expected["reachesId"])
        }
      }
      expect(provider.effects.map((effect) => ({ kind: effect.kind, tool: effect.tool }))).toEqual(entry.finalEffects)
      // No fixture case may cause a provider call outside the declared effect ledger.
      expect(provider.effects.every((effect) => typeof effect.alias === "string" && typeof effect.tool === "string")).toBe(true)
    })
  }
})
