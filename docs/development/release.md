# Release

Releases are tags, not npm packages. A consumer pins the tag:

```sh
opencode plugin add github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.12
```

## Cutting a release

A release is prepared in one pull request, `chore(release): prepare vX.Y.Z`, with:

- the version in `package.json` and `package-lock.json`;
- the `CHANGELOG.md` section;
- `npx plugin-kit docs` if the manifest changed.

After the pull request merges, the owner runs the kit's release from `master`:

```sh
npx plugin-kit release 0.0.12
```

The kit runs the checks, refuses a version outside the `0.0` line, and cuts the annotated tag locally; the owner pushes
it. A tag goes on a commit whose `ci` passed. The release workflow then calls the organisation's reusable plugin
release workflow, pinned to one reviewed commit of `we-the-rebel-alliance/.github`, which:

1. checks that the tag is on `master` and names the package's version;
2. writes the conformance report from the committed `dist/` and packs the tarball;
3. writes `SHA256SUMS` with bare filenames and checks the files against the sums;
4. creates a non-draft GitHub Release with the tarball, `conformance.json` and `SHA256SUMS`.

`sha256sum -c SHA256SUMS` therefore passes in the folder a person downloads the Release into.

Only the owner decides a release; an agent never pushes a tag on its own.

## The version line

While the plugin is `0.x`, a minor release may break. Only the latest release is supported, and the
[security policy](../guides/security.md) says so.
