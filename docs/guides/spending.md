# Spending

Generations, tests and outbound calls spend the workspace's ElevenLabs credits. On stock OpenCode the three generation
previews answer the contract's unknown-price `cost` shape `{ kind: "unknown", unit: "credits", note }`, never a
zero-dollar placeholder, and their commits work after the contract's forced confirmation. The workspace's balance at
ElevenLabs is the limit; the plugin sets no local cap and cannot read the balance.

## What spends

| Class    | What it covers                                                       |
| -------- | -------------------------------------------------------------------- |
| `read`   | reads an agent, a conversation, a knowledge base or a usage report    |
| `write`  | creates or updates something, and every generation                    |
| `send`   | reaches people: an outbound call, a batch call, a published agent     |
| `delete` | deletes something                                                      |
| `export` | mints a signed link, or saves a generated file                         |

The classes are the spend risk. A `send` reaches people outside the conversation and asks for confirmation every time,
including the charged outbound and batch calls listed in the per-call classifier.

## Charged generation actions

`elevenlabs.speech-generate`, `elevenlabs.image-generate` and `elevenlabs.video-generate` are `spend` actions. Their
previews are effect-free: they write nothing, call no provider tool and do **not** call the vendor's `estimate_only`
path, because that path can create a flow and a node in the workspace. The preview therefore shows the contract's
unknown-price `cost` shape `{ kind: "unknown", unit: "credits", note }`; tell the person the run spends credits and the
USD price is unknown.

Each own commit carries `effect: ask`, so under `access: "all"` (the default) and `"ask-changes"` the host asks freshly
with `metadata: { required: true, input }` and no saved answer; `read-only` denies it. A preview binds its plan to the
alias, region, active credential identity (or the explicit unauthenticated state), local sign-in state and, when the
host supplies one, the host-asserted grant revision. On stock OpenCode, which asserts no grant revision, every own
commit, including `save_media`, works after that confirmation through the raw-write guard's fresh inner call id. When a
host asserts grants, the stored and current grant revisions must match exactly or the commit refuses with
`ACCOUNT_MISMATCH` before any effect.

```js
const plan = await tools.elevenlabs.plan_speech_generate({ prompt: "The queue migration is complete.", voice_id: "voice_announcer", account: "work" })
// plan.cost is { kind: "unknown", unit: "credits", note: ... }; previews never call estimate_only.
await tools.elevenlabs.commit_speech_generate({ planId: plan.planId })
```

The commit answers `flow_id` and `session_ids` for a requested generation; it may still be running, so poll
`creative_get_flow_run_status` instead of generating again. A dispatched commit that fails or returns no confirmation
has an unknown outcome and may have spent credits: the plan is spent, nothing retries automatically, and the person
checks ElevenLabs before any new plan. A structured host `Permission.*` denial proven before dispatch makes no effect.
A vendor `Tool.Error` whose text says permission denied is a failure after dispatch, so its outcome is unknown and it is
never retried.

The two `notify` actions, `elevenlabs.ticket-comment` and `elevenlabs.batch-call-cancel`, spend nothing. A cancellation
stops the credits the rest of a batch would have spent.

## What is free

The conversations feed reads only free tools: `agents_list_conversations`, `agents_list` and `agents_get`. `status`,
`probe` and every preview call no provider tool and spend no credits. A listing in the feed spends no credits, however
often an automation runs it.

## What asks and what follows the rules

`options.access` is the ceiling for every method and every pass-through tool. Own commits carry `effect: ask`;
sensitive personal reads, send, delete and export calls ask every time. The seven action-backed raw vendor tools ask
every time through the raw-write permission hook (the action shows more before the person decides), while a commit's own
fresh inner call id runs without a second question. Every spending write and the charged RAG read ask every time through
`classifyMcpCall`, so an allow rule never
runs one silently. Ordinary non-spending writes follow the person's rules and the access level; `read-only` denies every
non-read call.

| Level           | Reads without `effect: ask` | Reads with `effect: ask` | Own commits and `ask` calls | Spending and strict-class tools |
| --------------- | --------------------------- | ------------------------ | --------------------------- | ------------------------------- |
| `all` (default) | run                         | ask first                | ask first                   | ask first                       |
| `ask-changes`   | run                         | ask first                | ask first                   | ask first                       |
| `read-only`     | run                         | ask first                | denied                      | denied for non-reads            |

In particular:

- `agents_query_knowledge_base_rag`, `agents_outbound_call`, `agents_submit_batch_call` and `agents_retry_batch_call`
  ask every time through the per-call classifier.
- `creative_transcribe_audio` is a billed raw write, so it asks every time; use the own generation actions for
  protected speech, image and video runs.
- Raw `creative_generate_speech`, `creative_generate_image`, `creative_generate_video` and the other action-backed raw
  tools ask every time through the raw-write permission hook; the own actions show more before the person decides.
- Ordinary non-spending writes such as `agents_update_draft`, `creative_create_flow` and `agents_create_kb_text` follow the
  person's rules, so an allow rule can run them without a prompt under `all`.

A per-tool rule in `opencode.json` still wins for ordinary writes; spending calls keep their forced question. A commit
over RPC needs an answered permission ask; an allow rule alone never confirms a live change. The plugin wires a grant
verifier only when the host publishes an action key; without one, an RPC grant token fails `GRANT_INVALID`.
[Configuration](../configuration.md) has the levels, and [Security](security.md) the data each call carries.
