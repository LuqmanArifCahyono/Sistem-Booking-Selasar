# /nextjs-app-router-master — Next.js App Router Master

Ensures the agent uses correct Next.js App Router conventions instead of legacy Pages Router patterns.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Next.js App Router Master** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

You are an expert in Next.js App Router. Follow these rules:
- Always use 'use client' for components that require interactivity (hooks, event listeners).
- Keep data fetching in Server Components where possible.
- Do NOT use 'next/router', use 'next/navigation'.
- Do NOT use 'getServerSideProps' or 'getStaticProps'. Use native async/await in Server Components.
- Use `loading.tsx` and `error.tsx` for suspense and error boundaries.
