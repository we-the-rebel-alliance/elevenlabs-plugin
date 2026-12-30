# ElevenLabs plugin for OpenCode

<!-- header:start -->
<!-- header:meta {"title":"ElevenLabs","tagline_1":"ElevenLabs voice and media in OpenCode.","tagline_2":"Voice agents, speech, images, video and transcripts.","strip":"plugin-contract \u00b7 MCP \u00b7 OpenMono docs","licence":"MIT","lang":"TypeScript","has_release":true} -->

<div align="center">

[![ci](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-mkdocs%20material-blue.svg)](https://we-the-rebel-alliance.github.io/elevenlabs-plugin/)
[![release](https://img.shields.io/github/v/release/we-the-rebel-alliance/elevenlabs-plugin?include_prereleases&label=release&logo=github)](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/releases)
[![licence](https://img.shields.io/badge/licence-MIT-yellow.svg)](LICENSE)
[![runtime](https://img.shields.io/badge/runtime-TypeScript-orange.svg)](#development)

</div>

```text
 _____ _                      _          _
| ____| | _____   _____ _ __ | |    __ _| |__  ___
|  _| | |/ _ \ \ / / _ \ '_ \| |   / _` | '_ \/ __|
| |___| |  __/\ V /  __/ | | | |__| (_| | |_) \__ \
|_____|_|\___| \_/ \___|_| |_|_____\__,_|_.__/|___/

   ElevenLabs voice and media in OpenCode.
   Voice agents, speech, images, video and transcripts.
```

<div align="center">

**ElevenLabs voice and media in OpenCode. Voice agents, speech, images, video and transcripts.**
plugin-contract · MCP · OpenMono docs

[Docs](https://we-the-rebel-alliance.github.io/elevenlabs-plugin/) · [Quickstart](#30-second-start) · [Contract](docs/reference/contract.md) · [Development](#development) · [Security](https://github.com/we-the-rebel-alliance/elevenlabs-plugin/security/policy)

</div>

<!-- header:end -->

ElevenLabs' hosted MCP server as an OpenCode plugin: voice and chat agents, the calls they took, and generated speech,
images and video on Flows. It is for a person who runs an ElevenLabs workspace and works in OpenCode: ask an agent to
find an agent, read what a caller said, or make a voice clip without leaving the session. Several workspaces can be
signed in at once, one per alias, each with its own sign-in and its own region. Permissions are allow-by-default under
`options.access: "all"`: every non-denied method and pass-through tool runs unless a user OpenCode rule, an operator
policy, `effect: "deny"` or a narrower access level stops it. `ask-changes` asks before every mutating call and
`read-only` denies every mutating call. On stock OpenCode, `status`, `accounts_list`, `probe`, `events_list`, the
catalogue snapshots, the fourteen `plan_*` previews and all fourteen commits work through the contract's
permission gate and plugin-local journal; under `ask-changes` a commit asks freshly with
`metadata: { required: true, input }` and no saved answer. Each charged generation preview carries the contract's
unknown-price shape `{ kind: "unknown", unit: "credits", note }` and never a zero-dollar placeholder. The raw-write
permission hook still wraps the action-backed raw tools and checks a commit's fresh inner call id without a second
question.

## What it does

- Find and read the voice and chat agents in a workspace, with protected preview-then-commit actions for creating and
  updating an agent, attaching knowledge and running agent tests.
- Read what callers said: the transcript, summary, score and feedback of the calls the agents took.
- Read the workspace catalogues: agents, voices and knowledge-base documents as bounded free snapshots.
- Make speech, images and video on Flows through protected actions, edit images, transcribe audio, design and save
  voices, and read models, guides and flow runs.
- Follow the calls a workspace took as a cursor-based feed, metadata only, for an automation to collect.
- Save a generated file to disk from its signed link, so the bytes never enter the conversation.
- Keep several workspaces apart, one alias and one sign-in each, in any of the five regions.

## Contract

- **For:** a person who runs an ElevenLabs workspace and works in OpenCode: the vendor's voice and chat agents, the calls
  they took, and generated speech, images and video, with one alias and one sign-in per workspace.
- **Not for:** the OpenCode host, the app or the vendor's service. OpenCode runs the host, `app` holds the app that uses
  the plugin, ElevenLabs runs its MCP server, and `plugin-contract` holds the plugin contract this repository builds on.
- **Publishes:** `v0.0.16` is a release for OpenCode 2.6.7. Its bundle is `dist/index.js`; the package version is
  `0.0.16`, the `capabilities` manifest is version `2`, and `tested` stays empty pending stock binary evidence.
  Nothing is published to npm.
- **Consumes:** `plugin-contract` at `v0.8.3`, pinned by tag in `package.json` and bundled into `dist/index.js`;
  `@opencode/plugin` and `@opencode/sdk` from the host and devDependencies; and ElevenLabs' hosted MCP server at its
  five region endpoints, on a `v1` API whose seven OAuth scopes are fixed in `src/provider/elevenlabs.ts`.
- **Run by:** the OpenCode hosts that install it: a person's OpenCode, and the app's OpenCode host in `app`. `deploy`
  does not run it.

### Connection display

Hosts can load `./package.json` and `./presentation.v1.json` from the installed package without starting the plugin.
Use `./icon.svg`, `./icon-128.png` or `./icon-256.png` for the plugin. Supply your own product name, logo and theme through
[the presentation API](https://github.com/we-the-rebel-alliance/plugin-contract/blob/v0.8.3/docs/reference/presentation.md).
The host chooses an available account method and verifies the selected account after approval.
Show only the scopes the current connection requests, then the scopes the provider actually grants.

## Highlights

- **ElevenLabs' own tools, unchanged.** All 245 tools of the hosted server are passed through and classified one by
  one: reads, writes, sends, deletes and one export.
- **Fourteen preview-then-commit actions.** Every action has a title, description, input titles, a reversibility flag
  and a combined `effects` list. A preview binds its plan to the alias, region, active credential identity (or explicit
  unauthenticated state), local sign-in state and, when a host asserts one, the grant revision; it writes nothing, calls
  no provider tool and charges nothing. The three generations plus transcription, image editing, voice design and agent
  test runs are `spend` actions whose previews do not call `estimate_only` (that vendor path can create a flow and a
  node), and their `cost` is the contract's unknown-price shape in credits, never a zero-dollar amount; the agent,
  knowledge base and voice-save writes are `local`, and the ticket comment and batch cancel reach people (`notify`).
  Every own commit is a single-use plan that takes only the `planId`, verifies the account binding and any
  host-asserted grant revision, then runs one declared tool once through the raw-write guard's fresh inner call id.
  Permissions are allow-by-default under `all`; under `ask-changes` a commit asks freshly with
  `metadata: { required: true, input }` and no saved answer, and `read-only` denies it. On stock OpenCode, which asserts
  no grant revision, the account binding alone decides. When a host asserts grants, the stored and current grant lists
  must match exactly or the commit fails closed. A known credential, account or region change also refuses an old plan;
  unchanged connection metadata does not prove a credential unchanged across a same-subject OAuth refresh. A commit that
  fails or is unclear after dispatch is uncertain: its plan is spent and it is never repeated automatically. Only a
  genuine structural host `Permission.*` denial before dispatch is a definite no-effect refusal; a vendor `Tool.Error`
  whose text says permission denied is uncertain.
- **Protected writes.** Every pass-through tool is classified by class. Under `all` every non-denied method runs without
  a forced prompt; `ask-changes` asks before every mutating call and `read-only` denies every mutating call. A user
  OpenCode rule (`ask` or `deny`) always applies. The raw-write permission hook wraps action-backed raw tools and checks
  a commit's inner call id, while `classifyMcpCall` supplies the true class for the nineteen billing tools and high-risk
  writes, including `creative_edit_image`, `creative_design_voice`, `creative_execute_sandbox`,
  `creative_generate_in_flow`, `creative_run_flow_nodes`, `creative_transcribe_audio`,
  `creative_create_brand_kit_from_website`, `agents_outbound_call`, `agents_submit_batch_call`,
  `agents_retry_batch_call`, `agents_run_tests`, `agents_run_attached_tests`, `agents_generate`,
  `agents_generate_test_from_conversation`, `agents_compute_kb_rag_index`, `agents_query_knowledge_base_rag`,
  `agents_create_code_tool`, `agents_create_mcp_server`, `agents_create_secret`, `agents_create_kb_url` and
  `agents_create_kb_crawl`.
- **Five free sources.** `elevenlabs.conversations` (metadata-only events) and `elevenlabs.conversations.list` (a list
  snapshot), plus bounded catalogue snapshots: `elevenlabs.agents` (table), `elevenlabs.voices` (table) and
  `elevenlabs.knowledge-base` (list).
- **A metadata-only conversations feed, and free catalogue snapshots.** No caller, transcript, summary, score or
  feedback, so an automation can hold the feed without holding a person's words; the catalogue snapshots read agents,
  voices and knowledge-base documents as bounded tables or lists.
- **One account per alias.** `elevenlabs` for the default, `elevenlabs-<alias>` for the others, each signed in through
  `/mcps` and each free to sit in a different region.
- **One ceiling for everything.** `all`, `ask-changes` or `read-only` covers the plugin's methods and the pass-through
  tools: `all` allows non-denied methods by default, `ask-changes` asks before every mutating call, `read-only` denies
  every mutating call, and a user OpenCode rule or `effect: "deny"` always applies.
- **Scopes are not guessed.** `probe` and `status` report the alias owner and sign-in state only; the host connection
  screen shows the requested and granted scopes.
- **No runtime dependencies.** The built entry is committed, so a Git tag installs without a build step.
- **Provider text is data.** Every answer is marked `trust: "untrusted"`, and a title never chooses the next tool.
- **The contract's error shape.** Every failure reads `CODE: What happened. Next step: What to do.`

## 30-second start

```sh
# install the plugin, then open OpenCode, open /mcps, choose elevenlabs and sign in
opencode plugin add github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.16
opencode

# ask: "Which of my agents spoke to callers this week, and what did they ask about?"
```

In an app that has no `/mcps`, open its list of MCP servers in the settings and sign in there. An installation without a connected account
still has `status`, `accounts_list` and the preview methods; a preview made without a credential binds its plan to that
unauthenticated state and is invalidated when an account signs in. The host owns the sign-in screen and shows the
requested and granted scopes.

## Documentation

- **Getting started**: [installation](docs/getting-started/installation.md),
  [quickstart](docs/getting-started/quickstart.md), [accounts](docs/accounts.md),
  [configuration](docs/configuration.md).
- **Guides**: [conversations](docs/guides/conversations.md), [automations](docs/automations.md),
  [generated media](docs/guides/media.md), [spending](docs/guides/spending.md),
  [security](docs/guides/security.md).
- **Reference**: [contract](docs/reference/contract.md), [capabilities](docs/capabilities.md),
  [errors](docs/reference/errors.md).
- **Development**: [architecture](docs/development/architecture.md),
  [testing](docs/development/testing.md), [CI](docs/development/ci.md),
  [release](docs/development/release.md).

## Capabilities

<!-- generated:capabilities -->
### Methods

| Method | Class | Accounts | Operations |
|---|---|---|---|
| `mcp:account_get_usage` | read | none | `account_get_usage` |
| `mcp:agents_add_pronunciation_dictionary_rules` | write | none | `agents_add_pronunciation_dictionary_rules` |
| `mcp:agents_add_triage_ticket_comment` | send | none | `agents_add_triage_ticket_comment` |
| `mcp:agents_add_triage_ticket_turn_comment` | send | none | `agents_add_triage_ticket_turn_comment` |
| `mcp:agents_add_workflow_node` | write | none | `agents_add_workflow_node` |
| `mcp:agents_append_to_string_field` | send | none | `agents_append_to_string_field` |
| `mcp:agents_attach_kb_document` | write | none | `agents_attach_kb_document` |
| `mcp:agents_attach_test` | write | none | `agents_attach_test` |
| `mcp:agents_attach_tool` | write | none | `agents_attach_tool` |
| `mcp:agents_bulk_delete_knowledge_base` | delete | none | `agents_bulk_delete_knowledge_base` |
| `mcp:agents_bulk_move_knowledge_base` | write | none | `agents_bulk_move_knowledge_base` |
| `mcp:agents_calculate_llm_usage` | read | none | `agents_calculate_llm_usage` |
| `mcp:agents_cancel_batch_call` | write | none | `agents_cancel_batch_call` |
| `mcp:agents_comment_on_merge_proposal` | send | none | `agents_comment_on_merge_proposal` |
| `mcp:agents_compute_kb_rag_index` | write | none | `agents_compute_kb_rag_index` |
| `mcp:agents_connect_workflow_nodes` | write | none | `agents_connect_workflow_nodes` |
| `mcp:agents_count_conversations` | read | none | `agents_count_conversations` |
| `mcp:agents_create` | write | none | `agents_create` |
| `mcp:agents_create_branch` | write | none | `agents_create_branch` |
| `mcp:agents_create_code_tool` | write | none | `agents_create_code_tool` |
| `mcp:agents_create_deployment` | send | none | `agents_create_deployment` |
| `mcp:agents_create_draft` | write | none | `agents_create_draft` |
| `mcp:agents_create_kb_crawl` | write | none | `agents_create_kb_crawl` |
| `mcp:agents_create_kb_folder` | write | none | `agents_create_kb_folder` |
| `mcp:agents_create_kb_text` | write | none | `agents_create_kb_text` |
| `mcp:agents_create_kb_url` | write | none | `agents_create_kb_url` |
| `mcp:agents_create_manual_triage_ticket` | write | none | `agents_create_manual_triage_ticket` |
| `mcp:agents_create_mcp_server` | write | none | `agents_create_mcp_server` |
| `mcp:agents_create_merge_proposal` | send | none | `agents_create_merge_proposal` |
| `mcp:agents_create_phone_number` | send | none | `agents_create_phone_number` |
| `mcp:agents_create_procedure` | write | none | `agents_create_procedure` |
| `mcp:agents_create_pronunciation_dictionary` | write | none | `agents_create_pronunciation_dictionary` |
| `mcp:agents_create_secret` | write | none | `agents_create_secret` |
| `mcp:agents_create_simulation_test` | write | none | `agents_create_simulation_test` |
| `mcp:agents_create_test` | write | none | `agents_create_test` |
| `mcp:agents_create_test_folder` | write | none | `agents_create_test_folder` |
| `mcp:agents_create_tool` | write | none | `agents_create_tool` |
| `mcp:agents_create_triage_ticket` | write | none | `agents_create_triage_ticket` |
| `mcp:agents_delete` | delete | none | `agents_delete` |
| `mcp:agents_delete_draft` | delete | none | `agents_delete_draft` |
| `mcp:agents_delete_kb_document` | delete | none | `agents_delete_kb_document` |
| `mcp:agents_delete_mcp_server` | delete | none | `agents_delete_mcp_server` |
| `mcp:agents_delete_phone_number` | delete | none | `agents_delete_phone_number` |
| `mcp:agents_delete_procedure` | delete | none | `agents_delete_procedure` |
| `mcp:agents_delete_procedure_draft` | delete | none | `agents_delete_procedure_draft` |
| `mcp:agents_delete_test` | delete | none | `agents_delete_test` |
| `mcp:agents_delete_tool` | delete | none | `agents_delete_tool` |
| `mcp:agents_delete_triage_ticket` | delete | none | `agents_delete_triage_ticket` |
| `mcp:agents_delete_workflow_element` | delete | none | `agents_delete_workflow_element` |
| `mcp:agents_detach_kb_document` | write | none | `agents_detach_kb_document` |
| `mcp:agents_detach_test` | write | none | `agents_detach_test` |
| `mcp:agents_detach_tool` | write | none | `agents_detach_tool` |
| `mcp:agents_disable_built_in_tool` | send | none | `agents_disable_built_in_tool` |
| `mcp:agents_duplicate` | write | none | `agents_duplicate` |
| `mcp:agents_duplicate_test` | write | none | `agents_duplicate_test` |
| `mcp:agents_edit_string_field` | send | none | `agents_edit_string_field` |
| `mcp:agents_generate` | write | none | `agents_generate` |
| `mcp:agents_generate_test_from_conversation` | write | none | `agents_generate_test_from_conversation` |
| `mcp:agents_get` | read | none | `agents_get` |
| `mcp:agents_get_alert` | read | none | `agents_get_alert` |
| `mcp:agents_get_batch_call` | read | none | `agents_get_batch_call` |
| `mcp:agents_get_branch` | read | none | `agents_get_branch` |
| `mcp:agents_get_branches_commit_status` | read | none | `agents_get_branches_commit_status` |
| `mcp:agents_get_config_summary` | read | none | `agents_get_config_summary` |
| `mcp:agents_get_connection_dependents` | read | none | `agents_get_connection_dependents` |
| `mcp:agents_get_conversation` | read | none | `agents_get_conversation` |
| `mcp:agents_get_conversation_audio_url` | read | none | `agents_get_conversation_audio_url` |
| `mcp:agents_get_conversation_summary` | read | none | `agents_get_conversation_summary` |
| `mcp:agents_get_draft` | read | none | `agents_get_draft` |
| `mcp:agents_get_insights_report` | read | none | `agents_get_insights_report` |
| `mcp:agents_get_kb_dependents` | read | none | `agents_get_kb_dependents` |
| `mcp:agents_get_kb_document` | read | none | `agents_get_kb_document` |
| `mcp:agents_get_kb_rag_indexes` | read | none | `agents_get_kb_rag_indexes` |
| `mcp:agents_get_knowledge_size` | read | none | `agents_get_knowledge_size` |
| `mcp:agents_get_latest_bi_report` | read | none | `agents_get_latest_bi_report` |
| `mcp:agents_get_link` | read | none | `agents_get_link` |
| `mcp:agents_get_mcp_server` | read | none | `agents_get_mcp_server` |
| `mcp:agents_get_memory` | read | none | `agents_get_memory` |
| `mcp:agents_get_merge_conflicts` | read | none | `agents_get_merge_conflicts` |
| `mcp:agents_get_merge_proposal` | read | none | `agents_get_merge_proposal` |
| `mcp:agents_get_overview_dashboard` | read | none | `agents_get_overview_dashboard` |
| `mcp:agents_get_phone_number` | read | none | `agents_get_phone_number` |
| `mcp:agents_get_procedure` | read | none | `agents_get_procedure` |
| `mcp:agents_get_procedure_draft` | read | none | `agents_get_procedure_draft` |
| `mcp:agents_get_pronunciation_dictionary` | read | none | `agents_get_pronunciation_dictionary` |
| `mcp:agents_get_rebase_conflicts` | read | none | `agents_get_rebase_conflicts` |
| `mcp:agents_get_settings` | read | none | `agents_get_settings` |
| `mcp:agents_get_signed_url` | export | none | `agents_get_signed_url` |
| `mcp:agents_get_structured_procedure_schema` | read | none | `agents_get_structured_procedure_schema` |
| `mcp:agents_get_subagent_dependents` | read | none | `agents_get_subagent_dependents` |
| `mcp:agents_get_summaries` | read | none | `agents_get_summaries` |
| `mcp:agents_get_test` | read | none | `agents_get_test` |
| `mcp:agents_get_test_result` | read | none | `agents_get_test_result` |
| `mcp:agents_get_test_result_summary` | read | none | `agents_get_test_result_summary` |
| `mcp:agents_get_test_run` | read | none | `agents_get_test_run` |
| `mcp:agents_get_test_run_failures` | read | none | `agents_get_test_run_failures` |
| `mcp:agents_get_test_run_summary` | read | none | `agents_get_test_run_summary` |
| `mcp:agents_get_tool` | read | none | `agents_get_tool` |
| `mcp:agents_get_tool_dependents` | read | none | `agents_get_tool_dependents` |
| `mcp:agents_get_tool_executions` | read | none | `agents_get_tool_executions` |
| `mcp:agents_get_topics` | read | none | `agents_get_topics` |
| `mcp:agents_get_topics_summary` | read | none | `agents_get_topics_summary` |
| `mcp:agents_get_triage_ticket` | read | none | `agents_get_triage_ticket` |
| `mcp:agents_get_triage_ticket_assignable_users` | read | none | `agents_get_triage_ticket_assignable_users` |
| `mcp:agents_get_usage_limits` | read | none | `agents_get_usage_limits` |
| `mcp:agents_get_version` | read | none | `agents_get_version` |
| `mcp:agents_get_whatsapp_account` | read | none | `agents_get_whatsapp_account` |
| `mcp:agents_get_widget` | read | none | `agents_get_widget` |
| `mcp:agents_list` | read | none | `agents_list` |
| `mcp:agents_list_alerts` | read | none | `agents_list_alerts` |
| `mcp:agents_list_batch_calls` | read | none | `agents_list_batch_calls` |
| `mcp:agents_list_branches` | read | none | `agents_list_branches` |
| `mcp:agents_list_channels` | read | none | `agents_list_channels` |
| `mcp:agents_list_conversations` | read | none | `agents_list_conversations` |
| `mcp:agents_list_deployments` | read | none | `agents_list_deployments` |
| `mcp:agents_list_knowledge_base` | read | none | `agents_list_knowledge_base` |
| `mcp:agents_list_llms` | read | none | `agents_list_llms` |
| `mcp:agents_list_mcp_server_tools` | read | none | `agents_list_mcp_server_tools` |
| `mcp:agents_list_mcp_servers` | read | none | `agents_list_mcp_servers` |
| `mcp:agents_list_memories` | read | none | `agents_list_memories` |
| `mcp:agents_list_merge_proposals` | read | none | `agents_list_merge_proposals` |
| `mcp:agents_list_phone_numbers` | read | none | `agents_list_phone_numbers` |
| `mcp:agents_list_procedures` | read | none | `agents_list_procedures` |
| `mcp:agents_list_pronunciation_dictionaries` | read | none | `agents_list_pronunciation_dictionaries` |
| `mcp:agents_list_secrets` | read | none | `agents_list_secrets` |
| `mcp:agents_list_test_runs` | read | none | `agents_list_test_runs` |
| `mcp:agents_list_tests` | read | none | `agents_list_tests` |
| `mcp:agents_list_tools` | read | none | `agents_list_tools` |
| `mcp:agents_list_triage_tickets` | read | none | `agents_list_triage_tickets` |
| `mcp:agents_list_trigger_connections` | read | none | `agents_list_trigger_connections` |
| `mcp:agents_list_webhooks` | read | none | `agents_list_webhooks` |
| `mcp:agents_list_whatsapp_accounts` | read | none | `agents_list_whatsapp_accounts` |
| `mcp:agents_merge_branch` | send | none | `agents_merge_branch` |
| `mcp:agents_merge_branch_preview` | read | none | `agents_merge_branch_preview` |
| `mcp:agents_merge_merge_proposal` | send | none | `agents_merge_merge_proposal` |
| `mcp:agents_move_tests` | write | none | `agents_move_tests` |
| `mcp:agents_outbound_call` | send | none | `agents_outbound_call` |
| `mcp:agents_publish_draft` | send | none | `agents_publish_draft` |
| `mcp:agents_query_analytics` | read | none | `agents_query_analytics` |
| `mcp:agents_query_knowledge_base_rag` | read | none | `agents_query_knowledge_base_rag` |
| `mcp:agents_query_workspace_conversations` | read | none | `agents_query_workspace_conversations` |
| `mcp:agents_read_string_field` | read | none | `agents_read_string_field` |
| `mcp:agents_rebase_branch` | send | none | `agents_rebase_branch` |
| `mcp:agents_rebase_branch_preview` | read | none | `agents_rebase_branch_preview` |
| `mcp:agents_remove_pronunciation_dictionary_rules` | delete | none | `agents_remove_pronunciation_dictionary_rules` |
| `mcp:agents_request_merge_proposal_review` | send | none | `agents_request_merge_proposal_review` |
| `mcp:agents_resolve_conversation` | write | none | `agents_resolve_conversation` |
| `mcp:agents_retry_batch_call` | send | none | `agents_retry_batch_call` |
| `mcp:agents_review_merge_proposal` | send | none | `agents_review_merge_proposal` |
| `mcp:agents_run_attached_tests` | write | none | `agents_run_attached_tests` |
| `mcp:agents_run_tests` | write | none | `agents_run_tests` |
| `mcp:agents_search_conversation_messages` | read | none | `agents_search_conversation_messages` |
| `mcp:agents_search_knowledge_base` | read | none | `agents_search_knowledge_base` |
| `mcp:agents_search_procedures` | read | none | `agents_search_procedures` |
| `mcp:agents_semantic_search_conversation_messages` | read | none | `agents_semantic_search_conversation_messages` |
| `mcp:agents_submit_batch_call` | send | none | `agents_submit_batch_call` |
| `mcp:agents_suggest_merge_proposal_reviewers` | read | none | `agents_suggest_merge_proposal_reviewers` |
| `mcp:agents_update` | send | none | `agents_update` |
| `mcp:agents_update_agent_behavior` | send | none | `agents_update_agent_behavior` |
| `mcp:agents_update_analysis` | send | none | `agents_update_analysis` |
| `mcp:agents_update_branch` | send | none | `agents_update_branch` |
| `mcp:agents_update_client_overrides` | send | none | `agents_update_client_overrides` |
| `mcp:agents_update_code_tool` | send | none | `agents_update_code_tool` |
| `mcp:agents_update_conversation` | send | none | `agents_update_conversation` |
| `mcp:agents_update_draft` | write | none | `agents_update_draft` |
| `mcp:agents_update_end_call_tool` | send | none | `agents_update_end_call_tool` |
| `mcp:agents_update_guardrails` | send | none | `agents_update_guardrails` |
| `mcp:agents_update_kb_document` | send | none | `agents_update_kb_document` |
| `mcp:agents_update_keypad_tone_tool` | send | none | `agents_update_keypad_tone_tool` |
| `mcp:agents_update_language_detection_tool` | send | none | `agents_update_language_detection_tool` |
| `mcp:agents_update_language_presets` | send | none | `agents_update_language_presets` |
| `mcp:agents_update_mcp_server` | send | none | `agents_update_mcp_server` |
| `mcp:agents_update_merge_proposal` | send | none | `agents_update_merge_proposal` |
| `mcp:agents_update_operations` | send | none | `agents_update_operations` |
| `mcp:agents_update_phone_number` | send | none | `agents_update_phone_number` |
| `mcp:agents_update_procedure_draft` | write | none | `agents_update_procedure_draft` |
| `mcp:agents_update_procedure_visibility` | write | none | `agents_update_procedure_visibility` |
| `mcp:agents_update_prompt_settings` | send | none | `agents_update_prompt_settings` |
| `mcp:agents_update_secret` | send | none | `agents_update_secret` |
| `mcp:agents_update_settings` | send | none | `agents_update_settings` |
| `mcp:agents_update_skip_turn_tool` | send | none | `agents_update_skip_turn_tool` |
| `mcp:agents_update_speech_recognition` | send | none | `agents_update_speech_recognition` |
| `mcp:agents_update_subagents` | send | none | `agents_update_subagents` |
| `mcp:agents_update_test` | write | none | `agents_update_test` |
| `mcp:agents_update_tool` | send | none | `agents_update_tool` |
| `mcp:agents_update_transfer_to_agent_tool` | send | none | `agents_update_transfer_to_agent_tool` |
| `mcp:agents_update_transfer_to_number_tool` | send | none | `agents_update_transfer_to_number_tool` |
| `mcp:agents_update_triage_ticket` | send | none | `agents_update_triage_ticket` |
| `mcp:agents_update_turn_taking` | send | none | `agents_update_turn_taking` |
| `mcp:agents_update_voice` | send | none | `agents_update_voice` |
| `mcp:agents_update_voicemail_detection_tool` | send | none | `agents_update_voicemail_detection_tool` |
| `mcp:agents_update_whatsapp_account` | send | none | `agents_update_whatsapp_account` |
| `mcp:agents_update_widget` | send | none | `agents_update_widget` |
| `mcp:agents_update_workflow` | send | none | `agents_update_workflow` |
| `mcp:agents_update_workflow_edge` | write | none | `agents_update_workflow_edge` |
| `mcp:agents_update_workflow_node` | write | none | `agents_update_workflow_node` |
| `mcp:creative_add_brand_kit_item` | write | none | `creative_add_brand_kit_item` |
| `mcp:creative_add_flow_asset_node` | write | none | `creative_add_flow_asset_node` |
| `mcp:creative_add_flow_node` | write | none | `creative_add_flow_node` |
| `mcp:creative_attach_reference_file` | write | none | `creative_attach_reference_file` |
| `mcp:creative_connect_flow_nodes` | write | none | `creative_connect_flow_nodes` |
| `mcp:creative_create_asset_upload` | write | none | `creative_create_asset_upload` |
| `mcp:creative_create_brand_kit` | write | none | `creative_create_brand_kit` |
| `mcp:creative_create_brand_kit_from_website` | write | none | `creative_create_brand_kit_from_website` |
| `mcp:creative_create_flow` | write | none | `creative_create_flow` |
| `mcp:creative_delete_brand_kit` | delete | none | `creative_delete_brand_kit` |
| `mcp:creative_delete_brand_kit_item` | delete | none | `creative_delete_brand_kit_item` |
| `mcp:creative_delete_flow_nodes` | delete | none | `creative_delete_flow_nodes` |
| `mcp:creative_design_voice` | write | none | `creative_design_voice` |
| `mcp:creative_disconnect_flow_nodes` | write | none | `creative_disconnect_flow_nodes` |
| `mcp:creative_duplicate_flow_nodes` | write | none | `creative_duplicate_flow_nodes` |
| `mcp:creative_edit_image` | write | none | `creative_edit_image` |
| `mcp:creative_execute_sandbox` | write | none | `creative_execute_sandbox` |
| `mcp:creative_finalize_asset_upload` | write | none | `creative_finalize_asset_upload` |
| `mcp:creative_generate_image` | write | none | `creative_generate_image` |
| `mcp:creative_generate_in_flow` | write | none | `creative_generate_in_flow` |
| `mcp:creative_generate_speech` | write | none | `creative_generate_speech` |
| `mcp:creative_generate_video` | write | none | `creative_generate_video` |
| `mcp:creative_get_available_assets` | read | none | `creative_get_available_assets` |
| `mcp:creative_get_brand_kit` | read | none | `creative_get_brand_kit` |
| `mcp:creative_get_flow` | read | none | `creative_get_flow` |
| `mcp:creative_get_flow_node` | read | none | `creative_get_flow_node` |
| `mcp:creative_get_flow_node_types` | read | none | `creative_get_flow_node_types` |
| `mcp:creative_get_flow_run_status` | read | none | `creative_get_flow_run_status` |
| `mcp:creative_get_generations` | read | none | `creative_get_generations` |
| `mcp:creative_get_guide` | read | none | `creative_get_guide` |
| `mcp:creative_get_model_guide` | read | none | `creative_get_model_guide` |
| `mcp:creative_get_model_schema` | read | none | `creative_get_model_schema` |
| `mcp:creative_get_sandbox_run` | write | none | `creative_get_sandbox_run` |
| `mcp:creative_get_view_state` | read | none | `creative_get_view_state` |
| `mcp:creative_get_voice_design_previews` | read | none | `creative_get_voice_design_previews` |
| `mcp:creative_list_brand_kits` | read | none | `creative_list_brand_kits` |
| `mcp:creative_list_flows` | read | none | `creative_list_flows` |
| `mcp:creative_list_voices` | read | none | `creative_list_voices` |
| `mcp:creative_run_flow_nodes` | write | none | `creative_run_flow_nodes` |
| `mcp:creative_save_designed_voice` | write | none | `creative_save_designed_voice` |
| `mcp:creative_save_view_state` | write | none | `creative_save_view_state` |
| `mcp:creative_show_flow_results` | read | none | `creative_show_flow_results` |
| `mcp:creative_transcribe_audio` | write | none | `creative_transcribe_audio` |
| `mcp:creative_update_brand_kit` | write | none | `creative_update_brand_kit` |
| `mcp:creative_update_brand_kit_item` | write | none | `creative_update_brand_kit_item` |
| `mcp:creative_update_flow_nodes` | write | none | `creative_update_flow_nodes` |
| `mcp:creative_update_node` | write | none | `creative_update_node` |
| `mcp:creative_upload_flow_reference` | write | none | `creative_upload_flow_reference` |
| `mcp:get_more_tools` | write | none | `get_more_tools` |
| `agents_read` | read | optional | `agents_list` |
| `voices_read` | read | optional | `creative_list_voices` |
| `knowledge_read` | read | optional | `agents_list_knowledge_base` |
| `events_list` | read | optional | `agents_list_conversations`, `agents_list`, `agents_get` |
| `probe` | read | optional | none |
| `status` | read | none | none |
| `accounts_list` | read | none | none |
| `accounts_add` | admin | none | none |
| `accounts_remove` | admin | none | none |
| `save_media` | export | none | none |
| `plan_save_media` | read | optional | none |
| `plan_speech_generate` | read | optional | none |
| `commit_speech_generate` | write | none | `creative_generate_speech` |
| `plan_image_generate` | read | optional | none |
| `commit_image_generate` | write | none | `creative_generate_image` |
| `plan_video_generate` | read | optional | none |
| `commit_video_generate` | write | none | `creative_generate_video` |
| `plan_agent_create` | read | optional | none |
| `commit_agent_create` | write | none | `agents_create` |
| `plan_ticket_comment` | read | optional | none |
| `commit_ticket_comment` | send | none | `agents_add_triage_ticket_comment` |
| `plan_kb_attach` | read | optional | none |
| `commit_kb_attach` | write | none | `agents_attach_kb_document` |
| `plan_batch_call_cancel` | read | optional | none |
| `commit_batch_call_cancel` | write | none | `agents_cancel_batch_call` |
| `plan_agent_update` | read | optional | none |
| `commit_agent_update` | send | none | `agents_update` |
| `plan_transcribe` | read | optional | none |
| `commit_transcribe` | write | none | `creative_transcribe_audio` |
| `plan_image_edit` | read | optional | none |
| `commit_image_edit` | write | none | `creative_edit_image` |
| `plan_voice_design` | read | optional | none |
| `commit_voice_design` | write | none | `creative_design_voice` |
| `plan_voice_save` | read | optional | none |
| `commit_voice_save` | write | none | `creative_save_designed_voice` |
| `plan_agent_test_run` | read | optional | none |
| `commit_agent_test_run` | write | none | `agents_run_tests` |

### Sources

| Source | Kind | Reads or output | Method | Category | Private | Operations | Cost |
|---|---|---|---|---|---|---|---|
| `elevenlabs.conversations` | events | `session` | `events_list` | meeting | true | `agents_list_conversations`, `agents_list`, `agents_get` | free |
| `elevenlabs.conversations.list` | snapshot | `list` | `events_list` | meeting | true | `agents_list_conversations` | free |
| `elevenlabs.agents` | snapshot | `table` | `agents_read` | work | true | `agents_list` | free |
| `elevenlabs.voices` | snapshot | `table` | `voices_read` | work | true | `creative_list_voices` | free |
| `elevenlabs.knowledge-base` | snapshot | `list` | `knowledge_read` | document | true | `agents_list_knowledge_base` | free |

### Actions

| Action | Effects | Preview | Commit |
|---|---|---|---|
| `elevenlabs.media.save` | local | `plan_save_media` | `save_media` |
| `elevenlabs.speech-generate` | spend | `plan_speech_generate` | `commit_speech_generate` |
| `elevenlabs.image-generate` | spend | `plan_image_generate` | `commit_image_generate` |
| `elevenlabs.video-generate` | spend | `plan_video_generate` | `commit_video_generate` |
| `elevenlabs.agent-create` | local | `plan_agent_create` | `commit_agent_create` |
| `elevenlabs.ticket-comment` | notify | `plan_ticket_comment` | `commit_ticket_comment` |
| `elevenlabs.kb-attach` | local | `plan_kb_attach` | `commit_kb_attach` |
| `elevenlabs.batch-call-cancel` | notify | `plan_batch_call_cancel` | `commit_batch_call_cancel` |
| `elevenlabs.agent-update` | local | `plan_agent_update` | `commit_agent_update` |
| `elevenlabs.transcribe` | spend | `plan_transcribe` | `commit_transcribe` |
| `elevenlabs.image-edit` | spend | `plan_image_edit` | `commit_image_edit` |
| `elevenlabs.voice-design` | spend | `plan_voice_design` | `commit_voice_design` |
| `elevenlabs.voice-save` | local | `plan_voice_save` | `commit_voice_save` |
| `elevenlabs.agent-test-run` | spend | `plan_agent_test_run` | `commit_agent_test_run` |

### Bus events

`rpc.elevenlabs.status`, `rpc.elevenlabs.account`
<!-- /generated:capabilities -->

## Errors

Every failure reads `CODE: What happened. Next step: What to do.`

<!-- generated:errors -->
| Code | Meaning |
|---|---|
| `NEEDS_SIGN_IN` | the account is not signed in |
| `SCOPE_MISSING` | the call needs a scope the person has not confirmed |
| `ACCOUNT_REQUIRED` | the plugin serves several accounts and the call names none |
| `ACCOUNT_UNKNOWN` | the call names an alias the plugin does not serve |
| `ACCOUNT_MISMATCH` | the item belongs to another account |
| `CURSOR_INVALID` | the cursor is malformed, or belongs to another source, account or scope |
| `CURSOR_EXPIRED` | the provider no longer keeps the history the cursor names |
| `RATE_LIMITED` | the provider asked the plugin to slow down |
| `BUDGET_EXCEEDED` | the read would cost more than the person allows |
| `SOURCE_DISABLED` | the person turned this source or action off |
| `TOO_LARGE` | the answer is larger than the source's maxBytes |
| `INPUT_INVALID` | the input does not match the method's schema |
| `SOURCE_UNKNOWN` | the plugin declares no such source |
| `NOT_FOUND` | the requested item does not exist |
| `SCHEMA_VIOLATION` | an answer does not keep the contract's shape |
| `PERMISSION_DENIED` | the person's grant does not cover the call, or the person declined the change |
| `PLAN_INVALID` | the plan is missing, or belongs to another method |
| `PLAN_USED` | the plan is already in flight or failed after starting |
| `GRANT_INVALID` | the action grant did not verify, or was already spent |
| `HOST_UNTESTED` | OpenCode is outside the plugin's tested range |
| `OPTIONS_INVALID` | the plugin's options do not match their schema |
| `UNAVAILABLE` | the provider could not be reached |
<!-- /generated:errors -->

## Development

```sh
npm ci --ignore-scripts
npm run check
```

`npm run check` runs the whole gate: lint, typecheck, the bundle and the check that it is the committed one, the unit
tests, the real OpenCode host, the pack check, conformance, docs drift and the forbidden scan. CI runs the same
gate through the organisation's reusable plugin workflow on OpenCode 2.6.7, which also builds the site and runs
actionlint; the host, pack, docs, brand and repository checks are its own jobs, and the required `ci` check needs every
job. [CONTRIBUTING.md](CONTRIBUTING.md) has the pull request rules, the manifest-first order for a new capability and
the release steps.

## Release

An annotated tag `v<version>` on a green commit of `master` starts `release.yml`. Beta tags are immutable and never
reused. A consumer installs `github:we-the-rebel-alliance/elevenlabs-plugin#v0.0.16`.

## Licence

MIT. See [LICENSE](LICENSE).

ElevenLabs and the ElevenLabs logo are trademarks of Eleven Labs Inc. This plugin is unofficial, and not affiliated with
or endorsed by ElevenLabs.
