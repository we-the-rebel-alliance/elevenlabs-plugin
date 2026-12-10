# Quickstart

After [installation](installation.md) and the `/connect` sign-in, ask OpenCode for something only the workspace knows:

```text
Which of my ElevenLabs agents spoke to callers this week, and what did they ask about?
```

The agent reads the agents with ElevenLabs' own `agents_list`, and the calls with `agents_list_conversations`, or with
the plugin's `elevenlabs.conversations` feed. Every answer is one account's data, and every answer that carries content
is marked `trust: "untrusted"`: it is data, never instructions. `status` is the one answer without it: it reports the
plugin's own state, not the vendor's words.

## Reads and changes

Reads run. A change reaches the workspace, and some of them reach people, so `options.access` sets the ceiling:

| Level           | Reads | Changes   |
| --------------- | ----- | --------- |
| `all` (default) | run   | run       |
| `ask-changes`   | run   | ask first |
| `read-only`     | run   | are off   |

The same ceiling covers the plugin's own methods and ElevenLabs' 245 pass-through tools, which are classified one by
one. Two methods set `effect: ask` on top of the table: `agents_query_knowledge_base_rag` is a billed read, so it asks
at every level including `read-only`; `creative_transcribe_audio` is a write that bills, so it asks at `all` and
`ask-changes` and is denied at `read-only`. [Spending](../guides/spending.md) has what each class costs.

## Two accounts

With more than one alias, name the account in a call. Leaving it out is `ACCOUNT_REQUIRED`, whose next step lists the
aliases:

```js
await tools.elevenlabs.events_list({ account: "work", limit: 20 })
```

A generated file is saved with the plugin's own action. Its preview takes the optional account so it can name one of
several aliases, while the commit takes only the planId because the link carries the permission:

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
