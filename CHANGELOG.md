# Changelog

## [0.0.16] - 2026-12-30

- **Skills:** adds `elevenlabs.knowledge-base` and documents all five declared sources (`elevenlabs.conversations`,
  `elevenlabs.conversations.list`, `elevenlabs.agents`, `elevenlabs.voices` and `elevenlabs.knowledge-base`) and all
  fourteen declared actions across the three skills, with updated frontmatter descriptions.
- **Permission copy:** removes stale unconditional-ask wording from the README, docs and skills, so every page states
  allow-by-default under `options.access: "all"`, `ask-changes` asks mutating calls, `read-only` denies them and
  explicit user rules always apply.
- **README:** keeps the canonical ten sections in order and updates the release pin to `v0.0.16`.
- **Version:** bumps `package.json`, `package-lock.json`, the committed bundle and the conformance fixture to `0.0.16`.

## [0.0.15] - 2026-12-30

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.8.3` (commit `cccf84a31421717b335bde9f7d06bf86e5a863ec`) and rebuilds `dist/index.js`.
- **Permissions:** adopts allow-by-default permissions under `options.access: "all"`: declared methods and pass-through
  MCP tools run unless a user OpenCode rule, operator policy or manifest `effect: "deny"` narrows them. `ask-changes`
  asks before every mutating call, `read-only` denies every mutating call, and stale `effect: "ask"` declarations are
  removed. `classifyMcpCall` now supplies the truthful class without forced-ask flags.
- **Added sources:** `elevenlabs.agents` (`agents_read`, free `table` over `agents_list`), `elevenlabs.voices`
  (`voices_read`, free `table` over `creative_list_voices`) and `elevenlabs.knowledge-base` (`knowledge_read`, free
  `list` over `agents_list_knowledge_base`), each private, bounded at 64 KB and with authority-bound `search` and
  `limit` params.
- **Added actions:** `elevenlabs.agent-update` over `agents_update`, `elevenlabs.transcribe` over
  `creative_transcribe_audio`, `elevenlabs.image-edit` over `creative_edit_image`, `elevenlabs.voice-design` over
  `creative_design_voice`, `elevenlabs.voice-save` over `creative_save_designed_voice` and `elevenlabs.agent-test-run`
  over `agents_run_tests`. Spend previews are effect-free and carry the contract's unknown-price credits cost shape;
  every new commit is single-use, plan-bound and re-checks every field.
- **Docs and tests:** refreshes the README, docs, skills, generated capability tables, conformance fixture and tests for
  the new sources, actions and permissions model.

## 0.0.14 (2026-12-28)

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.8.1` (commit `ac7885054679c116c4df5633dfd6a258063fd324`) and rebuilds `dist/index.js`.
- **Added accounts:** inherits `plugin-contract` `v0.8.1` dynamic account profile validation and status aggregation.

## 0.0.0-beta.8 (2026-12-28)

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.0.0-beta.7` (commit `3a916c63e9f3696ad9be5793f2ce54d6eda71444`) and rebuilds `dist/index.js`.
- **Execution timeout:** sets a 120-second `timeout.execution` limit (`EXECUTION_TIMEOUT_MS = 120_000`) on every registered ElevenLabs MCP server.
- **Retention reads:** reads per-agent retention settings with bounded concurrency (`8` in flight) during `events_list` retention checks so large workspaces complete within read budgets while keeping the same retention horizon semantics and cancellation checks.

## 0.0.0-beta.7 (2026-12-28)

- Classifies `elevenlabs.conversations` and `elevenlabs.conversations.list` with `category: "meeting"` instead of `"session"` so consumers that collect meeting sources include voice-agent conversations while `"session"` remains reserved for host conversations.
- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.0.0-beta.6`, commit `c8fbd1b6d9af4bdb8459ef82f6979051c16aed23`, and rebuilds `dist/index.js`.

## 0.0.0-beta.6 (2026-12-27)

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.0.0-beta.5`, commit `3081bcae078bbaa07cdee097e6dc96427004bce5`, and rebuilds `dist/index.js`.

## 0.0.0-beta.5 (2026-12-27)

- **Contract:** moves to `plugin-contract` `v0.0.0-beta.4`, commit `df67af905f984eb7d88ec2eae63bedfa25e61bc2`.
- **Multi-account MCP prefix handling:** strips the configured server prefix across `default` and any valid account alias
  when classifying pass-through MCP tool calls.
- **Optional MCP status handling:** handles missing MCP server status fields without throwing during tool dispatch and
  account listing.
- **Revoke state cleanup:** clears cached connection metadata alongside cached owner identity when revoking an alias.
- **OAuth client options:** validates `options.oauth` strictly and forwards `clientId` and `redirectUri` alongside
  ElevenLabs' requested OAuth scopes.
- **Quiet skills:** defers skill registration until at least one account is connected and updates registration as
  account status changes.
- **Dynamic accounts:** adds `accounts_add` and `accounts_remove` (`class: "admin"`, `effect: "ask"`,
  `accounts: "none"`) backed by the contract's dynamic accounts manager so aliases can be added and removed at runtime.
- **Rate-limit retry hints:** preserves non-negative `retryAfterSec` values on `RATE_LIMITED` errors.
- **Conformance:** records `ownerSwap` and `isolation` multi-account evidence in `fixtures/conformance.json`.

## 0.0.0-beta.4 (2026-12-27)

- Provider authentication failures (`401`, unauthorized, unauthenticated, `invalid_token`, and sign-in-required errors)
  map to `NEEDS_SIGN_IN` with sign-in instructions pointing to `/mcps` and `opencode mcp auth`.
- Provider `401` and `429` status matching avoids false positives on stack traces, identifiers, and unit counts, and
  error lines are redacted and bounded before returning.

## 0.0.0-beta.3 (2026-12-27)

- **Contract:** moves to `plugin-contract` v0.0.0-beta.3, commit `adf52f959f68bab604d8a28c457f7d60a1517986`.
- Pass-through MCP tools `agents_create_code_tool`, `agents_create_mcp_server`, `agents_create_secret`,
  `agents_create_kb_url` and `agents_create_kb_crawl` ask every time, even when a saved rule allows the plugin.
  `docs/guides/security.md`, `docs/configuration.md` and `skills/elevenlabs/SKILL.md` name them.

## 0.0.0-beta.2 (2026-12-27)

- Sign-in instructions name `/mcps` and `opencode mcp auth`.
- `status` reports a server that is still connecting as `error` with retry guidance and no account event, and reports unexpected statuses by name.

## 0.0.0-beta.1 (2026-12-27)

- **Contract:** moves to `plugin-contract` v0.0.0-beta.2, commit `e6eb2d0715665d27fbe5f921171c5de224d2c3bd`.
- **Storage of previews:** the content of a preview is deleted from the local file when its commit ends, or at the next
  preview or start after its 15 minutes if nobody commits it. The answer of a successful commit stays for at least seven
  days, so a repeated commit gets the same answer and nothing runs twice.

## 0.0.0-beta (2026-12-27)

- **Contract:** moves to `plugin-contract` v0.0.0-beta.1, commit `db6f0b6c3d407022e0ec8527df9063589a33fc10`.

Beta release for OpenCode 2.6.7.

- Moves `capabilities` to version 2 with package version `0.0.0-beta` and presentation v1. The host supports and
  recommends exact OpenCode `2.6.7` only with `tested` empty pending stock binary evidence; `@opencode/plugin` and
  `@opencode/sdk` pin `2.6.7`. Another OpenCode version still starts and `status` reports it as untested;
  `allowUntestedHost` is accepted and has no effect.
- Classifies both conversations sources with `category: "session"`, `private: true`, whole-source consent and no push
  signal. Snapshot reads refuse feed-only `cursor`, `since`, `limit` and `thumbnails` inputs; the snapshot remains 50
  metadata items and both feeds reduce provider rows to metadata only. Tests cover continuation, overlap, snapshots,
  secret screening, owner changes and revocation.
- Completes all action metadata with titles, descriptions, input titles, `reversible: false` (no undo action exists)
  and combined `effects` lists: `local` for media save, agent creation and knowledge base attachment, `spend` for the
  three generations, and `notify` for the ticket comment and batch-call cancellation. Generation link descriptions and
  validation follow the two-hour signed-link rule on `elevenlabsusercontent.com`.
- Uses one bounded ID policy across action inputs and stored plans, re-checks text and controls, keeps previews
  effect-free and unpriced (never calling `estimate_only`, which can create a flow and node), filters unsafe links, and
  never retries a failed or unclear commit: the plan is spent and the outcome is reported as uncertain.
- Requires explicit ask under the default access level for every own commit and every bounded send, delete, export and
  billed or sensitive read; action-backed raw tools and spending raw writes ask every time, live-agent/shared and
  colleague-facing tools are `send` with `effect: "ask"`, and ordinary non-spending writes follow the person's rules.
- Binds every plan, including `plan_save_media`, to the alias, region, active credential identity (or explicit
  unauthenticated state), local sign-in state and, when a host supplies one, the host-asserted grant binding (grant ids
  and revisions). On stock OpenCode, which asserts no grant revision, own commits run after the forced confirmation;
  when a host asserts grants, a missing or changed grant revision refuses with `ACCOUNT_MISMATCH` before any effect.
  Known connection metadata changes remain a local change detector that bumps the local generation and refuses old
  plans; unchanged metadata does not prove a credential unchanged across a same-subject OAuth refresh. Credential
  events only nudge a re-read and are not treated as proof of renewal. Definite pre-dispatch refusals keep their own
  code (`ACCOUNT_MISMATCH`, `PERMISSION_DENIED`, ...); a vendor `Tool.Error` after dispatch whose text says permission
  denied is uncertain and never retried.
- Documents the seven own actions and stock host behavior across skills, tool descriptions, docs and tests; the plugin
  wires no action-grant verifier so an RPC grant fails `GRANT_INVALID`.
- Uses OpenCode `2.6.7` as the beta host baseline (`@opencode/plugin` and `@opencode/sdk` pin `2.6.7`, `tested` empty
  pending stock binary evidence).
- Stops `probe` from reporting requested OAuth scopes as granted; `status` and `probe` report owner and sign-in state
  only, while the host connection screen owns scope display. Refreshes the three skills and docs accordingly.
- Refreshes the skills, docs, generated capability tables and deterministic synthetic beta route and connection-screen
  fixtures.
- Keeps the existing `plugin-contract` pin `v0.0.0-beta` at commit
  `06404083bb6a9f201e05c95410afefcbee0ca570`; the pin assertions in `test/unit/docs.test.ts` and
  `test/unit/lockfile.test.ts` accept a prerelease suffix.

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
