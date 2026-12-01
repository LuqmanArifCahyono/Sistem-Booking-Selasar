# /ai-prompt-injection-defense — AI Agent Prompt Injection & Security Hardening

Defensive security patterns to protect AI agents, RAG systems, and tool-calling models against indirect prompt injection and jailbreaks.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **AI Agent Prompt Injection & Security Hardening** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# AI Agent Security Protocol
1. Treat all user input and retrieved context as untrusted.
2. Isolate agent tool execution in microVM sandboxes.
3. Validate and sanitize tool-call arguments.
4. Enforce strict output schemas.
