# Release

Releases are tags, not npm packages. `v0.0.0-beta.1` is a beta release for OpenCode 2.6.7:

```sh
opencode plugin add github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.0-beta.1
```

## Making a release

- Update the version in `package.json` and `package-lock.json` and the `CHANGELOG.md` section.
- Run `npx plugin-kit docs` if the manifest changed, rebuild the committed `dist/index.js`, and run the repository
  checks.
- Push an annotated tag `v<version>` on a green commit of `master` to start `release.yml`.

Beta tags are immutable and never reused. `sha256sum -c SHA256SUMS` must pass in the folder a person downloads a Release
into.

## The version line

While the plugin is `0.x`, a minor release may break. Only the latest release is supported, and the
[security policy](../guides/security.md) says so.
