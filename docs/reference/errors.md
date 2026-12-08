# Errors

Every failure reads `CODE: What happened. Next step: What to do.` The code is stable, so a script can branch on it; the
next step says what a person can do now.

The full table of codes is generated from the contract into the
[README](https://github.com/we-the-rebel-alliance/elevenlabs-plugin#errors), one line for each.

## The common ones

- **`NEEDS_SIGN_IN`**: the alias's MCP server has no sign-in. Run `/connect` and choose that server (`elevenlabs`,
  `elevenlabs-work`, ...), then call again.
- **`ACCOUNT_REQUIRED`**: more than one alias is configured and the call named none. Pass `account`; the refusal's next
  step lists the aliases. `ACCOUNT_UNKNOWN` means the alias is not one `options.accounts` declares.
- **`PERMISSION_DENIED`**: the `access` level or a per-tool rule refused the call. Ask the person to allow it; do not
  work around the rule.
- **`CURSOR_INVALID`**: a cursor belongs to the account and source that issued it. Pass it with the same `account`, or
  start again with `since`. `CURSOR_EXPIRED` means the provider no longer keeps that history; start again and render the
  gap.
- **`TOO_LARGE`**: the answer is larger than the source's `maxBytes`, or a file is larger than `maxMediaBytes`. Ask for
  a smaller window, fewer items, or raise the option if the file is meant to be kept.
- **`INPUT_INVALID`**: the input does not match the method's schema. A model calling `events_list` with `list` is the
  common case: a list snapshot is an app's read, through RPC.
- **`RATE_LIMITED`**: ElevenLabs asked the plugin to slow down. Wait a short while, do not retry in a loop.
- **`HOST_UNTESTED`**: OpenCode is outside the plugin's supported range (`>=2.4.1 <2.5.0`). Pin a release that supports
  the host, or set `allowUntestedHost` when you mean to try one that is not tested.
- **`OPTIONS_INVALID`**: an option's value does not match its schema. `mediaRoot` must be a non-empty path, and
  `maxMediaBytes` a whole number of at least 1024.
- **`UNAVAILABLE`**: the provider could not be reached, or its answer was not the shape ElevenLabs promises. A missing
  answer is unknown, never zero. Try again, then read `status` and follow its next step.
- **An alias that stays in error**: its MCP server is missing, disabled or failed. Check `options.accounts`, then reload
  the plugin; `tools.elevenlabs.status()` names the state and the next step.

## The skill loader

The plugin uses the contract's `SCHEMA_VIOLATION` code for a bundled `skills/<id>/SKILL.md` whose frontmatter is not
valid YAML, or has no name or description, or an empty body. Setup fails with the file's path and a next step. The
frontmatter is parsed as YAML, so `>` and `|` block-scalar descriptions register their text, not the marker.
