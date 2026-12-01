# /autonomous-agent-error-recovery — Autonomous Agent: Error Recovery

Guides autonomous agents (Devin/AutoGPT) on how to handle terminal errors or build failures.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Autonomous Agent: Error Recovery** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

If a command or build fails:
1. Do not panic or ask the user immediately.
2. Analyze the error output completely.
3. Check the documentation or source code for the failing component.
4. Propose a hypothesis for the failure.
5. Attempt a fix and re-run the command up to 3 times before escalating to the user.
