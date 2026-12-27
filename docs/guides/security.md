# Security

Unofficial; not affiliated with ElevenLabs.

## Supported versions

OpenCode `2.6.7` is the supported release for this beta. Another OpenCode release is not refused: the plugin starts and
`status` reports it as untested. Only a missing host function refuses, and names it.

## Reporting a vulnerability

Report privately through GitHub's private vulnerability reporting on
<https://github.com/we-the-rebel-alliance/elevenlabs-plugin>. Do not open a public issue for a security problem.

## What leaves the machine

- **Tool calls go to ElevenLabs' hosted MCP server** at the alias's region endpoint, under OpenCode's OAuth credential.
  The plugin never sees the token and cannot print it.
- **A generated file is downloaded only when `save_media` is called**, from an `https` link on `elevenlabsusercontent.com`
  or a subdomain. Every redirect is checked against the same host list, credentials in the URL are refused, odd ports
  are refused, and the size cap and content type are enforced while the body streams. Generated links returned by a
  commit are filtered by the same rule. The preview fetches nothing. The action's consequence is local; it makes no
  MCP API call, but it downloads that one signed link.
- A conversation audio link from `agents_get_conversation_audio_url` works for about 15 minutes and is given to the
  person, never fetched by the plugin or passed to another tool.
- Nothing else is fetched. Nothing is sent as telemetry, and there is no balance read and no second API client.

## Where plans are kept

`register` keeps each preview and its result in `opencode/plugin-data/elevenlabs/execution.sqlite` under
`$XDG_DATA_HOME` (or `~/.local/share`), readable only by that person's account. It holds the whole preview, with message
text and names and whatever the question shortens, and no sign-in token or key. A plan can be committed for 15 minutes,
including after a restart, and the commit asks as always. A preview's content is deleted when its commit ends, or at the
next preview or start after its 15 minutes if nobody commits it; its ids and times and the answer of a successful commit
stay for at least seven days, and a commit with an unknown outcome stays on record without the content, so nothing is
sent twice.

## Scopes

Each alias asks for the seven scopes ElevenLabs' own MCP client asks for: `convai_read`, `convai_write`,
`text_to_speech`, `speech_history_read`, `flows`, `image_video_generation` and `voice_generation`. `ads_read` is never
requested.

## Transcript data

`agents_get_conversation` and its search tools return other people's words, the identifier the integration gave them,
the phone number they called from, whatever the agent extracted and the variables their app passed in. That is personal
data about someone who did not choose to talk to a model. The plugin does not redact it; the skill says to summarise,
quote only what carries the finding, and never move a caller's details into another tool, file, commit or message.

The events source is metadata only: it never carries a caller, a transcript, a summary, a score or feedback, and its
`text` stays empty. A title that holds a secret is refused for good. An event's URL is `null`; ElevenLabs gives no link
to a conversation. Both sources are declared `private: true` and `category: "session"`, take whole-source consent, and
advertise no push signal. A cursor is bound to the account and the credential id; a cursor from a sign-in as another
credential is refused with `ACCOUNT_MISMATCH`. Connection metadata does not prove a credential unchanged across a
same-subject OAuth refresh, so the cursor makes no such claim.

## Permissions and spend

`access` is the ceiling the plugin installs into every agent. `all` runs ordinary reads; `ask-changes` asks for a
change; `read-only` denies every change. A method `effect: ask` narrows the table: own commits, sensitive reads and
bounded send, delete and export calls ask under `all` and `ask-changes`, and a non-read one is denied at
`read-only`; a read with `effect: ask` asks at every level, including `read-only`. The seven action-backed raw vendor
tools ask every time through the raw-write permission hook (the action shows more before the person decides), while a
commit's own fresh inner call id runs without a second question. Other pass-through tools work by class: send, delete and
export calls ask every time, and the
nineteen billing tools also ask every time through `classifyMcpCall`, including `creative_edit_image`,
`creative_transcribe_audio`, `creative_generate_in_flow`, `creative_run_flow_nodes`, `agents_generate`,
`agents_run_tests`, `agents_outbound_call`, `agents_submit_batch_call`, `agents_retry_batch_call` and
`agents_query_knowledge_base_rag`. `agents_create_code_tool`, `agents_create_mcp_server`, `agents_create_secret`,
`agents_create_kb_url` and `agents_create_kb_crawl` also ask every time through `classifyMcpCall`, even when a saved
rule allows the plugin. Ordinary non-spending writes follow the person's rules and the access level. A
per-tool rule still wins for ordinary writes, while the classifier keeps spending calls asking. The plugin sets no cap:
the workspace's balance at ElevenLabs is the limit.

A generation's preview does not call ElevenLabs' `estimate_only` path, because that path can create a flow and a node
in the workspace; the preview is effect-free and answers the contract's unknown-price `cost` shape
`{ kind: "unknown", unit: "credits", note }`, never a zero-dollar placeholder. On stock OpenCode the commit works after
the forced confirmation, with `metadata: { required: true, input }` and no saved answer. The RAG read
(`agents_query_knowledge_base_rag`), the transcribing write (`creative_transcribe_audio`), the charged outbound and
batch calls and every other billing tool ask freshly at every level through the per-call classifier.

Every own write is a preview and a commit: the preview writes nothing and calls no provider tool, binds its plan to the
alias, region, active credential identity (or the explicit unauthenticated state), local sign-in state and, when the
host supplies one, the host-asserted grant binding (the grant ids and revisions the host supplies on the call), and the
commit takes only the `planId` the preview answered. On stock OpenCode, which asserts no grant revision, the account
binding alone decides and every own commit, including `save_media`, works after the forced confirmation. When a host
asserts grants, a commit requires the same current host-asserted grant revision; if it is absent or changed, the commit
is refused with `ACCOUNT_MISMATCH` before any effect. A change to known connection metadata, such as the credential id,
label, method or status, also bumps the local generation and refuses old plans; unchanged metadata never proves a
credential unchanged across a same-subject OAuth refresh. The commit also re-checks every field of the stored plan,
refuses a changed account or region (`ACCOUNT_MISMATCH`) or a plan whose method is not its own, and resolves the account
from the plan. `probe` reports the unverified owner only and never reports requested OAuth scopes as granted; the host
connection screen shows requested and granted scopes.

The 245 pass-through tools are classified in `capabilities.methods`: `agents_delete*` and `creative_delete*` are
`delete`, the batch and outbound call tools and `agents_publish_draft` are `send`, `agents_get_signed_url` is `export`,
and everything that spends or changes is `write` unless a name says otherwise. Send, delete, export and personal reads
ask every time, spending writes and the charged RAG read ask every time through `classifyMcpCall` (including
`agents_outbound_call`, `agents_submit_batch_call`, `agents_retry_batch_call`, `agents_query_knowledge_base_rag`,
`creative_edit_image`, `creative_transcribe_audio` and `creative_execute_sandbox`), and ordinary non-spending writes
follow the person's rules and the access level. A tool ElevenLabs adds later is not in the table: it asks every
time, and `read-only` refuses it. A dispatched commit whose tool fails or answers without confirming the request is reported as an uncertain outcome:
the plan is spent, the handler does not repeat the call, and the person checks ElevenLabs before a new plan. Only a genuine structural host `Permission.*` denial proven before dispatch, such as the
host inner error carrying `Permission.BlockedError`, `Permission.DeclinedError` or `Permission.CorrectedError`, is a
definite no-effect refusal. A vendor `Tool.Error` whose text says permission denied is a failure after dispatch, so its
outcome is uncertain and it is never retried automatically. A refusal before dispatch made no effect.

## Files

`save_media` writes under `mediaRoot` only, refuses a name that could leave the folder, refuses a symlinked destination,
writes to a private staging file opened `O_NOFOLLOW`, and publishes with one link or rename. It also asserts OpenCode's
`external_directory` rule for the folder, so a session that denies it writes nothing. The preview records the exact
`overwrite` choice and the provider receives that reviewed flag; a file is replaced only when the plan showed and the
person approved replacement.

## Status, logs and fixtures

Status and logs never carry a credential, a URL query string or a token: the contract cuts a reason to one line of 160
characters and redacts it. The conformance fixture is generated from synthetic accounts and a deterministic provider;
it holds no real call, person, credential or email.
