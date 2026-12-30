# Errors

Every failure reads `CODE: What happened. Next step: What to do.` The code is stable, so a script can branch on it; the
next step says what a person can do now.

The full table of codes is generated from the contract into the
[README](https://github.com/we-the-rebel-alliance/elevenlabs-plugin#errors), one line for each.

## The common ones

- **`NEEDS_SIGN_IN`**: the alias's MCP server has no sign-in, or ElevenLabs rejected the sign-in (such as HTTP `401`,
  `unauthorized`, `unauthenticated`, or `invalid_token`). Open `/mcps`, choose that server (`elevenlabs`,
  `elevenlabs-work`, ...) and sign in, or run `opencode mcp auth <server>`, then call again.
- **`ACCOUNT_REQUIRED`**: more than one alias is configured and the call named none. Pass `account`; the refusal's next
  step lists the aliases. `ACCOUNT_UNKNOWN` means the alias is not one `options.accounts` declares. A preview binds to
  the current identity or explicit unauthenticated state, and a plan invalidated by a later sign-in reports
  `ACCOUNT_MISMATCH`.
- **`PERMISSION_DENIED`**: the `access` level, a denied raw write, a per-tool rule or an explicit user `deny` rule
  refused the call, or the person declined the ask, or the host threw a structural `Permission.*` refusal before
  dispatch. Tell the
  person it was not done; do not ask again or work around the rule. A vendor `Tool.Error` whose text says permission
  denied is a post-dispatch failure, reported as uncertain `UNAVAILABLE`, never as this code.
- **`ACCOUNT_MISMATCH`**: a cursor or plan belongs to another account, region, credential identity or sign-in
  generation, or a host-asserted grant revision is malformed or differs from the preview. On stock OpenCode, which
  asserts no grant revision, own commits run under allow-by-default, ask under `ask-changes` and are denied at
  `read-only`; when a host asserts grants, a commit is missing or given a different host-asserted grant id or revision
  and refuses this way before any effect. Read the current identity, then start
  again or plan the change again with the current account and any grant revision.
- **`CURSOR_INVALID`**: a cursor belongs to the account and source that issued it. Pass it with the same `account`, or
  start again with `since`. `CURSOR_EXPIRED` means the provider no longer keeps that history; start again and render the
  gap.
- **`TOO_LARGE`**: the answer is larger than the source's `maxBytes`, or a file is larger than `maxMediaBytes`. Ask for
  a smaller window, fewer items, or raise the option if the file is meant to be kept.
- **`INPUT_INVALID`**: the input does not match the method's schema. A model calling `events_list` with `list` is the
  common case: a list snapshot is an app's read, through RPC.
- **`RATE_LIMITED`**: ElevenLabs asked the plugin to slow down. Wait a short while, do not retry in a loop.
- **`HOST_UNTESTED`**: OpenCode is not `2.6.7`, the supported beta host. Another version is not refused: the plugin
  starts and `status` reports it as untested; only a missing host function refuses (naming it). `allowUntestedHost` is
  accepted and has no effect.
- **`OPTIONS_INVALID`**: an option's value does not match its schema. `mediaRoot` must be a non-empty path, and
  `maxMediaBytes` a whole number of at least 1024.
- **`UNAVAILABLE`**: the provider could not be reached, or its answer was not the shape ElevenLabs promises. A commit
  that fails or misses confirmation after dispatch is an unknown outcome: the plan is spent and the call is never
  retried automatically; check ElevenLabs before a new plan. A genuine structural host `Permission.*` refusal proven
  before dispatch made no effect; a vendor `Tool.Error` whose text says permission denied is uncertain and never
  retried. For a read, a missing answer is unknown, never zero; read `status` and follow its next step.
- **`GRANT_INVALID`**: an action grant did not verify, was already spent, or the plugin has no grant verifier. The
  plugin wires a verifier only when the host publishes an action key, so an RPC grant token fails this way otherwise.
- **An alias that stays in error**: its MCP server is missing, disabled or failed. Check `options.accounts`, then reload
  the plugin; `tools.elevenlabs.status()` names the state and the next step.

## The skill loader

The plugin uses the contract's `SCHEMA_VIOLATION` code for a bundled `skills/<id>/SKILL.md` whose frontmatter is not
valid YAML, or has no name or description, or an empty body. Setup fails with the file's path and a next step. The
frontmatter is parsed as YAML, so `>` and `|` block-scalar descriptions register their text, not the marker.
