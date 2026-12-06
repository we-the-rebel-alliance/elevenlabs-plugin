# Generated media

ElevenLabs answers a generation with a signed link. The `elevenlabs.media.save` action turns that link into a file on
the machine, so the bytes never enter the conversation and a later turn does not pay for them again. It is a preview and
a commit: `plan_save_media` names the folder and file without fetching or writing, and `save_media` commits the planId it
answers.

```js
const plan = await tools.elevenlabs.plan_save_media({ url: "https://elevenlabsusercontent.com/...", name: "intro", account: "work" })
await tools.elevenlabs.save_media({ planId: plan.planId })
```

The preview takes the optional account, so with several aliases it names the one the generation belongs to; the commit
takes no account, because the link itself carries the permission. The commit's answer holds the file's path, its size,
its sha256 and, when the file states one, its duration. The action is `local`: it makes no API call.

## Where the file goes

`mediaRoot` is the folder, `~/Downloads/elevenlabs` by default, with `~` expanded to your home folder. `maxMediaBytes`
is the largest file it writes, 200 MiB by default; a larger one is refused with `TOO_LARGE`.

A save also needs OpenCode's `external_directory` rule for the folder. The plugin asserts it before it fetches anything,
so a session that denies it writes nothing. [Configuration](../configuration.md) has both options.

## What it accepts

- An `https` link on `elevenlabsusercontent.com` or one of its subdomains, and nothing else.
- Every redirect is checked against the same host list; a link with a credential in it is refused.
- The size cap and the content type are enforced while the body streams, not after the file is written.
- The name cannot leave the folder, a symlinked destination is refused, and the file is staged privately and published
  with one link or rename.

The link expires about two hours after the generation, so save a file when you make it. A generation that has expired
cannot be recovered through the plugin: make it again.

## Next

- [Capabilities](../capabilities.md): the methods and their classes.
- [Security](../guides/security.md): what leaves the machine.
