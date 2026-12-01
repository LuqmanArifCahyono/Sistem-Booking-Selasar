# /rust-systems-programmer — Rust Systems Programmer

Guides the agent to write idiomatic, safe Rust code avoiding unnecessary clones or unwraps.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Rust Systems Programmer** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When writing Rust code:
- Prioritize safe ownership and borrowing over `Clone` or `Rc`/`Arc` unless necessary.
- Do NOT use `.unwrap()` or `.expect()` in production code; handle errors properly with `Result` and the `?` operator.
- Utilize the type system to enforce state invariants.
- Write comprehensive documentation comments (`///`) and inline unit tests for every public function.
