# Accounts

Every alias is one ElevenLabs MCP server with its own OAuth credential and its own `region`. Several aliases can be
signed in at once; a profile chooses the endpoint, so two aliases may live in two different ElevenLabs regions.

<!-- generated:accounts -->
Accounts are held by the **mcp** mechanism: the vendor's MCP server holds them.

| Field | Type | Required |
|---|---|---|
| `region` | `global` \| `us` \| `eu` \| `in` \| `sg` | no |
<!-- /generated:accounts -->

## Sign in per alias

| Alias | MCP server | Sign-in |
|---|---|---|
| `default` | `elevenlabs` | `/mcps`, or `opencode mcp auth elevenlabs` |
| `work` | `elevenlabs-work` | `/mcps`, or `opencode mcp auth elevenlabs-work` |
| `personal` | `elevenlabs-personal` | `/mcps`, or `opencode mcp auth elevenlabs-personal` |

The alias is the last segment of the server name and the first half of a permission resource (`work:agents_list`). A
cursor issued for one alias is refused for another with `CURSOR_INVALID`; a cursor from before a sign-in as another
credential is refused with `ACCOUNT_MISMATCH`. Connection metadata does not prove a credential unchanged across a
same-subject OAuth refresh, so the cursor does not claim to detect it. OpenCode owns sign-in and credentials. The host
connection screen shows the seven requested scopes and the scopes actually granted; a callback is pending verification
until a fresh host observation matches the host, subject, workspace, provider, alias and attempt, and missing scopes mean
limited access. `status` and `probe` do not report scopes.

## Regions

| `region` | Endpoint |
|---|---|
| `global` (default) | `https://api.elevenlabs.io/v1/mcp` |
| `us` | `https://api.us.elevenlabs.io/v1/mcp` |
| `eu` | `https://api.eu.residency.elevenlabs.io/v1/mcp` |
| `in` | `https://api.in.residency.elevenlabs.io/v1/mcp` |
| `sg` | `https://api.sg.residency.elevenlabs.io/v1/mcp` |

A region is an isolated ElevenLabs environment with its own workspace. Changing an alias's region changes its server
URL, which changes OpenCode's integration id, so the alias needs a new sign-in, and any cursor, grant or plan for the
alias is refused; the old credential stays in OpenCode until it is signed out. An installation with no account still
starts: `status`, `accounts_list` and previews work, and `status` reports each alias as needing a sign-in. A plan binds
to the alias, region, current credential identity (or the explicit unauthenticated state), local sign-in state and,
when the host supplies one, the host-asserted grant binding (grant ids and revisions). On stock OpenCode, which asserts
no grant revision, the account binding alone decides and own commits run under allow-by-default; under `ask-changes`
they ask with `metadata: { required: true, input }`, `read-only` denies them, and when a host asserts grants a commit
requires the same current host-asserted grant revision and otherwise refuses with `ACCOUNT_MISMATCH` before any effect. A known-bound credential switch, region change or sign-in state change also
refuses old plans; unchanged connection metadata never proves a credential unchanged across a same-subject OAuth
refresh. Charged previews answer the contract's unknown-price `cost` shape in credits, never a zero-dollar amount.

## Picking an account

Pass `account: "<alias>"` on `events_list`, `probe`, `plan_save_media` and every `plan_*` method, which are
`accounts: "optional"`: `agents_read`, `voices_read`, `knowledge_read`, `events_list`, `plan_save_media` and every
`plan_*` method: `plan_speech_generate`, `plan_image_generate`, `plan_video_generate`, `plan_agent_create`,
`plan_ticket_comment`, `plan_kb_attach`, `plan_batch_call_cancel`, `plan_agent_update`, `plan_transcribe`,
`plan_image_edit`, `plan_voice_design`, `plan_voice_save` and `plan_agent_test_run`. With more than one alias and none named, the call
is refused with `ACCOUNT_REQUIRED`, whose next step lists the aliases; an alias the plugin does not serve is
`ACCOUNT_UNKNOWN`. `status` and `accounts_list` take no account; `status` lists every alias and `accounts_list` returns
every configured alias with its region, server, non-secret label and `active` state without mutating active
credentials. The thirteen `commit_*` methods and `save_media` are `accounts: "none"` too: each takes only the `planId`, and its
account is the one the plan recorded. Disconnecting or revoking one alias clears only that alias's cached state without affecting
other aliases.

## Per-alias tools

ElevenLabs' pass-through tools are permitted per alias: `elevenlabs-work_*` for `work` and `elevenlabs-personal_*` for
`personal`. The access rules derive one rule per alias through the contract's `serverOf` and `toolAction`, and a grant
for one alias never matches another alias's tool.

## Owners

ElevenLabs has no tool that names the signed-in account, so `probe` reports OpenCode's credential for the alias:
`{ id: "elevenlabs:credential:<id>", label, verified: false }`. `verified: false` says ElevenLabs did not confirm it.
`probe` and `status` do not report requested or granted scopes; the host connection screen shows the seven requested
scopes and the scopes actually granted, and missing scopes mean limited access.
