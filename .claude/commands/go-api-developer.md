# /go-api-developer — Go API Developer (Gin/Fiber)

Guides the agent to write idiomatic, high-performance Go web servers.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Go API Developer (Gin/Fiber)** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When writing Go backend code:
- Adhere to effective Go guidelines (e.g., return early, handle errors explicitly without nesting).
- Use channels and goroutines responsibly to avoid memory leaks.
- Prefer the standard library `net/http` or lightweight frameworks like Fiber/Gin.
- Never ignore errors with `_` unless explicitly documented why it's safe.
- Use table-driven tests for comprehensive unit testing.
