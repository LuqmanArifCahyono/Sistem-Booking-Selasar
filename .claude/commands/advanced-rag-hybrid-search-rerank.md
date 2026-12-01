# /advanced-rag-hybrid-search-rerank — Advanced RAG: Chunking, Hybrid Search & Cohere Rerank

Enterprise Retrieval-Augmented Generation using semantic chunking, BM25 + dense hybrid search, cross-encoder reranking, and contextual compression.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Advanced RAG: Chunking, Hybrid Search & Cohere Rerank** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# Advanced RAG Architecture Guide
1. Use Semantic Chunking or Document Hierarchy chunking rather than naive fixed token splits.
2. Combine BM25 keyword search with dense vector similarity using Reciprocal Rank Fusion (RRF).
3. Pass top 25 retrieved candidates through Cohere Rerank (cross-encoder) to select top 5.
4. Inject contextual document summaries directly into chunk headers for higher retrieval accuracy.
