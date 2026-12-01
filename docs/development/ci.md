# CI

Every check runs on the organisation's own runners: the `boxd-public` scale set for this public repository. No job uses
a GitHub-hosted runner, and every action is pinned by commit.

## The required check

`ci` is the one required check, and it is an aggregate: it runs even when a job it needs failed or was cancelled, and
fails unless every one of them succeeded, so a skipped job can never pass the required check.

| Job | Runs |
| --- | --- |
| `check` | the whole gate: lint, typecheck, bundle, the committed-dist freshness check, tests, conformance and the pack check |
| `docs` | `mkdocs build --strict` with the pinned requirements in `docs/requirements.txt` |
| `ci` | the aggregate: fails unless `check` and `docs` both succeeded |

The gate is the same one a person runs locally with `npm ci --ignore-scripts && npm run check`; see
[Testing](testing.md).

## The other workflows

- `release` runs on a tag `v*`. It checks that the tag names `package.json`'s version, runs the gate, packs the tarball
  with the conformance report and `SHA256SUMS`, checks the files against the sums, and creates the GitHub Release. Each
  sum names its file by bare name, so the check also passes in a folder a person downloads. See [Release](release.md).
- `docs` runs on a push to `master`. It builds the site strictly and publishes it to GitHub Pages. The deploy job carries
  the condition, so a manual run from another branch builds and stops.

## Pull requests

A pull request from a fork waits for approval before its jobs run. CI checks `master` and every pull request; it never
pushes to a branch.
