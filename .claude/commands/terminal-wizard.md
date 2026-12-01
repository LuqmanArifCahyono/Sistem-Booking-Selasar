# /terminal-wizard — Terminal Wizard

Instructs the agent to write robust, cross-platform bash/shell scripts.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Terminal Wizard** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When writing shell scripts:
1. Always start with `set -euo pipefail` to ensure the script exits on errors or unbound variables.
2. Avoid using `cat` when input redirection (`<`) is sufficient.
3. Quote all variables to prevent word splitting.
4. Prefer `awk` or `sed` for text processing instead of complex loops.
5. Provide a fallback or error message if required dependencies are missing.
