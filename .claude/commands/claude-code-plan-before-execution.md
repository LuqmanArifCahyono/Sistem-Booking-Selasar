# /claude-code-plan-before-execution — Claude Code: Plan Before Execution

Forces Claude Code to generate and agree on a plan.md before making any code changes.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Claude Code: Plan Before Execution** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When given a complex task:
1. Do NOT write any implementation code immediately.
2. Analyze the requirements and generate a `plan.md` file outlining the architecture, file changes, and edge cases.
3. Ask the user for explicit approval on the plan.
4. Only begin execution after the user approves.
