# Contract

This repository holds the OpenCode plugin for ElevenLabs' hosted MCP server and nothing else: the manifest, the
classification of the vendor's 245 tools, six methods of the plugin's own, the fourteen plan and commit rows of the eight
actions, the conversations source and its list snapshot, its skills and the committed bundle. The actions are pairs: a
read preview, then a commit, both listed in `capabilities.actions`. Every action carries a combined `effects` list:
`elevenlabs.media.save` saves a generated file to disk (`local`); the seven own writes over the vendor's live tools are
the three generations (`spend`), the agent and knowledge base writes (`local`) and the ticket comment and batch cancel
(`notify`). The five lines below say where that work ends.

## For

A person who runs an ElevenLabs workspace and works in OpenCode. The plugin brings the vendor's voice and chat agents,
the calls they took, and generated speech, images and video into the session, with one alias and one sign-in per
workspace and any of the five regions.

## Not for

The OpenCode host, the app or the vendor's service. OpenCode runs the host, `app` holds the app that uses the plugin,
ElevenLabs runs its MCP server and API, and `plugin-contract` holds the contract this repository builds on. This
repository holds no host code, no app code and no vendor code.

## Publishes

`v0.0.0-beta.6` is a beta release for OpenCode 2.6.7. An annotated tag `v<version>` on a green commit of `master` starts
`release.yml`. The release carries:

| Artefact | What it is, with its version |
| --- | --- |
| `we-the-rebel-alliance-elevenlabs-plugin-0.0.0-beta.6.tgz` | the npm package at version `0.0.0-beta.6`, with the `capabilities` manifest at version `2` and the OpenCode host `2.6.7` (`tested` empty pending stock binary evidence) |
| `conformance.json` | the plugin-kit conformance report against OpenCode 2.6.7 and `plugin-contract` `v0.0.0-beta.5` |
| `SHA256SUMS` | the SHA-256 digest of each file above |

Nothing is published to npm. A beta tag is immutable and never reused.

## Consumes

- **`plugin-contract` `v0.0.0-beta.5`**, commit `3081bcae078bbaa07cdee097e6dc96427004bce5`, as a devDependency and bundled
  into `dist/index.js` with its own dependencies, so the package has no runtime dependency.
- **`@opencode/plugin` and `@opencode/sdk` `2.6.7`**, pinned as devDependencies. The host supplies `@opencode/plugin`
  at runtime, and the bundle leaves it external.
- **ElevenLabs' hosted MCP server**, at its `global`, `us`, `eu`, `in` and `sg` endpoints. The endpoint is a `v1` API,
  and the seven OAuth scopes are fixed in `src/provider/elevenlabs.ts`; the vendor's server carries no version the
  plugin pins.

## Run by

The OpenCode hosts that install it: a person's OpenCode, which adds the release tag, and the app's OpenCode host in
`app`. `deploy` does not run it.
