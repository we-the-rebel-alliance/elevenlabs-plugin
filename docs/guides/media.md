# Generated media

ElevenLabs answers a generation with a signed link. The `elevenlabs.media.save` action turns that link into a file on
the machine, so the bytes never enter the conversation and a later turn does not pay for them again. It is a preview and
a commit: `plan_save_media` names the folder and file without fetching or writing, and `save_media` commits the planId it
answers.

```js
const plan = await tools.elevenlabs.plan_save_media({ url: "https://elevenlabsusercontent.com/...", name: "intro", account: "work" })
await tools.elevenlabs.save_media({ planId: plan.planId })
```

The preview takes the optional account, so with several aliases it names the one the generation belongs to, and it
binds the plan to the current identity, local sign-in state and any host-asserted grant revision. The preview fetches
nothing, writes nothing and records the exact `overwrite` choice. The commit takes only the `planId`, re-checks that
binding and the reviewed overwrite flag, and answers the file's path, size, sha256 and, when the file states one, its
duration. Under allow-by-default (`all`) the commit runs; under `ask-changes` it asks freshly with
`metadata: { required: true, input }` and no saved answer; under `read-only` it is denied. On stock OpenCode, which
asserts no grant revision, the account binding alone decides; when a host asserts grants, the stored and current grant
revisions must match or the commit refuses with `ACCOUNT_MISMATCH` before fetching or writing. There is no permission
exemption or raw bypass.
The action is `local`; it makes no MCP API call, but it does download the one signed link over HTTPS under
`maxMediaBytes`. A file is replaced only when the preview showed it and the person approved that plan.

## Where the file goes

`mediaRoot` is the folder, `~/Downloads/elevenlabs` by default, with `~` expanded to your home folder. `maxMediaBytes`
is the largest file it writes, 200 MiB by default; a larger one is refused with `TOO_LARGE`.

A save also needs OpenCode's `external_directory` rule for the folder. The plugin asserts it before it fetches anything,
so a session that denies it writes nothing. [Configuration](../configuration.md) has both options.

## What it accepts

- An `https` link on `elevenlabsusercontent.com` or one of its subdomains, and nothing else. Links returned by a
  generation commit are filtered by the same rule before they are shown.
- Every redirect is checked against the same host list; a link with a credential in it, a non-default port, another
  scheme or another host is refused.
- The size cap and the content type are enforced while the body streams, not after the file is written.
- The name cannot leave the folder, a symlinked destination is refused, and the file is staged privately and published
  with one link or rename.

The link expires about two hours after the generation, so save a file when you make it. A generation that has expired
cannot be recovered through the plugin: fetch the generation again or open the flow; never re-generate just to refresh
a link. If a save fails, do not repeat a plan automatically.

## Next

- [Capabilities](../capabilities.md): the methods and their classes.
- [Security](../guides/security.md): what leaves the machine.
