# CI

Every check runs on the organisation's own runners: the `boxd-public` scale set for this public repository. No job uses
a GitHub-hosted runner, and every action is pinned by commit.

## The required check

`ci` is the one required check, and it is an aggregate: it runs even when a job it needs failed or was cancelled, and
fails unless every one of them succeeded, so a skipped job can never pass the required check.

| Job | Runs |
| --- | --- |
| `plugin` | the organisation's reusable plugin CI, called from `master` with `opencode-version: "2.6.7"`: lint, typecheck, a rebuild that must leave `dist/index.js` unchanged, the unit tests, `plugin-kit check`, the generated-docs check, the docs site, actionlint and the OpenCode 2.6.7 install smoke test |
| `host` | the host suite against the real OpenCode 2.6.7 host |
| `pack` | the pack test: build and install the tarball in a temporary project |
| `docs` | `mkdocs build --strict`, then the typeface proof: the built site carries the four OpenMono faces and the two Inter faces, each with its licence, sets code in OpenMono and text in Inter, and asks no font host |
| `brand` | `scripts/brand-check.mjs`: no product brand in a tracked path or text, proved by its own `--self-test` |
| `repo-check` | the organisation's reusable repository check v2, pinned to one reviewed commit with `scripts_ref` and the site asset and llms checks enabled, run as `kind: plugin`: the README managed header, the `AGENTS.md` baseline, the house style, the workflow pins and the docs faces |
| `ci` | the aggregate: fails unless `plugin`, `host`, `pack`, `docs`, `brand` and `repo-check` all succeeded |

The gate is the same one a person runs locally with `npm ci --ignore-scripts && npm run check`; see
[Testing](testing.md).

## The other workflows

- `release` runs on a tag `v*` and calls the organisation's reusable plugin release workflow, pinned to one reviewed
  commit. An annotated tag `v<version>` on a green commit of `master` starts `release.yml`. See
  [Release](release.md).
- `docs` runs on a push to `master` and builds the site strictly, then publishes it to GitHub Pages through the pinned
  `actions/deploy-pages` action. The deploy job carries the condition, so a manual run from another branch builds and
  stops.

## Pull requests

A pull request from a fork waits for approval before its jobs run. CI checks `master` and every pull request; it never
pushes to a branch.
