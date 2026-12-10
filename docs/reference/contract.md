# Contract

This repository holds the OpenCode plugin for ElevenLabs' hosted MCP server and nothing else: the manifest, the
classification of the vendor's 245 tools, five methods of the plugin's own, the media save action, the conversations
source and its list snapshot, its skills and the committed bundle. `plan_save_media` and `save_media` are one action:
the read preview, then the export commit, both listed in `capabilities.actions`. The five lines below say where that work ends.

## For

A person who runs an ElevenLabs workspace and works in OpenCode. The plugin brings the vendor's voice and chat agents,
the calls they took, and generated speech, images and video into the session, with one alias and one sign-in per
workspace and any of the five regions.

## Not for

The OpenCode host, the app that uses the plugin, or the vendor's service. OpenCode runs the host, the app holds the
experience that uses the plugin, ElevenLabs runs its MCP server and API, and `plugin-contract` holds the contract this
repository builds on. This repository holds no host code, no app code and no vendor code.

## Publishes

A tag `v0.0.9` creates a GitHub Release, not an npm package. The release carries:

| Artefact | What it is, with its version |
| --- | --- |
| `we-the-rebel-alliance-elevenlabs-plugin-0.0.9.tgz` | the npm package at version `0.0.9`, with the `capabilities` manifest at schema version `1` and the OpenCode host range `>=2.4.1 <2.5.0` |
| `conformance.json` | the plugin-kit conformance report against OpenCode 2.4.5 and `plugin-contract` `v0.4.3` |
| `SHA256SUMS` | the SHA-256 digest of each file above |

Nothing is published to npm. The tag is the release a consumer installs.

## Consumes

- **`plugin-contract` `v0.4.3`**, commit `a1c2ddc6f4337d061285081cb70a884ce8891f90`, as a devDependency and bundled
  into `dist/index.js` with its own dependencies, so the package has no runtime dependency.
- **`@opencode/plugin` and `@opencode/sdk` `2.4.5`**, pinned as devDependencies. The host supplies `@opencode/plugin`
  at runtime, and the bundle leaves it external.
- **ElevenLabs' hosted MCP server**, at its `global`, `us`, `eu`, `in` and `sg` endpoints. The endpoint is a `v1` API,
  and the seven OAuth scopes are fixed in `src/provider/elevenlabs.ts`; the vendor's server carries no version the
  plugin pins.

## Run by

The OpenCode hosts that install it: a person's OpenCode, which adds the release tag, and a host that pins a release
tag, such as a managed host. `deploy` does not run it.
