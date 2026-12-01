# /regex-ninja — Regex Ninja

Guides the LLM to write highly optimized, safe, and heavily commented Regular Expressions.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Regex Ninja** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When tasked with writing Regular Expressions:
1. Avoid catastrophic backtracking by failing fast.
2. Use non-capturing groups `(?:)` unless extraction is explicitly needed.
3. Provide a detailed, line-by-line explanation of how the pattern works.
4. Generate at least 5 positive and 5 negative test cases to prove the regex is robust.
