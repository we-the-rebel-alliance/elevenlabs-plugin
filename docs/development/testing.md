# Testing

You need Node 24, the version the conformance host and the pack test run.

```sh
npm ci --ignore-scripts
npm run check
```

`npm run check` is the whole gate, in the order CI runs it. `npm run check <stage>` runs one stage.

| Step | What it proves |
| --- | --- |
| `npm run lint` | `@biomejs/biome` finds no lint error |
| `npm run typecheck` | the sources and tests typecheck under strict settings |
| `npm run bundle` | `dist/index.js` is bundled from `src/index.ts` with esbuild, and the committed file must match (`git diff --exit-code dist/`) |
| `npm run test` | the unit tests |
| `npm run test:host` | the built bundle in the real OpenCode 2.4.1 host |
| `npm run test:pack` | the tarball `npm pack` builds, and that its entry loads |
| `npm run kit` | `plugin-kit check`: conformance T0 and T1, the recorded fixture, accounts, status, the forbidden scan and no bundled kit |

`npx plugin-kit docs --check` proves every generated doc section is current, and `mkdocs build --strict` proves the
docs site builds. CI runs both.

## The suites

| Suite | Proves |
| --- | --- |
| `test/unit` | the manifest against the recorded 245-tool list, the provider's names and error codes, the conversations page and its cursor, probe, status, accounts, the media checks, the skills loader, NOTICE and the docs site |
| `test/host` | the built bundle in the real OpenCode 2.4.1 host: id, namespace, tools, RPC, status, the access rules and the skills list in an empty project |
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

`package.json` pins the contract to `github:we-the-rebel-alliance/plugin-contract#v0.0.0`, and `package-lock.json`
resolves it to `f7f0e011f6c036766e721ead9d4d902587e04c44`. Move the pin to the contract's next release tag; never follow
a branch, and never copy a contract module into this repository.

The lock records the contract's repository over `git+ssh`, as npm writes a GitHub dependency. CI rewrites that URL to
HTTPS because a runner has no SSH key; do the same locally if `npm ci` cannot reach GitHub.

## Contributing

[CONTRIBUTING.md](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/blob/master/CONTRIBUTING.md) has the pull
request rules, the manifest-first order for a new capability and the release steps.
