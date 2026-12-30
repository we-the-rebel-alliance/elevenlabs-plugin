# Architecture

The plugin is a thin layer over ElevenLabs' hosted MCP server. OpenCode owns the transport, OAuth, credentials,
permission prompts and tool output limits. The plugin registers one server per account alias, classifies the vendor's
tools for the contract, adds eleven methods of its own, adds the twenty-six plan and commit rows of its fourteen actions,
reads conversations as an events source and four free catalogue snapshots, and reports status.

## Layers

| Path | Role |
|---|---|
| `src/index.ts` | The server part: `Plugin.define`, `assertHost`, one `register` call |
| `src/manifest.ts` | The installed `capabilities` manifest and version, read from `package.json` |
| `src/accounts.ts` | The per-alias MCP server registration, and the sign-in watcher that emits `account` and `status` |
| `src/handlers/` | One handler per own method: `status`, `probe`, `events_list`, `agents_read`, `voices_read`, `knowledge_read`, `plan_save_media`, `save_media`; `actions.ts` holds the thirteen plan and commit pairs of the other actions; `catalog.ts` holds the catalogue snapshots; `events.ts` holds the conversation logic and `schemas.ts` the input and output schemas the handlers share |
| `src/provider/elevenlabs.ts` | The vendor client: the five region endpoints, the OAuth scope pin, the owner/status reads, the MCP tool executor each action's plan and commit run through, the media options |
| `src/provider/media.ts`, `src/provider/media/policy.ts` | The signed-link download, the host and size checks, and the private file write |
| `src/skills.ts` | Reads every `skills/*/SKILL.md`, parses its YAML frontmatter and registers it |
| `src/errors.ts` | A provider failure in the contract's `CODE: What happened. Next step: What to do.` form |

`scripts/build.mjs` bundles `src/index.ts` into one self-contained `dist/index.js`, including the `yaml` parser (a
devDependency) and a `createRequire` banner for its CommonJS code. Only `@opencode/plugin` and Node built-ins stay
external. The bundle is committed so a Git tag installs without a build step; run `npm run bundle` after
a source change and commit the result. `tsc` typechecks; vitest runs the tests.

## Setup

1. `assertHost(ctx, manifest)` checks the required host APIs and starts on any OpenCode version. A release other than
   `2.6.7` is reported as untested in `status`; only a missing host function refuses, and names it. `allowUntestedHost`
   is accepted and has no effect.
2. `createProvider` validates `mediaRoot` and `maxMediaBytes` and builds the vendor client.
3. `registerFor` registers one vendor MCP server per alias through the contract's `accounts` module. The profile's
   `region` chooses the endpoint; each server carries the seven-scope OAuth pin. `probe` reports the owner only and
   never presents those requested scopes as granted.
4. `register(ctx, manifest, handlers)` applies allow-by-default permissions through the contract's `access` module: under
   `options.access: "all"` every non-denied method and pass-through tool runs, while `ask-changes` asks before every
   mutating call, `read-only` denies every mutating call, and a user OpenCode rule or `effect: "deny"` always applies.
   The action-backed raw vendor tools use the shared action allowance and follow the access level: they run by default
   under `all`, ask under `ask-changes` and are denied at `read-only`, while a commit's fresh inner call id runs without
   a second question. `src/mcp-classify.ts` supplies the truthful
   class for the nineteen billing tools and high-risk writes, including the outbound call, batch submit, batch retry
   and RAG tools. The plugin wires no action-grant verifier, so an RPC grant token fails `GRANT_INVALID`; no permission
   exemption or raw bypass is added.
5. Every preview records a private binding of alias, region, active credential identity, local sign-in generation and,
   when the host supplies one, the host-asserted grant binding (grant ids and revisions from `ctx.principal`). On stock
   OpenCode 2.6.7, which asserts no grant revision, the account binding alone decides and all fourteen commits run; under
   `ask-changes`, a host asks freshly with `metadata: { required: true, input }`. When a host asserts grants, a commit
   requires the same non-empty host-asserted grant revision
   and refuses an absent, changed or unproven binding with `ACCOUNT_MISMATCH` before any effect. A known connection
   metadata change bumps the local generation as a change detector; unchanged metadata never proves a credential
   unchanged across a same-subject OAuth refresh. `save_media` passes the reviewed `overwrite` flag through the provider,
   so an unreviewed overwrite cannot happen. A definite refusal before dispatch keeps its own code
   (`ACCOUNT_MISMATCH`, `PERMISSION_DENIED`, ...); a vendor `Tool.Error` whose text says permission denied after dispatch
   is uncertain (`UNAVAILABLE`) and never retried automatically.
6. `registerSkills(ctx)` reads every `skills/*/SKILL.md` from the package root, parses its YAML frontmatter (block
   scalars `>`/`|` and their chomping variants keep their real text), checks the name, description and body, and adds
   it through the host transform; its registration is disposed at cleanup.
7. `watchAccounts` subscribes to `integration.updated`, `mcp.status.changed`, `credential.updated` and
   `credential.switched` as nudges to re-read the host's current state. Credential event payloads are not treated as
   proof of a renewal or a rotation. A change in an alias's state or credential identity emits `account`, revokes that
   alias's cached provider state and increments its local generation; a change in the overall state emits `status`.
   `registration.dispose()` and the watcher's stop are the one cleanup.

## What is cached

Nothing. Every `status` reads the host's MCP server list and the alias's active credential; every `events_list` reads
ElevenLabs through the host's tool executors. The cursor is the app's, not the plugin's.

## OpenCode APIs

Only the public `@opencode/plugin` 2.6.7 context, and only the calls this plugin needs. Two groups: the calls its own
code makes, and the calls the contract makes for it.

Its own code reads `ctx.app.version` and `ctx.options`; registers one MCP server per alias through `ctx.mcp.transform`
(`registerAccounts`, which touches `ctx.integration.transform` only for the `integration` mechanism, and this manifest
declares `mcp`); lists servers with `ctx.mcp.list`; reads a sign-in through `ctx.integration.connection.active`; runs
the three vendor read tools with `ctx.tool.list`; asks for the folder with `ctx.permission.assert`; subscribes to
`ctx.event.subscribe`; and adds the skills through `ctx.skill.transform`.

The contract's `register` and `applyAccess` add `ctx.tool.transform` (the tools), `ctx.rpc.register` (the Code Mode
entries and RPC), `ctx.agent.transform` (the access rules installed on each agent) and `ctx.agent.list` and
`ctx.agent.get` (the agents those rules reach, for `status`); `ctx.session.get` for a session's rules; and
`ctx.permission.hook`, `ctx.permission.list` and `ctx.permission.reply` for an ask. `ctx.permission.assert` is used by
both, the plugin's own save and the contract's every method. Nothing else is reached, and no private or internal host
module is imported.

## One endpoint, one name

The five endpoints are named once, in `src/provider/elevenlabs.ts`. The server name for an alias comes only from the
contract's `accountName`: `elevenlabs` for `default`, `elevenlabs-<alias>` otherwise. The same name is the permission
prefix OpenCode uses for the vendor's tools.
