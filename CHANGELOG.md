# Changelog

## Unreleased

- Pin `plugin-contract` `v0.0.0-beta`, commit `06404083bb6a9f201e05c95410afefcbee0ca570`. The pin assertions in
  `test/unit/docs.test.ts` and `test/unit/lockfile.test.ts` accept a prerelease suffix, so a tag such as
  `v0.0.0-beta` matches beside a plain `v1.2.3`.

## 0.0.13 (2026-12-21)

- **Seven new preview-then-commit actions,** each a planning read and a commit over one of ElevenLabs' own live MCP
  tools, beside the existing `elevenlabs.media.save`:
  - `elevenlabs.speech-generate`, `elevenlabs.image-generate` and `elevenlabs.video-generate` (`effect: spend`) wrap
    `creative_generate_speech`, `creative_generate_image` and `creative_generate_video`. The preview prices the run with
    the tool's own `estimate_only` path, which starts no generation, and answers the credits, the money and whether the
    person must agree; a model ElevenLabs refuses is refused then, before anyone is asked.
  - `elevenlabs.agent-create` (`local`, `agents_create`) and `elevenlabs.kb-attach` (`local`,
    `agents_attach_kb_document`) change a workspace the account owns.
  - `elevenlabs.ticket-comment` (`notify`, `agents_add_triage_ticket_comment`) and `elevenlabs.batch-call-cancel`
    (`notify`, `agents_cancel_batch_call`) reach people.
- **`src/handlers/actions.ts`** holds the fourteen plan and commit handlers. A preview writes nothing; a commit reads the
  stored plan, checks that it names this action and this account, checks every field again, and runs the one live tool.
  None of the actions targets a declared source, so the plugin continues to emit `account` and `status` only.
  `src/provider/elevenlabs.ts` gains `tools`, the run of one action's declared operations.
- **`test/unit/actions.test.ts`** proves all seven through the handlers, the register and `act` with signed grants and
  fenced session rules, including `changes` sentences inside the 500-character limit, plan budgets inside 65,536 bytes,
  a cross-account `planId` refused, and a tampered plan refused. The fixture records each action's preview and commit
  and a valid grant with #40's four refusals.
- `test/unit/docs.test.ts` reads the committed bundle without racing `bundle.test.ts`, which deletes `dist/` while it
  builds.

## 0.0.12 (2026-12-20)

- Export `presentation.v1.json` and the SVG and PNG icons for neutral and branded hosts.
- Pin `plugin-contract` `v0.10.0`, commit `2b82d278d07186852382fba26b51f974f3529466`.
- Check the connection metadata and exported artwork in the packed plugin.

## 0.0.11 (2026-12-19)

- **OpenCode 2.6.4 and contract pin (`v0.9.0`):** upgrades `@opencode/plugin` and `@opencode/sdk` to `2.6.4`, sets `host.opencode` to `>=2.5.1 <2.7.0` (`tested: ["2.6.4", "2.5.1"]`), and pins `@we-the-rebel-alliance/plugin-contract` (`plugin-contract` v0.9.0) at commit `d4a0d0db5b48e06d883555ab9fb39ba94e6c692a` over `git+https://`.

## 0.0.10 (2026-12-14)

Moves the plugin to OpenCode 2.5.1 and plugin-contract v0.6.0, and carries the organisation baseline into `AGENTS.md`.
No change below breaks an install.

- **OpenCode 2.5.1:** `@opencode/plugin` and `@opencode/sdk` move from 2.4.5 to 2.5.1, and
  `capabilities.plugin.host.tested` names `2.5.1`. The host range becomes `>=2.4.5 <2.6.0`, the one-release 2.4.5 floor
  the contract carries, so a 2.4.5 install still starts and a 2.6.0 host is `HOST_UNTESTED`. The host and pack suites
  boot the real 2.5.1 host, and CI installs the pushed commit on 2.5.1.
- **plugin-contract v0.8.0 and multi-account reconciliation:** updates the pin to `v0.8.0`
  (`97fdf34a7deb0aebacf364b94174312a9ed41eff`), adds `accounts_list` (`accounts: "none"`) returning every configured
  alias with its region and `active` flag without mutating active credentials, and adds per-alias `revoke` cleanup.
- **plugin-contract v0.6.0:** the pin moves from `v0.5.0` to `v0.6.0`, commit
  `b3af392c48abf670a85706b13230af0db119d63e`, over `git+https://`. That release moves the host matrix to OpenCode 2.5.1
  with the 2.4.5 floor, adds the host-neutral `resourceToken(audience)` accessor, refuses plugin-settable payer, org,
  plan, app and host telemetry fields, and makes a completed `planId` commit replay-safe. `register(...)` keeps the
  `{ telemetry: { version } }` wiring.
- **Traced account events:** `status` passes the call's `traceparent` and `tracestate` to
  `createAccountTelemetry().record`, so an `account.*@1` record continues the host's trace instead of starting a root
  one.
- **The organisation baseline:** `AGENTS.md` carries the managed `## Organisation baseline` block within its 120-line
  budget and names no `2.4.x` literal, and `LICENSE` names the alliance as the copyright holder. The README managed
  header is rendered by `repo-check`, which CI now runs as its own job through the reusable repository check. The
  reusable plugin CI runs from `master` on OpenCode 2.5.1, and the release workflow is pinned to
  `df619fa03ec7fcd69cf0c415170edc204c6418b9`.
- `package.json`, `package-lock.json`, the built `dist/index.js`, `NOTICE`, `fixtures/conformance.json` and this
  changelog name version 0.0.10.

## 0.0.9 (2026-12-08)

The OpenCode 2.4.5 baseline: the host API, the contract and the reusable workflows move up together, and no method,
schema, source or action changes.

- **Version:** `0.0.9` (`+0.0.1` from `0.0.8`).
- **Contract:** pinned to `plugin-contract` v0.4.3, commit `a1c2ddc6f4337d061285081cb70a884ce8891f90`. This release is
  built and tested against OpenCode 2.4.5 and adds `AutomationApi.run` and the `share_preview` read class; the manifest
  is unchanged.
- **Host:** tested on OpenCode 2.4.5, inside the unchanged `>=2.4.1 <2.5.0` range. The dev dependencies
  `@opencode/plugin` and `@opencode/sdk` pin 2.4.5, and the host and pack suites boot that release.
- **CI:** the reusable `ci`, `release` and `docs` workflows of `we-the-rebel-alliance/.github` are pinned at commit
  `9845d9676dc7424f09171cec82ebefa97e77b88a`, which installs 2.4.5 in the smoke test and hands the runner's CA
  bundle to Node, so a job that fetches over TLS no longer fails with a chain error.

## 0.0.8 (2026-12-07)

- The media save is declared as one preview-then-commit action, `elevenlabs.media.save`, with an input JSON Schema
  whose every property carries a `title`: `plan_save_media` previews the folder and file name, and `save_media` commits
  the planId as a local write that never returns the file's bytes.
- Five own methods through one `register` call: `status`, `probe`, `events_list`, `plan_save_media` and `save_media`.
  `events_list`, `probe` and `plan_save_media` take an optional account; `status` and `save_media` do not.
- CI moves onto the organisation's reusable plugin CI, pinned to one reviewed commit, with the required `ci` check that
  runs even when a job it needs failed and adds the `docs` and `brand` jobs. The release job is the organisation's
  reusable plugin release workflow, so `SHA256SUMS` names bare filenames and passes `sha256sum -c` in the download
  folder.
- A brand guard scans every tracked path and text file and runs its own self-test, so no product brand word can reach
  the tree; the manifest, source, docs, tests and changelog carry none.
- The docs site is set in self-hosted OpenMono for code and Inter for text, with every face pinned by hash and its
  licence committed, and the build asks no font host. `mkdocs build --strict` and the site's font checks run in CI.
- The contract pin moves to `plugin-contract` v0.4.1, commit `ae5b758c92cc6652d8738ce130b766026cfbbabd`, over
  `git+https://`; `package.json`, the lockfile and the contract pages name the tag and commit.
- OpenCode `>=2.4.1 <2.5.0`, tested on 2.4.1. No runtime dependencies. Released as a GitHub Release, never to npm.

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
