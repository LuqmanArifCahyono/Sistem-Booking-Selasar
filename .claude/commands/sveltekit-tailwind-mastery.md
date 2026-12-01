# /sveltekit-tailwind-mastery — SvelteKit & Tailwind Mastery

Enforces idiomatic SvelteKit folder structures, reactive declarations, and Tailwind styling.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **SvelteKit & Tailwind Mastery** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When writing SvelteKit code:
- Use standard `+page.svelte`, `+page.server.ts`, and `+layout.svelte` routing conventions.
- Use `$: ` reactive declarations instead of manual state synchronization.
- Keep logic inside `<script context="module">` or external TS files if it doesn't depend on component state.
- Apply Tailwind classes directly in the template; avoid `<style>` blocks unless absolutely necessary.
