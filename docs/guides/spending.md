# Spending

Generations, transcription, image editing, voice design, agent test runs and outbound calls spend the workspace's
ElevenLabs credits. On stock OpenCode every charged preview answers the contract's unknown-price `cost` shape
`{ kind: "unknown", unit: "credits", note }`, never a zero-dollar placeholder, and its commit runs under
allow-by-default and asks freshly with `metadata: { required: true, input }` under `ask-changes`. The workspace's
balance at ElevenLabs is the limit; the plugin sets no local cap and cannot read the balance.

## What spends

| Class    | What it covers                                                       |
| -------- | -------------------------------------------------------------------- |
| `read`   | reads an agent, a conversation, a knowledge base or a usage report    |
| `write`  | creates or updates something, and every generation                    |
| `send`   | reaches people: an outbound call, a batch call, a published agent     |
| `delete` | deletes something                                                      |
| `export` | mints a signed link, or saves a generated file                         |

The classes are the spend risk. `ask-changes` asks before every mutating call, including every charged outbound and
batch call, and `read-only` denies every mutating call. A user OpenCode rule or manifest `effect: "deny"` always
applies.

## Charged actions

`elevenlabs.speech-generate`, `elevenlabs.image-generate`, `elevenlabs.video-generate`, `elevenlabs.transcribe`,
`elevenlabs.image-edit`, `elevenlabs.voice-design` and `elevenlabs.agent-test-run` are `spend` actions. Their previews
are effect-free: they write nothing, call no provider tool and do **not** call the vendor's `estimate_only` path,
because that path can create a flow and a node in the workspace. The preview therefore shows the contract's
unknown-price `cost` shape `{ kind: "unknown", unit: "credits", note }`; tell the person the run spends credits and the
USD price is unknown. `elevenlabs.agent-update` and `elevenlabs.voice-save` are `local` and spend nothing; the two
`notify` actions, `elevenlabs.ticket-comment` and `elevenlabs.batch-call-cancel`, also spend nothing. A cancellation
stops the credits the rest of a batch would have spent.

A preview binds its plan to the alias, region, active credential identity (or the explicit unauthenticated state), local
sign-in state and, when the host supplies one, the host-asserted grant revision. On stock OpenCode, which asserts no
grant revision, the account binding alone decides and every own commit, including `save_media`, runs under
allow-by-default; under `ask-changes` the host asks freshly with `metadata: { required: true, input }` and no saved
answer, and the commit runs through the raw-write guard's fresh inner call id. When a host asserts grants, the stored
and current grant revisions must match exactly or the commit refuses with `ACCOUNT_MISMATCH` before any effect.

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

## What is free

The conversations feed reads only free tools: `agents_list_conversations`, `agents_list` and `agents_get`. The catalogue
snapshots read `agents_list`, `creative_list_voices` and `agents_list_knowledge_base`, all free. `status`, `probe` and
every preview call no provider tool and spend no credits. A listing in the feed or a catalogue snapshot spends no
credits, however often an automation runs it.

## What asks and what follows the rules

`options.access` is the ceiling for every method and every pass-through tool. Under `all` every non-denied method and
pass-through tool runs without a forced prompt; `ask-changes` asks before every mutating call and `read-only` denies
every mutating call. A user OpenCode rule (`ask` or `deny`), an operator policy or a manifest `effect: "deny"` always
applies. Under `ask-changes`, an own commit asks freshly with `metadata: { required: true, input }`; the action-backed
raw vendor tools use the raw-write permission hook, and `classifyMcpCall` supplies the truthful class for the nineteen
billing tools and high-risk writes, including `agents_query_knowledge_base_rag`, `agents_outbound_call`,
`agents_submit_batch_call`, `agents_retry_batch_call`, `creative_transcribe_audio`, `creative_edit_image`,
`creative_design_voice`, `creative_execute_sandbox`, `agents_run_tests`, `agents_create_code_tool`,
`agents_create_mcp_server`, `agents_create_secret`, `agents_create_kb_url` and `agents_create_kb_crawl`.

| Level           | Reads | Writes, sends, shares, deletes, exports and admin calls |
| --------------- | ----- | ------------------------------------------------------- |
| `all` (default) | allow | allow                                                   |
| `ask-changes`   | allow | ask                                                     |
| `read-only`     | allow | deny                                                    |

In particular:

- `creative_transcribe_audio`, `creative_edit_image`, `creative_design_voice`, `creative_generate_in_flow`,
  `creative_run_flow_nodes`, `creative_execute_sandbox`, `agents_run_tests`, `agents_generate`,
  `agents_outbound_call`, `agents_submit_batch_call` and `agents_retry_batch_call` are classified by `classifyMcpCall`,
  so they ask under `ask-changes` and are denied at `read-only`; prefer the protected actions where one exists.
- Raw `creative_generate_speech`, `creative_generate_image`, `creative_generate_video` and the other action-backed raw
  tools use the raw-write permission hook: they run by default under `all`, ask under `ask-changes` and are denied at
  `read-only`, and a user OpenCode rule always applies.
- Ordinary non-spending writes such as `agents_update_draft`, `creative_create_flow` and `agents_create_kb_text` follow
  the person's rules and the access level.

A per-tool rule in `opencode.json` wins for one method. A commit over RPC needs an answered permission ask under
`ask-changes`; under `all` the single-use plan still bounds it. The plugin wires a grant verifier only when the host
publishes an action key; without one, an RPC grant token fails `GRANT_INVALID`.
[Configuration](../configuration.md) has the levels, and [Security](security.md) the data each call carries.
