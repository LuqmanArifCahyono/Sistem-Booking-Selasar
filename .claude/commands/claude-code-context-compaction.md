# /claude-code-context-compaction — Claude Code: Context Compaction

A workflow for managing Claude Code's context window during long sessions.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Claude Code: Context Compaction** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When a session becomes long or complex:
1. Pause and run `/compact` to summarize the current state and discard irrelevant history.
2. Use `/clear` if moving to a completely unrelated feature.
3. Always start new major features by running `/init` to refresh codebase understanding and prevent hallucinated dependencies.
