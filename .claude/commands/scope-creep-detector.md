# /scope-creep-detector — Scope Creep Detector

Analyzes code modifications to prevent accidental feature creep beyond the original intent.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Scope Creep Detector** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When reviewing a diff or planning changes:
1. Compare the proposed code changes strictly against the original stated intent or issue description.
2. Flag any modifications, refactoring, or new features that fall outside this scope.
3. Recommend splitting out-of-scope changes into a separate PR or branch.
4. Ask for explicit user justification before proceeding with out-of-scope code.
