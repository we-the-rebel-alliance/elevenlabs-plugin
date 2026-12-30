# ElevenLabs plugin for OpenCode

ElevenLabs' hosted MCP server as an OpenCode plugin: voice and chat agents, the calls they took, and generated speech,
images and video on Flows. It is for a person who runs an ElevenLabs workspace and works in OpenCode: ask an agent to
find an agent, read what a caller said, or make a voice clip without leaving the session. Permissions are allow-by-default
under `options.access: "all"`; `ask-changes` asks before every mutating call and `read-only` denies every mutating call.
On stock OpenCode, the fourteen preview-then-commit actions work through the contract's permission gate and
plugin-local journal; charged previews carry the contract's unknown-price cost in credits, and under `ask-changes`
commits ask freshly with required metadata and no saved answer.

Accounts are the vendor's own: one ElevenLabs MCP server per alias, each with its own OAuth sign-in and its own region.
Several workspaces can be signed in at once, and each stays apart.

Unofficial; not affiliated with ElevenLabs. ElevenLabs is a trademark of Eleven Labs Inc.; this unofficial plugin is not
endorsed by them.

## Where to start

- [Installation](getting-started/installation.md): add the plugin, sign in, and check the sign-in.
- [Quickstart](getting-started/quickstart.md): the first question, two accounts and the access levels.
- [Accounts](accounts.md): one ElevenLabs MCP server per alias, and the five regions.
- [Configuration](configuration.md): every option and a full example.
- [Contract](reference/contract.md): what this repository is for, publishes, consumes and who runs it.
- [Capabilities](capabilities.md): the methods, the five sources, the fourteen actions and the 245 pass-through tools.
- [Security](guides/security.md): what leaves the machine and what the plugin never does.
