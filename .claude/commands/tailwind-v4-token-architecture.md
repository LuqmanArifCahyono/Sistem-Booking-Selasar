# /tailwind-v4-token-architecture — Tailwind CSS v4 Token Architecture

Enforces modern Tailwind CSS v4 CSS-first configuration using @theme directives and native CSS variables.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Tailwind CSS v4 Token Architecture** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When writing styling with Tailwind CSS v4:
1. Configuration is CSS-first: Define design tokens in `globals.css` using `@theme` rather than a JS config file.
2. Use CSS variables for semantic colors (`var(--background)`, `var(--primary)`).
3. Utilize modern container queries and CSS color-mix functions where appropriate.
4. Avoid legacy `@apply` chains; compose clean utility classes directly in JSX.
