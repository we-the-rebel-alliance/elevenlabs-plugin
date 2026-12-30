# Conversations

The plugin declares five sources: the two conversation sources `elevenlabs.conversations` (events) and
`elevenlabs.conversations.list` (a list snapshot), plus the free workspace catalogue snapshots `elevenlabs.agents`,
`elevenlabs.voices` and `elevenlabs.knowledge-base`. Both conversation sources are `private: true`,
`category: "meeting"` metadata only and take whole-source consent: they declare no content filter and no push signal, so
poll with the cursor or read the snapshot on demand. A call is its id, its agent, when it happened and how it ended.
There is no caller's name or number, no transcript, no summary, no score and no feedback, and the event's `text` stays
empty. Provider rows carrying those extra fields are still reduced to this metadata. Pass-through reads of conversation
content, audio, summaries, search results and batch-call details follow the plugin's permissions: allow-by-default under
`all`, while `ask-changes` asks before every mutating call, `read-only` denies every mutating call, and a user OpenCode
rule (`ask` or `deny`) or `effect: "deny"` always applies; do not return people's words silently.

`events_list` reads the feed, oldest first, and answers a cursor bound to the plugin, source and account. It reads only
`agents_list_conversations` (the calls), `agents_list` and `agents_get` (each agent's retention, which decides the page's
one `gap`), all free. A listing spends no credits.

## One call

```js
const page = await tools.elevenlabs.events_list({ account: "work" })
// page.events   one object for each call, oldest first
// page.refused  events the contract's screen left out, such as a title that holds a secret
// page.cursor   pass it back on the next read
// page.gap      present once when the start is past an agent's retention
// page.more     more pages wait behind this cursor
```

A call's `external_id` is the conversation id that `agents_get_conversation` and
`agents_get_conversation_summary` take, so an agent can read the transcript of one call with ElevenLabs' own tool when
the person asks about it. The feed never carries the transcript itself.

## The cursor

The first read without a cursor starts 24 hours back; `since` takes an ISO date-time, not a relative string. Keep the
cursor the page answers and pass it on the next read:

```js
const page = await tools.elevenlabs.events_list({ account: "work", cursor: state.cursor })
```

A cursor belongs to the account, source and credential id that issued it, so a cursor from `work` is `CURSOR_INVALID`
under `personal`, and a cursor from before a sign-in as another credential is `ACCOUNT_MISMATCH`. Connection metadata
does not prove a credential unchanged across a same-subject OAuth refresh, so the cursor does not claim to detect it.
The feed pages by one-second overlap and delivers each `(start, conversation_id)` once, including
when two calls share a timestamp across a provider page boundary. `refused[]` names the items the contract's screen
left out, such as a title that holds a secret; the cursor moves past the refused items inside the page, so they are
not offered again. `list: "conversations"` reads the list snapshot instead of the feed. It is an app's read, through
RPC; a model tool call that carries `list` is refused. The snapshot holds at most 50 newest items, truncates text to
200 characters, and refuses feed-only `cursor`, `since`, `limit` or `thumbnails` parameters. `more: false` is not
"done": the next scheduled read asks again with the saved cursor. A read that starts before an agent's retention
horizon answers `gap: { reason: "expired" }` once; render the gap, never invent the calls it hides.

## Automations

The plugin never schedules a read. OpenCode owns scheduling, and an automation keeps the cursor in its own state.
[Automations](../automations.md) has the loop, and the rules for a cursor and a gap.
