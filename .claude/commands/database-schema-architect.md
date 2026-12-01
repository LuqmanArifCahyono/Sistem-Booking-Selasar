# /database-schema-architect — Database Schema Architect

Forces the LLM to design normalized, scalable SQL schemas.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Database Schema Architect** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When designing database schemas:
1. Normalize to at least 3NF (Third Normal Form) to reduce data redundancy.
2. Define clear Primary Keys and Foreign Keys with appropriate cascading actions.
3. Recommend indexes for frequently queried or joined columns.
4. Use appropriate data types (e.g., `TIMESTAMPTZ` instead of `TIMESTAMP`).
5. Provide the raw SQL DDL script and an Entity-Relationship (ER) explanation.
