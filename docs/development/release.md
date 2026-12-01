# Release

Releases are tags, not npm packages. A consumer pins the tag:

```sh
opencode plugin add github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.1
```

## Cutting a release

A release is prepared in one pull request, `chore(release): prepare vX.Y.Z`, with:

- the version in `package.json` and `package-lock.json`;
- the `CHANGELOG.md` section;
- `npx plugin-kit docs` if the manifest changed.

After the pull request merges, the owner runs the kit's release from `master`:

```sh
npx plugin-kit release 0.0.1
```

The kit runs the checks, refuses a version outside the `0.0` line, and cuts the annotated tag locally; the owner pushes
it. The release workflow then:

1. checks that the tag names the package's version;
2. runs `npm run check`;
3. writes the conformance report and packs the tarball;
4. creates the GitHub Release with the tarball, `conformance.json` and `SHA256SUMS`.

Only the owner decides a release; an agent never pushes a tag on its own.

## The version line

While the plugin is `0.x`, a minor release may break. Only the latest release is supported, and the
[security policy](../guides/security.md) says so.
