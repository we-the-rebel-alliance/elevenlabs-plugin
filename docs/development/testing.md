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
| `npm run test` | the unit tests |
| `npm run test:host` | the built bundle in the real OpenCode 2.6.4 host |
| `npm run test:pack` | the tarball `npm pack` builds, and that its entry loads |
| `npm run kit` | `plugin-kit check`: conformance T0 and T1, the recorded fixture, accounts, status, the forbidden scan and no bundled kit |

`npx plugin-kit docs --check` proves every generated doc section is current, and `mkdocs build --strict` proves the
docs site builds. CI runs both.

## The suites

| Suite | Proves |
| --- | --- |
| `test/unit` | the manifest against the recorded 245-tool list, the provider's names and error codes, the conversations page and its cursor, probe, status, accounts, the eight actions and their grant cases through the handlers, the register and `act`, the media checks, the skills loader, NOTICE and the docs site |
| `test/host` | the built bundle in the real OpenCode 2.6.4 host: id, namespace, tools, RPC, status, the access rules and the skills list in an empty project |
| `test/pack` | the tarball `npm pack` builds, and that its entry loads |

## Fixtures

`fixtures/conformance.json` is the plugin's evidence to the conformance kit, recorded for the two synthetic aliases
`work` and `personal` from the deterministic provider in `test/support/`. `test/unit/fixture.test.ts` rebuilds the
fixture and fails on any drift. A real recording needs two signed-in aliases:

```sh
npx plugin-kit record --account work
npx plugin-kit record --check
```

Read the diff before committing it: the fixture must carry no credential, no person and no call. When a real account is
used, `plugin-kit record` redacts credentials, emails, phone numbers and home directories.

## The contract pin

`package.json` pins the contract to `git+https://github.com/we-the-rebel-alliance/plugin-contract.git#v0.0.0-beta`, and
`package-lock.json` resolves it to `06404083bb6a9f201e05c95410afefcbee0ca570`. Move the pin to the contract's next
release tag; never follow a branch, and never copy a contract module into this repository.

The lock records the contract's repository over `git+https`, so CI and a person's `npm ci` both reach it without an SSH
key.

## Contributing

[CONTRIBUTING.md](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/blob/master/CONTRIBUTING.md) has the pull
request rules, the manifest-first order for a new capability and the release steps.
