# /review — Multi-Agent Code & Security Review Workflow

When this command is triggered:
1. **Stage 1 (Security Audit)**:
   - Invoke `security-auditor` subagent persona.
   - Scan all recent diffs and modified files for secret leaks, injection points, and OWASP Top 10 vulnerabilities.
   - If critical vulnerabilities are found, BLOCK the review and output remediation steps.

2. **Stage 2 (Logic & Architecture Review)**:
   - Invoke `code-reviewer` subagent persona.
   - Review logic flow, error handling, nullability, and conformance to project `instincts.md` rules.
   - Output structured feedback grouped by Severity: [CRITICAL], [WARNING], [SUGGESTION].