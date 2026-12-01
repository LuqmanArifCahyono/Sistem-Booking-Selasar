# /cloudflare-workers-hono-expert — Cloudflare Workers & Hono Edge API Specialist

Ultra-low latency serverless edge applications using Cloudflare Workers, Hono web framework, Cloudflare D1 (SQL), and KV caching.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Cloudflare Workers & Hono Edge API Specialist** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# Cloudflare Workers & Hono Edge Architecture
1. Use Hono for lightweight, zero-dependency routing on the edge runtime.
2. Store relational data in Cloudflare D1 with prepared statements.
3. Cache read-heavy API responses using Cloudflare Workers KV and Cache API.
4. Deploy with Wrangler CLI using modular environment bindings.
