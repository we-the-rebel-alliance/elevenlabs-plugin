# Configuration

The options and their defaults, generated from `capabilities.options`.

<!-- generated:configuration -->
| Option | Type | Default | Description |
|---|---|---|---|
| `access` | `all` \| `ask-changes` \| `read-only` | `"all"` | How much the plugin's methods may do. |
| `accounts` | object | none | One profile per account alias. |
| `allowUntestedHost` | boolean | `false` | Accepted and has no effect. The plugin starts on any OpenCode version; status reports versions other than 2.6.7 as untested. |
| `mediaRoot` | string | `"~/Downloads/elevenlabs"` | The folder save_media writes under; ~ is your home folder. |
| `maxMediaBytes` | integer | `209715200` | The largest file save_media writes, in bytes. |
| `oauth` | object | none |  |
<!-- /generated:configuration -->

## Example

```json
{
  "plugins": [
    {
      "package": "github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.15",
      "options": {
        "access": "ask-changes",
        "accounts": { "work": { "region": "eu" }, "personal": { "region": "global" } },
        "mediaRoot": "~/Downloads/elevenlabs",
        "maxMediaBytes": 209715200
      }
    }
  ]
}
```

## Access

`access` is the ceiling the plugin installs into every agent after its base rules. Permissions are allow-by-default
under `all`: every non-denied method and pass-through tool runs without a forced prompt. `ask-changes` asks before
every mutating call, `read-only` denies every mutating call, and a user OpenCode rule (`ask` or `deny`), an operator
policy or a manifest `effect: "deny"` always applies.

| Level | Reads | Writes, sends, shares, deletes, exports and admin calls |
|---|---|---|
| `all` (default) | allow | allow |
| `ask-changes` | allow | ask |
| `read-only` | allow | deny |

Under `ask-changes`, every own action commit (`commit_*` and `save_media`) asks freshly with
`metadata: { required: true, input }` and no saved answer, and under `read-only` it is denied. On stock OpenCode, which
asserts no grant revision, own commits run under allow-by-default; when a host asserts grants, the stored and current
host-asserted grant revisions must match or the commit refuses with `ACCOUNT_MISMATCH`. The action-backed raw vendor
tools use the raw-write permission hook while a commit's own fresh inner call id runs without a second question.
`classifyMcpCall` supplies the truthful class for the nineteen billing tools and high-risk writes, including
`creative_edit_image`, `creative_design_voice`, `creative_transcribe_audio`, `agents_outbound_call`,
`agents_submit_batch_call`, `agents_retry_batch_call`, `agents_query_knowledge_base_rag`, `agents_run_tests`,
`agents_create_code_tool`, `agents_create_mcp_server`, `agents_create_secret`, `agents_create_kb_url` and
`agents_create_kb_crawl`. Ordinary non-spending writes follow the person's rules. A generation preview answers the
contract's unknown-price `cost` shape in credits, never a zero-dollar placeholder. A per-tool rule in `opencode.json`
or a session's own rules wins for one method. An agent that appears after the plugin loads does not receive the rules
and is named in `status.unguardedAgents`.

## Accounts

`accounts` is a map of alias to profile. With no `accounts` option there is one `default` account. The only profile
field is `region`; see [accounts](accounts.md).

## Media

`mediaRoot` is where `save_media` writes, with `~` expanded to your home folder. `maxMediaBytes` is the largest file it
writes; a larger file is refused with `TOO_LARGE`. A save also needs OpenCode's `external_directory` rule for the folder,
which the plugin asks for at the first save.

## Host

The beta is made for OpenCode `2.6.7`. Another OpenCode release is not refused: the plugin starts and `status` reports
it as untested. Only a missing host function refuses, and names it. `allowUntestedHost` is accepted and has no effect.
