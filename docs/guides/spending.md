# Spending

Generations, tests and outbound calls spend the workspace's ElevenLabs credits. The plugin prices nothing: it sets no
cap, reads no balance and never guesses a price. The workspace's balance at ElevenLabs is the limit, and ElevenLabs'
own answer says what a call charged.

## What spends

| Class    | What it covers                                                       |
| -------- | -------------------------------------------------------------------- |
| `read`   | reads an agent, a conversation, a knowledge base or a usage report    |
| `write`  | creates or updates something, and every generation                    |
| `send`   | reaches people: an outbound call, a batch call, a published agent     |
| `delete` | deletes something                                                      |
| `export` | mints a signed link, or saves a generated file                         |

The classes are the spend risk. A `send` reaches people outside the conversation, so confirm it with the person first;
a call, a batch, a published agent, a review request and a WhatsApp account change are the tools that do it. Confirm a
generation too before making it, especially a long one.

## What is free

The conversations feed reads only free tools: `agents_list_conversations`, `agents_list` and `agents_get`. `status` and
`probe` call ElevenLabs for nothing. A listing in the feed spends no credits, however often an automation runs it.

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
