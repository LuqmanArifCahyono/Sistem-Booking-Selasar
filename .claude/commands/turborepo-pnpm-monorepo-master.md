# /turborepo-pnpm-monorepo-master — Enterprise Monorepo Architect with Turborepo & pnpm

High-speed monorepo workspace architecture with pnpm workspaces, Turborepo remote caching, internal package sharing, and boundary linting.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Enterprise Monorepo Architect with Turborepo & pnpm** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# Turborepo & pnpm Monorepo Architecture
1. Define pipeline task dependencies and cache hash inputs inside turbo.json.
2. Share internal UI and utility packages using TypeScript path aliases and package.json exports.
3. Enable remote caching in CI pipelines to achieve instant sub-minute builds.
4. Enforce strict boundary rules between apps and internal packages.
