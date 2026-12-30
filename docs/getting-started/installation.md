# Installation

This beta is made for OpenCode `2.6.7`. Another release still starts and `status` reports it as untested; only a missing
host function refuses, and names it. You also need an ElevenLabs account with a workspace. Generations
spend that workspace's credits. Nothing else: the plugin has no runtime dependency, and the committed entry installs
without a build step. `v0.0.16` is a release for OpenCode 2.6.7.

## Add the plugin

```sh
opencode plugin add github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.16
```

Run `opencode reload`, or restart OpenCode, after adding it. A Git install does not update by itself: to move to a newer
release, remove the old entry and add the new tag. An installation with no account is still valid: `status`,
`accounts_list` and previews work; a plan previewed without a credential is bound to the unauthenticated state and is
invalidated when an account signs in.

## Sign in

Open OpenCode, open `/mcps`, choose `elevenlabs` (or `elevenlabs-<alias>`) and sign in. The host owns the sign-in
screen, the attempt and the credential. In the terminal, press `o` or Enter to open the link; on the command line,
`opencode mcp auth elevenlabs` opens the browser itself.

The consent asks for seven scopes: `convai_read`, `convai_write`, `text_to_speech`, `speech_history_read`, `flows`,
`image_video_generation` and `voice_generation`. ElevenLabs also advertises `ads_read`; this plugin never asks for it.
Review the scopes requested before approving; after connection, the host connection screen shows the scopes actually
granted, and missing scopes are limited access rather than a silent failure. `status` and `probe` report owner and
sign-in state only, never scopes. A callback means verification is still pending until a fresh host observation matches
the host, subject, workspace, provider, alias and attempt.

## Several accounts

One alias per workspace, each signed in on its own:

```json
{
  "plugins": [
    {
      "package": "github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.16",
      "options": {
        "accounts": { "work": { "region": "eu" }, "personal": { "region": "global" } }
      }
    }
  ]
}
```

Each alias is one ElevenLabs MCP server, `elevenlabs` for the default account and `elevenlabs-<alias>` for the others,
so these two are `elevenlabs-work` and `elevenlabs-personal`. Sign in to each in `/mcps`, or with
`opencode mcp auth elevenlabs-work` and `opencode mcp auth elevenlabs-personal`.

`region` chooses the endpoint: `global` (the default), `us`, `eu`, `in` or `sg`. A region is a separate workspace with a
separate account, so changing it needs a new sign-in, and any old cursor or plan for the alias is refused. Own commits
follow allow-by-default permissions on stock OpenCode; under `ask-changes` they ask with
`metadata: { required: true, input }`, `read-only` denies them, and when a host asserts grant revisions the stored and
current grant revisions must match. Previews and reads still work. [Accounts](../accounts.md) has the endpoint table and the
server names.

## Check the sign-in

Ask OpenCode for the plugin's status, or call it in Code Mode:

```js
await tools.elevenlabs.status()
```

Every alias is one line, with its sign-in state, its owner and the next step. An alias that needs a new sign-in reads
`needs_sign_in` and names the server to choose in `/mcps`.

## Next

- [Quickstart](quickstart.md): the first question.
- [Configuration](../configuration.md): every option and an example.
- [Errors](../reference/errors.md): the shape of a failure and the next step.
