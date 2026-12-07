# Changelog

## 0.0.0 (2026-12-06)

- ElevenLabs' hosted MCP server as an OpenCode plugin: voice and chat agents, the calls they took, and speech, images
  and video on Flows.
- One vendor MCP server per account alias (`elevenlabs`, `elevenlabs-<alias>`), each with its own OAuth and its own
  `region` profile (`global`, `us`, `eu`, `in`, `sg`).
- Five own methods through one `register` call: `status`, `probe`, `events_list`, `plan_save_media` and `save_media`.
  `events_list`, `probe` and `plan_save_media` take an optional account; `status` and `save_media` do not.
- The `elevenlabs.media.save` action previews the folder and file name with `plan_save_media`, then commits the planId
  with `save_media`, a local write that never returns the file's bytes.
- The `elevenlabs.conversations` events source (`session`, metadata only, a cursor bound to plugin/source/account) and
  the `elevenlabs.conversations.list` snapshot.
- `rpc.elevenlabs.account` and `rpc.elevenlabs.status` bus nudges when an alias's sign-in state or the plugin's overall
  state changes.
- The 245 pass-through vendor tools, classified as reads, writes, sends, deletes and one export; the billed RAG read and
  the transcribing write ask through `effect: ask`.
- Access through the contract's `access` module (`all`, `ask-changes`, `read-only`), generated docs, three skills and a
  two-account conformance fixture.
- The contract pin is `plugin-contract` v0.4.0, commit `842ab9885458dc39c6264066802e19542062bbd2`, over `git+https://`;
  `package.json`, the lockfile and the contract pages name the tag and commit.
- OpenCode `>=2.4.1 <2.5.0`, tested on 2.4.1. No runtime dependencies. Released as a GitHub Release, never to npm.
