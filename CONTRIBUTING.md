# Contributing

## Setup

```sh
git clone https://github.com/we-the-rebel-alliance/elevenlabs-plugin
cd elevenlabs-plugin
npm ci
```

Node 24 is required: the conformance host and pack tests run the real OpenCode 2.6.7 host, which needs it.

## Checks

```sh
npm run check          # every stage, in order, stopping at the first failure
npm run check unit     # one stage
```

Stages: `lint`, `typecheck`, `bundle`, `dist`, `unit`, `host`, `pack`, `kit`. The `bundle` stage rewrites the committed
`dist/index.js`, and `dist` fails when the result differs from the commit, so commit the bundle with any source change.
CI fails the same way when it is stale. `pack` builds and installs the tarball in a temp project; `kit` runs
`node scripts/check-contract.mjs` (the manifest, T0, T1, the fixture, docs and forbidden patterns with the trusted
synthetic provider fixture). CI runs the same stages
through the organisation's reusable plugin workflow on OpenCode 2.6.7, which also builds the site with
`mkdocs build --strict` and runs actionlint. The `host`, `pack`, `docs`, `brand` and `repo-check` stages are its own
jobs, and the required `ci` check needs every job and fails unless each succeeded.
[docs/development/testing.md](docs/development/testing.md) has each suite.

## The manifest

`package.json` `capabilities` is the source of truth. A method, source or action is declared there first; the handlers and
tests follow. `npx plugin-kit docs` writes the generated sections; `npm run check` fails when they drift.

## Fixtures

`fixtures/conformance.json` is recorded from the plugin's own handlers against the deterministic two-account provider in
`test/support/`. `test/unit/fixture.test.ts` rebuilds it and fails when the committed file differs, so a handler change
must update the fixture in the same pull request. A real recording needs two signed-in aliases; `npx plugin-kit record --account <alias>` redacts it and `--check` proves
the committed file is clean. Never commit a real person, call or credential.

## Standards

The repository follows the [plugin standard](https://github.com/we-the-rebel-alliance/plugin-contract/blob/master/docs/reference/plugin-standard.md)
and the [contract](https://github.com/we-the-rebel-alliance/plugin-contract/blob/master/docs/reference/contract.md). A pull
request is reviewed against them, and `npm run check` must be green.

The contract is pinned to its release tag in `package.json`,
`git+https://github.com/we-the-rebel-alliance/plugin-contract.git#v0.0.0-beta.4`, and `package-lock.json` resolves that tag to
commit `df67af905f984eb7d88ec2eae63bedfa25e61bc2`. Move the pin with the contract's releases; never follow a branch.

## Releasing

An annotated tag `v<version>` on a green commit of `master` starts `release.yml`. `v0.0.0-beta.5` is a beta release for
OpenCode 2.6.7.
