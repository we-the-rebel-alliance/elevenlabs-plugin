# Installation

You need OpenCode `>=2.5.1 <2.7.0`, the plugin's supported range, and an ElevenLabs account with a workspace. Generations
spend that workspace's credits. Nothing else: the plugin has no runtime dependency, and the committed entry installs
without a build step.

## Add the plugin

```sh
opencode plugin add github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.11
```

The tag is the release you install; `v0.0.11` is the latest. Run `opencode reload`, or restart OpenCode, after adding it.
A Git install does not update by itself: to move to a newer release, remove the old entry and add the new tag.

## Sign in

Open OpenCode and run `/connect`, then choose **ElevenLabs**. In the terminal, press `o` or Enter to open the link; on
the command line, `opencode mcp auth elevenlabs` opens the browser itself.

The consent asks for seven scopes: `convai_read`, `convai_write`, `text_to_speech`, `speech_history_read`, `flows`,
`image_video_generation` and `voice_generation`. ElevenLabs also advertises `ads_read`; this plugin never asks for it.

## Several accounts

One alias per workspace, each signed in on its own:

```json
{
  "plugins": [
    {
      "package": "github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.11",
      "options": {
        "accounts": { "work": { "region": "eu" }, "personal": { "region": "global" } }
      }
    }
  ]
}
```

Each alias is one ElevenLabs MCP server, `elevenlabs` for the default account and `elevenlabs-<alias>` for the others,
so these two are `elevenlabs-work` and `elevenlabs-personal`. Sign in to each with `/connect`, or with
`opencode mcp auth elevenlabs-work` and `opencode mcp auth elevenlabs-personal`.

`region` chooses the endpoint: `global` (the default), `us`, `eu`, `in` or `sg`. A region is a separate workspace with a
separate account, so changing it needs a new sign-in. [Accounts](../accounts.md) has the endpoint table and the server
names.

## Check the sign-in

Ask OpenCode for the plugin's status, or call it in Code Mode:

```js
await tools.elevenlabs.status()
```

Every alias is one line, with its sign-in state, its owner and the next step. An alias that needs a new sign-in reads
`needs_sign_in` and names the server to choose in `/connect`.

## Next

- [Quickstart](quickstart.md): the first question.
- [Configuration](../configuration.md): every option and an example.
- [Errors](../reference/errors.md): the shape of a failure and the next step.
