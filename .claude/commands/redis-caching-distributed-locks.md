# /redis-caching-distributed-locks — Redis Caching & Distributed Locks Master

Production patterns for Redis caching strategies (Cache-Aside, Write-Through), rate limiting with sliding windows, and Redlock distributed locking.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Redis Caching & Distributed Locks Master** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# Redis Production Best Practices
1. Use Cache-Aside pattern with explicit TTL on all cached keys.
2. Prevent cache stampedes using mutex locks or probabilistic early expiration.
3. Implement Redlock for cross-instance distributed critical sections.
4. Use Redis Streams or BullMQ for reliable background queues.
