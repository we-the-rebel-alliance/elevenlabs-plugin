# Capabilities

Every method, source, action and bus event the manifest declares.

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

## Own methods

- **`status`** answers the contract's status: the host range, every alias's sign-in state and owner, and the agents that
  lack the plugin's access rules. It takes no account and reads no provider content.
- **`probe`** answers who is signed in to one alias: the owner is OpenCode's credential for that alias's MCP server,
  marked `verified: false` because ElevenLabs names no account. It calls ElevenLabs for nothing and does not report
  requested or granted scopes; the host connection screen shows those.
- **`events_list`** reads `elevenlabs.conversations`: calls as metadata-only events, oldest first, with a cursor bound
  to the plugin, source and account. Its `list: "conversations"` input reads `elevenlabs.conversations.list`, a 50-item
  list snapshot for an app; that form is an RPC read and a model tool refuses it.
- **`agents_read`** reads `elevenlabs.agents`, a bounded `table` snapshot for `agents_list` with optional `search`,
  `include_archived` and `limit` params.
- **`voices_read`** reads `elevenlabs.voices`, a bounded `table` snapshot for `creative_list_voices` with optional
  `search` and `limit` params.
- **`knowledge_read`** reads `elevenlabs.knowledge-base`, a bounded `list` snapshot for `agents_list_knowledge_base`
  with optional `search` and `limit` params.
- **`plan_save_media`** previews `elevenlabs.media.save`: it checks the link and names the folder, file and exact
  `overwrite` choice the commit will use, without fetching or writing anything. It binds the plan to the alias,
  region, active credential identity (or explicit unauthenticated state), local sign-in state and any host-asserted
  grant revision; its optional account names the alias.
- **`save_media`** commits the previewed save: it re-checks the plan's binding, any host-asserted grant revision and
  the reviewed overwrite flag, downloads the generated file from the signed `elevenlabsusercontent.com` link and writes
  it under `mediaRoot` within `maxMediaBytes`. It is the action's `export` commit; the plugin makes no API call, and the
  file is the only thing that leaves the model's reach. On stock OpenCode the commit runs under allow-by-default; under
  `ask-changes` it asks with `metadata: { required: true, input }`; when a host asserts grants, the stored and current
  grant revisions must match.

## The thirteen own writes

Each is a planning read and a commit, over one of ElevenLabs' own live tools. A preview binds the plan to the alias,
region, active credential identity (or explicit unauthenticated state), local sign-in state and any host-asserted
grant revision; it writes nothing, calls no provider tool and charges nothing. Under `ask-changes` a commit asks freshly
with `metadata: { required: true, input }` and no saved answer; under allow-by-default (`all`) it runs; `read-only`
denies it. A commit takes only the `planId` the register minted, verifies the account binding and any host-asserted
grant revision, re-checks every field of the stored plan, and runs the one declared tool once through the raw-write
guard's fresh inner call id. Connection metadata changes are only a local change detector; unchanged metadata never
proves a credential unchanged across a same-subject OAuth refresh. On stock OpenCode every own commit runs under
allow-by-default; under `ask-changes` it asks, and when a host asserts grants the stored and current grant revisions
must match or the commit refuses with `ACCOUNT_MISMATCH`.
| Action | Effects | Plan | Commit | Live tool |
|---|---|---|---|---|
| `elevenlabs.speech-generate` | spend | `plan_speech_generate` | `commit_speech_generate` | `creative_generate_speech` |
| `elevenlabs.image-generate` | spend | `plan_image_generate` | `commit_image_generate` | `creative_generate_image` |
| `elevenlabs.video-generate` | spend | `plan_video_generate` | `commit_video_generate` | `creative_generate_video` |
| `elevenlabs.agent-create` | local | `plan_agent_create` | `commit_agent_create` | `agents_create` |
| `elevenlabs.ticket-comment` | notify | `plan_ticket_comment` | `commit_ticket_comment` | `agents_add_triage_ticket_comment` |
| `elevenlabs.kb-attach` | local | `plan_kb_attach` | `commit_kb_attach` | `agents_attach_kb_document` |
| `elevenlabs.batch-call-cancel` | notify | `plan_batch_call_cancel` | `commit_batch_call_cancel` | `agents_cancel_batch_call` |
| `elevenlabs.agent-update` | local | `plan_agent_update` | `commit_agent_update` | `agents_update` |
| `elevenlabs.transcribe` | spend | `plan_transcribe` | `commit_transcribe` | `creative_transcribe_audio` |
| `elevenlabs.image-edit` | spend | `plan_image_edit` | `commit_image_edit` | `creative_edit_image` |
| `elevenlabs.voice-design` | spend | `plan_voice_design` | `commit_voice_design` | `creative_design_voice` |
| `elevenlabs.voice-save` | local | `plan_voice_save` | `commit_voice_save` | `creative_save_designed_voice` |
| `elevenlabs.agent-test-run` | spend | `plan_agent_test_run` | `commit_agent_test_run` | `agents_run_tests` |

A charged preview does not call the vendor's `estimate_only` path: that path can create a flow and a node, so it is not
effect-free and cannot run in a preview. Its `cost` is the contract's unknown-price shape
`{ kind: "unknown", unit: "credits", note }`, never a zero-dollar amount. No action applies to a declared source:
`elevenlabs.ticket-comment` comments on a triage ticket, which is neither a conversation nor a conversation list, so no
commit emits `changed`.

## Pass-through methods

The 245 `mcp:<tool>` rows are ElevenLabs' own hosted tools, classified from their names and descriptions: reads, writes,
sends, deletes and one export. The plugin does not register or proxy them; the vendor's MCP server owns them, and
OpenCode names them `<server>_<tool>`, such as `elevenlabs_agents_list` for `default`, `elevenlabs-work_agents_list`
for the alias `work`, and so on. Permissions are allow-by-default under `all`: every non-denied method and pass-through
tool runs, while `ask-changes` asks before every mutating call, `read-only` denies every mutating call, and a user
OpenCode rule or `effect: "deny"` always applies. The action-backed raw vendor tools use the raw-write permission hook,
so they run by default under `all`, ask under `ask-changes` and are denied at `read-only`, while a commit's own fresh
inner call id runs without a second question; `classifyMcpCall` supplies the truthful class for the nineteen billing
tools and high-risk writes, including
`creative_edit_image`, `creative_transcribe_audio`, `creative_generate_in_flow`, `creative_run_flow_nodes`,
`agents_generate`, `agents_run_tests`, `creative_execute_sandbox`, `agents_outbound_call`,
`agents_submit_batch_call`, `agents_retry_batch_call` and `agents_query_knowledge_base_rag`. Bounded send, delete,
export and personal reads are classified by class: `agents_publish_draft`, `agents_request_merge_proposal_review` and
`agents_update_whatsapp_account` are `send`; `agents_get_signed_url` is the one `export`; `agents_delete*` and
`creative_delete*` are `delete`; personal reads include `agents_get_conversation` and `agents_list_conversations`.
Other personal conversation reads are covered in the `elevenlabs-calls` skill.

## Sources

`elevenlabs.conversations` reads `agents_list_conversations` (the calls), `agents_list` and `agents_get` (each agent's
retention, which decides the page's one `gap`). All three are free reads. `elevenlabs.conversations.list` reads only
`agents_list_conversations`. `elevenlabs.agents` reads only `agents_list`, `elevenlabs.voices` reads only
`creative_list_voices`, and `elevenlabs.knowledge-base` reads only `agents_list_knowledge_base`; each is a free, bounded,
private snapshot with authority-bound params.

## Bus

The plugin emits `rpc.elevenlabs.account` when an alias's sign-in state changes, and `rpc.elevenlabs.status` when the
plugin's overall state does. Both are nudges with no content; an app re-reads `status` or `probe`. No own write applies
to a declared source, so the plugin emits no `changed`: an app reads a source it holds a grant for.
