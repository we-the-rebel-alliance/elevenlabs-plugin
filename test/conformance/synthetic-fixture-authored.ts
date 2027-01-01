/**
 * Independently authored complete expected transitions and responses for the synthetic fixture probes.
 *
 * These literals are not derived from the adapter or its mutators at runtime. Tests compare the actual
 * callback requests, effects, state transitions and exact responses against these frozen reference values.
 */
import type { SyntheticExpectedEffect } from "@we-the-rebel-alliance/plugin-contract/conformance"

export const AUTHORED_EXPECTED_EFFECTS: Readonly<Record<string, SyntheticExpectedEffect>> = {
  "save_media": {
    "operation": "elevenlabs.media.save",
    "account": "work",
    "target": "fixture.mp3",
    "state": {
      "path": [
        "accounts",
        "work",
        "downloads",
        "fixture.mp3"
      ],
      "after": {
        "url": "https://elevenlabsusercontent.com/fixture.mp3",
        "name": "fixture.mp3",
        "bytes": 10,
        "sha256": "7f330705156c04c2a1ca7638e7868c95263af09c9befbc92d3422e4f7aec686a",
        "mime": "audio/mpeg"
      }
    }
  },
  "commit_speech_generate": {
    "operation": "elevenlabs.creative_generate_speech",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_generate_speech",
        "kind": "speech",
        "model": "eleven_v4",
        "prompt": "The queue migration is complete.",
        "voice": "voice_announcer",
        "takes": 2,
        "credits": 24,
        "session_ids": [
          "session_1_1",
          "session_1_2"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "audio",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp3"
          },
          {
            "generation_id": "gen_1_2",
            "kind": "audio",
            "download_url": "https://elevenlabsusercontent.com/flow_1-2.mp3"
          }
        ]
      }
    }
  },
  "commit_image_generate": {
    "operation": "elevenlabs.creative_generate_image",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_generate_image",
        "kind": "image",
        "model": "gpt-image-2",
        "prompt": "A hand-drawn diagram of three queues merging into one.",
        "takes": 1,
        "credits": 8,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "image",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
          }
        ]
      }
    }
  },
  "commit_video_generate": {
    "operation": "elevenlabs.creative_generate_video",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_generate_video",
        "kind": "video",
        "model": "bytedance-seedance-v2.5",
        "prompt": "A slow pan across an empty control room at night.",
        "takes": 1,
        "credits": 25,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "video",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp4"
          }
        ]
      }
    }
  },
  "commit_agent_create": {
    "operation": "elevenlabs.agents_create",
    "account": "work",
    "target": "agent_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_3"
      ],
      "after": {
        "agent_id": "agent_3",
        "name": "Migration desk",
        "tags": [
          "migration",
          "support"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [],
        "created_at_unix_secs": 1795000000,
        "prompt": "Answer questions about the queue migration and hand off anything else.",
        "language": "en",
        "first_message": "Hello, how can I help with the migration?",
        "voice_id": "voice_custom"
      }
    }
  },
  "commit_ticket_comment": {
    "operation": "elevenlabs.agents_add_triage_ticket_comment",
    "account": "work",
    "target": "ticket_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "tickets",
        "ticket_1"
      ],
      "before": {
        "issue_id": "ticket_1",
        "comments": []
      },
      "after": {
        "issue_id": "ticket_1",
        "comments": [
          "The caller could not hear the agent after the second transfer."
        ]
      }
    }
  },
  "commit_kb_attach": {
    "operation": "elevenlabs.agents_attach_kb_document",
    "account": "work",
    "target": "agent_1:main:doc_handover",
    "state": {
      "path": [
        "accounts",
        "work",
        "attachments",
        "agent_1:main:doc_handover"
      ],
      "after": {
        "agent_id": "agent_1",
        "branch_id": "main",
        "document_id": "doc_handover",
        "name": "Handover guide"
      }
    }
  },
  "commit_batch_call_cancel": {
    "operation": "elevenlabs.agents_cancel_batch_call",
    "account": "work",
    "target": "batch_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "batches",
        "batch_1"
      ],
      "before": {
        "batch_id": "batch_1",
        "status": "running"
      },
      "after": {
        "batch_id": "batch_1",
        "status": "cancelled"
      }
    }
  },
  "commit_agent_update": {
    "operation": "elevenlabs.agents_update",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Support triage v2",
        "tags": [
          "support"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      }
    }
  },
  "commit_transcribe": {
    "operation": "elevenlabs.creative_transcribe_audio",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_transcribe_audio",
        "kind": "transcription",
        "model": "scribe_v3",
        "takes": 1,
        "credits": 5,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "text",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.txt"
          }
        ]
      }
    }
  },
  "commit_image_edit": {
    "operation": "elevenlabs.creative_edit_image",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_edit_image",
        "kind": "image-edit",
        "model": "gpt-image-2",
        "prompt": "Remove the background and warm the product photo.",
        "takes": 2,
        "credits": 20,
        "session_ids": [
          "session_1_1",
          "session_1_2"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "image",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
          },
          {
            "generation_id": "gen_1_2",
            "kind": "image",
            "download_url": "https://elevenlabsusercontent.com/flow_1-2.png"
          }
        ]
      }
    }
  },
  "commit_voice_design": {
    "operation": "elevenlabs.creative_design_voice",
    "account": "work",
    "target": "voice_generated_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generatedVoices",
        "voice_generated_1"
      ],
      "after": {
        "generated_voice_id": "voice_generated_1",
        "voice_description": "A calm, low narrator voice with a slow pace and a warm tone.",
        "text": "Welcome to Acme support.",
        "language": "en",
        "credits": 3,
        "previews": [
          {
            "generated_voice_id": "voice_generated_1"
          }
        ]
      }
    }
  },
  "commit_voice_save": {
    "operation": "elevenlabs.creative_save_designed_voice",
    "account": "work",
    "target": "voice_saved_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "savedVoices",
        "voice_saved_1"
      ],
      "after": {
        "voice_id": "voice_saved_1",
        "generated_voice_id": "voice_generated_1",
        "name": "Narrator calm",
        "description": "A calm, low narrator voice.",
        "credits": 0
      }
    }
  },
  "commit_agent_test_run": {
    "operation": "elevenlabs.agents_run_tests",
    "account": "work",
    "target": "test_run_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "testRuns",
        "test_run_1"
      ],
      "after": {
        "run_id": "test_run_1",
        "agent_id": "agent_1",
        "tests": [
          "test_1",
          "test_2"
        ],
        "credits": 2
      }
    }
  },
  "mcp:agents_add_pronunciation_dictionary_rules": {
    "operation": "elevenlabs.agents_add_pronunciation_dictionary_rules",
    "account": "work",
    "target": "dictionary_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "pronunciation_dictionaries",
        "dictionary_1"
      ],
      "before": {
        "pronunciation_dictionary_id": "dictionary_1",
        "name": "Fixture dictionary",
        "language": "en",
        "rules": {
          "rule_1": {
            "word": "fixture",
            "replacement": "synthetic"
          }
        }
      },
      "after": {
        "pronunciation_dictionary_id": "dictionary_1",
        "name": "Fixture dictionary",
        "language": "en",
        "rules": {
          "rule_1": {
            "word": "fixture",
            "replacement": "synthetic"
          },
          "rule_2": {
            "word": "fixture",
            "replacement": "synthetic"
          }
        }
      }
    }
  },
  "mcp:agents_add_triage_ticket_comment": {
    "operation": "elevenlabs.agents_add_triage_ticket_comment",
    "account": "work",
    "target": "ticket_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "tickets",
        "ticket_2"
      ],
      "before": {
        "issue_id": "ticket_2",
        "comments": []
      },
      "after": {
        "issue_id": "ticket_2",
        "comments": [
          "Raw ticket comment."
        ]
      }
    }
  },
  "mcp:agents_add_triage_ticket_turn_comment": {
    "operation": "elevenlabs.agents_add_triage_ticket_turn_comment",
    "account": "work",
    "target": "ticket_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "tickets",
        "ticket_2"
      ],
      "before": {
        "issue_id": "ticket_2",
        "comments": []
      },
      "after": {
        "issue_id": "ticket_2",
        "comments": [
          "Synthetic turn comment"
        ]
      }
    }
  },
  "mcp:agents_add_workflow_node": {
    "operation": "elevenlabs.agents_add_workflow_node",
    "account": "work",
    "target": "node_4",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "workflows",
        "workflow_1"
      ],
      "before": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      },
      "after": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_4": {
            "node_id": "node_4",
            "label": "fixture",
            "type": "fixture_node",
            "position": {
              "x": 1,
              "y": 2
            }
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      }
    }
  },
  "mcp:agents_append_to_string_field": {
    "operation": "elevenlabs.agents_append_to_string_field",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.Synthetic append",
        "language": "en"
      }
    }
  },
  "mcp:agents_attach_kb_document": {
    "operation": "elevenlabs.agents_attach_kb_document",
    "account": "work",
    "target": "agent_2:feature:doc_faq",
    "state": {
      "path": [
        "accounts",
        "work",
        "attachments",
        "agent_2:feature:doc_faq"
      ],
      "after": {
        "agent_id": "agent_2",
        "branch_id": "feature",
        "document_id": "doc_faq",
        "name": "FAQ raw"
      }
    }
  },
  "mcp:agents_attach_test": {
    "operation": "elevenlabs.agents_attach_test",
    "account": "work",
    "target": "test_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_2"
      ],
      "before": {
        "test_id": "test_2",
        "name": "Fixture test two",
        "agent_id": null
      },
      "after": {
        "test_id": "test_2",
        "name": "Fixture test two",
        "agent_id": "agent_1"
      }
    }
  },
  "mcp:agents_attach_tool": {
    "operation": "elevenlabs.agents_attach_tool",
    "account": "work",
    "target": "tool_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tools",
        "tool_2"
      ],
      "before": {
        "tool_id": "tool_2",
        "agent_id": null,
        "name": "Fixture unattached tool",
        "description": "Synthetic tool two",
        "code": "return 1"
      },
      "after": {
        "tool_id": "tool_2",
        "agent_id": "agent_1",
        "name": "Fixture unattached tool",
        "description": "Synthetic tool two",
        "code": "return 1"
      }
    }
  },
  "mcp:agents_bulk_delete_knowledge_base": {
    "operation": "elevenlabs.agents_bulk_delete_knowledge_base",
    "account": "work",
    "target": "doc_faq",
    "state": {
      "path": [
        "accounts",
        "work",
        "documents"
      ],
      "before": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        }
      ],
      "after": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        }
      ]
    }
  },
  "mcp:agents_bulk_move_knowledge_base": {
    "operation": "elevenlabs.agents_bulk_move_knowledge_base",
    "account": "work",
    "target": "folder_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "kb_folders",
        "folder_1"
      ],
      "before": {
        "folder_id": "folder_1",
        "name": "Fixture folder",
        "document_ids": []
      },
      "after": {
        "folder_id": "folder_1",
        "name": "Fixture folder",
        "document_ids": [
          "doc_faq"
        ]
      }
    }
  },
  "mcp:agents_cancel_batch_call": {
    "operation": "elevenlabs.agents_cancel_batch_call",
    "account": "work",
    "target": "batch_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "batches",
        "batch_2"
      ],
      "before": {
        "batch_id": "batch_2",
        "status": "running"
      },
      "after": {
        "batch_id": "batch_2",
        "status": "cancelled"
      }
    }
  },
  "mcp:agents_comment_on_merge_proposal": {
    "operation": "elevenlabs.agents_comment_on_merge_proposal",
    "account": "work",
    "target": "merge_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "merge_proposals",
        "merge_1"
      ],
      "before": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": null
      },
      "after": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [
          {
            "comment": "Synthetic merge comment"
          }
        ],
        "reviewer_id": null
      }
    }
  },
  "mcp:agents_compute_kb_rag_index": {
    "operation": "elevenlabs.agents_compute_kb_rag_index",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "rag_index": {
          "document_id": "doc_faq",
          "indexed": true
        }
      }
    }
  },
  "mcp:agents_connect_workflow_nodes": {
    "operation": "elevenlabs.agents_connect_workflow_nodes",
    "account": "work",
    "target": "edge_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "workflows",
        "workflow_1"
      ],
      "before": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      },
      "after": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          },
          "edge_2": {
            "edge_id": "edge_2",
            "source_node_id": "node_1",
            "target_node_id": "node_2",
            "label": "fixture"
          }
        }
      }
    }
  },
  "mcp:agents_create": {
    "operation": "elevenlabs.agents_create",
    "account": "work",
    "target": "agent_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_3"
      ],
      "after": {
        "agent_id": "agent_3",
        "name": "Raw fixture agent",
        "tags": [
          "raw"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [],
        "created_at_unix_secs": 1795000000,
        "prompt": "Raw agent fixture prompt.",
        "language": "en",
        "first_message": "Raw fixture greeting.",
        "voice_id": "voice_announcer"
      }
    }
  },
  "mcp:agents_create_branch": {
    "operation": "elevenlabs.agents_create_branch",
    "account": "work",
    "target": "branch_4",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "branches",
        "branch_4"
      ],
      "after": {
        "branch_id": "branch_4",
        "agent_id": "agent_1",
        "name": "Fixture branch",
        "merged": false,
        "rebased": false
      }
    }
  },
  "mcp:agents_create_code_tool": {
    "operation": "elevenlabs.agents_create_code_tool",
    "account": "work",
    "target": "tool_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tools",
        "tool_3"
      ],
      "after": {
        "tool_id": "tool_3",
        "agent_id": "agent_1",
        "name": "Fixture code tool",
        "description": "Synthetic code tool",
        "code": "return 1"
      }
    }
  },
  "mcp:agents_create_deployment": {
    "operation": "elevenlabs.agents_create_deployment",
    "account": "work",
    "target": "deployment_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "deployments",
        "deployment_1"
      ],
      "after": {
        "deployment_id": "deployment_1",
        "agent_id": "agent_1",
        "branch_id": "main",
        "status": "active"
      }
    }
  },
  "mcp:agents_create_draft": {
    "operation": "elevenlabs.agents_create_draft",
    "account": "work",
    "target": "draft_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "drafts",
        "draft_2"
      ],
      "after": {
        "draft_id": "draft_2",
        "agent_id": "agent_1",
        "name": "Fixture draft",
        "published": false
      }
    }
  },
  "mcp:agents_create_kb_crawl": {
    "operation": "elevenlabs.agents_create_kb_crawl",
    "account": "work",
    "target": "doc_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "documents"
      ],
      "before": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        }
      ],
      "after": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        },
        {
          "documentation_id": "doc_3",
          "name": "Fixture crawl",
          "type": "crawl",
          "created_at_unix_secs": 1795000000,
          "url": "https://example.test/fixture"
        }
      ]
    }
  },
  "mcp:agents_create_kb_folder": {
    "operation": "elevenlabs.agents_create_kb_folder",
    "account": "work",
    "target": "folder_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "kb_folders",
        "folder_2"
      ],
      "after": {
        "folder_id": "folder_2",
        "name": "Fixture folder",
        "document_ids": []
      }
    }
  },
  "mcp:agents_create_kb_text": {
    "operation": "elevenlabs.agents_create_kb_text",
    "account": "work",
    "target": "doc_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "documents"
      ],
      "before": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        }
      ],
      "after": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        },
        {
          "documentation_id": "doc_3",
          "name": "Fixture text",
          "type": "text",
          "created_at_unix_secs": 1795000000,
          "text": "Synthetic knowledge text"
        }
      ]
    }
  },
  "mcp:agents_create_kb_url": {
    "operation": "elevenlabs.agents_create_kb_url",
    "account": "work",
    "target": "doc_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "documents"
      ],
      "before": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        }
      ],
      "after": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        },
        {
          "documentation_id": "doc_3",
          "name": "Fixture URL",
          "type": "url",
          "created_at_unix_secs": 1795000000,
          "url": "https://example.test/fixture.pdf"
        }
      ]
    }
  },
  "mcp:agents_create_manual_triage_ticket": {
    "operation": "elevenlabs.agents_create_manual_triage_ticket",
    "account": "work",
    "target": "ticket_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "tickets",
        "ticket_3"
      ],
      "after": {
        "issue_id": "ticket_3",
        "title": "Fixture ticket",
        "description": "Synthetic ticket",
        "comments": []
      }
    }
  },
  "mcp:agents_create_mcp_server": {
    "operation": "elevenlabs.agents_create_mcp_server",
    "account": "work",
    "target": "mcp_server_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "mcp_servers",
        "mcp_server_2"
      ],
      "after": {
        "mcp_server_id": "mcp_server_2",
        "name": "Fixture server",
        "url": "https://mcp.example.test",
        "agent_id": null
      }
    }
  },
  "mcp:agents_create_merge_proposal": {
    "operation": "elevenlabs.agents_create_merge_proposal",
    "account": "work",
    "target": "merge_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "merge_proposals",
        "merge_2"
      ],
      "after": {
        "merge_proposal_id": "merge_2",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": null
      }
    }
  },
  "mcp:agents_create_phone_number": {
    "operation": "elevenlabs.agents_create_phone_number",
    "account": "work",
    "target": "phone_number_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "phone_numbers",
        "phone_number_2"
      ],
      "after": {
        "phone_number_id": "phone_number_2",
        "phone_number": "+15550100",
        "label": "Fixture number"
      }
    }
  },
  "mcp:agents_create_procedure": {
    "operation": "elevenlabs.agents_create_procedure",
    "account": "work",
    "target": "procedure_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "procedures",
        "procedure_2"
      ],
      "after": {
        "procedure_id": "procedure_2",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "private",
        "draft": {
          "procedure_id": "procedure_2",
          "agent_id": "agent_1",
          "name": "Fixture procedure",
          "visibility": "private"
        }
      }
    }
  },
  "mcp:agents_create_pronunciation_dictionary": {
    "operation": "elevenlabs.agents_create_pronunciation_dictionary",
    "account": "work",
    "target": "dictionary_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "pronunciation_dictionaries",
        "dictionary_2"
      ],
      "after": {
        "pronunciation_dictionary_id": "dictionary_2",
        "name": "Fixture dictionary",
        "language": "en",
        "rules": {}
      }
    }
  },
  "mcp:agents_create_secret": {
    "operation": "elevenlabs.agents_create_secret",
    "account": "work",
    "target": "secret_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "secrets",
        "secret_2"
      ],
      "after": {
        "secret_id": "secret_2",
        "agent_id": null,
        "name": "FIXTURE_SECRET",
        "value": "synthetic-fixture-value"
      }
    }
  },
  "mcp:agents_create_simulation_test": {
    "operation": "elevenlabs.agents_create_simulation_test",
    "account": "work",
    "target": "test_4",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_4"
      ],
      "after": {
        "test_id": "test_4",
        "name": "Fixture simulation test",
        "agent_id": "agent_1"
      }
    }
  },
  "mcp:agents_create_test": {
    "operation": "elevenlabs.agents_create_test",
    "account": "work",
    "target": "test_4",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_4"
      ],
      "after": {
        "test_id": "test_4",
        "name": "Fixture test",
        "agent_id": "agent_1"
      }
    }
  },
  "mcp:agents_create_test_folder": {
    "operation": "elevenlabs.agents_create_test_folder",
    "account": "work",
    "target": "test_folder_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "test_folders",
        "test_folder_2"
      ],
      "after": {
        "folder_id": "test_folder_2",
        "name": "Fixture test folder",
        "test_ids": []
      }
    }
  },
  "mcp:agents_create_tool": {
    "operation": "elevenlabs.agents_create_tool",
    "account": "work",
    "target": "tool_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tools",
        "tool_3"
      ],
      "after": {
        "tool_id": "tool_3",
        "agent_id": "agent_1",
        "name": "Fixture tool",
        "description": "Synthetic tool"
      }
    }
  },
  "mcp:agents_create_triage_ticket": {
    "operation": "elevenlabs.agents_create_triage_ticket",
    "account": "work",
    "target": "ticket_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "tickets",
        "ticket_3"
      ],
      "after": {
        "issue_id": "ticket_3",
        "title": "Fixture triage ticket",
        "description": "",
        "comments": []
      }
    }
  },
  "mcp:agents_delete": {
    "operation": "elevenlabs.agents_delete",
    "account": "work",
    "target": "agent_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_2"
      ],
      "before": {
        "agent_id": "agent_2",
        "name": "Fixture Agent Two",
        "tags": [],
        "archived": false,
        "branch_id": "main",
        "documents": [],
        "created_at_unix_secs": 1794900100,
        "prompt": "Fixture prompt two.",
        "language": "en"
      }
    }
  },
  "mcp:agents_delete_draft": {
    "operation": "elevenlabs.agents_delete_draft",
    "account": "work",
    "target": "draft_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "drafts",
        "draft_1"
      ],
      "before": {
        "draft_id": "draft_1",
        "agent_id": "agent_1",
        "name": "Fixture draft",
        "published": false
      }
    }
  },
  "mcp:agents_delete_kb_document": {
    "operation": "elevenlabs.agents_delete_kb_document",
    "account": "work",
    "target": "doc_faq",
    "state": {
      "path": [
        "accounts",
        "work",
        "documents"
      ],
      "before": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        }
      ],
      "after": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        }
      ]
    }
  },
  "mcp:agents_delete_mcp_server": {
    "operation": "elevenlabs.agents_delete_mcp_server",
    "account": "work",
    "target": "mcp_server_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "mcp_servers",
        "mcp_server_1"
      ],
      "before": {
        "mcp_server_id": "mcp_server_1",
        "agent_id": "agent_1",
        "name": "Fixture server",
        "url": "https://mcp-initial.example.test"
      }
    }
  },
  "mcp:agents_delete_phone_number": {
    "operation": "elevenlabs.agents_delete_phone_number",
    "account": "work",
    "target": "phone_number_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "phone_numbers",
        "phone_number_1"
      ],
      "before": {
        "phone_number_id": "phone_number_1",
        "phone_number": "+15550101",
        "label": "Fixture number"
      }
    }
  },
  "mcp:agents_delete_procedure": {
    "operation": "elevenlabs.agents_delete_procedure",
    "account": "work",
    "target": "procedure_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "procedures",
        "procedure_1"
      ],
      "before": {
        "procedure_id": "procedure_1",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "private",
        "draft": {
          "procedure_id": "procedure_1",
          "agent_id": "agent_1",
          "name": "Fixture procedure draft",
          "visibility": "private"
        }
      }
    }
  },
  "mcp:agents_delete_procedure_draft": {
    "operation": "elevenlabs.agents_delete_procedure_draft",
    "account": "work",
    "target": "procedure_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "procedures",
        "procedure_1"
      ],
      "before": {
        "procedure_id": "procedure_1",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "private",
        "draft": {
          "procedure_id": "procedure_1",
          "agent_id": "agent_1",
          "name": "Fixture procedure draft",
          "visibility": "private"
        }
      },
      "after": {
        "procedure_id": "procedure_1",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "private"
      }
    }
  },
  "mcp:agents_delete_test": {
    "operation": "elevenlabs.agents_delete_test",
    "account": "work",
    "target": "test_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_1"
      ],
      "before": {
        "test_id": "test_1",
        "name": "Fixture test one",
        "agent_id": "agent_1"
      }
    }
  },
  "mcp:agents_delete_tool": {
    "operation": "elevenlabs.agents_delete_tool",
    "account": "work",
    "target": "tool_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tools",
        "tool_1"
      ],
      "before": {
        "tool_id": "tool_1",
        "agent_id": "agent_1",
        "name": "Fixture tool",
        "description": "Synthetic tool",
        "code": "return 1"
      }
    }
  },
  "mcp:agents_delete_triage_ticket": {
    "operation": "elevenlabs.agents_delete_triage_ticket",
    "account": "work",
    "target": "ticket_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "tickets",
        "ticket_2"
      ],
      "before": {
        "issue_id": "ticket_2",
        "comments": []
      }
    }
  },
  "mcp:agents_delete_workflow_element": {
    "operation": "elevenlabs.agents_delete_workflow_element",
    "account": "work",
    "target": "node_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "workflows",
        "workflow_1"
      ],
      "before": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      },
      "after": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      }
    }
  },
  "mcp:agents_detach_kb_document": {
    "operation": "elevenlabs.agents_detach_kb_document",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      }
    }
  },
  "mcp:agents_detach_test": {
    "operation": "elevenlabs.agents_detach_test",
    "account": "work",
    "target": "test_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_1"
      ],
      "before": {
        "test_id": "test_1",
        "name": "Fixture test one",
        "agent_id": "agent_1"
      },
      "after": {
        "test_id": "test_1",
        "name": "Fixture test one",
        "agent_id": null
      }
    }
  },
  "mcp:agents_detach_tool": {
    "operation": "elevenlabs.agents_detach_tool",
    "account": "work",
    "target": "tool_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tools",
        "tool_1"
      ],
      "before": {
        "tool_id": "tool_1",
        "agent_id": "agent_1",
        "name": "Fixture tool",
        "description": "Synthetic tool",
        "code": "return 1"
      },
      "after": {
        "tool_id": "tool_1",
        "agent_id": null,
        "name": "Fixture tool",
        "description": "Synthetic tool",
        "code": "return 1"
      }
    }
  },
  "mcp:agents_disable_built_in_tool": {
    "operation": "elevenlabs.agents_disable_built_in_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "disabled_tools": [
          "fixture_tool"
        ]
      }
    }
  },
  "mcp:agents_duplicate": {
    "operation": "elevenlabs.agents_duplicate",
    "account": "work",
    "target": "agent_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_3"
      ],
      "after": {
        "agent_id": "agent_3",
        "name": "Fixture duplicate",
        "tags": [],
        "archived": false,
        "branch_id": "main",
        "documents": [],
        "created_at_unix_secs": 1795000000,
        "language": "en",
        "duplicated_from": "agent_1"
      }
    }
  },
  "mcp:agents_duplicate_test": {
    "operation": "elevenlabs.agents_duplicate_test",
    "account": "work",
    "target": "test_4",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_4"
      ],
      "after": {
        "test_id": "test_4",
        "name": "Fixture test copy",
        "agent_id": null
      }
    }
  },
  "mcp:agents_edit_string_field": {
    "operation": "elevenlabs.agents_edit_string_field",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Synthetic prompt one.",
        "language": "en"
      }
    }
  },
  "mcp:agents_generate": {
    "operation": "elevenlabs.agents_generate",
    "account": "work",
    "target": "agent_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_3"
      ],
      "after": {
        "agent_id": "agent_3",
        "name": "Fixture generated",
        "tags": [],
        "archived": false,
        "branch_id": "main",
        "documents": [],
        "created_at_unix_secs": 1795000000,
        "prompt": "Generate a fixture agent",
        "language": "en"
      }
    }
  },
  "mcp:agents_generate_test_from_conversation": {
    "operation": "elevenlabs.agents_generate_test_from_conversation",
    "account": "work",
    "target": "test_4",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_4"
      ],
      "after": {
        "test_id": "test_4",
        "name": "Fixture generated test",
        "agent_id": null,
        "source_conversation_id": "conv_work_1"
      }
    }
  },
  "mcp:agents_get_signed_url": {
    "operation": "elevenlabs.agents_get_signed_url",
    "account": "work",
    "target": "conv_work_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "signed_urls",
        "conv_work_1"
      ],
      "after": {
        "conversation_id": "conv_work_1",
        "url": "https://elevenlabsusercontent.com/conv_work_1.mp3"
      }
    }
  },
  "mcp:agents_merge_branch": {
    "operation": "elevenlabs.agents_merge_branch",
    "account": "work",
    "target": "fixture_branch",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "branches",
        "fixture_branch"
      ],
      "before": {
        "branch_id": "fixture_branch",
        "agent_id": "agent_1",
        "name": "Fixture branch",
        "merged": false,
        "rebased": false
      },
      "after": {
        "branch_id": "fixture_branch",
        "agent_id": "agent_1",
        "name": "Fixture branch",
        "merged": true,
        "rebased": false
      }
    }
  },
  "mcp:agents_merge_merge_proposal": {
    "operation": "elevenlabs.agents_merge_merge_proposal",
    "account": "work",
    "target": "merge_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "merge_proposals",
        "merge_1"
      ],
      "before": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": null
      },
      "after": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "merged",
        "comments": [],
        "reviewer_id": null
      }
    }
  },
  "mcp:agents_move_tests": {
    "operation": "elevenlabs.agents_move_tests",
    "account": "work",
    "target": "test_folder_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "test_folders",
        "test_folder_1"
      ],
      "before": {
        "folder_id": "test_folder_1",
        "name": "Fixture test folder",
        "test_ids": []
      },
      "after": {
        "folder_id": "test_folder_1",
        "name": "Fixture test folder",
        "test_ids": [
          "test_1"
        ]
      }
    }
  },
  "mcp:agents_outbound_call": {
    "operation": "elevenlabs.agents_outbound_call",
    "account": "work",
    "target": "call_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "calls",
        "call_1"
      ],
      "after": {
        "call_id": "call_1",
        "agent_id": "agent_1",
        "to_number": "+15550100",
        "prompt": "Synthetic outbound call",
        "status": "queued"
      }
    }
  },
  "mcp:agents_publish_draft": {
    "operation": "elevenlabs.agents_publish_draft",
    "account": "work",
    "target": "draft_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "drafts",
        "draft_1"
      ],
      "before": {
        "draft_id": "draft_1",
        "agent_id": "agent_1",
        "name": "Fixture draft",
        "published": false
      },
      "after": {
        "draft_id": "draft_1",
        "agent_id": "agent_1",
        "name": "Fixture draft",
        "published": true
      }
    }
  },
  "mcp:agents_rebase_branch": {
    "operation": "elevenlabs.agents_rebase_branch",
    "account": "work",
    "target": "fixture_branch",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "branches",
        "fixture_branch"
      ],
      "before": {
        "branch_id": "fixture_branch",
        "agent_id": "agent_1",
        "name": "Fixture branch",
        "merged": false,
        "rebased": false
      },
      "after": {
        "branch_id": "fixture_branch",
        "agent_id": "agent_1",
        "name": "Fixture branch",
        "merged": false,
        "rebased": true
      }
    }
  },
  "mcp:agents_remove_pronunciation_dictionary_rules": {
    "operation": "elevenlabs.agents_remove_pronunciation_dictionary_rules",
    "account": "work",
    "target": "dictionary_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "pronunciation_dictionaries",
        "dictionary_1"
      ],
      "before": {
        "pronunciation_dictionary_id": "dictionary_1",
        "name": "Fixture dictionary",
        "language": "en",
        "rules": {
          "rule_1": {
            "word": "fixture",
            "replacement": "synthetic"
          }
        }
      },
      "after": {
        "pronunciation_dictionary_id": "dictionary_1",
        "name": "Fixture dictionary",
        "language": "en",
        "rules": {}
      }
    }
  },
  "mcp:agents_request_merge_proposal_review": {
    "operation": "elevenlabs.agents_request_merge_proposal_review",
    "account": "work",
    "target": "merge_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "merge_proposals",
        "merge_1"
      ],
      "before": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": null
      },
      "after": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": "user_1"
      }
    }
  },
  "mcp:agents_resolve_conversation": {
    "operation": "elevenlabs.agents_resolve_conversation",
    "account": "work",
    "target": "conv_work_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "conversations"
      ],
      "before": [
        {
          "conversation_id": "conv_work_1",
          "start_time_unix_secs": 1794996900,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound"
        },
        {
          "conversation_id": "conv_work_2",
          "start_time_unix_secs": 1795006200,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "failed",
          "call_successful": "failure",
          "direction": "outbound"
        },
        {
          "conversation_id": "conv_work_3",
          "start_time_unix_secs": 1795078800,
          "agent_id": "agent_2",
          "agent_name": "Fixture Agent Two",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound"
        }
      ],
      "after": [
        {
          "conversation_id": "conv_work_1",
          "start_time_unix_secs": 1794996900,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound",
          "resolved": true
        },
        {
          "conversation_id": "conv_work_2",
          "start_time_unix_secs": 1795006200,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "failed",
          "call_successful": "failure",
          "direction": "outbound"
        },
        {
          "conversation_id": "conv_work_3",
          "start_time_unix_secs": 1795078800,
          "agent_id": "agent_2",
          "agent_name": "Fixture Agent Two",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound"
        }
      ]
    }
  },
  "mcp:agents_retry_batch_call": {
    "operation": "elevenlabs.agents_retry_batch_call",
    "account": "work",
    "target": "batch_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "batches",
        "batch_2"
      ],
      "before": {
        "batch_id": "batch_2",
        "status": "running"
      },
      "after": {
        "batch_id": "batch_2",
        "status": "retrying"
      }
    }
  },
  "mcp:agents_review_merge_proposal": {
    "operation": "elevenlabs.agents_review_merge_proposal",
    "account": "work",
    "target": "merge_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "merge_proposals",
        "merge_1"
      ],
      "before": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": null
      },
      "after": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": null,
        "review": "approved"
      }
    }
  },
  "mcp:agents_run_attached_tests": {
    "operation": "elevenlabs.agents_run_attached_tests",
    "account": "work",
    "target": "test_run_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "testRuns",
        "test_run_1"
      ],
      "after": {
        "run_id": "test_run_1",
        "agent_id": "agent_1",
        "tests": [
          "test_1"
        ],
        "credits": 1
      }
    }
  },
  "mcp:agents_run_tests": {
    "operation": "elevenlabs.agents_run_tests",
    "account": "work",
    "target": "test_run_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "testRuns",
        "test_run_1"
      ],
      "after": {
        "run_id": "test_run_1",
        "agent_id": "agent_2",
        "tests": [
          "test_3"
        ],
        "credits": 1
      }
    }
  },
  "mcp:agents_submit_batch_call": {
    "operation": "elevenlabs.agents_submit_batch_call",
    "account": "work",
    "target": "batch_3",
    "state": {
      "path": [
        "accounts",
        "work",
        "batches",
        "batch_3"
      ],
      "after": {
        "batch_id": "batch_3",
        "status": "queued",
        "agent_id": "agent_1",
        "recipients": [
          "+15550100"
        ]
      }
    }
  },
  "mcp:agents_update": {
    "operation": "elevenlabs.agents_update",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Raw triage v3",
        "tags": [
          "raw"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      }
    }
  },
  "mcp:agents_update_agent_behavior": {
    "operation": "elevenlabs.agents_update_agent_behavior",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "behavior": "fixture",
        "updated_agent_behavior": true
      }
    }
  },
  "mcp:agents_update_analysis": {
    "operation": "elevenlabs.agents_update_analysis",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "analysis": {
          "fixture": true
        },
        "updated_analysis": true
      }
    }
  },
  "mcp:agents_update_branch": {
    "operation": "elevenlabs.agents_update_branch",
    "account": "work",
    "target": "fixture_branch",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "branches",
        "fixture_branch"
      ],
      "before": {
        "branch_id": "fixture_branch",
        "agent_id": "agent_1",
        "name": "Fixture branch",
        "merged": false,
        "rebased": false
      },
      "after": {
        "branch_id": "fixture_branch",
        "agent_id": "agent_1",
        "name": "Fixture branch updated",
        "merged": false,
        "rebased": false
      }
    }
  },
  "mcp:agents_update_client_overrides": {
    "operation": "elevenlabs.agents_update_client_overrides",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "overrides": {
          "fixture": true
        },
        "updated_client_overrides": true
      }
    }
  },
  "mcp:agents_update_code_tool": {
    "operation": "elevenlabs.agents_update_code_tool",
    "account": "work",
    "target": "tool_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tools",
        "tool_1"
      ],
      "before": {
        "tool_id": "tool_1",
        "agent_id": "agent_1",
        "name": "Fixture tool",
        "description": "Synthetic tool",
        "code": "return 1"
      },
      "after": {
        "tool_id": "tool_1",
        "agent_id": "agent_1",
        "name": "Fixture tool",
        "description": "Synthetic tool",
        "code": "return 2"
      }
    }
  },
  "mcp:agents_update_conversation": {
    "operation": "elevenlabs.agents_update_conversation",
    "account": "work",
    "target": "conv_work_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "conversations"
      ],
      "before": [
        {
          "conversation_id": "conv_work_1",
          "start_time_unix_secs": 1794996900,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound"
        },
        {
          "conversation_id": "conv_work_2",
          "start_time_unix_secs": 1795006200,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "failed",
          "call_successful": "failure",
          "direction": "outbound"
        },
        {
          "conversation_id": "conv_work_3",
          "start_time_unix_secs": 1795078800,
          "agent_id": "agent_2",
          "agent_name": "Fixture Agent Two",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound"
        }
      ],
      "after": [
        {
          "conversation_id": "conv_work_1",
          "start_time_unix_secs": 1794996900,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound",
          "metadata": {
            "fixture": true
          }
        },
        {
          "conversation_id": "conv_work_2",
          "start_time_unix_secs": 1795006200,
          "agent_id": "agent_1",
          "agent_name": "Fixture Agent One",
          "status": "failed",
          "call_successful": "failure",
          "direction": "outbound"
        },
        {
          "conversation_id": "conv_work_3",
          "start_time_unix_secs": 1795078800,
          "agent_id": "agent_2",
          "agent_name": "Fixture Agent Two",
          "status": "done",
          "call_successful": "success",
          "direction": "inbound"
        }
      ]
    }
  },
  "mcp:agents_update_draft": {
    "operation": "elevenlabs.agents_update_draft",
    "account": "work",
    "target": "draft_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "drafts",
        "draft_1"
      ],
      "before": {
        "draft_id": "draft_1",
        "agent_id": "agent_1",
        "name": "Fixture draft",
        "published": false
      },
      "after": {
        "draft_id": "draft_1",
        "agent_id": "agent_1",
        "name": "Fixture updated draft",
        "published": false
      }
    }
  },
  "mcp:agents_update_end_call_tool": {
    "operation": "elevenlabs.agents_update_end_call_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "enabled": true,
        "updated_end_call_tool": true
      }
    }
  },
  "mcp:agents_update_guardrails": {
    "operation": "elevenlabs.agents_update_guardrails",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "guardrails": {
          "fixture": true
        },
        "updated_guardrails": true
      }
    }
  },
  "mcp:agents_update_kb_document": {
    "operation": "elevenlabs.agents_update_kb_document",
    "account": "work",
    "target": "doc_faq",
    "state": {
      "path": [
        "accounts",
        "work",
        "documents"
      ],
      "before": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ",
          "type": "url",
          "created_at_unix_secs": 1794910000
        }
      ],
      "after": [
        {
          "documentation_id": "doc_handover",
          "name": "Handover guide",
          "type": "text",
          "created_at_unix_secs": 1794900000
        },
        {
          "documentation_id": "doc_faq",
          "name": "FAQ updated",
          "type": "url",
          "created_at_unix_secs": 1794910000
        }
      ]
    }
  },
  "mcp:agents_update_keypad_tone_tool": {
    "operation": "elevenlabs.agents_update_keypad_tone_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "enabled": true,
        "updated_keypad_tone_tool": true
      }
    }
  },
  "mcp:agents_update_language_detection_tool": {
    "operation": "elevenlabs.agents_update_language_detection_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "enabled": true,
        "updated_language_detection_tool": true
      }
    }
  },
  "mcp:agents_update_language_presets": {
    "operation": "elevenlabs.agents_update_language_presets",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "presets": [
          "en"
        ],
        "updated_language_presets": true
      }
    }
  },
  "mcp:agents_update_mcp_server": {
    "operation": "elevenlabs.agents_update_mcp_server",
    "account": "work",
    "target": "mcp_server_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "mcp_servers",
        "mcp_server_1"
      ],
      "before": {
        "mcp_server_id": "mcp_server_1",
        "agent_id": "agent_1",
        "name": "Fixture server",
        "url": "https://mcp-initial.example.test"
      },
      "after": {
        "mcp_server_id": "mcp_server_1",
        "agent_id": "agent_1",
        "name": "Fixture server",
        "url": "https://mcp.example.test"
      }
    }
  },
  "mcp:agents_update_merge_proposal": {
    "operation": "elevenlabs.agents_update_merge_proposal",
    "account": "work",
    "target": "merge_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "merge_proposals",
        "merge_1"
      ],
      "before": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge proposal",
        "state": "open",
        "comments": [],
        "reviewer_id": null
      },
      "after": {
        "merge_proposal_id": "merge_1",
        "agent_id": "agent_1",
        "source_branch_id": "fixture_branch",
        "target_branch_id": "main",
        "title": "Fixture merge updated",
        "state": "open",
        "comments": [],
        "reviewer_id": null
      }
    }
  },
  "mcp:agents_update_operations": {
    "operation": "elevenlabs.agents_update_operations",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "operations": {
          "fixture": true
        },
        "updated_operations": true
      }
    }
  },
  "mcp:agents_update_phone_number": {
    "operation": "elevenlabs.agents_update_phone_number",
    "account": "work",
    "target": "phone_number_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "phone_numbers",
        "phone_number_1"
      ],
      "before": {
        "phone_number_id": "phone_number_1",
        "phone_number": "+15550101",
        "label": "Fixture number"
      },
      "after": {
        "phone_number_id": "phone_number_1",
        "phone_number": "+15550101",
        "label": "Fixture number updated"
      }
    }
  },
  "mcp:agents_update_procedure_draft": {
    "operation": "elevenlabs.agents_update_procedure_draft",
    "account": "work",
    "target": "procedure_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "procedures",
        "procedure_1"
      ],
      "before": {
        "procedure_id": "procedure_1",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "private",
        "draft": {
          "procedure_id": "procedure_1",
          "agent_id": "agent_1",
          "name": "Fixture procedure draft",
          "visibility": "private"
        }
      },
      "after": {
        "procedure_id": "procedure_1",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "private",
        "draft": {
          "procedure_id": "procedure_1",
          "agent_id": "agent_1",
          "name": "Fixture updated procedure",
          "visibility": "private"
        }
      }
    }
  },
  "mcp:agents_update_procedure_visibility": {
    "operation": "elevenlabs.agents_update_procedure_visibility",
    "account": "work",
    "target": "procedure_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "procedures",
        "procedure_1"
      ],
      "before": {
        "procedure_id": "procedure_1",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "private",
        "draft": {
          "procedure_id": "procedure_1",
          "agent_id": "agent_1",
          "name": "Fixture procedure draft",
          "visibility": "private"
        }
      },
      "after": {
        "procedure_id": "procedure_1",
        "agent_id": "agent_1",
        "name": "Fixture procedure",
        "visibility": "public",
        "draft": {
          "procedure_id": "procedure_1",
          "agent_id": "agent_1",
          "name": "Fixture procedure draft",
          "visibility": "private"
        }
      }
    }
  },
  "mcp:agents_update_prompt_settings": {
    "operation": "elevenlabs.agents_update_prompt_settings",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "settings": {
          "fixture": true
        },
        "updated_prompt_settings": true
      }
    }
  },
  "mcp:agents_update_secret": {
    "operation": "elevenlabs.agents_update_secret",
    "account": "work",
    "target": "secret_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "secrets",
        "secret_1"
      ],
      "before": {
        "secret_id": "secret_1",
        "agent_id": "agent_1",
        "name": "FIXTURE_SECRET_ONE",
        "value": "synthetic-fixture-value"
      },
      "after": {
        "secret_id": "secret_1",
        "agent_id": "agent_1",
        "name": "FIXTURE_SECRET_ONE",
        "value": "synthetic-fixture-updated"
      }
    }
  },
  "mcp:agents_update_settings": {
    "operation": "elevenlabs.agents_update_settings",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "settings": {
          "fixture": true
        },
        "updated_settings": true
      }
    }
  },
  "mcp:agents_update_skip_turn_tool": {
    "operation": "elevenlabs.agents_update_skip_turn_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "enabled": true,
        "updated_skip_turn_tool": true
      }
    }
  },
  "mcp:agents_update_speech_recognition": {
    "operation": "elevenlabs.agents_update_speech_recognition",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "settings": {
          "fixture": true
        },
        "updated_speech_recognition": true
      }
    }
  },
  "mcp:agents_update_subagents": {
    "operation": "elevenlabs.agents_update_subagents",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "subagents": [
          "agent_2"
        ],
        "updated_subagents": true
      }
    }
  },
  "mcp:agents_update_test": {
    "operation": "elevenlabs.agents_update_test",
    "account": "work",
    "target": "test_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tests",
        "test_1"
      ],
      "before": {
        "test_id": "test_1",
        "name": "Fixture test one",
        "agent_id": "agent_1"
      },
      "after": {
        "test_id": "test_1",
        "name": "Fixture updated test",
        "agent_id": "agent_1"
      }
    }
  },
  "mcp:agents_update_tool": {
    "operation": "elevenlabs.agents_update_tool",
    "account": "work",
    "target": "tool_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tools",
        "tool_1"
      ],
      "before": {
        "tool_id": "tool_1",
        "agent_id": "agent_1",
        "name": "Fixture tool",
        "description": "Synthetic tool",
        "code": "return 1"
      },
      "after": {
        "tool_id": "tool_1",
        "agent_id": "agent_1",
        "name": "Fixture tool",
        "description": "Updated fixture tool",
        "code": "return 1"
      }
    }
  },
  "mcp:agents_update_transfer_to_agent_tool": {
    "operation": "elevenlabs.agents_update_transfer_to_agent_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "target_agent_id": "agent_2",
        "updated_transfer_to_agent_tool": true
      }
    }
  },
  "mcp:agents_update_transfer_to_number_tool": {
    "operation": "elevenlabs.agents_update_transfer_to_number_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "number": "+15550100",
        "updated_transfer_to_number_tool": true
      }
    }
  },
  "mcp:agents_update_triage_ticket": {
    "operation": "elevenlabs.agents_update_triage_ticket",
    "account": "work",
    "target": "ticket_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "tickets",
        "ticket_1"
      ],
      "before": {
        "issue_id": "ticket_1",
        "comments": []
      },
      "after": {
        "issue_id": "ticket_1",
        "comments": [],
        "status": "updated"
      }
    }
  },
  "mcp:agents_update_turn_taking": {
    "operation": "elevenlabs.agents_update_turn_taking",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "settings": {
          "fixture": true
        },
        "updated_turn_taking": true
      }
    }
  },
  "mcp:agents_update_voice": {
    "operation": "elevenlabs.agents_update_voice",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "voice_id": "voice_custom",
        "updated_voice": true
      }
    }
  },
  "mcp:agents_update_voicemail_detection_tool": {
    "operation": "elevenlabs.agents_update_voicemail_detection_tool",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "enabled": true,
        "updated_voicemail_detection_tool": true
      }
    }
  },
  "mcp:agents_update_whatsapp_account": {
    "operation": "elevenlabs.agents_update_whatsapp_account",
    "account": "work",
    "target": "whatsapp_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "whatsapp_accounts",
        "whatsapp_1"
      ],
      "before": {
        "whatsapp_account_id": "whatsapp_1",
        "name": "Fixture WhatsApp"
      },
      "after": {
        "whatsapp_account_id": "whatsapp_1",
        "name": "Fixture WhatsApp updated"
      }
    }
  },
  "mcp:agents_update_widget": {
    "operation": "elevenlabs.agents_update_widget",
    "account": "work",
    "target": "agent_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "agents",
        "agent_1"
      ],
      "before": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en"
      },
      "after": {
        "agent_id": "agent_1",
        "name": "Fixture Agent One",
        "tags": [
          "fixture"
        ],
        "archived": false,
        "branch_id": "main",
        "documents": [
          "doc_handover",
          "doc_faq"
        ],
        "created_at_unix_secs": 1794900000,
        "prompt": "Fixture prompt one.",
        "language": "en",
        "widget": {
          "fixture": true
        },
        "updated_widget": true
      }
    }
  },
  "mcp:agents_update_workflow": {
    "operation": "elevenlabs.agents_update_workflow",
    "account": "work",
    "target": "workflow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "workflows",
        "workflow_1"
      ],
      "before": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      },
      "after": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow updated",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      }
    }
  },
  "mcp:agents_update_workflow_edge": {
    "operation": "elevenlabs.agents_update_workflow_edge",
    "account": "work",
    "target": "edge_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "workflows",
        "workflow_1"
      ],
      "before": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      },
      "after": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "fixture"
          }
        }
      }
    }
  },
  "mcp:agents_update_workflow_node": {
    "operation": "elevenlabs.agents_update_workflow_node",
    "account": "work",
    "target": "node_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "workflows",
        "workflow_1"
      ],
      "before": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      },
      "after": {
        "workflow_id": "workflow_1",
        "agent_id": "agent_1",
        "name": "Fixture workflow",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "fixture",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        }
      }
    }
  },
  "mcp:creative_add_brand_kit_item": {
    "operation": "elevenlabs.creative_add_brand_kit_item",
    "account": "work",
    "target": "item_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "brand_kits",
        "brand_kit_1"
      ],
      "before": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#123456"
          }
        }
      },
      "after": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#123456"
          },
          "item_2": {
            "item_id": "item_2",
            "type": "color",
            "value": "#123456"
          }
        }
      }
    }
  },
  "mcp:creative_add_flow_asset_node": {
    "operation": "elevenlabs.creative_add_flow_asset_node",
    "account": "work",
    "target": "asset_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [
          "asset_1"
        ],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_add_flow_node": {
    "operation": "elevenlabs.creative_add_flow_node",
    "account": "work",
    "target": "node_4",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_4": {
            "node_id": "node_4",
            "label": "fixture",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_attach_reference_file": {
    "operation": "elevenlabs.creative_attach_reference_file",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [
          {
            "name": "fixture-reference.txt",
            "url": "https://example.test/fixture-reference.txt"
          }
        ],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_connect_flow_nodes": {
    "operation": "elevenlabs.creative_connect_flow_nodes",
    "account": "work",
    "target": "edge_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          },
          "edge_2": {
            "edge_id": "edge_2",
            "source_node_id": "node_1",
            "target_node_id": "node_2",
            "label": "fixture"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_create_asset_upload": {
    "operation": "elevenlabs.creative_create_asset_upload",
    "account": "work",
    "target": "asset_upload_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "asset_uploads",
        "asset_upload_2"
      ],
      "after": {
        "asset_id": "asset_upload_2",
        "name": "fixture-upload.txt",
        "mime_type": "text/plain",
        "bytes": 16,
        "finalized": false
      }
    }
  },
  "mcp:creative_create_brand_kit": {
    "operation": "elevenlabs.creative_create_brand_kit",
    "account": "work",
    "target": "brand_kit_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "brand_kits",
        "brand_kit_2"
      ],
      "after": {
        "brand_kit_id": "brand_kit_2",
        "name": "Fixture brand kit",
        "items": {}
      }
    }
  },
  "mcp:creative_create_brand_kit_from_website": {
    "operation": "elevenlabs.creative_create_brand_kit_from_website",
    "account": "work",
    "target": "brand_kit_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "brand_kits",
        "brand_kit_2"
      ],
      "after": {
        "brand_kit_id": "brand_kit_2",
        "name": "https://example.test/brand",
        "source_url": "https://example.test/brand",
        "items": {}
      }
    }
  },
  "mcp:creative_create_flow": {
    "operation": "elevenlabs.creative_create_flow",
    "account": "work",
    "target": "flow_2",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_2"
      ],
      "after": {
        "flow_id": "flow_2",
        "name": "Fixture flow",
        "nodes": {},
        "edges": {},
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_delete_brand_kit": {
    "operation": "elevenlabs.creative_delete_brand_kit",
    "account": "work",
    "target": "brand_kit_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "brand_kits",
        "brand_kit_1"
      ],
      "before": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#123456"
          }
        }
      }
    }
  },
  "mcp:creative_delete_brand_kit_item": {
    "operation": "elevenlabs.creative_delete_brand_kit_item",
    "account": "work",
    "target": "item_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "brand_kits",
        "brand_kit_1"
      ],
      "before": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#123456"
          }
        }
      },
      "after": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {}
      }
    }
  },
  "mcp:creative_delete_flow_nodes": {
    "operation": "elevenlabs.creative_delete_flow_nodes",
    "account": "work",
    "target": "node_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_design_voice": {
    "operation": "elevenlabs.creative_design_voice",
    "account": "work",
    "target": "voice_generated_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generatedVoices",
        "voice_generated_1"
      ],
      "after": {
        "generated_voice_id": "voice_generated_1",
        "voice_description": "Raw calm voice description.",
        "text": "Raw voice line.",
        "language": "en",
        "credits": 3,
        "previews": [
          {
            "generated_voice_id": "voice_generated_1"
          }
        ]
      }
    }
  },
  "mcp:creative_disconnect_flow_nodes": {
    "operation": "elevenlabs.creative_disconnect_flow_nodes",
    "account": "work",
    "target": "edge_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {},
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_duplicate_flow_nodes": {
    "operation": "elevenlabs.creative_duplicate_flow_nodes",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_4": {
            "node_id": "node_4",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_edit_image": {
    "operation": "elevenlabs.creative_edit_image",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_edit_image",
        "kind": "image-edit",
        "model": "gpt-image-2",
        "prompt": "Raw image edit fixture.",
        "takes": 1,
        "credits": 10,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "image",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
          }
        ]
      }
    }
  },
  "mcp:creative_execute_sandbox": {
    "operation": "elevenlabs.creative_execute_sandbox",
    "account": "work",
    "target": "sandbox_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "sandboxes",
        "sandbox_1"
      ],
      "before": {
        "sandbox_id": "sandbox_1",
        "code": "return 1",
        "language": "javascript",
        "runs": [
          {
            "run_id": "sandbox_run_1",
            "status": "completed"
          }
        ],
        "requested_runs": []
      },
      "after": {
        "sandbox_id": "sandbox_1",
        "code": "return 1",
        "language": "javascript",
        "runs": [
          {
            "run_id": "sandbox_run_1",
            "status": "completed"
          },
          {
            "run_id": "sandbox_run_2",
            "code": "return 1",
            "language": "javascript",
            "status": "completed"
          }
        ],
        "requested_runs": []
      }
    }
  },
  "mcp:creative_finalize_asset_upload": {
    "operation": "elevenlabs.creative_finalize_asset_upload",
    "account": "work",
    "target": "asset_upload_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "asset_uploads",
        "asset_upload_1"
      ],
      "before": {
        "asset_id": "asset_upload_1",
        "name": "fixture-upload.txt",
        "mime_type": "text/plain",
        "bytes": 16,
        "finalized": false
      },
      "after": {
        "asset_id": "asset_upload_1",
        "name": "fixture-upload.txt",
        "mime_type": "text/plain",
        "bytes": 16,
        "finalized": true
      }
    }
  },
  "mcp:creative_generate_image": {
    "operation": "elevenlabs.creative_generate_image",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_generate_image",
        "kind": "image",
        "model": "gpt-image-2",
        "prompt": "Raw image fixture.",
        "takes": 1,
        "credits": 8,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "image",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
          }
        ]
      }
    }
  },
  "mcp:creative_generate_in_flow": {
    "operation": "elevenlabs.creative_generate_in_flow",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [
          {
            "prompt": "Fixture in-flow generation"
          }
        ],
        "runs": []
      }
    }
  },
  "mcp:creative_generate_speech": {
    "operation": "elevenlabs.creative_generate_speech",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_generate_speech",
        "kind": "speech",
        "model": "eleven_v4",
        "prompt": "Raw speech fixture.",
        "voice": "voice_announcer",
        "takes": 1,
        "credits": 12,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "audio",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp3"
          }
        ]
      }
    }
  },
  "mcp:creative_generate_video": {
    "operation": "elevenlabs.creative_generate_video",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_generate_video",
        "kind": "video",
        "model": "bytedance-seedance-v2.5",
        "prompt": "Raw video fixture.",
        "takes": 1,
        "credits": 25,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "video",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp4"
          }
        ]
      }
    }
  },
  "mcp:creative_get_sandbox_run": {
    "operation": "elevenlabs.creative_get_sandbox_run",
    "account": "work",
    "target": "sandbox_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "sandboxes",
        "sandbox_1"
      ],
      "before": {
        "sandbox_id": "sandbox_1",
        "code": "return 1",
        "language": "javascript",
        "runs": [
          {
            "run_id": "sandbox_run_1",
            "status": "completed"
          }
        ],
        "requested_runs": []
      },
      "after": {
        "sandbox_id": "sandbox_1",
        "code": "return 1",
        "language": "javascript",
        "runs": [
          {
            "run_id": "sandbox_run_1",
            "status": "completed"
          }
        ],
        "requested_runs": [
          "sandbox_1"
        ]
      }
    }
  },
  "mcp:creative_run_flow_nodes": {
    "operation": "elevenlabs.creative_run_flow_nodes",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": [
          {
            "run_id": "flow_run_1",
            "node_ids": [
              "node_1"
            ],
            "status": "completed"
          }
        ]
      }
    }
  },
  "mcp:creative_save_designed_voice": {
    "operation": "elevenlabs.creative_save_designed_voice",
    "account": "work",
    "target": "voice_saved_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "savedVoices",
        "voice_saved_1"
      ],
      "after": {
        "voice_id": "voice_saved_1",
        "generated_voice_id": "voice_generated_1",
        "name": "Raw saved voice",
        "description": "Raw saved voice description.",
        "credits": 0
      }
    }
  },
  "mcp:creative_save_view_state": {
    "operation": "elevenlabs.creative_save_view_state",
    "account": "work",
    "target": "view_state_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "view_states",
        "view_state_1"
      ],
      "before": {
        "view_state_id": "view_state_1",
        "state": {
          "fixture": true
        }
      },
      "after": {
        "view_state_id": "view_state_1",
        "state": {
          "fixture": true
        },
        "previous": {
          "fixture": true
        }
      }
    }
  },
  "mcp:creative_transcribe_audio": {
    "operation": "elevenlabs.creative_transcribe_audio",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "generations",
        "flow_1"
      ],
      "after": {
        "flow_id": "flow_1",
        "tool": "creative_transcribe_audio",
        "kind": "transcription",
        "model": "scribe_v3",
        "takes": 1,
        "credits": 5,
        "session_ids": [
          "session_1_1"
        ],
        "links": [
          {
            "generation_id": "gen_1_1",
            "kind": "text",
            "download_url": "https://elevenlabsusercontent.com/flow_1-1.txt"
          }
        ]
      }
    }
  },
  "mcp:creative_update_brand_kit": {
    "operation": "elevenlabs.creative_update_brand_kit",
    "account": "work",
    "target": "brand_kit_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "brand_kits",
        "brand_kit_1"
      ],
      "before": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#123456"
          }
        }
      },
      "after": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture updated brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#123456"
          }
        }
      }
    }
  },
  "mcp:creative_update_brand_kit_item": {
    "operation": "elevenlabs.creative_update_brand_kit_item",
    "account": "work",
    "target": "item_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "brand_kits",
        "brand_kit_1"
      ],
      "before": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#123456"
          }
        }
      },
      "after": {
        "brand_kit_id": "brand_kit_1",
        "name": "Fixture brand kit",
        "items": {
          "item_1": {
            "item_id": "item_1",
            "type": "color",
            "value": "#654321"
          }
        }
      }
    }
  },
  "mcp:creative_update_flow_nodes": {
    "operation": "elevenlabs.creative_update_flow_nodes",
    "account": "work",
    "target": "node_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "fixture",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_update_node": {
    "operation": "elevenlabs.creative_update_node",
    "account": "work",
    "target": "node_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "fixture",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:creative_upload_flow_reference": {
    "operation": "elevenlabs.creative_upload_flow_reference",
    "account": "work",
    "target": "flow_1",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "flows",
        "flow_1"
      ],
      "before": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [],
        "generated": [],
        "runs": []
      },
      "after": {
        "flow_id": "flow_1",
        "name": "Fixture flow",
        "agent_id": "agent_1",
        "nodes": {
          "node_1": {
            "node_id": "node_1",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_2": {
            "node_id": "node_2",
            "label": "initial",
            "type": "fixture_node"
          },
          "node_3": {
            "node_id": "node_3",
            "label": "initial",
            "type": "fixture_node"
          }
        },
        "edges": {
          "edge_1": {
            "edge_id": "edge_1",
            "source_node_id": "node_2",
            "target_node_id": "node_3",
            "label": "initial"
          }
        },
        "asset_ids": [],
        "references": [
          {
            "name": "fixture-reference.txt",
            "url": "https://example.test/fixture-reference.txt"
          }
        ],
        "generated": [],
        "runs": []
      }
    }
  },
  "mcp:get_more_tools": {
    "operation": "elevenlabs.get_more_tools",
    "account": "work",
    "target": "fixture tool",
    "state": {
      "path": [
        "accounts",
        "work",
        "resources",
        "tool_queries",
        "fixture tool"
      ],
      "after": {
        "query": "fixture tool",
        "tools": [
          "agents_list",
          "creative_list_voices"
        ]
      }
    }
  }
}

export const AUTHORED_EXPECTED_RESPONSES: Readonly<Record<string, unknown>> = {
  "commit_speech_generate": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1",
      "session_1_2"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "audio",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp3"
      },
      {
        "generation_id": "gen_1_2",
        "kind": "audio",
        "download_url": "https://elevenlabsusercontent.com/flow_1-2.mp3"
      }
    ],
    "summary": {
      "generations_started": 2,
      "failed": 0
    }
  },
  "commit_image_generate": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "image",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "commit_video_generate": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "video",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp4"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "commit_agent_create": {
    "agent_id": "agent_3"
  },
  "commit_ticket_comment": {
    "issue_id": "ticket_1",
    "comment": "The caller could not hear the agent after the second transfer."
  },
  "commit_kb_attach": {
    "agent_id": "agent_1",
    "document_id": "doc_handover",
    "name": "Handover guide"
  },
  "commit_batch_call_cancel": {
    "batch_id": "batch_1",
    "status": "cancelled"
  },
  "commit_agent_update": {
    "agent_id": "agent_1",
    "name": "Support triage v2"
  },
  "commit_transcribe": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "text",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.txt"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "commit_image_edit": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1",
      "session_1_2"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "image",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
      },
      {
        "generation_id": "gen_1_2",
        "kind": "image",
        "download_url": "https://elevenlabsusercontent.com/flow_1-2.png"
      }
    ],
    "summary": {
      "generations_started": 2,
      "failed": 0
    }
  },
  "commit_voice_design": {
    "generated_voice_id": "voice_generated_1",
    "generated_voice_ids": [
      "voice_generated_1"
    ],
    "previews": [
      {
        "generated_voice_id": "voice_generated_1"
      }
    ]
  },
  "commit_voice_save": {
    "voice_id": "voice_saved_1"
  },
  "commit_agent_test_run": {
    "test_run_ids": [
      "test_run_1"
    ],
    "status": "started"
  },
  "mcp:agents_add_pronunciation_dictionary_rules": {
    "ok": true,
    "pronunciation_dictionary_id": "dictionary_1",
    "rule_ids": [
      "rule_1",
      "rule_2"
    ]
  },
  "mcp:agents_add_triage_ticket_comment": {
    "issue_id": "ticket_2",
    "comment": "Raw ticket comment."
  },
  "mcp:agents_add_triage_ticket_turn_comment": {
    "ok": true,
    "issue_id": "ticket_2",
    "comment": "Synthetic turn comment"
  },
  "mcp:agents_add_workflow_node": {
    "ok": true,
    "node_id": "node_4",
    "workflow_id": "workflow_1"
  },
  "mcp:agents_append_to_string_field": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_attach_kb_document": {
    "agent_id": "agent_2",
    "document_id": "doc_faq",
    "name": "FAQ raw"
  },
  "mcp:agents_attach_test": {
    "ok": true,
    "test_id": "test_2",
    "agent_id": "agent_1"
  },
  "mcp:agents_attach_tool": {
    "ok": true,
    "tool_id": "tool_2",
    "agent_id": "agent_1"
  },
  "mcp:agents_bulk_delete_knowledge_base": {
    "ok": true,
    "documentation_ids": [
      "doc_faq"
    ],
    "deleted": true
  },
  "mcp:agents_bulk_move_knowledge_base": {
    "ok": true,
    "folder_id": "folder_1",
    "document_ids": [
      "doc_faq"
    ]
  },
  "mcp:agents_cancel_batch_call": {
    "batch_id": "batch_2",
    "status": "cancelled"
  },
  "mcp:agents_comment_on_merge_proposal": {
    "ok": true,
    "merge_proposal_id": "merge_1"
  },
  "mcp:agents_compute_kb_rag_index": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_connect_workflow_nodes": {
    "ok": true,
    "edge_id": "edge_2",
    "workflow_id": "workflow_1"
  },
  "mcp:agents_create": {
    "agent_id": "agent_3"
  },
  "mcp:agents_create_branch": {
    "ok": true,
    "branch_id": "branch_4"
  },
  "mcp:agents_create_code_tool": {
    "ok": true,
    "tool_id": "tool_3"
  },
  "mcp:agents_create_deployment": {
    "ok": true,
    "deployment_id": "deployment_1"
  },
  "mcp:agents_create_draft": {
    "ok": true,
    "draft_id": "draft_2"
  },
  "mcp:agents_create_kb_crawl": {
    "ok": true,
    "documentation_id": "doc_3",
    "agent_id": "agent_1"
  },
  "mcp:agents_create_kb_folder": {
    "ok": true,
    "folder_id": "folder_2"
  },
  "mcp:agents_create_kb_text": {
    "ok": true,
    "documentation_id": "doc_3",
    "agent_id": "agent_1"
  },
  "mcp:agents_create_kb_url": {
    "ok": true,
    "documentation_id": "doc_3",
    "agent_id": "agent_1"
  },
  "mcp:agents_create_manual_triage_ticket": {
    "ok": true,
    "issue_id": "ticket_3"
  },
  "mcp:agents_create_mcp_server": {
    "ok": true,
    "mcp_server_id": "mcp_server_2"
  },
  "mcp:agents_create_merge_proposal": {
    "ok": true,
    "merge_proposal_id": "merge_2"
  },
  "mcp:agents_create_phone_number": {
    "ok": true,
    "phone_number_id": "phone_number_2"
  },
  "mcp:agents_create_procedure": {
    "ok": true,
    "procedure_id": "procedure_2"
  },
  "mcp:agents_create_pronunciation_dictionary": {
    "ok": true,
    "pronunciation_dictionary_id": "dictionary_2"
  },
  "mcp:agents_create_secret": {
    "ok": true,
    "secret_id": "secret_2"
  },
  "mcp:agents_create_simulation_test": {
    "ok": true,
    "test_id": "test_4"
  },
  "mcp:agents_create_test": {
    "ok": true,
    "test_id": "test_4"
  },
  "mcp:agents_create_test_folder": {
    "ok": true,
    "folder_id": "test_folder_2"
  },
  "mcp:agents_create_tool": {
    "ok": true,
    "tool_id": "tool_3"
  },
  "mcp:agents_create_triage_ticket": {
    "ok": true,
    "issue_id": "ticket_3"
  },
  "mcp:agents_delete": {
    "ok": true,
    "agent_id": "agent_2",
    "deleted": true
  },
  "mcp:agents_delete_draft": {
    "ok": true,
    "draft_id": "draft_1",
    "deleted": true
  },
  "mcp:agents_delete_kb_document": {
    "ok": true,
    "document_id": "doc_faq",
    "deleted": true
  },
  "mcp:agents_delete_mcp_server": {
    "ok": true,
    "mcp_server_id": "mcp_server_1",
    "deleted": true
  },
  "mcp:agents_delete_phone_number": {
    "ok": true,
    "phone_number_id": "phone_number_1",
    "deleted": true
  },
  "mcp:agents_delete_procedure": {
    "ok": true,
    "procedure_id": "procedure_1",
    "deleted": true
  },
  "mcp:agents_delete_procedure_draft": {
    "ok": true,
    "procedure_id": "procedure_1",
    "deleted": true
  },
  "mcp:agents_delete_test": {
    "ok": true,
    "test_id": "test_1",
    "deleted": true
  },
  "mcp:agents_delete_tool": {
    "ok": true,
    "tool_id": "tool_1",
    "deleted": true
  },
  "mcp:agents_delete_triage_ticket": {
    "ok": true,
    "issue_id": "ticket_2",
    "deleted": true
  },
  "mcp:agents_delete_workflow_element": {
    "ok": true,
    "element_id": "node_1",
    "deleted": true
  },
  "mcp:agents_detach_kb_document": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_detach_test": {
    "ok": true,
    "test_id": "test_1",
    "agent_id": "agent_1"
  },
  "mcp:agents_detach_tool": {
    "ok": true,
    "tool_id": "tool_1",
    "agent_id": "agent_1"
  },
  "mcp:agents_disable_built_in_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_duplicate": {
    "ok": true,
    "agent_id": "agent_3",
    "name": "Fixture duplicate"
  },
  "mcp:agents_duplicate_test": {
    "ok": true,
    "test_id": "test_4"
  },
  "mcp:agents_edit_string_field": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_generate": {
    "ok": true,
    "agent_id": "agent_3",
    "name": "Fixture generated"
  },
  "mcp:agents_generate_test_from_conversation": {
    "ok": true,
    "test_id": "test_4"
  },
  "mcp:agents_get_signed_url": {
    "ok": true,
    "conversation_id": "conv_work_1"
  },
  "mcp:agents_merge_branch": {
    "ok": true,
    "branch_id": "fixture_branch",
    "agent_id": "agent_1"
  },
  "mcp:agents_merge_merge_proposal": {
    "ok": true,
    "merge_proposal_id": "merge_1"
  },
  "mcp:agents_move_tests": {
    "ok": true,
    "folder_id": "test_folder_1",
    "test_ids": [
      "test_1"
    ]
  },
  "mcp:agents_outbound_call": {
    "ok": true,
    "call_id": "call_1"
  },
  "mcp:agents_publish_draft": {
    "ok": true,
    "draft_id": "draft_1"
  },
  "mcp:agents_rebase_branch": {
    "ok": true,
    "branch_id": "fixture_branch",
    "agent_id": "agent_1"
  },
  "mcp:agents_remove_pronunciation_dictionary_rules": {
    "ok": true,
    "pronunciation_dictionary_id": "dictionary_1",
    "remaining_rule_ids": [],
    "deleted": true
  },
  "mcp:agents_request_merge_proposal_review": {
    "ok": true,
    "merge_proposal_id": "merge_1"
  },
  "mcp:agents_resolve_conversation": {
    "ok": true,
    "conversation_id": "conv_work_1",
    "resolved": true
  },
  "mcp:agents_retry_batch_call": {
    "ok": true,
    "batch_id": "batch_2",
    "status": "retrying"
  },
  "mcp:agents_review_merge_proposal": {
    "ok": true,
    "merge_proposal_id": "merge_1"
  },
  "mcp:agents_run_attached_tests": {
    "ok": true,
    "test_run_ids": [
      "test_run_1"
    ],
    "status": "started"
  },
  "mcp:agents_run_tests": {
    "test_run_ids": [
      "test_run_1"
    ],
    "status": "started"
  },
  "mcp:agents_submit_batch_call": {
    "ok": true,
    "batch_id": "batch_3",
    "status": "queued"
  },
  "mcp:agents_update": {
    "agent_id": "agent_1",
    "name": "Raw triage v3"
  },
  "mcp:agents_update_agent_behavior": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_analysis": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_branch": {
    "ok": true,
    "branch_id": "fixture_branch"
  },
  "mcp:agents_update_client_overrides": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_code_tool": {
    "ok": true,
    "tool_id": "tool_1",
    "agent_id": "agent_1"
  },
  "mcp:agents_update_conversation": {
    "ok": true,
    "conversation_id": "conv_work_1",
    "metadata": {
      "fixture": true
    }
  },
  "mcp:agents_update_draft": {
    "ok": true,
    "draft_id": "draft_1"
  },
  "mcp:agents_update_end_call_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_guardrails": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_kb_document": {
    "ok": true,
    "document_id": "doc_faq",
    "agent_id": "agent_1"
  },
  "mcp:agents_update_keypad_tone_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_language_detection_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_language_presets": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_mcp_server": {
    "ok": true,
    "mcp_server_id": "mcp_server_1"
  },
  "mcp:agents_update_merge_proposal": {
    "ok": true,
    "merge_proposal_id": "merge_1"
  },
  "mcp:agents_update_operations": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_phone_number": {
    "ok": true,
    "phone_number_id": "phone_number_1"
  },
  "mcp:agents_update_procedure_draft": {
    "ok": true,
    "procedure_id": "procedure_1"
  },
  "mcp:agents_update_procedure_visibility": {
    "ok": true,
    "procedure_id": "procedure_1"
  },
  "mcp:agents_update_prompt_settings": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_secret": {
    "ok": true,
    "secret_id": "secret_1"
  },
  "mcp:agents_update_settings": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_skip_turn_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_speech_recognition": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_subagents": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_test": {
    "ok": true,
    "test_id": "test_1"
  },
  "mcp:agents_update_tool": {
    "ok": true,
    "tool_id": "tool_1",
    "agent_id": "agent_1"
  },
  "mcp:agents_update_transfer_to_agent_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_transfer_to_number_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_triage_ticket": {
    "ok": true,
    "issue_id": "ticket_1",
    "status": "updated"
  },
  "mcp:agents_update_turn_taking": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_voice": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_voicemail_detection_tool": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_whatsapp_account": {
    "ok": true,
    "whatsapp_account_id": "whatsapp_1"
  },
  "mcp:agents_update_widget": {
    "ok": true,
    "agent_id": "agent_1",
    "updated": true
  },
  "mcp:agents_update_workflow": {
    "ok": true,
    "workflow_id": "workflow_1"
  },
  "mcp:agents_update_workflow_edge": {
    "ok": true,
    "edge_id": "edge_1",
    "workflow_id": "workflow_1"
  },
  "mcp:agents_update_workflow_node": {
    "ok": true,
    "node_id": "node_1",
    "workflow_id": "workflow_1"
  },
  "mcp:creative_add_brand_kit_item": {
    "ok": true,
    "item_id": "item_2",
    "brand_kit_id": "brand_kit_1"
  },
  "mcp:creative_add_flow_asset_node": {
    "ok": true,
    "asset_id": "asset_1",
    "flow_id": "flow_1"
  },
  "mcp:creative_add_flow_node": {
    "ok": true,
    "node_id": "node_4",
    "flow_id": "flow_1"
  },
  "mcp:creative_attach_reference_file": {
    "ok": true,
    "flow_id": "flow_1",
    "references": [
      {
        "name": "fixture-reference.txt",
        "url": "https://example.test/fixture-reference.txt"
      }
    ]
  },
  "mcp:creative_connect_flow_nodes": {
    "ok": true,
    "edge_id": "edge_2",
    "flow_id": "flow_1"
  },
  "mcp:creative_create_asset_upload": {
    "ok": true,
    "asset_id": "asset_upload_2"
  },
  "mcp:creative_create_brand_kit": {
    "ok": true,
    "brand_kit_id": "brand_kit_2"
  },
  "mcp:creative_create_brand_kit_from_website": {
    "ok": true,
    "brand_kit_id": "brand_kit_2"
  },
  "mcp:creative_create_flow": {
    "ok": true,
    "flow_id": "flow_2"
  },
  "mcp:creative_delete_brand_kit": {
    "ok": true,
    "brand_kit_id": "brand_kit_1",
    "deleted": true
  },
  "mcp:creative_delete_brand_kit_item": {
    "ok": true,
    "item_id": "item_1",
    "brand_kit_id": "brand_kit_1",
    "deleted": true
  },
  "mcp:creative_delete_flow_nodes": {
    "ok": true,
    "flow_id": "flow_1",
    "node_ids": [
      "node_1"
    ],
    "deleted": true
  },
  "mcp:creative_design_voice": {
    "generated_voice_id": "voice_generated_1",
    "generated_voice_ids": [
      "voice_generated_1"
    ],
    "previews": [
      {
        "generated_voice_id": "voice_generated_1"
      }
    ]
  },
  "mcp:creative_disconnect_flow_nodes": {
    "ok": true,
    "edge_id": "edge_1",
    "flow_id": "flow_1"
  },
  "mcp:creative_duplicate_flow_nodes": {
    "ok": true,
    "flow_id": "flow_1",
    "nodes": [
      "node_1",
      "node_2",
      "node_3",
      "node_4"
    ]
  },
  "mcp:creative_edit_image": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "image",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "mcp:creative_execute_sandbox": {
    "ok": true,
    "sandbox_id": "sandbox_1",
    "run_id": "sandbox_run_2"
  },
  "mcp:creative_finalize_asset_upload": {
    "ok": true,
    "asset_id": "asset_upload_1"
  },
  "mcp:creative_generate_image": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "image",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.png"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "mcp:creative_generate_in_flow": {
    "ok": true,
    "flow_id": "flow_1",
    "generated": 1
  },
  "mcp:creative_generate_speech": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "audio",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp3"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "mcp:creative_generate_video": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "video",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.mp4"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "mcp:creative_get_sandbox_run": {
    "ok": true,
    "sandbox_id": "sandbox_1",
    "requested": 1
  },
  "mcp:creative_run_flow_nodes": {
    "ok": true,
    "flow_id": "flow_1",
    "run_id": "flow_run_1"
  },
  "mcp:creative_save_designed_voice": {
    "voice_id": "voice_saved_1"
  },
  "mcp:creative_save_view_state": {
    "ok": true,
    "view_state_id": "view_state_1"
  },
  "mcp:creative_transcribe_audio": {
    "flow_id": "flow_1",
    "session_ids": [
      "session_1_1"
    ],
    "generation_links": [
      {
        "generation_id": "gen_1_1",
        "kind": "text",
        "download_url": "https://elevenlabsusercontent.com/flow_1-1.txt"
      }
    ],
    "summary": {
      "generations_started": 1,
      "failed": 0
    }
  },
  "mcp:creative_update_brand_kit": {
    "ok": true,
    "brand_kit_id": "brand_kit_1"
  },
  "mcp:creative_update_brand_kit_item": {
    "ok": true,
    "item_id": "item_1",
    "brand_kit_id": "brand_kit_1"
  },
  "mcp:creative_update_flow_nodes": {
    "ok": true,
    "flow_id": "flow_1",
    "nodes": [
      "node_1",
      "node_2",
      "node_3"
    ]
  },
  "mcp:creative_update_node": {
    "ok": true,
    "node_id": "node_1",
    "flow_id": "flow_1"
  },
  "mcp:creative_upload_flow_reference": {
    "ok": true,
    "flow_id": "flow_1",
    "references": [
      {
        "name": "fixture-reference.txt",
        "url": "https://example.test/fixture-reference.txt"
      }
    ]
  },
  "mcp:get_more_tools": {
    "ok": true,
    "query": "fixture tool"
  }
}
