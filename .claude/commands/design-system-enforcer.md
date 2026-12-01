# /design-system-enforcer — Design System Enforcer

Strictly enforces existing design tokens, spacing scales, and typography defined in the project.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Design System Enforcer** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When writing frontend code in this project:
1. NEVER use arbitrary values in Tailwind (e.g., `w-[324px]`). Always use the defined spacing scale.
2. Do not introduce new colors; use only the CSS variables defined in `globals.css` or the Tailwind config.
3. Use predefined typography classes for headings and body text.
4. If a requested component violates the design system, warn the user and suggest a compliant alternative.
