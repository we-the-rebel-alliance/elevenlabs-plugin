import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { connectionCard, connectionPage, connectionView, parsePresentation, type ConnectionInput } from "@we-the-rebel-alliance/plugin-contract/presentation"
import { manifest } from "../../src/manifest.ts"
import { OAUTH_SCOPE_LIST } from "../../src/provider/elevenlabs.ts"

const root = fileURLToPath(new URL("../..", import.meta.url))
const presentation = parsePresentation(JSON.parse(readFileSync(join(root, "presentation.v1.json"), "utf8")), manifest)
const providerIcon = `data:image/png;base64,${readFileSync(join(root, "assets", "icon-128.png")).toString("base64")}`

interface ScreenFixture {
  readonly name: string
  readonly brand: { readonly name: string; readonly accent?: string } | null
  readonly cases: readonly {
    readonly label: string
    readonly stage: ConnectionInput["stage"]
    readonly theme?: ConnectionInput["theme"]
    readonly account?: string
    readonly scopes?: readonly string[]
    readonly target?: ConnectionInput["target"]
    readonly observation?: ConnectionInput["observation"]
    readonly expected: {
      readonly stage: string
      readonly title: string
      readonly body?: string
      readonly accessScopes: readonly string[]
      readonly unknownDescription?: string
      readonly escapedText?: string
      readonly accountLabel?: string
      readonly account?: string
      readonly brandVisible: boolean
      readonly theme?: string
    }
  }[]
}

const fixtures = readdirSync(join(root, "fixtures", "screens"))
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file) => JSON.parse(readFileSync(join(root, "fixtures", "screens", file), "utf8")) as ScreenFixture)

describe("the host-owned connection presentation", () => {
  test("the sidecar is neutral, matches the manifest and describes every requested scope", () => {
    expect(presentation.provider).toEqual({ id: "elevenlabs", label: "ElevenLabs" })
    expect(presentation.connection).toBeDefined()
    const descriptions = presentation.connection?.scopeDescriptions ?? {}
    expect(Object.keys(descriptions).sort()).toEqual([...OAUTH_SCOPE_LIST].sort())
    for (const description of Object.values(descriptions)) {
      expect(typeof description).toBe("string")
      expect(description.trim()).toBe(description)
      expect(description.length).toBeGreaterThan(0)
      expect(description).not.toMatch(/[<>]/)
    }
    const raw = JSON.stringify(presentation)
    for (const brand of ["Harbour", "Cedar"]) expect(raw).not.toContain(brand)
    expect(presentation.connection?.setup).toBeUndefined()
  })

  test("has neutral, alternate-brand and wrong-account fixtures", () => {
    expect(fixtures.map((fixture) => fixture.name)).toEqual(["alternate-cedar", "alternate-harbour", "neutral", "wrong-account"])
  })

  for (const fixture of fixtures) {
    describe(`fixture ${fixture.name}`, () => {
      for (const entry of fixture.cases) {
        test(entry.label, () => {
          const input: ConnectionInput = {
            presentation,
            providerIcon,
            stage: entry.stage,
            ...(fixture.brand === null ? {} : { brand: fixture.brand }),
            ...(entry.theme === undefined ? {} : { theme: entry.theme }),
            ...(entry.account === undefined ? {} : { account: entry.account }),
            ...(entry.scopes === undefined ? {} : { scopes: entry.scopes }),
            ...(entry.target === undefined ? {} : { target: entry.target }),
            ...(entry.observation === undefined ? {} : { observation: entry.observation }),
          }
          const view = connectionView(input)
          const expected = entry.expected
          expect(view.stage).toBe(expected.stage)
          expect(view.title).toBe(expected.title)
          if (expected.body !== undefined) expect(view.body).toBe(expected.body)
          expect(view.provider).toBe("ElevenLabs")
          expect(view.access.map((item) => item.scope)).toEqual(expected.accessScopes)
          if (expected.unknownDescription !== undefined) {
            expect(view.access.find((item) => item.scope === expected.unknownDescription)?.description).toBe(expected.unknownDescription)
          }
          if (expected.accountLabel !== undefined) expect(view.accountLabel).toBe(expected.accountLabel)
          if (expected.account !== undefined) expect(view.account).toBe(expected.account)

          const page = connectionPage(input)
          const card = connectionCard(input, "Continue")
          expect(page).toContain(`data-stage="${expected.stage}"`)
          expect(page).toContain(`data-theme="${expected.theme ?? entry.theme ?? "auto"}"`)
          expect(page).toContain("Content-Security-Policy")
          expect(page).toContain("default-src 'none'")
          expect(page).not.toContain("<script")
          expect(page).not.toMatch(/(?:src|href)="https?:/i)
          if (view.stage === entry.stage) expect(card).toContain('<button type="button"')
          else expect(card).not.toContain('<button type="button"')
          expect(card).toContain(":focus-visible")
          expect(page).toContain('role="status"')
          if (fixture.brand === null) {
            expect(page).not.toContain("Harbour")
            expect(page).not.toContain("Cedar")
          } else {
            expect(page).toContain(fixture.brand.name)
            expect(card).toContain(fixture.brand.name)
          }
          if (expected.escapedText !== undefined) {
            expect(page).toContain(expected.escapedText)
            expect(page).not.toContain("<script>alert(1)</script>")
          }
          if (expected.stage === "failed") expect(page).not.toContain("convai_read")
          if (expected.accessScopes.length === 0) expect(page).not.toContain("Requested access")
        })
      }
    })
  }
})
