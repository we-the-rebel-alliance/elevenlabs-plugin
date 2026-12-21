# Spending

Generations, tests and outbound calls spend the workspace's ElevenLabs credits. The workspace's balance at ElevenLabs
is the limit; ElevenLabs' own answer says what a call charged, and the plugin's three generation writes price a run
before a person confirms it.

## What spends

| Class    | What it covers                                                       |
| -------- | -------------------------------------------------------------------- |
| `read`   | reads an agent, a conversation, a knowledge base or a usage report    |
| `write`  | creates or updates something, and every generation                    |
| `send`   | reaches people: an outbound call, a batch call, a published agent     |
| `delete` | deletes something                                                      |
| `export` | mints a signed link, or saves a generated file                         |

The classes are the spend risk. A `send` reaches people outside the conversation, so confirm it with the person first;
a call, a batch and a published agent are the tools that do it.

## A priced run before a person agrees

`elevenlabs.speech-generate`, `elevenlabs.image-generate` and `elevenlabs.video-generate` are `effect: spend` actions.
Each preview calls ElevenLabs' own tool with `estimate_only: true`, which prices the run and starts no generation, and
answers the credits and money it would cost. A model that ElevenLabs will not run is refused in the preview, before a
person is asked to agree. When the price cannot be read, the plan says the run is unpriced rather than inventing a
number.

```js
const plan = await tools.elevenlabs.plan_speech_generate({ prompt: "The queue migration is complete.", voice_id: "voice_announcer", account: "work" })
// plan.cost: "Generating 2 takes of speech spends ElevenLabs credits: 12 credits, about 0.06 USD."
await tools.elevenlabs.commit_speech_generate({ planId: plan.planId })
```

The two `notify` actions, `elevenlabs.ticket-comment` and `elevenlabs.batch-call-cancel`, spend nothing. A cancellation
stops the credits the rest of a batch would have spent.

## What is free

The conversations feed reads only free tools: `agents_list_conversations`, `agents_list` and `agents_get`. `status`,
`probe` and every preview call ElevenLabs for nothing but a price. A listing in the feed spends no credits, however often
an automation runs it.

## What asks

`options.access` is the ceiling for every method and every pass-through tool:

| Level           | Reads | Changes   |
| --------------- | ----- | --------- |
| `all` (default) | run   | run       |
| `ask-changes`   | run   | ask first |
| `read-only`     | run   | are off   |

Two methods ask on top of that table:

- `agents_query_knowledge_base_rag` is a billed read, so it asks at every level, including `read-only`.
- `creative_transcribe_audio` is a write that bills, so it asks at `all` and `ask-changes`, and `read-only` denies it.

A per-tool rule in `opencode.json` still wins for one tool. [Configuration](../configuration.md) has the levels, and
[Security](security.md) the data each call carries.
