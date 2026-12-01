# Changelog

## 0.0.2 (2026-12-01)

- The plugin adopts plugin-contract v0.1.1: every call it handles writes one event into the local log, `plugin.read` for
  a read, `plugin.commit` for an act that ran and `plugin.refused` for a call that did not return; an alias that signs
  in, signs out or newly needs a sign-in writes `account.signed_in`, `account.signed_out` or `account.needs_sign_in`,
  while a repeated state writes nothing.
- Each release's `SHA256SUMS` names its files by bare name, so `sha256sum -c SHA256SUMS` passes in the folder a person
  downloads the Release into.
- The development lockfile resolves `cross-spawn` 7.1.2, past GHSA-ghv9-86vm-4v8m, through the package's `overrides`.

## 0.0.1 (2026-12-01)

- The README is rewritten to the repository style: what the plugin does, the contract it keeps, a 30-second start and
  the docs site.
- The README states the repository's contract in its five lines: for, not for, publishes, consumes and run by.

## 0.0.0 (2026-11-25)

- ElevenLabs' hosted MCP server as an OpenCode plugin: voice and chat agents, conversation review, and generated
  speech, images and video on Flows.
- One vendor MCP server per account alias (`elevenlabs`, `elevenlabs-<alias>`), each with its own OAuth and its own
  `region` profile (`global`, `us`, `eu`, `in`, `sg`).
- Four own methods through one `register` call: `status`, `probe`, `events_list` and `save_media`. `events_list` and
  `probe` take an account; `status` and `save_media` do not.
- The `elevenlabs.conversations` events source (`session`, metadata only, a cursor bound to plugin/source/account) and
  the `elevenlabs.conversations.list` snapshot. The cursor is the total order `(occurred_at, external_id)`.
- `rpc.elevenlabs.account` and `rpc.elevenlabs.status` bus nudges when an alias's sign-in state or the plugin's overall
  state changes.
- `save_media` downloads a generated file from a signed `elevenlabsusercontent.com` link, writes it under `mediaRoot`,
  and answers its path, size, sha256 and duration.
- The 245 pass-through vendor tools, classified as reads, writes, sends, deletes and one export; the billed RAG read and
  the transcribing write ask through `effect: ask`.
- Access through the contract's `access` module (`all`, `ask-changes`, `read-only`), generated docs, three skills and a
  two-account conformance fixture.
- OpenCode `>=2.4.1 <2.5.0`, tested on 2.4.1. No runtime dependencies.
