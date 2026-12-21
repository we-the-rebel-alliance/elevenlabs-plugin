# Architecture

The plugin is a thin layer over ElevenLabs' hosted MCP server. OpenCode owns the transport, OAuth, credentials,
permission prompts and tool output limits. The plugin registers one server per account alias, classifies the vendor's
tools for the contract, adds six methods of its own, adds the fourteen plan and commit rows of its eight actions, reads
conversations as an events source, and reports status.

## Layers

| Path | Role |
|---|---|
| `src/index.ts` | The server part: `Plugin.define`, `assertHost`, one `register` call |
| `src/manifest.ts` | The installed `capabilities` manifest and version, read from `package.json` |
| `src/accounts.ts` | The per-alias MCP server registration, and the sign-in watcher that emits `account` and `status` |
| `src/handlers/` | One handler per own method: `status`, `probe`, `events_list`, `plan_save_media`, `save_media`; `actions.ts` holds the seven plan and commit pairs of the other actions; `events.ts` holds the conversation logic and `schemas.ts` the input and output schemas the handlers share |
| `src/provider/elevenlabs.ts` | The vendor client: the five region endpoints, the OAuth scope pin, the owner/status reads, the MCP tool executor each action's plan and commit run through, the media options |
| `src/provider/media.ts`, `src/provider/media/policy.ts` | The signed-link download, the host and size checks, and the private file write |
| `src/skills.ts` | Reads every `skills/*/SKILL.md`, parses its YAML frontmatter and registers it |
| `src/errors.ts` | A provider failure in the contract's `CODE: What happened. Next step: What to do.` form |

`scripts/build.mjs` bundles `src/index.ts` into one self-contained `dist/index.js`, including the `yaml` parser (a
devDependency) and a `createRequire` banner for its CommonJS code. Only `@opencode/plugin` and Node built-ins stay
external. The bundle is committed so a Git tag installs without a build step; run `npm run bundle` after
a source change and commit the result. `tsc` typechecks; vitest runs the tests.

## Setup

1. `assertHost(ctx, manifest)` reads `ctx.app.version`; an untested host is refused with `HOST_UNTESTED` unless
   `allowUntestedHost` is true.
2. `createProvider` validates `mediaRoot` and `maxMediaBytes` and builds the vendor client.
3. `registerFor` registers one vendor MCP server per alias through the contract's `accounts` module. The profile's
   `region` chooses the endpoint; each server carries the seven-scope OAuth pin.
4. `register(ctx, manifest, handlers)` applies the `access` rules through the contract's `access` module, registers one
   tool and one RPC method per own method, builds the bus, and returns the registration.
5. `registerSkills(ctx)` reads every `skills/*/SKILL.md` from the package root, parses its YAML frontmatter (block
   scalars `>`/`|` and their chomping variants keep their real text), checks the name, description and body, and adds
   it through the host transform; its registration is disposed at cleanup.
6. `watchAccounts` subscribes to `integration.updated`, `mcp.status.changed`, `credential.updated` and
   `credential.switched`; a change in an alias's state emits `account`, and a change in the overall state emits `status`.
   `registration.dispose()` and the watcher's stop are the one cleanup.

## What is cached

Nothing. Every `status` reads the host's MCP server list and the alias's active credential; every `events_list` reads
ElevenLabs through the host's tool executors. The cursor is the app's, not the plugin's.

## OpenCode APIs

Only the public `@opencode/plugin` 2.6.4 context, and only the calls this plugin needs. Two groups: the calls its own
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
