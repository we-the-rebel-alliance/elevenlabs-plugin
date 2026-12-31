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
| `test/unit` | the manifest against the recorded 245-tool list and its allow-by-default class policy for every raw pass-through tool, the class classifier for every billing and high-risk tool, the outbound, batch and RAG routes, the provider's names and error codes, structural host `Permission.*` denial as a definite `PERMISSION_DENIED` refusal and vendor `Tool.Error` permission text as post-dispatch uncertain no-retry, charged commits running once on stock OpenCode and asking under `ask-changes` with `metadata: { required: true, input }`, every action through the actual RPC door with an isolated durable execution journal on preview, decline, approval and replay, restart replay for a speech media job, an agent update and `save_media` with lost replies and uncertain writes remaining visible without a repeat, `save_media` writing one intended fixture file, dynamic alias removal and `events_list` cursor continuation across aliases, the conversations page and its cursor and snapshot bounds, the agents, voices and knowledge-base snapshots, probe without scope overclaiming, status, accounts, plan binding invalidation on known identity, region, metadata and sign-in changes and matching host-asserted grant revisions when supplied, the fourteen actions and their grant cases through the handlers, the register and `act`, reviewed overwrite delivery and media checks, the synthetic beta route and screen fixtures, the skills loader, NOTICE and the docs site |
| `test/host` | the built bundle in the real OpenCode 2.6.7 host: id, namespace, tools, RPC, status, the access rules and the skills list in an empty project |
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

## The contract pin

`package.json` pins the contract to `git+https://github.com/we-the-rebel-alliance/plugin-contract.git#v0.8.3`, and
`package-lock.json` resolves it to `cccf84a31421717b335bde9f7d06bf86e5a863ec`. Move the pin to the contract's next
release tag; never follow a branch, and never copy a contract module into this repository.

The lock records the contract's repository over `git+https`, so CI and a person's `npm ci` both reach it without an SSH
key.

## Contributing

[CONTRIBUTING.md](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/blob/master/CONTRIBUTING.md) has the pull
request rules, the manifest-first order for a new capability and the release steps.
