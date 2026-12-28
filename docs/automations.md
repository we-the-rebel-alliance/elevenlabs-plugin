# Automations

An events source is read with a cursor in OpenCode automation state. The suggested cadence is a hint for the
automation, not a schedule the plugin sets.

<!-- generated:automations -->
| Source | Method | Provider floor | Suggested | Signals |
|---|---|---|---|---|
| `elevenlabs.conversations` | `tools.elevenlabs.events_list` | none | 2 min | none |
<!-- /generated:automations -->

## Reading with a cursor

Call `tools.elevenlabs.events_list` with `{ "account": "work" }`, keep the `cursor` it answers in the automation's state,
and pass that cursor on the next run:

```js
const previous = state.cursor
const since = new Date(Date.now() - 86_400_000).toISOString()
const page = await tools.elevenlabs.events_list({ account: "work", ...(previous ? { cursor: previous } : { since }) })
// Apply page.events. The feed lists events only; a failed read throws rather than answering a short page.
return { state: { cursor: page.cursor } }
```

The first run without a cursor starts 24 hours back; `since` takes an ISO date-time, not a relative string. The cursor
is bound to the plugin, source and account, so a cursor from `work` is `CURSOR_INVALID` under `personal`.
`refused[]` names the items the contract's screen left out, and the cursor moves past them. `more: false` is not
"done": the next scheduled run asks again with the saved cursor. A read that starts before an agent's retention
horizon answers `gap: { reason: "expired" }` once; render the gap, never invent the missing calls.

The source is `private: true`, `category: "meeting"`, whole-source personal metadata and pull only: it advertises no
push signal, and a cursor is bound to the plugin, source, account and current credential. A call's `external_id` is the
conversation id `agents_get_conversation` and `agents_get_conversation_summary` take.

`list: "conversations"` reads the list snapshot instead of events. It is an app's read, through RPC; a model tool call
that carries `list` is refused. The snapshot returns at most 50 items and refuses feed-only `cursor`, `since`, `limit`
and `thumbnails` inputs.

## Writes and `changed`

The plugin emits `account` and `status` only. `changed` requires a capability and an account, and the plugin has no own
write that targets a source: `save_media` writes a local file under `mediaRoot`, has `accounts: none`, and does not emit.
ElevenLabs' pass-through MCP writes are executed by the host, and the plugin cannot observe them under the no-hooks rule,
so it cannot emit `changed` for them either. An own write added later with an account emits `changed` through
`call.bus`/`registration.bus`; a pass-through write stays the vendor's and is read by re-listing.
