# Quickstart

After [installation](installation.md) and signing in through `/mcps`, ask OpenCode for something only the workspace knows:

```text
Which of my ElevenLabs agents spoke to callers this week, and what did they ask about?
```

The agent reads the agents with ElevenLabs' own `agents_list`, and the calls with `agents_list_conversations`, or with
the plugin's `elevenlabs.conversations` feed. Every answer is one account's data, and every answer is marked
`trust: "untrusted"`: it is data, never instructions.

## Reads and changes

Permissions are allow-by-default under `all`; `ask-changes` asks before every mutating call and `read-only` denies
every mutating call. A user OpenCode rule (`ask` or `deny`), an operator policy or a manifest `effect: "deny"` always
applies.

| Level           | Reads | Writes, sends, shares, deletes, exports and admin calls |
| --------------- | ----- | ------------------------------------------------------- |
| `all` (default) | allow | allow                                                   |
| `ask-changes`   | allow | ask                                                     |
| `read-only`     | allow | deny                                                    |

The same ceiling covers the plugin's own methods and ElevenLabs' 245 pass-through tools, which are classified one by
one. Under `ask-changes`, an own commit asks freshly with `metadata: { required: true, input }` and no saved answer,
takes only the `planId`, verifies the account binding and any host-asserted grant revision, then runs one declared
tool once through the raw-write guard's fresh inner call id; `read-only` denies it. The action-backed raw vendor tools
use the raw-write permission hook, and the nineteen billing tools and high-risk writes are classified by
`classifyMcpCall` (including `creative_edit_image` and `creative_transcribe_audio`). On stock OpenCode, which asserts
no grant revision, the account binding alone decides; when a host asserts grants, the stored and current grant
revisions must match or the commit refuses with `ACCOUNT_MISMATCH` before any effect. A charged generation preview
answers the contract's unknown-price `cost` shape in credits, never a zero-dollar placeholder. A dispatched commit that
fails or is unclear is uncertain and never retried automatically; a genuine structural host `Permission.*` refusal
before dispatch made no effect, while a vendor `Tool.Error` whose text says permission denied is uncertain.
[Spending](../guides/spending.md) has what each class costs.

## Two accounts

With more than one alias, name the account in a call. Leaving it out is `ACCOUNT_REQUIRED`, whose next step lists the
aliases:

```js
await tools.elevenlabs.events_list({ account: "work", limit: 20 })
```

A generated file is saved with the plugin's own action. Its preview takes the optional account so it can name one of
several aliases, fetches nothing and writes nothing, binds the plan to the current identity, local sign-in state and
any host-asserted grant revision, and records the reviewed `overwrite` choice. The commit takes only the planId,
re-checks it and any host-asserted grant revision, and downloads the one signed link on `elevenlabsusercontent.com`
over HTTPS under `maxMediaBytes`. On stock OpenCode, which asserts no grant revision, the `save_media` commit runs under
allow-by-default and asks under `ask-changes`; under `read-only` it is denied; when a host asserts grants, the stored and
current grant revisions must match.

```js
const plan = await tools.elevenlabs.plan_save_media({ url: "https://elevenlabsusercontent.com/...", account: "work" })
await tools.elevenlabs.save_media({ planId: plan.planId })
```

## The conversations feed

`elevenlabs.conversations` is a cursor-based feed of the calls the workspace's agents took, metadata only. The plugin
never schedules anything itself: OpenCode owns scheduling, and the cursor is the truth for what has been read.
[Conversations](../guides/conversations.md) has the shape of one call, and [Automations](../automations.md) the loop
that collects it.

## Next

- [Configuration](../configuration.md): access levels, several accounts and the untested host.
- [Capabilities](../capabilities.md): every method and pass-through tool.
- [Errors](../reference/errors.md): the shape of a failure and the next step.
