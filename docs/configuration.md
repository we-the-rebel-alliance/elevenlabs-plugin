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
      "package": "github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.0-beta.7",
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

`access` is the ceiling the plugin installs into every agent after its base allow:

| Level | Ordinary reads | Reads with `effect: ask` | Own commits and `ask` calls | Spending and strict-class calls |
|---|---|---|---|---|
| `all` (default) | run | ask first | ask first | ask first |
| `ask-changes` | run | ask first | ask first | ask first |
| `read-only` | run | ask first | denied | denied for non-reads |

Every own action commit (`commit_*` and `save_media`) carries `effect: ask`, so under the default `all` and under
`ask-changes` the host asks freshly with `metadata: { required: true, input }` and no saved answer, and under
`read-only` it is denied. On stock OpenCode, which asserts no grant revision, own commits work after that confirmation;
when a host asserts grants, the stored and current host-asserted grant revisions must match or the commit refuses with
`ACCOUNT_MISMATCH`. Sensitive personal reads also carry `effect: ask`; a read with it asks at every level, including
`read-only`, while a non-read call is denied at `read-only`. The seven action-backed raw vendor tools ask every time
through the raw-write permission hook (the action shows more before the person decides), while a commit's own fresh
inner call id runs without a second question. Send,
delete and export calls ask every time, and the nineteen billing tools listed in `classifyMcpCall` ask every time too,
including `agents_outbound_call`, `agents_submit_batch_call`, `agents_retry_batch_call`,
`agents_query_knowledge_base_rag`, `creative_edit_image` and `creative_transcribe_audio`, and so do
`agents_create_code_tool`, `agents_create_mcp_server`, `agents_create_secret`, `agents_create_kb_url` and
`agents_create_kb_crawl`. Ordinary non-spending writes
follow the person's rules. A generation preview answers the contract's unknown-price `cost` shape in credits, never a
zero-dollar placeholder, and its commit works after confirmation.
A per-tool rule in `opencode.json` or a session's own rules wins for one method. An agent that appears after the plugin
loads does not receive the rules and is named in `status.unguardedAgents`.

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
