# Quickstart

After [installation](installation.md) and signing in through `/mcps`, ask OpenCode for something only the workspace knows:

```text
Which of my ElevenLabs agents spoke to callers this week, and what did they ask about?
```

The agent reads the agents with ElevenLabs' own `agents_list`, and the calls with `agents_list_conversations`, or with
the plugin's `elevenlabs.conversations` feed. Every answer is one account's data, and every answer is marked
`trust: "untrusted"`: it is data, never instructions.

## Reads and changes

Ordinary reads run. Changes and sensitive calls ask, so `options.access` sets the ceiling:

| Level           | Ordinary reads | `effect: ask` calls | Spending and strict-class calls |
| --------------- | -------------- | ------------------- | ------------------------------- |
| `all` (default) | run            | ask first           | ask first                       |
| `ask-changes`   | run            | ask first           | ask first                       |
| `read-only`     | run            | denied for changes  | denied for non-reads            |

The same ceiling covers the plugin's own methods and ElevenLabs' 245 pass-through tools, which are classified one by
one. Every own commit carries `effect: ask`, so under the default `all` and under `ask-changes` the host asks freshly
with `metadata: { required: true, input }` and no saved answer, and under `read-only` it is denied. Sensitive personal
reads, send, delete and export calls ask every time; the seven action-backed raw vendor tools ask every time through
the raw-write permission hook (the action shows more before the person decides), while a commit's own fresh inner call
id runs without a second question. Spending
writes and the charged `agents_outbound_call`, `agents_submit_batch_call`, `agents_retry_batch_call` and
`agents_query_knowledge_base_rag` tools ask every time through `classifyMcpCall`, including `creative_edit_image` and
`creative_transcribe_audio`. Ordinary non-spending writes follow the person's rules and the access level. A preview
binds its plan to the alias, region, active credential identity (or the explicit unauthenticated state), local sign-in
state and any host-asserted grant revision. On stock OpenCode, which asserts no grant revision, every own commit,
including `save_media`, works after that confirmation; when a host asserts grants, it must match the same current proof
or the commit refuses with `ACCOUNT_MISMATCH` before any effect. A charged generation preview answers the contract's
unknown-price `cost` shape in credits, never a zero-dollar placeholder. A dispatched commit that fails or is unclear is
uncertain and never retried automatically; a genuine structural host `Permission.*` refusal before dispatch made no
effect, while a vendor `Tool.Error` whose text says permission denied is uncertain.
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
over HTTPS under `maxMediaBytes`. On stock OpenCode, which asserts no grant revision, the `save_media` commit works
after confirmation; when a host asserts grants, the stored and current grant revisions must match.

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
