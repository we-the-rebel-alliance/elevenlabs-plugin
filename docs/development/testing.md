# Testing

You need Node 24, the version the conformance host and the pack test run.

```sh
npm ci --ignore-scripts
npm run check
```

`npm run check` is the whole gate, in the order CI runs it. `npm run check <stage>` runs one stage. The `bundle`
and `dist` stages are a pair, and each answers one question: `bundle` writes the file, `dist` compares the working tree
with the commit. A source change with no rebuilt and committed bundle fails `dist`; to check one on its own after
editing, run `npm run check bundle && npm run check dist`.

| Step | What it proves |
| --- | --- |
| `npm run lint` | `@biomejs/biome` finds no lint error |
| `npm run typecheck` | the sources and tests typecheck under strict settings |
| `npm run bundle` | `dist/index.js` is bundled from `src/index.ts` with esbuild |
| `npm run check dist` | the working tree's `dist/index.js` matches the committed one, after `bundle`; a stale bundle fails here, not in CI |
| `npm run test` | the unit tests, including the synthetic beta route and screen fixtures |
| `npm run test:host` | the built bundle in the real OpenCode 2.6.7 host |
| `npm run test:pack` | the tarball `npm pack` builds, and that its entry loads in OpenCode 2.6.7 |
| `npm run kit` | `node scripts/check-contract.mjs`: plugin-kit check with the trusted synthetic provider fixture: conformance T0 and T1, the recorded fixture, accounts, status, the forbidden scan and no bundled kit |

`npx plugin-kit docs --check` proves every generated doc section is current, and `mkdocs build --strict` proves the
docs site builds. CI runs both.

## The suites

| Suite | Proves |
| --- | --- |
| `test/unit` | the manifest against the recorded 245-tool list and its allow-by-default class policy for every raw pass-through tool, the class classifier for every billing and high-risk tool, the programmatic synthetic fixture with its independent classification of all 245 raw MCP methods, 14 action commits, 142 raw mutations, exact inputs, effects, state transitions, generation accounting, agent transitions and wrong-answer controls, the outbound, batch and RAG routes, the provider's names and error codes, structural host `Permission.*` denial as a definite `PERMISSION_DENIED` refusal and vendor `Tool.Error` permission text as post-dispatch uncertain no-retry, charged commits running once on stock OpenCode and asking under `ask-changes` with `metadata: { required: true, input }`, every action through the actual RPC door with an isolated durable execution journal on preview, decline, approval and replay, restart replay for a speech media job, an agent update and `save_media` with lost replies and uncertain writes remaining visible without a repeat, `save_media` writing one intended fixture file, dynamic alias removal and `events_list` cursor continuation across aliases, the conversations page and its cursor and snapshot bounds, the agents, voices and knowledge-base snapshots, probe without scope overclaiming, status, accounts, plan binding invalidation on known identity, region, metadata and sign-in changes and matching host-asserted grant revisions when supplied, the fourteen actions and their grant cases through the handlers, the register and `act`, reviewed overwrite delivery and media checks, the synthetic beta route and screen fixtures, the skills loader, NOTICE and the docs site |
| `test/host` | the built bundle in the real OpenCode 2.6.7 host: id, namespace, tools, RPC, status, the access rules and the skills list in an empty project, and the byte-checked packed entry over the programmatic synthetic fixture proving all 14 action pairs, declines, approvals, replay, actual disposable files, generation accounting, agent transitions, dynamic host-local accounts and durable conversation cursors |
| `test/pack` | the tarball `npm pack` builds, its entry loads in OpenCode 2.6.7, and that packed plugin in the real host with local stand-ins refuses an unapproved RPC commit, approves one job and one charge, replays the same plan and agent update after a host restart, and continues an `events_list` cursor without crossing aliases |

## Fixtures

`fixtures/conformance.json` is the plugin's evidence to the conformance kit, recorded for the two synthetic aliases
`work` and `personal` from the deterministic provider in `test/support/`. `test/unit/fixture.test.ts` rebuilds the
fixture and fails on any drift. The synthetic handler calls carry a host-asserted grant revision when exercising that
path, and the route fixture also covers cases where a commit is refused on a mismatched grant revision. `fixtures/beta/routes.json` holds
deterministic positive and negative route cases run against the handlers and simulated provider effects, and
`fixtures/screens/` holds neutral, alternate-brand and wrong-account auth screen cases. A real recording needs two
signed-in aliases:

```sh
npx plugin-kit record --account work
npx plugin-kit record --check
```

Read the diff before committing it: the fixture must carry no credential, no person and no call. When a real account is
used, `plugin-kit record` redacts credentials, emails, phone numbers and home directories.

## Programmatic synthetic fixture

`test/conformance/synthetic-fixture.ts` exports `createFixture(factory = syntheticProviderFixture)` and the trusted default fixture `elevenlabsSyntheticFixture`. The caller can inject a matching public factory so the fixture and `runConformance` share the same trusted identity. Newer-kit `options` and `mcpStatus` controls are opt-in: they are passed to the injected factory only when supplied, authority option keys are refused, and the pinned v0.8.3 factory ignores them. The fixture has no production entry point and `scripts/check-contract.mjs` is unchanged.

The fixture models two synthetic aliases, `work` and `personal`, with independent conversations, agents, voices, knowledge documents, tickets, batches, generation records with session ids, links, takes and synthetic credits, designed and saved voices, test runs, attachments, saved-file download records and real resource collections for every mutating raw MCP tool. It independently classifies all 245 raw MCP methods: 103 read, 74 write, 51 send, 16 delete and 1 export. It supplies exact inputs for all 14 action previews and all 142 mutating raw MCP tools. `expectedEffects` holds the 14 action commits and 142 raw mutations, each with an exact operation, account, target and independently authored before or after state transition, and `expectedResponses` holds the 155 exact probe responses; both are static frozen reference tables in `test/conformance/synthetic-fixture-authored.ts`, not derived from the adapter or its mutators. The factory checks exact own data descriptors and recursively frozen public contents, including dense arrays with no extras, no accessors or symbols, no unexpected `uncertain` field, and only the expected `options` and `mcpStatus` values when a newer kit supplies them. It rejects a wrong plugin, changed state, inputs, options, mcpStatus or accounts, or missing, changed or zeroed expected effects. The adapter validates the server and account pair, the exact tool and nested argument shape, validates read argument shapes and referenced targets before any mutation, preserves caller values, derives the observed target from the call arguments or state, rejects unknowns before any effect, and records one effect only when state changed. `agents_delete_procedure_draft` removes the draft while leaving the procedure, `agents_create_kb_text` stores its text, and `agents_create_deployment` refuses a missing branch. `accounts_add` and `accounts_remove` have exact inputs but no invented provider effect; their host-local storage, server transforms, permission asks and complete sibling identities are checked separately.

`test/unit/synthetic-fixture.test.ts` checks the factory and its negative injected-factory cases, exact frozen descriptors, separate clean and instrumented package copies exposing the actual adapters and MCP declarations, private callback/tool substitution detection, controls, classification, all 155 adapter mutation paths through the registered callbacks with exact independently authored responses and state transitions, full ordered request logs including server/null/extra/body and failures before validation, all 103 effect-free reads against complete independent answers, read and mutation validation negatives, procedure-draft and KB-text semantics, two distinguishable conversation pages, caller-value preservation, generation credits, agent transitions, rejection of wrong aliases, foreign servers, extra arguments and wrong payloads, and negative controls for missing, double, wrong-account, wrong-target, stale and outside-path claims. `test/host/host.test.ts` runs `test/support/fixture-host.ts` over a byte-checked packed entry in the real OpenCode 2.6.7 host. It drives all 14 action pairs through the real RPC door with undeclared input rejection, complete preview output, changes and cost, explicit ask rejection and approval with fresh scoped action/resource checks and zero pre-dispatch work, exact commit outcome, full ordered raw provider requests and responses, expected before and after state, replay with zero second attempts, post-dispatch uncertainty without retry and a spent plan, lifetime fetch interception that fails closed on unexpected or unowned requests and attributes downloads from the verified permission scope, actual disposable media bytes, hashes and full media tree, sequential generation credits and agent readback, durable file-backed account storage with exact registration sets and full listings across reopen after a declined add, an approved add, a declined removal and an approved removal, and full conversation event envelopes with ordered provider attempts, time filtering, unchanged refusal state, terminal cursors resumed after another restart (including a newly added row), and cross-alias, tampered-cursor and swapped-owner refusals.

Pinned contract v0.8.3 limitations are deliberate. The generic `runConformance`, `t1` and `plugin-kit` worker are not invoked here: their mock MCP backend is not bridged to a plugin's own provider tool calls, and the synthetic runtime does not observe local file writes, host-local dynamic account storage or revocation callbacks. The packed host proof covers those paths with real plugin callbacks and local stand-ins. No test calls the real ElevenLabs API, a real model, or spends credits; the fixture credentials are `synthetic-...` values.

## The contract pin

`package.json` pins the contract to `git+https://github.com/we-the-rebel-alliance/plugin-contract.git#v0.8.3`, and
`package-lock.json` resolves it to `cccf84a31421717b335bde9f7d06bf86e5a863ec`. Move the pin to the contract's next
release tag; never follow a branch, and never copy a contract module into this repository.

The lock records the contract's repository over `git+https`, so CI and a person's `npm ci` both reach it without an SSH
key.

## Contributing

[CONTRIBUTING.md](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/blob/master/CONTRIBUTING.md) has the pull
request rules, the manifest-first order for a new capability and the release steps.
