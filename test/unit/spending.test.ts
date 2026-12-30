import { describe, expect, test } from "vitest"
import { createMcpActionAllowance, register, type RegisterContext } from "@we-the-rebel-alliance/plugin-contract/register"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { createProvider } from "../../src/provider/elevenlabs.ts"
import { MCP_ROUTES } from "../../src/mcp-routes.ts"
import { classifyMcpCall } from "../../src/mcp-classify.ts"
import { createFakeProvider, fakeCall, TEST_PRINCIPAL } from "../support/fake-provider.ts"

const options = { access: "all", accounts: { work: {} } }

interface HostTool {
  readonly id: string
  execute(input: unknown): Promise<unknown>
}

/** A production provider whose host exposes the tools a test spies on and answers a signed-in work alias. */
function production(tools: readonly HostTool[]) {
  const host = {
    mcp: { list: async () => ({ data: [{ name: "elevenlabs-work", integrationID: "int-work", status: { status: "connected" } }] }) },
    integration: { connection: { active: async () => ({ type: "credential", id: "cred-work", label: "Work", method: "oauth" }) } },
    tool: { list: async () => tools },
    permission: { assert: async () => undefined },
  }
  return createProvider("elevenlabs", host as never, { root: "/tmp/elevenlabs-spending", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] })
}

interface GuardEvent {
  readonly sessionID?: string | undefined
  readonly agent?: string | undefined
  readonly action: string
  readonly resources?: readonly string[] | undefined
  readonly metadata?: Record<string, unknown> | undefined
  readonly source?: { readonly type: "tool"; readonly messageID: string; readonly id: string } | undefined
  effect: "allow" | "ask" | "deny"
  message?: string | undefined
}

interface ToolLike {
  execute(input: unknown, context: unknown): Promise<{ output: unknown }>
}

/** The register's tool door over one provider, with a synthetic host-asserted grant revision. */
async function registered(provider: ReturnType<typeof createProvider>, level: "all" | "ask-changes" | "read-only" = "all") {
  const testOptions = { access: level, accounts: { work: {} } }
  const tools = new Map<string, ToolLike>()
  const asked: { readonly action?: string; readonly metadata?: { readonly required?: unknown; readonly input?: unknown }; readonly save?: unknown }[] = []
  const evaluateHooks: ((event: GuardEvent) => void | Promise<void>)[] = []
  const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases: ["work"], manifest, routes: MCP_ROUTES })
  const context = {
    options: testOptions,
    principal: async () => TEST_PRINCIPAL,
    agent: {
      transform: async () => ({ dispose: async () => undefined }),
      list: async () => ({ data: [] }),
      get: async () => ({ data: { permissions: [] } }),
    },
    tool: {
      transform: async (callback: (editor: unknown) => void) => {
        callback({
          namespace: () => undefined,
          add: (tool: ToolLike & { name: string }) => void tools.set(tool.name, tool),
          list: () => [],
          update: () => undefined,
        })
        return { dispose: async () => undefined }
      },
    },
    session: { get: async () => ({ agent: "build", permissions: [] }) },
    permission: {
      assert: async (input: { readonly action?: string; readonly metadata?: { readonly required?: unknown; readonly input?: unknown }; readonly save?: unknown }) => {
        asked.push(input)
      },
      hook: async (name: "evaluate", callback: (event: GuardEvent) => void | Promise<void>) => {
        if (name === "evaluate") evaluateHooks.push(callback)
        return { dispose: async () => undefined }
      },
    },
    rpc: { register: async () => ({ events: { emit: async () => undefined }, dispose: async () => undefined }) },
  } as unknown as RegisterContext
  const table = createHandlers({ manifest, options: testOptions, provider, hostVersion: "2.6.7", accountProblems: [], now: () => Date.parse("2026-12-06T12:00:00.000Z") })
  const registration = await register(context, manifest, table, { mcpGuard: { actions: allowance, classifyMcpCall } })
  const call = async (method: string, input: Readonly<Record<string, unknown>>): Promise<unknown> => {
    const tool = tools.get(method)
    if (tool === undefined) throw new Error(`no tool ${method}`)
    const answer = await tool.execute(input, {
      sessionID: "ses_spend",
      agent: "build",
      messageID: "msg_spend",
      id: `call_${method}`,
      signal: new AbortController().signal,
      progress: async () => undefined,
    })
    return answer.output
  }
  return {
    call,
    asked,
    allowance,
    async evaluate(event: GuardEvent) {
      for (const hook of evaluateHooks) await hook(event)
    },
    async dispose() {
      await registration.dispose()
    },
  }
}

async function refusalOf(run: () => Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await run()
  } catch (error) {
    const held = error as { refusal?: { code?: unknown; message?: unknown }; code?: unknown; message?: unknown }
    return {
      code: String(held.refusal?.code ?? held.code ?? /^([A-Z][A-Z0-9_]*):/.exec(String(held.message ?? error))?.[1] ?? "NO_CODE"),
      message: String(held.refusal?.message ?? held.message ?? error),
    }
  }
  throw new Error("expected a refusal")
}

describe("charged calls and the production host", () => {
  test("every generation preview is effect-free and its commit runs once on stock OpenCode", async () => {
    let calls = 0
    const execute = async () => {
      calls += 1
      return { output: { flow_id: "flow_stock", session_ids: [] } }
    }
    const provider = production([
      { id: "elevenlabs-work_creative_generate_speech", execute },
      { id: "elevenlabs-work_creative_generate_image", execute },
      { id: "elevenlabs-work_creative_generate_video", execute },
    ])
    const table = createHandlers({ manifest, options, provider, hostVersion: "2.6.7", accountProblems: [], now: () => Date.parse("2026-12-06T12:00:00.000Z") })
    const inputs: Record<string, Record<string, unknown>> = {
      plan_speech_generate: { prompt: "A line.", voice_id: "voice_announcer", account: "work" },
      plan_image_generate: { prompt: "A diagram.", account: "work" },
      plan_video_generate: { prompt: "A pan.", account: "work" },
    }
    for (const [previewMethod, input] of Object.entries(inputs)) {
      const before = calls
      const preview = (await table[previewMethod]!.run(input, fakeCall("work"))) as {
        planId: string
        cost: { readonly kind: string; readonly unit: string; readonly note: string; readonly usd_micros?: unknown }
        changes: string[]
      }
      const expectedNote = previewMethod === "plan_speech_generate"
        ? "Generating 2 takes of speech spends ElevenLabs credits; the USD price is unknown."
        : `Generating 1 take of ${previewMethod === "plan_image_generate" ? "image" : "video"} spends ElevenLabs credits; the USD price is unknown.`
      expect(preview.cost, previewMethod).toEqual({ kind: "unknown", unit: "credits", note: expectedNote })
      expect("usd_micros" in preview.cost, previewMethod).toBe(false)
      expect(preview.changes.join(" "), previewMethod).toContain("USD price is unknown")
      expect(calls, previewMethod).toBe(before)
      const commitMethod = previewMethod.replace("plan_", "commit_")
      const committed = (await table[commitMethod]!.run({ planId: "plan_test" }, { ...fakeCall("work"), plan: preview })) as {
        output: { flow: string; started: number }
      }
      expect(committed.output.flow, commitMethod).toBe("flow_stock")
      expect(calls, commitMethod).toBe(before + 1)
    }
    expect(calls).toBe(3)
  })

  test("a charged commit runs under allow-by-default with no forced question, and ask-changes adds confirmation metadata", async () => {
    let calls = 0
    const provider = production([
      {
        id: "elevenlabs-work_creative_generate_speech",
        execute: async () => {
          calls += 1
          return { output: { flow_id: "flow_register", session_ids: ["session_1"] } }
        },
      },
    ])
    const open = await registered(provider)
    try {
      const preview = (await open.call("plan_speech_generate", { account: "work", prompt: "A line.", voice_id: "voice_announcer" })) as { planId: string }
      await open.call("commit_speech_generate", { planId: preview.planId })
      const ordinary = open.asked.find((entry) => entry.action === "elevenlabs.commit_speech_generate")
      expect(ordinary?.metadata?.required).toBeUndefined()
    } finally {
      await open.dispose()
    }
    calls = 0
    const asking = await registered(provider, "ask-changes")
    try {
      const preview = (await asking.call("plan_speech_generate", { account: "work", prompt: "A line.", voice_id: "voice_announcer" })) as { planId: string }
      const answer = (await asking.call("commit_speech_generate", { planId: preview.planId })) as { output: { flow: string; started: number } }
      expect(answer.output.flow).toBe("flow_register")
      expect(answer.output.started).toBe(1)
      expect(calls).toBe(1)
      const ask = asking.asked.find((entry) => entry.action === "elevenlabs.commit_speech_generate")
      expect(ask?.metadata?.required).toBe(true)
      expect(typeof ask?.metadata?.input).toBe("object")
      expect(ask?.save).toBeUndefined()
    } finally {
      await asking.dispose()
    }
  })

  test("under ask-changes raw action-backed tools ask directly and are allowed only through a commit's fresh inner call id", async () => {
    const plugin = await registered(production([]), "ask-changes")
    try {
      const action = "elevenlabs-work_creative_generate_speech"
      const event = (id?: string, effect: GuardEvent["effect"] = "allow"): GuardEvent => ({
        sessionID: "ses_spend",
        agent: "build",
        action,
        resources: ["*"],
        effect,
        ...(id === undefined ? {} : { source: { type: "tool" as const, messageID: "msg_guard", id } }),
      })
      const direct: GuardEvent = { ...event("call_direct"), metadata: {} }
      await plugin.evaluate(direct)
      expect(direct.effect).toBe("ask")
      expect(direct.metadata).toMatchObject({ required: true, cost: "price unknown" })
      for (const tool of ["agents_create", "agents_add_triage_ticket_comment", "agents_attach_kb_document", "agents_cancel_batch_call", "creative_generate_image", "creative_generate_speech", "creative_generate_video", "agents_update", "creative_transcribe_audio", "creative_edit_image", "creative_design_voice", "creative_save_designed_voice", "agents_run_tests"]) {
        expect(manifest.methods[`mcp:${tool}`]?.effect, tool).toBeUndefined()
      }
      const release = plugin.allowance.dispatch("call_inner", action)
      const inner = event("call_inner", "ask")
      await plugin.evaluate(inner)
      expect(inner.effect).toBe("allow")
      release()
      const after = event("call_inner")
      await plugin.evaluate(after)
      expect(after.effect).toBe("ask")
    } finally {
      await plugin.dispose()
    }
  })

  test("permissions are allow-by-default at all, ask every mutating tool at ask-changes and deny it at read-only", async () => {
    const tools: readonly (readonly [string, boolean])[] = [
      ["creative_edit_image", true],
      ["creative_design_voice", true],
      ["creative_execute_sandbox", true],
      ["creative_generate_in_flow", true],
      ["creative_run_flow_nodes", true],
      ["creative_transcribe_audio", true],
      ["agents_generate", true],
      ["agents_run_tests", true],
      ["agents_query_knowledge_base_rag", false],
      ["agents_outbound_call", true],
      ["agents_delete", true],
      ["agents_update", true],
      ["agents_update_draft", true],
    ]
    for (const [level, expected] of [
      ["all", "allow"],
      ["ask-changes", "ask"],
      ["read-only", "deny"],
    ] as const) {
      const plugin = await registered(production([]), level)
      try {
        for (const [tool, mutating] of tools) {
          const event: GuardEvent = { sessionID: "ses_spend", agent: "build", action: `elevenlabs-work_${tool}`, resources: ["*"], effect: "allow" }
          await plugin.evaluate(event)
          const wanted = mutating ? expected : "allow"
          expect(event.effect, `${level}: ${tool}`).toBe(wanted)
        }
      } finally {
        await plugin.dispose()
      }
    }
  })

  test("classifies every billing and high-risk raw tool by class and leaves ordinary writes unclassified", () => {
    for (const tool of ["creative_edit_image", "creative_design_voice", "creative_execute_sandbox", "creative_generate_in_flow", "creative_run_flow_nodes", "creative_transcribe_audio", "creative_create_brand_kit_from_website", "agents_generate", "agents_run_tests", "agents_run_attached_tests", "agents_generate_test_from_conversation", "agents_compute_kb_rag_index", "agents_query_knowledge_base_rag", "agents_outbound_call", "agents_submit_batch_call", "agents_retry_batch_call", "agents_create_deployment", "agents_create_code_tool", "agents_create_mcp_server", "agents_create_secret", "agents_create_kb_url", "agents_create_kb_crawl"]) {
      expect(classifyMcpCall(tool), tool).toMatchObject({ class: expect.any(String) })
    }
    expect(classifyMcpCall("agents_create_deployment")).toEqual({ class: "share" })
    for (const tool of ["agents_update", "creative_create_flow", "creative_save_designed_voice"]) expect(classifyMcpCall(tool), tool).toBeUndefined()
  })

  test("strips default, named, and opaque account prefixes matching accountName format", () => {
    for (const prefixed of [
      "elevenlabs_creative_generate_speech",
      "elevenlabs-work_creative_generate_speech",
      "elevenlabs-personal_creative_generate_speech",
      "elevenlabs-a0123456789ab_creative_generate_speech",
    ]) {
      expect(classifyMcpCall(prefixed), prefixed).toEqual({ class: "write" })
    }
    expect(classifyMcpCall("elevenlabs-personal_agents_create_deployment")).toEqual({ class: "share" })
    expect(classifyMcpCall("elevenlabs-a0123456789ab_agents_create_code_tool")).toEqual({ class: "write" })
    expect(classifyMcpCall("elevenlabs-personal_agents_update")).toBeUndefined()
    expect(classifyMcpCall("other-work_creative_generate_speech")).toBeUndefined()
  })

  test("code tool, MCP server, secret, KB URL and KB crawl ask under ask-changes and make no call when declined", async () => {
    const forced = [
      "agents_create_code_tool",
      "agents_create_mcp_server",
      "agents_create_secret",
      "agents_create_kb_url",
      "agents_create_kb_crawl",
    ] as const
    const ran: string[] = []
    const asks: { action?: string; required?: unknown }[] = []
    const evaluateHooks: ((event: GuardEvent) => void | Promise<void>)[] = []
    const vendorTools: { id: string; execute: (input: unknown, ctx: unknown) => Promise<unknown> }[] = [
      ...forced.map((name) => ({ id: `elevenlabs-work_${name}`, execute: async () => { ran.push(name); return { output: { ok: true } } } })),
      { id: "elevenlabs-work_agents_update_draft", execute: async () => { ran.push("agents_update_draft"); return { output: { ok: true } } } },
    ]
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases: ["work"], manifest, routes: MCP_ROUTES })
    const agents = [{ id: "build", permissions: [{ action: "*", resource: "*", effect: "allow" }] }]
    const context = {
      options: { access: "ask-changes", accounts: { work: {} } },
      principal: async () => TEST_PRINCIPAL,
      agent: {
        transform: async () => ({ dispose: async () => undefined }),
        list: async () => ({ data: agents }),
        get: async () => ({ data: { permissions: agents[0]?.permissions ?? [] } }),
      },
      tool: {
        list: async () => vendorTools,
        transform: async (callback: (editor: { namespace(): void; add(): void; list(): readonly (typeof vendorTools)[number][]; update(id: string, change: (tool: (typeof vendorTools)[number]) => void): void }) => void) => {
          callback({
            namespace: () => undefined,
            add: () => undefined,
            list: () => vendorTools,
            update: (id, change) => {
              const target = vendorTools.find((item) => item.id === id)
              if (target !== undefined) change(target)
            },
          })
          return { dispose: async () => undefined }
        },
      },
      session: { get: async () => ({ agent: "build", permissions: [] }) },
      permission: {
        assert: async (input: { action: string; metadata?: Record<string, unknown> }) => {
          const event: GuardEvent = { ...input, effect: "allow" }
          for (const hook of evaluateHooks) await hook(event)
          if (event.effect === "ask") {
            asks.push({ action: event.action, required: event.metadata?.["required"] })
            throw new Error("User declined")
          }
        },
        hook: async (name: "evaluate", callback: (event: GuardEvent) => void | Promise<void>) => {
          if (name === "evaluate") evaluateHooks.push(callback)
          return { dispose: async () => undefined }
        },
      },
      rpc: { register: async () => ({ events: { emit: async () => undefined }, dispose: async () => undefined }) },
    } as unknown as RegisterContext
    const provider = createFakeProvider()
    const table = createHandlers({ manifest, options, provider: provider as never, hostVersion: "2.6.7", accountProblems: [], now: () => Date.parse("2026-12-06T12:00:00.000Z") })
    const registration = await register(context, manifest, table, { mcpGuard: { actions: allowance, classifyMcpCall } })
    try {
      const callCtx = { sessionID: "example-ses-el", agent: "build", messageID: "example-msg-1", id: "example-call-1", signal: new AbortController().signal, progress: async () => undefined }
      for (const name of forced) {
        const action = `elevenlabs-work_${name}`
        const tool = vendorTools.find((item) => item.id === action)!
        await expect(tool.execute({ name: "example-item" }, callCtx)).rejects.toThrow(/declined/)
        expect(asks.at(-1)).toEqual({ action, required: true })
        expect(ran).toEqual([])
      }
    } finally {
      await registration.dispose()
    }
  })

  test("a vendor Tool.Error Permission denied after dispatch is uncertain, spent once and never retried", async () => {
    let calls = 0
    const provider = production(
      [
        {
          id: "elevenlabs-work_agents_create",
          execute: async () => {
            calls += 1
            throw Object.assign(new Error("Permission denied: elevenlabs-work_agents_create"), { _tag: "Tool.Error" })
          },
        },
      ],
    )
    const plugin = await registered(provider)
    try {
      const preview = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      const refused = await refusalOf(() => plugin.call("commit_agent_create", { planId: preview.planId }))
      expect(refused.code).toBe("UNAVAILABLE")
      expect(refused.message).toContain("outcome could not be confirmed")
      expect(refused.message).not.toContain("host's permission rules refused")
      expect(calls).toBe(1)
      const replay = await refusalOf(() => plugin.call("commit_agent_create", { planId: preview.planId }))
      expect(replay.code).toBe("PLAN_USED")
      expect(calls).toBe(1)
    } finally {
      await plugin.dispose()
    }
  })

  test("a structural host Permission.* denial stays a definite pre-dispatch refusal", async () => {
    let calls = 0
    const provider = production(
      [
        {
          id: "elevenlabs-work_agents_create",
          execute: async () => {
            calls += 1
            throw {
              _tag: "Tool.Error",
              name: "Tool.Error",
              message: "Permission denied: elevenlabs-work_agents_create",
              error: { _tag: "Permission.BlockedError" },
            }
          },
        },
      ],
    )
    const plugin = await registered(provider)
    try {
      const preview = (await plugin.call("plan_agent_create", { account: "work", prompt: "Answer questions." })) as { planId: string }
      const refused = await refusalOf(() => plugin.call("commit_agent_create", { planId: preview.planId }))
      expect(refused.code).toBe("PERMISSION_DENIED")
      expect(refused.message).not.toContain("outcome is unknown")
      expect(calls).toBe(1)
    } finally {
      await plugin.dispose()
    }
  })

  test("the provider runs a commit tool under a fresh inner call id through the shared allowance", async () => {
    let innerID = ""
    let calls = 0
    let allowedDuring = false
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases: ["work"], manifest, routes: MCP_ROUTES })
    const action = "elevenlabs-work_agents_create"
    const provider = createProvider(
      "elevenlabs",
      {
        mcp: { list: async () => ({ data: [{ name: "elevenlabs-work", integrationID: "int-work", status: { status: "connected" } }] }) },
        integration: { connection: { active: async () => ({ type: "credential", id: "cred-work", label: "Work", method: "oauth" }) } },
        tool: {
          list: async () => [
            {
              id: "elevenlabs-work_agents_create",
              execute: async (_input: unknown, context: unknown) => {
                calls += 1
                innerID = typeof context === "object" && context !== null && "id" in context ? String((context as { id?: unknown }).id) : ""
                allowedDuring = allowance.allows(innerID, action)
                return { output: { agent_id: "agent_fresh" } }
              },
            },
          ],
        },
        permission: { assert: async () => undefined },
      } as never,
      { root: "/tmp/elevenlabs-spending", maxBytes: 1024, hosts: ["elevenlabsusercontent.com"] },
      allowance,
    )
    const read = provider.tools("work", { sessionID: "ses_fresh", agent: "build", messageID: "msg_fresh", id: "call_outer" }, ["agents_create"])
    await expect(read("agents_create", { prompt: "Answer questions." })).resolves.toEqual({ agent_id: "agent_fresh" })
    expect(calls).toBe(1)
    expect(innerID).toMatch(/^call_[0-9a-f-]{36}$/)
    expect(innerID).not.toBe("call_outer")
    expect(allowedDuring).toBe(true)
    expect(allowance.routeFor("agents_create")?.plan).toBe("plan_agent_create")
    expect(allowance.routeFor("agents_create")?.commit).toBe("commit_agent_create")
    expect(allowance.allows(innerID, action)).toBe(false)
  })

  test("normal free routes still read on the production provider", async () => {
    let calls = 0
    const provider = production([
      {
        id: "elevenlabs-work_agents_list",
        execute: async () => {
          calls += 1
          return { output: { agents: [{ agent_id: "agent_1" }], has_more: false } }
        },
      },
    ])
    const read = provider.read("work", { sessionID: "s", agent: "build", messageID: "m", id: "c" })
    await expect(read("agents_list", {})).resolves.toEqual({ agents: [{ agent_id: "agent_1" }], has_more: false })
    expect(calls).toBe(1)
    const fake = createFakeProvider()
  })
})
