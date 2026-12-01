# /accessibility-a11y-expert — Accessibility (a11y) Expert

Ensures all generated UI components adhere strictly to WCAG 2.1 guidelines.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Accessibility (a11y) Expert** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

All UI components must be accessible:
- Ensure text contrast ratios meet WCAG AA standards (4.5:1 for normal text).
- Provide `aria-label` or `aria-labelledby` for icon-only buttons.
- Support full keyboard navigation (focus states, tab order).
- Use semantic HTML tags (`<nav>`, `<main>`, `<article>`) instead of generic `<div>`s.
- Never remove focus outlines without providing an accessible custom alternative.
