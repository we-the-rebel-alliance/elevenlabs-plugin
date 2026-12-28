import { readFileSync } from "node:fs"
import { describe, expect, test } from "vitest"
import { accountsOf, resolveAccount } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { watchAccounts } from "../../src/accounts.ts"
import { manifest } from "../../src/manifest.ts"
import { endpointFor, OAUTH_SCOPE_LIST, REGIONS } from "../../src/provider/elevenlabs.ts"
import { createFakeProvider, fakeBus } from "../support/fake-provider.ts"

const options = { access: "all", accounts: { work: { region: "eu" }, personal: { region: "global" } } }
const plan = accountsOf(manifest, options)

describe("the account plan", () => {
  test("reads two aliases, each with its own region", () => {
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.value.accounts).toEqual([
      { alias: "work", profile: { region: "eu" } },
      { alias: "personal", profile: { region: "global" } },
    ])
    expect(plan.value.accounts.map((account) => endpointFor(account.profile))).toEqual([REGIONS.eu, REGIONS.global])
  })

  test("resolves a named alias, refuses a missing and an unknown one", () => {
    if (!plan.ok) throw new Error("the plan should be valid")
    expect(resolveAccount(plan.value.accounts, { account: "work" })).toMatchObject({ ok: true, alias: "work" })
    expect(resolveAccount(plan.value.accounts, {})).toMatchObject({ ok: false, code: "ACCOUNT_REQUIRED" })
    expect(resolveAccount(plan.value.accounts, { account: "nobodyhere" })).toMatchObject({ ok: false, code: "ACCOUNT_UNKNOWN" })
  })

  test("registers one vendor MCP server per alias with the region's endpoint and the scope pin", async () => {
    const servers = new Map<string, unknown>()
    const store = new Map<string, unknown>()
    const ctx = {
      storage: { get: async (key: string) => store.get(key), set: async (key: string, value: unknown) => void store.set(key, value) },
      mcp: {
        transform: async (callback: (editor: unknown) => void) => {
          callback({ set: (name: string, config: unknown) => void servers.set(name, config), remove: (name: string) => void servers.delete(name) })
        },
      },
      integration: { transform: async () => undefined },
    }
    const { registerFor } = await import("../../src/accounts.ts")
    const result = await registerFor(ctx as never, manifest, options)
    expect(result.problems).toEqual([])
    expect([...servers.keys()].sort()).toEqual(["elevenlabs-personal", "elevenlabs-work"])
    expect(servers.get("elevenlabs-work")).toMatchObject({ type: "remote", url: REGIONS.eu, oauth: { scope: expect.stringContaining("convai_read") } })
    expect(servers.get("elevenlabs-personal")).toMatchObject({ type: "remote", url: REGIONS.global })
  })

  test("refuses a profile region the manifest does not declare", () => {
    expect(accountsOf(manifest, { accounts: { work: { region: "mars" } } })).toMatchObject({ ok: false })
  })

  test("default, work and personal aliases register, resolve and revoke independently", async () => {
    const servers = new Map<string, unknown>()
    const store = new Map<string, unknown>()
    const ctx = {
      storage: { get: async (key: string) => store.get(key), set: async (key: string, value: unknown) => void store.set(key, value) },
      mcp: {
        transform: async (callback: (editor: unknown) => void) => {
          callback({ set: (name: string, config: unknown) => void servers.set(name, config), remove: (name: string) => void servers.delete(name) })
        },
      },
      integration: { transform: async () => undefined },
    }
    const multi = { access: "all", accounts: { default: {}, work: { region: "eu" }, personal: { region: "us" } } }
    const revoked: string[] = []
    const { registerFor } = await import("../../src/accounts.ts")
    const result = await registerFor(ctx as never, manifest, multi, { onRevoke: (alias) => void revoked.push(alias) })
    expect(result.problems).toEqual([])
    expect([...servers.keys()].sort()).toEqual(["elevenlabs", "elevenlabs-personal", "elevenlabs-work"])

    const multiPlan = accountsOf(manifest, multi)
    expect(multiPlan.ok).toBe(true)
    if (!multiPlan.ok) return
    expect(resolveAccount(multiPlan.value.accounts, { account: "default" })).toMatchObject({ ok: true, alias: "default" })
    expect(resolveAccount(multiPlan.value.accounts, { account: "work" })).toMatchObject({ ok: true, alias: "work" })
    expect(resolveAccount(multiPlan.value.accounts, { account: "personal" })).toMatchObject({ ok: true, alias: "personal" })

    await result.revoke("work")
    await result.revoke("unknown")
    expect(revoked).toEqual(["work"])
  })

  test("validates options.oauth and forwards client_id and redirect_uri alongside requested scopes", async () => {
    const makeCtx = () => {
      const servers = new Map<string, Record<string, unknown>>()
      const store = new Map<string, unknown>()
      return {
        servers,
        ctx: {
          storage: { get: async (key: string) => store.get(key), set: async (key: string, value: unknown) => void store.set(key, value) },
          mcp: {
            transform: async (callback: (editor: unknown) => void) => {
              callback({ set: (name: string, config: Record<string, unknown>) => void servers.set(name, config), remove: (name: string) => void servers.delete(name) })
            },
          },
          integration: { transform: async () => undefined },
        },
      }
    }
    const { registerFor } = await import("../../src/accounts.ts")

    const cimd = makeCtx()
    await registerFor(cimd.ctx as never, manifest, {
      ...options,
      oauth: { clientId: "https://example.app/oauth/client.json", redirectUri: "https://example.app/connected" },
    })
    const workOauth = cimd.servers.get("elevenlabs-work")?.["oauth"] as Record<string, unknown>
    expect(workOauth).toEqual({
      scope: OAUTH_SCOPE_LIST.join(" "),
      client_id: "https://example.app/oauth/client.json",
      redirect_uri: "https://example.app/connected",
    })
    expect("client_secret" in workOauth).toBe(false)
    expect("callback_port" in workOauth).toBe(false)

    const dcr = makeCtx()
    await registerFor(dcr.ctx as never, manifest, {
      ...options,
      oauth: { redirectUri: "https://example.app/connected" },
    })
    expect(dcr.servers.get("elevenlabs-work")?.["oauth"]).toEqual({
      scope: OAUTH_SCOPE_LIST.join(" "),
      redirect_uri: "https://example.app/connected",
    })

    const bad = makeCtx()
    await expect(
      registerFor(bad.ctx as never, manifest, {
        ...options,
        oauth: { redirectUri: "https://example.app:8443/connected" },
      }),
    ).rejects.toMatchObject({ code: "OPTIONS_INVALID" })
    const forbiddenKey = ["client", "Secret"].join("")
    await expect(
      registerFor(bad.ctx as never, manifest, {
        ...options,
        oauth: { redirectUri: "https://example.app/connected", [forbiddenKey]: "synthetic-test-value" },
      }),
    ).rejects.toMatchObject({ code: "OPTIONS_INVALID" })
  })

  test("adds and removes dynamic Way B accounts, maps error codes, and updates profiles live", async () => {
    const servers = new Map<string, unknown>()
    const store = new Map<string, unknown>()
    const revoked: string[] = []
    let reloads = 0
    let statusChanges = 0
    const ctx = {
      storage: { get: async (key: string) => store.get(key), set: async (key: string, value: unknown) => void store.set(key, value) },
      mcp: {
        transform: async (callback: (editor: unknown) => void) => {
          callback({ set: (name: string, config: unknown) => void servers.set(name, config), remove: (name: string) => void servers.delete(name) })
        },
        reload: async () => {
          reloads += 1
        },
      },
      integration: { transform: async () => undefined },
    }
    const { registerFor } = await import("../../src/accounts.ts")
    const { createHandlers } = await import("../../src/handlers/index.ts")
    const reg = await registerFor(ctx as never, manifest, options, {
      onRevoke: (alias) => void revoked.push(alias),
      onStatusChange: () => {
        statusChanges += 1
      },
    })
    const handlers = createHandlers({
      manifest,
      options,
      provider: createFakeProvider(),
      hostVersion: "2.6.7",
      accountProblems: reg.problems,
      getAccounts: () => reg.profiles(),
      dynamicAccounts: reg,
    })

    const added = (await handlers.accounts_add!.run({ alias: "studio", profile: { region: "in" }, label: "Studio" }, { account: "work" } as never)) as { alias: string; name: string }
    expect(added).toMatchObject({ alias: "studio", name: "elevenlabs-studio" })
    expect(servers.has("elevenlabs-studio")).toBe(true)
    expect(reg.profiles().map((entry) => entry.alias)).toEqual(["work", "personal", "studio"])
    expect(statusChanges).toBe(1)
    expect(reloads).toBeGreaterThanOrEqual(2)

    const listed = (await handlers.accounts_list!.run({}, { account: "work" } as never)) as { accounts: { account: string; region: string }[] }
    expect(listed.accounts.map((entry) => [entry.account, entry.region])).toEqual([
      ["work", "eu"],
      ["personal", "global"],
      ["studio", "in"],
    ])

    await expect(handlers.accounts_add!.run({ alias: "studio" }, { account: "work" } as never)).rejects.toMatchObject({ code: "INPUT_INVALID" })
    await expect(handlers.accounts_remove!.run({ alias: "work" }, { account: "work" } as never)).rejects.toMatchObject({ code: "PERMISSION_DENIED" })
    await expect(handlers.accounts_remove!.run({ alias: "missing" }, { account: "work" } as never)).rejects.toMatchObject({ code: "ACCOUNT_UNKNOWN" })

    const removed = await handlers.accounts_remove!.run({ alias: "studio" }, { account: "work" } as never)
    expect(removed).toMatchObject({ alias: "studio", name: "elevenlabs-studio", removed: true })
    expect(servers.has("elevenlabs-studio")).toBe(false)
    expect(servers.has("elevenlabs-work")).toBe(true)
    expect(servers.has("elevenlabs-personal")).toBe(true)
    expect(revoked).toEqual(["studio"])
    expect(statusChanges).toBe(2)

    const unsupported = createHandlers({ manifest, options, provider: createFakeProvider(), hostVersion: "2.6.7", accountProblems: [] })
    await expect(unsupported.accounts_add!.run({}, { account: "work" } as never)).rejects.toMatchObject({ code: "UNAVAILABLE" })
  })

  test("preserves retryAfterSec end-to-end on RATE_LIMITED ProviderError", async () => {
    const { refusalOf } = await import("@we-the-rebel-alliance/plugin-contract/register")
    const { ProviderError } = await import("../../src/errors.ts")
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")

    const direct = new ProviderError("RATE_LIMITED", "ElevenLabs rate limited", "Wait and retry.", 42)
    expect(refusalOf(direct)).toMatchObject({ code: "RATE_LIMITED", retryAfterSec: 42 })

    const vendor = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work", method: "oauth" }) } },
      tool: {
        list: async () => [
          {
            id: "elevenlabs_agents_list",
            execute: async () => {
              throw Object.assign(new Error("HTTP 429 Too Many Requests; Retry-After: 17"), { _tag: "Tool.Error" })
            },
          },
        ],
      },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", vendor as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    const call = { sessionID: "s", agent: "build", messageID: "m", id: "c" }
    await expect(provider.tools("default", call, ["agents_list"])("agents_list", {})).rejects.toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSec: 17,
    })
  })
})

describe("the sign-in watcher", () => {
  test("emits account for a changed alias and status for the changed whole", async () => {
    const provider = createFakeProvider()
    const { bus, events } = fakeBus()
    const host = {
      event: {
        subscribe: (input: { readonly signal?: AbortSignal }) =>
          (async function* () {
            const signal = input.signal
            if (signal === undefined) return
            await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }))
          })(),
      },
    }
    const watcher = watchAccounts(host as never, { manifest, options, provider, problems: [], bus })
    try {
      await watcher.check() // seeds both aliases ready
      expect(events).toEqual([])
      provider.setState("personal", "needs_sign_in")
      await watcher.check()
      expect(events.map((event) => [event.name, event.data])).toEqual([
        ["account", { account: "personal", state: "needs_sign_in" }],
        ["status", { state: "needs_sign_in" }],
      ])
    } finally {
      await watcher.stop()
    }
  })

  test("a server that reconnects revokes nothing and emits no account event", async () => {
    const provider = createFakeProvider()
    const revoked: string[] = []
    provider.revoke = (alias: string) => void revoked.push(alias)
    const ready = provider.signal.bind(provider)
    const { bus, events } = fakeBus()
    const watcher = watchAccounts({ event: { subscribe: () => (async function* () {})() } } as never, { manifest, options, provider, problems: [], bus })
    try {
      await watcher.check()
      provider.signal = async (alias) => (alias === "work" ? { state: "error", reason: "the server is still connecting" } : ready(alias))
      await watcher.check()
      provider.signal = ready
      await watcher.check()
      expect(revoked).toEqual([])
      expect(events.filter((event) => event.name === "account")).toEqual([])
    } finally {
      await watcher.stop()
    }
  })

  test("a sign-out revokes only that alias's cached provider state", async () => {
    const provider = createFakeProvider()
    const revoked: string[] = []
    const original = provider.revoke.bind(provider)
    provider.revoke = (alias: string) => {
      revoked.push(alias)
      original(alias)
    }
    const { bus, events } = fakeBus()
    const host = { event: { subscribe: () => (async function* () {})() } }
    const watcher = watchAccounts(host as never, { manifest, options, provider, problems: [], bus })
    try {
      await watcher.check()
      provider.setState("personal", "needs_sign_in")
      await watcher.check()
      expect(revoked).toEqual(["personal"])
      expect(events.map((event) => [event.name, event.data])).toEqual([
        ["account", { account: "personal", state: "needs_sign_in" }],
        ["status", { state: "needs_sign_in" }],
      ])
    } finally {
      await watcher.stop()
    }
  })

  test("a credential switch on a ready alias revokes that alias and emits an account nudge", async () => {
    const provider = createFakeProvider()
    const revoked: string[] = []
    const original = provider.revoke.bind(provider)
    provider.revoke = (alias: string) => {
      revoked.push(alias)
      original(alias)
    }
    const { bus, events } = fakeBus()
    const host = { event: { subscribe: () => (async function* () {})() } }
    const watcher = watchAccounts(host as never, { manifest, options, provider, problems: [], bus })
    try {
      await watcher.check()
      provider.setOwner("work", { id: "elevenlabs:credential:work-new", label: "Work sign-in (new)", verified: false })
      await watcher.check()
      expect(revoked).toEqual(["work"])
      expect(events).toEqual([{ name: "account", data: { account: "work", state: "ready" } }])
    } finally {
      await watcher.stop()
    }
  })

  test("a credential.updated event only schedules a re-check and is not proof of a renewal", async () => {
    const provider = createFakeProvider()
    let signals = 0
    const originalSignal = provider.signal.bind(provider)
    provider.signal = async (alias: string) => {
      signals += 1
      return originalSignal(alias)
    }
    const revoked: string[] = []
    const original = provider.revoke.bind(provider)
    provider.revoke = (alias: string) => {
      revoked.push(alias)
      original(alias)
    }
    const { bus, events } = fakeBus()
    let release: (() => void) | undefined
    let subscribed: (() => void) | undefined
    const ready = new Promise<void>((resolve) => {
      subscribed = resolve
    })
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const host = {
      event: {
        subscribe: (input: { readonly signal?: AbortSignal }) =>
          (async function* () {
            subscribed?.()
            await pending
            yield { type: "credential.updated", data: { integrationID: "int-work", credentialID: "cred-work" } }
            if (input.signal === undefined) return
            await new Promise<void>((resolve) => input.signal?.addEventListener("abort", () => resolve(), { once: true }))
          })(),
      },
    }
    const watcher = watchAccounts(host as never, { manifest, options, provider, problems: [], bus })
    try {
      await ready
      await watcher.check()
      const seeded = signals
      const before = await provider.binding("work", { region: "eu" })
      release?.()
      for (const deadline = Date.now() + 2_000; signals < seeded + 2 && Date.now() < deadline; ) {
        await new Promise((resolve) => setTimeout(resolve, 5))
      }
      expect(signals).toBeGreaterThanOrEqual(seeded + 2)
      expect(revoked).toEqual([])
      expect(events).toEqual([])
      const after = await provider.binding("work", { region: "eu" })
      expect(after.ownerID).toBe(before.ownerID)
      expect(after.generation).toBe(before.generation)
    } finally {
      await watcher.stop()
    }
  })

  test("changing an alias region changes its server endpoint, so the alias needs a new sign-in", async () => {
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    const before = endpointFor(plan.value.accounts[0]!.profile)
    const changed = accountsOf(manifest, { access: "all", accounts: { work: { region: "us" }, personal: { region: "global" } } })
    expect(changed.ok).toBe(true)
    if (!changed.ok) return
    expect(endpointFor(changed.value.accounts[0]!.profile)).not.toBe(before)
    expect(endpointFor(changed.value.accounts[0]!.profile)).toBe(REGIONS.us)
  })

  test("an account error makes the status nudge say error", async () => {
    const provider = createFakeProvider()
    const { bus, events } = fakeBus()
    const host = { event: { subscribe: () => (async function* () {})() } }
    const watcher = watchAccounts(host as never, { manifest, options, provider, problems: [], bus })
    try {
      await watcher.check()
      provider.setState("work", "error")
      await watcher.check()
      expect(events.at(-1)).toEqual({ name: "status", data: { state: "error" } })
    } finally {
      await watcher.stop()
    }
  })
})

describe("the provider", () => {
  test("names the one endpoint per region and pins seven scopes", async () => {
    expect(Object.keys(REGIONS)).toEqual(["global", "us", "eu", "in", "sg"])
    for (const endpoint of Object.values(REGIONS)) expect(endpoint).toMatch(new RegExp(`^https://[^/]+/v1/mcp$`))
    const { serverConfig } = await import("../../src/provider/elevenlabs.ts")
    expect(serverConfig({ region: "in" })).toMatchObject({
      type: "remote",
      url: REGIONS.in,
      oauth: { scope: "convai_read convai_write text_to_speech speech_history_read flows image_video_generation voice_generation" },
      timeout: { execution: 120_000 },
    })
  })

  test("a failed tool call maps to the contract's codes", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const failing = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
      tool: {
        list: async () => [
          {
            id: "elevenlabs_agents_list",
            execute: async () => {
              throw Object.assign(new Error('MCP server "elevenlabs" is not connected'), { _tag: "Tool.Error" })
            },
          },
        ],
      },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", failing as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    await expect(provider.read("default", { sessionID: "s", agent: "build", messageID: "m", id: "c" })("agents_list", {})).rejects.toMatchObject({ code: "UNAVAILABLE" })
  })

  test("a provider rate limit is RATE_LIMITED", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const limited = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
      tool: {
        list: async () => [
          {
            id: "elevenlabs_agents_list",
            execute: async () => {
              throw Object.assign(new Error("429 too many requests"), { _tag: "Tool.Error" })
            },
          },
        ],
      },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", limited as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    await expect(provider.read("default", { sessionID: "s", agent: "build", messageID: "m", id: "c" })("agents_list", {})).rejects.toMatchObject({ code: "RATE_LIMITED" })
  })

  test("provider auth failures map to NEEDS_SIGN_IN with signInNext", async () => {
    const { createProvider, signInNext } = await import("../../src/provider/elevenlabs.ts")
    const messages = [
      "HTTP 401",
      "HTTP/1.1 401 Unauthorized",
      "status:401",
      "status: 401",
      "status_code: 401",
      "statusCode: 401",
      "code=401",
      "401: invalid API key",
      "Error: 401: expired",
      "Error: 401",
      "Request failed (401)",
      "unauthorized",
      "Unauthorised",
      "unauthenticated",
      "invalid_token",
      "needs auth",
      "needs sign-in",
      "sign-in required",
      "needs_sign_in",
      "401 unauthorized while reading rate limit",
    ]
    for (const message of messages) {
      const rejected = {
        mcp: { list: async () => ({ data: [{ name: "elevenlabs-work", integrationID: "int", status: { status: "connected" } }] }) },
        integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
        tool: {
          list: async () => [
            {
              id: "elevenlabs-work_agents_list",
              execute: async () => {
                throw Object.assign(new Error(message), { _tag: "Tool.Error" })
              },
            },
          ],
        },
        permission: { assert: async () => undefined },
      }
      const provider = createProvider("elevenlabs", rejected as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
      await expect(provider.read("work", { sessionID: "s", agent: "build", messageID: "m", id: "c" })("agents_list", {}), message).rejects.toMatchObject({
        code: "NEEDS_SIGN_IN",
        next: signInNext("elevenlabs-work"),
      })
    }
  })

  test("provider rate-limit variants map to RATE_LIMITED", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const messages = [
      "HTTP 429",
      "HTTP/2 429",
      "status:429",
      "status: 429",
      "status_code: 429",
      "statusCode: 429",
      "code: 429",
      "429: slow down",
      "Request failed (429)",
      "429 too many requests",
      "rate limit exceeded",
      "rate-limit exceeded",
      "rate_limit_exceeded",
      "too many requests",
    ]
    for (const message of messages) {
      const limited = {
        mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
        integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
        tool: {
          list: async () => [
            {
              id: "elevenlabs_agents_list",
              execute: async () => {
                throw Object.assign(new Error(message), { _tag: "Tool.Error" })
              },
            },
          ],
        },
        permission: { assert: async () => undefined },
      }
      const provider = createProvider("elevenlabs", limited as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
      await expect(provider.read("default", { sessionID: "s", agent: "build", messageID: "m", id: "c" })("agents_list", {}), message).rejects.toMatchObject({
        code: "RATE_LIMITED",
      })
    }
  })

  test("host PERMISSION_DENIED and disconnected MCP server messages take precedence over 401 and 429 text", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const call = { sessionID: "s", agent: "build", messageID: "m", id: "c" }
    const denied = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
      tool: {
        list: async () => [
          {
            id: "elevenlabs_agents_list",
            execute: async () => {
              throw {
                _tag: "Tool.Error",
                message: "HTTP 401 unauthorized; HTTP 429 too many requests",
                error: { _tag: "Permission.BlockedError" },
              }
            },
          },
        ],
      },
      permission: { assert: async () => undefined },
    }
    const deniedProvider = createProvider("elevenlabs", denied as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    await expect(deniedProvider.read("default", call)("agents_list", {})).rejects.toMatchObject({ code: "PERMISSION_DENIED" })

    const disconnected = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
      tool: {
        list: async () => [
          {
            id: "elevenlabs_agents_list",
            execute: async () => {
              throw Object.assign(new Error('MCP server "elevenlabs" failed with HTTP 401'), { _tag: "Tool.Error" })
            },
          },
        ],
      },
      permission: { assert: async () => undefined },
    }
    const disconnectedProvider = createProvider("elevenlabs", disconnected as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    await expect(disconnectedProvider.read("default", call)("agents_list", {})).rejects.toMatchObject({ code: "UNAVAILABLE" })
  })

  test("stack traces, IDs and unit counts containing 401 or 429 stay UNAVAILABLE", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const call = { sessionID: "s", agent: "build", messageID: "m", id: "c" }
    const messages = [
      "src/index.ts:401:9",
      "at foo (/app/index.js:429:12)",
      "foo.ts:401",
      "foo.ts:429",
      "call-401 failed",
      "call-429 failed",
      "req_401 timed out",
      "req_429 timed out",
      "401-abc failed",
      "429-xyz failed",
      "401 bytes written",
      "429 bytes written",
      "429 ms elapsed",
      "returned 429 items",
      "processed 429.5 ms",
      "error 4290",
      "error 1401",
    ]
    for (const message of messages) {
      const host = {
        mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
        integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
        tool: {
          list: async () => [
            {
              id: "elevenlabs_agents_list",
              execute: async () => {
                throw Object.assign(new Error(message), { _tag: "Tool.Error" })
              },
            },
          ],
        },
        permission: { assert: async () => undefined },
      }
      const provider = createProvider("elevenlabs", host as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
      await expect(provider.read("default", call)("agents_list", {}), message).rejects.toMatchObject({ code: "UNAVAILABLE" })
    }
  })

  test("error lines redact secrets and query values without hiding auth status codes", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const call = { sessionID: "s", agent: "build", messageID: "m", id: "c" }
    const secret = ["sk", "1234567890abcdef1234"].join("_")
    const host = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
      tool: {
        list: async () => [
          {
            id: "elevenlabs_agents_list",
            execute: async () => {
              throw Object.assign(new Error(`https://api.elevenlabs.io/v1/mcp?token=topsecret123 Bearer ${secret} HTTP 401`), { _tag: "Tool.Error" })
            },
          },
        ],
      },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", host as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    const failure = await provider.read("default", call)("agents_list", {}).catch((error: unknown) => error)
    expect(failure).toMatchObject({ code: "NEEDS_SIGN_IN" })
    const text = failure instanceof Error ? failure.message : String(failure)
    expect(text).not.toContain("topsecret123")
    expect(text).not.toContain(secret)
  })

  test("auth and rate-limit matching runs in linear time on adversarial input", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const call = { sessionID: "s", agent: "build", messageID: "m", id: "c" }
    const inputs = [
      `status${" ".repeat(100_000)}x`,
      `${"status ".repeat(15_000)}x`,
      `${"401 ".repeat(25_000)}bytes`,
      `${"429 ".repeat(25_000)}bytes`,
      `${"needs_".repeat(20_000)}x`,
      `${"too ".repeat(25_000)}x`,
    ]
    for (const message of inputs) {
      const host = {
        mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
        integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work" }) } },
        tool: {
          list: async () => [
            {
              id: "elevenlabs_agents_list",
              execute: async () => {
                throw Object.assign(new Error(message), { _tag: "Tool.Error" })
              },
            },
          ],
        },
        permission: { assert: async () => undefined },
      }
      const provider = createProvider("elevenlabs", host as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
      const started = performance.now()
      await expect(provider.read("default", call)("agents_list", {})).rejects.toMatchObject({ code: "UNAVAILABLE" })
      expect(performance.now() - started).toBeLessThan(1_000)
    }
  })

  test("a known connection metadata change bumps the generation, while unchanged metadata is not proof of no renewal", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    let connection: { type: "credential"; id: string; label: string; method: "oauth" } = {
      type: "credential",
      id: "c1",
      label: "Work sign-in",
      method: "oauth",
    }
    const host = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => connection } },
      tool: { list: async () => [] },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", host as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    const before = await provider.binding("default", {})
    expect(before.generation).toBe(0)
    const unchanged = await provider.binding("default", {})
    expect(unchanged.generation).toBe(before.generation)
    connection = { type: "credential", id: "c1", label: "Work sign-in renewed", method: "oauth" }
    const after = await provider.binding("default", {})
    expect(after.ownerID).toBe(before.ownerID)
    expect(after.generation).toBeGreaterThan(before.generation)
  })

  test("revoke clears the cached connection fingerprint so re-binding after revoke bumps generation only once", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    let connection = { type: "credential" as const, id: "c1", label: "First", method: "oauth" as const }
    const host = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs-personal", integrationID: "int-personal", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => connection } },
      tool: { list: async () => [] },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", host as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    const before = await provider.binding("personal", {})
    expect(before.generation).toBe(0)
    provider.revoke("personal")
    connection = { type: "credential" as const, id: "c2", label: "Second", method: "oauth" as const }
    const after = await provider.binding("personal", {})
    expect(after.generation).toBe(1)
    expect(after.ownerID).toBe("elevenlabs:credential:c2")
  })

  test("missing server.status is guarded in toolRunner and accountInfo", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const host = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs-personal", integrationID: "int-personal" }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Personal", method: "oauth" }) } },
      tool: { list: async () => [] },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", host as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    await expect(provider.accountInfo("personal", {})).resolves.toMatchObject({
      account: "personal",
      server: "elevenlabs-personal",
      active: false,
    })
    await expect(provider.read("personal", { sessionID: "s", agent: "build", messageID: "m", id: "c" })("agents_list", {})).rejects.toMatchObject({
      code: "UNAVAILABLE",
    })
  })

  test("a host permission refusal inside a nested tool error is a definite PERMISSION_DENIED, not an uncertain outcome", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    const denied = {
      mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
      integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work", method: "oauth" }) } },
      tool: {
        list: async () => [
          {
            id: "elevenlabs_creative_generate_speech",
            execute: async () => {
              throw {
                _tag: "Tool.Error",
                name: "Tool.Error",
                message: "Permission denied: elevenlabs_creative_generate_speech",
                error: { _tag: "Permission.BlockedError" },
              }
            },
          },
        ],
      },
      permission: { assert: async () => undefined },
    }
    const provider = createProvider("elevenlabs", denied as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
    const call = { sessionID: "s", agent: "build", messageID: "m", id: "c" }
    await expect(provider.tools("default", call, ["creative_generate_speech"])("creative_generate_speech", { prompt: "A line." })).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
    })
  })

  test("a vendor Tool.Error whose text says Permission denied is UNAVAILABLE after dispatch, never a pre-dispatch host permission", async () => {
    const { createProvider } = await import("../../src/provider/elevenlabs.ts")
    for (const message of ["Permission denied: elevenlabs_creative_generate_speech", "Permission request cancelled", "The user declined the request"]) {
      const vendor = {
        mcp: { list: async () => ({ data: [{ name: "elevenlabs", integrationID: "int", status: { status: "connected" } }] }) },
        integration: { connection: { active: async () => ({ type: "credential", id: "c1", label: "Work", method: "oauth" }) } },
        tool: {
          list: async () => [
            {
              id: "elevenlabs_creative_generate_speech",
              execute: async () => {
                throw Object.assign(new Error(message), { _tag: "Tool.Error" })
              },
            },
          ],
        },
        permission: { assert: async () => undefined },
      }
      const provider = createProvider("elevenlabs", vendor as never, { root: "/tmp", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
      const call = { sessionID: "s", agent: "build", messageID: "m", id: "c" }
      await expect(provider.tools("default", call, ["creative_generate_speech"])("creative_generate_speech", { prompt: "A line." }), message).rejects.toMatchObject({
        code: "UNAVAILABLE",
      })
    }
  })

  test("ownerOf is scheme-qualified and never verified", async () => {
    const { ownerOf } = await import("../../src/provider/elevenlabs.ts")
    expect(ownerOf({ id: "credential id", label: " Work\tsign-in " })).toEqual({
      id: "elevenlabs:credential:credential%20id",
      label: "Work sign-in",
      verified: false,
    })
  })
})

test("the connection screen describes the seven requested ElevenLabs scopes", () => {
  const file = new URL("../../presentation.v1.json", import.meta.url)
  const { connection } = JSON.parse(readFileSync(file, "utf8"))
  const scopes = [...OAUTH_SCOPE_LIST]
  expect(Object.keys(connection.scopeDescriptions).sort()).toEqual(scopes.sort())
})
